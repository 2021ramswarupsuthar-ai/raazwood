'use client';
import { useEffect } from 'react';

/** Registers the offline-page service worker. Production only, so it never gets in the way while developing. */
export default function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => { /* not supported here: the site works the same */ });
  }, []);
  return null;
}
