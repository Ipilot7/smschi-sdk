import sdk = require('@smschi/sdk');
import type { Message, SendSmsResponse, Sim, Device, Tariff } from '@smschi/sdk';
const client = new sdk.SmschiClient({ apiKey: 'PRIVATE_API_KEY_PLACEHOLDER' });
const sent: Promise<SendSmsResponse> = client.sms.send({ to: 'PRIVATE_PHONE_PLACEHOLDER', body: 'Тест' });
const batch: Promise<SendSmsResponse> = client.sms.sendBatch([{ to: 'PRIVATE_PHONE_PLACEHOLDER', body: 'Тест' }]);
const found: Promise<Message> = client.sms.get('message-id');
const waited: Promise<Message> = client.sms.wait('message-id');
const sims: Promise<Sim[]> = client.sims.list();
const devices: Promise<Device[]> = client.devices.list();
const tariffs: Promise<{ items: Tariff[] }> = client.tariffs.list();
const errors: Array<new (...args: never[]) => Error> = [sdk.SmschiApiError, sdk.SmschiNetworkError, sdk.SmschiTimeoutError, sdk.SmschiAbortError, sdk.SmschiProtocolError];
// @ts-expect-error No default callable export
sdk({ apiKey: 'PRIVATE_API_KEY_PLACEHOLDER' });
// @ts-expect-error No bearer authentication
new sdk.SmschiClient({ bearerToken: 'not-supported' });
// @ts-expect-error Delivery target must be sent or delivered
client.sms.wait('id', { until: 'success' });
void [sent, batch, found, waited, sims, devices, tariffs, errors];
