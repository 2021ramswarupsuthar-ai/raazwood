import Link from 'next/link';
import { requireAdmin } from '@/server/admin-auth';
import { prisma } from '@/server/db';
import { Flash } from '@/components/AdminUi';
import { LOW_STOCK, daysOfCover, stockLevel } from '@/lib/stock';
import { setStockAction } from '../manage-actions';

export const dynamic = 'force-dynamic';

const FILTERS = [['', 'All'], ['attention', 'Out or low'], ['out', 'Out of stock']] as const;

export default async function Inventory({ searchParams }: { searchParams: Promise<{ show?: string; q?: string; saved?: string; error?: string }> }) {
  await requireAdmin('MANAGER');
  const { show = '', q = '', saved, error } = await searchParams;
  const since = new Date(Date.now() - 30 * 86_400_000);
  const [variants, sold] = await Promise.all([
    prisma.variant.findMany({
      where: {
        product: { deletedAt: null, ...(q ? { name: { contains: q.slice(0, 60), mode: 'insensitive' } } : {}) },
        ...(show === 'out' ? { stock: { lte: 0 } } : show === 'attention' ? { stock: { lte: LOW_STOCK } } : {}),
      },
      select: { id: true, sku: true, label: true, stock: true, product: { select: { id: true, name: true, isActive: true, fulfilmentType: true } } },
      orderBy: [{ stock: 'asc' }, { sku: 'asc' }],
      take: 300,
    }),
    prisma.orderItem.groupBy({ by: ['variantId'], where: { order: { status: { in: ['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED'] }, paidAt: { gte: since } } }, _sum: { qty: true } }),
  ]);
  const soldBy = new Map(sold.map((s) => [s.variantId, s._sum.qty ?? 0]));
  const all = await prisma.variant.findMany({ where: { product: { deletedAt: null } }, select: { stock: true } });
  const out = all.filter((v) => v.stock <= 0).length;
  const low = all.filter((v) => stockLevel(v.stock) === 'LOW').length;

  return (
    <div className="max-w-5xl">
      <h1 className="font-display text-4xl font-semibold">Stock</h1>
      <p className="mt-1 text-sm text-ink/70">{all.length} variants · <strong className="text-rose-800">{out} out of stock</strong> · <strong className="text-amber-800">{low} running low</strong> (up to {LOW_STOCK} pieces). You get a daily message when something runs low. Changes are recorded in the audit log.</p>
      <Flash saved={saved} error={error} />

      <form className="mt-5 flex flex-wrap items-end gap-3 text-sm" role="search">
        <div><label className="label" htmlFor="q">Product name</label><input id="q" name="q" defaultValue={q} className="field" /></div>
        <div><label className="label" htmlFor="show">Show</label><select id="show" name="show" defaultValue={show} className="field">{FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <button className="btn btn-ghost">Filter</button>
      </form>

      <div className="mt-4 overflow-x-auto rounded-2xl bg-white ring-1 ring-line/70">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-ink/70"><tr><th className="px-4 py-3">Product</th><th>SKU</th><th className="text-right">Sold 30 days</th><th className="text-right">Lasts about</th><th className="px-4">Stock</th></tr></thead>
          <tbody className="divide-y divide-line">
            {variants.map((v) => {
              const s = soldBy.get(v.id) ?? 0;
              const cover = daysOfCover(v.stock, s);
              const level = stockLevel(v.stock);
              return (
                <tr key={v.id} id={`v-${v.id}`} className={level === 'OUT' ? 'bg-rose-50/60' : level === 'LOW' ? 'bg-amber-50/60' : ''}>
                  <td className="px-4 py-2.5"><Link href={`/admin/products/${v.product.id}`} className="hover:text-brand-dark">{v.product.name}</Link><span className="block text-xs text-ink/65">{v.label}{!v.product.isActive ? ' · hidden' : ''}{v.product.fulfilmentType !== 'READY_TO_SHIP' ? ' · made to order' : ''}</span></td>
                  <td className="font-mono text-xs">{v.sku}</td>
                  <td className="text-right">{s}</td>
                  <td className="text-right">{cover === null ? '–' : cover <= 14 && level !== 'OUT' ? <span className="font-semibold text-amber-800">{cover} days</span> : `${cover} days`}</td>
                  <td className="px-4">
                    <form action={setStockAction.bind(null, v.id)} className="flex items-center gap-2">
                      <label className="sr-only" htmlFor={`s-${v.id}`}>Stock for {v.product.name} {v.label}</label>
                      <input id={`s-${v.id}`} name="stock" type="number" min={0} max={100000} step={1} defaultValue={v.stock} className="field !w-20 !py-1" />
                      <button className="btn btn-ghost !px-3 !py-1">Save</button>
                    </form>
                  </td>
                </tr>
              );
            })}
            {variants.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-ink/70">Nothing matches.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
