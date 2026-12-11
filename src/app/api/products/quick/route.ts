import { NextResponse } from 'next/server';
import { getQuickView } from '@/server/catalog';
import { clientIp, jsonError, limiters, tooMany } from '@/server/http';

export const dynamic = 'force-dynamic';

/** Options, prices and stock for the quick-view window on product cards. */
export async function GET(req: Request) {
  const rl = limiters.cards.check(clientIp(req));
  if (!rl.ok) return tooMany(rl.retryAfterMs);
  const slug = (new URL(req.url).searchParams.get('slug') ?? '').trim();
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return jsonError('Product not found.', 404);
  const data = await getQuickView(slug).catch(() => null);
  if (!data) return jsonError('Product not found.', 404);
  return NextResponse.json(data);
}
