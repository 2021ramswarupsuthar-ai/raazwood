import Image from 'next/image';
import Link from 'next/link';
import ShowcaseHero from '@/components/hero/ShowcaseHero';
import BannerHero from '@/components/hero/BannerHero';
import StaticHero from '@/components/hero/StaticHero';
import ProductRail from '@/components/ProductRail';
import TrustStrip, { trustItems } from '@/components/TrustStrip';
import Stars from '@/components/Stars';
import { getCategories, getPublicCoupons, getRecentReviews, listProducts } from '@/server/catalog';
import { getHeroForHome } from '@/server/hero';
import { getStoreInfo, policyLines } from '@/server/store-info';
import { prisma } from '@/server/db';
import { normalizeHero } from '@/lib/hero';
import { formatINR } from '@/lib/money';
import { modelForCategory, renderUrl } from '@/lib/showcase';
import { STORE } from '@/config/store';

export const revalidate = 3600;

export default async function Home() {
  const [hero, cats, bestsellers, fresh, coupons, reviews, guides, info] = await Promise.all([
    getHeroForHome().catch(() => null),
    getCategories().catch(() => []),
    listProducts({ bestseller: true, take: 4 }).catch(() => []),
    listProducts({ newOnly: true, sort: 'new' }).catch(() => []),
    getPublicCoupons().catch(() => []),
    getRecentReviews(3).catch(() => []),
    prisma.blogPost.findMany({ where: { isPublished: true }, orderBy: { publishedAt: 'desc' }, take: 3, select: { id: true, slug: true, title: true, excerpt: true } }).catch(() => []),
    getStoreInfo(),
  ]);
  const settings = hero?.settings ?? normalizeHero(undefined);
  // a product appears in one row only
  const shown = new Set(bestsellers.map((p) => p.id));
  const launches = fresh.filter((p) => !shown.has(p.id)).slice(0, 4);
  const wa = `https://wa.me/${STORE.whatsapp}?text=${encodeURIComponent('Hello Raazwood, I would like to ask about a custom piece.')}`;

  return (
    <>
      {hero?.mode === 'SHOWCASE' ? (
        <ShowcaseHero items={hero.showcase} headline={settings.headline} subline={settings.subline} speedSec={settings.speedSec} />
      ) : hero?.mode === 'BANNER' ? (
        <BannerHero slides={hero.banners} headline={settings.headline} ctaLabel={settings.ctaLabel} ctaHref={settings.ctaHref} speedSec={settings.speedSec} />
      ) : (
        <StaticHero headline={settings.headline} subline={settings.subline} ctaLabel={settings.ctaLabel} ctaHref={settings.ctaHref} />
      )}

      <div className="border-y border-line bg-white py-6">
        <div className="container-x"><TrustStrip items={trustItems(policyLines(info))} /></div>
      </div>

      {cats.length > 0 && (
        <section className="section" aria-labelledby="cats">
          <div className="container-x">
            <h2 id="cats" className="h-section">Shop by category</h2>
            <ul className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {cats.map((c, i) => (
                <li key={c.id} className={i === 0 ? 'col-span-2 lg:row-span-2' : i === cats.length - 1 && cats.length === 6 ? 'col-span-2 lg:col-span-4' : ''}>
                  <Link href={`/c/${c.slug}`} className="pcard group flex h-full flex-col rounded-3xl bg-sand p-4 transition hover:shadow-lift">
                    <span className={`relative block w-full flex-1 ${i === 0 ? 'min-h-52 lg:min-h-[22rem]' : 'min-h-28 sm:min-h-36'}`}>
                      <Image src={c.image || renderUrl(modelForCategory(c.slug))} alt="" fill sizes={i === 0 ? '(min-width:1024px) 600px, 100vw' : '(min-width:1024px) 300px, 50vw'} className="object-contain" />
                    </span>
                    <span className="mt-2 flex items-center justify-between gap-2">
                      <span className={`font-semibold ${i === 0 ? 'text-xl' : 'text-sm sm:text-base'}`}>{c.name}</span>
                      <span aria-hidden="true" className="text-brand-dark transition group-hover:translate-x-1">→</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <div className="bg-white"><ProductRail id="best" title="Best sellers" href="/shop" linkLabel="All furniture" items={bestsellers} badge="Best seller" /></div>
      <ProductRail id="new" title="New launches" subtitle="Added in the last two months" href="/shop?sort=new" linkLabel="See all new" items={launches} badge="New" />

      {coupons.length > 0 && (
        <section className="section" aria-labelledby="offers">
          <div className="container-x">
            <div className="rounded-3xl bg-walnut p-6 text-bone sm:p-10">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <h2 id="offers" className="h-section">Best offers</h2>
                <Link href="/offers" className="text-sm font-semibold text-brand-light underline-offset-4 hover:underline">Offer terms →</Link>
              </div>
              <ul className="mt-6 grid gap-4 md:grid-cols-3">
                {coupons.slice(0, 3).map((c) => (
                  <li key={c.code} className="rounded-2xl border border-dashed border-brand/50 p-5">
                    <p className="text-3xl font-semibold text-white">{c.kind === 'PERCENT' ? `${c.value}% off` : `${formatINR(c.value)} off`}</p>
                    <p className="mt-1 text-sm text-bone/75">
                      {c.minOrderPaise > 0 ? `On orders above ${formatINR(c.minOrderPaise)}` : 'On any order'}
                      {c.kind === 'PERCENT' && c.maxDiscountPaise ? `, up to ${formatINR(c.maxDiscountPaise)}` : ''}
                      {c.endsAt ? `. Valid until ${c.endsAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : ''}
                    </p>
                    <p className="mt-4 inline-block rounded-lg bg-white/10 px-3 py-1.5 font-mono text-sm tracking-wider text-white">{c.code}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      <section className="section bg-white" aria-labelledby="maker">
        <div className="container-x grid items-center gap-10 lg:grid-cols-2">
          <div className="relative aspect-[4/3] rounded-3xl bg-sand">
            <Image src="/renders/coffee-table.webp" alt="Sheesham coffee table (illustrative 3D render)" fill sizes="(min-width:1024px) 600px, 100vw" className="object-contain p-6" />
          </div>
          <div>
            <p className="eyebrow">The maker</p>
            <h2 id="maker" className="h-section mt-2">{STORE.legalName}</h2>
            <p className="mt-4 max-w-xl leading-relaxed text-ink/75">
              {info.aboutStory || `Raazwood is the online store of ${STORE.legalName}, a Rajasthan furniture business working in solid sheesham wood. Each product page lists the material, finish and size, and you see the delivery charge for your pincode before you pay.`}
            </p>
            <dl className="mt-6 grid gap-4 sm:grid-cols-3">
              {[['Material', 'Solid sheesham (Indian rosewood)'], ['Ships from', 'Rajasthan, to all of India'], ['Billing', 'GST invoice on every order']].map(([k, v]) => (
                <div key={k} className="border-t border-line pt-3"><dt className="text-xs uppercase tracking-wider text-ink/70">{k}</dt><dd className="mt-1 text-sm font-medium">{v}</dd></div>
              ))}
            </dl>
            <Link href="/about" className="btn btn-ghost mt-8">About us</Link>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="reviews">
        <div className="container-x">
          <h2 id="reviews" className="h-section">What buyers say</h2>
          {reviews.length === 0 ? (
            <div className="card mt-6 p-8 text-center">
              <p className="font-semibold">No reviews yet</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-ink/65">Only reviews written by customers and checked by our team are shown here. Bought from us? Open your product page and tell others how it is.</p>
            </div>
          ) : (
            <ul className="mt-6 grid gap-4 md:grid-cols-3">
              {reviews.map((r) => (
                <li key={r.id} className="card flex flex-col p-6">
                  <div className="flex items-center justify-between gap-2">
                    <Stars value={r.rating} />
                    {r.verified && <span className="chip bg-green-50 text-green-800">Verified purchase</span>}
                  </div>
                  <p className="mt-3 font-semibold">{r.title}</p>
                  <p className="mt-1 line-clamp-4 text-sm leading-relaxed text-ink/75">{r.body}</p>
                  <p className="mt-auto pt-4 text-xs text-ink/70">{r.authorName}{r.city ? `, ${r.city}` : ''} · <Link href={`/product/${r.product.slug}`} className="underline">{r.product.name}</Link></p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="container-x" aria-labelledby="custom">
        <div className="grid items-center gap-6 rounded-3xl bg-sand p-6 sm:p-10 md:grid-cols-[1fr_auto]">
          <div>
            <h2 id="custom" className="h-section">Custom size, or furnishing a hotel?</h2>
            <p className="mt-2 max-w-xl text-ink/70">Share the size, finish and quantity, with a reference photo if you have one. We reply with options and a price.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/custom-furniture" className="btn btn-primary">Custom order</Link>
            <Link href="/bulk-orders" className="btn btn-ghost">Bulk enquiry</Link>
            <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">WhatsApp us</a>
          </div>
        </div>
      </section>

      {guides.length > 0 && (
        <section className="section" aria-labelledby="guides">
          <div className="container-x">
            <div className="flex items-end justify-between gap-4">
              <h2 id="guides" className="h-section">Buying guides</h2>
              <Link href="/blog" className="link text-sm">All guides →</Link>
            </div>
            <ul className="mt-6 grid gap-4 md:grid-cols-3">
              {guides.map((g) => (
                <li key={g.id}>
                  <Link href={`/blog/${g.slug}`} className="card block h-full p-6 transition hover:shadow-lift">
                    <h3 className="font-semibold leading-snug">{g.title}</h3>
                    {g.excerpt && <p className="mt-2 text-sm text-ink/65">{g.excerpt}</p>}
                    <span className="link mt-4 inline-block text-sm">Read →</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  );
}
