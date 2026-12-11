'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

type Cat = { slug: string; name: string; image: string };

/** "Shop" dropdown with a picture per category. Opens on click, closes on Escape, outside click or navigation. */
export function ShopMenu({ categories }: { categories: Cat[] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', key); };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="inline-flex min-h-11 items-center gap-1 hover:text-brand-dark">
        Shop <span aria-hidden="true" className={`text-xs transition ${open ? 'rotate-180' : ''}`}>▾</span>
      </button>
      {open && (
        <div className="card absolute left-0 top-full z-50 w-[560px] p-3 shadow-lift">
          <ul className="grid grid-cols-3 gap-2">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link href={`/c/${c.slug}`} className="block rounded-xl p-2 text-center hover:bg-bone">
                  <span className="relative block aspect-[4/3]"><Image src={c.image} alt="" fill sizes="160px" className="object-contain" /></span>
                  <span className="mt-1 block text-sm">{c.name}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/shop" className="mt-2 block rounded-xl bg-bone py-3 text-center text-sm font-semibold hover:bg-sand">All furniture</Link>
        </div>
      )}
    </div>
  );
}

export function MobileMenu({ categories, links }: { categories: Cat[]; links: { href: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', key);
    return () => { document.body.style.overflow = ''; document.removeEventListener('keydown', key); };
  }, [open]);
  return (
    <div className="lg:hidden">
      <button type="button" className="icon-btn" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
      </button>
      {open && (
        // fixed to the viewport (the header's backdrop-filter would otherwise trap it)
        <div className="fixed left-0 top-0 z-[60] h-[100dvh] w-screen" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" className="absolute inset-0 bg-black/40" aria-label="Close menu" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[86%] max-w-sm flex-col overflow-y-auto bg-bone p-5">
            <div className="flex items-center justify-between">
              <p className="text-lg font-semibold">Menu</p>
              <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="Close menu">×</button>
            </div>
            <p className="eyebrow mt-5">Shop</p>
            <ul className="mt-2 divide-y divide-line">
              <li><Link href="/shop" className="block py-3 font-medium">All furniture</Link></li>
              {categories.map((c) => <li key={c.slug}><Link href={`/c/${c.slug}`} className="block py-3">{c.name}</Link></li>)}
            </ul>
            <p className="eyebrow mt-6">More</p>
            <ul className="mt-2 divide-y divide-line">
              {[...links, { href: '/account/wishlist', label: 'Wishlist' }, { href: '/account', label: 'My account' }].map((l) => <li key={l.href}><Link href={l.href} className="block py-3">{l.label}</Link></li>)}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
