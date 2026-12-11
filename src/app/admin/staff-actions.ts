'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import bcrypt from 'bcryptjs';
import { prisma } from '@/server/db';
import { requireAdmin } from '@/server/admin-auth';
import { audit } from '@/server/audit';
import { checkStaffPassword, isRole } from '@/lib/roles';

const back = (msg?: { error?: string; saved?: boolean }): never => redirect(`/admin/staff${msg?.error ? `?error=${encodeURIComponent(msg.error)}` : msg?.saved ? '?saved=1' : ''}`);
const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();

/** Only owners manage staff. Every action checks again: a hidden menu item is not security. */
export async function addStaffAction(fd: FormData) {
  const me = await requireAdmin('OWNER');
  const email = str(fd, 'email').toLowerCase();
  const role = str(fd, 'role');
  const password = String(fd.get('password') ?? '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) back({ error: 'Enter a valid email address.' });
  if (!isRole(role)) back({ error: 'Choose a role.' });
  const bad = checkStaffPassword(password);
  if (bad) back({ error: bad });
  if (await prisma.adminUser.findUnique({ where: { email } })) back({ error: 'That email already has an account.' });
  const created = await prisma.adminUser.create({ data: { email, role: role as 'OWNER' | 'MANAGER' | 'SUPPORT', passwordHash: await bcrypt.hash(password, 10) } });
  await audit(me.email, 'staff.add', 'AdminUser', created.id, { email, role });
  revalidatePath('/admin/staff');
  back({ saved: true });
}

/** Keeps at least one owner so the shop can never be locked out. */
async function otherOwners(exceptId: string) {
  return prisma.adminUser.count({ where: { role: 'OWNER', NOT: { id: exceptId } } });
}

export async function setStaffRoleAction(id: string, fd: FormData) {
  const me = await requireAdmin('OWNER');
  const role = str(fd, 'role');
  if (!isRole(role)) back({ error: 'Choose a role.' });
  const target = await prisma.adminUser.findUnique({ where: { id } });
  if (!target) back({ error: 'Account not found.' });
  if (target!.email === me.email) back({ error: 'You cannot change your own role. Ask another owner.' });
  if (target!.role === 'OWNER' && role !== 'OWNER' && (await otherOwners(id)) === 0) back({ error: 'There must be at least one owner.' });
  await prisma.adminUser.update({ where: { id }, data: { role: role as 'OWNER' | 'MANAGER' | 'SUPPORT' } });
  await audit(me.email, 'staff.role', 'AdminUser', id, { email: target!.email, from: target!.role, to: role });
  revalidatePath('/admin/staff');
  back({ saved: true });
}

export async function resetStaffPasswordAction(id: string, fd: FormData) {
  const me = await requireAdmin('OWNER');
  const password = String(fd.get('password') ?? '');
  const bad = checkStaffPassword(password);
  if (bad) back({ error: bad });
  const target = await prisma.adminUser.findUnique({ where: { id }, select: { email: true } });
  if (!target) back({ error: 'Account not found.' });
  await prisma.adminUser.update({ where: { id }, data: { passwordHash: await bcrypt.hash(password, 10) } });
  await audit(me.email, 'staff.password', 'AdminUser', id, { email: target!.email });
  back({ saved: true });
}

export async function removeStaffAction(id: string) {
  const me = await requireAdmin('OWNER');
  const target = await prisma.adminUser.findUnique({ where: { id } });
  if (!target) back({ error: 'Account not found.' });
  if (target!.email === me.email) back({ error: 'You cannot remove your own account.' });
  if (target!.role === 'OWNER' && (await otherOwners(id)) === 0) back({ error: 'There must be at least one owner.' });
  await prisma.adminUser.delete({ where: { id } });
  await audit(me.email, 'staff.remove', 'AdminUser', id, { email: target!.email, role: target!.role });
  revalidatePath('/admin/staff');
  back({ saved: true });
}
