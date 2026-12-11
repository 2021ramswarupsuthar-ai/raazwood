import type { Metadata } from 'next';
import Image from 'next/image';
import PrintButton from '@/components/PrintButton';
import { STORE } from '@/config/store';
import { getCategories, listProducts } from '@/server/catalog';
import { abs } from '@/lib/seo';
import { formatINR } from '@/lib/money';

export const revalidate = 1800;
export const metadata: Metadata = {
  title: 'Catalogue',
  description: 'All Raazwood furniture on one printable page. Save it as a PDF to share on WhatsApp.',
  alternates: { canonical: '/catalogue' },
  robots: { index: false, follow: true }, // a long duplicate of the shop pages: useful to people, not to search
};

/** Printable catalogue of everything on sale. "Print / save as PDF" in the browser makes the PDF; always current. */
export default async function Catalogue() {
  const [cats, products] = await Promise.all([getCategories().catch(() => []), listProducts().catch(() => [])]);
  const groups = cats.map((c) => ({ c, items: products.filter((p) => p.category.slug === c.slug) })).filter((g) => g.items.length > 0);
  const today = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <div className="container-x max-w-5xl py-10 print:max-w-none print:py-0">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{STORE.name} catalogue</h1>
          <p className="mt-1 text-sm text-ink/70">Solid sheesham wood furniture · Prices include GST · As on {today}</p>
          <p className="text-sm text-ink/70">{STORE.phone} · {abs('/shop')}</p>
        </div>
        <PrintButton />
      </header>
      {groups.length === 0 && <p className="mt-8 text-ink/70">No products to show right now.</p>}
      {groups.map(({ c, items }) => (
        <section key={c.id} className="mt-8 break-inside-avoid-page">
          <h2 className="text-xl font-semibold">{c.name}</h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 print:grid-cols-2">
            {items.map((p) => (
              <li key={p.id} className="flex gap-4 break-inside-avoid rounded-xl border border-line p-3">
                <div className="relative h-24 w-28 shrink-0 overflow-hidden rounded-lg bg-sand"><Image src={p.image} alt="" fill sizes="112px" className={p.illustrative ? 'object-contain p-1' : 'object-cover'} /></div>
                <div className="min-w-0 text-sm">
                  <p className="font-semibold leading-snug">{p.name}</p>
                  <p className="mt-0.5 text-ink/70">{p.shortDesc}</p>
                  <p className="mt-1"><strong>{p.variantCount > 1 ? 'From ' : ''}{formatINR(p.fromPricePaise)}</strong>{p.fromMrpPaise > p.fromPricePaise && <span className="ml-2 text-ink/60 line-through">{formatINR(p.fromMrpPaise)}</span>}</p>
                  <p className="text-xs text-ink/70">{p.inStock ? p.lead : 'Currently sold out'}</p>
                  <p className="mt-1 break-all text-xs text-ink/60">{abs(`/product/${p.slug}`)}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="mt-10 text-xs text-ink/65">Prices and availability can change. Natural wood varies in grain and shade, so pieces can differ slightly from the photos. The latest details are always on the product page.</p>
    </div>
  );
}
