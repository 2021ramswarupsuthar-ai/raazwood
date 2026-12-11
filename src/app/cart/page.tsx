import type { Metadata } from 'next';
import CartView from '@/components/CartView';

export const metadata: Metadata = { title: 'Your cart', robots: { index: false, follow: false } };

export default function CartPage() {
  return (
    <div className="container-x py-10">
      <h1 className="h-section">Your cart</h1>
      <CartView />
    </div>
  );
}
