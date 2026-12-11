import Image from 'next/image';
import Link from 'next/link';
import { WishlistHeart, QuickAdd } from './CardActions';
import QuickView from './QuickView';
import { formatINR, discountPercent } from '@/lib/money';
import type { CardProduct } from '@/server/catalog';

export default function ProductCard({ p, priority = false, badge }: { p: CardProduct; priority?: boolean; badge?: string }) {
  const off = discountPercent(p.fromMrpPaise, p.fromPricePaise);
  const saving = p.fromMrpPaise - p.fromPricePaise;
  const href = `/product/${p.slug}`;
  const sizes = '(min-width:1280px) 300px, (min-width:640px) 45vw, 78vw';
  return (
    <article className="pcard card group relative flex h-full flex-col overflow-hidden transition duration-300 hover:shadow-lift">
      <div className="relative">
        <Link href={href} className="relative block aspect-[4/3] overflow-hidden bg-sand" tabIndex={-1} aria-hidden="true">
          <Image src={p.image} alt="" fill sizes={sizes} className={p.illustrative ? 'object-contain p-3' : 'object-cover'} priority={priority} />
          {p.image2 && <Image src={p.image2} alt="" fill sizes={sizes} className="bg-sand object-cover opacity-0 group-hover:opacity-100" />}
        </Link>
        <div className="pointer-events-none absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {badge && <span className="chip bg-white text-ink shadow-card">{badge}</span>}
          {off > 0 && <span className="chip bg-walnut text-white">{off}% off</span>}
        </div>
        <div className="absolute right-3 top-3"><WishlistHeart productId={p.id} name={p.name} /></div>
        <div className="absolute bottom-3 left-3 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"><QuickView slug={p.slug} name={p.name} /></div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-ink/70">
          <span className="truncate">{p.category.name}</span>
          {p.rating.count > 0 && <span className="shrink-0" aria-label={`Rated ${p.rating.average} out of 5 from ${p.rating.count} reviews`}><span className="text-brand-dark" aria-hidden="true">★</span> {p.rating.average} ({p.rating.count})</span>}
        </div>
        <h3 className="mt-1 text-base font-semibold leading-snug"><Link href={href} className="hover:text-brand-dark">{p.name}</Link></h3>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
          <span className="text-lg font-semibold">{p.variantCount > 1 && <span className="text-sm font-normal text-ink/70">From </span>}{formatINR(p.fromPricePaise)}</span>
          {saving > 0 && <span className="text-sm text-ink/65 line-through"><span className="sr-only">MRP </span>{formatINR(p.fromMrpPaise)}</span>}
        </p>
        <p className="text-xs text-ink/70">{saving > 0 ? <><span className="font-medium text-green-800">Save {formatINR(saving)}</span> · incl. GST</> : 'Inclusive of GST'}</p>
        {p.coupon && <p className="mt-1 text-xs font-medium text-brand-dark">{formatINR(p.coupon.payPaise)} with code {p.coupon.code}</p>}
        <p className={`mt-2 text-xs ${p.madeToOrder ? 'text-amber-800' : 'text-ink/70'}`}>{p.lead}</p>
        <div className="mt-auto pt-3">
          <QuickAdd name={p.name} line={p.quickAdd ? { variantId: p.quickAdd.variantId, label: p.quickAdd.label, pricePaise: p.quickAdd.pricePaise, name: p.name, image: p.image, slug: p.slug, lead: p.lead } : null} />
        </div>
      </div>
    </article>
  );
}
