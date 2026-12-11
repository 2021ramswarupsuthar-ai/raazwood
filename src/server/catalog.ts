import 'server-only';
import { cache } from 'react';
import type { Prisma } from '@prisma/client';
import { prisma } from './db';
import { bestCouponPrice, leadLabel, type PublicCoupon } from '@/lib/product';
import { MODEL_KEYS, modelForCategory, renderUrl } from '@/lib/showcase';

export type CardProduct = {
  id: string;
  slug: string;
  name: string;
  shortDesc: string;
  image: string;
  image2: string | null;
  illustrative: boolean; // the picture is one of our 3D renders, not a photo
  category: { slug: string; name: string };
  fromPricePaise: number;
  fromMrpPaise: number;
  inStock: boolean;
  variantCount: number;
  quickAdd: { variantId: string; label: string; pricePaise: number } | null;
  lead: string;
  madeToOrder: boolean;
  rating: { average: number; count: number };
  coupon: { code: string; payPaise: number } | null;
  isBestseller: boolean;
  createdAt: number;
};

// Visible on the storefront = active and not archived.
const VISIBLE = { isActive: true, deletedAt: null } as const;

export const NEW_LAUNCH_DAYS = 60;

/** Coupons the owner marked public: used for the Offers page and the "you pay with coupon" line. */
export const getPublicCoupons = cache(async (): Promise<(PublicCoupon & { endsAt: Date | null })[]> => {
  const now = new Date();
  const rows = await prisma.coupon.findMany({
    where: { isPublic: true, isActive: true, AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gte: now } }] }] },
    orderBy: { createdAt: 'desc' },
  });
  return rows.filter((c) => c.usageLimit === null || c.usedCount < c.usageLimit);
});

const INCLUDE = {
  category: true,
  variants: { orderBy: { pricePaise: 'asc' } },
  reviews: { where: { status: 'APPROVED' }, select: { rating: true } },
} satisfies Prisma.ProductInclude;

type Loaded = Prisma.ProductGetPayload<{ include: typeof INCLUDE }>;

async function load(where: Prisma.ProductWhereInput = {}): Promise<Loaded[]> {
  return prisma.product.findMany({ where: { ...VISIBLE, ...where }, include: INCLUDE, orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }] });
}

export const isRender = (url: string) => MODEL_KEYS.some((m) => url === renderUrl(m));

export function productImage(images: string[], categorySlug: string): string {
  return images[0] ?? renderUrl(modelForCategory(categorySlug));
}

export function toCard(p: Loaded, coupons: PublicCoupon[] = []): CardProduct {
  const cheapest = p.variants[0];
  const stocked = p.variants.find((v) => v.stock > 0);
  const count = p.reviews.length;
  const image = productImage(p.images, p.category.slug);
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    shortDesc: p.shortDesc,
    image,
    image2: p.images[1] ?? null,
    illustrative: isRender(image),
    category: { slug: p.category.slug, name: p.category.name },
    fromPricePaise: cheapest?.pricePaise ?? 0,
    fromMrpPaise: cheapest?.mrpPaise ?? 0,
    inStock: Boolean(stocked),
    variantCount: p.variants.length,
    quickAdd: stocked ? { variantId: stocked.id, label: stocked.label, pricePaise: stocked.pricePaise } : null,
    lead: leadLabel(p),
    madeToOrder: p.fulfilmentType !== 'READY_TO_SHIP',
    rating: { count, average: count ? Math.round((p.reviews.reduce((s, r) => s + r.rating, 0) / count) * 10) / 10 : 0 },
    coupon: cheapest ? bestCouponPrice(cheapest.pricePaise, coupons) : null,
    isBestseller: p.isBestseller,
    createdAt: p.createdAt.getTime(),
  };
}

const toCards = async (rows: Loaded[]) => {
  const coupons = await getPublicCoupons().catch(() => []);
  return rows.map((p) => toCard(p, coupons));
};

export async function getCategories() {
  return prisma.category.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
}

export async function getCategory(slug: string) {
  return prisma.category.findUnique({ where: { slug } });
}

// ---------- filtering ----------
export const FILTER_KEYS = ['room', 'size', 'finish', 'wood', 'storage', 'seats', 'collection'] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];

export type ListOpts = {
  categorySlug?: string;
  q?: string;
  sort?: string;
  featured?: boolean;
  bestseller?: boolean;
  newOnly?: boolean;
  take?: number;
  minPaise?: number;
  maxPaise?: number;
  inStock?: boolean;
  filters?: Partial<Record<FilterKey, string>>;
};

function valuesOf(p: Loaded, key: FilterKey): string[] {
  switch (key) {
    case 'size': return [...new Set(p.variants.map((v) => v.size).filter(Boolean))];
    case 'finish': return [...new Set([...p.variants.map((v) => v.finish), p.finish].filter(Boolean))];
    case 'storage': return [...new Set([...p.variants.map((v) => v.storage), p.storageType].filter(Boolean))];
    case 'seats': return p.seats ? [String(p.seats)] : [];
    case 'room': return p.room ? [p.room] : [];
    case 'wood': return p.wood ? [p.wood] : [];
    case 'collection': return p.collection ? [p.collection] : [];
  }
}

function textWhere(q: string): Prisma.ProductWhereInput {
  return {
    OR: [
      { name: { contains: q, mode: 'insensitive' } },
      { shortDesc: { contains: q, mode: 'insensitive' } },
      { material: { contains: q, mode: 'insensitive' } },
      { finish: { contains: q, mode: 'insensitive' } },
      { category: { name: { contains: q, mode: 'insensitive' } } },
    ],
  };
}

function baseWhere(opts: ListOpts): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = opts.q ? textWhere(opts.q) : {};
  if (opts.categorySlug) where.category = { slug: opts.categorySlug };
  if (opts.featured) where.isFeatured = true;
  if (opts.bestseller) where.isBestseller = true;
  if (opts.newOnly) where.createdAt = { gte: new Date(Date.now() - NEW_LAUNCH_DAYS * 86_400_000) };
  return where;
}

const saving = (c: CardProduct) => (c.fromMrpPaise - c.fromPricePaise) / (c.fromMrpPaise || 1);

/** ~100 listings at launch (README §1A), so filtering and sorting in memory is simple and fast enough. */
function refine(rows: Loaded[], cards: CardProduct[], opts: ListOpts): CardProduct[] {
  const price = (p: Loaded) => p.variants[0]?.pricePaise ?? 0;
  const keep = new Set(
    rows
      .filter((p) => FILTER_KEYS.every((k) => !opts.filters?.[k] || valuesOf(p, k).includes(opts.filters[k]!)))
      .filter((p) => opts.minPaise === undefined || price(p) >= opts.minPaise)
      .filter((p) => opts.maxPaise === undefined || price(p) <= opts.maxPaise)
      .filter((p) => !opts.inStock || p.variants.some((v) => v.stock > 0))
      .map((p) => p.id),
  );
  const out = cards.filter((c) => keep.has(c.id));
  if (opts.sort === 'price-asc') out.sort((a, b) => a.fromPricePaise - b.fromPricePaise);
  if (opts.sort === 'price-desc') out.sort((a, b) => b.fromPricePaise - a.fromPricePaise);
  if (opts.sort === 'discount') out.sort((a, b) => saving(b) - saving(a));
  if (opts.sort === 'new') out.sort((a, b) => b.createdAt - a.createdAt);
  return opts.take ? out.slice(0, opts.take) : out;
}

export async function listProducts(opts: ListOpts = {}) {
  const rows = await load(baseWhere(opts));
  return refine(rows, await toCards(rows), opts);
}

export type Facets = Record<FilterKey, string[]>;

export const PAGE_SIZE = 12;

export async function listProductsPage(opts: ListOpts & { page?: number }) {
  const rows = await load(baseWhere(opts));
  const all = refine(rows, await toCards(rows), { ...opts, take: undefined });
  // choices come from everything in this category / search, so a filter never hides its own alternatives
  const facets = Object.fromEntries(
    FILTER_KEYS.map((k) => [k, [...new Set(rows.flatMap((p) => valuesOf(p, k)))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))]),
  ) as Facets;
  const pages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.floor(opts.page ?? 1)), pages);
  return { items: all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: all.length, page, pages, facets };
}

export const emptyPage = () => ({ items: [] as CardProduct[], total: 0, page: 1, pages: 1, facets: Object.fromEntries(FILTER_KEYS.map((k) => [k, [] as string[]])) as Facets });

/** Admin-curated trending searches (Admin > Store details). Empty until the owner adds some. */
export async function getTrendingSearches(): Promise<string[]> {
  const row = await prisma.siteSetting.findUnique({ where: { key: 'search.trending' } }).catch(() => null);
  return Array.isArray(row?.value) ? (row!.value as unknown[]).filter((x): x is string => typeof x === 'string').slice(0, 8) : [];
}

/** Header search box suggestions. */
export async function suggestProducts(q: string, take = 6) {
  const rows = await prisma.product.findMany({
    where: { ...VISIBLE, ...textWhere(q) },
    select: { slug: true, name: true, images: true, category: { select: { name: true } }, variants: { select: { pricePaise: true }, orderBy: { pricePaise: 'asc' }, take: 1 } },
    orderBy: [{ isFeatured: 'desc' }, { name: 'asc' }],
    take,
  });
  return rows.map((r) => ({ slug: r.slug, name: r.name, category: r.category.name, image: r.images[0] ?? null, fromPricePaise: r.variants[0]?.pricePaise ?? 0 }));
}

export async function getProductBySlug(slug: string) {
  return prisma.product.findFirst({
    where: { slug, ...VISIBLE },
    include: { category: true, variants: { orderBy: { pricePaise: 'asc' } }, marketplaces: true },
  });
}

export async function getRelated(categoryId: string, excludeId: string) {
  let rows = await load({ categoryId, NOT: { id: excludeId } });
  if (rows.length === 0) rows = await load({ NOT: { id: excludeId } });
  return (await toCards(rows)).slice(0, 4);
}

/** Everything the quick-view window needs to show options and add to cart without leaving the list. */
export async function getQuickView(slug: string) {
  const [p, coupons] = await Promise.all([getProductBySlug(slug), getPublicCoupons().catch(() => [])]);
  if (!p) return null;
  const image = productImage(p.images, p.category.slug);
  return {
    product: { id: p.id, slug: p.slug, name: p.name, image, lead: leadLabel(p), shortDesc: p.shortDesc, category: p.category.name },
    variants: p.variants.map((v) => ({ id: v.id, sku: v.sku, label: v.label, packQty: v.packQty, pricePaise: v.pricePaise, mrpPaise: v.mrpPaise, stock: v.stock, size: v.size, finish: v.finish, finishColor: v.finishColor, storage: v.storage, imageUrl: v.imageUrl })),
    coupons: coupons.map((c) => ({ code: c.code, kind: c.kind, value: c.value, minOrderPaise: c.minOrderPaise, maxDiscountPaise: c.maxDiscountPaise, startsAt: c.startsAt, endsAt: c.endsAt, isActive: c.isActive, usageLimit: null, usedCount: 0, description: '' })),
  };
}

/** Hand-picked "complete the room" products, in the order the admin chose. Hidden/archived ones drop out. */
export async function getCrossSell(ids: string[]) {
  if (ids.length === 0) return [];
  const cards = await toCards(await load({ id: { in: ids } }));
  return ids.flatMap((id) => cards.find((c) => c.id === id) ?? []);
}

/** Cards for a list of slugs (recently viewed), keeping the order given. Unknown or hidden slugs are skipped. */
export async function getCardsBySlugs(slugs: string[]) {
  if (slugs.length === 0) return [];
  const cards = await toCards(await load({ slug: { in: slugs } }));
  return slugs.flatMap((s) => cards.find((c) => c.slug === s) ?? []);
}

/** Cards for a list of product ids (a guest's wishlist), keeping the order given. */
export async function getCardsByIds(ids: string[]) {
  if (ids.length === 0) return [];
  const cards = await toCards(await load({ id: { in: ids } }));
  return ids.flatMap((id) => cards.find((c) => c.id === id) ?? []);
}

export async function getWishlistCards(customerId: string) {
  const rows = await load({ wishlistedBy: { some: { customerId } } });
  return toCards(rows);
}

export async function getApprovedReviews(productId: string) {
  const reviews = await prisma.review.findMany({
    where: { productId, status: 'APPROVED' },
    orderBy: { createdAt: 'desc' },
    select: { id: true, rating: true, title: true, body: true, authorName: true, city: true, verified: true, createdAt: true, photoConsentAt: true, photos: { select: { id: true }, orderBy: { createdAt: 'asc' } } },
    take: 50,
  });
  const count = reviews.length;
  const average = count ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / count) * 10) / 10 : 0;
  return { reviews, count, average };
}

/** Photo ids of a review that may be shown publicly (the customer allowed it). */
export const publicPhotoIds = (r: { photoConsentAt: Date | null; photos: { id: string }[] }) => (r.photoConsentAt ? r.photos.map((p) => p.id) : []);

/** Customer stories: approved reviews that come with photos the customer allowed us to show. Newest first. */
export async function getCustomerStories(take = 24) {
  const rows = await prisma.review.findMany({
    where: { status: 'APPROVED', photoConsentAt: { not: null }, photos: { some: {} }, product: VISIBLE },
    orderBy: [{ verified: 'desc' }, { createdAt: 'desc' }],
    take,
    select: { id: true, rating: true, title: true, body: true, authorName: true, city: true, verified: true, createdAt: true, photos: { select: { id: true }, orderBy: { createdAt: 'asc' } }, product: { select: { name: true, slug: true } } },
  });
  return rows;
}

/** Latest approved reviews across the store, for the homepage. Only real, moderated reviews. */
export async function getRecentReviews(take = 3) {
  return prisma.review.findMany({
    where: { status: 'APPROVED', product: VISIBLE },
    orderBy: [{ verified: 'desc' }, { createdAt: 'desc' }],
    take,
    select: { id: true, rating: true, title: true, body: true, authorName: true, city: true, verified: true, product: { select: { name: true, slug: true } } },
  });
}
