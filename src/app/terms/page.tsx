import type { Metadata } from 'next';
import Link from 'next/link';
import LegalPage from '@/components/LegalPage';
import { getStoreInfo } from '@/server/store-info';
import { STORE, NATURAL_WOOD_NOTE } from '@/config/store';

export const metadata: Metadata = { title: 'Terms of sale', description: 'Terms and conditions for buying from Raazwood.', alternates: { canonical: '/terms' } };
export const revalidate = 3600;

export default async function Terms() {
  const info = await getStoreInfo();
  return (
    <LegalPage title="Terms of sale" intro={`These terms apply to purchases from ${STORE.name}, a brand of ${STORE.legalName}.`}>
      <h2>Prices and payment</h2>
      <p>All prices are in Indian Rupees and include GST. Payment is by UPI. An order is confirmed only after payment is received. See the <Link href="/payment-policy" className="underline">payment policy</Link>.</p>
      <h2>Product information</h2>
      <p>{NATURAL_WOOD_NOTE}</p>
      <h2>Delivery, returns and warranty</h2>
      <p>See <Link href="/shipping-policy" className="underline">shipping</Link>, <Link href="/returns-policy" className="underline">returns and refunds</Link> and <Link href="/warranty" className="underline">warranty</Link>.</p>
      <h2>Complaints</h2>
      <p>See <Link href="/grievance" className="underline">grievance redressal</Link>.</p>
      <h2>Governing law</h2>
      <p>These terms are governed by the laws of India{info.jurisdiction ? `, and disputes are subject to the courts of ${info.jurisdiction}` : ''}.</p>
    </LegalPage>
  );
}
