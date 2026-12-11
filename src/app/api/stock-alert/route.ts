import { NextResponse } from 'next/server';
import { prisma } from '@/server/db';
import { stockAlertSchema } from '@/lib/validators';
import { clientIp, jsonError, limiters, tooMany } from '@/server/http';
import { sameOrigin } from '@/server/guard';

export const dynamic = 'force-dynamic';

/** "Notify me when back in stock". Same answer whether or not the contact was already waiting. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError('Request refused.', 403);
  const rl = limiters.stockAlert.check(clientIp(req));
  if (!rl.ok) return tooMany(rl.retryAfterMs);
  const parsed = stockAlertSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? 'Invalid request');
  const { productId, phone, email, contact } = parsed.data;
  const product = await prisma.product.findFirst({ where: { id: productId, isActive: true, deletedAt: null }, select: { id: true } });
  if (!product) return jsonError('Product not found.', 404);
  await prisma.stockAlert.upsert({
    where: { productId_contact: { productId, contact } },
    update: { notifiedAt: null, consentAt: new Date() }, // asking again re-arms the alert
    create: { productId, phone, email, contact },
  });
  return NextResponse.json({ ok: true });
}
