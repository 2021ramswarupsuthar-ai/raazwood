import { prisma } from '@/server/db';

export const dynamic = 'force-dynamic';

/**
 * Public review photo. Served only when the review is approved AND the customer allowed their photos to be
 * shown. Anything else (claims, enquiries, pending reviews) answers "not found".
 */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[a-z0-9]{10,40}$/.test(id)) return new Response('Not found', { status: 404 });
  const a = await prisma.attachment.findFirst({
    where: { id, review: { status: 'APPROVED', photoConsentAt: { not: null }, product: { isActive: true, deletedAt: null } } },
    select: { data: true },
  });
  if (!a) return new Response('Not found', { status: 404 });
  return new Response(Buffer.from(a.data), {
    headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'" },
  });
}
