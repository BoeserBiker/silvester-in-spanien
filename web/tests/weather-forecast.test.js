import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildForecastUrl,
  fetchForecast,
  normalizeForecast,
  FORECAST_DAYS,
  LATITUDE,
  LONGITUDE,
  TIMEZONE,
  WEATHER_DAILY_FIELDS,
} from '../src/weather/forecast.js';
import { WeatherError, WEATHER_ERROR_CODES } from '../src/weather/errors.js';

function apiPayload() {
  return {
    latitude: 37.82909,
    longitude: -0.82542044,
    timezone: 'Europe/Madrid',
    daily: {
      time: ['2026-12-29', '2026-12-30'],
      weather_code: [0, 61],
      temperature_2m_max: [19.4, 15.2],
      temperature_2m_min: [7.1, 6.0],
      precipitation_probability_max: [10, 80],
      wind_speed_10m_max: [12.3, 34.8],
      sunrise: ['2026-12-29T08:17', '2026-12-30T08:16'],
      sunset: ['2026-12-29T17:48', '2026-12-30T17:47'],
    },
  };
}

const jsonResponse = (payload, status = 200) => new Response(JSON.stringify(payload), {
  status,
  headers: { 'content-type': 'application/json' },
});

test('Forecast-URL ist schlüsselfrei und enthält alle sieben Felder', () => {
  const url = new URL(buildForecastUrl());

  assert.equal(url.origin, 'https://api.open-meteo.com');
  assert.equal(url.pathname, '/v1/forecast');
  assert.equal(url.searchParams.get('latitude'), String(LATITUDE));
  assert.equal(url.searchParams.get('longitude'), String(LONGITUDE));
  assert.equal(url.searchParams.get('timezone'), TIMEZONE);
  assert.equal(url.searchParams.get('forecast_days'), String(FORECAST_DAYS));
  assert.equal(url.searchParams.get('daily'), WEATHER_DAILY_FIELDS.join(','));
  assert.equal(WEATHER_DAILY_FIELDS.length, 7);

  for (const secret of ['key', 'api_key', 'apikey']) {
    assert.equal(url.searchParams.get(secret), null, `${secret} darf nicht vorkommen`);
  }
});

test('fetchForecast liefert das Roh-JSON und ruft die key-freie URL auf', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), init });
    return jsonResponse(apiPayload());
  };

  const payload = await fetchForecast({ fetchImpl });

  assert.deepEqual(payload.daily.time, ['2026-12-29', '2026-12-30']);
  assert.equal(calls.length, 1);
  assert.equal(new URL(calls[0].url).searchParams.get('forecast_days'), '16');
  assert.equal(calls[0].init.headers.Accept, 'application/json');
});

test('fetchForecast mappt HTTP-Fehler auf WeatherError', async () => {
  await assert.rejects(
    fetchForecast({ fetchImpl: async () => jsonResponse({}, 500) }),
    (error) => {
      assert.ok(error instanceof WeatherError);
      assert.equal(error.code, WEATHER_ERROR_CODES.HTTP_STATUS);
      assert.equal(error.status, 500);
      return true;
    },
  );
});

test('fetchForecast mappt Netzwerkfehler auf WeatherError', async () => {
  await assert.rejects(
    fetchForecast({ fetchImpl: async () => { throw new TypeError('Failed to fetch'); } }),
    (error) => {
      assert.ok(error instanceof WeatherError);
      assert.equal(error.code, WEATHER_ERROR_CODES.NETWORK);
      assert.match(error.message, /Netzwerkfehler/);
      return true;
    },
  );
});

test('fetchForecast bricht nach Timeout ab', async () => {
  const hangingFetch = (_url, init) => new Promise((_resolve, reject) => {
    init.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
  });

  await assert.rejects(
    fetchForecast({ fetchImpl: hangingFetch, timeoutMs: 20 }),
    (error) => {
      assert.ok(error instanceof WeatherError);
      assert.equal(error.code, WEATHER_ERROR_CODES.TIMEOUT);
      return true;
    },
  );
});

test('fetchForecast respektiert einen Abbruch durch den Aufrufer', async () => {
  const hangingFetch = (_url, init) => new Promise((_resolve, reject) => {
    init.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
  });
  const controller = new AbortController();

  const promise = fetchForecast({ fetchImpl: hangingFetch, signal: controller.signal, timeoutMs: 5000 });
  controller.abort();

  await assert.rejects(promise, (error) => {
    assert.ok(error instanceof WeatherError);
    assert.equal(error.code, WEATHER_ERROR_CODES.NETWORK);
    return true;
  });
});

test('fetchForecast mappt ungültiges JSON', async () => {
  await assert.rejects(
    fetchForecast({ fetchImpl: async () => new Response('not json', { status: 200 }) }),
    (error) => {
      assert.ok(error instanceof WeatherError);
      assert.equal(error.code, WEATHER_ERROR_CODES.INVALID_RESPONSE);
      return true;
    },
  );
});

test('normalizeForecast normalisiert alle Felder und erhält null für fehlende Werte', () => {
  const normalized = normalizeForecast(apiPayload());

  assert.equal(normalized.latitude, 37.82909);
  assert.equal(normalized.longitude, -0.82542044);
  assert.equal(normalized.timezone, 'Europe/Madrid');
  assert.equal(normalized.days.length, 2);

  const first = normalized.days[0];
  assert.equal(first.date, '2026-12-29');
  assert.equal(first.weatherCode, 0);
  assert.equal(first.tempMaxC, 19.4);
  assert.equal(first.tempMinC, 7.1);
  assert.equal(first.precipitationProbabilityMax, 10);
  assert.equal(first.windSpeedMaxKmh, 12.3);
  assert.equal(first.sunrise, '2026-12-29T08:17');
  assert.equal(first.sunset, '2026-12-29T17:48');
  assert.equal(first.source, 'api');

  const second = normalized.days[1];
  assert.equal(second.weatherCode, 61);
  assert.equal(second.precipitationProbabilityMax, 80);
  assert.equal(second.windSpeedMaxKmh, 34.8);
});

test('normalizeForecast führt fehlende Werte auf null (nicht auf 0)', () => {
  const payload = apiPayload();
  payload.daily.temperature_2m_max = [null, 17];
  payload.daily.wind_speed_10m_max = [12.3, null];
  payload.daily.sunrise = [null, '2026-12-30T08:16'];

  const normalized = normalizeForecast(payload);

  assert.equal(normalized.days[0].tempMaxC, null);
  assert.equal(normalized.days[1].windSpeedMaxKmh, null);
  assert.equal(normalized.days[0].sunrise, null);
  assert.equal(normalized.days[1].sunrise, '2026-12-30T08:16');
});

test('normalizeForecast verwirft Antworten ohne Tagesdaten', () => {
  assert.throws(() => normalizeForecast(null), WeatherError);
  assert.throws(() => normalizeForecast({}), (error) => error.code === WEATHER_ERROR_CODES.INVALID_RESPONSE);
  assert.throws(() => normalizeForecast({ daily: { time: [] } }), (error) => error.code === WEATHER_ERROR_CODES.INVALID_RESPONSE);
  assert.throws(() => normalizeForecast({ daily: { time: ['unbekannt'] } }), (error) => error.code === WEATHER_ERROR_CODES.INVALID_RESPONSE);
});

test('normalizeForecast überspringt ungültige Datenpunkte und behält gültige Tage', () => {
  const payload = apiPayload();
  payload.daily.time = ['2026-12-29', 'unbekannt', '2026-12-31'];
  payload.daily.temperature_2m_max = [19.4, 1, 18];

  const normalized = normalizeForecast(payload);

  assert.deepEqual(normalized.days.map((day) => day.date), ['2026-12-29', '2026-12-31']);
  assert.equal(normalized.days[0].tempMaxC, 19.4);
  assert.equal(normalized.days[1].tempMaxC, 18);
});