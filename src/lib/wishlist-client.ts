// Browser-only wishlist helpers. Guests keep their hearts in this browser (localStorage); the moment they are
// logged in (OTP) the saved ones are merged into their account and the local copy is cleared.
const KEY = 'rw_wish';
const MAX = 50;

export function readLocalWishlist(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string' && /^[a-z0-9]{8,40}$/.test(s)).slice(0, MAX) : [];
  } catch { return []; }
}

function writeLocal(ids: string[]) {
  try { if (ids.length) localStorage.setItem(KEY, JSON.stringify(ids.slice(0, MAX))); else localStorage.removeItem(KEY); } catch { /* storage blocked */ }
}

export const removeLocalWishlist = (id: string) => writeLocal(readLocalWishlist().filter((x) => x !== id));

let cache: Promise<string[]> | null = null;
export const resetWishlistCache = () => { cache = null; };

/** Saved product ids: from the account when logged in (merging any guest hearts first), else from this browser. One request per page. */
export function loadWishlist(): Promise<string[]> {
  return (cache ??= (async () => {
    try {
      const r = await fetch('/api/wishlist');
      const d = (await r.json()) as { loggedIn?: boolean; productIds?: string[] };
      if (!d.loggedIn) return readLocalWishlist();
      const local = readLocalWishlist();
      if (local.length === 0) return d.productIds ?? [];
      const m = await fetch('/api/wishlist/merge', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ productIds: local }) });
      if (!m.ok) return d.productIds ?? [];
      writeLocal([]);
      return ((await m.json()) as { productIds: string[] }).productIds;
    } catch {
      return readLocalWishlist();
    }
  })());
}

/** Heart pressed. Returns whether the product is now saved, or null if nothing could be done. */
export async function toggleWishlist(productId: string): Promise<boolean | null> {
  try {
    const r = await fetch('/api/wishlist', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ productId }) });
    if (r.status === 401) { // guest: keep it in this browser
      const cur = readLocalWishlist();
      const saved = !cur.includes(productId);
      writeLocal(saved ? [productId, ...cur] : cur.filter((x) => x !== productId));
      resetWishlistCache();
      return saved;
    }
    if (!r.ok) return null;
    resetWishlistCache();
    return Boolean((await r.json()).saved);
  } catch {
    return null;
  }
}
