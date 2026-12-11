import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import LegalPage, { Paragraphs } from '@/components/LegalPage';
import { getStoreInfo } from '@/server/store-info';
import { STORE } from '@/config/store';

export const metadata: Metadata = { title: 'About Raazwood', description: 'Raazwood is the online furniture brand of Krishana Art Palace, offering solid sheesham wood furniture delivered across India.', alternates: { canonical: '/about' } };
export const revalidate = 3600;

export default async function About() {
  const info = await getStoreInfo();
  return (
    <LegalPage title="About Raazwood" intro={`Raazwood is a brand of ${STORE.legalName}, bringing solid sheesham wood furniture to homes across India.`}>
      {info.aboutStory ? <Paragraphs text={info.aboutStory} /> : <p>We sell furniture in solid sheesham (Indian rosewood): beds, sofas, dining sets, wardrobes and more. Every product page lists the material, finish and dimensions so you know exactly what you are buying.</p>}
      <div className="relative aspect-[4/3] rounded-3xl bg-sand"><Image src="/renders/dining.webp" alt="Sheesham dining set (illustrative 3D render)" fill sizes="768px" className="object-contain p-6" /></div>
      <h2>How we work</h2>
      <ul><li>Clear prices, inclusive of GST</li><li>Delivery charge and estimated time shown for your pincode before you pay</li><li>Secure UPI payment</li><li>Our team answers questions and custom requests on WhatsApp</li></ul>
      <p><Link href="/shop" className="underline">Browse the furniture</Link> or <Link href="/custom-furniture" className="underline">ask for a custom piece</Link>.</p>
    </LegalPage>
  );
}
