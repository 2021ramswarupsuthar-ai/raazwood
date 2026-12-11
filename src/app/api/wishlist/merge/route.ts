import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/server/db';
import { getCustomer } from '@/server/customer-auth';
import { clientIp, jsonError, limiters, tooMany } from '@/server/http';
import { sameOrigin } from '@/server/guard';

export const dynamic = 'force-dynamic';

/** After login: add the products a guest hearted in this browser to their account. Never removes anything. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError('Request refused.', 403);
  const rl = limiters.wishlist.check(clientIp(req));
  if (!rl.ok) return tooMany(rl.retryAfterMs);
  const c = await getCustomer();
  if (!c) return jsonError('Please log in.', 401);
  const body = (await req.json().catch(() => null)) as { productIds?: unknown } | null;
  const ids = Array.isArray(body?.productIds) ? [...new Set(body!.productIds.filter((x): x is string => typeof x === 'string' && /^[a-z0-9]{8,40}$/.test(x)))].slice(0, 50) : [];
  if (ids.length > 0) {
    const valid = await prisma.product.findMany({ where: { id: { in: ids }, isActive: true, deletedAt: null }, select: { id: true } });
    await prisma.wishlistItem.createMany({ data: valid.map((p) => ({ customerId: c.id, productId: p.id })), skipDuplicates: true });
    revalidatePath('/account/wishlist');
  }
  const rows = await prisma.wishlistItem.findMany({ where: { customerId: c.id }, select: { productId: true } });
  return NextResponse.json({ productIds: rows.map((r) => r.productId) }, { headers: { 'Cache-Control': 'private, no-store' } });
}
