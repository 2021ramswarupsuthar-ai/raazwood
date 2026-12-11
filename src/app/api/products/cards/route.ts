import { NextResponse } from 'next/server';
import { getCardsBySlugs } from '@/server/catalog';
import { clientIp, limiters, tooMany } from '@/server/http';

export const dynamic = 'force-dynamic';

/** Product cards for a short list of slugs: used by "Recently viewed". Only public, visible products. */
export async function GET(req: Request) {
  const rl = limiters.cards.check(clientIp(req));
  if (!rl.ok) return tooMany(rl.retryAfterMs);
  const slugs = (new URL(req.url).searchParams.get('slugs') ?? '').split(',').map((s) => s.trim()).filter((s) => /^[a-z0-9-]{1,120}$/.test(s)).slice(0, 8);
  const items = await getCardsBySlugs(slugs).catch(() => []);
  return NextResponse.json({ items }, { headers: { 'Cache-Control': 'private, max-age=60' } });
}
