'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import ProductBuy, { type BuyProduct, type BuyVariant } from './ProductBuy';
import type { PublicCoupon } from '@/lib/product';

type Data = { product: BuyProduct & { shortDesc: string; category: string }; variants: BuyVariant[]; coupons: PublicCoupon[] };

/** "Quick view" button on a product card: options, price and add to cart in a window, without leaving the list. */
export default function QuickView({ slug, name }: { slug: string; name: string }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [data, setData] = useState<Data | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [img, setImg] = useState<string | null>(null);

  async function openIt() {
    dlg.current?.showModal();
    if (data) return;
    setState('loading');
    try {
      const r = await fetch(`/api/products/quick?slug=${encodeURIComponent(slug)}`);
      if (!r.ok) throw new Error('bad');
      const d = (await r.json()) as Data;
      d.coupons = d.coupons.map((c) => ({ ...c, startsAt: c.startsAt ? new Date(c.startsAt) : null, endsAt: c.endsAt ? new Date(c.endsAt) : null }));
      setData(d);
      setImg(d.product.image);
      setState('idle');
    } catch {
      setState('error');
    }
  }

  // close when the visitor clicks the dark area outside the window
  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    const onClick = (e: MouseEvent) => { if (e.target === d) d.close(); };
    d.addEventListener('click', onClick);
    return () => d.removeEventListener('click', onClick);
  }, []);

  return (
    <>
      <button type="button" onClick={openIt} className="chip pointer-events-auto min-h-9 bg-white/95 px-3 text-ink shadow-card hover:bg-white" aria-haspopup="dialog" aria-label={`Quick view: ${name}`}>Quick view</button>
      <dialog ref={dlg} aria-label={`Quick view: ${name}`} className="m-auto w-[min(920px,94vw)] max-h-[92vh] overflow-y-auto rounded-2xl p-0 backdrop:bg-black/50">
        <div className="relative p-5 sm:p-7">
          <button type="button" onClick={() => dlg.current?.close()} aria-label="Close quick view" className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full text-2xl leading-none hover:bg-bone">×</button>
          {state === 'loading' && <p className="py-16 text-center text-ink/70" role="status">Loading…</p>}
          {state === 'error' && <p className="py-16 text-center text-red-700" role="alert">Could not load this product. <Link href={`/product/${slug}`} className="underline">Open the product page</Link></p>}
          {data && (
            <div className="grid gap-6 sm:grid-cols-[1fr_1.1fr]">
              <div className="relative aspect-square overflow-hidden rounded-xl bg-sand">{img && <Image src={img} alt={name} fill sizes="(min-width:640px) 380px, 90vw" className="object-cover" />}</div>
              <div>
                <p className="text-xs text-ink/70">{data.product.category}</p>
                <h2 className="mt-1 pr-8 text-xl font-semibold leading-snug">{data.product.name}</h2>
                {data.product.shortDesc && <p className="mt-1 text-sm text-ink/70">{data.product.shortDesc}</p>}
                <div className="mt-4"><ProductBuy product={data.product} variants={data.variants} coupons={data.coupons} compact onSelect={(v) => setImg(v.imageUrl ?? data.product.image)} /></div>
                <p className="mt-4 text-sm"><Link href={`/product/${slug}`} className="link">See full details, photos and reviews</Link></p>
              </div>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}
