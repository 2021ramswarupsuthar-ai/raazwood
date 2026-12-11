import type { MetadataRoute } from 'next';
import { STORE } from '@/config/store';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${STORE.name} | Solid Sheesham Wood Furniture`,
    short_name: STORE.name,
    description: 'Solid sheesham wood beds, sofas, dining sets and more, delivered across India.',
    start_url: '/?source=pwa',
    scope: '/',
    display: 'standalone',
    background_color: '#F6F1EA',
    theme_color: '#1E1611',
    lang: 'en-IN',
    icons: [
      { src: '/icon.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  };
}
