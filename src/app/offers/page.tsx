import type { Metadata } from 'next';
import Link from 'next/link';
import ProductCard from '@/components/ProductCard';
import { getPublicCoupons, listProducts } from '@/server/catalog';
import { formatINR } from '@/lib/money';

export const metadata: Metadata = { title: 'Offers', description: 'Current Raazwood coupon codes and savings on solid sheesham wood furniture, with their terms.', alternates: { canonical: '/offers' } };
export const revalidate = 1800;

export default async function Offers() {
  const [coupons, all] = await Promise.all([getPublicCoupons().catch(() => []), listProducts({ sort: 'discount' }).catch(() => [])]);
  const deals = all.filter((p) => p.fromMrpPaise > p.fromPricePaise).slice(0, 8);
  const date = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <div className="container-x py-12">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Offers</h1>
      <p className="mt-2 text-ink/70">Enter a code at checkout. One code per order; discounts apply to furniture, not delivery.</p>
      {coupons.length === 0 ? (
        <p className="card mt-8 p-6">There are no coupon codes running right now.</p>
      ) : (
        <ul className="mt-8 grid gap-4 md:grid-cols-3">
          {coupons.map((c) => (
            <li key={c.code} className="card p-6">
              <p className="text-2xl font-semibold">{c.kind === 'PERCENT' ? `${c.value}% off` : `${formatINR(c.value)} off`}</p>
              <p className="mt-3 inline-block rounded-lg border border-dashed border-brand-dark/60 px-3 py-1.5 font-mono font-semibold tracking-wider">{c.code}</p>
              <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-ink/70">
                <li>{c.minOrderPaise ? `Furniture worth ${formatINR(c.minOrderPaise)} or more` : 'No minimum order'}</li>
                {c.kind === 'PERCENT' && c.maxDiscountPaise ? <li>Maximum discount {formatINR(c.maxDiscountPaise)}</li> : null}
                <li>{c.endsAt ? `Valid until ${date(c.endsAt)}` : 'Valid until withdrawn'}</li>
                {c.usageLimit ? <li>Limited number of uses</li> : null}
              </ul>
            </li>
          ))}
        </ul>
      )}
      {deals.length > 0 && (
        <section className="mt-14" aria-labelledby="deals">
          <div className="flex items-end justify-between gap-4"><h2 id="deals" className="h-section">Priced below MRP</h2><Link href="/shop?sort=discount" className="link text-sm">See all →</Link></div>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{deals.map((p) => <li key={p.id}><ProductCard p={p} /></li>)}</ul>
        </section>
      )}
    </div>
  );
}
