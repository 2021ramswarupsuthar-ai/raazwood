'use client';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import { isModelKey, renderUrl } from '@/lib/showcase';

const isRender = (src: string) => { const m = /^\/renders\/([a-z-]+)\.webp$/.exec(src)?.[1]; return Boolean(m && isModelKey(m) && renderUrl(m) === src); };

/** Big image with hover zoom on desktop, arrows and thumbnails. `focus` jumps to a variant's own picture. */
export default function Gallery({ images, alt, focus }: { images: string[]; alt: string; focus?: string | null }) {
  const list = images.length ? images : ['/images/placeholder.svg'];
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const at = focus ? list.indexOf(focus) : -1;
    if (at >= 0) setI(at);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only react to the picture being asked for
  }, [focus]);
  const src = list[Math.min(i, list.length - 1)];
  const render = isRender(src);
  const go = (d: number) => setI((v) => (v + d + list.length) % list.length);
  return (
    <div>
      <div
        className="group relative aspect-[4/3] cursor-zoom-in overflow-hidden rounded-3xl bg-sand"
        onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }); }}
        onMouseLeave={() => setZoom(null)}
      >
        <Image
          src={src}
          alt={`${alt}${render ? ' (illustrative 3D render)' : ''}, image ${i + 1} of ${list.length}`}
          fill
          priority
          sizes="(min-width:1024px) 55vw, 100vw"
          className={`transition-transform duration-200 ease-out ${render || src.endsWith('.svg') ? 'object-contain p-4' : 'object-cover'}`}
          style={zoom && !src.endsWith('.svg') ? { transform: 'scale(1.9)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
          unoptimized={src.endsWith('.svg')}
        />
        {list.length > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} aria-label="Previous image" className="icon-btn absolute left-3 top-1/2 -translate-y-1/2 sm:opacity-0 sm:focus-visible:opacity-100 sm:group-hover:opacity-100">‹</button>
            <button type="button" onClick={() => go(1)} aria-label="Next image" className="icon-btn absolute right-3 top-1/2 -translate-y-1/2 sm:opacity-0 sm:focus-visible:opacity-100 sm:group-hover:opacity-100">›</button>
          </>
        )}
        {render && <span className="chip absolute bottom-3 left-3 bg-white/90 text-ink/65">Illustrative 3D render</span>}
      </div>
      {list.length > 1 && (
        <ul className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-6">
          {list.map((s, idx) => (
            <li key={s + idx}>
              <button type="button" onClick={() => setI(idx)} aria-label={`Show image ${idx + 1}`} aria-current={idx === i} className={`relative block aspect-square w-full overflow-hidden rounded-xl bg-sand ring-2 transition ${idx === i ? 'ring-brand-dark' : 'ring-transparent hover:ring-line'}`}>
                <Image src={s} alt="" fill sizes="100px" className={isRender(s) ? 'object-contain p-1' : 'object-cover'} unoptimized={s.endsWith('.svg')} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
