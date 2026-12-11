import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/server/db';
import { claimSchema } from '@/lib/validators';
import { claimEligibility, cleanVideoUrl, TICKET_TYPE_LABEL } from '@/lib/support';
import { clientIp, jsonError, limiters, tooMany } from '@/server/http';
import { sameOrigin, tooLarge } from '@/server/guard';
import { getCustomer } from '@/server/customer-auth';
import { getStoreInfo } from '@/server/store-info';
import { ImageError, processAttachments } from '@/server/images';
import { notifyOwner } from '@/server/notify';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Damage / return / warranty claim. Needs a customer session (phone proven by OTP) AND that phone (or account)
 * must be the one on the order, so knowing an order link alone is not enough.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError('Request refused.', 403);
  if (tooLarge(req)) return jsonError('The photos are too large. Please attach smaller ones.', 413);
  const rl = limiters.claim.check(clientIp(req));
  if (!rl.ok) return tooMany(rl.retryAfterMs);
  const customer = await getCustomer();
  if (!customer) return jsonError('Please log in with the mobile number used on this order.', 401);

  let form: FormData;
  try { form = await req.formData(); } catch { return jsonError('Could not read the form.'); }
  const parsed = claimSchema.safeParse(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === 'string')));
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? 'Please check the form.');
  const d = parsed.data;
  const videoUrl = cleanVideoUrl(d.videoUrl);
  if (videoUrl === null) return jsonError('The video link must start with https://');

  const order = await prisma.order.findUnique({ where: { publicId: d.publicId }, include: { tickets: { select: { type: true, status: true } } } });
  // same answer for "no such order" and "not your order": nothing is revealed
  if (!order || (order.customerId !== customer.id && order.phone !== customer.phone)) return jsonError('Order not found.', 404);
  const eligible = claimEligibility(order, d.type, await getStoreInfo());
  if (!eligible.ok) return jsonError(eligible.reason, 409);
  if (order.tickets.some((t) => t.type === d.type && ['REQUESTED', 'APPROVED', 'PICKUP_SCHEDULED'].includes(t.status))) {
    return jsonError('You already have an open claim of this kind for this order.', 409);
  }

  try {
    const files = form.getAll('photos').filter((f): f is File => f instanceof File && f.size > 0);
    if (files.length === 0 && d.type !== 'RETURN' && d.type !== 'CANCELLATION') return jsonError('Please add at least one photo of the problem.');
    const photos = await processAttachments(files);
    const ref = `CL-${randomBytes(4).toString('hex').toUpperCase()}`;
    await prisma.supportTicket.create({
      data: {
        ref, type: d.type, orderId: order.id, customerId: customer.id, description: d.description, videoUrl: videoUrl || null,
        attachments: { create: photos },
        events: { create: { status: 'REQUESTED', actor: 'customer' } },
      },
    });
    await notifyOwner(`New claim ${ref}`, `${TICKET_TYPE_LABEL[d.type]} on order ${order.publicId.slice(0, 10)}. Open Admin > Claims.${d.type === 'CANCELLATION' ? ' Stop dispatch for this order before replying.' : ''}`);
    return NextResponse.json({ ok: true, ref });
  } catch (e) {
    if (e instanceof ImageError) return jsonError(e.message);
    console.error('claim failed', e);
    return jsonError('Could not send your claim. Please try again.', 500);
  }
}
