import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { checkedSnapshot, findPlans } from '../docs/engine.mjs';

const snapshot = checkedSnapshot(JSON.parse(readFileSync(new URL('../docs/catalog.json', import.meta.url), 'utf8')));

test('the published sample supports all three reviewer walkthroughs', () => {
  const [single] = findPlans(snapshot, { countries: ['JP'], days: 14, minMb: 20_000 });
  assert.equal(single?.name, 'Japan 20GB 30Days');
  assert.match(single?.url, /^https:\/\/esim\.roamnope\.travel\/products\/jp_package\?variant=/);
  const [bundle] = findPlans(snapshot, { countries: ['JP', 'KR'], days: 10, minMb: 5_000 });
  assert.equal(bundle?.name, 'Japan & South Korea 5GB 30Days');
  assert.deepEqual(bundle?.countries, ['JP', 'KR']);
  assert.deepEqual(findPlans(snapshot, { countries: ['JP', 'TH'], days: 14, minMb: 20_000 }), []);
});
