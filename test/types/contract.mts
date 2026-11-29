import {
  SmschiClient, SmschiApiError, SmschiNetworkError, SmschiTimeoutError,
  SmschiAbortError, SmschiProtocolError,
  type AcceptedMessage, type Message, type MessageStatus, type Sim, type Device,
  type Tariff, type SendSmsInput, type SendSmsResponse, type SmschiClientOptions,
} from '@smschi/sdk';

const options: SmschiClientOptions = {
  apiKey: 'PRIVATE_API_KEY_PLACEHOLDER', maxRetries: 3, timeoutMs: 15000,
  retryDelayMs: 250, baseUrl: 'http://127.0.0.1:8080/test', fetch: globalThis.fetch,
};
const client = new SmschiClient(options);
const input: SendSmsInput = { to: 'PRIVATE_PHONE_PLACEHOLDER', body: 'Тест', simId: null, deviceId: null, from: null };
const signal = new AbortController().signal;
const sent: Promise<SendSmsResponse> = client.sms.send(input, { timeoutMs: 1000, signal });
const batch: Promise<SendSmsResponse> = client.sms.sendBatch([input], { signal });
const wrapped: Promise<SendSmsResponse> = client.sms.send({ messages: [input] });
const message: Promise<Message> = client.sms.get('message-id', { signal });
const wait: Promise<Message> = client.sms.wait('message-id', { until: 'delivered', timeoutMs: 60000, pollIntervalMs: 1000, signal });
const sims: Promise<Sim[]> = client.sims.list({ signal });
const devices: Promise<Device[]> = client.devices.list({ timeoutMs: 1000 });
const tariffs: Promise<{ items: Tariff[] }> = client.tariffs.list();
const status: MessageStatus = 'dispatched';
new SmschiApiError({ status: 429, code: 'RATE_LIMITED' });
new SmschiApiError({ status: 503, code: 'UNAVAILABLE', details: { reason: 'fixture' }, retryAfterMs: null, rateLimit: { limit: 10, remaining: 0 } });
// @ts-expect-error The runtime constructor requires an object, not Error's string argument
new SmschiApiError('not-an-object');
// @ts-expect-error HTTP status is required
new SmschiApiError({ code: 'UNAVAILABLE' });
// @ts-expect-error HTTP status must be numeric
new SmschiApiError({ status: '503', code: 'UNAVAILABLE' });
function full(m: Message, accepted: AcceptedMessage, tariff: Tariff, sim: Sim, device: Device): void {
  const nullable: Array<string | null> = [m.simId, m.deviceId, m.simPhoneNumber, m.requestedSimId, m.requestedDeviceId, m.requestedFrom, m.apiKeyId, m.error, m.lastError, m.dispatchedAt, m.sentAt, m.deliveredAt, m.failedAt, accepted.simId, accepted.deviceId, sim.phoneNumber, sim.label];
  const counts: Array<number | null> = [m.attempts, m.parts, device.battery, sim.usage.hour, sim.usage.day, tariff.price, tariff.durationDays, tariff.includedSegments, tariff.maxPhones, tariff.overageRate, tariff.sortOrder];
  const source: 'dashboard' | 'api' | 'autoreply' = m.source;
  const labels: string[] = [m.body, m.createdAt, tariff.name.ru, tariff.description.uz, sim.carrier, sim.deviceName];
  void [nullable, counts, source, labels];
}
function errors(error: unknown): void {
  if (error instanceof SmschiApiError) {
    const status: number = error.status;
    const code: string = error.code;
    const delay: number | null = error.retryAfterMs;
    const limit: number | null = error.rateLimit.limit;
    const remaining: number | null = error.rateLimit.remaining;
    const sensitive: unknown = error.details;
    void [status, code, delay, limit, remaining, sensitive];
  }
  if (error instanceof SmschiNetworkError) { const code: 'NETWORK_ERROR' = error.code; void code; }
  if (error instanceof SmschiTimeoutError) { const code: 'TIMEOUT' = error.code; void code; }
  if (error instanceof SmschiAbortError) { const code: 'ABORTED' = error.code; void code; }
  if (error instanceof SmschiProtocolError) { const code: 'INVALID_RESPONSE' = error.code; void code; }
}
// @ts-expect-error API key is required
new SmschiClient();
// @ts-expect-error JWT authentication is not supported
new SmschiClient({ token: 'not-supported' });
// @ts-expect-error API key must be a string
new SmschiClient({ apiKey: 123 });
// @ts-expect-error SMS body must be a string
client.sms.send({ to: 'PRIVATE_PHONE_PLACEHOLDER', body: 123 });
// @ts-expect-error Input field is body, not text
client.sms.send({ to: 'PRIVATE_PHONE_PLACEHOLDER', text: 'Тест' });
// @ts-expect-error There is no idempotency-key option
client.sms.send(input, { idempotencyKey: 'not-supported' });
// @ts-expect-error Batch input is an array
client.sms.sendBatch({ messages: [input] });
// @ts-expect-error queued is not an allowed wait target
client.sms.wait('id', { until: 'queued' });
// @ts-expect-error No public wallet API
client.wallet.balance();
// @ts-expect-error No public webhook API
client.webhooks.list();
// @ts-expect-error No invented message status
const invalidStatus: MessageStatus = 'pending';
// @ts-expect-error Accepted response deliberately omits message body
sent.then(result => result.messages[0].body);
// @ts-expect-error Public SIM responses omit dashboard-only slotIndex
sims.then(result => result[0].slotIndex);
// @ts-expect-error Public device responses omit dashboard-only permissions
devices.then(result => result[0].permissions);
void [sent, batch, wrapped, message, wait, sims, devices, tariffs, status, full, errors, invalidStatus];
