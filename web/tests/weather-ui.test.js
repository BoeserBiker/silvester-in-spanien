import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { mountWeather, renderWeatherDay } from '../src/weather/ui.js';
import { buildFallbackDays } from '../src/weather/weather.js';
import { createMemoryStore } from '../src/weather/cache.js';

const dom = new JSDOM(
  '<!doctype html><html><body><div id="app"></div></body></html>',
  { url: 'https://silvester.test/silvester-in-spanien/' },
);
globalThis.window = dom.window;
globalThis.document = dom.window.document;

const NOW = new Date('2026-12-25T12:00:00+01:00');
const FETCHED_AT = '2026-12-25T08:30:00+01:00';

const TRIP_DAYS = [
  { date: '2026-12-29', weatherFallback: { tempMaxC: 17, tempMinC: 7, condition: 'Sonnig bis leicht bewölkt' } },
  { date: '2026-12-30', weatherFallback: { tempMaxC: 18, tempMinC: 8, condition: 'Sonnig bis leicht bewölkt' } },
  { date: '2026-12-31', weatherFallback: { tempMaxC: 15, tempMinC: 6, condition: 'Leicht frischer, sonnig bis locker bewölkt' } },
];

const apiDay = (date, weatherCode, tempMaxC, tempMinC, rain, wind, sunrise, sunset) => ({
  date,
  weatherCode,
  tempMaxC,
  tempMinC,
  precipitationProbabilityMax: rain,
  windSpeedMaxKmh: wind,
  sunrise,
  sunset,
  source: 'api',
});

const API_DAYS = [
  apiDay('2026-12-29', 0, 20, 5, 10, 10, '2026-12-29T08:17', '2026-12-29T17:48'),
  apiDay('2026-12-30', 61, 15, 6, 80, 40, '2026-12-30T08:16', '2026-12-30T17:47'),
  apiDay('2026-12-31', 3, 12, 4, 50, 29, '2026-12-31T08:15', '2026-12-31T17:46'),
];

const result = (days, status, extra = {}) => ({
  days,
  status,
  stale: status !== 'online',
  source: status === 'fallback' ? 'weatherFallback' : status === 'offline-cache' ? 'cache' : 'api',
  fetchedAt: status === 'fallback' ? null : FETCHED_AT,
  expiresAt: null,
  error: null,
  ...extra,
});

const mountWith = async (serviceOptions, days = TRIP_DAYS) => {
  const host = document.createElement('div');
  const { element, ready } = mountWeather(host, days, { now: NOW, ...serviceOptions });
  const value = await ready;
  return { element, host, result: value };
};

const factValue = (dayElement, label) => {
  const item = [...dayElement.querySelectorAll('.weather-day__fact')]
    .find((entry) => entry.querySelector('.weather-day__fact-label')?.textContent === label);
  return item?.querySelector('.weather-day__fact-value')?.textContent;
};

test('UI: online-Daten, Werte, Stand und Quelle', async () => {
  const { element, result: value } = await mountWith({
    service: { getWeather: async () => result(API_DAYS, 'online') },
  });

  assert.equal(value.status, 'online');
  assert.equal(element.getAttribute('aria-labelledby'), 'weather-title');
  assert.equal(element.querySelector('#weather-title').tagName, 'H2');
  assert.equal(element.querySelector('.weather__grid').tagName, 'UL');
  assert.equal(element.querySelectorAll('.weather-day').length, 3);

  const first = element.querySelector('.weather-day');
  assert.match(first.textContent, /Di\., 29\.12\./);
  assert.match(first.textContent, /Klar/);
  assert.match(first.textContent, /Max 20 ° \/ Min 5 °/);
  assert.equal(factValue(first, 'Regen'), '10 %');
  assert.equal(factValue(first, 'Wind'), '10 km/h');
  assert.equal(factValue(first, 'Sonnenaufgang'), '08:17');
  assert.equal(factValue(first, 'Sonnenuntergang'), '17:48');
  assert.equal(first.dataset.badWeather, 'false');
  assert.equal(first.querySelector('.badge--bad'), null);

  const second = element.querySelectorAll('.weather-day')[1];
  assert.equal(second.dataset.badWeather, 'true');
  assert.ok(second.classList.contains('weather-day--bad'));
  assert.equal(second.querySelector('.badge--bad').textContent, 'Schlechtwetter');
  assert.match(second.querySelector('.weather-day__warning').textContent, /Regenwahrscheinlichkeit ≥ 50 %/);
  assert.match(second.querySelector('.weather-day__warning').textContent, /Wind ≥ 30 km\/h/);
  assert.match(second.textContent, /Regen \(leichter\)/);

  const third = element.querySelectorAll('.weather-day')[2];
  assert.equal(third.dataset.badWeather, 'true');
  assert.match(third.querySelector('.weather-day__warning').textContent, /Regenwahrscheinlichkeit ≥ 50 %/);
  assert.doesNotMatch(third.querySelector('.weather-day__warning').textContent, /Wind ≥ 30 km\/h/);

  assert.equal(element.querySelector('[data-weather-stand]').textContent, 'Stand: heute, 08:30 Uhr');
  assert.equal(element.querySelector('[data-weather-source]').textContent, 'Open-Meteo');
  assert.match(element.querySelector('.weather__note').textContent, /°C/);
});

test('UI: Fallback aus weatherFallback zeigt — für Regen/Wind', async () => {
  const fallbackDays = buildFallbackDays(TRIP_DAYS);
  const { element } = await mountWith({
    service: { getWeather: async () => result(fallbackDays, 'fallback') },
  });

  assert.equal(element.querySelector('[data-weather-source]').textContent, 'Fallback aus den Reisedaten');
  assert.match(element.querySelector('[data-weather-stand]').textContent, /^Stand: —$/);

  const first = element.querySelector('.weather-day');
  assert.match(first.textContent, /Sonnig bis leicht bewölkt/);
  assert.match(first.textContent, /Max 17 ° \/ Min 7 °/);
  assert.equal(factValue(first, 'Regen'), '—');
  assert.equal(factValue(first, 'Wind'), '—');
  assert.equal(factValue(first, 'Sonnenaufgang'), '—');
  assert.equal(first.dataset.badWeather, 'false');
  assert.equal(first.querySelector('.badge--bad'), null);
  assert.match(element.querySelector('.weather__note').textContent, /Fallback-Werte/);
});

test('UI: Fehlerstatus zeigt klare Meldung und keine Karten', async () => {
  const { element } = await mountWith({
    service: { getWeather: async () => result([], 'error') },
  });

  assert.equal(element.querySelector('[data-weather-stand]').textContent, 'Wetter derzeit nicht verfügbar.');
  assert.equal(element.querySelectorAll('.weather-day').length, 0);
  assert.match(element.querySelector('.weather__note').textContent, /weder online noch aus dem Cache/);
});

test('UI: Cache-Status zeigt den Offline-Hinweis', async () => {
  const { element } = await mountWith({
    service: { getWeather: async () => result(API_DAYS, 'offline-cache') },
  });

  assert.equal(element.querySelector('[data-weather-source]').textContent, 'Cache (offline)');
  assert.match(element.querySelector('[data-weather-stand]').textContent, /^Stand: /);
});

test('UI: Tageskarte mit Gewitter und beiden Schlechtwetter-Gründen', () => {
  const item = renderWeatherDay({
    date: '2026-12-31',
    weatherCode: 95,
    tempMaxC: 12,
    tempMinC: 4,
    precipitationProbabilityMax: 80,
    windSpeedMaxKmh: 45,
    sunrise: '2026-12-31T08:15',
    sunset: '2026-12-31T17:46',
    source: 'api',
  });

  assert.ok(item.classList.contains('weather-day--bad'));
  assert.equal(item.dataset.badWeather, 'true');
  assert.match(item.textContent, /Gewitter/);
  assert.match(item.textContent, /Regenwahrscheinlichkeit ≥ 50 %/);
  assert.match(item.textContent, /Wind ≥ 30 km\/h/);
  assert.match(item.textContent, /Max 12 ° \/ Min 4 °/);
  assert.equal(item.dataset.weatherDate, '2026-12-31');
});

test('UI: fehlende Werte werden als — angezeigt, ohne Schlechtwetter-Fehlurteil', () => {
  const item = renderWeatherDay({ date: '2026-12-31', source: 'weatherFallback', condition: 'Sonnig' });

  assert.equal(item.dataset.badWeather, 'false');
  assert.equal(item.querySelector('.weather-day__warning'), null);
  // Temperaturen fehlen -> „Max — / Min —“
  assert.match(item.textContent, /Max — \/ Min —/);
  assert.equal(factValue(item, 'Regen'), '—');
  assert.equal(factValue(item, 'Wind'), '—');
});

test('UI: Fallback-Text wird nicht als HTML interpretiert', async () => {
  const days = [{
    date: '2026-12-29',
    weatherFallback: {
      tempMaxC: 17,
      tempMinC: 7,
      condition: '<img src=x onerror="window.__weatherXss=1">',
    },
  }];

  const { element } = await mountWith({
    service: { getWeather: async () => result(buildFallbackDays(days), 'fallback') },
  }, days);

  assert.equal(element.querySelector('img'), null);
  assert.equal(window.__weatherXss, undefined);
  assert.match(element.textContent, /<img src=x onerror/);
});

test('UI: Mount mit echtem Service und Fake-API ist online', async () => {
  const payload = {
    latitude: 37.82909,
    longitude: -0.82542044,
    timezone: 'Europe/Madrid',
    daily: {
      time: ['2026-12-29', '2026-12-30', '2026-12-31'],
      weather_code: [0, 61, 3],
      temperature_2m_max: [20, 15, 12],
      temperature_2m_min: [5, 6, 4],
      precipitation_probability_max: [10, 80, 50],
      wind_speed_10m_max: [10, 40, 29],
      sunrise: ['2026-12-29T08:17', '2026-12-30T08:16', '2026-12-31T08:15'],
      sunset: ['2026-12-29T17:48', '2026-12-30T17:47', '2026-12-31T17:46'],
    },
  };

  const { element, result: value } = await mountWith({
    store: createMemoryStore(),
    fetchImpl: async () => new Response(JSON.stringify(payload), {
      headers: { 'content-type': 'application/json' },
    }),
  });

  assert.equal(value.status, 'online');
  assert.equal(element.querySelectorAll('.weather-day').length, 3);
  assert.equal(element.querySelector('[data-weather-source]').textContent, 'Open-Meteo');
  assert.equal(factValue(element.querySelectorAll('.weather-day')[1], 'Regen'), '80 %');
});