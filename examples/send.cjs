'use strict';
const { SmschiClient, SmschiApiError, SmschiNetworkError, SmschiTimeoutError, SmschiAbortError, SmschiProtocolError } = require('@smschi/sdk');

// This example sends a real SMS only with explicit --send consent.
async function main() {
  if (!process.argv.includes('--send')) {
    throw new Error('No request made. Add --send only after configuring private test credentials.');
  }
  const apiKey = process.env.SMSCHI_API_KEY;
  const to = process.env.SMSCHI_TO;
  if (!apiKey || !to || apiKey.includes('PLACEHOLDER') || to.includes('PLACEHOLDER')) {
    throw new Error('Set private SMSCHI_API_KEY and SMSCHI_TO; do not use placeholders.');
  }
  const client = new SmschiClient({ apiKey, maxRetries: 0 });
  const result = await client.sms.send({ to, body: 'Тест интеграции SMSchi' });
  const accepted = result.messages[0];
  // Keep the id for reconciliation if later polling fails. Never log phone/body/key.
  console.log({ id: accepted.id, status: accepted.status });
  const message = await client.sms.wait(accepted.id, {
    until: 'sent', timeoutMs: 60000, pollIntervalMs: 1000,
    signal: AbortSignal.timeout(65000),
  });
  console.log({ id: message.id, status: message.status });
  if (message.status === 'failed') process.exitCode = 1;
}

main().catch(error => {
  if (error instanceof SmschiApiError) {
    // details can contain sensitive data. Never log error or error.details wholesale.
    console.error({ status: error.status, code: error.code });
  } else if (error instanceof SmschiTimeoutError || error instanceof SmschiAbortError || error instanceof SmschiNetworkError) {
    console.error({ code: error.code });
    console.error('Результат отправки может быть неизвестен. Не повторяйте SMS автоматически.');
  } else if (error instanceof SmschiProtocolError) {
    console.error({ code: error.code });
    console.error('Некорректный ответ; для POST результат отправки может быть неизвестен.');
  } else {
    // Do not dump arbitrary errors: injected transports may include request data.
    console.error('Пример остановлен. Проверьте флаг --send и приватные переменные окружения.');
  }
  process.exitCode = 1;
});
