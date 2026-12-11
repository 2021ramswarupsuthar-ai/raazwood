import { NextResponse } from 'next/server';
import { getTrendingSearches, suggestProducts } from '@/server/catalog';
import { clientIp, limiters, tooMany } from '@/server/http';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const rl = limiters.search.check(clientIp(req));
  if (!rl.ok) return tooMany(rl.retryAfterMs);
  const q = (new URL(req.url).searchParams.get('q') ?? '').trim().slice(0, 60);
  // empty box: offer the owner's trending searches
  if (q.length < 2) return NextResponse.json({ items: [], trending: q.length === 0 ? await getTrendingSearches() : [] }, { headers: { 'Cache-Control': 'public, max-age=60' } });
  const items = await suggestProducts(q).catch(() => []);
  return NextResponse.json({ items }, { headers: { 'Cache-Control': 'public, max-age=60' } });
}
