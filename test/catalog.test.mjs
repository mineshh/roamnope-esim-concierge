import assert from 'node:assert/strict';
import { test } from 'node:test';
import { snapshotFromStorefront } from '../scripts/export-catalog.mjs';

const base = 'https://esim.roamnope.travel/products/';
const products = [
  ['jp', 'Japan'], ['kr', 'South Korea'], ['sg', 'Singapore'], ['my', 'Malaysia'], ['th', 'Thailand'],
  ['jpkr-2', 'Japan & South Korea'], ['sgmyth-3', 'Singapore & Malaysia & Thailand'],
];

function storefront({ changeOffer = () => {}, wrongTitle = false } = {}) {
  return async (url) => {
    const i = products.findIndex(([slug]) => url === `${base}${slug}_package`);
    assert.notEqual(i, -1, 'only fetch allowlisted public product URLs');
    const name = products[i][1];
    const offer = {
      '@type': 'Offer', name: `${name} 500MB 7Days`, price: '2.40', priceCurrency: 'GBP',
      availability: 'https://schema.org/InStock', url: `${url}?variant=${i + 1}`,
      sku: 'not-copied',
    };
    if (i === 5) changeOffer(offer);
    const doc = { '@type': 'Product', name: `${name} eSIM`, offers: [offer] };
    if (i === 5 && wrongTitle) doc.name = 'Asia eSIM';
    return new Response(`<script type="application/ld+json">${JSON.stringify(doc)}</script>`);
  };
}

test('exports original price and allowance with verified-catalog family scope, not private fields', async () => {
  const snapshot = await snapshotFromStorefront(storefront(), new Date('2026-12-05T22:00:00Z'));
  assert.equal(snapshot.retrievedAt, '2026-12-05T22:00:00.000Z');
  assert.equal(snapshot.plans.length, 7);
  assert.deepEqual(snapshot.plans.find((p) => p.url.endsWith('variant=6')), {
    name: 'Japan & South Korea 500MB 7Days', countries: ['JP', 'KR'],
    amount: '500', unit: 'MB', days: 7, price: '2.40', currency: 'GBP',
    url: `${base}jpkr-2_package?variant=6`,
  });
});

test('refuses to reuse stale coverage if a product changes identity', async () => {
  await assert.rejects(() => snapshotFromStorefront(storefront({ wrongTitle: true })), /coverage/i);
});

test('rejects currency and variant URL drift instead of guessing', async () => {
  for (const changeOffer of [(p) => { p.priceCurrency = 'USD'; }, (p) => { p.url = 'https://example.com/'; }]) {
    await assert.rejects(() => snapshotFromStorefront(storefront({ changeOffer })), /offer/i);
  }
});
