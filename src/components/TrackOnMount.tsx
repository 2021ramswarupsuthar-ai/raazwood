'use client';
import { useEffect } from 'react';
import { firstTime, track } from '@/lib/analytics';

/** Sends one analytics event when the page opens. `once` makes it count only once per browser (e.g. a purchase). */
export default function TrackOnMount({ event, params, once }: { event: string; params?: Record<string, unknown>; once?: string }) {
  const key = JSON.stringify(params ?? {});
  useEffect(() => {
    if (once && !firstTime(once)) return;
    track(event, params);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event, once, key]);
  return null;
}
