import { cookies } from 'next/headers';
import { prisma } from '@/server/db';
import { ADMIN_COOKIE, verifyAdminToken } from '@/lib/auth-token';

export const dynamic = 'force-dynamic';

/** Customer photos are personal data: admin session required, never cached by shared caches. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await verifyAdminToken((await cookies()).get(ADMIN_COOKIE)?.value))) return new Response('Unauthorized', { status: 401 });
  const { id } = await ctx.params;
  const a = await prisma.attachment.findUnique({ where: { id }, select: { data: true } });
  if (!a) return new Response('Not found', { status: 404 });
  return new Response(Buffer.from(a.data), {
    headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'" },
  });
}
