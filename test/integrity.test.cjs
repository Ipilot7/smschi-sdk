'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const load = () => require('../src/index.cjs');
const msg = require('./fixtures.cjs').message;

test('wrong message identity, malformed list items and invalid tariff records fail closed', async () => {
  const { SmschiClient, SmschiProtocolError } = load();
  for (const [resource, result] of [['get', { ...msg, id: 'someone-else' }], ['devices', [3]], ['sims', [{ id: 's-1' }]], ['tariffs', { items: [{ price: -1 }] }]]) {
    const c = new SmschiClient({ apiKey: 'smk_unit', fetch: async () => new Response(JSON.stringify(result)) });
    await assert.rejects(() => resource === 'get' ? c.sms.get('m-1') : c[resource].list(), SmschiProtocolError);
  }
});

test('batch success cannot silently coalesce IDs or return only a partial receipt', async () => {
  const { SmschiClient, SmschiProtocolError } = load();
  for (const messages of [[msg], [msg, msg]]) {
    const c = new SmschiClient({ apiKey: 'smk_unit', fetch: async () => new Response(JSON.stringify({ messages }), { status: 202 }) });
    await assert.rejects(() => c.sms.sendBatch([{ to: msg.to, body: 'one' }, { to: msg.to, body: 'two' }]), SmschiProtocolError);
  }
});

test('oversized response is rejected and its stream is cancelled rather than accumulated indefinitely', async () => {
  const { SmschiClient, SmschiProtocolError } = load(); let cancelled = false; let chunks = 0;
  const stream = new ReadableStream({ pull(controller) { if (chunks++ < 3) controller.enqueue(new Uint8Array(600000).fill(32)); else controller.close(); }, cancel() { cancelled = true; } });
  const c = new SmschiClient({ apiKey: 'smk_unit', timeoutMs: 1000, fetch: async () => new Response(stream) });
  await assert.rejects(() => c.sims.list(), SmschiProtocolError); assert(cancelled);
});

test('broken response-body transport uses scrubbed network error, not raw upstream exception', async () => {
  const { SmschiClient, SmschiNetworkError } = load();
  const c = new SmschiClient({ apiKey: 'smk_unit', fetch: async () => ({ status: 200, headers: new Headers(), text: async () => { throw new Error('smk_private_body'); } }) });
  await assert.rejects(() => c.devices.list(), e => { assert(e instanceof SmschiNetworkError); assert(!e.message.includes('smk_private_body')); return true; });
});
