'use client';
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { ModelKey } from '@/lib/showcase';

/** 3D is used only where it will run smoothly; everyone else sees the still render. */
function capable(): boolean {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } };
  if (nav.connection?.saveData || /(^|-)2g/.test(nav.connection?.effectiveType ?? '')) return false;
  if (nav.deviceMemory !== undefined && nav.deviceMemory < 3) return false;
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2'));
  } catch {
    return false;
  }
}

const START_ANGLE = 0.55;

/**
 * Loads three.js after the page is idle and drives one canvas: slow turntable, drag to rotate, stops when the
 * hero is off screen or the tab is hidden. `model` null means "show the photo instead".
 */
export function useStage(canvas: RefObject<HTMLCanvasElement | null>, model: ModelKey | null, spinning: boolean, onManual: () => void) {
  const [ready, setReady] = useState(false);
  const api = useRef<{ show: (m: ModelKey) => void } | null>(null);
  const spin = useRef(spinning);
  const manual = useRef(onManual);
  const wanted = useRef(model);
  spin.current = spinning;
  manual.current = onManual;
  wanted.current = model;

  useEffect(() => {
    const el = canvas.current;
    if (!el || !capable()) return;
    let alive = true;
    let cleanup = () => {};

    const start = async () => {
      const [{ createStage }, { buildFurniture, disposeObject }] = await Promise.all([import('@/lib/three/stage'), import('@/lib/three/furniture')]);
      if (!alive) return;
      const stage = createStage(el);
      const cache = new Map<ModelKey, ReturnType<typeof buildFurniture>>();
      let frame = 0;
      let visible = true;
      let last = performance.now();
      let angle = START_ANGLE;
      let drag: { x: number; angle: number } | null = null;

      const size = () => stage.resize(el.clientWidth, el.clientHeight);
      const show = (m: ModelKey) => {
        let obj = cache.get(m);
        if (!obj) cache.set(m, (obj = buildFurniture(m)));
        angle = START_ANGLE;
        stage.setModel(obj);
        stage.turntable.rotation.y = angle;
        stage.render(); // draw at once: the loop may be paused (off screen or hidden tab)
      };
      const loop = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        if (spin.current && !drag) angle += dt * 0.42;
        stage.turntable.rotation.y = angle;
        stage.render();
        frame = requestAnimationFrame(loop);
      };
      const run = () => {
        cancelAnimationFrame(frame);
        if (visible && !document.hidden) {
          last = performance.now();
          frame = requestAnimationFrame(loop);
        }
      };

      const down = (e: PointerEvent) => { drag = { x: e.clientX, angle }; el.setPointerCapture(e.pointerId); manual.current(); };
      const move = (e: PointerEvent) => { if (drag) angle = drag.angle + (e.clientX - drag.x) * 0.01; };
      const up = () => { drag = null; };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      const ro = new ResizeObserver(size);
      ro.observe(el);
      const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; run(); });
      io.observe(el);
      document.addEventListener('visibilitychange', run);

      size();
      if (wanted.current) show(wanted.current);
      api.current = { show };
      run();
      setReady(true);

      cleanup = () => {
        cancelAnimationFrame(frame);
        ro.disconnect();
        io.disconnect();
        document.removeEventListener('visibilitychange', run);
        el.removeEventListener('pointerdown', down);
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
        cache.forEach(disposeObject);
        stage.dispose();
      };
    };

    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    const idle = () => (w.requestIdleCallback ? w.requestIdleCallback(() => void start(), { timeout: 2500 }) : window.setTimeout(() => void start(), 800));
    if (document.readyState === 'complete') idle();
    else window.addEventListener('load', idle, { once: true });

    return () => {
      alive = false;
      window.removeEventListener('load', idle);
      api.current = null;
      cleanup();
    };
  }, [canvas]);

  useEffect(() => { if (model) api.current?.show(model); }, [model]);

  return ready;
}
