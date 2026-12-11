'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { prisma } from '@/server/db';
import { loginAdmin, logoutAdmin, requireAdmin } from '@/server/admin-auth';
import { clientIp, limiters } from '@/server/http';
import { headers } from 'next/headers';
import { productFormSchema, variantFormSchema } from '@/lib/validators';
import { MAX_PRODUCT_IMAGES } from '@/lib/product';
import type { z } from 'zod';

type ProductForm = z.infer<typeof productFormSchema>;
import { canTransition, type Status } from '@/lib/order-status';
import { toPaise } from '@/lib/money';
import { slugify } from '@/lib/seo';
import { audit } from '@/server/audit';
import { PLATFORMS, cleanMarketplaceUrl, type Platform } from '@/lib/marketplaces';
import { notifyBackInStock, notifyOrderStatus } from '@/server/notify';
import { parseFaqText } from '@/lib/faq';
import { parseRefundPaise, parseTracking, type TrackingInput } from '@/lib/tracking';

const lines = (v: FormDataEntryValue | null) => String(v ?? '').split('\n').map((s) => s.trim()).filter(Boolean);
const bounce = (path: string, msg: string): never => redirect(`${path}?error=${encodeURIComponent(msg)}`);

export async function loginAction(formData: FormData) {
  const h = await headers();
  const ip = clientIp(new Request('http://x', { headers: h }));
  const rl = limiters.login.check(ip);
  if (!rl.ok) bounce('/admin/login', 'Too many attempts. Try again in a few minutes.');
  const ok = await loginAdmin(String(formData.get('email') ?? ''), String(formData.get('password') ?? ''));
  if (!ok) bounce('/admin/login', 'Invalid email or password.');
  redirect('/admin');
}

export async function logoutAction() {
  await logoutAdmin();
  redirect('/admin/login');
}

function parseProduct(fd: FormData) {
  const name = String(fd.get('name') ?? '');
  const raw = {
    name,
    slug: String(fd.get('slug') || slugify(name)),
    categoryId: String(fd.get('categoryId') ?? ''),
    shortDesc: String(fd.get('shortDesc') ?? ''),
    description: String(fd.get('description') ?? ''),
    material: String(fd.get('material') ?? ''),
    finish: String(fd.get('finish') ?? ''),
    dimensions: String(fd.get('dimensions') ?? ''),
    hsn: String(fd.get('hsn') ?? ''),
    gstRate: fd.get('gstRate'),
    seoTitle: String(fd.get('seoTitle') ?? '') || undefined,
    seoDesc: String(fd.get('seoDesc') ?? '') || undefined,
    isActive: fd.get('isActive') === 'on',
    isFeatured: fd.get('isFeatured') === 'on',
    isBestseller: fd.get('isBestseller') === 'on',
    fulfilmentType: String(fd.get('fulfilmentType') ?? 'READY_TO_SHIP'),
    productionDaysMin: fd.get('productionDaysMin') || 0,
    productionDaysMax: fd.get('productionDaysMax') || 0,
    lengthCm: fd.get('lengthCm'),
    widthCm: fd.get('widthCm'),
    heightCm: fd.get('heightCm'),
    mattressSize: String(fd.get('mattressSize') ?? ''),
    secondaryMaterial: String(fd.get('secondaryMaterial') ?? ''),
    wood: String(fd.get('wood') ?? ''),
    room: String(fd.get('room') ?? ''),
    seats: fd.get('seats'),
    storageType: String(fd.get('storageType') ?? ''),
    collection: String(fd.get('collection') ?? ''),
    countryOfOrigin: String(fd.get('countryOfOrigin') || 'India'),
  };
  const parsed = productFormSchema.safeParse(raw);
  // uploaded pictures are managed separately; this box only adds links
  const images = lines(fd.get('imageLinks')).filter((u) => /^(https:\/\/|\/)/.test(u)).slice(0, MAX_PRODUCT_IMAGES);
  // Platform links: a ticked platform needs a valid link for that platform; unticked platforms are removed.
  const links: { platform: Platform; url: string }[] = [];
  let linkError: string | null = null;
  for (const pl of PLATFORMS) {
    if (fd.get(`mp_${pl.key}`) !== 'on') continue;
    const url = cleanMarketplaceUrl(pl.key, String(fd.get(`mpurl_${pl.key}`) ?? ''));
    if (!url) { linkError = `${pl.label}: paste a valid ${pl.label} product link (it must be on ${pl.label}'s own website), or untick it.`; break; }
    links.push({ platform: pl.key, url });
  }
  const faqs = parseFaqText(String(fd.get('faqs') ?? ''));
  const picked = fd.getAll('crossSell').map(String).filter((s) => /^[a-z0-9]{8,40}$/.test(s)).slice(0, 8);
  return { parsed, images, features: lines(fd.get('features')), links, linkError, faqs, picked };
}

/** Keep only products that exist (and not the product itself), in the order the admin ticked them. */
async function cleanCrossSell(picked: string[], selfId?: string) {
  if (picked.length === 0) return [];
  const found = await prisma.product.findMany({ where: { id: { in: picked }, deletedAt: null, ...(selfId ? { NOT: { id: selfId } } : {}) }, select: { id: true } });
  const ok = new Set(found.map((f) => f.id));
  return picked.filter((id) => ok.has(id));
}

/** Replace this product's platform links with exactly the ticked ones. */
async function saveLinks(productId: string, links: { platform: Platform; url: string }[]) {
  await prisma.$transaction([
    prisma.productMarketplace.deleteMany({ where: { productId, platform: { notIn: links.map((l) => l.platform) } } }),
    ...links.map((l) => prisma.productMarketplace.upsert({ where: { productId_platform: { productId, platform: l.platform } }, update: { url: l.url }, create: { productId, platform: l.platform, url: l.url } })),
  ]);
}

/** Empty optional numbers are stored as "not given"; making days never run backwards. */
function toData(d: ProductForm) {
  const min = d.fulfilmentType === 'READY_TO_SHIP' ? 0 : d.productionDaysMin;
  return { ...d, lengthCm: d.lengthCm ?? null, widthCm: d.widthCm ?? null, heightCm: d.heightCm ?? null, seats: d.seats ?? null, productionDaysMin: min, productionDaysMax: d.fulfilmentType === 'READY_TO_SHIP' ? 0 : Math.max(min, d.productionDaysMax) };
}

export async function createProductAction(fd: FormData) {
  const admin = await requireAdmin('MANAGER');
  const { parsed, images, features, links, linkError, faqs, picked } = parseProduct(fd);
  if (linkError) bounce('/admin/products/new', linkError);
  if (!parsed.success) bounce('/admin/products/new', parsed.error.issues[0].path.join('.') + ': ' + parsed.error.issues[0].message);
  const d = parsed.data!;
  try {
    const p = await prisma.product.create({ data: { ...toData(d), images, features, faqs, crossSellIds: await cleanCrossSell(picked) } });
    await saveLinks(p.id, links);
    await audit(admin.email, 'product.create', 'Product', p.id, { name: p.name, slug: p.slug, platforms: links.map((l) => l.platform) });
    revalidatePath('/', 'layout');
    redirect(`/admin/products/${p.id}?saved=1`);
  } catch (e) {
    if (e && typeof e === 'object' && 'digest' in e) throw e; // let redirect() through
    bounce('/admin/products/new', 'Could not save (is the slug already used?)');
  }
}

export async function updateProductAction(id: string, fd: FormData) {
  const admin = await requireAdmin('MANAGER');
  const { parsed, images, features, links, linkError, faqs, picked } = parseProduct(fd);
  if (linkError) bounce(`/admin/products/${id}`, linkError);
  if (!parsed.success) bounce(`/admin/products/${id}`, parsed.error.issues[0].path.join('.') + ': ' + parsed.error.issues[0].message);
  try {
    // add new links after the existing pictures
    const current = await prisma.product.findUnique({ where: { id }, select: { images: true } });
    const merged = [...new Set([...(current?.images ?? []), ...images])].slice(0, MAX_PRODUCT_IMAGES);
    await prisma.product.update({ where: { id }, data: { ...toData(parsed.data!), images: merged, features, faqs, crossSellIds: await cleanCrossSell(picked, id) } });
    await saveLinks(id, links);
    await audit(admin.email, 'product.update', 'Product', id, { name: parsed.data!.name, isActive: parsed.data!.isActive, platforms: links.map((l) => l.platform) });
  } catch {
    bounce(`/admin/products/${id}`, 'Could not save (is the slug already used?)');
  }
  revalidatePath('/', 'layout');
  redirect(`/admin/products/${id}?saved=1`);
}

export async function saveVariantAction(productId: string, variantId: string | null, fd: FormData) {
  const admin = await requireAdmin('MANAGER');
  const parsed = variantFormSchema.safeParse(Object.fromEntries(fd.entries()));
  if (!parsed.success) bounce(`/admin/products/${productId}`, parsed.error.issues[0].path.join('.') + ': ' + parsed.error.issues[0].message);
  const v = parsed.data!;
  if (v.priceRupees > v.mrpRupees) bounce(`/admin/products/${productId}`, 'Selling price cannot be higher than MRP');
  const data = { sku: v.sku, label: v.label, packQty: v.packQty, mrpPaise: toPaise(v.mrpRupees), pricePaise: toPaise(v.priceRupees), stock: v.stock, shippingPaise: toPaise(v.shippingRupees), size: v.size, finish: v.finish, finishColor: v.finishColor, storage: v.storage, weightKg: v.weightKg ?? null, imageUrl: v.imageUrl || null };
  try {
    const before = variantId ? await prisma.variant.findUnique({ where: { id: variantId }, select: { pricePaise: true, mrpPaise: true, stock: true } }) : null;
    if (variantId) await prisma.variant.update({ where: { id: variantId }, data });
    else await prisma.variant.create({ data: { ...data, productId } });
    // price and stock changes are what the README asks to audit
    await audit(admin.email, variantId ? 'variant.update' : 'variant.create', 'Variant', variantId, { productId, sku: data.sku, before, after: { pricePaise: data.pricePaise, mrpPaise: data.mrpPaise, stock: data.stock } });
    // stock went from nothing to something: tell the people who asked to be notified
    if (data.stock > 0 && (!before || before.stock <= 0)) await notifyBackInStock(productId);
  } catch {
    bounce(`/admin/products/${productId}`, 'Could not save variant (is the SKU already used?)');
  }
  revalidatePath('/', 'layout');
  redirect(`/admin/products/${productId}?saved=1`);
}

/** Save courier details; optionally mark the order shipped in the same step (the customer then gets the tracking link). */
export async function saveTrackingAction(orderId: string, markShipped: boolean, fd: FormData) {
  const admin = await requireAdmin();
  const t = parseTracking(fd);
  if ('error' in t) bounce(`/admin/orders/${orderId}`, t.error);
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { status: true } });
  if (!order || !['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED'].includes(order.status)) bounce(`/admin/orders/${orderId}`, 'Tracking can be added only to a paid order.');
  await prisma.order.update({ where: { id: orderId }, data: t as TrackingInput });
  await audit(admin.email, 'order.tracking', 'Order', orderId, t as TrackingInput);
  if (markShipped && order!.status === 'PROCESSING') {
    const r = await prisma.order.updateMany({ where: { id: orderId, status: 'PROCESSING' }, data: { status: 'SHIPPED', shippedAt: new Date() } });
    if (r.count === 1) {
      await audit(admin.email, 'order.status', 'Order', orderId, { from: 'PROCESSING', to: 'SHIPPED' });
      await notifyOrderStatus(orderId, 'SHIPPED');
    }
  }
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath(`/order`, 'layout');
  redirect(`/admin/orders/${orderId}?saved=1`);
}

/**
 * Write down a refund that was paid from the bank, UPI app or Razorpay dashboard. Money is not moved from here.
 * A full refund also marks the order Refunded (and tells the customer).
 */
export async function recordRefundAction(orderId: string, fd: FormData) {
  const admin = await requireAdmin('MANAGER');
  const o = await prisma.order.findUnique({ where: { id: orderId }, select: { status: true, totalPaise: true, refundedPaise: true } });
  if (!o || ['PENDING_PAYMENT', 'EXPIRED'].includes(o.status)) bounce(`/admin/orders/${orderId}`, 'Only a paid order can be refunded.');
  const amount = parseRefundPaise(String(fd.get('amount') ?? ''), o!.totalPaise - o!.refundedPaise);
  if (typeof amount !== 'number') bounce(`/admin/orders/${orderId}`, amount.error);
  const refundRef = String(fd.get('refundRef') ?? '').trim().slice(0, 80);
  const refundNote = String(fd.get('refundNote') ?? '').trim().slice(0, 300);
  if (!refundRef) bounce(`/admin/orders/${orderId}`, 'Enter the UTR or refund reference so the payment can be traced.');
  const total = o!.refundedPaise + (amount as number);
  await prisma.order.update({ where: { id: orderId }, data: { refundedPaise: total, refundedAt: new Date(), refundRef, refundNote } });
  await audit(admin.email, 'order.refund', 'Order', orderId, { amountPaise: amount, totalRefundedPaise: total, refundRef });
  if (total >= o!.totalPaise && canTransition(o!.status as Status, 'REFUNDED')) {
    const r = await prisma.order.updateMany({ where: { id: orderId, status: o!.status }, data: { status: 'REFUNDED' } });
    if (r.count === 1) {
      await audit(admin.email, 'order.status', 'Order', orderId, { from: o!.status, to: 'REFUNDED' });
      await notifyOrderStatus(orderId, 'REFUNDED');
    }
  }
  revalidatePath(`/admin/orders/${orderId}`);
  redirect(`/admin/orders/${orderId}?saved=1`);
}

export async function updateOrderStatusAction(orderId: string, to: Status) {
  const admin = await requireAdmin(to === 'REFUNDED' ? 'MANAGER' : 'SUPPORT');
  const from = await prisma.$transaction(async (tx) => {
    const o = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!o || !canTransition(o.status as Status, to)) return null;
    const r = await tx.order.updateMany({ where: { id: orderId, status: o.status }, data: { status: to, ...(to === 'DELIVERED' ? { deliveredAt: new Date() } : {}), ...(to === 'SHIPPED' ? { shippedAt: new Date() } : {}) } });
    if (r.count !== 1) return null;
    if (o.status === 'PENDING_PAYMENT' && to === 'CANCELLED') {
      for (const it of o.items) await tx.variant.update({ where: { id: it.variantId }, data: { stock: { increment: it.qty } } });
    }
    return o.status;
  });
  if (from) {
    await audit(admin.email, 'order.status', 'Order', orderId, { from, to });
    if (from !== 'PENDING_PAYMENT') await notifyOrderStatus(orderId, to); // nothing to tell for an unpaid order
    else if (to === 'CANCELLED') { // stock came back: wake any "notify me" waiters
      const items = await prisma.orderItem.findMany({ where: { orderId }, select: { variant: { select: { productId: true } } } });
      for (const pid of new Set(items.map((i) => i.variant.productId))) await notifyBackInStock(pid);
    }
  }
  revalidatePath(`/admin/orders/${orderId}`);
  redirect(`/admin/orders/${orderId}`);
}

/** Trending searches shown when a visitor clicks the search box: one phrase per line, up to 8. */
export async function saveTrendingAction(fd: FormData) {
  const admin = await requireAdmin('MANAGER');
  const terms = [...new Set(lines(fd.get('trending')).map((t) => t.replace(/\s+/g, ' ').slice(0, 40)).filter((t) => t.length >= 2))].slice(0, 8);
  await prisma.siteSetting.upsert({ where: { key: 'search.trending' }, update: { value: terms }, create: { key: 'search.trending', value: terms } });
  await audit(admin.email, 'search.trending', 'SiteSetting', 'search.trending', { terms });
  revalidatePath('/', 'layout');
  redirect('/admin/store?saved=1');
}

/** Soft delete (README §5): hidden everywhere, kept for old orders and invoices. Can be restored. */
export async function archiveProductAction(id: string, archive: boolean) {
  const admin = await requireAdmin('MANAGER');
  await prisma.product.update({ where: { id }, data: archive ? { deletedAt: new Date(), isActive: false } : { deletedAt: null } });
  await audit(admin.email, archive ? 'product.archive' : 'product.restore', 'Product', id);
  revalidatePath('/', 'layout');
  redirect(archive ? '/admin/products?archived=1' : `/admin/products/${id}?saved=1`);
}
