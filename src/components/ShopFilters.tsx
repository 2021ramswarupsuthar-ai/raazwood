import Link from 'next/link';
import { FILTER_KEYS, type Facets, type FilterKey } from '@/server/catalog';

export type ListParams = { q?: string; sort?: string; min?: string; max?: string; stock?: string; page?: string } & Partial<Record<FilterKey, string>>;

export const FILTER_LABEL: Record<FilterKey, string> = { room: 'Room', size: 'Size', finish: 'Finish', wood: 'Wood', storage: 'Storage', seats: 'Seats', collection: 'Collection' };
export const SORTS = [['', 'Featured'], ['new', 'Newest'], ['price-asc', 'Price: low to high'], ['price-desc', 'Price: high to low'], ['discount', 'Biggest discount']] as const;

const one = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 60) : undefined) || undefined;

/** Turn URL search params into catalogue options (prices typed in rupees, stored in paise). */
export function parseListParams(sp: ListParams) {
  const rupees = (v?: string) => {
    const n = Number(v);
    return v && Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : undefined;
  };
  return {
    q: one(sp.q),
    sort: SORTS.some(([k]) => k && k === sp.sort) ? sp.sort : undefined,
    minPaise: rupees(one(sp.min)),
    maxPaise: rupees(one(sp.max)),
    inStock: sp.stock === '1',
    page: Math.max(1, Number.parseInt(sp.page ?? '1', 10) || 1),
    filters: Object.fromEntries(FILTER_KEYS.flatMap((k) => { const v = one(sp[k]); return v ? [[k, v]] : []; })) as Partial<Record<FilterKey, string>>,
  };
}

export const isFiltered = (sp: ListParams) => Boolean(sp.q || sp.sort || sp.min || sp.max || sp.stock || (sp.page && sp.page !== '1') || FILTER_KEYS.some((k) => sp[k]));

export function listHref(base: string, sp: ListParams, patch: Partial<ListParams>): string {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...sp, ...patch })) if (typeof v === 'string' && v) u.set(k, v);
  const qs = u.toString();
  return qs ? `${base}?${qs}` : base;
}

/** Plain GET form: works without JavaScript and keeps filter URLs shareable. `idp` keeps ids unique when rendered twice. */
export default function FilterForm({ action, sp, facets, idp }: { action: string; sp: ListParams; facets: Facets; idp: string }) {
  const id = (k: string) => `${idp}-${k}`;
  return (
    <form action={action} className="space-y-4 text-sm" aria-label="Filter products">
      {sp.q ? <input type="hidden" name="q" value={sp.q} /> : null}
      {sp.sort ? <input type="hidden" name="sort" value={sp.sort} /> : null}
      <fieldset>
        <legend className="label">Price (₹)</legend>
        <div className="grid grid-cols-2 gap-2">
          <div><label htmlFor={id('min')} className="sr-only">Minimum price</label><input id={id('min')} name="min" type="number" min={0} step={500} defaultValue={sp.min} placeholder="Min" className="field" /></div>
          <div><label htmlFor={id('max')} className="sr-only">Maximum price</label><input id={id('max')} name="max" type="number" min={0} step={500} defaultValue={sp.max} placeholder="Max" className="field" /></div>
        </div>
      </fieldset>
      {FILTER_KEYS.filter((k) => facets[k].length > 0).map((k) => (
        <div key={k}>
          <label htmlFor={id(k)} className="label">{FILTER_LABEL[k]}</label>
          <select id={id(k)} name={k} defaultValue={sp[k] ?? ''} className="field">
            <option value="">Any</option>
            {facets[k].map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </div>
      ))}
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="stock" value="1" defaultChecked={sp.stock === '1'} className="h-4 w-4" /> In stock only</label>
      <button className="btn btn-primary w-full">Apply filters</button>
    </form>
  );
}

export function ActiveChips({ base, sp }: { base: string; sp: ListParams }) {
  const chips: { label: string; href: string }[] = [];
  if (sp.q) chips.push({ label: `Search: ${sp.q}`, href: listHref(base, sp, { q: undefined, page: undefined }) });
  if (sp.min) chips.push({ label: `Over ₹${sp.min}`, href: listHref(base, sp, { min: undefined, page: undefined }) });
  if (sp.max) chips.push({ label: `Under ₹${sp.max}`, href: listHref(base, sp, { max: undefined, page: undefined }) });
  for (const k of FILTER_KEYS) if (sp[k]) chips.push({ label: `${FILTER_LABEL[k]}: ${sp[k]}`, href: listHref(base, sp, { [k]: undefined, page: undefined }) });
  if (sp.stock === '1') chips.push({ label: 'In stock', href: listHref(base, sp, { stock: undefined, page: undefined }) });
  if (chips.length === 0) return null;
  return (
    <ul className="mt-4 flex flex-wrap gap-2" aria-label="Active filters">
      {chips.map((c) => <li key={c.label}><Link href={c.href} className="chip min-h-9 border border-line bg-white px-3 hover:border-ink" aria-label={`Remove filter ${c.label}`}>{c.label} <span aria-hidden="true">×</span></Link></li>)}
      <li><Link href={base} className="link inline-flex min-h-9 items-center text-sm">Clear all</Link></li>
    </ul>
  );
}

export function Pagination({ base, sp, page, pages }: { base: string; sp: ListParams; page: number; pages: number }) {
  if (pages <= 1) return null;
  const href = (n: number) => listHref(base, sp, { page: n > 1 ? String(n) : undefined });
  return (
    <nav aria-label="Pages" className="mt-10 flex flex-wrap items-center justify-center gap-2 text-sm">
      {page > 1 && <Link href={href(page - 1)} className="btn btn-ghost">← Previous</Link>}
      {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
        <Link key={n} href={href(n)} aria-current={n === page ? 'page' : undefined} className={`grid h-11 w-11 place-items-center rounded-full border ${n === page ? 'border-walnut bg-walnut text-white' : 'border-line bg-white hover:border-ink'}`}>{n}</Link>
      ))}
      {page < pages && <Link href={href(page + 1)} className="btn btn-ghost">Next →</Link>}
    </nav>
  );
}
