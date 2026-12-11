import { NextResponse } from 'next/server';
import { getCardsByIds, getCardsBySlugs } from '@/server/catalog';
import { clientIp, limiters, tooMany } from '@/server/http';

export const dynamic = 'force-dynamic';

const list = (raw: string | null, re: RegExp, max: number) => (raw ?? '').split(',').map((s) => s.trim()).filter((s) => re.test(s)).slice(0, max);

/** Product cards for a short list of slugs (recently viewed) or ids (a guest's wishlist). Only public, visible products. */
export async function GET(req: Request) {
  const rl = limiters.cards.check(clientIp(req));
  if (!rl.ok) return tooMany(rl.retryAfterMs);
  const sp = new URL(req.url).searchParams;
  const ids = list(sp.get('ids'), /^[a-z0-9]{8,40}$/, 50);
  const items = ids.length > 0
    ? await getCardsByIds(ids).catch(() => [])
    : await getCardsBySlugs(list(sp.get('slugs'), /^[a-z0-9-]{1,120}$/, 8)).catch(() => []);
  return NextResponse.json({ items }, { headers: { 'Cache-Control': 'private, max-age=60' } });
}
