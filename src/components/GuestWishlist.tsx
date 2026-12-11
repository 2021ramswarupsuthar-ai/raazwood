'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import ProductCard from './ProductCard';
import { readLocalWishlist, removeLocalWishlist } from '@/lib/wishlist-client';
import type { CardProduct } from '@/server/catalog';

/** Wishlist for someone who is not logged in: the hearts live in this browser until they log in. */
export default function GuestWishlist() {
  const [items, setItems] = useState<CardProduct[] | null>(null);

  useEffect(() => {
    const ids = readLocalWishlist();
    if (ids.length === 0) { setItems([]); return; }
    fetch(`/api/products/cards?ids=${ids.join(',')}`).then((r) => (r.ok ? r.json() : { items: [] })).then((d: { items: CardProduct[] }) => setItems(d.items)).catch(() => setItems([]));
  }, []);

  return (
    <div className="container-x py-10">
      <h1 className="font-display text-3xl font-semibold">Wishlist</h1>
      <p className="mt-2 text-sm text-ink/70">These are saved in this browser only. <Link href="/account/login?next=/account/wishlist" className="link">Log in with your mobile number</Link> to keep them in your account and see them on any device.</p>
      {items === null ? <p className="mt-6 text-ink/70" role="status">Loading…</p> : items.length === 0 ? (
        <p className="mt-6 text-ink/70">Nothing saved yet. Tap the heart on any product to save it here. <Link href="/shop" className="text-brand-dark underline">Browse furniture</Link></p>
      ) : (
        <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((p) => (
            <li key={p.id}>
              <ProductCard p={p} />
              <button type="button" className="mt-2 block min-h-11 w-full text-right text-sm text-ink/70 underline hover:text-red-700" onClick={() => { removeLocalWishlist(p.id); setItems((cur) => (cur ?? []).filter((x) => x.id !== p.id)); }}>Remove from wishlist</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
