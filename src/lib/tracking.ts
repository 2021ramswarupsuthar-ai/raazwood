// Courier tracking details typed by staff. Only plain https links are kept, so a typo or a pasted
// "javascript:" link can never end up on a customer's order page.
export const COURIERS = ['Delhivery', 'Blue Dart', 'DTDC', 'Safexpress', 'VRL Logistics', 'Gati', 'India Post', 'Own delivery'] as const;

export function cleanTrackingUrl(raw: string): string | null {
  const s = raw.trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    return u.protocol === 'https:' && s.length <= 300 ? u.toString() : null;
  } catch {
    return null;
  }
}

export type TrackingInput = { courierName: string; trackingNo: string; trackingUrl: string };

/** Returns the cleaned values or a message for the admin. */
export function parseTracking(fd: { get(k: string): unknown }): TrackingInput | { error: string } {
  const courierName = String(fd.get('courierName') ?? '').trim().slice(0, 60);
  const trackingNo = String(fd.get('trackingNo') ?? '').trim().slice(0, 60);
  const url = cleanTrackingUrl(String(fd.get('trackingUrl') ?? ''));
  if (url === null) return { error: 'The tracking link must start with https://' };
  if (!courierName) return { error: 'Enter the courier or transport name.' };
  return { courierName, trackingNo, trackingUrl: url };
}

/** Amount in rupees typed by staff → paise, limited to what is left to refund. */
export function parseRefundPaise(raw: string, remainingPaise: number): number | { error: string } {
  const rupees = Number(raw.replace(/,/g, '').trim());
  if (!Number.isFinite(rupees) || rupees <= 0) return { error: 'Enter the refund amount in rupees.' };
  const paise = Math.round(rupees * 100);
  if (paise > remainingPaise) return { error: 'The refund cannot be more than the amount paid.' };
  return paise;
}
