import test from 'node:test';
import assert from 'node:assert/strict';
import {
  badWeatherReasonText,
  badWeatherReasons,
  buildFallbackDay,
  buildFallbackDays,
  clothingTip,
  createWeatherService,
  formatClock,
  formatDayHeading,
  formatPercent,
  formatStand,
  formatTemp,
  formatWind,
  isCacheFresh,
  isBadWeather,
  mergeWeatherDays,
} from '../src/weather/weather.js';
import { createMemoryStore } from '../src/weather/cache.js';
import { WeatherError } from '../src/weather/errors.js';

const NOW = new Date('2026-12-25T12:00:00+01:00');

const TRIP_DAYS = [
  {
    date: '2026-12-29',
    weatherFallback: { tempMaxC: 17, tempMinC: 7, condition: 'Sonnig bis leicht bewölkt' },
  },
  {
    date: '2026-12-30',
    weatherFallback: { tempMaxC: 18, tempMinC: 8, condition: 'Sonnig bis leicht bewölkt' },
  },
  {
    date: '2026-12-31',
    weatherFallback: { tempMaxC: 15, tempMinC: 6, condition: 'Leicht frischer, sonnig bis locker bewölkt' },
  },
];

function apiPayload(dates = ['2026-12-29', '2026-12-30', '2026-12-31']) {
  return {
    latitude: 37.82909,
    longitude: -0.82542044,
    timezone: 'Europe/Madrid',
    daily: {
      time: dates,
      weather_code: dates.map((_, index) => index),
      temperature_2m_max: dates.map((_, index) => 20 + index),
      temperature_2m_min: dates.map((_, index) => 5 + index),
      precipitation_probability_max: dates.map((_, index) => 10 + index * 20),
      wind_speed_10m_max: dates.map((_, index) => 10 + index * 5),
      sunrise: dates.map((date) => `${date}T08:17`),
      sunset: dates.map((date) => `${date}T17:48`),
    },
  };
}

const jsonResponse = (payload) => new Response(JSON.stringify(payload), {
  headers: { 'content-type': 'application/json' },
});

const rejectingFetch = () => Promise.reject(new TypeError('Failed to fetch'));

function makeService({ fetchImpl = rejectingFetch, store = createMemoryStore(), now = NOW, ttlMs, warn = () => {} } = {}) {
  return createWeatherService({ fetchImpl, store, now: () => now, ttlMs, warn });
}

test('Service: Online-Fetch schreibt Cache mit Zeitstempel und 3-h-TTL', async () => {
  const store = createMemoryStore();
  let calls = 0;
  const service = createWeatherService({
    fetchImpl: async (url) => {
      calls += 1;
      assert.equal(new URL(String(url)).searchParams.get('key'), null);
      return jsonResponse(apiPayload());
    },
    store,
    now: () => NOW,
  });

  const result = await service.getWeather({ days: TRIP_DAYS });

  assert.equal(result.status, 'online');
  assert.equal(result.stale, false);
  assert.equal(result.source, 'api');
  assert.equal(calls, 1);
  assert.equal(result.days.length, 3);
  assert.equal(result.days[0].tempMaxC, 20);
  assert.equal(result.days[0].precipitationProbabilityMax, 10);
  assert.equal(result.days[0].sunrise, '2026-12-29T08:17');
  assert.match(result.fetchedAt, /^\d{4}-\d{2}-\d{2}T/);

  const cached = await store.get();
  assert.ok(cached, 'Cache wurde nicht geschrieben');
  assert.equal(cached.id, 'forecast');
  assert.equal(cached.fetchedAt, result.fetchedAt);
  assert.equal(Date.parse(cached.expiresAt), Date.parse(result.fetchedAt) + 3 * 60 * 60 * 1000);
  assert.deepEqual(cached.days, result.days);
});

test('Service: frischer Cache wird ohne Netzwerkbedarf geliefert', async () => {
  const store = createMemoryStore();
  let calls = 0;
  const fetchImpl = async () => {
    calls += 1;
    return jsonResponse(apiPayload());
  };

  const service = createWeatherService({ fetchImpl, store, now: () => NOW });
  await service.getWeather({ days: TRIP_DAYS });
  const second = await service.getWeather({ days: TRIP_DAYS });

  assert.equal(second.status, 'cached');
  assert.equal(second.stale, false);
  assert.equal(calls, 1);
  assert.deepEqual(second.days, (await store.get()).days);
});

test('Service: abgelaufener Cache bei Netzfehler wird als stale Offline-Cache geliefert', async () => {
  const store = createMemoryStore();
  let now = NOW;
  let online = true;
  const service = createWeatherService({
    fetchImpl: async () => {
      if (!online) throw new TypeError('Failed to fetch');
      return jsonResponse(apiPayload());
    },
    store,
    now: () => now,
    ttlMs: 60_000,
  });

  const first = await service.getWeather({ days: TRIP_DAYS });
  assert.equal(first.status, 'online');

  now = new Date(NOW.getTime() + 120_000);
  online = false;

  const offline = await service.getWeather({ days: TRIP_DAYS });

  assert.equal(offline.status, 'offline-cache');
  assert.equal(offline.stale, true);
  assert.equal(offline.source, 'cache');
  assert.equal(offline.fetchedAt, first.fetchedAt);
  assert.deepEqual(offline.days, first.days);
  assert.ok(offline.error instanceof WeatherError);
});

test('Service: ohne Cache und ohne Netzwerk nutzt weatherFallback', async () => {
  const result = await makeService().getWeather({ days: TRIP_DAYS });

  assert.equal(result.status, 'fallback');
  assert.equal(result.stale, true);
  assert.equal(result.source, 'weatherFallback');
  assert.equal(result.days.length, 3);
  assert.equal(result.days[0].date, '2026-12-29');
  assert.equal(result.days[0].tempMaxC, 17);
  assert.equal(result.days[0].tempMinC, 7);
  assert.equal(result.days[0].condition, 'Sonnig bis leicht bewölkt');
  assert.equal(result.days[0].precipitationProbabilityMax, null);
  assert.equal(result.days[0].windSpeedMaxKmh, null);
  assert.equal(result.days[0].source, 'weatherFallback');
  assert.equal(isBadWeather(result.days[0]), false);
});

test('Service: keine Daten und kein Fallback ergibt status error (kein Throw)', async () => {
  const result = await makeService().getWeather({ days: [] });

  assert.equal(result.status, 'error');
  assert.deepEqual(result.days, []);
  assert.ok(result.error instanceof WeatherError);
});

test('Service: forceRefresh ruft erneut ab und aktualisiert den Cache', async () => {
  const store = createMemoryStore();
  let calls = 0;
  const service = createWeatherService({
    fetchImpl: async () => {
      calls += 1;
      return jsonResponse(apiPayload());
    },
    store,
    now: () => NOW,
  });

  await service.getWeather({ days: TRIP_DAYS });
  const refreshed = await service.getWeather({ days: TRIP_DAYS, forceRefresh: true });

  assert.equal(refreshed.status, 'online');
  assert.equal(calls, 2);
  assert.equal((await store.get()).fetchedAt, refreshed.fetchedAt);
});

test('Service: bei forceRefresh und Netzfehler bleibt der alte Cache sichtbar', async () => {
  const store = createMemoryStore();
  let attempts = 0;
  const service = createWeatherService({
    fetchImpl: async () => {
      attempts += 1;
      if (attempts > 1) throw new TypeError('Failed to fetch');
      return jsonResponse(apiPayload());
    },
    store,
    now: () => NOW,
  });
  const first = await service.getWeather({ days: TRIP_DAYS });

  const offline = await service.getWeather({ days: TRIP_DAYS, forceRefresh: true });

  assert.equal(offline.status, 'offline-cache');
  assert.equal(offline.stale, true);
  assert.deepEqual(offline.days, first.days);
});

test('Service: fehlende API-Tage werden pro Tag aus weatherFallback ergänzt', async () => {
  const result = await makeService({
    fetchImpl: async () => jsonResponse(apiPayload(['2026-12-29', '2026-12-31'])),
  }).getWeather({ days: TRIP_DAYS });

  assert.equal(result.status, 'online');
  assert.equal(result.days.length, 3);
  assert.equal(result.days[1].date, '2026-12-30');
  assert.equal(result.days[1].source, 'weatherFallback');
  assert.equal(result.days[1].tempMaxC, 18);
  assert.equal(result.days[1].condition, 'Sonnig bis leicht bewölkt');
  assert.equal(result.days[0].source, 'api');
  assert.equal(result.days[2].source, 'api');
});

test('Service: API-Tage außerhalb der Reise bleiben außen vor', async () => {
  const result = await makeService({
    fetchImpl: async () => jsonResponse(apiPayload(['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-05'])),
  }).getWeather({ days: TRIP_DAYS });

  assert.equal(result.days.length, 3);
  assert.equal(result.days.some((day) => day.date === '2027-01-05'), false);
});

test('Service: kaputter Cache wird nicht als Offline-Cache geliefert', async () => {
  const store = createMemoryStore();
  await store.put({
    id: 'forecast',
    days: [{ date: '2026-12-29' }],
    fetchedAt: 'noch-kein-timestamp',
    expiresAt: 'noch-kein-timestamp',
  });

  const result = await makeService({ store }).getWeather({ days: TRIP_DAYS });

  assert.equal(result.status, 'fallback');
  assert.equal(result.source, 'weatherFallback');
});

test('Service: Cache-Schreibfehler dürfen den Online-Response nicht verhindern', async () => {
  const brokenStore = {
    backend: 'broken',
    async get() {
      throw new Error('QuotaExceededError');
    },
    async put() {
      throw new Error('QuotaExceededError');
    },
  };

  const service = createWeatherService({
    fetchImpl: async () => jsonResponse(apiPayload()),
    store: brokenStore,
    now: () => NOW,
    warn: () => {},
  });

  const first = await service.getWeather({ days: TRIP_DAYS });
  assert.equal(first.status, 'online');

  // Der In-Memory-Fallback des Services hält den Eintrag trotzdem.
  const second = await service.getWeather({ days: TRIP_DAYS });
  assert.equal(second.status, 'cached');
  assert.deepEqual(second.days, first.days);
});

test('Service: mergeWeatherDays erhält die Reihenfolge und die API-Vorrang', () => {
  const merged = mergeWeatherDays(
    [
      { date: '2026-12-30', tempMaxC: 99, source: 'api' },
      { date: '2026-12-29', tempMaxC: 98, source: 'api' },
    ],
    TRIP_DAYS,
  );

  assert.deepEqual(merged.map((day) => day.date), ['2026-12-29', '2026-12-30', '2026-12-31']);
  assert.equal(merged[0].tempMaxC, 98);
  assert.equal(merged[1].tempMaxC, 99);
  assert.equal(merged[2].source, 'weatherFallback');
});

test('Service: mergeWeatherDays ohne Reisetage liefert die API-Tage', () => {
  const apiDays = [{ date: '2026-12-29', source: 'api' }];
  assert.deepEqual(mergeWeatherDays(apiDays, []), apiDays);
});

test('buildFallbackDay: fehlendes weatherFallback ergibt null-Werte', () => {
  const fallback = buildFallbackDay({ date: '2026-12-29' });

  assert.equal(fallback.tempMaxC, null);
  assert.equal(fallback.tempMinC, null);
  assert.equal(fallback.condition, null);
  assert.equal(fallback.source, 'weatherFallback');
  assert.deepEqual(buildFallbackDays([{ date: '2026-12-29' }])[0], fallback);
});

test('buildFallbackDays: leere Eingabe bleibt leer', () => {
  assert.deepEqual(buildFallbackDays(null), []);
  assert.deepEqual(buildFallbackDays([]), []);
});

test('Schlechtwetter: Grenzen sind inklusiv (50 % und 30 km/h)', () => {
  assert.deepEqual(badWeatherReasons({ precipitationProbabilityMax: 50, windSpeedMaxKmh: 29 }), ['rain']);
  assert.deepEqual(badWeatherReasons({ precipitationProbabilityMax: 49.9, windSpeedMaxKmh: 30 }), ['wind']);
  assert.deepEqual(
    badWeatherReasons({ precipitationProbabilityMax: 50, windSpeedMaxKmh: 30 }),
    ['rain', 'wind'],
  );
  assert.deepEqual(badWeatherReasons({ precipitationProbabilityMax: null, windSpeedMaxKmh: null }), []);
  assert.equal(isBadWeather({ precipitationProbabilityMax: 49.9, windSpeedMaxKmh: 29.9 }), false);
  assert.equal(isBadWeather({ precipitationProbabilityMax: 51, windSpeedMaxKmh: 10 }), true);
});

test('Schlechtwetter: Custom-Schwellen und Anzeigetext', () => {
  const thresholds = { minPrecipitationProbability: 60, minWindSpeedKmh: 40 };
  const day = { precipitationProbabilityMax: 55, windSpeedMaxKmh: 35 };

  assert.deepEqual(badWeatherReasons(day, thresholds), []);
  assert.deepEqual(badWeatherReasons(day, { minPrecipitationProbability: 50, minWindSpeedKmh: 30 }), ['rain', 'wind']);
  assert.equal(
    badWeatherReasonText(['rain', 'wind'], thresholds),
    'Regenwahrscheinlichkeit ≥ 60 % und Wind ≥ 40 km/h',
  );
});

test('clothingTip: Regen, Wind und Temperatur', () => {
  assert.match(clothingTip({ precipitationProbabilityMax: 80 }), /Regen/);
  assert.match(clothingTip({ windSpeedMaxKmh: 40 }), /Wind/);
  assert.match(clothingTip({ tempMaxC: 6 }), /Kalt/);
  assert.match(clothingTip({ tempMaxC: 15 }), /Mild/);
  assert.match(clothingTip({ tempMaxC: 22 }), /Warm/);
  assert.match(clothingTip({ tempMaxC: null }), /noch nicht verfügbar/);
});

test('isCacheFresh: 3 h TTL inklusiv am Rand', () => {
  const entry = {
    days: [{ date: '2026-12-29' }],
    fetchedAt: '2026-12-25T12:00:00+01:00',
    expiresAt: '2026-12-25T15:00:00+01:00',
  };
  const ttl = 3 * 60 * 60 * 1000;

  assert.equal(isCacheFresh(entry, NOW, ttl), true);
  assert.equal(isCacheFresh(entry, new Date('2026-12-25T15:00:00+01:00'), ttl), false);
  assert.equal(isCacheFresh(null, NOW, ttl), false);
  assert.equal(isCacheFresh({ ...entry, days: [] }, NOW, ttl), false);
  assert.equal(isCacheFresh({ ...entry, fetchedAt: 'kaputt' }, NOW, ttl), false);
  assert.equal(isCacheFresh({ ...entry, days: [{ date: '29.12.2026' }] }, NOW, ttl), false);
});

test('Formatierung: Stand, Datum, Temperaturen, Uhrzeiten', () => {
  assert.equal(formatStand('2026-12-25T08:30:00+01:00', { now: NOW }), 'Stand: heute, 08:30 Uhr');
  assert.equal(formatStand('2026-12-24T23:30:00+01:00', { now: NOW }), 'Stand: gestern, 23:30 Uhr');
  assert.equal(formatStand('2026-12-20T08:30:00+01:00', { now: NOW }), 'Stand: 20.12., 08:30 Uhr');
  assert.equal(formatStand(null, { now: NOW }), 'Stand: —');
  assert.equal(formatStand('kein-timestamp', { now: NOW }), 'Stand: —');

  assert.equal(formatDayHeading('2026-12-29', { now: NOW }), 'Di., 29.12.');
  assert.match(formatDayHeading('2027-01-01', { now: NOW }), /Fr\., 01.01.2027/);

  assert.equal(formatTemp(19.4), '19 °');
  assert.equal(formatTemp(null), '—');
  assert.equal(formatPercent(49.6), '50 %');
  assert.equal(formatWind(12.3), '12 km/h');
  assert.equal(formatClock('2026-12-29T08:17'), '08:17');
  assert.equal(formatClock('2026-12-29T08:17:00+01:00'), '08:17');
  assert.equal(formatClock(null), '—');
});