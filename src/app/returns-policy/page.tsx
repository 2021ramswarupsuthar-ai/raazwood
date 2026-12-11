import type { Metadata } from 'next';
import Link from 'next/link';
import LegalPage, { Paragraphs } from '@/components/LegalPage';
import { getStoreInfo } from '@/server/store-info';

export const metadata: Metadata = { title: 'Returns, cancellation & refunds', description: 'Raazwood returns, cancellation and refund policy for solid sheesham furniture orders.', alternates: { canonical: '/returns-policy' } };
export const revalidate = 3600;

export default async function Returns() {
  const info = await getStoreInfo();
  return (
    <LegalPage title="Returns, cancellation & refunds" intro="How to report a problem with an order, and what happens next.">
      <h2>Damaged, defective or wrong item</h2>
      <p>{info.returnWindowDays ? `Raise a claim within ${info.returnWindowDays} days of delivery.` : 'Raise a claim as soon as you notice the problem.'} Open your <Link href="/account/orders" className="underline">order</Link>, choose “Report a problem”, add photos and, if you have one, an unboxing video link. You can follow the status there.</p>
      <h2>Returns</h2>
      {info.returnRules ? <Paragraphs text={info.returnRules} /> : <p>Whether an item can be returned for other reasons depends on the product. Please confirm with us on WhatsApp before ordering. Made-to-order and custom pieces are normally not returnable.</p>}
      <h2>Cancellation</h2>
      {info.cancellationRule ? <Paragraphs text={info.cancellationRule} /> : <p>To cancel, contact us on WhatsApp with your order reference as early as possible, before the piece is dispatched.</p>}
      <h2>Refunds</h2>
      {info.refundNotes ? <Paragraphs text={info.refundNotes} /> : <p>Approved refunds go back to the original payment method. We tell you the amount and any deduction before it is processed.</p>}
    </LegalPage>
  );
}
