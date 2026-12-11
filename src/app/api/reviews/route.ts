import { NextResponse } from 'next/server';
import { prisma } from '@/server/db';
import { getCustomer } from '@/server/customer-auth';
import { reviewSchema } from '@/lib/validators';
import { clientIp, jsonError, limiters, tooMany } from '@/server/http';
import { sameOrigin, tooLarge } from '@/server/guard';
import { ImageError, processAttachments } from '@/server/images';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const MAX_REVIEW_PHOTOS = 3;

/**
 * Logged-in customers can review a product once, with up to 3 photos. Reviews (and their photos) are shown only
 * after an admin approves them, and photos only if the customer ticked the permission box.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError('Request refused.', 403);
  if (tooLarge(req)) return jsonError('The photos are too large. Please attach smaller ones.', 413);
  const rl = limiters.review.check(clientIp(req));
  if (!rl.ok) return tooMany(rl.retryAfterMs);
  const c = await getCustomer();
  if (!c) return jsonError('Please log in to write a review.', 401);

  let form: FormData;
  try { form = await req.formData(); } catch { return jsonError('Could not read the form.'); }
  const str = (k: string) => { const v = form.get(k); return typeof v === 'string' ? v : ''; };
  const parsed = reviewSchema.safeParse({ productId: str('productId'), rating: Number(str('rating')), title: str('title'), body: str('body'), city: str('city') });
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? 'Invalid review');
  const d = parsed.data;
  const files = form.getAll('photos').filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > 0 && str('photoConsent') !== 'on') return jsonError('Please tick the box to allow us to show your photos, or remove them.');

  const product = await prisma.product.findFirst({ where: { id: d.productId, isActive: true, deletedAt: null }, select: { id: true } });
  if (!product) return jsonError('Product not found', 404);
  if (await prisma.review.findUnique({ where: { productId_customerId: { productId: d.productId, customerId: c.id } } })) {
    return jsonError('You have already reviewed this product. Thank you!', 409);
  }
  // "Verified purchase" = this customer (or their phone) has a paid order containing this product.
  const bought = await prisma.orderItem.findFirst({
    where: { variant: { productId: d.productId }, order: { status: { in: ['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED'] }, OR: [{ customerId: c.id }, { phone: c.phone }] } },
    select: { id: true },
  });
  try {
    const photos = await processAttachments(files, MAX_REVIEW_PHOTOS);
    await prisma.review.create({
      data: {
        productId: d.productId,
        customerId: c.id,
        rating: d.rating,
        title: d.title,
        body: d.body,
        city: d.city || null,
        authorName: c.name.trim().split(/\s+/)[0] || 'Customer',
        verified: Boolean(bought),
        photoConsentAt: photos.length > 0 ? new Date() : null,
        photos: { create: photos },
      },
    });
    return NextResponse.json({ ok: true, message: 'Thank you! Your review will appear after a quick check.' });
  } catch (e) {
    if (e instanceof ImageError) return jsonError(e.message);
    console.error('review failed', e);
    return jsonError('Could not send your review. Please try again.', 500);
  }
}
