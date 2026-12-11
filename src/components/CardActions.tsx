'use client';
import { useEffect, useState } from 'react';
import { useCart } from './cart';
import { loadWishlist, toggleWishlist } from '@/lib/wishlist-client';

// one request for the whole page, however many cards it has (see lib/wishlist-client: guests are kept in the browser)
export function WishlistHeart({ productId, name }: { productId: string; name: string }) {
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    loadWishlist().then((ids) => { if (alive) setSaved(ids.includes(productId)); });
    return () => { alive = false; };
  }, [productId]);

  async function toggle() {
    setBusy(true);
    try {
      const now = await toggleWishlist(productId);
      if (now !== null) setSaved(now);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" onClick={toggle} disabled={busy} aria-pressed={saved} aria-label={saved ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`} className="grid h-11 w-11 place-items-center rounded-full bg-white/95 text-brand-dark shadow-card transition hover:scale-105">
      <svg width="18" height="18" viewBox="0 0 24 24" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 20s-7-4.4-9.2-9A5 5 0 0 1 12 6a5 5 0 0 1 9.2 5C19 15.6 12 20 12 20Z" /></svg>
    </button>
  );
}

export function QuickAdd({ line, name }: { line: { variantId: string; name: string; label: string; pricePaise: number; image: string; slug: string; lead?: string } | null; name: string }) {
  const cart = useCart();
  const [added, setAdded] = useState(false);
  if (!line) return <span className="block rounded-full bg-sand py-2.5 text-center text-sm font-semibold text-ink/70">Out of stock</span>;
  return (
    <button
      type="button"
      className="btn btn-ghost w-full !px-3"
      aria-label={`Add ${name} to cart`}
      onClick={() => { cart.add(line, 1); setAdded(true); setTimeout(() => setAdded(false), 1800); }}
    >
      {added ? 'Added ✓' : 'Add to cart'}
    </button>
  );
}
