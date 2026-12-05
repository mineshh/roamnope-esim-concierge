import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findPlans, gbToMb } from '../docs/engine.mjs';

function offer(handle, id, countries, price, amount, unit, days) {
  return {
    name: `${handle} ${amount}${unit} ${days}Days`,
    countries, price, currency: 'GBP', amount, unit, days,
    url: `https://esim.roamnope.travel/products/${handle}_package?variant=${id}`,
  };
}

const japan = offer('jp', 1, ['JP'], '15.24', '20', 'GB', 30);
const korea = offer('kr', 2, ['KR'], '3.54', '5', 'GB', 15);
const japanKorea = offer('jpkr-2', 3, ['JP', 'KR'], '12.18', '5', 'GB', 30);
const snapshot = { plans: [japan, korea, japanKorea] };

test('chooses a single offer covering every stop, even when a country plan is cheaper', () => {
  const trip = { countries: ['KR', 'JP'], days: 10, minMb: 5000 };
  assert.deepEqual(findPlans(snapshot, trip), [japanKorea]);
});

test('keeps regional offers out of a one-country ranking', () => {
  assert.deepEqual(findPlans(snapshot, { countries: ['KR'], days: 10, minMb: 3000 }), [korea]);
});

test('never relaxes a destination, days, or allowance to make a match', () => {
  for (const trip of [
    { countries: ['JP', 'TH'], days: 10, minMb: 5000 },
    { countries: ['JP', 'KR'], days: 31, minMb: 5000 },
    { countries: ['JP', 'KR'], days: 10, minMb: 5001 },
  ]) assert.deepEqual(findPlans(snapshot, trip), []);
});

test('compares GBP prices numerically, then lower excess allowance and validity', () => {
  const large = offer('jp', 4, ['JP'], '2.40', '3', 'GB', 15);
  const longer = offer('jp', 5, ['JP'], '2.40', '1', 'GB', 15);
  const best = offer('jp', 6, ['JP'], '2.40', '1', 'GB', 7);
  const expensive = offer('jp', 7, ['JP'], '12.50', '500', 'MB', 7);
  const plans = [japan, longer, large, expensive, best];
  assert.deepEqual(findPlans({ plans }, { countries: ['JP'], days: 7, minMb: 500 }),
    [best, longer, large, expensive, japan]);
  assert.equal(plans[0], japan, 'ranking does not mutate the source');
});

test('accepts 500MB at the exact threshold without changing the published value', () => {
  const small = offer('jp', 5, ['JP'], '1.20', '500', 'MB', 7);
  const trip = { countries: ['JP'], days: 7, minMb: 500 };
  assert.deepEqual(findPlans({ plans: [small] }, trip), [small]);
  assert.deepEqual(findPlans({ plans: [small] }, { ...trip, minMb: 501 }), []);
});

test('rejects duplicate destinations and unsupported country codes', () => {
  assert.throws(() => findPlans(snapshot, { countries: ['JP', 'JP'], days: 7, minMb: 500 }), /supported destination/);
  assert.throws(() => findPlans(snapshot, { countries: ['PE'], days: 7, minMb: 500 }), /supported destination/);
});

test('breaks a complete ranking tie by source URL, regardless of snapshot order', () => {
  const a = offer('jp', 10, ['JP'], '3.00', '1', 'GB', 7);
  const b = offer('jp', 20, ['JP'], '3.00', '1', 'GB', 7);
  assert.deepEqual(findPlans({ plans: [b, a] }, { countries: ['JP'], days: 7, minMb: 1000 }), [a, b]);
});

test('converts browser numeric allowances without rounding fractional MB', () => {
  assert.equal(gbToMb(.5), 500);
  assert.equal(gbToMb(1e1), 10_000);
  assert.equal(gbToMb(0.001), 1);
  assert.ok(Number.isNaN(gbToMb(0.0015)));
});
