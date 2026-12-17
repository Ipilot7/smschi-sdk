# @smschi/sdk

[![npm](https://img.shields.io/npm/v/@smschi/sdk)](https://www.npmjs.com/package/@smschi/sdk)

**SDK SMSchi:** [JavaScript / TypeScript · npm](https://www.npmjs.com/package/@smschi/sdk) · [Python · PyPI](https://pypi.org/project/smschi-sdk/) · [Dart · pub.dev](https://pub.dev/packages/smschi_sdk)

JavaScript/TypeScript SDK SMSchi, версия **0.1.2**. Node.js **≥22**, ESM и CommonJS, без runtime-зависимостей. Лицензия: **MIT** — полный текст в `LICENSE`.

## Проверка подключения в версии 0.1.2

Вызов `await client.healthCheck()` выполняет `GET /api/v1/sims` и возвращает `true` даже при пустом списке SIM. Ошибка запроса вызывает исключение. Проверка расходует лимит ключа и не гарантирует готовность телефона к отправке. Для этого проверьте поле `available` у SIM.

Можно передать `https://smschi.uz` или `https://smschi.uz/api/v1`. При HTTP 401 проверьте полный ключ `smk_…`. Код `CLOUDFLARE_1010` означает, что Cloudflare отклонил HTTP-клиент. SDK передаёт свой User-Agent.

`sms.wait()` по умолчанию проверяет статус каждые 3 секунды. При HTTP 429 учитывайте `Retry-After` и увеличьте интервал при параллельных ожиданиях. Если отправка завершилась тайм-аутом, проверьте историю перед повторной отправкой.

## Установка из npm

```sh
npm install @smschi/sdk
```

Пакет предназначен для серверного Node.js, а не для браузерного приложения.

## Установка из локального архива

Получите проверенный архив у владельца SDK и установите его в своём проекте:

```sh
npm install /absolute/path/to/smschi-sdk-0.1.2.tgz
```

Это установка локального `.tgz`, а не команда установки из реестра. Для получения архива из исходников используется `npm pack`; используйте имя файла из вывода этой команды. TypeScript-декларации поставляются с пакетом; runtime-пакеты и `@types` именно для SDK не нужны. Для Node-проекта TypeScript настройте стандартные типы Node.js либо `lib: ["ES2022", "DOM"]` для `fetch`/`AbortSignal`. Рекомендуемые `module` и `moduleResolution`: `NodeNext`.

## Ключ и безопасность

Нужен **API-ключ SMSchi**, передаваемый заголовком `X-API-Key`. Это не JWT и не пароль от кабинета. Не помещайте ключ в браузерный bundle, URL, репозиторий или логи. Предназначение SDK — доверенный сервер Node.js.

Приватные переменные окружения для примеров (значения ниже намеренно непригодны для отправки):

```dotenv
SMSCHI_API_KEY=PRIVATE_API_KEY_PLACEHOLDER
SMSCHI_TO=PRIVATE_PHONE_PLACEHOLDER
```

Подставляйте свой разрешённый тестовый номер только локально. Не присылайте ключ и номер в чат. Примеры не загружают `.env` автоматически: передайте переменные безопасным способом вашего окружения.

## Быстрый старт: ESM

Код ниже выполняет реальную отправку при запуске с настоящими переменными окружения:

```js
import { SmschiClient } from '@smschi/sdk';

const client = new SmschiClient({ apiKey: process.env.SMSCHI_API_KEY });
const { messages } = await client.sms.send({
  to: process.env.SMSCHI_TO,
  body: 'Тест интеграции SMSchi',
});
const accepted = messages[0];
console.log({ id: accepted.id, status: accepted.status });
```

В TypeScript предварительно проверьте наличие переменных: их тип — `string | undefined`, а ключ и `to` должны быть строками. Ответ **202 Accepted — принятие в очередь**, не подтверждение отправки или доставки.

## CommonJS

```js
const { SmschiClient } = require('@smschi/sdk');

async function main() {
  const client = new SmschiClient({ apiKey: process.env.SMSCHI_API_KEY });
  const { messages } = await client.sms.send({
    to: process.env.SMSCHI_TO,
    body: 'Тест интеграции SMSchi',
  });
  console.log({ id: messages[0].id, status: messages[0].status });
}
main().catch(() => { process.exitCode = 1; });
```

Полные примеры с безопасной обработкой ошибок: `examples/send.mjs` и `examples/send.cjs`. Они требуют явного флага `--send` и отказываются работать с плейсхолдерами:

```sh
node examples/send.mjs --send
# либо
node examples/send.cjs --send
```

Каждый запуск с настоящими данными создаёт **новую SMS**. Не запускайте оба примера для проверки одной отправки и не используйте их как health-check.

## Настройки клиента

```js
const client = new SmschiClient({
  apiKey: process.env.SMSCHI_API_KEY,
  baseUrl: 'https://smschi.uz',
  timeoutMs: 15000,
  maxRetries: 0,
  retryDelayMs: 250,
  // fetch: customFetch, // необязательный совместимый с globalThis.fetch транспорт
});
```

| Поле | Значение / ограничения |
| --- | --- |
| `apiKey` | Обязательный префикс `smk_`, затем один или более печатных ASCII-символов без пробелов и других whitespace (`U+0021`–`U+007E`) |
| `baseUrl` | По умолчанию `https://smschi.uz`; origin и при необходимости префикс развёртывания |
| `timeoutMs` | По умолчанию 15000 мс; целое от 1 до 2147483647 мс |
| `maxRetries` | Целое 0–3, по умолчанию 0; только для GET |
| `retryDelayMs` | Целое 0–60000 мс, по умолчанию 250; задержка удваивается с каждой повторной попыткой GET |
| `fetch` | Необязательная реализация стандартного `fetch` |

В `baseUrl` допустимо окончание `/api/v1`. Query string, fragment и `user:password@host` запрещены. Требуется HTTPS; HTTP разрешён только для тестов на `localhost`, `127.0.0.1`, `[::1]`. Префикс вроде `https://gateway.example/smschi` допустим, если прокси действительно обслуживает API под ним.

Методы отправки, чтения и списков принимают `{ timeoutMs?, signal? }` последним аргументом:

```js
const message = await client.sms.get('message-id', {
  timeoutMs: 5000,
  signal: AbortSignal.timeout(6000),
});
```

## Доступный API

| Метод SDK | HTTP | Результат |
| --- | --- | --- |
| `sms.send(input, options?)` | POST `/api/v1/sms` | `{ messages: AcceptedMessage[] }` |
| `sms.sendBatch(messages, options?)` | POST `/api/v1/sms` | `{ messages: AcceptedMessage[] }` |
| `sms.get(id, options?)` | GET `/api/v1/sms/:id` | `Message` |
| `sms.wait(id, options?)` | Повторные GET `/api/v1/sms/:id` | `Message` |
| `sims.list(options?)` | GET `/api/v1/sims` | `Sim[]` — без обёртки `items` |
| `devices.list(options?)` | GET `/api/v1/devices` | `Device[]` — без обёртки `items` |
| `tariffs.list(options?)` | GET `/api/v1/tariffs` | `{ items: Tariff[] }` |

Тарифы — публичный HTTP endpoint, но конструктор SDK всё равно требует ключ. SDK не предоставляет JWT/login, wallet, payments, subscriptions, WebSocket, webhook-регистрацию, входящие SMS или dashboard/admin API. Наличие таких функций на сервере не делает их частью этого SDK.

### Отправка и пакет

```js
const item = {
  to: process.env.SMSCHI_TO,
  body: 'Тест интеграции SMSchi',
  simId: null,
  deviceId: null,
  from: null,
};
await client.sms.send(item);
// Альтернатива, не дополнительный шаг для той же SMS:
// await client.sms.send({ messages: [item] });
// await client.sms.sendBatch([item]);
```

- Поля сообщения: обязательные `to`, `body`; необязательные `simId`, `deviceId`, `from` допускают `null`. Переданные ID должны быть непустыми строками.
- `body`: **1–1600 единиц UTF-16 JavaScript**, то есть ограничение `.length`, не число символов Unicode и не число SMS-сегментов. SDK не обещает один тарифицируемый сегмент на сообщение.
- Для проверки телефона удаляются пробелы, дефисы, точки и скобки; проверяется `^\+?[0-9]{7,15}$`. Префикс `+998` не навязывается. SDK проверяет нормализованную копию, но передаёт исходную строку без изменения; сервер выполняет свою нормализацию.
- Один пакет: **1–1000 сообщений**, один POST. Автоматического разбиения, частичных повторов и idempotency key нет. Не полагайтесь на локальную TypeScript-проверку для проверки длины строк/пакета: это runtime-ограничения.
- `AcceptedMessage`: `id`, `to`, `status`, `simId`, `deviceId`; последние два — `string | null`. Ответ принятия не содержит `body` и времён доставки.

### Статус и ожидание

```js
const message = await client.sms.wait('message-id', {
  until: 'delivered',    // по умолчанию 'sent'
  pollIntervalMs: 3000, // по умолчанию 3000
  timeoutMs: 60000,     // общий предел ожидания, по умолчанию 60000
  signal: AbortSignal.timeout(65000),
});
if (message.status === 'failed') {
  // Обработайте неудачу; не отправляйте сообщение повторно без сверки.
}
```

Реальные статусы: `queued`, `dispatched`, `sent`, `delivered`, `failed`.

- `until: 'sent'` завершает ожидание на `sent`, `delivered` или `failed`.
- `until: 'delivered'` завершает ожидание на `delivered` или `failed`.
- `failed` **возвращается как сообщение**, а не выбрасывается как исключение.
- Тайм-аут ожидания — ошибка `SmschiTimeoutError`; это не смена серверного статуса. Отмена останавливает локальное ожидание, но не серверную отправку.
- Общий монотонный дедлайн включает все GET, обработку ответа и паузы polling. Даже терминальный статус, обработанный после дедлайна, отклоняется с `SmschiTimeoutError`. Синхронная блокировка event loop задерживает само отклонение, но не превращает просроченный ответ в успешный результат.
- `sent` не означает `delivered`; отчёт о доставке может не поступить.

Полный `Message` дополнительно содержит `body`, `source` (`dashboard | api | autoreply`), `simPhoneNumber`, `requestedSimId`, `requestedDeviceId`, `requestedFrom`, `apiKeyId`, `attempts`, `error`, `lastError`, `parts`, `createdAt`, `dispatchedAt`, `sentAt`, `deliveredAt`, `failedAt`. Времена — строки; все перечисленные времена кроме `createdAt` допускают `null`. `parts` — `number | null`; ошибки и необязательные ссылки — `string | null`. Ответы могут содержать персональные данные — не логируйте объект сообщения целиком.

### SIM, устройства, тарифы

```js
const sims = await client.sims.list();
const devices = await client.devices.list();
const { items: tariffs } = await client.tariffs.list();
```

- `Sim`: `id`, `phoneNumber: string | null`, `carrier`, `label: string | null`, `deviceId`, `deviceName`, `online`, `enabled`, `available`, `hourlyLimit`, `dailyLimit`, `usage: { hour, day }`. Здесь нет dashboard-полей `slotIndex`, `subscriptionId`, `minIntervalSec`.
- `Device`: `id`, `name`, `status: 'online' | 'offline'`, `battery: number | null`, `sims: Sim[]`. Не расширенная dashboard-модель.
- `Tariff`: `id`, `code`, `name: { uz, ru }`, `description: { uz, ru }`, числовые `price`, `durationDays`, `includedSegments`, `maxPhones`, `overageRate`, `sortOrder`, булевы `isTrial`, `isPayg`. SDK читает каталог, но не покупает тарифы и не рассчитывает итоговую стоимость.

## Ошибки, повторы и неизвестный результат

Все классы — именованные экспорты, наследники `Error`:

| Класс | `code` / данные |
| --- | --- |
| `SmschiApiError` | `status: number`, `code: string`, `details: unknown`, `retryAfterMs: number | null`, `rateLimit: { limit: number | null, remaining: number | null }` |
| `SmschiNetworkError` | `NETWORK_ERROR` |
| `SmschiTimeoutError` | `TIMEOUT` |
| `SmschiAbortError` | `ABORTED` |
| `SmschiProtocolError` | `INVALID_RESPONSE` |

Ошибки локальной валидации могут быть `TypeError`, а не HTTP-ошибками. `SmschiProtocolError` обозначает некорректный ответ, а не доказанный отказ отправки.

```js
import { SmschiApiError, SmschiTimeoutError, SmschiAbortError } from '@smschi/sdk';

try {
  await client.sms.get('message-id');
} catch (error) {
  if (error instanceof SmschiApiError) {
    console.error({ status: error.status, code: error.code });
    // При необходимости используйте retryAfterMs / rateLimit для управления нагрузкой.
  } else if (error instanceof SmschiTimeoutError || error instanceof SmschiAbortError) {
    console.error({ code: error.code });
  } else {
    console.error('Не удалось завершить запрос');
  }
}
```

`SmschiApiError.message` формируется безопасно по статусу/коду, без копирования сырого серверного сообщения. Однако **`details` может содержать чувствительные серверные данные**. Не записывайте весь `error`, `details`, ответы, заголовки, ключ, номер или текст SMS в логи. Пользовательский `fetch` также обязан не раскрывать запросы и ключи.

Конструктор ошибки: `new SmschiApiError({ status, code, details?, retryAfterMs?, rateLimit? })`; по умолчанию `retryAfterMs: null`, `rateLimit: { limit: null, remaining: null }`. Числовой `Retry-After` переводится в миллисекунды с округлением вверх. Непредставимо большие значения ограничены `Number.MAX_SAFE_INTEGER` в публичном `retryAfterMs` (не точная длительность); они никогда не разрешают ранний повтор. `null` означает отсутствующий или некорректный заголовок.

**POST никогда не повторяется SDK**, даже при `maxRetries: 3`, сетевом сбое, 429 или 5xx. Сервер не предоставляет idempotency key для этого маршрута. Разрешённые повторы GET не создают SMS; по умолчанию и они отключены. Повтор GET возможен только при сетевой ошибке либо HTTP 429/500/502/503/504. Учитывается единый дедлайн операции, включая чтение ответа и паузы. Если `Retry-After` больше 60000 мс или оставшегося времени, SDK возвращает ошибку, **не сокращая задержку и не повторяя запрос раньше разрешённого срока**. `Retry-After` не означает автоматический повтор отправки.

Ответ ограничен **1 МиБ**; превышение приводит к `SmschiProtocolError`. Перенаправления запрещены, ключ не пересылается на другой адрес. `tariffs.list()` не отправляет API-ключ на публичный маршрут. В `sms.wait()` ошибки HTTP не скрываются; polling расходует лимит запросов API-ключа. При параллельном ожидании сообщений увеличьте интервал (например, до 2000–5000 мс) и учитывайте лимиты сервера. Даже пакет из допустимых 1000 сообщений может превышать серверный лимит размера JSON, особенно с длинным Unicode-текстом; автоматического разбиения нет.

**Тайм-аут, отмена, разрыв сети или некорректный ответ после POST означают возможный неизвестный исход. Нельзя слепо отправлять SMS повторно.** Если ID получен — проверяйте его через `sms.get` / `sms.wait`. Если ID не получен — сверяйте состояние через кабинет/оператора; SDK не имеет API поиска по клиентскому idempotency key. Прекращение ожидания не отзывает уже принятую SMS.

## Разработка и проверки

Публичный репозиторий содержит исходники SDK, декларации, документацию, примеры и автономные тесты. Серверные настройки и внутренние отчёты в поставку не входят.

```sh
npm run build
npm test
```

Декларации: `types/index.d.ts`; сборка создаёт объявления для обеих веток ESM/CJS. Compile-only fixtures в `test/types/` проверяют положительные вызовы, формы ответов, сужение ошибок и отклонение неподдерживаемых полей/методов. После сборки:

```sh
tsc -p test/types/tsconfig.json
```

Требуется доступный TypeScript; эта команда не устанавливает пакеты. Для проверки исходных деклараций до сборки используйте `tsc -p test/types/tsconfig.source.json`. Fixtures не запускают и не отправляют SMS. Проверка синтаксиса примеров: `node --check examples/send.mjs` и `node --check examples/send.cjs`.

Автономные тесты используют синтетические данные, подменённый транспорт и локальные HTTP-серверы. Они не доказывают реальную доставку, совместимость с будущими версиями API, доступность устройства или стоимость.
