import type { Metadata } from 'next';
import LegalPage from '@/components/LegalPage';
import { getStoreInfo } from '@/server/store-info';
import { STORE } from '@/config/store';

export const metadata: Metadata = { title: 'Grievance redressal', description: 'How to raise a complaint with Raazwood, a brand of Krishana Art Palace.', alternates: { canonical: '/grievance' } };
export const revalidate = 3600;

export default async function Grievance() {
  const info = await getStoreInfo();
  const named = Boolean(info.grievanceName && info.grievanceEmail);
  return (
    <LegalPage title="Grievance redressal" intro="If our team has not solved your problem, write to the grievance officer.">
      {named ? (
        <>
          <h2>Grievance officer</h2>
          <p>{info.grievanceName}<br />Email: <a className="underline" href={`mailto:${info.grievanceEmail}`}>{info.grievanceEmail}</a>{info.grievancePhone && <><br />Phone: {info.grievancePhone}</>}</p>
        </>
      ) : (
        <p>Send your complaint to us at {STORE.phone} (call or WhatsApp) and it will be passed to the person responsible for grievances.</p>
      )}
      <h2>What to include</h2>
      <ul><li>Your order reference</li><li>Your name and the mobile number used on the order</li><li>What happened, with photos if useful</li></ul>
      <h2>Seller</h2>
      <p>{STORE.legalName}<br />{info.registeredAddress || STORE.address}{info.gstin && <><br />GSTIN: {info.gstin}</>}</p>
    </LegalPage>
  );
}
