'use client';
import { useState } from 'react';
import Gallery from './Gallery';
import ProductBuy, { type BuyProduct, type BuyVariant } from './ProductBuy';
import type { PublicCoupon } from '@/lib/product';

/** Gallery and buy panel share the selected variant, so choosing an option can show its own picture. */
export default function ProductTop({ images, product, variants, coupons, heading, children }: { images: string[]; product: BuyProduct; variants: BuyVariant[]; coupons: PublicCoupon[]; heading: React.ReactNode; children: React.ReactNode }) {
  const [focus, setFocus] = useState<string | null>(null);
  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
      <div className="lg:sticky lg:top-24 lg:self-start">
        <Gallery images={images} alt={product.name} focus={focus} />
      </div>
      <div>
        {heading}
        <div className="mt-5"><ProductBuy product={product} variants={variants} coupons={coupons} onSelect={(v) => setFocus(v.imageUrl)} /></div>
        {children}
      </div>
    </div>
  );
}
