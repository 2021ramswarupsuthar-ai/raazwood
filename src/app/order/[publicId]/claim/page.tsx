import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import ClaimForm from '@/components/ClaimForm';
import { getCustomer } from '@/server/customer-auth';
import { prisma } from '@/server/db';
import { getStoreInfo } from '@/server/store-info';
import { claimEligibility, type TicketType } from '@/lib/support';

export const metadata: Metadata = { title: 'Report a problem', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function ClaimPage({ params, searchParams }: { params: Promise<{ publicId: string }>; searchParams: Promise<{ type?: string }> }) {
  const { publicId } = await params;
  const { type: wanted } = await searchParams;
  const order = await prisma.order.findUnique({ where: { publicId }, select: { publicId: true, phone: true, customerId: true, status: true, deliveredAt: true } });
  if (!order) notFound();
  const customer = await getCustomer();
  const owns = customer && (order.customerId === customer.id || order.phone === customer.phone);
  const info = await getStoreInfo();
  const all: TicketType[] = ['DAMAGE', 'RETURN', 'WARRANTY', 'CANCELLATION'];
  const types = all.filter((t) => claimEligibility(order, t, info).ok);
  const initial = types.find((t) => t === wanted);
  // the explanation shown when nothing is possible: for the kind the visitor asked for, else the usual one
  const why = claimEligibility(order, wanted === 'CANCELLATION' ? 'CANCELLATION' : 'WARRANTY', info);
  return (
    <div className="container-x max-w-2xl py-12">
      <Link href={`/order/${order.publicId}`} className="link text-sm">← Back to the order</Link>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Report a problem</h1>
      {!owns ? (
        <div className="card mt-6 p-6">
          <p>To protect your order, please log in with the mobile number used to place it. We send a one-time code.</p>
          <Link href={`/account/login?next=${encodeURIComponent(`/order/${order.publicId}/claim`)}`} className="btn btn-primary mt-4">Log in with OTP</Link>
          {customer && <p className="mt-3 text-sm text-red-700">You are logged in as +91 {customer.phone}, which is not the number on this order.</p>}
        </div>
      ) : types.length === 0 ? (
        <p className="card mt-6 p-6">{why.ok ? 'This order is not eligible for a claim now.' : why.reason} Please message us if you need help.</p>
      ) : (
        <div className="mt-6"><ClaimForm publicId={order.publicId} types={types} initialType={initial} cancellationRule={info.cancellationRule} /></div>
      )}
    </div>
  );
}
