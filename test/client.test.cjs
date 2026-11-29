'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const source = '../src/index.cjs';
const accepted = { id: 'm-1', to: '+998900000001', status: 'queued', simId: null, deviceId: null };
const reply = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...headers } });

test('single SMS uses the actual v1 path, API key header, unchanged input and returns queued receipt', async () => {
  const { SmschiClient } = require(source);
  const calls = [];
  const input = { to: '+998 (90) 000-00-01', body: 'Тест 4821', simId: null };
  const client = new SmschiClient({ apiKey: 'smk_unit_only', fetch: async (url, init) => {
    calls.push({ url: String(url), init });
    return reply({ messages: [accepted] }, 202);
  } });
  assert.deepEqual(await client.sms.send(input), { messages: [accepted] });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://smschi.uz/api/v1/sms');
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(new Headers(calls[0].init.headers).get('X-API-Key'), 'smk_unit_only');
  assert.deepEqual(JSON.parse(calls[0].init.body), input);
  assert.equal(calls[0].init.redirect, 'error');
});

test('batch is exactly one POST with the documented messages wrapper', async () => {
  const { SmschiClient } = require(source);
  const inputs = [{ to: '+998900000001', body: 'One' }, { to: '+998900000002', body: 'Two', deviceId: 'd-1' }];
  const calls = [];
  const client = new SmschiClient({ apiKey: 'smk_unit_only', fetch: async (u, init) => { calls.push(init); return reply({ messages: [accepted, { ...accepted, id: 'm-2', to: inputs[1].to }] }, 202); } });
  const result = await client.sms.sendBatch(inputs);
  assert.equal(result.messages.length, 2);
  assert.equal(calls.length, 1);
  assert.deepEqual(JSON.parse(calls[0].body), { messages: inputs });
});

test('public methods map to existing API routes and escape message identifiers', async () => {
  const { SmschiClient } = require(source);
  const calls = [];
  const client = new SmschiClient({ apiKey: 'smk_unit_only', baseUrl: 'http://127.0.0.1:1234', fetch: async (url, init) => {
    calls.push(String(url)); assert.equal(init.method, 'GET');
    return reply(String(url).includes('/sms/') ? { ...require('./fixtures.cjs').message, id: 'a/b?x', body: 'One' } : String(url).endsWith('/tariffs') ? { items: [] } : []);
  } });
  assert.equal((await client.sms.get('a/b?x')).id, 'a/b?x');
  assert.deepEqual(await client.devices.list(), []);
  assert.deepEqual(await client.sims.list(), []);
  assert.deepEqual(await client.tariffs.list(), { items: [] });
  assert.deepEqual(calls, ['http://127.0.0.1:1234/api/v1/sms/a%2Fb%3Fx', 'http://127.0.0.1:1234/api/v1/devices', 'http://127.0.0.1:1234/api/v1/sims', 'http://127.0.0.1:1234/api/v1/tariffs']);
});
