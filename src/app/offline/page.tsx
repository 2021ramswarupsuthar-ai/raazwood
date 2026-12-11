import type { Metadata } from 'next';
import { STORE } from '@/config/store';

export const metadata: Metadata = { title: 'You are offline', robots: { index: false, follow: false } };

export default function Offline() {
  return (
    <div className="container-x max-w-xl py-20 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">No internet connection</h1>
      <p className="mt-3 text-ink/70">Please check your connection and try again. Your cart is saved on this phone and will be here when you are back.</p>
      <p className="mt-6 text-sm text-ink/70">Need help right now? Call {STORE.name} on <a className="underline" href={`tel:${STORE.phone.replace(/\s/g, '')}`}>{STORE.phone}</a>.</p>
    </div>
  );
}
