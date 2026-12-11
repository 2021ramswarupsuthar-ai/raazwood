'use client';
import { useEffect, useState } from 'react';
import ProductCard from './ProductCard';
import type { CardProduct } from '@/server/catalog';

const KEY = 'rw_recent';
const MAX = 8;

function read(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string' && /^[a-z0-9-]{1,120}$/.test(s)).slice(0, MAX) : [];
  } catch { return []; }
}

/**
 * Remembers the products this visitor looked at (in their own browser only, nothing is sent to us) and shows
 * the others as a row. On a product page pass `current` so it is saved and left out of the row.
 */
export default function RecentlyViewed({ current, title = 'Recently viewed' }: { current?: string; title?: string }) {
  const [cards, setCards] = useState<CardProduct[]>([]);

  useEffect(() => {
    const list = read();
    const others = list.filter((s) => s !== current);
    if (current) {
      try { localStorage.setItem(KEY, JSON.stringify([current, ...others].slice(0, MAX))); } catch { /* storage full or blocked */ }
    }
    if (others.length === 0) return;
    const ctrl = new AbortController();
    fetch(`/api/products/cards?slugs=${encodeURIComponent(others.slice(0, 6).join(','))}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d: { items: CardProduct[] }) => setCards(d.items))
      .catch(() => undefined);
    return () => ctrl.abort();
  }, [current]);

  if (cards.length === 0) return null;
  return (
    <section className="mt-16" aria-labelledby="recent-h">
      <div className="flex items-end justify-between gap-4">
        <h2 id="recent-h" className="h-section">{title}</h2>
        <button type="button" className="text-sm underline" onClick={() => { try { localStorage.removeItem(KEY); } catch { /* ignore */ } setCards([]); }}>Clear</button>
      </div>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{cards.slice(0, 4).map((c) => <li key={c.id}><ProductCard p={c} /></li>)}</ul>
    </section>
  );
}
