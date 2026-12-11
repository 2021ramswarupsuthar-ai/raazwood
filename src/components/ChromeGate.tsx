'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Logo from './Logo';

/**
 * Chooses the page chrome: admin has its own layout; checkout is distraction-free (logo and a way back only);
 * everything else gets the full header, footer and floating helpers.
 */
export default function ChromeGate({ top, bottom, floating, children }: { top: React.ReactNode; bottom: React.ReactNode; floating: React.ReactNode; children: React.ReactNode }) {
  const path = usePathname() ?? '';
  if (path.startsWith('/admin')) return <main id="main">{children}</main>;
  if (path === '/checkout') {
    return (
      <>
        <header className="border-b border-line bg-white">
          <div className="container-x flex h-16 items-center justify-between gap-4">
            <Logo className="h-6 w-auto" />
            <p className="hidden text-sm font-medium text-ink/70 sm:block">Secure checkout · UPI</p>
            <Link href="/cart" className="link text-sm">← Back to cart</Link>
          </div>
        </header>
        <main id="main">{children}</main>
        <footer className="mt-16 border-t border-line py-6 text-center text-xs text-ink/70">
          <Link href="/shipping-policy" className="mx-2 underline">Shipping</Link>
          <Link href="/returns-policy" className="mx-2 underline">Returns</Link>
          <Link href="/privacy-policy" className="mx-2 underline">Privacy</Link>
          <Link href="/terms" className="mx-2 underline">Terms</Link>
        </footer>
      </>
    );
  }
  return (
    <>
      {top}
      <main id="main">{children}</main>
      {bottom}
      {floating}
    </>
  );
}
