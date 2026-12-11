import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/server/admin-auth';
import { prisma } from '@/server/db';
import { Flash } from '@/components/AdminUi';
import AttachmentGrid from '@/components/AttachmentGrid';
import { TICKET_STATUS_LABEL, TICKET_TYPE_LABEL, nextTicketStatuses } from '@/lib/support';
import { updateClaimAction } from '../../manage-actions';

export default async function ClaimDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; saved?: string }> }) {
  await requireAdmin();
  const [{ id }, { error, saved }] = await Promise.all([params, searchParams]);
  const t = await prisma.supportTicket.findUnique({ where: { id }, include: { order: { include: { items: true } }, events: { orderBy: { createdAt: 'asc' } }, attachments: { select: { id: true } } } });
  if (!t) notFound();
  const next = nextTicketStatuses(t.status);
  return (
    <div className="max-w-4xl">
      <Link href="/admin/claims" className="text-sm underline">← Claims</Link>
      <h1 className="mt-2">{t.ref} · {TICKET_TYPE_LABEL[t.type]}</h1>
      <p className="mt-1 text-sm text-ink/70">Status: <strong>{TICKET_STATUS_LABEL[t.status]}</strong> · Order <Link href={`/admin/orders/${t.orderId}`} className="underline">{t.order.publicId.slice(0, 10)}</Link> · {t.order.customerName} ({t.order.phone}){t.order.deliveredAt ? ` · delivered ${t.order.deliveredAt.toLocaleDateString('en-IN')}` : ''}</p>
      <Flash saved={saved} error={error} />
      <section className="card mt-6 p-5 text-sm">
        <h2>Customer&apos;s description</h2>
        <p className="mt-2 whitespace-pre-line">{t.description}</p>
        {t.videoUrl && <p className="mt-3"><a href={t.videoUrl} target="_blank" rel="noopener noreferrer nofollow" className="underline">Unboxing video ↗</a> <span className="text-ink/65">(external link from the customer)</span></p>}
        <p className="mt-3 text-ink/70">Items: {t.order.items.map((i) => `${i.productName} (${i.variantLabel}) × ${i.qty}`).join(', ')}</p>
        <AttachmentGrid ids={t.attachments.map((a) => a.id)} />
      </section>
      <section className="card mt-4 p-5 text-sm">
        <h2>History</h2>
        <ol className="mt-2 space-y-1">{t.events.map((e) => <li key={e.id}>{e.createdAt.toLocaleString('en-IN')} · <strong>{TICKET_STATUS_LABEL[e.status]}</strong> by {e.actor}{e.note ? `: ${e.note}` : ''}</li>)}</ol>
      </section>
      <form action={updateClaimAction.bind(null, t.id)} className="card mt-4 space-y-4 p-5">
        <h2>Update</h2>
        {next.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="status">Move to</label><select id="status" name="status" className="field" defaultValue=""><option value="">Keep “{TICKET_STATUS_LABEL[t.status]}”</option>{next.map((s) => <option key={s} value={s}>{TICKET_STATUS_LABEL[s]}</option>)}</select></div>
            <div><label className="label" htmlFor="note">Note for the history</label><input id="note" name="note" className="field" maxLength={1000} /></div>
          </div>
        ) : <p className="text-sm text-ink/70">This claim is closed.</p>}
        <div><label className="label" htmlFor="adminNotes">Private notes (never shown to the customer)</label><textarea id="adminNotes" name="adminNotes" rows={3} defaultValue={t.adminNotes} className="field" /></div>
        <p className="text-xs text-ink/70">Money is refunded outside this site (Razorpay dashboard or bank). Choose “Refunded” after you have sent it.</p>
        <button className="btn btn-primary">Save</button>
      </form>
    </div>
  );
}
