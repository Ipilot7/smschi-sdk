'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const load = () => require('../src/index.cjs');
const json = (value, status = 200, headers = {}) => new Response(JSON.stringify(value), { status, headers });

test('API errors retain status/code/details and rate-limit metadata without echoing server messages or keys', async () => {
  const { SmschiClient, SmschiApiError } = load();
  const c = new SmschiClient({ apiKey: 'smk_private_key', fetch: async () => json({ error: { code: 'NO_SMS_QUOTA', message: 'secret SMS body smk_private_key', details: { pendingOverage: 19, shortfall: 10 } } }, 402, { 'X-RateLimit-Limit': '60', 'X-RateLimit-Remaining': '59' }) });
  await assert.rejects(() => c.sms.send({ to: '+998900000001', body: 'secret SMS body' }), e => {
    assert(e instanceof SmschiApiError); assert.equal(e.status, 402); assert.equal(e.code, 'NO_SMS_QUOTA');
    assert.deepEqual(e.details, { pendingOverage: 19, shortfall: 10 });
    assert.deepEqual(e.rateLimit, { limit: 60, remaining: 59 });
    assert(!e.message.includes('secret')); assert(!e.stack.includes('smk_private_key')); return true;
  });
});

test('429 exposes actual Retry-After milliseconds and invalid metadata is null', async () => {
  const { SmschiClient } = load();
  const c = new SmschiClient({ apiKey: 'smk_unit', fetch: async () => json({ error: { code: 'RATE_LIMITED', message: 'Limited' } }, 429, { 'Retry-After': '2', 'X-RateLimit-Limit': 'n/a', 'X-RateLimit-Remaining': '-1' }) });
  await assert.rejects(() => c.devices.list(), e => { assert.equal(e.retryAfterMs, 2000); assert.deepEqual(e.rateLimit, { limit: null, remaining: null }); return true; });
});

test('non-JSON success, malformed JSON, wrong success envelope and redirect responses fail closed', async () => {
  const { SmschiClient, SmschiProtocolError } = load();
  for (const response of [new Response('<html>secret</html>'), new Response('{bad'), json({ ok: true }), json({ messages: [] }), new Response('', { status: 302, headers: { Location: 'https://other.example/' } })]) {
    const c = new SmschiClient({ apiKey: 'smk_unit', fetch: async () => response });
    await assert.rejects(() => c.sms.send({ to: '+998900000001', body: 'private' }), e => { assert(e instanceof SmschiProtocolError); assert.equal(e.code, 'INVALID_RESPONSE'); assert(!e.message.includes('secret')); return true; });
  }
});

test('HTML error bodies are safe API errors, not misleading successful responses', async () => {
  const { SmschiClient, SmschiApiError } = load();
  const c = new SmschiClient({ apiKey: 'smk_unit', fetch: async () => new Response('<html>upstream private details</html>', { status: 502 }) });
  await assert.rejects(() => c.sims.list(), e => { assert(e instanceof SmschiApiError); assert.equal(e.status, 502); assert.equal(e.code, 'HTTP_502'); assert(!e.message.includes('private')); return true; });
});
