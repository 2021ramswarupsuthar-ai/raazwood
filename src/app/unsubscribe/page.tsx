import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { prisma } from '@/server/db';

export const metadata: Metadata = { title: 'Unsubscribe', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

// A button (POST) does the change, so a mail scanner that merely opens the link cannot unsubscribe anyone.
async function unsubscribe(fd: FormData) {
  'use server';
  const token = String(fd.get('token') ?? '').slice(0, 64);
  if (token) await prisma.subscriber.updateMany({ where: { token }, data: { unsubscribedAt: new Date() } });
  redirect('/unsubscribe?done=1');
}

export default async function Unsubscribe({ searchParams }: { searchParams: Promise<{ token?: string; done?: string }> }) {
  const { token, done } = await searchParams;
  return (
    <div className="container-x max-w-md py-16 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">Unsubscribe</h1>
      {done ? (
        <p className="mt-4" role="status">You will not receive our emails any more.</p>
      ) : token ? (
        <form action={unsubscribe} className="mt-6">
          <input type="hidden" name="token" value={token} />
          <button className="btn btn-primary">Stop sending me emails</button>
        </form>
      ) : (
        <p className="mt-4">Use the unsubscribe link in one of our emails.</p>
      )}
      <Link href="/" className="link mt-8 inline-block text-sm">Back to the home page</Link>
    </div>
  );
}
