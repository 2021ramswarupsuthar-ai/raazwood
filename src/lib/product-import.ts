// Bulk update of existing variants from a CSV (the same columns as Export CSV on the Products page).
// Matching is by SKU. Only price, MRP, stock, delivery charge and pack quantity can change here: products
// are created and described in the product form, so a wrong file can never wipe names or descriptions.
import { parseCsv } from './csv.ts';

export const MAX_IMPORT_ROWS = 2000;

export type ExistingVariant = { id: string; sku: string; pricePaise: number; mrpPaise: number; stock: number; shippingPaise: number; packQty: number };
export type VariantChange = { id: string; sku: string; data: Partial<Pick<ExistingVariant, 'pricePaise' | 'mrpPaise' | 'stock' | 'shippingPaise' | 'packQty'>> };
export type ImportPlan = { changes: VariantChange[]; unchanged: number; errors: string[] };

const COLUMN = { sku: 'sku', mrp: 'mrp', price: 'price_incl_gst', stock: 'stock', delivery: 'delivery_per_unit', pack: 'pack_qty' } as const;

function rupeesToPaise(v: string): number | null {
  const s = v.replace(/[₹,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

export function planProductImport(csv: string, existing: ExistingVariant[]): ImportPlan {
  const rows = parseCsv(csv);
  const errors: string[] = [];
  if (rows.length < 2) return { changes: [], unchanged: 0, errors: ['The file is empty. Use the file from Export CSV as the starting point.'] };
  if (rows.length - 1 > MAX_IMPORT_ROWS) return { changes: [], unchanged: 0, errors: [`Too many rows (limit ${MAX_IMPORT_ROWS}). Split the file.`] };
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const col = (name: string) => head.indexOf(name);
  if (col(COLUMN.sku) < 0) return { changes: [], unchanged: 0, errors: ['There is no "sku" column. Use the file from Export CSV as the starting point.'] };
  const bySku = new Map(existing.map((e) => [e.sku.toLowerCase(), e]));
  const seen = new Set<string>();
  const changes: VariantChange[] = [];
  let unchanged = 0;

  rows.slice(1).forEach((r, idx) => {
    const line = idx + 2; // as the person sees it in Excel
    const get = (name: string) => (col(name) >= 0 ? (r[col(name)] ?? '').trim() : '');
    const sku = get(COLUMN.sku);
    if (!sku) return;
    const cur = bySku.get(sku.toLowerCase());
    if (!cur) { errors.push(`Row ${line}: SKU ${sku} does not exist (new variants are added in the product form).`); return; }
    if (seen.has(cur.sku)) { errors.push(`Row ${line}: SKU ${sku} appears twice.`); return; }
    seen.add(cur.sku);

    const data: VariantChange['data'] = {};
    let bad = false;
    const money = (name: string, key: 'pricePaise' | 'mrpPaise' | 'shippingPaise') => {
      const raw = get(name);
      if (raw === '') return;
      const p = rupeesToPaise(raw);
      if (p === null || p > 100_000_000) { errors.push(`Row ${line} (${sku}): "${raw}" is not a valid amount in ${name}.`); bad = true; return; }
      if (p !== cur[key]) data[key] = p;
    };
    money(COLUMN.price, 'pricePaise');
    money(COLUMN.mrp, 'mrpPaise');
    money(COLUMN.delivery, 'shippingPaise');
    const whole = (name: string, key: 'stock' | 'packQty', min: number, max: number) => {
      const raw = get(name);
      if (raw === '') return;
      const n = Number(raw);
      if (!/^\d+$/.test(raw) || n < min || n > max) { errors.push(`Row ${line} (${sku}): ${name} must be a whole number from ${min} to ${max}.`); bad = true; return; }
      if (n !== cur[key]) data[key] = n;
    };
    whole(COLUMN.stock, 'stock', 0, 100_000);
    whole(COLUMN.pack, 'packQty', 1, 1000);
    if (bad) return;

    const price = data.pricePaise ?? cur.pricePaise;
    const mrp = data.mrpPaise ?? cur.mrpPaise;
    if (price > mrp) { errors.push(`Row ${line} (${sku}): selling price is higher than MRP.`); return; }
    if (price <= 0) { errors.push(`Row ${line} (${sku}): price must be more than zero.`); return; }
    if (Object.keys(data).length === 0) unchanged += 1;
    else changes.push({ id: cur.id, sku: cur.sku, data });
  });
  return { changes, unchanged, errors };
}
