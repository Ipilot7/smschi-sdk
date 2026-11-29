'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const load = () => require('../src/index.cjs');
const msg = status => ({ ...require('./fixtures.cjs').message, status });

test('wait polls queued/dispatched to sent without resending any SMS', async () => {
  const { SmschiClient } = load(); let calls = 0; const statuses = ['queued','dispatched','sent'];
  const c = new SmschiClient({ apiKey: 'smk_unit', fetch: async (url, init) => { assert.equal(init.method, 'GET'); return new Response(JSON.stringify(msg(statuses[calls++]))); } });
  assert.equal((await c.sms.wait('m-1', { pollIntervalMs: 1, timeoutMs: 200 })).status, 'sent'); assert.equal(calls, 3);
});

test('until delivered does not confuse a sent receipt with delivery and returns failed as a terminal result', async () => {
  const { SmschiClient } = load(); let calls = 0;
  const c = new SmschiClient({ apiKey: 'smk_unit', fetch: async () => new Response(JSON.stringify(msg(++calls === 1 ? 'sent' : 'delivered'))) });
  assert.equal((await c.sms.wait('m-1', { until: 'delivered', pollIntervalMs: 1, timeoutMs: 200 })).status, 'delivered'); assert.equal(calls, 2);
  const f = new SmschiClient({ apiKey: 'smk_unit', fetch: async () => new Response(JSON.stringify(msg('failed'))) });
  assert.equal((await f.sms.wait('m-1')).status, 'failed');
});

test('wait deadline interrupts an unresponsive GET rather than waiting for client request timeout', async () => {
  const { SmschiClient, SmschiTimeoutError } = load(); let signal;
  const c = new SmschiClient({ apiKey: 'smk_unit', timeoutMs: 15000, fetch: async (u, init) => { signal = init.signal; return new Promise(() => {}); } });
  await assert.rejects(() => c.sms.wait('m-1', { timeoutMs: 25, pollIntervalMs: 1 }), SmschiTimeoutError); assert(signal.aborted);
});

test('wait cancellation interrupts polling sleep and does not enqueue a replacement', async () => {
  const { SmschiClient, SmschiAbortError } = load(); const ac = new AbortController(); let calls = 0;
  const c = new SmschiClient({ apiKey: 'smk_unit', fetch: async () => { calls++; setImmediate(() => ac.abort()); return new Response(JSON.stringify(msg('queued'))); } });
  await assert.rejects(() => c.sms.wait('m-1', { signal: ac.signal, pollIntervalMs: 100 }), SmschiAbortError); assert.equal(calls, 1);
});

test('invalid wait parameters fail before fetching', async () => {
  const { SmschiClient } = load(); let calls = 0; const c = new SmschiClient({ apiKey: 'smk_unit', fetch: async () => { calls++; } });
  for (const opts of [{ until: 'read' }, { pollIntervalMs: 0 }, { timeoutMs: 0 }, { unknown: 1 }, null]) await assert.rejects(() => c.sms.wait('m-1', opts), TypeError);
  assert.equal(calls, 0);
});
