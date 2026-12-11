import test from 'node:test';
import assert from 'node:assert/strict';
import { claimEligibility, TICKET_TYPE_LABEL } from '../../src/lib/support.ts';

const info = { warrantyMonths: 12, returnWindowDays: 7 };

test('cancellation: allowed while paid or processing, not before payment or after dispatch', () => {
  for (const status of ['PAID', 'PROCESSING']) assert.deepEqual(claimEligibility({ status, deliveredAt: null }, 'CANCELLATION', info), { ok: true });
  const shipped = claimEligibility({ status: 'SHIPPED', deliveredAt: null }, 'CANCELLATION', info);
  assert.equal(shipped.ok, false);
  assert.match(shipped.ok ? '' : shipped.reason, /already shipped/);
  for (const status of ['PENDING_PAYMENT', 'EXPIRED', 'CANCELLED', 'REFUNDED', 'DELIVERED']) {
    assert.equal(claimEligibility({ status, deliveredAt: new Date() }, 'CANCELLATION', info).ok, false, status);
  }
});

test('cancellation does not change the damage / return / warranty rules', () => {
  const now = new Date('2026-12-11T00:00:00Z');
  assert.equal(claimEligibility({ status: 'PAID', deliveredAt: null }, 'DAMAGE', info, now).ok, false);
  assert.equal(claimEligibility({ status: 'DELIVERED', deliveredAt: new Date('2026-12-08T00:00:00Z') }, 'RETURN', info, now).ok, true);
  assert.equal(claimEligibility({ status: 'DELIVERED', deliveredAt: new Date('2026-11-01T00:00:00Z') }, 'RETURN', info, now).ok, false);
});

test('every claim type has a label', () => {
  for (const t of ['DAMAGE', 'RETURN', 'WARRANTY', 'CANCELLATION'] as const) assert.ok(TICKET_TYPE_LABEL[t].length > 3);
});
