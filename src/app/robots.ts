import type { MetadataRoute } from 'next';
import { abs } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/account', '/api/', '/cart', '/checkout', '/order/', '/invoice/', '/review-photo/'] }],
    sitemap: abs('/sitemap.xml'),
  };
}
