/** SMSchi SDK. Requires Node.js >=22 and standard fetch/AbortSignal types. */
export type MessageStatus = 'queued' | 'dispatched' | 'sent' | 'delivered' | 'failed';
export type MessageSource = 'dashboard' | 'api' | 'autoreply';

export interface SendSmsInput {
  /** 7–15 digits with optional leading +; spaces, hyphens, dots and parentheses accepted. */
  to: string;
  /** 1–1600 JavaScript UTF-16 code units; not an SMS segment limit. */
  body: string;
  simId?: string | null;
  deviceId?: string | null;
  from?: string | null;
}

export interface SendSmsBatchInput {
  /** 1–1000 messages in one POST; the SDK never chunks or retries a write. */
  messages: SendSmsInput[];
}

export interface AcceptedMessage {
  id: string;
  to: string;
  status: MessageStatus;
  simId: string | null;
  deviceId: string | null;
}

/** HTTP 202 means accepted, not sent or delivered. */
export interface SendSmsResponse { messages: AcceptedMessage[]; }

/** Full message returned by GET /api/v1/sms/:id. Timestamps are strings, not Date objects. */
export interface Message extends AcceptedMessage {
  body: string;
  source: MessageSource;
  simPhoneNumber: string | null;
  requestedSimId: string | null;
  requestedDeviceId: string | null;
  requestedFrom: string | null;
  apiKeyId: string | null;
  attempts: number;
  error: string | null;
  lastError: string | null;
  parts: number | null;
  createdAt: string;
  dispatchedAt: string | null;
  sentAt: string | null;
  deliveredAt: string | null;
  failedAt: string | null;
}

/** Public API SIM shape, not the larger dashboard SIM shape. */
export interface Sim {
  id: string;
  phoneNumber: string | null;
  carrier: string;
  label: string | null;
  deviceId: string;
  deviceName: string;
  online: boolean;
  enabled: boolean;
  available: boolean;
  hourlyLimit: number;
  dailyLimit: number;
  usage: { hour: number; day: number };
}

export interface Device {
  id: string;
  name: string;
  status: 'online' | 'offline';
  battery: number | null;
  sims: Sim[];
}

export interface LocalizedText { uz: string; ru: string; }
export interface Tariff {
  id: string;
  code: string;
  name: LocalizedText;
  description: LocalizedText;
  price: number;
  durationDays: number;
  includedSegments: number;
  maxPhones: number;
  overageRate: number;
  sortOrder: number;
  isTrial: boolean;
  isPayg: boolean;
}
export interface TariffListResponse { items: Tariff[]; }

export interface RequestOptions {
  /** Positive finite timeout in milliseconds; default is client timeoutMs. */
  timeoutMs?: number;
  signal?: AbortSignal;
}

export interface WaitOptions {
  /** Default sent. failed always terminates polling and is returned, not thrown. */
  until?: 'sent' | 'delivered';
  /** Positive finite polling interval in milliseconds; default 3000. */
  pollIntervalMs?: number;
  /** Overall polling deadline in milliseconds; default 60000. */
  timeoutMs?: number;
  signal?: AbortSignal;
}

export interface SmschiClientOptions {
  /** Required smk_ prefix followed by one or more printable non-whitespace ASCII characters (U+0021–U+007E). Sent as X-API-Key, never a bearer token. */
  apiKey: string;
  /** Default https://smschi.uz. Origin + optional deployment prefix, with or without /api/v1. */
  baseUrl?: string;
  /** Default 15000 ms; positive finite number. */
  timeoutMs?: number;
  /** Integer 0–3; default 0. Only GET requests may be retried. */
  maxRetries?: number;
  /** Integer 0–60000 ms, default 250. Never retries earlier than Retry-After; gives up if delay exceeds 60000 ms or the remaining deadline. */
  retryDelayMs?: number;
  fetch?: typeof globalThis.fetch;
}

export interface SmsResource {
  send(input: SendSmsInput | SendSmsBatchInput, options?: RequestOptions): Promise<SendSmsResponse>;
  sendBatch(messages: SendSmsInput[], options?: RequestOptions): Promise<SendSmsResponse>;
  get(id: string, options?: RequestOptions): Promise<Message>;
  /** sent accepts sent/delivered/failed; delivered accepts delivered/failed. */
  wait(id: string, options?: WaitOptions): Promise<Message>;
}

export class SmschiClient {
  constructor(options: SmschiClientOptions);
  readonly sms: SmsResource;
  healthCheck(options?: RequestOptions): Promise<boolean>;
  readonly sims: { list(options?: RequestOptions): Promise<Sim[]> };
  readonly devices: { list(options?: RequestOptions): Promise<Device[]> };
  /** Public HTTP endpoint; constructor still requires an API key. */
  readonly tariffs: { list(options?: RequestOptions): Promise<TariffListResponse> };
}

export interface RateLimit { limit: number | null; remaining: number | null; }

/** Safe message; details may contain sensitive server data. Do not log the whole error. */
export class SmschiApiError extends Error {
  constructor(options: { status: number; code: string; details?: unknown; retryAfterMs?: number | null; rateLimit?: RateLimit });
  readonly status: number;
  readonly code: string;
  readonly details: unknown;
  /** Numeric Retry-After milliseconds are rounded up, capped at Number.MAX_SAFE_INTEGER; null means absent/invalid. */
  readonly retryAfterMs: number | null;
  readonly rateLimit: RateLimit;
}
export class SmschiNetworkError extends Error { readonly code: 'NETWORK_ERROR'; }
/** A POST timeout does NOT mean the SMS was rejected. Do not blindly resend. */
export class SmschiTimeoutError extends Error { readonly code: 'TIMEOUT'; }
/** A POST abort does NOT cancel a message already accepted by the server. */
export class SmschiAbortError extends Error { readonly code: 'ABORTED'; }
export class SmschiProtocolError extends Error { readonly code: 'INVALID_RESPONSE'; }
