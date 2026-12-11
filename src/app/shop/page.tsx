import type { Metadata } from 'next';
import Link from 'next/link';
import JsonLd from '@/components/JsonLd';
import ListingView from '@/components/ListingView';
import { isFiltered, parseListParams, type ListParams } from '@/components/ShopFilters';
import { emptyPage, getCategories, listProductsPage } from '@/server/catalog';
import { breadcrumbJsonLd } from '@/lib/seo';

export const revalidate = 1800;

type SP = Promise<ListParams>;

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const sp = await searchParams;
  return {
    title: 'Shop Solid Sheesham Wood Furniture',
    description: 'Browse solid sheesham wood beds, sofas, dining sets, wardrobes and more. Delivered across India. Pay by UPI.',
    alternates: { canonical: '/shop' },
    // search results and filtered/sorted variations are not indexed (canonical points to /shop)
    robots: isFiltered(sp) ? { index: false, follow: true } : undefined,
  };
}

export default async function Shop({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const opts = parseListParams(sp);
  const [cats, result] = await Promise.all([getCategories().catch(() => []), listProductsPage(opts).catch(emptyPage)]);
  return (
    <div className="container-x py-10">
      <JsonLd data={breadcrumbJsonLd([{ name: 'Home', path: '/' }, { name: 'Shop', path: '/shop' }])} />
      <h1 className="h-section">{opts.q ? `Results for “${opts.q}”` : opts.sort === 'new' ? 'New arrivals first' : 'All furniture'}</h1>
      <nav aria-label="Categories" className="mt-5 flex gap-2 overflow-x-auto pb-1 text-sm">
        <Link href="/shop" aria-current="page" className="btn btn-primary shrink-0">All</Link>
        {cats.map((c) => (<Link key={c.id} href={`/c/${c.slug}`} className="btn btn-ghost shrink-0">{c.name}</Link>))}
      </nav>
      <ListingView base="/shop" sp={sp} result={result} categories={cats} />
    </div>
  );
}
