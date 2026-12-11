'use client';
import { useEffect, useRef } from 'react';

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

/** Cloudflare bot check, only when a site key is configured. Adds a `cf-turnstile-response` field to the form. */
export default function Turnstile() {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!SITE_KEY) return;
    const w = window as unknown as { turnstile?: { render: (el: HTMLElement, o: Record<string, unknown>) => void } };
    const render = () => { if (box.current && !box.current.childElementCount) w.turnstile?.render(box.current, { sitekey: SITE_KEY }); };
    if (w.turnstile) { render(); return; }
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = render;
    document.head.appendChild(s);
  }, []);
  return SITE_KEY ? <div ref={box} /> : null;
}
