// Claims (return / damage / warranty) and store-policy settings. Pure, so the rules are unit-tested.

export type TicketType = 'DAMAGE' | 'RETURN' | 'WARRANTY' | 'CANCELLATION';
export type TicketStatus = 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'PICKUP_SCHEDULED' | 'REFUNDED' | 'REPLACED' | 'REPAIRED';

export const TICKET_TYPE_LABEL: Record<TicketType, string> = { DAMAGE: 'Arrived damaged', RETURN: 'Return request', WARRANTY: 'Warranty claim', CANCELLATION: 'Cancel my order' };
export const TICKET_STATUS_LABEL: Record<TicketStatus, string> = {
  REQUESTED: 'Requested', APPROVED: 'Approved', REJECTED: 'Not approved', PICKUP_SCHEDULED: 'Pickup scheduled',
  REFUNDED: 'Refunded', REPLACED: 'Replaced', REPAIRED: 'Repaired',
};

const NEXT: Record<TicketStatus, TicketStatus[]> = {
  REQUESTED: ['APPROVED', 'REJECTED'],
  APPROVED: ['PICKUP_SCHEDULED', 'REPLACED', 'REPAIRED', 'REFUNDED'],
  PICKUP_SCHEDULED: ['REFUNDED', 'REPLACED', 'REPAIRED'],
  REJECTED: [], REFUNDED: [], REPLACED: [], REPAIRED: [],
};
export const nextTicketStatuses = (s: TicketStatus): TicketStatus[] => NEXT[s];
export const isOpenTicket = (s: TicketStatus) => NEXT[s].length > 0;

// ---------- store details and policy terms (Admin > Store details) ----------
export type StoreInfo = {
  registeredAddress: string;
  gstin: string;
  grievanceName: string;
  grievanceEmail: string;
  grievancePhone: string;
  supportHours: string;
  jurisdiction: string;
  warrantyMonths: number; // 0 = not decided yet
  warrantyCovers: string;
  warrantyExcludes: string;
  warrantyResponse: string;
  returnWindowDays: number; // 0 = not decided yet
  returnRules: string;
  cancellationRule: string;
  refundNotes: string;
  aboutStory: string;
  instagram: string;
  facebook: string;
  youtube: string;
  pinterest: string;
};

export const EMPTY_STORE_INFO: StoreInfo = {
  registeredAddress: '', gstin: '', grievanceName: '', grievanceEmail: '', grievancePhone: '', supportHours: '', jurisdiction: '',
  warrantyMonths: 0, warrantyCovers: '', warrantyExcludes: '', warrantyResponse: '',
  returnWindowDays: 0, returnRules: '', cancellationRule: '', refundNotes: '', aboutStory: '',
  instagram: '', facebook: '', youtube: '', pinterest: '',
};

const LONG = new Set(['warrantyCovers', 'warrantyExcludes', 'returnRules', 'cancellationRule', 'refundNotes', 'aboutStory']);
const SOCIAL = new Set(['instagram', 'facebook', 'youtube', 'pinterest']);

export function normalizeStoreInfo(raw: unknown): StoreInfo {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out = { ...EMPTY_STORE_INFO } as Record<string, string | number>;
  for (const key of Object.keys(EMPTY_STORE_INFO)) {
    const v = o[key];
    if (key === 'warrantyMonths' || key === 'returnWindowDays') {
      const n = Math.round(Number(v));
      out[key] = Number.isFinite(n) && n > 0 ? Math.min(n, key === 'warrantyMonths' ? 600 : 365) : 0;
    } else if (typeof v === 'string') {
      const t = v.trim().slice(0, LONG.has(key) ? 3000 : 200);
      out[key] = SOCIAL.has(key) && t && !/^https:\/\//i.test(t) ? '' : t;
    }
  }
  return out as unknown as StoreInfo;
}

/** What the owner still has to decide before launch (shown in admin, never on the public site). */
export function missingStoreInfo(i: StoreInfo): string[] {
  const m: string[] = [];
  if (!i.registeredAddress) m.push('registered address');
  if (!i.grievanceName || !i.grievanceEmail) m.push('grievance officer name and email');
  if (!i.warrantyMonths || !i.warrantyCovers) m.push('warranty duration and cover');
  if (!i.returnWindowDays) m.push('damage / return window');
  if (!i.cancellationRule) m.push('cancellation rule');
  if (!i.jurisdiction) m.push('legal jurisdiction');
  return m;
}

export const warrantyDuration = (months: number): string =>
  months <= 0 ? '' : months % 12 === 0 ? `${months / 12}-year` : `${months}-month`;

// ---------- who may raise which claim ----------
export type ClaimOrder = { status: string; deliveredAt: Date | null };

export function claimEligibility(order: ClaimOrder, type: TicketType, info: Pick<StoreInfo, 'warrantyMonths' | 'returnWindowDays'>, now = new Date()): { ok: true } | { ok: false; reason: string } {
  if (type === 'CANCELLATION') {
    // before it ships: paid or being made. Unpaid orders simply expire; shipped orders go through a return instead.
    if (order.status === 'PAID' || order.status === 'PROCESSING') return { ok: true };
    if (order.status === 'SHIPPED') return { ok: false, reason: 'This order has already shipped, so it cannot be cancelled. Once it arrives you can ask for a return.' };
    return { ok: false, reason: 'Only a paid order that has not shipped yet can be cancelled.' };
  }
  if (order.status !== 'DELIVERED') return { ok: false, reason: 'A claim can be raised once the order is marked delivered.' };
  const delivered = order.deliveredAt;
  if (!delivered) return { ok: true }; // older orders without a delivery date: the team decides
  const days = (now.getTime() - delivered.getTime()) / 86_400_000;
  if (type === 'WARRANTY') {
    if (info.warrantyMonths > 0 && days > info.warrantyMonths * 30.44) return { ok: false, reason: 'The warranty period for this order has ended.' };
    return { ok: true };
  }
  if (info.returnWindowDays > 0 && days > info.returnWindowDays) {
    return { ok: false, reason: `Damage and return requests must be raised within ${info.returnWindowDays} days of delivery.` };
  }
  return { ok: true };
}

/** Only https links are stored for an unboxing video. */
export function cleanVideoUrl(input: string): string | null {
  const v = input.trim();
  if (!v) return '';
  try {
    const u = new URL(v);
    return u.protocol === 'https:' && !u.username && v.length <= 500 ? u.toString() : null;
  } catch {
    return null;
  }
}
