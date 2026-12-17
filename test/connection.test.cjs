'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {SmschiClient, SmschiApiError} = require('..');

test('healthCheck accepts a versioned URL and checks the key even without SIMs', async () => {
  const calls = [];
  const client = new SmschiClient({apiKey: 'smk_test', baseUrl: 'https://example.org/p/api/v1///',
    fetch: async (url, options) => {
      calls.push({url, ...options});
      return new Response('[]');
    }});
  assert.equal(await client.healthCheck(), true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://example.org/p/api/v1/sims');
  assert.equal(calls[0].method, 'GET');
  assert.equal(calls[0].headers['X-API-Key'], 'smk_test');
  assert.match(calls[0].headers['User-Agent'], /^SMSchi-Node\//);
});

test('Cloudflare rejection surfaces as a typed error', async () => {
  const client = new SmschiClient({apiKey: 'smk_test',
    fetch: async () => new Response('error code: 1010\n', {status: 403})});
  await assert.rejects(client.healthCheck(), e =>
    e instanceof SmschiApiError && e.status === 403 && e.code === 'CLOUDFLARE_1010');
});
