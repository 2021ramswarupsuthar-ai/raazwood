import 'server-only';
import { prisma } from './db';
import { effectiveMode, normalizeHero, type HeroSettings, type ShownHero } from '@/lib/hero';
import { MAX_SHOWCASE, isModelKey, modelForCategory, renderUrl, type ModelKey } from '@/lib/showcase';

const KEY = 'hero';

export async function getHeroSettings(): Promise<HeroSettings> {
  const row = await prisma.siteSetting.findUnique({ where: { key: KEY } }).catch(() => null);
  return normalizeHero(row?.value);
}

export async function saveHeroSettings(s: HeroSettings): Promise<void> {
  await prisma.siteSetting.upsert({ where: { key: KEY }, update: { value: s }, create: { key: KEY, value: s } });
}

export type BannerSlide = { id: string; imageId: string; width: number; height: number; title: string; subtitle: string; linkUrl: string | null; alt: string };

export type ShowcaseProduct = {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  pricePaise: number;
  mrpPaise: number;
  media: 'MODEL' | 'PHOTO';
  model: ModelKey;
  poster: string;
  variant: { id: string; label: string; stock: number } | null;
};

export async function getShowcase(): Promise<ShowcaseProduct[]> {
  const rows = await prisma.showcaseItem.findMany({
    where: { product: { isActive: true, deletedAt: null } },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    take: MAX_SHOWCASE,
    include: { product: { include: { category: { select: { slug: true } }, variants: { orderBy: { pricePaise: 'asc' } } } } },
  });
  return rows.flatMap((r) => {
    const p = r.product;
    const v = p.variants.find((x) => x.stock > 0) ?? p.variants[0];
    if (!v) return [];
    const model = isModelKey(r.model) ? r.model : modelForCategory(p.category.slug);
    const media = r.media === 'PHOTO' && p.images[0] ? 'PHOTO' : 'MODEL';
    return [{
      id: p.id,
      slug: p.slug,
      name: p.name,
      tagline: p.shortDesc,
      pricePaise: v.pricePaise,
      mrpPaise: v.mrpPaise,
      media,
      model,
      poster: media === 'PHOTO' ? p.images[0] : renderUrl(model),
      variant: { id: v.id, label: v.label, stock: v.stock },
    } satisfies ShowcaseProduct];
  });
}

/** What the homepage should show right now. Anything missing or broken falls back to the static brand hero. */
export async function getHeroForHome(): Promise<{ settings: HeroSettings; mode: ShownHero; banners: BannerSlide[]; showcase: ShowcaseProduct[] }> {
  const settings = await getHeroSettings();
  let banners: BannerSlide[] = [];
  let showcase: ShowcaseProduct[] = [];
  if (settings.mode === 'BANNER') {
    const rows = await prisma.heroSlide
      .findMany({
        where: { kind: 'BANNER', isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        take: 6,
        select: { id: true, imageId: true, title: true, subtitle: true, linkUrl: true, image: { select: { width: true, height: true, alt: true } } },
      })
      .catch(() => []);
    banners = rows.map((r) => ({ id: r.id, imageId: r.imageId, width: r.image.width, height: r.image.height, title: r.title, subtitle: r.subtitle, linkUrl: r.linkUrl, alt: r.title || r.image.alt || 'Raazwood offer' }));
  } else {
    showcase = await getShowcase().catch(() => []);
  }
  return { settings, mode: effectiveMode(settings.mode, banners.length, showcase.length), banners, showcase };
}
