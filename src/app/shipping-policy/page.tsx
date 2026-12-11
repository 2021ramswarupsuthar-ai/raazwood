import type { Metadata } from 'next';
import Link from 'next/link';
import LegalPage from '@/components/LegalPage';
import { getStoreInfo } from '@/server/store-info';
import { SERVICEABLE_STATES } from '@/config/store';
import { stateByCode } from '@/config/states';

export const metadata: Metadata = { title: 'Shipping & delivery policy', description: 'How Raazwood delivers solid sheesham furniture across India: charges, timelines and what to check on delivery.', alternates: { canonical: '/shipping-policy' } };
export const revalidate = 3600;

export default async function Shipping() {
  const info = await getStoreInfo();
  const areas = SERVICEABLE_STATES === 'ALL' ? 'across India' : `in ${SERVICEABLE_STATES.map((c) => stateByCode(c)?.name ?? c).join(', ')}`;
  return (
    <LegalPage title="Shipping & delivery" intro={`We deliver ${areas}.`}>
      <h2>Charges and time</h2>
      <p>The delivery charge and estimated delivery time are shown on the product page and at checkout once you enter your pincode and state. Made-to-order pieces add their making time to that estimate. Estimates are indicative and can vary with the freight partner, weather and local conditions.</p>
      <h2>When your furniture arrives</h2>
      <ul>
        <li>Check the packaging before accepting delivery and note visible damage with the delivery person.</li>
        <li>Record a short unboxing video: it makes a claim quick to check.</li>
        <li>Report damage or missing parts {info.returnWindowDays ? `within ${info.returnWindowDays} days of delivery` : 'as soon as you notice it'}, from your <Link href="/account/orders" className="underline">order page</Link> or on WhatsApp.</li>
      </ul>
      <h2>Assembly</h2>
      <p>Furniture is delivered pre-assembled or for simple self-assembly, as described on the product page. We do not offer an installation service.</p>
      <h2>Areas we deliver to</h2>
      <p>We currently deliver {areas}. If we cannot deliver to your pincode you will see this before you pay.</p>
    </LegalPage>
  );
}
