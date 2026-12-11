import { NextResponse } from 'next/server';
import { sendLowStockDigest, sendPaymentReminders } from '@/server/notify';

export const dynamic = 'force-dynamic';

/** Run every few minutes (or hourly): one reminder for each order that was started but not paid and is still held. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const sent = await sendPaymentReminders();
  // the daily low-stock message rides on the same call (the free Vercel plan allows only two scheduled jobs)
  const lowStock = await sendLowStockDigest();
  return NextResponse.json({ ok: true, sent, lowStock });
}
