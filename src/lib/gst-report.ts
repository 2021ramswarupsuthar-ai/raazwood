import { splitInclusive, type TaxType } from './tax.ts';

const rupees = (paise: number) => (paise / 100).toFixed(2);

type Line = { hsn: string; gstRate: number; lineTotalPaise: number; discountPaise: number };

/**
 * HSN-wise summary of goods for GSTR-1 table 12: one row per HSN and rate, tax worked out from the
 * GST-inclusive price after the coupon share. Delivery charges are not in this table (they are in the invoice report).
 */
export function hsnSummary(orders: { taxKind: TaxType; items: Line[] }[]) {
  const rows = new Map<string, { hsn: string; rate: number; qty: number; taxable: number; cgst: number; sgst: number; igst: number }>();
  for (const o of orders) {
    for (const i of o.items) {
      const gross = Math.max(0, i.lineTotalPaise - i.discountPaise);
      const s = splitInclusive(gross, i.gstRate, o.taxKind);
      const key = `${i.hsn}|${i.gstRate}`;
      const r = rows.get(key) ?? { hsn: i.hsn, rate: i.gstRate, qty: 0, taxable: 0, cgst: 0, sgst: 0, igst: 0 };
      r.qty += 1;
      r.taxable += s.taxable;
      r.cgst += s.cgst;
      r.sgst += s.sgst;
      r.igst += s.igst;
      rows.set(key, r);
    }
  }
  return [...rows.values()].sort((a, b) => a.hsn.localeCompare(b.hsn) || a.rate - b.rate).map((r) => [r.hsn, r.rate, r.qty, rupees(r.taxable), rupees(r.cgst), rupees(r.sgst), rupees(r.igst), rupees(r.taxable + r.cgst + r.sgst + r.igst)]);
}

export const HSN_HEADER = ['hsn', 'gst_rate', 'lines', 'taxable_value', 'cgst', 'sgst', 'igst', 'total_value'];
