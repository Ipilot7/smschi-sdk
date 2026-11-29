'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { SmschiClient, SmschiProtocolError } = require('../src/index.cjs');
const { message, tariff, sim } = require('./fixtures.cjs');
const client = value => new SmschiClient({ apiKey: 'smk_unit', fetch: async () => new Response(JSON.stringify(value)) });

test('Message rejects every missing required field and invalid required field type', async () => {
  assert.deepEqual(await client(message).sms.get(message.id), message);
  const invalid = { id: 1, to: 1, status: 'unknown', simId: 1, deviceId: 1, body: null,
    source: 'unknown', simPhoneNumber: 1, requestedSimId: 1, requestedDeviceId: 1,
    requestedFrom: 1, apiKeyId: 1, attempts: -1, error: 1, lastError: 1, parts: -1,
    createdAt: null, dispatchedAt: 1, sentAt: 1, deliveredAt: 1, failedAt: 1 };
  for (const key of Object.keys(message)) {
    const missing = { ...message }; delete missing[key];
    await assert.rejects(() => client(missing).sms.get(message.id), SmschiProtocolError, 'missing ' + key);
    await assert.rejects(() => client({ ...message, [key]: invalid[key] }).sms.get(message.id), SmschiProtocolError, 'invalid ' + key);
  }
  for (const source of ['dashboard', 'api', 'autoreply']) {
    const full = { ...message, source, attempts: 2, parts: 1 };
    for (const key of ['simId','deviceId','simPhoneNumber','requestedSimId','requestedDeviceId','requestedFrom','apiKeyId','error','lastError','dispatchedAt','sentAt','deliveredAt','failedAt']) full[key] = 'text';
    assert.deepEqual(await client(full).sms.get(message.id), full);
  }
});

test('Tariff rejects every missing required field and invalid required field type', async () => {
  assert.deepEqual(await client({ items: [tariff] }).tariffs.list(), { items: [tariff] });
  const invalid = { id: 1, code: null, name: null, description: null, price: -1, durationDays: -1,
    includedSegments: -1, maxPhones: 0, overageRate: -1, sortOrder: '0', isTrial: 1, isPayg: 1 };
  for (const key of Object.keys(tariff)) {
    const missing = { ...tariff }; delete missing[key];
    await assert.rejects(() => client({ items: [missing] }).tariffs.list(), SmschiProtocolError, 'missing ' + key);
    await assert.rejects(() => client({ items: [{ ...tariff, [key]: invalid[key] }] }).tariffs.list(), SmschiProtocolError, 'invalid ' + key);
  }
  for (const key of ['name','description']) for (const lang of ['uz','ru']) {
    for (const value of [undefined, null, 1]) {
      await assert.rejects(() => client({ items: [{ ...tariff, [key]: { ...tariff[key], [lang]: value } }] }).tariffs.list(), SmschiProtocolError);
    }
  }
});

test('Sim carrier is a required string including nested device SIMs', async () => {
  assert.deepEqual(await client([sim]).sims.list(), [sim]);
  for (const carrier of [null, undefined, 1]) {
    const bad = { ...sim, carrier };
    await assert.rejects(() => client([bad]).sims.list(), SmschiProtocolError);
    await assert.rejects(() => client([{ id: 'd-1', name: 'Unit', status: 'online', battery: null, sims: [bad] }]).devices.list(), SmschiProtocolError);
  }
});
