'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import HeroHeading from './HeroHeading';
import { useStage } from './useStage';
import { useCart } from '@/components/cart';
import { formatINR } from '@/lib/money';
import type { ShowcaseProduct } from '@/server/hero';

/**
 * 3D showcase mode. Order from top to bottom: headline, the product (large, centred, nothing on top of it),
 * one line with name, price and actions, then the thumbnail strip.
 */
export default function ShowcaseHero({ items, headline, subline, speedSec }: { items: ShowcaseProduct[]; headline: string; subline: string; speedSec: number }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false); // short hold after the shopper touches the stage
  const [still, setStill] = useState(false);
  const [added, setAdded] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const holdTimer = useRef<number>(0);
  const cart = useCart();
  const p = items[i];
  const n = items.length;

  const hold = useCallback(() => {
    setHeld(true);
    window.clearTimeout(holdTimer.current);
    holdTimer.current = window.setTimeout(() => setHeld(false), 12_000);
  }, []);
  useEffect(() => () => window.clearTimeout(holdTimer.current), []);
  useEffect(() => { setStill(window.matchMedia('(prefers-reduced-motion: reduce)').matches); }, []);

  const model = p.media === 'MODEL' ? p.model : null;
  const ready = useStage(canvas, model, !paused && !still, hold);
  const live = ready && model !== null;
  const auto = n > 1 && !paused && !held && !still;

  const select = (idx: number) => { setI(idx); setAdded(false); hold(); };
  const add = () => {
    if (!p.variant) return;
    cart.add({ variantId: p.variant.id, name: p.name, label: p.variant.label, pricePaise: p.pricePaise, image: p.poster, slug: p.slug }, 1);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 2200);
  };

  return (
    <section aria-roledescription="carousel" aria-label="Featured furniture" className="hero-surface pb-8">
      <HeroHeading headline={headline} subline={subline} />

      <div className="relative mx-auto mt-4 h-[clamp(260px,48vh,540px)] w-full max-w-5xl sm:mt-6">
        <Image
          key={p.poster}
          src={p.poster}
          alt={p.media === 'MODEL' ? `${p.name} (illustrative 3D render)` : p.name}
          fill
          priority={i === 0}
          sizes="(min-width: 1024px) 1024px, 100vw"
          className={`object-contain transition-opacity duration-500 ${live ? 'opacity-0' : 'hero-rise opacity-100'}`}
        />
        <canvas
          ref={canvas}
          className={`absolute inset-0 h-full w-full touch-pan-y cursor-grab transition-opacity duration-500 active:cursor-grabbing ${live ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
          aria-hidden="true"
        />
      </div>

      <div className="container-x">
        <div className="mt-2 flex flex-col items-center gap-3 sm:flex-row sm:justify-center sm:gap-6">
          <p className="text-center" aria-live={auto ? 'off' : 'polite'}>
            <span className="font-semibold">{p.name}</span>
            <span className="ml-3 whitespace-nowrap">{formatINR(p.pricePaise)}</span>
            {p.mrpPaise > p.pricePaise && <span className="ml-2 whitespace-nowrap text-sm text-ink/65 line-through">{formatINR(p.mrpPaise)}</span>}
          </p>
          <div className="flex gap-2">
            <Link href={`/product/${p.slug}`} className="btn btn-primary">View product</Link>
            <button type="button" className="btn btn-ghost" onClick={add} disabled={!p.variant || p.variant.stock < 1}>
              {p.variant && p.variant.stock < 1 ? 'Out of stock' : added ? 'Added ✓' : 'Add to cart'}
            </button>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-center gap-2">
          <ul className="relative flex min-w-0 max-w-full gap-2 overflow-x-auto p-1" aria-label="Choose a product">
            {items.map((it, idx) => (
              <li key={it.id} className="shrink-0">
                <button type="button" onClick={() => select(idx)} aria-current={idx === i} aria-label={it.name} className={`relative block h-16 w-20 overflow-hidden rounded-xl bg-white ring-1 transition sm:h-[72px] sm:w-24 ${idx === i ? 'ring-2 ring-brand-dark' : 'ring-line hover:ring-brand'}`}>
                  <Image src={it.poster} alt="" fill sizes="96px" className="object-contain p-1" />
                  {idx === i && auto && (
                    <span
                      key={`${i}-${speedSec}`}
                      className="hero-progress absolute inset-x-0 bottom-0 h-1 bg-brand-dark"
                      style={{ animationDuration: `${speedSec}s` }}
                      onAnimationEnd={() => setI((i + 1) % n)}
                      aria-hidden="true"
                    />
                  )}
                </button>
              </li>
            ))}
          </ul>
          {!still && n > 1 && (
            <button type="button" className="icon-btn shrink-0 text-xs" onClick={() => { setPaused((v) => !v); setHeld(false); }} aria-pressed={paused} aria-label={paused ? 'Play animation' : 'Pause animation'}>
              {paused ? '▶' : '❚❚'}
            </button>
          )}
        </div>
        {p.media === 'MODEL' && <p className="mt-3 text-center text-xs text-ink/65">Illustrative 3D view. Colour and grain of real wood vary.</p>}
      </div>
    </section>
  );
}
