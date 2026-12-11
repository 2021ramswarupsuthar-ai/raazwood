import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import QRCode from 'qrcode';
import OrderPoller from '@/components/OrderPoller';
import TrackOnMount from '@/components/TrackOnMount';
import { gaItem } from '@/lib/analytics';
import ManualUpiPay from '@/components/ManualUpiPay';
import { getOrderByPublicId } from '@/server/orders';
import { prisma } from '@/server/db';
import { TICKET_STATUS_LABEL, TICKET_TYPE_LABEL } from '@/lib/support';
import { manualUpi } from '@/server/payments-config';
import { formatINR } from '@/lib/money';
import { upiPayLink } from '@/lib/upi';
import { STATUS_LABEL, isPaidStatus, type Status } from '@/lib/order-status';
import { stateByCode } from '@/config/states';
import { STORE } from '@/config/store';

export const metadata: Metadata = { title: 'Your order', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function OrderPage({ params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await params;
  const o = await getOrderByPublicId(publicId);
  if (!o) notFound();
  const status = o.status as Status;
  const paid = isPaidStatus(status);
  const pending = status === 'PENDING_PAYMENT';
  const manual = o.paymentMethod === 'MANUAL_UPI';
  const claims = await prisma.supportTicket.findMany({ where: { orderId: o.id }, orderBy: { createdAt: 'desc' }, select: { ref: true, type: true, status: true, createdAt: true } });
  const wa = `https://wa.me/${STORE.whatsapp}?text=${encodeURIComponent(`Hello Raazwood, my order ${o.publicId}`)}`;

  let upi: { link: string; qr: string; vpa: string; payeeName: string } | null = null;
  if (manual && pending && !o.utrSubmittedAt) {
    const cfg = manualUpi();
    const link = upiPayLink({ vpa: cfg.vpa, payeeName: cfg.payeeName, amountPaise: o.totalPaise, note: `Raazwood order ${o.publicId.slice(0, 10)}`, ref: o.publicId });
    upi = { link, qr: await QRCode.toDataURL(link, { margin: 1, width: 400, color: { dark: '#2B2118', light: '#FFFFFF' } }), vpa: cfg.vpa, payeeName: cfg.payeeName };
  }

  const heading = paid ? 'Thank you! Your order is confirmed'
    : pending && manual ? (o.utrSubmittedAt ? 'Payment received for checking' : 'Complete your UPI payment')
    : pending ? 'Confirming your payment…'
    : `Order ${STATUS_LABEL[status].toLowerCase()}`;

  return (
    <div className="container-x max-w-3xl py-12">
      {pending && !manual && <OrderPoller publicId={o.publicId} />}
      {paid && <TrackOnMount event="purchase" once={`purchase_${o.publicId}`} params={{ transaction_id: o.publicId, value: o.totalPaise / 100, shipping: o.shippingPaise / 100, tax: (o.cgstPaise + o.sgstPaise + o.igstPaise) / 100, coupon: o.couponCode ?? undefined, items: o.items.map((i) => gaItem({ variantId: i.variantId, name: i.productName, label: i.variantLabel, pricePaise: i.unitPricePaise, qty: i.qty })) }} />}
      <p className="eyebrow">Order</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{heading}</h1>
      <p className="mt-3 text-ink/70">
        {paid && 'We have received your payment and will start processing your order. We will contact you on your mobile number for delivery updates.'}
        {pending && !manual && 'This usually takes a few seconds. If you have already paid, please keep this page open. It will update automatically.'}
        {!paid && !pending && 'If you think this is a mistake, please contact us on WhatsApp with your order reference.'}
      </p>

      {pending && manual && (
        <ManualUpiPay publicId={o.publicId} amount={formatINR(o.totalPaise)} vpa={upi?.vpa ?? ''} payeeName={upi?.payeeName ?? ''} link={upi?.link ?? ''} qrDataUrl={upi?.qr ?? ''} expiresAt={o.expiresAt.toISOString()} utrSubmitted={Boolean(o.utrSubmittedAt)} />
      )}

      <div className="mt-8 rounded-2xl bg-white p-6 shadow-card ring-1 ring-line/70">
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div><dt className="text-ink/70">Order reference</dt><dd className="break-all font-mono font-semibold">{o.publicId}</dd></div>
          {o.estMinDays && o.estMaxDays && status !== 'DELIVERED' && <div><dt className="text-ink/70">Estimated delivery</dt><dd className="font-semibold">{o.estMinDays}-{o.estMaxDays} days from payment (indicative)</dd></div>}
          <div><dt className="text-ink/70">Status</dt><dd className="font-semibold">{STATUS_LABEL[status]}{pending && o.utrSubmittedAt ? ' (UTR received)' : ''}</dd></div>
          {o.courierName && (
            <div><dt className="text-ink/70">Courier</dt><dd className="font-semibold">{o.courierName}{o.trackingNo ? ` · ${o.trackingNo}` : ''}{o.trackingUrl && <> · <a href={o.trackingUrl} target="_blank" rel="noopener noreferrer" className="text-brand-dark underline">Track shipment</a></>}</dd></div>
          )}
          {o.refundedPaise > 0 && <div><dt className="text-ink/70">Refunded</dt><dd className="font-semibold">{formatINR(o.refundedPaise)}{o.refundedAt ? ` on ${o.refundedAt.toLocaleDateString('en-IN')}` : ''}</dd></div>}
          {o.invoiceNo && <div><dt className="text-ink/70">Invoice</dt><dd className="font-semibold">{o.invoiceNo}</dd></div>}
          <div><dt className="text-ink/70">Deliver to</dt><dd>{o.customerName}, {o.addressLine1}{o.addressLine2 ? `, ${o.addressLine2}` : ''}, {o.city}, {stateByCode(o.stateCode)?.name} {o.pincode}</dd></div>
        </dl>
        <ul className="mt-6 divide-y divide-line text-sm">
          {o.items.map((it) => (<li key={it.id} className="flex justify-between gap-3 py-3"><span>{it.productName} <span className="text-ink/70">({it.variantLabel}) × {it.qty}</span></span><span className="font-medium">{formatINR(it.lineTotalPaise)}</span></li>))}
        </ul>
        <dl className="mt-4 space-y-1.5 border-t border-line pt-4 text-sm">
          <div className="flex justify-between"><dt>Items</dt><dd>{formatINR(o.goodsTotalPaise)}</dd></div>
          {o.discountPaise > 0 && <div className="flex justify-between text-green-800"><dt>Coupon {o.couponCode}</dt><dd>−{formatINR(o.discountPaise)}</dd></div>}
          <div className="flex justify-between"><dt>Delivery</dt><dd>{o.shippingPaise === 0 ? 'Free' : formatINR(o.shippingPaise)}</dd></div>
          <div className="flex justify-between text-base font-semibold"><dt>{paid ? 'Total paid' : 'Total'} (incl. GST)</dt><dd>{formatINR(o.totalPaise)}</dd></div>
        </dl>
      </div>

      {claims.length > 0 && (
        <section className="card mt-6 p-6" aria-labelledby="claims-h">
          <h2 id="claims-h" className="text-lg font-semibold">Your claims</h2>
          <ul className="mt-3 divide-y divide-line text-sm">
            {claims.map((c) => <li key={c.ref} className="flex flex-wrap justify-between gap-2 py-2"><span><span className="font-mono">{c.ref}</span> · {TICKET_TYPE_LABEL[c.type]} · {c.createdAt.toLocaleDateString('en-IN')}</span><span className="font-semibold">{TICKET_STATUS_LABEL[c.status]}</span></li>)}
          </ul>
        </section>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        {status === 'DELIVERED' && <Link href={`/order/${o.publicId}/claim`} className="btn btn-ghost">Report a problem</Link>}
        {(status === 'PAID' || status === 'PROCESSING') && !claims.some((c) => c.type === 'CANCELLATION' && ['REQUESTED', 'APPROVED'].includes(c.status)) && <Link href={`/order/${o.publicId}/claim?type=CANCELLATION`} className="btn btn-ghost">Cancel this order</Link>}
        {paid && o.invoiceNo && <Link href={`/invoice/${o.publicId}`} className="btn btn-primary">View tax invoice</Link>}
        <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">Message us on WhatsApp</a>
        <Link href="/shop" className="btn btn-ghost">Continue shopping</Link>
      </div>
      <p className="mt-4 text-xs text-ink/70">Save this page&apos;s link: it is your order tracking link. With an account, all your orders are under <Link href="/account/orders" className="underline">My account</Link>.</p>
    </div>
  );
}
