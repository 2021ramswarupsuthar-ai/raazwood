import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import bcrypt from 'bcryptjs';
import { prisma } from './db';
import { ADMIN_COOKIE, signAdminToken, verifyAdminToken } from '@/lib/auth-token';
import { roleAtLeast, type AdminRole } from '@/lib/roles';

export async function loginAdmin(email: string, password: string): Promise<boolean> {
  const user = await prisma.adminUser.findUnique({ where: { email: email.trim().toLowerCase() } });
  // Always run a hash comparison to keep timing similar whether or not the user exists.
  const hash = user?.passwordHash ?? '$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidinv';
  const ok = await bcrypt.compare(password, hash);
  if (!user || !ok) return false;
  const token = await signAdminToken(user.email);
  (await cookies()).set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 12,
  });
  return true;
}

export async function logoutAdmin(): Promise<void> {
  (await cookies()).delete(ADMIN_COOKIE);
}

/**
 * Call at the top of every admin page and server action (defence in depth on top of middleware).
 * The role is read from the database on every call, so removing or demoting a person works at once, even while
 * their 12-hour login is still valid. `min` is the lowest role allowed to do this.
 */
export async function requireAdmin(min: AdminRole = 'SUPPORT'): Promise<{ email: string; role: AdminRole }> {
  const session = await verifyAdminToken((await cookies()).get(ADMIN_COOKIE)?.value);
  if (!session) redirect('/admin/login');
  const user = await prisma.adminUser.findUnique({ where: { email: session.email }, select: { role: true } });
  if (!user) { (await cookies()).delete(ADMIN_COOKIE); redirect('/admin/login'); }
  if (!roleAtLeast(user.role, min)) redirect(`/admin?denied=${min}`);
  return { email: session.email, role: user.role };
}

/** Same check for route handlers: returns null instead of redirecting. */
export async function adminFromRequest(min: AdminRole = 'SUPPORT'): Promise<{ email: string; role: AdminRole } | null> {
  const session = await verifyAdminToken((await cookies()).get(ADMIN_COOKIE)?.value);
  if (!session) return null;
  const user = await prisma.adminUser.findUnique({ where: { email: session.email }, select: { role: true } });
  return user && roleAtLeast(user.role, min) ? { email: session.email, role: user.role } : null;
}
