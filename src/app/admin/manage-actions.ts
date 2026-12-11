'use server';
// Admin actions for categories, coupons, reviews, blog, delivery zones and manual UPI verification.
// Every action re-checks the admin session (middleware is only the first line of defence) and is audited.
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { prisma } from '@/server/db';
import { requireAdmin } from '@/server/admin-auth';
import { audit } from '@/server/audit';
import { confirmManualUpiPayment, rejectUtr } from '@/server/orders';
import { defaultZone } from '@/server/delivery';
import { blogFormSchema, categoryFormSchema, couponFormSchema } from '@/lib/validators';
import { toPaise } from '@/lib/money';
import { slugify } from '@/lib/seo';
import { STATES } from '@/config/states';
import { cleanHeroLink, normalizeHero } from '@/lib/hero';
import { MAX_SHOWCASE, isModelKey } from '@/lib/showcase';
import { nextTicketStatuses, normalizeStoreInfo, type TicketStatus } from '@/lib/support';
import { saveStoreInfo } from '@/server/store-info';
import { IMAGE_TYPES } from '@/lib/product';
import { notifyBackInStock, notifyClaim } from '@/server/notify';
import { saveHeroSettings } from '@/server/hero';
import { planProductImport, type ExistingVariant } from '@/lib/product-import';

const bounce = (path: string, msg: string): never => redirect(`${path}${path.includes('?') ? '&' : '?'}error=${encodeURIComponent(msg)}`);
const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const opt = (fd: FormData, k: string) => str(fd, k) || undefined;
const isRedirect = (e: unknown) => Boolean(e && typeof e === 'object' && 'digest' in e && String((e as { digest: unknown }).digest).startsWith('NEXT_REDIRECT'));

// ---------- Categories ----------

export async function saveCategoryAction(id: string | null, fd: FormData) {
  const admin = await requireAdmin('MANAGER');
  const name = str(fd, 'name');
  const parsed = categoryFormSchema.safeParse({ name, slug: str(fd, 'slug') || slugify(name), description: str(fd, 'description'), image: str(fd, 'image'), sortOrder: str(fd, 'sortOrder') || 0, seoTitle: opt(fd, 'seoTitle'), seoDesc: opt(fd, 'seoDesc') });
  if (!parsed.success) bounce('/admin/categories', `${parsed.error.issues[0].path.join('.')}: ${parsed.error.issues[0].message}`);
  const d = parsed.data!;
  const data = { ...d, image: d.image || null, seoTitle: d.seoTitle ?? null, seoDesc: d.seoDesc ?? null };
  try {
    const c = id ? await prisma.category.update({ where: { id }, data }) : await prisma.category.create({ data });
    await audit(admin.email, id ? 'category.update' : 'category.create', 'Category', c.id, { name: c.name, slug: c.slug });
  } catch {
    bounce('/admin/categories', 'Could not save (is the slug already used?)');
  }
  revalidatePath('/', 'layout');
  redirect('/admin/categories?saved=1');
}

export async function deleteCategoryAction(id: string) {
  const admin = await requireAdmin('MANAGER');
  const count = await prisma.product.count({ where: { categoryId: id } });
  if (count > 0) bounce('/admin/categories', `This category still has ${count} product(s), including archived ones. Move them to another category first.`);
  await prisma.category.delete({ where: { id } });
  await audit(admin.email, 'category.delete', 'Category', id);
  revalidatePath('/', 'layout');
  redirect('/admin/categories?saved=1');
}

// ---------- Coupons ----------

const toDate = (v?: string) => (v ? new Date(`${v}T00:00:00+05:30`) : null); // dates typed in IST
const toEndOfDay = (v?: string) => (v ? new Date(`${v}T23:59:59+05:30`) : null);

export async function saveCouponAction(id: string | null, fd: FormData) {
  const admin = await requireAdmin('MANAGER');
  const back = id ? `/admin/coupons/${id}` : '/admin/coupons';
  const parsed = couponFormSchema.safeParse({
    code: str(fd, 'code'), description: str(fd, 'description'), kind: str(fd, 'kind'), value: str(fd, 'value'),
    minOrderRupees: str(fd, 'minOrderRupees') || 0, maxDiscountRupees: opt(fd, 'maxDiscountRupees'), startsAt: opt(fd, 'startsAt'), endsAt: opt(fd, 'endsAt'),
    usageLimit: opt(fd, 'usageLimit'), isActive: fd.get('isActive') === 'on',
  });
  const isPublic = fd.get('isPublic') === 'on';
  if (!parsed.success) bounce(back, `${parsed.error.issues[0].path.join('.')}: ${parsed.error.issues[0].message}`);
  const d = parsed.data!;
  if (d.kind === 'PERCENT' && (d.value < 1 || d.value > 90 || !Number.isInteger(d.value))) bounce(back, 'Percent coupons must be a whole number from 1 to 90.');
  const data = {
    code: d.code, description: d.description, kind: d.kind,
    value: d.kind === 'PERCENT' ? d.value : toPaise(d.value),
    minOrderPaise: toPaise(d.minOrderRupees),
    maxDiscountPaise: d.kind === 'PERCENT' && d.maxDiscountRupees ? toPaise(d.maxDiscountRupees) : null,
    startsAt: toDate(d.startsAt), endsAt: toEndOfDay(d.endsAt), usageLimit: d.usageLimit ?? null, isActive: d.isActive, isPublic,
  };
  if (data.startsAt && data.endsAt && data.endsAt < data.startsAt) bounce(back, 'End date is before the start date.');
  try {
    const c = id ? await prisma.coupon.update({ where: { id }, data }) : await prisma.coupon.create({ data });
    await audit(admin.email, id ? 'coupon.update' : 'coupon.create', 'Coupon', c.id, { code: c.code, kind: c.kind, value: c.value, isActive: c.isActive });
  } catch (e) {
    if (isRedirect(e)) throw e;
    bounce(back, 'Could not save (is the code already used?)');
  }
  redirect('/admin/coupons?saved=1');
}

// ---------- Reviews ----------

export async function moderateReviewAction(id: string, to: 'APPROVED' | 'REJECTED' | 'DELETE') {
  const admin = await requireAdmin();
  const r = await prisma.review.findUnique({ where: { id }, include: { product: { select: { slug: true } } } });
  if (!r) redirect('/admin/reviews');
  if (to === 'DELETE') await prisma.review.delete({ where: { id } });
  else await prisma.review.update({ where: { id }, data: { status: to } });
  await audit(admin.email, `review.${to.toLowerCase()}`, 'Review', id, { productSlug: r!.product.slug, rating: r!.rating });
  revalidatePath(`/product/${r!.product.slug}`);
  redirect('/admin/reviews');
}

// ---------- Blog ----------

export async function saveBlogAction(id: string | null, fd: FormData) {
  const admin = await requireAdmin('MANAGER');
  const back = id ? `/admin/blog/${id}` : '/admin/blog/new';
  const title = str(fd, 'title');
  const parsed = blogFormSchema.safeParse({ title, slug: str(fd, 'slug') || slugify(title), excerpt: str(fd, 'excerpt'), body: String(fd.get('body') ?? ''), coverImage: str(fd, 'coverImage'), seoTitle: opt(fd, 'seoTitle'), seoDesc: opt(fd, 'seoDesc'), isPublished: fd.get('isPublished') === 'on' });
  if (!parsed.success) bounce(back, `${parsed.error.issues[0].path.join('.')}: ${parsed.error.issues[0].message}`);
  const d = parsed.data!;
  const existing = id ? await prisma.blogPost.findUnique({ where: { id }, select: { publishedAt: true, slug: true } }) : null;
  const data = { ...d, coverImage: d.coverImage || null, seoTitle: d.seoTitle ?? null, seoDesc: d.seoDesc ?? null, publishedAt: d.isPublished ? (existing?.publishedAt ?? new Date()) : existing?.publishedAt ?? null };
  let postId = id;
  try {
    const p = id ? await prisma.blogPost.update({ where: { id }, data }) : await prisma.blogPost.create({ data });
    postId = p.id;
    await audit(admin.email, id ? 'blog.update' : 'blog.create', 'BlogPost', p.id, { title: p.title, isPublished: p.isPublished });
  } catch {
    bounce(back, 'Could not save (is the slug already used?)');
  }
  revalidatePath('/blog');
  revalidatePath(`/blog/${d.slug}`);
  if (existing && existing.slug !== d.slug) revalidatePath(`/blog/${existing.slug}`);
  redirect(`/admin/blog/${postId}?saved=1`);
}

export async function deleteBlogAction(id: string) {
  const admin = await requireAdmin('MANAGER');
  const p = await prisma.blogPost.delete({ where: { id } }).catch(() => null);
  if (p) {
    await audit(admin.email, 'blog.delete', 'BlogPost', id, { title: p.title });
    revalidatePath('/blog');
    revalidatePath(`/blog/${p.slug}`);
  }
  redirect('/admin/blog');
}

// ---------- Delivery zones ----------

/**
 * One form for all states. A row that differs from the code defaults is saved; a row that matches them is
 * removed, so later changes to the defaults (store.ts / SERVICEABLE_STATES) still apply to it.
 */
export async function saveDeliveryZonesAction(fd: FormData) {
  const admin = await requireAdmin('MANAGER');
  const rows = STATES.map(({ code, name }) => ({
    code, name,
    min: Number(fd.get(`min_${code}`)),
    max: Number(fd.get(`max_${code}`)),
    extra: Number(fd.get(`extra_${code}`) || 0),
    serviceable: fd.get(`ok_${code}`) === 'on',
  }));
  const bad = rows.find((r) => !Number.isInteger(r.min) || !Number.isInteger(r.max) || r.min < 1 || r.max < r.min || r.max > 90 || !(r.extra >= 0 && r.extra <= 100_000));
  if (bad) bounce('/admin/delivery', `${bad.name}: delivery days must be whole numbers from 1 to 90 (min ≤ max) and the extra charge ₹0 to ₹1,00,000.`);

  const custom: string[] = [];
  const reset: string[] = [];
  for (const r of rows) {
    const d = defaultZone(r.code);
    if (r.serviceable === d.serviceable && r.min === d.minDays && r.max === d.maxDays && r.extra === 0) { reset.push(r.code); continue; }
    const data = { serviceable: r.serviceable, minDays: r.min, maxDays: r.max, extraShippingPaise: toPaise(r.extra) };
    await prisma.deliveryZone.upsert({ where: { stateCode: r.code }, update: data, create: { stateCode: r.code, ...data } });
    custom.push(r.code);
  }
  await prisma.deliveryZone.deleteMany({ where: { stateCode: { in: reset } } });
  await audit(admin.email, 'delivery.update', 'DeliveryZone', null, { custom });
  redirect('/admin/delivery?saved=1');
}

// ---------- Manual UPI ----------

export async function confirmUtrAction(orderId: string) {
  const admin = await requireAdmin('MANAGER');
  const r = await confirmManualUpiPayment(orderId);
  await audit(admin.email, 'payment.manual_upi.confirm', 'Order', orderId, { result: r });
  if (r !== 'PAID' && r !== 'ALREADY_PAID') bounce(`/admin/orders/${orderId}`, r === 'UTR_USED' ? 'This UTR is already recorded on another order.' : r === 'NO_UTR' ? 'The customer has not sent a UTR yet.' : 'Could not confirm this payment.');
  revalidatePath(`/admin/orders/${orderId}`);
  redirect(`/admin/orders/${orderId}`);
}

export async function rejectUtrAction(orderId: string) {
  const admin = await requireAdmin('MANAGER');
  const ok = await rejectUtr(orderId);
  await audit(admin.email, 'payment.manual_upi.reject', 'Order', orderId, { ok });
  revalidatePath(`/admin/orders/${orderId}`);
  redirect(`/admin/orders/${orderId}`);
}

// ---------- Homepage hero ----------

export async function saveHeroSettingsAction(fd: FormData) {
  const admin = await requireAdmin('MANAGER');
  const raw = { mode: str(fd, 'mode'), headline: str(fd, 'headline'), subline: str(fd, 'subline'), ctaLabel: str(fd, 'ctaLabel'), ctaHref: str(fd, 'ctaHref'), speedSec: str(fd, 'speedSec') };
  if (raw.ctaHref && cleanHeroLink(raw.ctaHref) === null) bounce('/admin/hero', 'The button link must start with / (a page on this site) or https://.');
  const settings = normalizeHero(raw);
  await saveHeroSettings(settings);
  await audit(admin.email, 'hero.settings', 'SiteSetting', 'hero', { mode: settings.mode });
  revalidatePath('/');
  redirect('/admin/hero?saved=1');
}

/** The showcase is edited as a whole: up to 5 rows, in the order given. */
export async function saveShowcaseAction(fd: FormData) {
  const admin = await requireAdmin('MANAGER');
  const rows: { productId: string; media: 'MODEL' | 'PHOTO'; model: string }[] = [];
  for (let n = 0; n < MAX_SHOWCASE; n++) {
    const productId = str(fd, `product_${n}`);
    if (!productId) continue;
    if (rows.some((r) => r.productId === productId)) bounce('/admin/hero', 'Choose each product only once.');
    const model = str(fd, `model_${n}`);
    rows.push({ productId, media: str(fd, `media_${n}`) === 'PHOTO' ? 'PHOTO' : 'MODEL', model: isModelKey(model) ? model : 'bed' });
  }
  const found = await prisma.product.count({ where: { id: { in: rows.map((r) => r.productId) } } });
  if (found !== rows.length) bounce('/admin/hero', 'One of the chosen products no longer exists.');
  await prisma.$transaction([
    prisma.showcaseItem.deleteMany({}),
    ...rows.map((r, n) => prisma.showcaseItem.create({ data: { ...r, sortOrder: n } })),
  ]);
  await audit(admin.email, 'hero.showcase', 'SiteSetting', 'showcase', { products: rows.length });
  revalidatePath('/');
  redirect('/admin/hero?saved=1');
}

export async function updateSlideAction(id: string, fd: FormData) {
  const admin = await requireAdmin('MANAGER');
  const link = cleanHeroLink(str(fd, 'link'));
  if (link === null) bounce('/admin/hero', 'The link must start with / (a page on this site) or https://.');
  const title = str(fd, 'title').slice(0, 80);
  await prisma.heroSlide.update({ where: { id }, data: { title, subtitle: str(fd, 'subtitle').slice(0, 160), linkUrl: link || null, isActive: fd.get('isActive') === 'on' } });
  await prisma.siteImage.updateMany({ where: { slides: { some: { id } } }, data: { alt: title } });
  await audit(admin.email, 'hero.slide.update', 'HeroSlide', id);
  revalidatePath('/');
  redirect('/admin/hero?saved=1');
}

/** Swap this slide with its neighbour (same kind) to change the order. */
export async function moveSlideAction(id: string, dir: 'up' | 'down') {
  await requireAdmin('MANAGER');
  const cur = await prisma.heroSlide.findUnique({ where: { id } });
  if (cur) {
    const all = await prisma.heroSlide.findMany({ where: { kind: cur.kind }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }], select: { id: true } });
    const i = all.findIndex((x) => x.id === id);
    const j = dir === 'up' ? i - 1 : i + 1;
    if (i >= 0 && j >= 0 && j < all.length) {
      const order = all.map((x) => x.id);
      [order[i], order[j]] = [order[j], order[i]];
      await prisma.$transaction(order.map((sid, n) => prisma.heroSlide.update({ where: { id: sid }, data: { sortOrder: n + 1 } })));
    }
  }
  revalidatePath('/');
  redirect('/admin/hero');
}

export async function deleteSlideAction(id: string) {
  const admin = await requireAdmin('MANAGER');
  const s = await prisma.heroSlide.findUnique({ where: { id }, select: { imageId: true } });
  if (s) {
    await prisma.heroSlide.delete({ where: { id } });
    await prisma.siteImage.deleteMany({ where: { id: s.imageId, slides: { none: {} } } }); // free the stored bytes
    await audit(admin.email, 'hero.slide.delete', 'HeroSlide', id);
  }
  revalidatePath('/');
  redirect('/admin/hero');
}

// ---------- Claims ----------

export async function updateClaimAction(id: string, fd: FormData) {
  const admin = await requireAdmin();
  const back = `/admin/claims/${id}`;
  const to = str(fd, 'status') as TicketStatus | '';
  const note = str(fd, 'note').slice(0, 1000);
  const notes = str(fd, 'adminNotes').slice(0, 3000);
  const result = await prisma.$transaction(async (tx) => {
    const t = await tx.supportTicket.findUnique({ where: { id }, select: { status: true, orderId: true } });
    if (!t) return 'missing' as const;
    if (!to) {
      await tx.supportTicket.update({ where: { id }, data: { adminNotes: notes } });
      return 'noted' as const;
    }
    if (!nextTicketStatuses(t.status).includes(to)) return 'bad' as const;
    // only one of two admins clicking at once moves the claim
    const r = await tx.supportTicket.updateMany({ where: { id, status: t.status }, data: { status: to, adminNotes: notes } });
    if (r.count !== 1) return 'bad' as const;
    await tx.ticketEvent.create({ data: { ticketId: id, status: to, note, actor: admin.email } });
    // a refunded claim marks the order refunded too, when the order status allows it
    if (to === 'REFUNDED') await tx.order.updateMany({ where: { id: t.orderId, status: { in: ['PAID', 'PROCESSING', 'DELIVERED'] } }, data: { status: 'REFUNDED' } });
    return 'moved' as const;
  });
  if (result === 'bad' || result === 'missing') bounce(back, 'That status change is not allowed.');
  await audit(admin.email, 'claim.update', 'SupportTicket', id, { to: to || null });
  if (result === 'moved') await notifyClaim(id);
  revalidatePath(back);
  redirect(`${back}?saved=1`);
}

// ---------- Enquiries ----------

export async function updateLeadAction(id: string, fd: FormData) {
  const admin = await requireAdmin();
  const status = str(fd, 'status');
  if (!['NEW', 'CONTACTED', 'QUOTED', 'WON', 'LOST'].includes(status)) bounce(`/admin/leads/${id}`, 'Choose a status.');
  await prisma.lead.update({ where: { id }, data: { status: status as 'NEW', notes: str(fd, 'notes').slice(0, 3000) } });
  await audit(admin.email, 'lead.update', 'Lead', id, { status });
  redirect(`/admin/leads/${id}?saved=1`);
}

/** DPDP: remove an enquiry and its photos when it is no longer needed. */
export async function deleteLeadAction(id: string) {
  const admin = await requireAdmin();
  await prisma.lead.delete({ where: { id } });
  await audit(admin.email, 'lead.delete', 'Lead', id);
  redirect('/admin/leads');
}

// ---------- Store details and policy terms ----------

/** Quick stock count from the Stock page. A restock from zero wakes the "notify me" list. */
export async function setStockAction(variantId: string, fd: FormData) {
  const admin = await requireAdmin('MANAGER');
  const stock = Number(String(fd.get('stock') ?? '').trim());
  if (!Number.isInteger(stock) || stock < 0 || stock > 100_000) bounce('/admin/inventory', 'Enter a whole number of pieces (0 or more).');
  const before = await prisma.variant.findUnique({ where: { id: variantId }, select: { stock: true, sku: true, productId: true } });
  if (!before) bounce('/admin/inventory', 'Variant not found.');
  await prisma.variant.update({ where: { id: variantId }, data: { stock } });
  await audit(admin.email, 'variant.stock', 'Variant', variantId, { sku: before!.sku, from: before!.stock, to: stock });
  if (stock > 0 && before!.stock <= 0) await notifyBackInStock(before!.productId);
  revalidatePath('/', 'layout');
  redirect(`/admin/inventory?saved=1#v-${variantId}`);
}

/** Bulk price / stock update from a CSV. "Check only" shows the result without saving. */
export async function importProductsAction(fd: FormData) {
  const admin = await requireAdmin('MANAGER');
  const file = fd.get('file');
  if (!(file instanceof File) || file.size === 0) bounce('/admin/products/import', 'Choose a CSV file.');
  if ((file as File).size > 2_000_000) bounce('/admin/products/import', 'The file is larger than 2 MB.');
  const existing = await prisma.variant.findMany({ select: { id: true, sku: true, pricePaise: true, mrpPaise: true, stock: true, shippingPaise: true, packQty: true, productId: true } });
  const plan = planProductImport(await (file as File).text(), existing);
  const errors = encodeURIComponent(plan.errors.slice(0, 12).join('\n') + (plan.errors.length > 12 ? `\n…and ${plan.errors.length - 12} more` : ''));
  if (fd.get('checkOnly') === 'on') redirect(`/admin/products/import?checked=${plan.changes.length}&unchanged=${plan.unchanged}&errors=${errors}`);

  const before = new Map(existing.map((e) => [e.id, e]));
  await prisma.$transaction(plan.changes.map((c) => prisma.variant.update({ where: { id: c.id }, data: c.data })));
  for (const c of plan.changes) await audit(admin.email, 'variant.import', 'Variant', c.id, { sku: c.sku, before: Object.fromEntries(Object.keys(c.data).map((k) => [k, before.get(c.id)![k as keyof ExistingVariant]])), after: c.data });
  const restocked = new Set(plan.changes.filter((c) => (c.data.stock ?? 0) > 0 && before.get(c.id)!.stock <= 0).map((c) => before.get(c.id)!.productId));
  for (const pid of restocked) await notifyBackInStock(pid);
  revalidatePath('/', 'layout');
  redirect(`/admin/products/import?applied=${plan.changes.length}&unchanged=${plan.unchanged}&errors=${errors}`);
}

export async function saveStoreInfoAction(fd: FormData) {
  const admin = await requireAdmin('OWNER');
  const info = normalizeStoreInfo(Object.fromEntries(fd.entries()));
  for (const k of ['instagram', 'facebook', 'youtube', 'pinterest'] as const) {
    if (str(fd, k) && !info[k]) bounce('/admin/store', `${k}: use a full https:// link.`);
  }
  await saveStoreInfo(info);
  await audit(admin.email, 'store.update', 'SiteSetting', 'store');
  revalidatePath('/', 'layout');
  redirect('/admin/store?saved=1');
}

// ---------- Product gallery ----------

export async function moveProductImageAction(productId: string, url: string, dir: 'up' | 'down') {
  await requireAdmin('MANAGER');
  const p = await prisma.product.findUnique({ where: { id: productId }, select: { images: true } });
  if (p) {
    const images = [...p.images];
    const i = images.indexOf(url);
    const j = dir === 'up' ? i - 1 : i + 1;
    if (i >= 0 && j >= 0 && j < images.length) {
      [images[i], images[j]] = [images[j], images[i]];
      await prisma.product.update({ where: { id: productId }, data: { images } });
    }
  }
  revalidatePath('/', 'layout');
  redirect(`/admin/products/${productId}#images`);
}

export async function removeProductImageAction(productId: string, url: string) {
  const admin = await requireAdmin('MANAGER');
  const p = await prisma.product.findUnique({ where: { id: productId }, select: { images: true } });
  if (p) {
    await prisma.product.update({ where: { id: productId }, data: { images: p.images.filter((u) => u !== url) } });
    await prisma.variant.updateMany({ where: { productId, imageUrl: url }, data: { imageUrl: null } });
    const id = /^\/media\/([a-z0-9]+)$/.exec(url)?.[1];
    // free the stored bytes once no product or banner uses the picture
    if (id && !(await prisma.product.findFirst({ where: { images: { has: url } }, select: { id: true } }))) {
      await prisma.siteImage.deleteMany({ where: { id, slides: { none: {} } } });
    }
    await audit(admin.email, 'product.image.remove', 'Product', productId);
  }
  revalidatePath('/', 'layout');
  redirect(`/admin/products/${productId}#images`);
}

export async function saveImageAltAction(productId: string, imageId: string, fd: FormData) {
  await requireAdmin('MANAGER');
  const type = str(fd, 'imageType');
  await prisma.siteImage.updateMany({ where: { id: imageId }, data: { alt: str(fd, 'alt').slice(0, 120), imageType: (IMAGE_TYPES as readonly string[]).includes(type) ? type : '' } });
  revalidatePath('/', 'layout');
  redirect(`/admin/products/${productId}#images`);
}
