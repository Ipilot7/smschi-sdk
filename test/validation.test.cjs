'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const load = () => require('../src/index.cjs');

test('constructor rejects missing/unsafe credentials and unsafe URL transports without exposing secrets', () => {
  const { SmschiClient } = load();
  for (const value of [undefined, null, {}, { apiKey: '' }, { apiKey: 'jwt_not_api_key' }, { apiKey: ' smk_unit' }, { apiKey: 'smk_a\nsecret' }]) assert.throws(() => new SmschiClient(value), TypeError);
  for (const url of ['http://example.com', 'ftp://smschi.uz', 'https://user:secret@example.com', 'https://smschi.uz?secret=1', 'https://smschi.uz/#x', 'https://smschi.uz/api/v1/api/v1']) assert.throws(() => new SmschiClient({ apiKey: 'smk_private_value', baseUrl: url }), TypeError);
  for (const url of ['https://smschi.uz/', 'https://example.com/gateway', 'http://localhost:1234', 'http://127.0.0.1:1234', 'http://[::1]:1234']) assert.doesNotThrow(() => new SmschiClient({ apiKey: 'smk_unit', baseUrl: url }));
  const c = new SmschiClient({ apiKey: 'smk_do_not_log' });
  assert(!JSON.stringify(c).includes('smk_do_not_log'));
});

test('bounded timeout/retry options and fetch type are validated', () => {
  const { SmschiClient } = load();
  for (const options of [{ timeoutMs: 0 }, { timeoutMs: Infinity }, { timeoutMs: '12' }, { maxRetries: -1 }, { maxRetries: 4 }, { maxRetries: 1.5 }, { retryDelayMs: -1 }, { retryDelayMs: Infinity }, { fetch: 17 }, { unexpected: true }]) assert.throws(() => new SmschiClient({ apiKey: 'smk_unit', ...options }), TypeError);
});

test('SMS validation rejects invalid input before fetching; original phone strings are not silently rewritten', async () => {
  const { SmschiClient } = load(); let requests = 0;
  const c = new SmschiClient({ apiKey: 'smk_unit', fetch: async () => { requests++; throw new Error('should not fetch'); } });
  for (const input of [null, {}, { to: 'bad', body: 'x' }, { to: '+998900000001', body: '' }, { to: '+998900000001', body: 'x'.repeat(1601) }, { to: ['+998900000001'], body: 'x' }, { to: '+998900000001', body: 'x', idempotencyKey: 'unsupported' }, { to: '+998900000001', body: 'x', from: 'bad' }, { to: '+998900000001', body: 'x', simId: '' }]) await assert.rejects(() => c.sms.send(input), TypeError);
  for (const input of [[], Array(1), Array(1001).fill({ to: '+998900000001', body: 'x' })]) await assert.rejects(() => c.sms.sendBatch(input), TypeError);
  for (const id of ['', '.', '..', null]) await assert.rejects(() => c.sms.get(id), TypeError);
  assert.equal(requests, 0);
});
