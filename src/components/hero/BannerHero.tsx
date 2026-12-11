'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { BannerSlide } from '@/server/hero';

const external = (u: string) => /^https:\/\//i.test(u);

/**
 * Banner mode. The picture is shown clean; its heading and button sit underneath it, so text never covers the
 * product. Swipeable, autoplay pauses on hover / focus / hidden tab and is off for reduced motion.
 */
export default function BannerHero({ slides, headline, ctaLabel, ctaHref, speedSec }: { slides: BannerSlide[]; headline: string; ctaLabel: string; ctaHref: string; speedSec: number }) {
  const [i, setI] = useState(0);
  const [hover, setHover] = useState(false);
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(false);
  const touch = useRef<number | null>(null);
  const n = slides.length;
  const go = useCallback((to: number) => setI(((to % n) + n) % n), [n]);

  useEffect(() => { setStill(window.matchMedia('(prefers-reduced-motion: reduce)').matches); }, []);
  useEffect(() => {
    if (n < 2 || hover || paused || still) return;
    const t = setTimeout(() => { if (!document.hidden) go(i + 1); }, speedSec * 1000);
    return () => clearTimeout(t);
  }, [i, n, hover, paused, still, speedSec, go]);

  const s = slides[i];
  const link = s.linkUrl || ctaHref;

  return (
    <section aria-roledescription="carousel" aria-label="Offers" className="hero-surface pb-10" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} onFocus={() => setHover(true)} onBlur={() => setHover(false)}>
      <h1 className="sr-only">{headline}</h1>
      <div className="container-x pt-4 sm:pt-6">
        <div
          className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-white sm:aspect-[16/7]"
          onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => { if (touch.current === null) return; const dx = e.changedTouches[0].clientX - touch.current; if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1)); touch.current = null; }}
        >
          {slides.map((b, idx) => (
            // eslint-disable-next-line @next/next/no-img-element -- already resized server-side, cached for a year
            <img key={b.id} src={`/media/${b.imageId}`} srcSet={`/media/${b.imageId}?s=sm 900w, /media/${b.imageId} 2000w`} sizes="(min-width: 1280px) 1216px, 100vw" width={b.width} height={b.height} alt={idx === i ? b.alt : ''} aria-hidden={idx !== i} loading={idx === 0 ? 'eager' : 'lazy'} fetchPriority={idx === 0 ? 'high' : 'auto'} className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${idx === i ? 'opacity-100' : 'opacity-0'}`} />
          ))}
          {external(link)
            ? <a href={link} target="_blank" rel="noopener noreferrer" className="absolute inset-0" aria-label={s.title || headline} />
            : <Link href={link} className="absolute inset-0" aria-label={s.title || headline} />}
        </div>

        <div className="mt-6 flex flex-col items-center gap-4 text-center sm:flex-row sm:justify-between sm:text-left" aria-live="polite">
          <div>
            <p className="font-hero text-3xl font-semibold leading-tight sm:text-4xl">{s.title || headline}</p>
            {s.subtitle && <p className="mt-1 text-ink/65">{s.subtitle}</p>}
          </div>
          {external(link) ? <a href={link} target="_blank" rel="noopener noreferrer" className="btn btn-primary shrink-0">{ctaLabel}</a> : <Link href={link} className="btn btn-primary shrink-0">{ctaLabel}</Link>}
        </div>

        {n > 1 && (
          <div className="mt-6 flex items-center justify-center gap-3">
            <button type="button" className="icon-btn" onClick={() => go(i - 1)} aria-label="Previous banner">‹</button>
            {slides.map((b, idx) => (
              <button key={b.id} type="button" onClick={() => go(idx)} aria-label={`Banner ${idx + 1}`} aria-current={idx === i} className="grid h-11 w-8 place-items-center">
                <span className={`block h-2 rounded-full transition-all ${idx === i ? 'w-7 bg-brand-dark' : 'w-2 bg-brand-light'}`} />
              </button>
            ))}
            <button type="button" className="icon-btn" onClick={() => go(i + 1)} aria-label="Next banner">›</button>
            {!still && <button type="button" className="icon-btn text-xs" onClick={() => setPaused((p) => !p)} aria-pressed={paused} aria-label={paused ? 'Play slideshow' : 'Pause slideshow'}>{paused ? '▶' : '❚❚'}</button>}
          </div>
        )}
      </div>
    </section>
  );
}
