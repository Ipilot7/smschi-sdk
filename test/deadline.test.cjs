'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { SmschiClient, SmschiTimeoutError } = require('../src/index.cjs');
const { message } = require('./fixtures.cjs');
const block = ms => { const end = performance.now() + ms; while (performance.now() < end) {} };

test('successful synchronous fetch completion after the monotonic deadline rejects', async () => {
  let calls = 0; let signal;
  const c = new SmschiClient({ apiKey: 'smk_unit', timeoutMs: 5, maxRetries: 3, fetch: async (url, init) => {
    calls++; signal = init.signal; block(30); return new Response('[]');
  } });
  await assert.rejects(() => c.sims.list(), SmschiTimeoutError);
  assert.equal(calls, 1);
});

test('successful synchronous response processing after the monotonic deadline rejects', async () => {
  const c = new SmschiClient({ apiKey: 'smk_unit', timeoutMs: 5, fetch: async () => ({
    status: 200, headers: new Headers(), text: async () => { block(30); return '[]'; },
  }) });
  await assert.rejects(() => c.devices.list(), SmschiTimeoutError);
});

test('wait rejects overdue synchronous terminal statuses rather than accepting success', async () => {
  for (const status of ['sent', 'delivered', 'failed']) {
    let calls = 0;
    const c = new SmschiClient({ apiKey: 'smk_unit', timeoutMs: 1000, fetch: async () => {
      calls++; block(30); return new Response(JSON.stringify({ ...message, status }));
    } });
    await assert.rejects(() => c.sms.wait(message.id, { timeoutMs: 5, pollIntervalMs: 1 }), SmschiTimeoutError);
    assert.equal(calls, 1);
  }
});

test('wait deadline includes polling pauses and does not start another GET after expiry', async () => {
  let calls = 0;
  const c = new SmschiClient({ apiKey: 'smk_unit', fetch: async () => {
    calls++; return new Response(JSON.stringify(message));
  } });
  await assert.rejects(() => c.sms.wait(message.id, { timeoutMs: 50, pollIntervalMs: 100 }), SmschiTimeoutError);
  assert.equal(calls, 1);
});
