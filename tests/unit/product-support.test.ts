import test from 'node:test';
import assert from 'node:assert/strict';
import { bestCouponPrice, cartProduction, cmToInch, deliveryEstimate, dimensionText, leadLabel, optionAxes, pickVariant, productionDays, type PublicCoupon } from '../../src/lib/product.ts';
import { EMPTY_STORE_INFO, claimEligibility, cleanVideoUrl, missingStoreInfo, nextTicketStatuses, normalizeStoreInfo, warrantyDuration } from '../../src/lib/support.ts';
import { findPlaceholders, visibleText } from '../../src/lib/placeholders.ts';
import { isModelKey, modelForCategory, renderUrl } from '../../src/lib/showcase.ts';

test('lead time: ready stock adds nothing, made-to-order adds production days', () => {
  assert.deepEqual(productionDays({ fulfilmentType: 'READY_TO_SHIP', productionDaysMin: 9, productionDaysMax: 12 }), { min: 0, max: 0 });
  assert.deepEqual(productionDays({ fulfilmentType: 'MADE_TO_ORDER', productionDaysMin: 15, productionDaysMax: 10 }), { min: 15, max: 15 });
  assert.equal(leadLabel({ fulfilmentType: 'MADE_TO_ORDER', productionDaysMin: 15, productionDaysMax: 20 }), 'Made to order · 15–20 days to make');
  assert.equal(leadLabel({ fulfilmentType: 'READY_TO_SHIP', productionDaysMin: 0, productionDaysMax: 0 }), 'Ready to ship');
  assert.deepEqual(deliveryEstimate(cartProduction([{ min: 0, max: 0 }, { min: 15, max: 20 }]), { minDays: 7, maxDays: 12 }), { min: 22, max: 32 });
  assert.deepEqual(cartProduction([]), { min: 0, max: 0 });
});

test('dimensions are shown in cm and inches', () => {
  assert.equal(cmToInch(100), 39.4);
  assert.deepEqual(dimensionText(208, 183, 97), { cm: '208 × 183 × 97 cm', inch: '81.9 × 72 × 38.2 in' });
  assert.equal(dimensionText(208, null, 97), null);
});

const variants = [
  { id: 'kn', size: 'King', finish: 'Natural', storage: '', stock: 2 },
  { id: 'kw', size: 'King', finish: 'Walnut', storage: '', stock: 0 },
  { id: 'qn', size: 'Queen', finish: 'Natural', storage: '', stock: 5 },
];

test('option selectors appear only for attributes that really differ', () => {
  assert.deepEqual(optionAxes(variants), [{ key: 'size', values: ['King', 'Queen'] }, { key: 'finish', values: ['Natural', 'Walnut'] }]);
  assert.deepEqual(optionAxes([{ ...variants[0] }]), []);
  assert.deepEqual(optionAxes([variants[0], { ...variants[2], finish: '' }]), [{ key: 'size', values: ['King', 'Queen'] }]);
});

test('picking an option keeps the other choices when that combination exists', () => {
  assert.equal(pickVariant(variants, variants[0], 'size', 'Queen').id, 'qn');
  assert.equal(pickVariant(variants, variants[0], 'finish', 'Walnut').id, 'kw');
  assert.equal(pickVariant(variants, variants[1], 'size', 'Queen').id, 'qn'); // no walnut queen: go to what exists
  assert.equal(pickVariant(variants, variants[0], 'size', 'Single').id, 'kn');
});

test('"pay with code" uses the same rules as checkout and picks the best coupon', () => {
  const base: PublicCoupon = { code: 'A', description: '', kind: 'PERCENT', value: 10, minOrderPaise: 500_000, maxDiscountPaise: 200_000, startsAt: null, endsAt: null, usageLimit: null, usedCount: 0, isActive: true };
  assert.deepEqual(bestCouponPrice(3_700_000, [base, { ...base, code: 'B', kind: 'FLAT', value: 150_000 }]), { code: 'A', payPaise: 3_500_000 });
  assert.equal(bestCouponPrice(100_000, [base]), null);
  assert.equal(bestCouponPrice(3_700_000, [{ ...base, endsAt: new Date('2020-01-01') }]), null);
});

test('claim status machine only moves forward', () => {
  assert.deepEqual(nextTicketStatuses('REQUESTED'), ['APPROVED', 'REJECTED']);
  assert.ok(nextTicketStatuses('APPROVED').includes('PICKUP_SCHEDULED'));
  for (const end of ['REJECTED', 'REFUNDED', 'REPLACED', 'REPAIRED'] as const) assert.deepEqual(nextTicketStatuses(end), []);
});

test('claims need a delivered order and respect the owner-set windows', () => {
  const now = new Date('2026-12-20');
  const delivered = { status: 'DELIVERED', deliveredAt: new Date('2026-12-01') };
  const open = { warrantyMonths: 0, returnWindowDays: 0 };
  assert.equal(claimEligibility({ status: 'SHIPPED', deliveredAt: null }, 'DAMAGE', open, now).ok, false);
  assert.equal(claimEligibility(delivered, 'DAMAGE', open, now).ok, true);
  assert.equal(claimEligibility(delivered, 'DAMAGE', { ...open, returnWindowDays: 7 }, now).ok, false);
  assert.equal(claimEligibility(delivered, 'WARRANTY', { warrantyMonths: 12, returnWindowDays: 7 }, now).ok, true);
  assert.equal(claimEligibility(delivered, 'WARRANTY', { warrantyMonths: 12, returnWindowDays: 7 }, new Date('2028-06-01')).ok, false);
});

test('store settings are sanitised and report what is still missing', () => {
  const i = normalizeStoreInfo({ warrantyMonths: '24', returnWindowDays: -3, instagram: 'javascript:alert(1)', facebook: 'https://facebook.com/x', grievanceName: '  A  ', extra: 'ignored' });
  assert.equal(i.warrantyMonths, 24);
  assert.equal(i.returnWindowDays, 0);
  assert.equal(i.instagram, '');
  assert.equal(i.facebook, 'https://facebook.com/x');
  assert.equal(i.grievanceName, 'A');
  assert.ok(!('extra' in i));
  assert.equal(missingStoreInfo(EMPTY_STORE_INFO).length, 6);
  assert.equal(warrantyDuration(24), '2-year');
  assert.equal(warrantyDuration(18), '18-month');
});

test('video links must be https', () => {
  assert.equal(cleanVideoUrl(''), '');
  assert.equal(cleanVideoUrl('https://youtu.be/abc'), 'https://youtu.be/abc');
  for (const bad of ['http://x.com', 'javascript:1', 'not a url', 'https://u@x.com']) assert.equal(cleanVideoUrl(bad), null, bad);
});

test('placeholder scanner finds leftovers and ignores scripts', () => {
  assert.equal(findPlaceholders('Dispatch in [X working days].').length, 1);
  assert.equal(findPlaceholders('[Add jurisdiction.] and Lorem Ipsum').length, 2);
  assert.equal(findPlaceholders('Call +91 00000 00000 or hello@raazwood.example').length, 2);
  assert.deepEqual(findPlaceholders('Price [incl. GST] for 2 pieces. Mail us at shop@raazwood.in'), []);
  assert.deepEqual(findPlaceholders(visibleText('<script>const TODO = "[X]"</script><p>Ready</p><!-- TBD -->')), []);
});

test('showcase model helpers', () => {
  assert.equal(modelForCategory('dining-sets'), 'dining');
  assert.equal(modelForCategory('chairs'), 'stool');
  assert.equal(modelForCategory('tables'), 'coffee-table');
  assert.ok(isModelKey('sofa'));
  assert.ok(!isModelKey('car'));
  assert.equal(renderUrl('bed'), '/renders/bed.webp');
});
