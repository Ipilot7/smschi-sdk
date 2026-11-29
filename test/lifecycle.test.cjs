'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const load = () => require('../src/index.cjs');
const input = { to: '+998900000001', body: 'unit only' };

test('request deadline aborts an uncooperative injected fetch and does not repeat SMS', async () => {
  const { SmschiClient, SmschiTimeoutError } = load(); let calls = 0; let signal;
  const c = new SmschiClient({ apiKey: 'smk_unit', timeoutMs: 25, maxRetries: 3, fetch: async (url, init) => { calls++; signal = init.signal; return new Promise(() => {}); } });
  await assert.rejects(() => c.sms.send(input), e => { assert(e instanceof SmschiTimeoutError); assert.equal(e.code, 'TIMEOUT'); return true; });
  assert.equal(calls, 1); assert.equal(signal.aborted, true);
});

test('timeout covers response-body reading, not only receipt of HTTP headers', async () => {
  const { SmschiClient, SmschiTimeoutError } = load();
  const c = new SmschiClient({ apiKey: 'smk_unit', timeoutMs: 25, fetch: async () => ({ status: 200, headers: new Headers(), text: () => new Promise(() => {}) }) });
  await assert.rejects(() => c.sims.list(), SmschiTimeoutError);
});

test('pre-aborted caller makes no request and caller reason is not echoed', async () => {
  const { SmschiClient, SmschiAbortError } = load(); let calls = 0; const ac = new AbortController(); ac.abort('private key or SMS reason');
  const c = new SmschiClient({ apiKey: 'smk_unit', fetch: async () => { calls++; throw new Error('bad'); } });
  await assert.rejects(() => c.sms.send(input, { signal: ac.signal }), e => { assert(e instanceof SmschiAbortError); assert(!e.message.includes('private')); return true; });
  assert.equal(calls, 0);
});

test('mid-flight caller abort cancels native request signal', async () => {
  const { SmschiClient, SmschiAbortError } = load(); const ac = new AbortController(); let transportSignal;
  const c = new SmschiClient({ apiKey: 'smk_unit', fetch: async (url, init) => { transportSignal = init.signal; ac.abort('private'); return new Promise(() => {}); } });
  await assert.rejects(() => c.sms.send(input, { signal: ac.signal }), SmschiAbortError); assert(transportSignal.aborted);
});

test('transport errors are scrubbed and SMS writes are never automatically retried', async () => {
  const { SmschiClient, SmschiNetworkError } = load(); let calls = 0;
  const c = new SmschiClient({ apiKey: 'smk_private', maxRetries: 3, fetch: async () => { calls++; throw new Error('smk_private with private SMS'); } });
  await assert.rejects(() => c.sms.send(input), e => { assert(e instanceof SmschiNetworkError); assert.equal(e.code, 'NETWORK_ERROR'); assert(!e.message.includes('private')); assert(!JSON.stringify(e).includes('smk_private')); assert.equal(e.cause, undefined); return true; });
  assert.equal(calls, 1);
});

test('invalid per-request options are rejected before network I/O', async () => {
  const { SmschiClient } = load(); let calls = 0; const c = new SmschiClient({ apiKey: 'smk_unit', fetch: async () => { calls++; } });
  for (const options of [{ timeoutMs: 0 }, { signal: {} }, { retries: 9 }, null]) await assert.rejects(() => c.sims.list(options), TypeError);
  assert.equal(calls, 0);
});
