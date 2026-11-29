'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const load = () => require('../src/index.cjs');
const response = (status) => new Response(JSON.stringify(status === 200 ? [] : { error: { code: 'UNAVAILABLE', message: 'temporary' } }), { status });

test('explicit GET retry recovers from transient 503 and keeps POST excluded', async () => {
  const { SmschiClient } = load(); let reads = 0;
  const c = new SmschiClient({ apiKey: 'smk_unit', maxRetries: 1, retryDelayMs: 0, fetch: async () => response(++reads === 1 ? 503 : 200) });
  assert.deepEqual(await c.sims.list(), []); assert.equal(reads, 2);
  for (const status of [429, 500, 502, 503, 504]) {
    let writes = 0; const w = new SmschiClient({ apiKey: 'smk_unit', maxRetries: 3, retryDelayMs: 0, fetch: async () => { writes++; return response(status); } });
    await assert.rejects(() => w.sms.send({ to: '+998900000001', body: 'unit' }), e => e.status === status); assert.equal(writes, 1);
  }
});

test('network retry is GET-only and the configured count is bounded', async () => {
  const { SmschiClient, SmschiNetworkError } = load(); let calls = 0;
  const c = new SmschiClient({ apiKey: 'smk_unit', maxRetries: 2, retryDelayMs: 0, fetch: async () => { calls++; throw new Error('private'); } });
  await assert.rejects(() => c.devices.list(), SmschiNetworkError); assert.equal(calls, 3);
});

test('nontransient API failures are never retried', async () => {
  const { SmschiClient } = load();
  for (const status of [400,401,402,403,404,409,501]) {
    let calls = 0; const c = new SmschiClient({ apiKey: 'smk_unit', maxRetries: 3, retryDelayMs: 0, fetch: async () => { calls++; return response(status); } });
    await assert.rejects(() => c.sims.list(), e => e.status === status); assert.equal(calls, 1);
  }
});

test('Retry-After longer than the request budget is not truncated into an early retry', async () => {
  const { SmschiClient } = load(); let calls = 0;
  const c = new SmschiClient({ apiKey: 'smk_unit', maxRetries: 2, timeoutMs: 100, retryDelayMs: 0, fetch: async () => { calls++; return new Response(JSON.stringify({ error: { code: 'RATE_LIMITED' } }), { status: 429, headers: { 'Retry-After': '3600' } }); } });
  await assert.rejects(() => c.sims.list(), e => e.retryAfterMs === 3600000); assert.equal(calls, 1);
});

test('caller can abort retry backoff without making the next request', async () => {
  const { SmschiClient, SmschiAbortError } = load(); const ac = new AbortController(); let calls = 0;
  const c = new SmschiClient({ apiKey: 'smk_unit', maxRetries: 3, retryDelayMs: 100, fetch: async () => { calls++; setImmediate(() => ac.abort()); return response(503); } });
  await assert.rejects(() => c.devices.list({ signal: ac.signal }), SmschiAbortError); assert.equal(calls, 1);
});

test('one overall deadline covers all GET attempts rather than resetting per attempt', async () => {
  const { SmschiClient, SmschiTimeoutError } = load(); let calls = 0;
  const c = new SmschiClient({ apiKey: 'smk_unit', maxRetries: 3, retryDelayMs: 0, timeoutMs: 35, fetch: async () => { calls++; await new Promise(r => setTimeout(r, 20)); throw new Error('temporary'); } });
  await assert.rejects(() => c.devices.list(), SmschiTimeoutError); assert(calls <= 2);
});


test('overflowing numeric Retry-After never permits an early retry', async () => {
  const { SmschiClient, SmschiApiError } = load();
  for (const delay of ['999999999999999999999', '9'.repeat(400)]) {
    let calls = 0;
    const c = new SmschiClient({ apiKey: 'smk_unit', maxRetries: 1, retryDelayMs: 0, timeoutMs: 1000,
      fetch: async () => ++calls === 1 ? new Response(JSON.stringify({ error: { code: 'RATE_LIMITED' } }), { status: 429, headers: { 'Retry-After': delay } }) : response(200) });
    await assert.rejects(() => c.sims.list(), e => e instanceof SmschiApiError && e.status === 429 && e.retryAfterMs === Number.MAX_SAFE_INTEGER);
    assert.equal(calls, 1);
  }
});
