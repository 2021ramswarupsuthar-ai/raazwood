import Link from 'next/link';
import ProductCard from './ProductCard';
import type { CardProduct } from '@/server/catalog';

/** A titled row of products: swipeable on phones, a grid on larger screens. */
export default function ProductRail({ id, title, subtitle, href, linkLabel, items, badge }: { id: string; title: string; subtitle?: string; href: string; linkLabel: string; items: CardProduct[]; badge?: string }) {
  if (items.length === 0) return null;
  return (
    <section className="section" aria-labelledby={id}>
      <div className="container-x">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 id={id} className="h-section">{title}</h2>
            {subtitle && <p className="mt-1 text-sm text-ink/65">{subtitle}</p>}
          </div>
          <Link href={href} className="link shrink-0 text-sm">{linkLabel} →</Link>
        </div>
        <ul className="relative -mx-4 mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-3 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4">
          {items.map((p) => (
            <li key={p.id} className="w-[78%] max-w-[300px] shrink-0 snap-start sm:w-auto sm:max-w-none">
              <ProductCard p={p} badge={badge} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
