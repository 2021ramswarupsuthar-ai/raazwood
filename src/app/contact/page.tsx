import type { Metadata } from 'next';
import Link from 'next/link';
import LegalPage from '@/components/LegalPage';
import { getStoreInfo } from '@/server/store-info';
import { STORE } from '@/config/store';

export const metadata: Metadata = { title: 'Contact us', description: 'Contact Raazwood by WhatsApp, phone or email for help with orders, delivery and custom furniture.', alternates: { canonical: '/contact' } };
export const revalidate = 3600;

export default async function Contact() {
  const info = await getStoreInfo();
  return (
    <LegalPage title="Contact us" intro="We are happy to help with product questions, delivery, orders and custom sizes.">
      <ul>
        <li>WhatsApp: <a className="underline" href={`https://wa.me/${STORE.whatsapp}`} target="_blank" rel="noopener noreferrer">Chat with us</a></li>
        <li>Phone: <a className="underline" href={`tel:${STORE.phone.replace(/\s/g, '')}`}>{STORE.phone}</a></li>
        {!STORE.email.endsWith('.example') && <li>Email: <a className="underline" href={`mailto:${STORE.email}`}>{STORE.email}</a></li>}
        <li>Address: {info.registeredAddress || STORE.address}</li>
        {info.supportHours && <li>Hours: {info.supportHours}</li>}
      </ul>
      <p>When writing about an order, include your order reference. For a damaged item or warranty, raise a claim from your <Link href="/account/orders" className="underline">order page</Link>.</p>
    </LegalPage>
  );
}
