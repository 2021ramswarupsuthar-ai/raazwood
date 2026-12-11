import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { prisma } from '@/server/db';
import { clientIp, limiters } from '@/server/http';
import { normalizeIndianMobile } from '@/lib/phone';

export const metadata: Metadata = { title: 'Track an order', robots: { index: false, follow: true } };
export const dynamic = 'force-dynamic';

/** Needs both the order reference and the mobile number on the order; limited to a few tries. */
async function track(fd: FormData) {
  'use server';
  const h = await headers();
  if (!limiters.track.check(clientIp(new Request('http://x', { headers: h }))).ok) redirect('/track-order?error=slow');
  const ref = String(fd.get('ref') ?? '').trim().slice(0, 40);
  const phone = normalizeIndianMobile(String(fd.get('phone') ?? ''));
  if (!/^[A-Za-z0-9_-]{10,40}$/.test(ref) || !phone) redirect('/track-order?error=missing');
  // compare the reference in code: no database pattern matching on what a visitor typed
  const mine = await prisma.order.findMany({ where: { phone }, select: { publicId: true }, orderBy: { createdAt: 'desc' }, take: 200 });
  const order = mine.find((o) => o.publicId.startsWith(ref));
  redirect(order ? `/order/${order.publicId}` : '/track-order?error=notfound');
}

const ERRORS: Record<string, string> = {
  slow: 'Too many tries. Please wait a few minutes.',
  missing: 'Enter the order reference (at least 10 characters) and your 10-digit mobile number.',
  notfound: 'We could not find an order with that reference and number.',
};

export default async function TrackOrder({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div className="container-x max-w-md py-12">
      <h1 className="text-3xl font-semibold tracking-tight">Track an order</h1>
      <p className="mt-2 text-sm text-ink/70">The reference is in your confirmation message and on your order page. Have an account? <Link href="/account/orders" className="underline">See all your orders</Link>.</p>
      <form action={track} className="card mt-6 space-y-4 p-6">
        <div><label htmlFor="ref" className="label">Order reference</label><input id="ref" name="ref" required minLength={10} maxLength={40} className="field font-mono" autoComplete="off" /></div>
        <div><label htmlFor="phone" className="label">Mobile number on the order</label><input id="phone" name="phone" required inputMode="tel" autoComplete="tel" className="field" /></div>
        {error && ERRORS[error] && <p className="text-sm text-red-700" role="alert">{ERRORS[error]}</p>}
        <button className="btn btn-primary w-full">Show my order</button>
      </form>
    </div>
  );
}
