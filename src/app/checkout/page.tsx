import type { Metadata } from 'next';
import CheckoutForm from '@/components/CheckoutForm';

export const metadata: Metadata = { title: 'Checkout', robots: { index: false, follow: false } };

export default function CheckoutPage() {
  return (
    <div className="container-x py-10">
      <h1 className="h-section">Checkout</h1>
      <CheckoutForm />
    </div>
  );
}
