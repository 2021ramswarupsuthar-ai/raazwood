import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/server/admin-auth';
import { prisma } from '@/server/db';
import { Flash } from '@/components/AdminUi';
import AttachmentGrid from '@/components/AttachmentGrid';
import { deleteLeadAction, updateLeadAction } from '../../manage-actions';

export default async function LeadDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; saved?: string }> }) {
  await requireAdmin();
  const [{ id }, { error, saved }] = await Promise.all([params, searchParams]);
  const l = await prisma.lead.findUnique({ where: { id }, include: { attachments: { select: { id: true } } } });
  if (!l) notFound();
  const rows = [['Mobile', l.phone], ['Email', l.email ?? ''], ['City', [l.city, l.pincode].filter(Boolean).join(' ')], ['Needs', l.productType], ['Quantity', String(l.quantity)], ['Size', l.dimensions], ['Finish', l.finish], ['Wood', l.wood], ['Budget', l.budget], ['Product page', l.productSlug ?? ''], ['Message', l.message]].filter(([, v]) => v);
  return (
    <div className="max-w-3xl">
      <Link href="/admin/leads" className="text-sm underline">← Enquiries</Link>
      <h1 className="mt-2">{l.name} <span className="text-sm font-normal text-ink/70">{l.type === 'BULK' ? 'Bulk' : 'Custom'} · {l.createdAt.toLocaleString('en-IN')}</span></h1>
      <Flash saved={saved} error={error} />
      <section className="card mt-6 p-5 text-sm">
        <dl className="grid gap-2 sm:grid-cols-[140px_1fr]">{rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-ink/70">{k}</dt><dd className="whitespace-pre-line">{v}</dd></div>)}</dl>
        <p className="mt-3 flex gap-4"><a href={`tel:+91${l.phone}`} className="underline">Call</a><a href={`https://wa.me/91${l.phone}`} target="_blank" rel="noopener noreferrer" className="underline">WhatsApp</a></p>
        <AttachmentGrid ids={l.attachments.map((a) => a.id)} />
        <p className="mt-3 text-xs text-ink/65">Consent given {l.consentAt.toLocaleString('en-IN')}.</p>
      </section>
      <form action={updateLeadAction.bind(null, l.id)} className="card mt-4 space-y-4 p-5">
        <div><label className="label" htmlFor="status">Status</label><select id="status" name="status" defaultValue={l.status} className="field">{['NEW', 'CONTACTED', 'QUOTED', 'WON', 'LOST'].map((s) => <option key={s} value={s}>{s[0] + s.slice(1).toLowerCase()}</option>)}</select></div>
        <div><label className="label" htmlFor="notes">Notes</label><textarea id="notes" name="notes" rows={4} defaultValue={l.notes} className="field" /></div>
        <button className="btn btn-primary">Save</button>
      </form>
      <form action={deleteLeadAction.bind(null, l.id)} className="mt-4"><button className="text-sm text-red-700 underline">Delete this enquiry and its photos</button></form>
    </div>
  );
}
