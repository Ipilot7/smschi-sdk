'use strict';
// Full public shapes, including every required field from messageOut / v1Sim.
const message = {
  id: 'm-1', to: '+12025550101', body: 'unit', status: 'queued', source: 'api',
  simId: null, deviceId: null, simPhoneNumber: null, requestedSimId: null,
  requestedDeviceId: null, requestedFrom: null, apiKeyId: null, attempts: 0,
  error: null, lastError: null, parts: null, createdAt: '2026-11-29T00:00:00.000Z',
  dispatchedAt: null, sentAt: null, deliveredAt: null, failedAt: null,
};
const tariff = {
  id: 't-1', code: 'unit', name: { ru: 'Unit', uz: 'Unit' }, description: { ru: '', uz: '' },
  price: 0, durationDays: 1, includedSegments: 0, maxPhones: 1, overageRate: 0,
  sortOrder: 0, isTrial: false, isPayg: true,
};
const sim = {
  id: 's-1', deviceId: 'd-1', deviceName: 'Unit', phoneNumber: null, carrier: 'Unit',
  label: null, online: true, enabled: true, available: true,
  hourlyLimit: 100, dailyLimit: 1000, usage: { hour: 0, day: 0 },
};
module.exports = { message, tariff, sim };
