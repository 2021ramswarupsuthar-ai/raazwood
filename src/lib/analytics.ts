// GA4 e-commerce events. Nothing is sent unless the visitor accepted analytics (the gtag script is only
// loaded after consent) and NEXT_PUBLIC_GA_ID is set, so every call here is safe to make anywhere.
export type GaItem = { item_id: string; item_name: string; item_variant?: string; price: number; quantity: number };

export const rupees = (paise: number) => Math.round(paise) / 100;

export function gaItem(l: { variantId: string; name: string; label?: string; pricePaise: number; qty?: number }): GaItem {
  return { item_id: l.variantId, item_name: l.name, item_variant: l.label, price: rupees(l.pricePaise), quantity: l.qty ?? 1 };
}

export function track(event: string, params: Record<string, unknown> = {}): void {
  if (typeof window === 'undefined') return;
  const g = (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag;
  if (typeof g === 'function') g('event', event, { currency: 'INR', ...params });
}

/** True the first time for this key in this browser: stops a refresh from counting the same purchase twice. */
export function firstTime(key: string): boolean {
  try {
    const k = `rw_ga_${key}`;
    if (localStorage.getItem(k)) return false;
    localStorage.setItem(k, '1');
    return true;
  } catch {
    return true;
  }
}
