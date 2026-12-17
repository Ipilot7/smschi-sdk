'use strict';
const MAX_TIMER = 2_147_483_647;
function record(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) throw new TypeError(label + ' must be a plain object');
}
function keys(value, allowed, label) {
  record(value, label);
  if (Reflect.ownKeys(value).some(k => typeof k !== 'string' || !allowed.includes(k))) throw new TypeError(label + ' has unsupported fields');
}
function integer(value, min, max, label) {
  if (!Number.isSafeInteger(value) || value < min || value > max) throw new TypeError(label + ' is outside the supported range');
  return value;
}
function phone(value) { return typeof value === 'string' && /^\+?[0-9]{7,15}$/.test(value.replace(/[\s\-().]/g, '')); }
function message(input) {
  keys(input, ['to','body','simId','deviceId','from'], 'SMS input');
  if (!phone(input.to) || typeof input.body !== 'string' || input.body.length < 1 || input.body.length > 1600) throw new TypeError('SMS requires a valid phone and body of 1..1600 UTF-16 code units');
  for (const key of ['simId','deviceId']) if (input[key] !== undefined && input[key] !== null && (typeof input[key] !== 'string' || !input[key].length)) throw new TypeError('Invalid routing identifier');
  if (input.from !== undefined && input.from !== null && !phone(input.from)) throw new TypeError('Invalid sender phone');
  return { ...input };
}
function identifier(id) {
  if (typeof id !== 'string' || !id.length || id === '.' || id === '..') throw new TypeError('A nonempty message identifier is required');
  return encodeURIComponent(id);
}
function base(value) {
  if (typeof value !== 'string' || value.trim() !== value) throw new TypeError('baseUrl must be an absolute service URL');
  let url; try { url = new URL(value); } catch { throw new TypeError('Invalid baseUrl'); }
  const loopback = ['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) || url.username || url.password || url.search || url.hash) throw new TypeError('baseUrl requires HTTPS (HTTP is allowed only on loopback), without credentials, query or fragment');
  const path = url.pathname.replace(/\/+$/, '').replace(/\/api\/v1$/, '').replace(/\/+$/, '');
  if (path.endsWith('/api/v1')) throw new TypeError('Repeated /api/v1 in baseUrl');
  return url.origin + path;
}
class SmschiApiError extends Error {
  constructor({ status, code, details, retryAfterMs = null, rateLimit = { limit: null, remaining: null } }) {
    super('SMSchi API error: ' + code + ' (HTTP ' + status + ')');
    this.name = 'SmschiApiError'; Object.assign(this, { status, code, details, retryAfterMs, rateLimit });
  }
}
class SmschiProtocolError extends Error {
  constructor() { super('SMSchi returned an invalid or unexpected response'); this.name = 'SmschiProtocolError'; this.code = 'INVALID_RESPONSE'; }
}
class SmschiNetworkError extends Error { constructor() { super('Network request failed; the outcome of an SMS submission may be unknown'); this.name = 'SmschiNetworkError'; this.code = 'NETWORK_ERROR'; } }
class SmschiTimeoutError extends Error { constructor() { super('SMSchi operation timed out; this does not cancel a queued SMS'); this.name = 'SmschiTimeoutError'; this.code = 'TIMEOUT'; } }
class SmschiAbortError extends Error { constructor() { super('SMSchi operation was aborted; this does not cancel a queued SMS'); this.name = 'SmschiAbortError'; this.code = 'ABORTED'; } }
function requestOptions(value, defaultTimeout) {
  const options = value === undefined ? {} : value;
  keys(options, ['timeoutMs','signal'], 'Request options');
  const timeoutMs = integer(options.timeoutMs === undefined ? defaultTimeout : options.timeoutMs, 1, MAX_TIMER, 'timeoutMs');
  const signal = options.signal;
  if (signal !== undefined && (!signal || typeof signal.aborted !== 'boolean' || typeof signal.addEventListener !== 'function' || typeof signal.removeEventListener !== 'function')) throw new TypeError('signal must be an AbortSignal');
  return { timeoutMs, signal };
}
async function withDeadline(work, timeoutMs, signal) {
  if (signal?.aborted) throw new SmschiAbortError();
  const controller = new AbortController(); let timer; let onAbort;
  const cancelled = new Promise((resolve, reject) => {
    onAbort = () => { controller.abort(); reject(new SmschiAbortError()); };
    signal?.addEventListener('abort', onAbort, { once: true });
    timer = setTimeout(() => { controller.abort(); reject(new SmschiTimeoutError()); }, timeoutMs);
  });
  try { return await Promise.race([Promise.resolve().then(() => work(controller.signal)), cancelled]); }
  finally { clearTimeout(timer); signal?.removeEventListener('abort', onAbort); }
}
function pause(ms, signal) {
  if (signal?.aborted) return Promise.reject(new SmschiAbortError());
  return new Promise((resolve, reject) => {
    const onAbort = () => { clearTimeout(timer); signal.removeEventListener('abort', onAbort); reject(new SmschiAbortError()); };
    const timer = setTimeout(() => { signal?.removeEventListener('abort', onAbort); resolve(); }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}
function headerInteger(value) { return typeof value === 'string' && /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : null; }
function retryAfter(value) {
  if (!value) return null;
  if (/^\d+(?:\.\d+)?$/.test(value)) { const n = Number(value) * 1000; return n >= Number.MAX_SAFE_INTEGER ? Number.MAX_SAFE_INTEGER : Math.ceil(n); }
  const date = Date.parse(value); return Number.isFinite(date) ? Math.max(0, date - Date.now()) : null;
}
const STATUSES = ['queued','dispatched','sent','delivered','failed'];
function object(value) { return !!value && typeof value === 'object' && !Array.isArray(value); }
function receipt(value) { return object(value) && typeof value.id === 'string' && !!value.id && typeof value.to === 'string' && STATUSES.includes(value.status) && (value.simId === null || typeof value.simId === 'string') && (value.deviceId === null || typeof value.deviceId === 'string'); }
function text(value) { return typeof value === 'string'; }
function nullableText(value) { return value === null || text(value); }
function count(value) { return Number.isSafeInteger(value) && value >= 0; }
function fullMessage(value) {
  return receipt(value) && text(value.body) && ['dashboard','api','autoreply'].includes(value.source)
    && ['simPhoneNumber','requestedSimId','requestedDeviceId','requestedFrom','apiKeyId','error','lastError','dispatchedAt','sentAt','deliveredAt','failedAt'].every(k => nullableText(value[k]))
    && count(value.attempts) && (value.parts === null || count(value.parts)) && text(value.createdAt);
}
function sim(value) {
  return object(value) && text(value.id) && !!value.id && text(value.deviceId) && text(value.deviceName) && nullableText(value.phoneNumber) && text(value.carrier) && nullableText(value.label)
    && ['online','enabled','available'].every(k => typeof value[k] === 'boolean') && count(value.hourlyLimit) && count(value.dailyLimit) && object(value.usage) && count(value.usage.hour) && count(value.usage.day);
}
function device(value) { return object(value) && text(value.id) && !!value.id && text(value.name) && ['online','offline'].includes(value.status) && (value.battery === null || (count(value.battery) && value.battery <= 100)) && Array.isArray(value.sims) && value.sims.every(sim); }
function tariff(value) {
  return object(value) && text(value.id) && !!value.id && text(value.code) && object(value.name) && text(value.name.ru) && text(value.name.uz)
    && object(value.description) && text(value.description.ru) && text(value.description.uz) && Number.isSafeInteger(value.sortOrder)
    && ['price','durationDays','includedSegments','maxPhones','overageRate'].every(k => count(value[k])) && value.maxPhones >= 1 && typeof value.isTrial === 'boolean' && typeof value.isPayg === 'boolean';
}
function success(data, method, path, input) {
  let valid;
  if (method === 'POST') {
    const n = input.messages ? input.messages.length : 1;
    valid = object(data) && Array.isArray(data.messages) && data.messages.length === n && data.messages.every(receipt) && new Set(data.messages.map(m => m.id)).size === n;
  } else if (path.startsWith('/sms/')) valid = fullMessage(data) && data.id === decodeURIComponent(path.slice(5));
  else if (path === '/tariffs') valid = object(data) && Array.isArray(data.items) && data.items.every(tariff);
  else if (path === '/sims') valid = Array.isArray(data) && data.every(sim);
  else valid = Array.isArray(data) && data.every(device);
  if (!valid) throw new SmschiProtocolError();
  return data;
}
async function readBounded(response) {
  const limit = 1024 * 1024;
  if (typeof response.body?.getReader !== 'function') {
    let value; try { value = await response.text(); } catch { throw new SmschiNetworkError(); }
    if (typeof value !== 'string' || new TextEncoder().encode(value).byteLength > limit) throw new SmschiProtocolError();
    return value;
  }
  const reader = response.body.getReader(); const chunks = []; let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!(value instanceof Uint8Array)) throw new SmschiProtocolError();
      size += value.byteLength;
      if (size > limit) { reader.cancel().catch(() => {}); throw new SmschiProtocolError(); }
      chunks.push(value);
    }
  } catch (error) { if (error instanceof SmschiProtocolError) throw error; throw new SmschiNetworkError(); }
  finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { throw new SmschiProtocolError(); }
}
async function parseResponse(response, method, path, input) {
  if (!response || !Number.isInteger(response.status) || typeof response.text !== 'function' || typeof response.headers?.get !== 'function' || (response.status >= 300 && response.status < 400)) throw new SmschiProtocolError();
  const rawText = await readBounded(response);
  let data; try { data = JSON.parse(rawText); } catch { if (response.status >= 200 && response.status < 300) throw new SmschiProtocolError(); }
  if (response.status < 200 || response.status >= 300) {
    const raw = object(data) && object(data.error) ? data.error : {};
    const code = typeof raw.code === 'string' && /^[A-Z][A-Z0-9_]{0,63}$/.test(raw.code) ? raw.code :
      response.status === 403 && rawText.trim() === 'error code: 1010' ? 'CLOUDFLARE_1010' : 'HTTP_' + response.status;
    throw new SmschiApiError({ status: response.status, code, details: object(raw.details) ? raw.details : undefined,
      retryAfterMs: retryAfter(response.headers.get('Retry-After')),
      rateLimit: { limit: headerInteger(response.headers.get('X-RateLimit-Limit')), remaining: headerInteger(response.headers.get('X-RateLimit-Remaining')) } });
  }
  return success(data, method, path, input);
}
class SmschiClient {
  #apiKey; #fetch; #baseUrl; #timeoutMs; #maxRetries; #retryDelayMs;
  constructor(options) {
    keys(options, ['apiKey','baseUrl','timeoutMs','maxRetries','retryDelayMs','fetch'], 'SDK options');
    if (typeof options.apiKey !== 'string' || !/^smk_[\x21-\x7e]+$/.test(options.apiKey)) throw new TypeError('A valid smk_ API key is required');
    if (options.fetch !== undefined && typeof options.fetch !== 'function') throw new TypeError('fetch must be a function');
    if (options.fetch === undefined && typeof globalThis.fetch !== 'function') throw new TypeError('A fetch implementation is required');
    this.#apiKey = options.apiKey;
    this.#fetch = options.fetch || globalThis.fetch.bind(globalThis);
    this.#baseUrl = base(options.baseUrl === undefined ? 'https://smschi.uz' : options.baseUrl);
    this.#timeoutMs = integer(options.timeoutMs === undefined ? 15000 : options.timeoutMs, 1, MAX_TIMER, 'timeoutMs');
    this.#maxRetries = integer(options.maxRetries === undefined ? 0 : options.maxRetries, 0, 3, 'maxRetries');
    this.#retryDelayMs = integer(options.retryDelayMs === undefined ? 250 : options.retryDelayMs, 0, 60000, 'retryDelayMs');
    this.sms = Object.freeze({
      send: async (input, options) => {
        if (object(input) && Object.hasOwn(input, 'messages')) {
          keys(input, ['messages'], 'Batch input');
          return this.sms.sendBatch(input.messages, options);
        }
        return this.#request('POST', '/sms', message(input), options);
      },
      sendBatch: async (messages, options) => {
        if (!Array.isArray(messages) || messages.length < 1 || messages.length > 1000) throw new TypeError('Batch must contain 1..1000 messages');
        return this.#request('POST', '/sms', { messages: Array.from(messages, message) }, options);
      },
      get: async (id, options) => this.#request('GET', '/sms/' + identifier(id), undefined, options),
      wait: async (id, options) => this.#wait(id, options),
    });
    this.devices = Object.freeze({ list: (options) => this.#request('GET', '/devices', undefined, options) });
    this.sims = Object.freeze({ list: (options) => this.#request('GET', '/sims', undefined, options) });
    this.tariffs = Object.freeze({ list: (options) => this.#request('GET', '/tariffs', undefined, options) });
  }
  async healthCheck(options) {
    await this.sims.list(options);
    return true;
  }
  async #wait(id, value) {
    const path = '/sms/' + identifier(id);
    const options = value === undefined ? {} : value;
    keys(options, ['until','pollIntervalMs','timeoutMs','signal'], 'Wait options');
    const until = options.until === undefined ? 'sent' : options.until;
    if (!['sent','delivered'].includes(until)) throw new TypeError('until must be sent or delivered');
    const interval = integer(options.pollIntervalMs === undefined ? 3000 : options.pollIntervalMs, 1, MAX_TIMER, 'pollIntervalMs');
    const { timeoutMs, signal } = requestOptions({ timeoutMs: options.timeoutMs === undefined ? 60000 : options.timeoutMs, signal: options.signal }, 60000);
    const deadline = performance.now() + timeoutMs;
    return withDeadline(async pollingSignal => {
      for (;;) {
        if (pollingSignal.aborted) throw new SmschiAbortError();
        const remaining = Math.ceil(deadline - performance.now());
        if (remaining <= 0) throw new SmschiTimeoutError();
        const result = await this.#request('GET', path, undefined, { timeoutMs: Math.min(this.#timeoutMs, remaining), signal: pollingSignal });
        if (performance.now() >= deadline) throw new SmschiTimeoutError();
        if (result.status === 'failed' || result.status === 'delivered' || (until === 'sent' && result.status === 'sent')) return result;
        await pause(interval, pollingSignal);
      }
    }, timeoutMs, signal);
  }
  async #request(method, path, input, options) {
    const { timeoutMs, signal } = requestOptions(options, this.#timeoutMs);
    const deadline = performance.now() + timeoutMs;
    return withDeadline(async transportSignal => {
      const headers = { Accept: 'application/json', 'User-Agent': 'SMSchi-Node/0.1.2' };
      if (path !== '/tariffs') headers['X-API-Key'] = this.#apiKey;
      if (method === 'POST') headers['Content-Type'] = 'application/json';
      for (let attempt = 0; ; attempt++) {
        if (performance.now() >= deadline) throw new SmschiTimeoutError();
        if (transportSignal.aborted) throw new SmschiAbortError();
        try {
          let response;
          try { response = await this.#fetch(this.#baseUrl + '/api/v1' + path, {
            method, redirect: 'error', headers, body: input === undefined ? undefined : JSON.stringify(input), signal: transportSignal,
          }); } catch { throw new SmschiNetworkError(); }
          const result = await parseResponse(response, method, path, input);
          if (performance.now() >= deadline) throw new SmschiTimeoutError();
          return result;
        } catch (error) {
          const transient = error instanceof SmschiNetworkError || (error instanceof SmschiApiError && [429,500,502,503,504].includes(error.status));
          if (method !== 'GET' || !transient || attempt >= this.#maxRetries) throw error;
          if (transportSignal.aborted) throw new SmschiAbortError();
          const remaining = deadline - performance.now();
          if (remaining <= 0) throw new SmschiTimeoutError();
          const delay = Math.max(this.#retryDelayMs * 2 ** attempt, error.retryAfterMs ?? 0);
          if (delay > 60000 || delay >= remaining) throw error;
          await pause(delay, transportSignal);
        }
      }
    }, timeoutMs, signal);
  }
}
module.exports = { SmschiClient, SmschiApiError, SmschiProtocolError, SmschiNetworkError, SmschiTimeoutError, SmschiAbortError };
