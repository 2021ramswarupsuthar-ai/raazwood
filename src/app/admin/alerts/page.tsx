import Link from 'next/link';
import { requireAdmin } from '@/server/admin-auth';
import { prisma } from '@/server/db';

export const dynamic = 'force-dynamic';

/** Who is waiting for a sold-out product ("Notify me when back in stock"). Contact details are personal data: admin only. */
export default async function Alerts() {
  await requireAdmin();
  const rows = await prisma.stockAlert.findMany({
    orderBy: { createdAt: 'desc' },
    take: 500,
    include: { product: { select: { id: true, name: true, variants: { select: { stock: true } } } } },
  });
  const byProduct = new Map<string, { id: string; name: string; inStock: boolean; waiting: number; sent: number; last: Date }>();
  for (const r of rows) {
    const e = byProduct.get(r.productId) ?? { id: r.product.id, name: r.product.name, inStock: r.product.variants.some((v) => v.stock > 0), waiting: 0, sent: 0, last: r.createdAt };
    if (r.notifiedAt) e.sent += 1; else e.waiting += 1;
    byProduct.set(r.productId, e);
  }
  const list = [...byProduct.values()].sort((a, b) => b.waiting - a.waiting);
  return (
    <div className="max-w-5xl">
      <h1 className="font-display text-4xl font-semibold">Waiting lists</h1>
      <p className="mt-2 text-sm text-ink/70">Customers who asked to be told when a sold-out product is back. Each person is messaged once, automatically, when you add stock to a sold-out size or a cancelled order puts stock back.</p>
      {list.length === 0 ? <p className="mt-8 rounded-xl bg-white p-6 text-ink/70 ring-1 ring-line/70">Nobody is waiting for anything right now.</p> : (
        <div className="mt-6 overflow-x-auto rounded-2xl bg-white ring-1 ring-line/70">
          <table className="w-full text-sm">
            <thead className="bg-bone text-left text-xs uppercase tracking-wide text-ink/65"><tr><th className="px-4 py-3">Product</th><th className="px-4 py-3">Waiting</th><th className="px-4 py-3">Already told</th><th className="px-4 py-3">Stock now</th></tr></thead>
            <tbody className="divide-y divide-line">
              {list.map((e) => (
                <tr key={e.id}>
                  <td className="px-4 py-3 font-medium"><Link href={`/admin/products/${e.id}`} className="underline">{e.name}</Link></td>
                  <td className="px-4 py-3">{e.waiting}</td>
                  <td className="px-4 py-3">{e.sent}</td>
                  <td className="px-4 py-3">{e.inStock ? <span className="text-green-800">In stock</span> : <span className="font-semibold text-red-700">Sold out</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.some((r) => !r.notifiedAt) && (
        <>
          <h2 className="mt-10 font-display text-2xl font-semibold">Latest requests</h2>
          <ul className="mt-3 divide-y divide-line rounded-2xl bg-white text-sm ring-1 ring-line/70">
            {rows.filter((r) => !r.notifiedAt).slice(0, 30).map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"><span>{r.product.name}</span><span className="text-ink/70">{r.phone ?? r.email} · {r.createdAt.toLocaleDateString('en-IN')}</span></li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
