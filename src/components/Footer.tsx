import Link from 'next/link';
import Logo from './Logo';
import NewsletterForm from './NewsletterForm';
import { STORE } from '@/config/store';
import { getCategories } from '@/server/catalog';
import { getStoreInfo } from '@/server/store-info';

const HELP = [
  ['/account', 'My account & orders'],
  ['/track-order', 'Track an order'],
  ['/faq', 'FAQ'],
  ['/care-guide', 'Care guide'],
  ['/customer-stories', 'Customer stories'],
  ['/catalogue', 'Catalogue (print / PDF)'],
  ['/contact', 'Contact us'],
] as const;

const POLICIES = [
  ['/shipping-policy', 'Shipping & delivery'],
  ['/returns-policy', 'Returns & refunds'],
  ['/warranty', 'Warranty'],
  ['/payment-policy', 'Payments'],
  ['/privacy-policy', 'Privacy'],
  ['/terms', 'Terms of sale'],
  ['/grievance', 'Grievance redressal'],
] as const;

const SOCIAL = [['instagram', 'Instagram'], ['facebook', 'Facebook'], ['youtube', 'YouTube'], ['pinterest', 'Pinterest']] as const;

function Column({ title, links }: { title: string; links: readonly (readonly [string, string])[] }) {
  return (
    <nav aria-label={title}>
      <p className="text-sm font-semibold text-white">{title}</p>
      <ul className="mt-3 space-y-2 text-sm">
        {links.map(([href, label]) => <li key={href}><Link href={href} className="inline-block py-0.5 hover:text-white">{label}</Link></li>)}
      </ul>
    </nav>
  );
}

export default async function Footer() {
  const [cats, info] = await Promise.all([getCategories().catch(() => []), getStoreInfo()]);
  const shop = [...cats.map((c) => [`/c/${c.slug}`, c.name] as const), ['/offers', 'Offers'] as const, ['/bulk-orders', 'Bulk & hotel orders'] as const];
  const social = SOCIAL.filter(([k]) => info[k]);
  return (
    <footer className="mt-20 bg-walnut text-bone/70">
      <div className="border-b border-white/10">
        <div className="container-x flex flex-col gap-6 py-10 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xl font-semibold text-white">New designs, in your inbox</p>
            <p className="mt-1 text-sm">A short email when we add new pieces or run an offer.</p>
          </div>
          <NewsletterForm />
        </div>
      </div>

      <div className="container-x grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo className="h-7 w-auto" light />
          <p className="mt-4 max-w-xs text-sm leading-relaxed">Raazwood, a brand of {STORE.legalName}. Solid sheesham wood furniture, delivered across India.</p>
          <address className="mt-4 space-y-1 text-sm not-italic">
            <p>{info.registeredAddress || STORE.address}</p>
            {info.gstin && <p>GSTIN: {info.gstin}</p>}
            <p><a href={`tel:${STORE.phone.replace(/\s/g, '')}`} className="hover:text-white">{STORE.phone}</a></p>
            {!STORE.email.endsWith('.example') && <p><a href={`mailto:${STORE.email}`} className="hover:text-white">{STORE.email}</a></p>}
            {info.supportHours && <p>{info.supportHours}</p>}
            <p>Country of origin: India</p>
          </address>
          {social.length > 0 && (
            <ul className="mt-4 flex gap-4 text-sm">
              {social.map(([k, label]) => <li key={k}><a href={info[k]} target="_blank" rel="noopener noreferrer" className="underline hover:text-white">{label}</a></li>)}
            </ul>
          )}
        </div>
        <Column title="Shop" links={shop} />
        <Column title="Help" links={HELP} />
        <Column title="Policies" links={POLICIES} />
      </div>
      <div className="border-t border-white/10">
        <p className="container-x py-5 text-xs">© {new Date().getFullYear()} {STORE.legalName}. All rights reserved. Prices include GST. Secure UPI payments.</p>
      </div>
    </footer>
  );
}
