import 'server-only';
import { prisma } from './db';
import { sendEmail, sendFlowSms, sendWhatsAppTemplate } from './messaging';
import { formatINR } from '@/lib/money';
import { STATUS_LABEL, type Status } from '@/lib/order-status';
import { abs } from '@/lib/seo';
import { STORE } from '@/config/store';
import { TICKET_STATUS_LABEL } from '@/lib/support';
import { LOW_STOCK, lowStockDigest } from '@/lib/stock';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const MESSAGES: Partial<Record<Status, (ref: string) => string>> = {
  PAID: (ref) => `Thank you! We have received your payment for order ${ref}. We will update you when it ships.`,
  SHIPPED: (ref) => `Good news: your Raazwood order ${ref} has been shipped.`,
  DELIVERED: (ref) => `Your Raazwood order ${ref} has been delivered. We hope you love it!`,
  CANCELLED: (ref) => `Your Raazwood order ${ref} has been cancelled. If you paid, the refund will follow our refund policy.`,
  REFUNDED: (ref) => `The refund for your Raazwood order ${ref} has been issued. It can take 5-7 working days to reach your account.`,
};

/**
 * Order confirmation and status updates on every configured channel (email, SMS, WhatsApp). Runs after the
 * database change is committed and never throws: a failed message must not undo a paid order.
 */
export async function notifyOrderStatus(orderId: string, status: Status): Promise<void> {
  const make = MESSAGES[status];
  if (!make) return;
  try {
    const o = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!o) return;
    const ref = o.publicId.slice(0, 10);
    const eta = status === 'PAID' && o.estMinDays && o.estMaxDays ? ` Estimated delivery: ${o.estMinDays}-${o.estMaxDays} days (indicative).` : '';
    const track = status === 'SHIPPED' && o.courierName ? ` Courier: ${o.courierName}${o.trackingNo ? `, tracking no. ${o.trackingNo}` : ''}${o.trackingUrl ? ` (${o.trackingUrl})` : ''}.` : '';
    const text = make(ref) + eta + track;
    const link = abs(`/order/${o.publicId}`);
    const jobs: Promise<unknown>[] = [
      sendFlowSms(o.phone, { name: o.customerName.split(' ')[0], order: ref, status: STATUS_LABEL[status] }, `${text} Track: ${link}`),
      sendWhatsAppTemplate(o.phone, [o.customerName.split(' ')[0], ref, STATUS_LABEL[status], link], `${text}\n${link}`),
    ];
    if (o.email) {
      const items = o.items.map((i) => `<tr><td>${esc(i.productName)} (${esc(i.variantLabel)}) × ${i.qty}</td><td align="right">${formatINR(i.lineTotalPaise)}</td></tr>`).join('');
      const html = `<div style="font-family:Arial,sans-serif;max-width:560px;color:#2B2118">
<h2 style="color:#7A5F3E">${esc(STORE.name)}: order ${STATUS_LABEL[status].toLowerCase()}</h2>
<p>Hello ${esc(o.customerName)},</p><p>${esc(text)}</p>
<table width="100%" cellpadding="6" style="border-collapse:collapse;font-size:14px">${items}
${o.discountPaise ? `<tr><td>Coupon ${esc(o.couponCode ?? '')}</td><td align="right">-${formatINR(o.discountPaise)}</td></tr>` : ''}
<tr><td>Delivery</td><td align="right">${o.shippingPaise ? formatINR(o.shippingPaise) : 'Free'}</td></tr>
<tr><td><b>Total (incl. GST)</b></td><td align="right"><b>${formatINR(o.totalPaise)}</b></td></tr></table>
<p><a href="${link}" style="color:#7A5F3E">View your order</a></p>
<p style="font-size:12px;color:#777">${esc(STORE.legalName)} · ${esc(STORE.phone)}</p></div>`;
      jobs.push(sendEmail(o.email, `${STORE.name} order ${ref}: ${STATUS_LABEL[status]}`, html, `${text}\n\nView your order: ${link}`));
    }
    await Promise.allSettled(jobs);
  } catch (e) {
    console.error('notifyOrderStatus failed', e);
  }
}

/** Once a day: tell the owner which sellable variants are out or nearly out. Made-to-order products are skipped. Returns how many. */
export async function sendLowStockDigest(): Promise<number> {
  const variants = await prisma.variant.findMany({
    where: { stock: { lte: LOW_STOCK }, product: { isActive: true, deletedAt: null, fulfilmentType: 'READY_TO_SHIP' } },
    select: { sku: true, label: true, stock: true, product: { select: { name: true } } },
    orderBy: { stock: 'asc' },
    take: 100,
  });
  const text = lowStockDigest(variants.map((v) => ({ name: v.product.name, label: v.label, sku: v.sku, stock: v.stock })));
  if (!text) return 0;
  await notifyOwner(`Stock alert: ${variants.length} variant${variants.length > 1 ? 's need' : ' needs'} attention`, `${text}\n\nUpdate stock: ${abs('/admin/inventory')}`);
  return variants.length;
}

/** Tell the shop owner about new enquiries and claims (email and/or WhatsApp-capable SMS, if configured). */
export async function notifyOwner(subject: string, text: string): Promise<void> {
  try {
    const email = process.env.OWNER_NOTIFY_EMAIL;
    const phone = process.env.OWNER_NOTIFY_PHONE?.replace(/\D/g, '').slice(-10);
    const jobs: Promise<unknown>[] = [];
    if (email) jobs.push(sendEmail(email, `${STORE.name}: ${subject}`, `<p>${esc(text)}</p>`, text));
    if (phone) jobs.push(sendFlowSms(phone, { name: STORE.name, order: subject, status: text.slice(0, 80) }, `${subject}: ${text}`));
    if (jobs.length === 0 && process.env.NODE_ENV !== 'production') console.info(`\n[dev owner notice] ${subject}\n${text}\n`);
    await Promise.allSettled(jobs);
  } catch (e) {
    console.error('notifyOwner failed', e);
  }
}

/**
 * One gentle reminder for an order that was started but not paid, while its stock is still held. Sent once per
 * order (reminderSentAt is set first). Orders that already sent a UTR, or have expired, are left alone. Never throws.
 */
export async function sendPaymentReminders(now = new Date(), afterMinutes = 20): Promise<number> {
  try {
    const due = await prisma.order.findMany({
      where: { status: 'PENDING_PAYMENT', reminderSentAt: null, utrSubmittedAt: null, createdAt: { lte: new Date(now.getTime() - afterMinutes * 60_000) }, expiresAt: { gt: now } },
      orderBy: { createdAt: 'asc' },
      take: 50,
    });
    let sent = 0;
    for (const o of due) {
      const claimed = await prisma.order.updateMany({ where: { id: o.id, reminderSentAt: null, status: 'PENDING_PAYMENT' }, data: { reminderSentAt: now } });
      if (claimed.count !== 1) continue;
      const ref = o.publicId.slice(0, 10);
      const link = abs(`/order/${o.publicId}`);
      const until = o.expiresAt.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
      const text = `Your Raazwood order ${ref} is waiting for payment. We are holding your items until ${until}.`;
      const first = o.customerName.split(' ')[0];
      const jobs: Promise<unknown>[] = [
        sendFlowSms(o.phone, { name: first, order: ref, status: 'Payment pending' }, `${text} Pay: ${link}`),
        sendWhatsAppTemplate(o.phone, [first, ref, 'Payment pending', link], `${text}\n${link}`),
      ];
      if (o.email) jobs.push(sendEmail(o.email, `${STORE.name}: finish paying for order ${ref}`, `<div style="font-family:Arial,sans-serif;max-width:520px;color:#2B2118"><h2 style="color:#7A5F3E">Your order is waiting</h2><p>Hello ${esc(o.customerName)},</p><p>${esc(text)}</p><p><a href="${link}" style="color:#7A5F3E">Complete payment</a></p><p style="font-size:12px;color:#777">This is the only reminder we send for this order.</p></div>`, `${text}\n\nComplete payment: ${link}`));
      await Promise.allSettled(jobs);
      sent += 1;
    }
    return sent;
  } catch (e) {
    console.error('sendPaymentReminders failed', e);
    return 0;
  }
}

/**
 * Tell everyone waiting for a product that it can be bought again. Each alert is sent once (notifiedAt is set
 * first, so two quick stock edits cannot send twice). Never throws.
 */
export async function notifyBackInStock(productId: string): Promise<void> {
  try {
    const p = await prisma.product.findFirst({
      where: { id: productId, isActive: true, deletedAt: null, variants: { some: { stock: { gt: 0 } } } },
      select: { name: true, slug: true },
    });
    if (!p) return;
    const waiting = await prisma.stockAlert.findMany({ where: { productId, notifiedAt: null } });
    if (waiting.length === 0) return;
    const claimed = await prisma.stockAlert.updateMany({ where: { id: { in: waiting.map((w) => w.id) }, notifiedAt: null }, data: { notifiedAt: new Date() } });
    if (claimed.count === 0) return;
    const link = abs(`/product/${p.slug}`);
    const text = `${p.name} is back in stock at ${STORE.name}. Stock is limited.`;
    const jobs: Promise<unknown>[] = [];
    for (const w of waiting) {
      if (w.email) jobs.push(sendEmail(w.email, `${p.name} is back in stock`, `<div style="font-family:Arial,sans-serif;max-width:520px;color:#2B2118"><h2 style="color:#7A5F3E">Back in stock</h2><p>${esc(text)}</p><p><a href="${link}" style="color:#7A5F3E">View ${esc(p.name)}</a></p><p style="font-size:12px;color:#777">You asked us to tell you once. This is the only message about it.</p></div>`, `${text}\n${link}`));
      if (w.phone) {
        jobs.push(sendFlowSms(w.phone, { name: 'there', order: p.name.slice(0, 30), status: 'Back in stock' }, `${text} ${link}`));
        jobs.push(sendWhatsAppTemplate(w.phone, ['there', p.name.slice(0, 30), 'Back in stock', link], `${text}\n${link}`));
      }
    }
    await Promise.allSettled(jobs);
  } catch (e) {
    console.error('notifyBackInStock failed', e);
  }
}

/** Claim status updates to the customer. Never throws. */
export async function notifyClaim(ticketId: string): Promise<void> {
  try {
    const t = await prisma.supportTicket.findUnique({ where: { id: ticketId }, include: { order: true } });
    if (!t) return;
    const text = `Your Raazwood claim ${t.ref} is now: ${TICKET_STATUS_LABEL[t.status]}.`;
    const link = abs(`/order/${t.order.publicId}`);
    const jobs: Promise<unknown>[] = [
      sendFlowSms(t.order.phone, { name: t.order.customerName.split(' ')[0], order: t.ref, status: TICKET_STATUS_LABEL[t.status] }, `${text} ${link}`),
      sendWhatsAppTemplate(t.order.phone, [t.order.customerName.split(' ')[0], t.ref, TICKET_STATUS_LABEL[t.status], link], `${text}\n${link}`),
    ];
    if (t.order.email) jobs.push(sendEmail(t.order.email, `${STORE.name} claim ${t.ref}: ${TICKET_STATUS_LABEL[t.status]}`, `<p>${esc(text)}</p><p><a href="${link}">View your order</a></p>`, `${text}\n${link}`));
    await Promise.allSettled(jobs);
  } catch (e) {
    console.error('notifyClaim failed', e);
  }
}
