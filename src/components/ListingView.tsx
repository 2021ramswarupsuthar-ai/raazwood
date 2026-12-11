import Link from 'next/link';
import { Suspense } from 'react';
import ProductCard from './ProductCard';
import FilterForm, { ActiveChips, Pagination, SORTS, type ListParams } from './ShopFilters';
import { FilterSheet, SortSelect } from './ListControls';
import type { listProductsPage } from '@/server/catalog';

type Result = Awaited<ReturnType<typeof listProductsPage>>;

/** Shared by /shop and /c/[slug]: filters, chips, sort, grid, pagination and a helpful empty state. */
export default function ListingView({ base, sp, result, categories }: { base: string; sp: ListParams; result: Result; categories: { slug: string; name: string }[] }) {
  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[240px_1fr]">
      <aside className="hidden lg:block">
        <div className="card sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto p-5">
          <FilterForm action={base} sp={sp} facets={result.facets} idp="side" />
        </div>
      </aside>
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Suspense>
              <FilterSheet><FilterForm action={base} sp={sp} facets={result.facets} idp="sheet" /></FilterSheet>
            </Suspense>
            <p className="text-sm text-ink/70" role="status">{result.total} {result.total === 1 ? 'product' : 'products'}</p>
          </div>
          <Suspense><SortSelect options={SORTS} /></Suspense>
        </div>
        <ActiveChips base={base} sp={sp} />

        {result.items.length === 0 ? (
          <div className="card mt-6 p-10 text-center">
            <p className="text-lg font-semibold">No products match</p>
            <p className="mt-1 text-sm text-ink/65">Try removing a filter, or browse a category.</p>
            <ul className="mt-5 flex flex-wrap justify-center gap-2">
              {categories.map((c) => <li key={c.slug}><Link href={`/c/${c.slug}`} className="btn btn-ghost">{c.name}</Link></li>)}
            </ul>
            <Link href="/shop" className="link mt-5 inline-block text-sm">See all furniture</Link>
          </div>
        ) : (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {result.items.map((p, i) => <li key={p.id}><ProductCard p={p} priority={i < 3} /></li>)}
          </ul>
        )}
        <Pagination base={base} sp={sp} page={result.page} pages={result.pages} />
      </div>
    </div>
  );
}
