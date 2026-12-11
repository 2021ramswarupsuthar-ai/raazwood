import type { Metadata } from 'next';
import Link from 'next/link';
import Stars from '@/components/Stars';
import { getCustomerStories } from '@/server/catalog';

export const revalidate = 1800;
export const metadata: Metadata = {
  title: 'Customer stories',
  description: 'Real photos and reviews from Raazwood customers, shared with their permission.',
  alternates: { canonical: '/customer-stories' },
};

/** Only approved reviews whose author allowed their photos to be shown. Nothing is written or edited by us. */
export default async function CustomerStories() {
  const stories = await getCustomerStories().catch(() => []);
  return (
    <div className="container-x py-12">
      <h1 className="h-section">Customer stories</h1>
      <p className="mt-2 max-w-2xl text-ink/70">Photos and words from people who bought from us, shown with their permission. Reviews are checked before they appear; we do not edit them.</p>
      {stories.length === 0 ? (
        <p className="card mt-8 p-8 text-ink/70">No stories yet. Bought a piece from us? Add photos when you <Link href="/shop" className="link">review it</Link> and they can show up here.</p>
      ) : (
        <ul className="mt-8 grid gap-6 md:grid-cols-2">
          {stories.map((s) => (
            <li key={s.id} className="card overflow-hidden">
              <ul className={`grid gap-1 ${s.photos.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                {s.photos.map((p, n) => (
                  <li key={p.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- customer photo, already resized by the server */}
                    <img src={`/review-photo/${p.id}`} alt={`Photo ${n + 1} from ${s.authorName}${s.city ? ` in ${s.city}` : ''}, ${s.product.name}`} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                  </li>
                ))}
              </ul>
              <div className="p-5">
                <div className="flex items-center justify-between gap-3"><Stars value={s.rating} />{s.verified && <span className="chip bg-green-50 text-green-800">Verified purchase</span>}</div>
                <p className="mt-2 font-semibold">{s.title}</p>
                <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink/80">{s.body}</p>
                <p className="mt-3 text-xs text-ink/70">{s.authorName}{s.city ? `, ${s.city}` : ''} · <Link href={`/product/${s.product.slug}`} className="underline">{s.product.name}</Link></p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
