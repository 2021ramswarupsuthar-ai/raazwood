import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, DM_Sans } from 'next/font/google';
import './globals.css';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import JsonLd from '@/components/JsonLd';
import AssistantLoader from '@/components/AssistantLoader';
import CookieConsent from '@/components/CookieConsent';
import ChromeGate from '@/components/ChromeGate';
import AnnouncementBar from '@/components/AnnouncementBar';
import FloatingWhatsApp from '@/components/FloatingWhatsApp';
import MiniCart from '@/components/MiniCart';
import ServiceWorker from '@/components/ServiceWorker';
import { CartProvider } from '@/components/cart';
import { SITE_URL, organizationJsonLd } from '@/lib/seo';
import { STORE } from '@/config/store';

// One simple sans for the whole site; the serif is loaded in a single weight for the hero headline only.
const body = DM_Sans({ subsets: ['latin'], variable: '--font-body', display: 'swap' });
const hero = Cormorant_Garamond({ subsets: ['latin'], weight: ['600'], variable: '--font-hero', display: 'swap' });

export const revalidate = 3600;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Raazwood | Solid Sheesham Wood Furniture Online in India', template: '%s | Raazwood' },
  description: 'Buy solid sheesham wood beds, sofas, dining sets and more online. Delivered across India. Pay securely by UPI.',
  applicationName: STORE.name,
  openGraph: { type: 'website', siteName: STORE.name, locale: 'en_IN', images: [{ url: '/og-default.png', width: 1200, height: 630, alt: 'Raazwood' }] },
  twitter: { card: 'summary_large_image' },
  alternates: { canonical: '/' },
};

export const viewport: Viewport = { themeColor: '#1E1611', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${body.variable} ${hero.variable}`}>
      <head>
        <noscript>
          <style>{`.reveal{opacity:1!important;transform:none!important}`}</style>
        </noscript>
      </head>
      <body className="font-sans">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[200] focus:rounded focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
        <CartProvider>
          <ChromeGate
            top={<><AnnouncementBar /><Header /></>}
            bottom={<Footer />}
            floating={<><AssistantLoader /><FloatingWhatsApp /><CookieConsent /><MiniCart /></>}
          >
            {children}
          </ChromeGate>
        </CartProvider>
        <JsonLd data={organizationJsonLd()} />
        <ServiceWorker />
      </body>
    </html>
  );
}
