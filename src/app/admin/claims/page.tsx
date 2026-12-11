import Link from 'next/link';
import { requireAdmin } from '@/server/admin-auth';
import { prisma } from '@/server/db';
import { TICKET_STATUS_LABEL, TICKET_TYPE_LABEL, isOpenTicket, type TicketStatus } from '@/lib/support';

export default async function Claims({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  await requireAdmin();
  const { all } = await searchParams;
  const rows = await prisma.supportTicket.findMany({
    where: all ? {} : { status: { in: ['REQUESTED', 'APPROVED', 'PICKUP_SCHEDULED'] } },
    orderBy: { createdAt: 'desc' },
    take: 200,
    include: { order: { select: { publicId: true, customerName: true, phone: true } }, _count: { select: { attachments: true } } },
  });
  return (
    <div>
      <h1>Claims</h1>
      <p className="mt-1 text-sm text-ink/70">Damage, return and warranty requests. Each status change notifies the customer.</p>
      <nav className="mt-4 flex gap-2 text-sm">
        <Link href="/admin/claims" className={`rounded-full border px-3 py-1 ${!all ? 'border-walnut bg-walnut text-white' : 'border-line bg-white'}`}>Open</Link>
        <Link href="/admin/claims?all=1" className={`rounded-full border px-3 py-1 ${all ? 'border-walnut bg-walnut text-white' : 'border-line bg-white'}`}>All</Link>
      </nav>
      <div className="mt-6 overflow-x-auto rounded-2xl bg-white ring-1 ring-line">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="text-xs uppercase text-ink/70"><tr><th className="px-4">Claim</th><th>Customer</th><th>Type</th><th>Status</th><th>Photos</th><th className="px-4" /></tr></thead>
          <tbody className="divide-y divide-line">
            {rows.map((t) => (
              <tr key={t.id}>
                <td className="px-4 py-3"><span className="font-mono">{t.ref}</span><span className="block text-xs text-ink/65">{t.createdAt.toLocaleString('en-IN')}</span></td>
                <td>{t.order.customerName}<span className="block text-xs text-ink/65">{t.order.phone}</span></td>
                <td>{TICKET_TYPE_LABEL[t.type]}</td>
                <td><span className={`chip ${isOpenTicket(t.status as TicketStatus) ? 'bg-amber-50 text-amber-800' : 'bg-sand'}`}>{TICKET_STATUS_LABEL[t.status]}</span></td>
                <td>{t._count.attachments}</td>
                <td className="px-4 text-right"><Link href={`/admin/claims/${t.id}`} className="underline">Open</Link></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-ink/70">No claims.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
