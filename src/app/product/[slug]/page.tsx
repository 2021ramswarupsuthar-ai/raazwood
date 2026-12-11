import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import ProductTop from '@/components/ProductTop';
import PincodeChecker from '@/components/PincodeChecker';
import ProductCard from '@/components/ProductCard';
import JsonLd from '@/components/JsonLd';
import TrackOnMount from '@/components/TrackOnMount';
import WishlistButton from '@/components/WishlistButton';
import ReviewForm from '@/components/ReviewForm';
import Stars from '@/components/Stars';
import InfoAccordion from '@/components/InfoAccordion';
import RecentlyViewed from '@/components/RecentlyViewed';
import { getApprovedReviews, getCrossSell, getProductBySlug, getPublicCoupons, getRelated, productImage, publicPhotoIds } from '@/server/catalog';
import { readFaqs } from '@/lib/faq';
import { getStoreInfo, policyLines } from '@/server/store-info';
import { abs, breadcrumbJsonLd, faqJsonLd, productJsonLd } from '@/lib/seo';
import { dimensionText, leadLabel, productionDays } from '@/lib/product';
import { PLATFORMS } from '@/lib/marketplaces';
import { STORE, NATURAL_WOOD_NOTE } from '@/config/store';

export const revalidate = 1800;
type P = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: P }): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProductBySlug(slug).catch(() => null);
  if (!p) return { title: 'Product not found', robots: { index: false } };
  const title = p.seoTitle ?? `${p.name} | Solid Sheesham Wood ${p.category.name}`;
  const description = (p.seoDesc ?? (p.shortDesc || p.description)).slice(0, 160);
  const img = p.images[0];
  return {
    title: { absolute: title.includes('Raazwood') ? title : `${title} | Raazwood` },
    description,
    alternates: { canonical: `/product/${p.slug}` },
    openGraph: { type: 'website', title, description, url: abs(`/product/${p.slug}`), images: img ? [{ url: img }] : undefined },
  };
}

export default async function ProductPage({ params }: { params: P }) {
  const { slug } = await params;
  const p = await getProductBySlug(slug).catch(() => null);
  if (!p) notFound();
  const [related, rv, coupons, info, crossSell] = await Promise.all([
    getRelated(p.categoryId, p.id).catch(() => []),
    getApprovedReviews(p.id).catch(() => ({ reviews: [], count: 0, average: 0 })),
    getPublicCoupons().catch(() => []),
    getStoreInfo(),
    getCrossSell(p.crossSellIds).catch(() => []),
  ]);
  const faqs = readFaqs(p.faqs);
  const prices = p.variants.map((v) => v.pricePaise);
  const images = p.images.length ? p.images : [productImage(p.images, p.category.slug)];
  const wa = `https://wa.me/${STORE.whatsapp}?text=${encodeURIComponent(`Hello Raazwood, I have a question about ${p.name}: ${abs('/product/' + p.slug)}\nMy pincode: `)}`;
  const lead = leadLabel(p);
  const production = productionDays(p);
  const policy = policyLines(info);
  const dims = dimensionText(p.lengthCm, p.widthCm, p.heightCm);
  const weights = p.variants.filter((v) => v.weightKg);
  const packs = [...new Set(p.variants.map((v) => v.packQty))];
  const specs = ([
    ['Dimensions (cm)', dims?.cm ?? ''],
    ['Dimensions (inches)', dims?.inch ?? (dims ? '' : p.dimensions)],
    ['Mattress size', p.mattressSize],
    ['Primary material', p.material],
    ['Secondary material', p.secondaryMaterial],
    ['Wood', p.wood],
    ['Finish', p.finish],
    ['Storage', p.storageType],
    ['Seats', p.seats ? String(p.seats) : ''],
    ['Collection', p.collection],
    ['Pack contents', packs.map((n) => (n === 1 ? '1 piece' : `Set of ${n}`)).join(' or ')],
    ['Weight', weights.length ? weights.map((v) => `${v.weightKg} kg (${v.label})`).join(', ') : ''],
    ['Country of origin', p.countryOfOrigin],
  ] as [string, string][]).filter(([, v]) => v);

  return (
    <div className="container-x py-8 pb-28 lg:pb-8">
      <JsonLd
        data={productJsonLd({
          name: p.name, slug: p.slug, description: p.shortDesc || p.description, images, sku: p.variants[0]?.sku ?? p.slug, material: p.material,
          lowPaise: Math.min(...prices), highPaise: Math.max(...prices), inStock: p.variants.some((v) => v.stock > 0),
          rating: { average: rv.average, count: rv.count, reviews: rv.reviews.map((r) => ({ author: r.authorName, rating: r.rating, title: r.title, body: r.body, date: r.createdAt })) },
        })}
      />
      <TrackOnMount event="view_item" params={{ value: Math.min(...prices) / 100, items: [{ item_id: p.slug, item_name: p.name, item_category: p.category.name, price: Math.min(...prices) / 100, quantity: 1 }] }} />
      <JsonLd data={breadcrumbJsonLd([{ name: 'Home', path: '/' }, { name: p.category.name, path: `/c/${p.category.slug}` }, { name: p.name, path: `/product/${p.slug}` }])} />
      <nav aria-label="Breadcrumb" className="text-sm text-ink/70"><Link href="/" className="hover:text-brand-dark">Home</Link> / <Link href={`/c/${p.category.slug}`} className="hover:text-brand-dark">{p.category.name}</Link> / <span aria-current="page">{p.name}</span></nav>

      <ProductTop
        images={images}
        product={{ id: p.id, slug: p.slug, name: p.name, image: images[0], lead }}
        // only what the price calculation needs: the owner's internal note and usage counts stay on the server
        coupons={coupons.map((c) => ({ code: c.code, kind: c.kind, value: c.value, minOrderPaise: c.minOrderPaise, maxDiscountPaise: c.maxDiscountPaise, startsAt: c.startsAt, endsAt: c.endsAt, isActive: c.isActive, usageLimit: null, usedCount: 0, description: '' }))}
        variants={p.variants.map((v) => ({ id: v.id, sku: v.sku, label: v.label, packQty: v.packQty, pricePaise: v.pricePaise, mrpPaise: v.mrpPaise, stock: v.stock, size: v.size, finish: v.finish, finishColor: v.finishColor, storage: v.storage, imageUrl: v.imageUrl }))}
        heading={
          <>
            <div className="flex items-start justify-between gap-4">
              <h1 className="text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">{p.name}</h1>
              <WishlistButton productId={p.id} />
            </div>
            {rv.count > 0 && <a href="#reviews" className="mt-2 inline-flex items-center gap-2 text-sm"><Stars value={rv.average} /> <span className="text-ink/70">{rv.average} ({rv.count} review{rv.count > 1 ? 's' : ''})</span></a>}
            {p.shortDesc && <p className="mt-2 text-ink/70">{p.shortDesc}</p>}
          </>
        }
      >
        <div className="card mt-6 p-5">
          <PincodeChecker production={production} />
          <ul className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm text-ink/75">
            <li>✓ Secure UPI payment with a GST invoice</li>
            {policy.warranty && <li>✓ <Link href="/warranty" className="underline">{policy.warranty}</Link></li>}
            {policy.returns && <li>✓ <Link href="/returns-policy" className="underline">{policy.returns}</Link></li>}
          </ul>
        </div>
        <p className="mt-4 text-sm">
          Questions on size or finish? <a href={wa} target="_blank" rel="noopener noreferrer" className="link">Ask on WhatsApp</a>
          {' '}or <Link href={`/custom-furniture?product=${p.slug}`} className="link">request a custom size</Link>.
        </p>
        {p.marketplaces.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-ink/70">Also available on</span>
            {PLATFORMS.filter((pl) => p.marketplaces.some((m) => m.platform === pl.key)).map((pl) => (
              <a key={pl.key} href={p.marketplaces.find((m) => m.platform === pl.key)!.url} target="_blank" rel="noopener noreferrer nofollow" className="chip min-h-9 border border-line bg-white px-3 hover:border-ink">{pl.label} <span aria-hidden="true">↗</span><span className="sr-only">(opens in a new tab)</span></a>
            ))}
          </div>
        )}
      </ProductTop>

      <div className="mt-16 grid gap-10 lg:grid-cols-2">
        <section aria-labelledby="desc">
          <h2 id="desc" className="h-section">About this piece</h2>
          <div className="mt-3 space-y-3 leading-relaxed text-ink/80">{(p.description || p.shortDesc).split('\n').filter(Boolean).map((t, i) => <p key={i}>{t}</p>)}</div>
          {p.features.length > 0 && <ul className="mt-5 list-disc space-y-1.5 pl-5 text-ink/80">{p.features.map((f) => <li key={f}>{f}</li>)}</ul>}
          <div className="mt-8"><InfoAccordion finish={p.finish} warranty={policy.warranty} returns={policy.returns} leadNote={production.max > 0 ? `${lead}.` : 'Ready to ship.'} /></div>
        </section>
        <section aria-labelledby="spec">
          <h2 id="spec" className="h-section">Specifications</h2>
          <table className="card mt-3 w-full overflow-hidden text-sm">
            <tbody className="divide-y divide-line">
              {specs.map(([k, v]) => (<tr key={k}><th scope="row" className="w-2/5 px-5 py-3 text-left font-normal text-ink/70">{k}</th><td className="px-5 py-3 font-medium">{v}</td></tr>))}
            </tbody>
          </table>
          <p className="mt-4 rounded-xl bg-sand p-4 text-sm text-ink/75">{NATURAL_WOOD_NOTE}</p>
        </section>
      </div>

      {crossSell.length > 0 && (
        <section className="mt-16" aria-labelledby="cross">
          <h2 id="cross" className="h-section">Complete the room</h2>
          <p className="mt-1 text-sm text-ink/70">Pieces that go with {p.name}.</p>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{crossSell.slice(0, 4).map((r) => <li key={r.id}><ProductCard p={r} /></li>)}</ul>
        </section>
      )}

      {faqs.length > 0 && (
        <section className="mt-16 max-w-3xl" aria-labelledby="pfaq">
          <JsonLd data={faqJsonLd(faqs)} />
          <h2 id="pfaq" className="h-section">Questions about this piece</h2>
          <div className="card mt-4 divide-y divide-line">
            {faqs.map((f) => (
              <details key={f.q} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">{f.q}<span className="text-brand-dark transition group-open:rotate-45" aria-hidden="true">+</span></summary>
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink/75">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      )}

      <section id="reviews" className="mt-16 scroll-mt-24" aria-labelledby="rev">
        <h2 id="rev" className="h-section">Customer reviews</h2>
        {rv.count > 0 ? <p className="mt-2 flex items-center gap-2 text-sm"><Stars value={rv.average} size="text-lg" /> {rv.average} out of 5 · {rv.count} review{rv.count > 1 ? 's' : ''}</p> : <p className="mt-1 text-sm text-ink/70">No reviews yet. Bought this piece? Be the first to review it.</p>}
        {rv.count > 0 && (
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {rv.reviews.map((r) => (
              <li key={r.id} className="card p-5">
                <div className="flex items-center justify-between gap-3"><Stars value={r.rating} />{r.verified && <span className="chip bg-green-50 text-green-800">Verified purchase</span>}</div>
                <p className="mt-2 font-semibold">{r.title}</p>
                <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink/80">{r.body}</p>
                {publicPhotoIds(r).length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {publicPhotoIds(r).map((pid, n) => (
                      <li key={pid}>
                        <a href={`/review-photo/${pid}`} target="_blank" rel="noopener noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element -- customer photo, already resized by the server */}
                          <img src={`/review-photo/${pid}`} alt={`Photo ${n + 1} from ${r.authorName}'s review`} loading="lazy" className="h-20 w-20 rounded-lg object-cover ring-1 ring-line" />
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-3 text-xs text-ink/70">{r.authorName}{r.city ? `, ${r.city}` : ''} · {r.createdAt.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}</p>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-6 max-w-xl"><ReviewForm productId={p.id} /></div>
      </section>

      {related.length > 0 && (
        <section className="mt-16" aria-labelledby="rel">
          <h2 id="rel" className="h-section">You may also like</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{related.map((r) => <li key={r.id}><ProductCard p={r} /></li>)}</ul>
        </section>
      )}

      <RecentlyViewed current={p.slug} />
    </div>
  );
}
