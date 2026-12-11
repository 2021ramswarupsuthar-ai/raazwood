import type { Metadata } from 'next';
import Link from 'next/link';
import LegalPage, { Paragraphs } from '@/components/LegalPage';
import { getStoreInfo } from '@/server/store-info';
import { warrantyDuration } from '@/lib/support';
import { STORE } from '@/config/store';

export const metadata: Metadata = { title: 'Warranty', description: 'Raazwood furniture warranty: what is covered and how to raise a claim.', alternates: { canonical: '/warranty' } };
export const revalidate = 3600;

export default async function Warranty() {
  const info = await getStoreInfo();
  const decided = info.warrantyMonths > 0 && Boolean(info.warrantyCovers);
  return (
    <LegalPage title="Warranty" intro={decided ? `Our furniture carries a ${warrantyDuration(info.warrantyMonths)} warranty from delivery.` : 'Warranty terms for each piece are confirmed by our team before you order.'}>
      {decided ? (
        <>
          <h2>What is covered</h2>
          <Paragraphs text={info.warrantyCovers} />
          {info.warrantyExcludes && (<><h2>What is not covered</h2><Paragraphs text={info.warrantyExcludes} /></>)}
        </>
      ) : (
        <p><a className="underline" href={`https://wa.me/${STORE.whatsapp}`} target="_blank" rel="noopener noreferrer">Ask us on WhatsApp</a> about cover for the piece you are interested in.</p>
      )}
      <h2>How to claim</h2>
      <p>Log in with the mobile number used on the order, open <Link href="/account/orders" className="underline">My orders</Link>, choose the order, then “Report a problem” and pick “Warranty claim”. Add a description and photos.{info.warrantyResponse ? ` ${info.warrantyResponse}` : ''}</p>
    </LegalPage>
  );
}
