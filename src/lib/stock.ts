// Stock levels for the admin Stock page and the daily low-stock message.
export const LOW_STOCK = 3;

export type StockLevel = 'OUT' | 'LOW' | 'OK';

export const stockLevel = (stock: number): StockLevel => (stock <= 0 ? 'OUT' : stock <= LOW_STOCK ? 'LOW' : 'OK');

/** How many days the current stock lasts at the pace of the last `windowDays` days. null = nothing sold, so no estimate. */
export function daysOfCover(stock: number, soldInWindow: number, windowDays = 30): number | null {
  if (soldInWindow <= 0) return null;
  return Math.floor(stock / (soldInWindow / windowDays));
}

/** Plain-text digest for the owner; null when nothing needs attention. */
export function lowStockDigest(rows: { name: string; label: string; sku: string; stock: number }[]): string | null {
  const need = rows.filter((r) => stockLevel(r.stock) !== 'OK');
  if (need.length === 0) return null;
  const out = need.filter((r) => r.stock <= 0);
  const low = need.filter((r) => r.stock > 0);
  const line = (r: { name: string; label: string; sku: string; stock: number }) => `- ${r.name} (${r.label}) ${r.sku}: ${r.stock <= 0 ? 'out of stock' : `${r.stock} left`}`;
  return [out.length ? `Out of stock (${out.length}):\n${out.map(line).join('\n')}` : '', low.length ? `Running low (${low.length}):\n${low.map(line).join('\n')}` : ''].filter(Boolean).join('\n\n');
}
