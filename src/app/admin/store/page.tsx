import { requireAdmin } from '@/server/admin-auth';
import { prisma } from '@/server/db';
import { normalizeStoreInfo, missingStoreInfo, type StoreInfo } from '@/lib/support';
import { Field, Flash } from '@/components/AdminUi';
import { saveStoreInfoAction } from '../manage-actions';
import { saveTrendingAction } from '../actions';
import { getTrendingSearches } from '@/server/catalog';

export default async function StoreDetails({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  await requireAdmin('OWNER');
  const { error, saved } = await searchParams;
  const row = await prisma.siteSetting.findUnique({ where: { key: 'store' } });
  const i = normalizeStoreInfo(row?.value);
  const trending = await getTrendingSearches();
  const missing = missingStoreInfo(i);
  const area = (name: keyof StoreInfo, label: string, hint?: string) => (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <textarea id={name} name={name} rows={4} maxLength={3000} defaultValue={String(i[name])} className="field" />
      {hint && <p className="mt-1 text-xs text-ink/65">{hint}</p>}
    </div>
  );
  return (
    <div className="max-w-3xl">
      <h1>Store details and policies</h1>
      <p className="mt-1 text-sm text-ink/70">These appear in the footer and on the policy pages. Nothing is promised on the site until you fill it in.</p>
      {missing.length > 0 && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900" role="status">Before launch, still to decide: {missing.join(', ')}.</p>}
      <Flash saved={saved} error={error} />
      <form action={saveStoreInfoAction} className="mt-6 space-y-6">
        <section className="card space-y-4 p-5">
          <h2>Seller</h2>
          <Field name="registeredAddress" label="Registered address" value={i.registeredAddress} max={200} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="gstin" label="GSTIN" value={i.gstin} max={15} />
            <Field name="jurisdiction" label="Legal jurisdiction (city)" value={i.jurisdiction} max={80} />
            <Field name="supportHours" label="Support hours" value={i.supportHours} placeholder="Mon–Sat, 10 am – 6 pm" max={80} />
          </div>
          <h3>Grievance officer</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field name="grievanceName" label="Name" value={i.grievanceName} max={80} />
            <Field name="grievanceEmail" label="Email" value={i.grievanceEmail} type="email" max={120} />
            <Field name="grievancePhone" label="Phone" value={i.grievancePhone} max={20} />
          </div>
        </section>
        <section className="card space-y-4 p-5">
          <h2>Warranty</h2>
          <Field name="warrantyMonths" label="Duration in months (0 = not decided)" type="number" value={i.warrantyMonths} />
          {area('warrantyCovers', 'What is covered')}
          {area('warrantyExcludes', 'What is not covered')}
          <Field name="warrantyResponse" label="Response promise (optional)" value={i.warrantyResponse} placeholder="We reply within 2 working days." max={200} />
        </section>
        <section className="card space-y-4 p-5">
          <h2>Returns and cancellation</h2>
          <Field name="returnWindowDays" label="Days after delivery to report damage / ask for a return (0 = not decided)" type="number" value={i.returnWindowDays} />
          {area('returnRules', 'Return rules', 'Eligible reasons, exclusions (change of mind, custom orders), who pays freight. One paragraph per line.')}
          {area('cancellationRule', 'Cancellation rule', 'e.g. before dispatch, or within 24 hours.')}
          {area('refundNotes', 'Refunds', 'Timeline and any deduction, such as a gateway fee.')}
        </section>
        <section className="card space-y-4 p-5">
          <h2>Brand story and social</h2>
          {area('aboutStory', 'About the maker (home page and About page)', 'Only facts you can stand behind: history, workshop, certifications.')}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="instagram" label="Instagram link" value={i.instagram} placeholder="https://instagram.com/…" max={200} />
            <Field name="facebook" label="Facebook link" value={i.facebook} placeholder="https://facebook.com/…" max={200} />
            <Field name="youtube" label="YouTube link" value={i.youtube} placeholder="https://youtube.com/…" max={200} />
            <Field name="pinterest" label="Pinterest link" value={i.pinterest} placeholder="https://pinterest.com/…" max={200} />
          </div>
        </section>
        <button className="btn btn-primary">Save details</button>
      </form>
      <form action={saveTrendingAction} className="card mt-8 space-y-3 p-5">
        <h2>Trending searches</h2>
        <p className="text-sm text-ink/70">Shown under the search box before anyone types. One phrase per line, up to 8, for example “king size bed”. Leave empty to hide the list.</p>
        <textarea name="trending" rows={5} maxLength={400} defaultValue={trending.join('\n')} className="field" aria-label="Trending searches" />
        <button className="btn btn-primary">Save trending searches</button>
      </form>
    </div>
  );
}
