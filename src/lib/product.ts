// Pure product helpers: lead time, dimensions, option selectors, offer prices. Unit-tested.
import { evaluateCoupon, type CouponRule } from './coupon.ts';

export const IMAGE_TYPES = ['main', 'angle', 'detail', 'dimension', 'room'] as const;
export const MAX_PRODUCT_IMAGES = 10;

export type Fulfilment = 'READY_TO_SHIP' | 'MADE_TO_ORDER' | 'CUSTOM';

export const FULFILMENT_LABEL: Record<Fulfilment, string> = {
  READY_TO_SHIP: 'Ready to ship',
  MADE_TO_ORDER: 'Made to order',
  CUSTOM: 'Custom made',
};

export type LeadInput = { fulfilmentType: Fulfilment; productionDaysMin: number; productionDaysMax: number };

/** Days needed before dispatch. Ready-to-ship stock has none. */
export function productionDays(p: LeadInput): { min: number; max: number } {
  if (p.fulfilmentType === 'READY_TO_SHIP') return { min: 0, max: 0 };
  const min = Math.max(0, p.productionDaysMin);
  return { min, max: Math.max(min, p.productionDaysMax) };
}

/** Estimated delivery = production days + the state's delivery days (README §3C.1). */
export function deliveryEstimate(production: { min: number; max: number }, zone: { minDays: number; maxDays: number }) {
  return { min: production.min + zone.minDays, max: production.max + zone.maxDays };
}

/** Short chip text, e.g. "Made to order · 20–30 days". */
export function leadLabel(p: LeadInput): string {
  const d = productionDays(p);
  const base = FULFILMENT_LABEL[p.fulfilmentType];
  if (p.fulfilmentType === 'READY_TO_SHIP') return base;
  if (d.max === 0) return base;
  return `${base} · ${d.min === d.max ? d.max : `${d.min}–${d.max}`} days to make`;
}

/** The longest lead in a cart decides when the whole order can leave. */
export function cartProduction(lines: { min: number; max: number }[]) {
  return { min: Math.max(0, ...lines.map((l) => l.min)), max: Math.max(0, ...lines.map((l) => l.max)) };
}

export const cmToInch = (cm: number): number => Math.round((cm / 2.54) * 10) / 10;

export function dimensionText(l?: number | null, w?: number | null, h?: number | null): { cm: string; inch: string } | null {
  if (!l || !w || !h) return null;
  return { cm: `${l} × ${w} × ${h} cm`, inch: `${cmToInch(l)} × ${cmToInch(w)} × ${cmToInch(h)} in` };
}

// ---------- option selectors ----------
export const OPTION_KEYS = ['size', 'finish', 'storage'] as const;
export type OptionKey = (typeof OPTION_KEYS)[number];
export const OPTION_LABEL: Record<OptionKey, string> = { size: 'Size', finish: 'Finish', storage: 'Storage' };

export type OptionVariant = { id: string; size: string; finish: string; storage: string; stock: number };

/** The selectors to show: only attributes that actually differ between variants. */
export function optionAxes<T extends OptionVariant>(variants: T[]): { key: OptionKey; values: string[] }[] {
  return OPTION_KEYS.flatMap((key) => {
    const values = [...new Set(variants.map((v) => v[key]).filter(Boolean))];
    return values.length > 1 && variants.every((v) => v[key]) ? [{ key, values }] : [];
  });
}

/**
 * The variant to switch to when the shopper picks `value` for `key`: the one matching the most of their other
 * current choices, preferring stock. This never leaves the page on a combination that does not exist.
 */
export function pickVariant<T extends OptionVariant>(variants: T[], current: T, key: OptionKey, value: string): T {
  const candidates = variants.filter((v) => v[key] === value);
  if (candidates.length === 0) return current;
  const score = (v: T) => OPTION_KEYS.filter((k) => k !== key && v[k] === current[k]).length * 10 + (v.stock > 0 ? 1 : 0);
  return [...candidates].sort((a, b) => score(b) - score(a))[0];
}

// ---------- offers ----------
export type PublicCoupon = CouponRule & { description: string };

/** The best price a public coupon gives on a single unit, or null. Uses the same rules as checkout. */
export function bestCouponPrice(pricePaise: number, coupons: PublicCoupon[], now = new Date()): { code: string; payPaise: number } | null {
  let best: { code: string; payPaise: number } | null = null;
  for (const c of coupons) {
    const r = evaluateCoupon(c, pricePaise, now);
    if (r.ok) {
      const pay = pricePaise - r.discountPaise;
      if (!best || pay < best.payPaise) best = { code: c.code, payPaise: pay };
    }
  }
  return best;
}
