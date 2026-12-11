import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/server/db';
import { newsletterSchema } from '@/lib/validators';
import { clientIp, jsonError, limiters, tooMany } from '@/server/http';
import { sameOrigin } from '@/server/guard';

export const dynamic = 'force-dynamic';

/** Consent-based signup (DPDP). The answer is the same whether or not the address was already on the list. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError('Request refused.', 403);
  const rl = limiters.newsletter.check(clientIp(req));
  if (!rl.ok) return tooMany(rl.retryAfterMs);
  const parsed = newsletterSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? 'Invalid request');
  const { email } = parsed.data;
  await prisma.subscriber.upsert({
    where: { email },
    update: { unsubscribedAt: null, consentAt: new Date() },
    create: { email, token: randomBytes(24).toString('base64url') },
  });
  return NextResponse.json({ ok: true });
}
