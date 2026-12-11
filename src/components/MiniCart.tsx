'use client';
import { useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCart } from './cart';
import { formatINR } from '@/lib/money';

/** Slide-in cart shown after "Add to cart". Escape or the backdrop closes it. */
export default function MiniCart() {
  const { drawerOpen, closeDrawer, lines, remove } = useCart();
  const path = usePathname();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => closeDrawer(), [path, closeDrawer]);
  useEffect(() => {
    if (!drawerOpen) return;
    const before = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') closeDrawer(); };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); before?.focus(); };
  }, [drawerOpen, closeDrawer]);
  if (!drawerOpen) return null;
  const subtotal = lines.reduce((s, l) => s + l.pricePaise * l.qty, 0);
  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Your cart">
      <button type="button" className="absolute inset-0 bg-black/40" aria-label="Close cart" onClick={closeDrawer} />
      <div ref={panel} tabIndex={-1} className="drawer-in absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-bone shadow-lift outline-none">
        <div className="flex items-center justify-between border-b border-line p-5">
          <p className="text-lg font-semibold">Added to your cart</p>
          <button type="button" className="icon-btn" onClick={closeDrawer} aria-label="Close cart">×</button>
        </div>
        <ul className="flex-1 space-y-3 overflow-y-auto p-5">
          {lines.map((l) => (
            <li key={l.variantId} className="card flex gap-3 p-3">
              <span className="relative h-20 w-24 shrink-0 rounded-xl bg-bone">
                <Image src={l.image ?? '/images/placeholder.svg'} alt="" fill sizes="96px" className="object-contain p-1" unoptimized={(l.image ?? '.svg').endsWith('.svg')} />
              </span>
              <span className="min-w-0 flex-1 text-sm">
                <span className="block truncate font-medium">{l.name}</span>
                <span className="block text-ink/70">{l.label} · Qty {l.qty}</span>
                <span className="mt-1 block font-semibold">{formatINR(l.pricePaise * l.qty)}</span>
              </span>
              <button type="button" onClick={() => remove(l.variantId)} className="self-start text-xs text-ink/70 underline">Remove</button>
            </li>
          ))}
          {lines.length === 0 && <li className="text-ink/70">Your cart is empty.</li>}
        </ul>
        <div className="space-y-3 border-t border-line p-5">
          <p className="flex justify-between font-semibold"><span>Subtotal</span><span>{formatINR(subtotal)}</span></p>
          <p className="text-xs text-ink/70">Includes GST. Delivery is calculated from your pincode at checkout.</p>
          <Link href="/checkout" className="btn btn-primary w-full" aria-disabled={lines.length === 0}>Checkout</Link>
          <Link href="/cart" className="btn btn-ghost w-full">View cart</Link>
        </div>
      </div>
    </div>
  );
}
