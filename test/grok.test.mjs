import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extractTrip } from '../src/grok.mjs';

const validTrip = { countries: ['JP', 'KR'], days: 14, minMb: 5000 };
const phrase = 'Two weeks across Japan and South Korea, 5GB total.';
const assistantOutput = (payload) => ({
  type: 'message', role: 'assistant', status: 'completed',
  content: [{ type: 'output_text', text: JSON.stringify(payload) }],
});
const fakeResponse = (payload) => Response.json({
  status: 'completed', model: 'grok-4.7', output: [assistantOutput(payload)],
});

test('sends only the itinerary to the documented Responses API with a strict schema', async () => {
  const result = await extractTrip(phrase, { apiKey: 'fixture-only', fetchImpl: async (url, request) => {
    assert.equal(url, 'https://api.x.ai/v1/responses');
    assert.equal(request.method, 'POST');
    assert.equal(request.headers.Authorization, 'Bearer fixture-only');
    assert.equal(request.redirect, 'error');
    const body = JSON.parse(request.body);
    assert.equal(body.model, 'grok-4.7');
    assert.equal(body.input[1].content, phrase);
    assert.equal(body.store, false);
    assert.equal(body.text.format.type, 'json_schema');
    assert.equal(body.text.format.strict, true);
    assert.deepEqual(body.text.format.schema.required, ['trip', 'issue']);
    assert.equal(body.tools, undefined);
    return fakeResponse({ trip: validTrip, issue: null });
  } });
  assert.deepEqual(result, { model: 'grok-4.7', trip: validTrip, issue: null });
});

test('returns a clarification code, not a partial itinerary, for an unsupported trip', async () => {
  const result = await extractTrip('Japan and Peru for two weeks, 5GB total', {
    apiKey: 'fixture-only', fetchImpl: async () => fakeResponse({ trip: null, issue: 'unsupported_destination' }),
  });
  assert.deepEqual(result, { model: 'grok-4.7', trip: null, issue: 'unsupported_destination' });
});

test('rejects model output that cannot satisfy the local contract', async () => {
  const invalidResults = [
    { trip: { ...validTrip, url: 'https://example.com/' }, issue: null },
    { trip: { ...validTrip, countries: ['JP', 'PE'] }, issue: null },
    { trip: { ...validTrip, countries: ['JP', 'JP'] }, issue: null },
    { trip: { ...validTrip, days: 0 }, issue: null },
    { trip: validTrip, issue: 'missing_allowance' },
    { trip: null, issue: 'unknown_code' },
  ];
  for (const result of invalidResults) {
    await assert.rejects(() => extractTrip(phrase, {
      apiKey: 'fixture-only', fetchImpl: async () => fakeResponse(result),
    }), /Grok output/);
  }
});

test('does not call the provider with a missing key or blank itinerary', async () => {
  const fetchImpl = async () => assert.fail('unexpected outbound call');
  await assert.rejects(() => extractTrip(phrase, { fetchImpl }), /XAI_API_KEY/);
  await assert.rejects(() => extractTrip('  ', { apiKey: 'fixture-only', fetchImpl }), /itinerary/i);
});

test('reports upstream rate limits without exposing the provider response body', async () => {
  await assert.rejects(() => extractTrip(phrase, {
    apiKey: 'fixture-only', fetchImpl: async () => new Response('do not print this', { status: 429 }),
  }), (error) => error.message === 'Grok returned HTTP 429. No recommendation was made.');
});

test('fails closed on refused or incomplete output', async () => {
  for (const body of [
    { status: 'incomplete', output: [] },
    { status: 'completed', model: 'grok-4.7', output: [{
      type: 'message', role: 'assistant', status: 'completed', content: [{ type: 'refusal', refusal: 'fixture' }],
    }] },
  ]) {
    await assert.rejects(() => extractTrip(phrase, {
      apiKey: 'fixture-only', fetchImpl: async () => Response.json(body),
    }), /Grok output/);
  }
});
