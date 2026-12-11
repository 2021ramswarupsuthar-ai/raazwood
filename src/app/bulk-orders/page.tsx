import type { Metadata } from 'next';
import EnquiryForm from '@/components/EnquiryForm';

export const metadata: Metadata = { title: 'Bulk, hotel & restaurant orders', description: 'Solid sheesham furniture in quantity for hotels, restaurants, offices and projects.', alternates: { canonical: '/bulk-orders' } };

export default function BulkOrders() {
  return (
    <div className="container-x max-w-3xl py-12">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Bulk and hospitality orders</h1>
      <p className="mt-3 text-ink/70">Furnishing a hotel, restaurant, office or project? Send us your list and we will reply with a quotation and making time.</p>
      <div className="mt-8"><EnquiryForm type="BULK" /></div>
    </div>
  );
}
