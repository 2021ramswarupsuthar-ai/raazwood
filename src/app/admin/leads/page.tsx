import Link from 'next/link';
import { requireAdmin } from '@/server/admin-auth';
import { prisma } from '@/server/db';
import { DownloadLink } from '@/components/AdminUi';

const STATUSES = ['NEW', 'CONTACTED', 'QUOTED', 'WON', 'LOST'] as const;

export default async function Leads({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const me = await requireAdmin();
  const canExport = me.role !== 'SUPPORT';
  const { status } = await searchParams;
  const f = STATUSES.find((s) => s === status);
  const [rows, subscribers] = await Promise.all([
    prisma.lead.findMany({ where: f ? { status: f } : {}, orderBy: { createdAt: 'desc' }, take: 200, include: { _count: { select: { attachments: true } } } }),
    prisma.subscriber.count({ where: { unsubscribedAt: null } }),
  ]);
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1>Enquiries</h1>
        {canExport && <DownloadLink href="/admin/export/subscribers">Newsletter subscribers ({subscribers}) CSV</DownloadLink>}
      </div>
      <nav className="mt-4 flex flex-wrap gap-2 text-sm">
        <Link href="/admin/leads" className={`rounded-full border px-3 py-1 ${!f ? 'border-walnut bg-walnut text-white' : 'border-line bg-white'}`}>All</Link>
        {STATUSES.map((s) => <Link key={s} href={`/admin/leads?status=${s}`} className={`rounded-full border px-3 py-1 ${f === s ? 'border-walnut bg-walnut text-white' : 'border-line bg-white'}`}>{s[0] + s.slice(1).toLowerCase()}</Link>)}
      </nav>
      <div className="mt-6 overflow-x-auto rounded-2xl bg-white ring-1 ring-line">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="text-xs uppercase text-ink/70"><tr><th className="px-4">Date</th><th>Name</th><th>Type</th><th>Wants</th><th>Status</th><th className="px-4" /></tr></thead>
          <tbody className="divide-y divide-line">
            {rows.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-3 text-xs">{l.createdAt.toLocaleString('en-IN')}</td>
                <td>{l.name}<span className="block text-xs text-ink/65">{l.phone}{l.city ? ` · ${l.city}` : ''}</span></td>
                <td>{l.type === 'BULK' ? 'Bulk' : 'Custom'}</td>
                <td>{l.productType} × {l.quantity}{l._count.attachments ? <span className="text-ink/65"> · {l._count.attachments} photo(s)</span> : null}</td>
                <td><span className={`chip ${l.status === 'NEW' ? 'bg-amber-50 text-amber-800' : 'bg-sand'}`}>{l.status[0] + l.status.slice(1).toLowerCase()}</span></td>
                <td className="px-4 text-right"><Link href={`/admin/leads/${l.id}`} className="underline">Open</Link></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-ink/70">No enquiries.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
