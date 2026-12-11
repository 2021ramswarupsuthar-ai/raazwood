import { NextResponse } from 'next/server';
import { sendPaymentReminders } from '@/server/notify';

export const dynamic = 'force-dynamic';

/** Run every few minutes (or hourly): one reminder for each order that was started but not paid and is still held. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const sent = await sendPaymentReminders();
  return NextResponse.json({ ok: true, sent });
}
