import { requireAdmin } from '@/server/admin-auth';
import { prisma } from '@/server/db';
import { Flash } from '@/components/AdminUi';
import { ROLE_HELP, ROLE_LABEL, type AdminRole } from '@/lib/roles';
import { addStaffAction, removeStaffAction, resetStaffPasswordAction, setStaffRoleAction } from '../staff-actions';

const ROLES: AdminRole[] = ['OWNER', 'MANAGER', 'SUPPORT'];

export default async function Staff({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const me = await requireAdmin('OWNER');
  const { error, saved } = await searchParams;
  const people = await prisma.adminUser.findMany({ orderBy: [{ role: 'asc' }, { createdAt: 'asc' }], select: { id: true, email: true, role: true, createdAt: true } });
  return (
    <div className="max-w-4xl">
      <h1 className="font-display text-4xl font-semibold">Staff</h1>
      <p className="mt-1 text-sm text-ink/70">Give each person their own login and only the access they need. Every change is recorded in the audit log.</p>
      <Flash saved={saved} error={error} />

      <ul className="mt-5 grid gap-3 text-sm sm:grid-cols-3">
        {ROLES.map((r) => <li key={r} className="rounded-xl bg-white p-4 ring-1 ring-line/70"><p className="font-semibold">{ROLE_LABEL[r]}</p><p className="mt-1 text-ink/70">{ROLE_HELP[r]}</p></li>)}
      </ul>

      <section className="mt-8 rounded-2xl bg-white ring-1 ring-line/70" aria-labelledby="ppl">
        <h2 id="ppl" className="px-5 pt-5 font-display text-2xl font-semibold">People with a login</h2>
        <ul className="divide-y divide-line">
          {people.map((p) => {
            const mine = p.email === me.email;
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-3 px-5 py-4 text-sm">
                <div className="min-w-0 flex-1"><p className="truncate font-medium">{p.email}{mine && <span className="ml-2 text-xs text-ink/65">(you)</span>}</p><p className="text-xs text-ink/65">Added {p.createdAt.toLocaleDateString('en-IN')}</p></div>
                {mine ? <span className="chip bg-sand">{ROLE_LABEL[p.role]}</span> : (
                  <>
                    <form action={setStaffRoleAction.bind(null, p.id)} className="flex items-center gap-2">
                      <label className="sr-only" htmlFor={`role-${p.id}`}>Role for {p.email}</label>
                      <select id={`role-${p.id}`} name="role" defaultValue={p.role} className="field !w-auto !py-1.5">{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>
                      <button className="btn btn-ghost !px-3 !py-1.5">Change</button>
                    </form>
                    <details className="relative">
                      <summary className="cursor-pointer list-none text-brand-dark underline">New password</summary>
                      <form action={resetStaffPasswordAction.bind(null, p.id)} className="absolute right-0 z-10 mt-2 flex w-72 gap-2 rounded-xl bg-white p-3 shadow-card ring-1 ring-line">
                        <label className="sr-only" htmlFor={`pw-${p.id}`}>New password for {p.email}</label>
                        <input id={`pw-${p.id}`} name="password" type="password" minLength={10} maxLength={100} required autoComplete="new-password" placeholder="10+ characters" className="field !py-1.5" />
                        <button className="btn btn-primary !px-3 !py-1.5">Set</button>
                      </form>
                    </details>
                    <form action={removeStaffAction.bind(null, p.id)}><button className="text-red-700 underline">Remove</button></form>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-8 rounded-2xl bg-white p-5 ring-1 ring-line/70" aria-labelledby="add">
        <h2 id="add" className="font-display text-2xl font-semibold">Add a person</h2>
        <form action={addStaffAction} className="mt-3 grid gap-4 sm:grid-cols-3">
          <div><label className="label" htmlFor="st-email">Email</label><input id="st-email" name="email" type="email" required maxLength={120} autoComplete="off" className="field" /></div>
          <div><label className="label" htmlFor="st-role">Role</label><select id="st-role" name="role" defaultValue="SUPPORT" className="field">{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></div>
          <div><label className="label" htmlFor="st-pw">First password</label><input id="st-pw" name="password" type="password" required minLength={10} maxLength={100} autoComplete="new-password" className="field" /></div>
          <div className="sm:col-span-3"><button className="btn btn-primary">Create login</button><p className="mt-2 text-xs text-ink/65">Share the password in person or on a call, never in a chat group. They can be given a new one here at any time.</p></div>
        </form>
      </section>
    </div>
  );
}
