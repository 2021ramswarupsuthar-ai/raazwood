import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roleAtLeast, checkStaffPassword, isRole } from '../../src/lib/roles.ts';
import { cleanTrackingUrl, parseRefundPaise, parseTracking } from '../../src/lib/tracking.ts';
import { daysOfCover, lowStockDigest, stockLevel } from '../../src/lib/stock.ts';
import { parseCsv, toCsv } from '../../src/lib/csv.ts';
import { planProductImport, type ExistingVariant } from '../../src/lib/product-import.ts';
import { hsnSummary } from '../../src/lib/gst-report.ts';

test('roles: higher roles include lower ones', () => {
  assert.ok(roleAtLeast('OWNER', 'MANAGER'));
  assert.ok(roleAtLeast('MANAGER', 'SUPPORT'));
  assert.ok(!roleAtLeast('SUPPORT', 'MANAGER'));
  assert.ok(!roleAtLeast('MANAGER', 'OWNER'));
  assert.ok(isRole('OWNER') && !isRole('ADMIN') && !isRole(undefined));
});

test('staff password needs 10+ characters', () => {
  assert.ok(checkStaffPassword('short'));
  assert.equal(checkStaffPassword('long enough 123'), null);
});

test('tracking link must be https', () => {
  assert.equal(cleanTrackingUrl(''), '');
  assert.equal(cleanTrackingUrl('javascript:alert(1)'), null);
  assert.equal(cleanTrackingUrl('http://x.com/t'), null);
  assert.equal(cleanTrackingUrl('not a url'), null);
  assert.equal(cleanTrackingUrl('https://track.example.com/a?b=1'), 'https://track.example.com/a?b=1');
  const fd = new Map<string, string>([['courierName', ' DTDC '], ['trackingNo', 'X1'], ['trackingUrl', '']]);
  assert.deepEqual(parseTracking(fd), { courierName: 'DTDC', trackingNo: 'X1', trackingUrl: '' });
  assert.ok('error' in parseTracking(new Map([['courierName', '']])));
});

test('refund amount cannot exceed what is left', () => {
  assert.equal(parseRefundPaise('1,500.50', 200000), 150050);
  assert.ok(typeof parseRefundPaise('2500', 200000) === 'object');
  assert.ok(typeof parseRefundPaise('0', 200000) === 'object');
  assert.ok(typeof parseRefundPaise('abc', 200000) === 'object');
});

test('stock levels, cover and digest', () => {
  assert.equal(stockLevel(0), 'OUT');
  assert.equal(stockLevel(3), 'LOW');
  assert.equal(stockLevel(4), 'OK');
  assert.equal(daysOfCover(10, 0), null);
  assert.equal(daysOfCover(10, 30), 10);
  assert.equal(daysOfCover(10, 15), 20);
  assert.equal(lowStockDigest([{ name: 'Bed', label: 'King', sku: 'B1', stock: 9 }]), null);
  const d = lowStockDigest([{ name: 'Bed', label: 'King', sku: 'B1', stock: 0 }, { name: 'Sofa', label: '3S', sku: 'S1', stock: 2 }])!;
  assert.match(d, /Out of stock \(1\)/);
  assert.match(d, /Running low \(1\)/);
});

test('csv: parse handles quotes, commas, line breaks and BOM, and round-trips', () => {
  const csv = toCsv(['a', 'b'], [['x, y', 'say "hi"'], ['line\nbreak', 3]]);
  assert.deepEqual(parseCsv(csv), [['a', 'b'], ['x, y', 'say "hi"'], ['line\nbreak', '3']]);
  assert.deepEqual(parseCsv('a,b\r\n1,2\r\n\r\n'), [['a', 'b'], ['1', '2']]);
});

const V: ExistingVariant[] = [
  { id: 'v1', sku: 'BED-K', pricePaise: 4_000_000, mrpPaise: 5_000_000, stock: 5, shippingPaise: 0, packQty: 1 },
  { id: 'v2', sku: 'SOFA-3', pricePaise: 3_000_000, mrpPaise: 3_500_000, stock: 0, shippingPaise: 100000, packQty: 1 },
];

test('import: changes only what differs and skips bad rows', () => {
  const csv = 'sku,price_incl_gst,mrp,stock\nBED-K,39000,50000,7\nSOFA-3,30000,35000,0\nNOPE,1,2,3\nBED-K,1,2,3\n';
  const p = planProductImport(csv, V);
  assert.equal(p.changes.length, 1);
  assert.deepEqual(p.changes[0], { id: 'v1', sku: 'BED-K', data: { pricePaise: 3_900_000, stock: 7 } });
  assert.equal(p.unchanged, 1);
  assert.equal(p.errors.length, 2);
});

test('import: rejects price above MRP, bad numbers and a missing sku column', () => {
  assert.equal(planProductImport('sku,price_incl_gst\nBED-K,60000\n', V).changes.length, 0);
  assert.match(planProductImport('sku,price_incl_gst\nBED-K,60000\n', V).errors[0], /higher than MRP/);
  assert.match(planProductImport('sku,stock\nBED-K,-1\n', V).errors[0], /whole number/);
  assert.match(planProductImport('sku,stock\nBED-K,1.5\n', V).errors[0], /whole number/);
  assert.match(planProductImport('name,price\nx,1\n', V).errors[0], /sku/);
  assert.match(planProductImport('', V).errors[0], /empty/);
});

test('GST HSN summary adds up and splits by supply type', () => {
  const rows = hsnSummary([
    { taxKind: 'INTRA', items: [{ hsn: '9403', gstRate: 18, lineTotalPaise: 118000, discountPaise: 0 }] },
    { taxKind: 'INTER', items: [{ hsn: '9403', gstRate: 18, lineTotalPaise: 118000, discountPaise: 18000 }] },
  ]);
  assert.equal(rows.length, 1);
  // taxable 1000.00 + 847.46, cgst/sgst 90.00 each from the intra order, igst 152.54 from the inter order
  assert.deepEqual(rows[0], ['9403', 18, 2, '1847.46', '90.00', '90.00', '152.54', '2180.00']);
});
