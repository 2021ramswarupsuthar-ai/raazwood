// Homepage hero settings (edited in Admin > Homepage hero). Pure helpers so they can be unit-tested.
import { MIN_SHOWCASE } from './showcase.ts';

export type HeroMode = 'SHOWCASE' | 'BANNER';
/** STATIC is the fallback when the chosen mode has nothing valid to show. */
export type ShownHero = HeroMode | 'STATIC';

export type HeroSettings = {
  mode: HeroMode;
  headline: string;
  subline: string;
  ctaLabel: string;
  ctaHref: string;
  speedSec: number; // seconds each showcase product stays on stage
};

export const HERO_MODES: { key: HeroMode; label: string; help: string }[] = [
  { key: 'SHOWCASE', label: '3D product showcase', help: '2 to 5 products you choose turn one after another on a large stage, with a thumbnail strip below.' },
  { key: 'BANNER', label: 'Promotional banners', help: 'Up to 6 uploaded banners for a sale or campaign. Each can link to a page.' },
];

export const DEFAULT_HERO: HeroSettings = {
  mode: 'SHOWCASE',
  headline: 'Solid sheesham, made to last',
  subline: 'Furniture from Krishana Art Palace, delivered across India. Pay by UPI.',
  ctaLabel: 'Shop furniture',
  ctaHref: '/shop',
  speedSec: 7,
};

export const MAX_SLIDES = 6;

/** A link is either a path on this site ("/shop") or an https address. Anything else (javascript:, //evil) is refused. */
export function cleanHeroLink(input: string): string | null {
  const v = input.trim();
  if (!v) return '';
  if (v.length > 500) return null;
  if (v.startsWith('/') && !v.startsWith('//') && !v.startsWith('/\\')) return v;
  try {
    const u = new URL(v);
    return u.protocol === 'https:' && !u.username && !u.password ? u.toString() : null;
  } catch {
    return null;
  }
}

const clip = (v: unknown, max: number, fallback: string) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : fallback);

/** Turn whatever is stored (or nothing, or settings from the old table/photo hero) into complete, safe settings. */
export function normalizeHero(raw: unknown): HeroSettings {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const cta = typeof o.ctaHref === 'string' ? cleanHeroLink(o.ctaHref) : null;
  const speed = Number(o.speedSec);
  return {
    mode: o.mode === 'BANNER' ? 'BANNER' : 'SHOWCASE',
    headline: clip(o.headline, 80, DEFAULT_HERO.headline),
    subline: clip(o.subline, 180, DEFAULT_HERO.subline),
    ctaLabel: clip(o.ctaLabel, 30, DEFAULT_HERO.ctaLabel),
    ctaHref: cta || DEFAULT_HERO.ctaHref,
    speedSec: Number.isFinite(speed) && speed >= 4 && speed <= 15 ? Math.round(speed) : DEFAULT_HERO.speedSec,
  };
}

export function effectiveMode(mode: HeroMode, banners: number, showcaseItems: number): ShownHero {
  if (mode === 'BANNER') return banners > 0 ? 'BANNER' : 'STATIC';
  return showcaseItems >= MIN_SHOWCASE ? 'SHOWCASE' : 'STATIC';
}
