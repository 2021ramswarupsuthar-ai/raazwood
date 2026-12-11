import Link from 'next/link';
import { requireAdmin } from '@/server/admin-auth';
import { DownloadLink } from '@/components/AdminUi';
import { importProductsAction } from '../../manage-actions';

export default async function ImportProducts({ searchParams }: { searchParams: Promise<{ applied?: string; checked?: string; unchanged?: string; errors?: string; error?: string }> }) {
  await requireAdmin('MANAGER');
  const q = await searchParams;
  const errors = q.errors ? q.errors.split('\n').filter(Boolean) : [];
  return (
    <div className="max-w-3xl">
      <Link href="/admin/products" className="text-sm text-brand-dark underline">← Products</Link>
      <h1 className="mt-2 font-display text-4xl font-semibold">Update prices and stock from a spreadsheet</h1>
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-ink/80">
        <li><DownloadLink href="/admin/export/products" className="text-brand-dark underline">Download the product CSV</DownloadLink> and open it in Excel or Google Sheets.</li>
        <li>Change <strong>price_incl_gst</strong>, <strong>mrp</strong>, <strong>stock</strong>, <strong>delivery_per_unit</strong> or <strong>pack_qty</strong>. Keep the <strong>sku</strong> column as it is. Other columns are ignored.</li>
        <li>Save as CSV and upload it here. First tick &ldquo;Check only&rdquo; to see what would change.</li>
      </ol>

      {q.error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">{q.error}</p>}
      {(q.applied || q.checked) && (
        <p className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-900" role="status">
          {q.applied ? `${q.applied} variant${q.applied === '1' ? '' : 's'} updated.` : `Check complete: ${q.checked} variant${q.checked === '1' ? '' : 's'} would change.`} {q.unchanged ?? 0} already matched.{errors.length > 0 && ' Rows with problems were skipped:'}
        </p>
      )}
      {errors.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-6 text-sm text-red-800">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}

      <form action={importProductsAction} encType="multipart/form-data" className="mt-6 space-y-4 rounded-2xl bg-white p-5 ring-1 ring-line/70">
        <div><label className="label" htmlFor="file">CSV file</label><input id="file" name="file" type="file" accept=".csv,text/csv" required className="field" /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="checkOnly" defaultChecked /> Check only (do not save anything yet)</label>
        <button className="btn btn-primary">Upload</button>
      </form>
      <p className="mt-3 text-xs text-ink/65">Prices include GST. New products and variants are added in the product form. Every changed price and stock figure is recorded in the audit log.</p>
    </div>
  );
}
