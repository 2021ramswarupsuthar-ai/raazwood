import Link from 'next/link';
import Logo from './Logo';
import CartButton from './CartButton';
import SearchBox from './SearchBox';
import { ShopMenu, MobileMenu } from './NavMenus';
import { getCategories } from '@/server/catalog';
import { modelForCategory, renderUrl } from '@/lib/showcase';

const LINKS = [
  { href: '/shop?sort=new', label: 'New' },
  { href: '/offers', label: 'Offers' },
  { href: '/custom-furniture', label: 'Custom orders' },
  { href: '/blog', label: 'Guides' },
];

export default async function Header() {
  const cats = (await getCategories().catch(() => [])).map((c) => ({ slug: c.slug, name: c.name, image: c.image || renderUrl(modelForCategory(c.slug)) }));
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bone/90 backdrop-blur">
      <div className="container-x flex h-[68px] items-center gap-3">
        <MobileMenu categories={cats} links={LINKS} />
        <Logo className="h-6 w-auto shrink-0 sm:h-7" />
        <nav aria-label="Main" className="ml-6 hidden items-center gap-6 text-sm font-medium lg:flex">
          <ShopMenu categories={cats} />
          {LINKS.map((l) => <Link key={l.href} href={l.href} className="hover:text-brand-dark">{l.label}</Link>)}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <SearchBox className="hidden w-52 md:block xl:w-64" />
          <Link href="/account/wishlist" aria-label="Wishlist" className="icon-btn hidden sm:grid">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M12 20s-7-4.4-9.2-9A5 5 0 0 1 12 6a5 5 0 0 1 9.2 5C19 15.6 12 20 12 20Z" /></svg>
          </Link>
          <Link href="/account" aria-label="My account" className="icon-btn">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>
          </Link>
          <CartButton />
        </div>
      </div>
      <div className="container-x pb-3 md:hidden"><SearchBox /></div>
    </header>
  );
}
