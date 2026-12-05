import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runTripCli } from '../scripts/grok-trip.mjs';

const fetchImpl = async () => Response.json({
  status: 'completed', model: 'grok-4.7',
  output: [{ type: 'message', role: 'assistant', status: 'completed', content: [{
    type: 'output_text', text: '{"trip":{"countries":["JP"],"days":14,"minMb":20000},"issue":null}',
  }] }],
});

async function run(confirm) {
  const lines = [];
  await runTripCli('Two weeks in Japan, 20 GB total', {
    apiKey: 'fixture-only', fetchImpl, confirm, print: (line) => lines.push(line),
  });
  return lines.join('\n');
}

test('CLI never recommends without an explicit interactive confirmation', async () => {
  for (const confirm of [undefined, async () => '', async () => 'no']) {
    const output = await run(confirm);
    assert.match(output, /Japan \| 14 days \| 20000 MB total/);
    assert.match(output, /No recommendation was made/);
    assert.doesNotMatch(output, /https?:\/\//);
  }
});

test('CLI uses the actual published variant only after confirmation', async () => {
  const output = await run(async (prompt) => {
    assert.match(prompt, /Are all stops, days, and total data correct/);
    return 'yes';
  });
  assert.match(output, /Japan 20GB 30Days/);
  assert.match(output, /https:\/\/esim\.roamnope\.travel\/products\/jp_package\?variant=\d+/);
});
