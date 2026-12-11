// Staff roles for the admin area. Higher roles can do everything a lower role can.
export type AdminRole = 'OWNER' | 'MANAGER' | 'SUPPORT';

const RANK: Record<AdminRole, number> = { SUPPORT: 1, MANAGER: 2, OWNER: 3 };

export const ROLE_LABEL: Record<AdminRole, string> = { OWNER: 'Owner', MANAGER: 'Manager', SUPPORT: 'Support' };
export const ROLE_HELP: Record<AdminRole, string> = {
  OWNER: 'Everything, including staff accounts, store details and the audit log.',
  MANAGER: 'Products, prices, stock, coupons, hero, blog, delivery, payments, refunds, exports and imports.',
  SUPPORT: 'Orders and tracking, claims, enquiries, reviews and customers. Cannot change prices or money.',
};

export const isRole = (v: unknown): v is AdminRole => typeof v === 'string' && v in RANK;

/** True when `role` is at least `min`. */
export const roleAtLeast = (role: AdminRole, min: AdminRole): boolean => RANK[role] >= RANK[min];

/** Passwords for staff accounts: long enough to resist guessing, no other rules to memorise. */
export function checkStaffPassword(pw: string): string | null {
  if (pw.length < 10) return 'Use at least 10 characters.';
  if (pw.length > 100) return 'Use at most 100 characters.';
  return null;
}
