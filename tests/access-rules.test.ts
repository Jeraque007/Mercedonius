import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  addUtcMonths,
  amountsMatch,
  evaluateAccess,
  extendPaidThrough,
  trialEndsAt,
  type AccessRecord,
} from '../lib/access-rules';

const NOW = new Date('2026-12-23T10:00:00Z');

function record(overrides: Partial<AccessRecord> = {}): AccessRecord {
  return {
    trial_ends_at: '2026-12-01T00:00:00Z',
    plan: null,
    paid_through: null,
    subscription_status: null,
    ...overrides,
  };
}

describe('access rules', () => {
  test('trial lasts 15 days from first sign-in', () => {
    assert.equal(trialEndsAt(NOW).toISOString(), '2027-01-07T10:00:00.000Z');
  });

  test('active trial grants access; expired trial does not', () => {
    const active = evaluateAccess(record({ trial_ends_at: '2026-12-30T00:00:00Z' }), NOW);
    assert.deepEqual([active.hasAccess, active.reason], [true, 'trial']);
    const expired = evaluateAccess(record(), NOW);
    assert.deepEqual([expired.hasAccess, expired.reason], [false, 'none']);
  });

  test('monthly access keeps a 3-day grace period after paid_through', () => {
    const r = record({ plan: 'monthly', paid_through: '2026-12-21T10:00:00Z', subscription_status: 'active' });
    assert.equal(evaluateAccess(r, NOW).hasAccess, true);
    assert.equal(evaluateAccess(r, new Date('2026-12-24T10:00:01Z')).hasAccess, false);
  });

  test('annual access ends exactly at paid_through', () => {
    const r = record({ plan: 'annual', paid_through: '2026-12-23T10:00:00Z' });
    assert.equal(evaluateAccess(r, new Date('2026-12-23T09:59:59Z')).hasAccess, true);
    assert.equal(evaluateAccess(r, NOW).hasAccess, false);
  });

  test('paid access wins over an active trial', () => {
    const r = record({ trial_ends_at: '2026-12-30T00:00:00Z', plan: 'annual', paid_through: '2027-12-23T00:00:00Z' });
    assert.equal(evaluateAccess(r, NOW).reason, 'subscription');
  });

  test('extensions start from now, or from the current end when paying early', () => {
    assert.equal(extendPaidThrough(null, 'monthly', NOW).toISOString(), '2027-01-23T10:00:00.000Z');
    assert.equal(extendPaidThrough(null, 'annual', NOW).toISOString(), '2027-12-23T10:00:00.000Z');
    assert.equal(
      extendPaidThrough('2027-01-23T10:00:00Z', 'monthly', NOW).toISOString(),
      '2027-02-23T10:00:00.000Z',
    );
    // A lapsed end date is ignored: the new period starts at the payment.
    assert.equal(extendPaidThrough('2026-01-01T00:00:00Z', 'monthly', NOW).toISOString(), '2027-01-23T10:00:00.000Z');
  });

  test('month arithmetic clamps to the last day of shorter months', () => {
    assert.equal(addUtcMonths(new Date('2027-01-31T00:00:00Z'), 1).toISOString(), '2027-02-28T00:00:00.000Z');
    assert.equal(addUtcMonths(new Date('2028-01-31T00:00:00Z'), 1).toISOString(), '2028-02-29T00:00:00.000Z');
  });

  test('PayFast amounts are compared to the cent', () => {
    assert.equal(amountsMatch(53.01, '53.01'), true);
    assert.equal(amountsMatch('53.01', '53.00'), false);
    assert.equal(amountsMatch(53.01, undefined), false);
    assert.equal(amountsMatch(53.01, 'abc'), false);
  });
});
