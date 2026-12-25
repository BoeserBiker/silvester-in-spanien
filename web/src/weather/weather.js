import { createMemoryStore, createWeatherStore, WEATHER_CACHE_ID, WEATHER_CACHE_TTL_MS } from './cache.js';
import { WeatherError } from './errors.js';
import { fetchForecast, normalizeForecast } from './forecast.js';

/**
 * Schlechtwetter-Schwellen.
 *
 * Regen ≥ 50 % steht im Pflichtenheft (§3.2). Die Wind-Schwelle ist dort
 * nicht beziffert (offener Punkt O9); Vorschlag ≥ 30 km/h (Beaufort ~5,
 * spürbar für Radtouren an den Salinen) ist umgesetzt und dokumentiert.
 */
export const DEFAULT_BAD_WEATHER = Object.freeze({
  minPrecipitationProbability: 50,
  minWindSpeedKmh: 30,
});

function finiteNumberOrNull(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** Baut die Fallback-Tageszeilen aus `weatherFallback` (trip-data.json). */
export function buildFallbackDay(day) {
  const fallback = day?.weatherFallback ?? {};
  const condition = typeof fallback.condition === 'string' && fallback.condition.trim() !== ''
    ? fallback.condition.trim()
    : null;

  return {
    date: day?.date ?? null,
    weatherCode: null,
    tempMaxC: finiteNumberOrNull(fallback.tempMaxC),
    tempMinC: finiteNumberOrNull(fallback.tempMinC),
    precipitationProbabilityMax: null,
    windSpeedMaxKmh: null,
    sunrise: null,
    sunset: null,
    condition,
    source: 'weatherFallback',
  };
}

export function buildFallbackDays(days) {
  if (!Array.isArray(days)) return [];
  return days.map(buildFallbackDay);
}

/**
 * Vereinigt API-Tage mit den Reisetagen. API-Werte haben Vorrang; fehlende
 * oder vergangene Tage (Open-Meteo liefert keine Vergangenheit) fallen auf
 * den jeweiligen `weatherFallback`. Nicht im Trip enthaltene API-Tage bleiben
 * außen vor.
 *
 * @param {Array<object>} apiDays Normalisierte API-Tage
 * @param {Array<object>} tripDays Reisetage aus trip-data.json
 * @returns {Array<object>}
 */
export function mergeWeatherDays(apiDays = [], tripDays = []) {
  const apiByDate = new Map();
  for (const day of Array.isArray(apiDays) ? apiDays : []) {
    if (day?.date) apiByDate.set(day.date, day);
  }

  if (!Array.isArray(tripDays) || tripDays.length === 0) {
    return [...apiByDate.values()];
  }

  const merged = [];
  for (const day of tripDays) {
    const date = day?.date;
    merged.push((date ? apiByDate.get(date) : null) ?? buildFallbackDay(day));
  }
  return merged;
}

/**
 * @param {object} day Tageswetter
 * @param {{ minPrecipitationProbability?: number, minWindSpeedKmh?: number }} [thresholds]
 * @returns {Array<'rain'|'wind'>} Gründe für Schlechtwetter (leer = kein Schlechtwetter)
 */
export function badWeatherReasons(day, thresholds = DEFAULT_BAD_WEATHER) {
  const rainLimit = thresholds.minPrecipitationProbability ?? DEFAULT_BAD_WEATHER.minPrecipitationProbability;
  const windLimit = thresholds.minWindSpeedKmh ?? DEFAULT_BAD_WEATHER.minWindSpeedKmh;
  const reasons = [];

  const rain = finiteNumberOrNull(day?.precipitationProbabilityMax);
  const wind = finiteNumberOrNull(day?.windSpeedMaxKmh);

  if (rain !== null && rain >= rainLimit) reasons.push('rain');
  if (wind !== null && wind >= windLimit) reasons.push('wind');
  return reasons;
}

export function isBadWeather(day, thresholds = DEFAULT_BAD_WEATHER) {
  return badWeatherReasons(day, thresholds).length > 0;
}

export function badWeatherReasonText(reasons, thresholds = DEFAULT_BAD_WEATHER) {
  const rainLimit = thresholds.minPrecipitationProbability ?? DEFAULT_BAD_WEATHER.minPrecipitationProbability;
  const windLimit = thresholds.minWindSpeedKmh ?? DEFAULT_BAD_WEATHER.minWindSpeedKmh;
  const labels = [];
  if (reasons?.includes('rain')) labels.push(`Regenwahrscheinlichkeit ≥ ${rainLimit} %`);
  if (reasons?.includes('wind')) labels.push(`Wind ≥ ${windLimit} km/h`);
  return labels.join(' und ');
}

/** Kompakter Kleidungstipp (Pflichtenheft §3.2). */
export function clothingTip(day, thresholds = DEFAULT_BAD_WEATHER) {
  const reasons = badWeatherReasons(day, thresholds);
  if (reasons.includes('rain')) {
    return 'Regen: Jacke, Schirm und wetterfeste Schuhe mitnehmen.';
  }
  if (reasons.includes('wind')) {
    return 'Starker Wind: winddichte Jacke und Schal, besonders an den Salinen.';
  }

  const max = finiteNumberOrNull(day?.tempMaxC);
  if (max === null) return 'Wetterdaten noch nicht verfügbar — entspannt packen.';
  if (max < 10) return 'Kalt: warme Kleidung und eine echte Jacke.';
  if (max < 18) return 'Mild: Zwiebelprinzip mit leichter Jacke.';
  return 'Warm: leichte Kleidung, abends eine Jacke mitnehmen.';
}

/* ---------------------------- Anzeige-Formate ---------------------------- */

function zonedParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  }).formatToParts(date);

  const value = (type) => parts.find((part) => part.type === type)?.value;
  let hours = value('hour') ?? '00';
  if (hours === '24') hours = '00';

  return {
    year: value('year') ?? '',
    month: value('month') ?? '',
    day: value('day') ?? '',
    hours,
    minutes: value('minute') ?? '00',
  };
}

/**
 * Formatiert den Stand als „Stand: heute, 08:30 Uhr“ (Europe/Madrid).
 * Bei fehlendem/zukünftigem Zeitstempel „Stand: —“.
 *
 * @param {string|null|undefined} fetchedAt ISO-Zeitstempel
 * @param {{ now?: Date, timeZone?: string }} [options]
 * @returns {string}
 */
export function formatStand(fetchedAt, { now = new Date(), timeZone = 'Europe/Madrid' } = {}) {
  if (!fetchedAt) return 'Stand: —';

  const fetched = new Date(fetchedAt);
  const current = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(fetched.getTime()) || Number.isNaN(current.getTime())) return 'Stand: —';

  const source = zonedParts(fetched, timeZone);
  const target = zonedParts(current, timeZone);

  const sameDay = source.year === target.year
    && source.month === target.month
    && source.day === target.day;

  const time = `${source.hours}:${source.minutes} Uhr`;
  if (sameDay) return `Stand: heute, ${time}`;

  // Gestern: Vergleichsdatum um einen Tag verschoben.
  const yesterday = new Date(current.getTime());
  yesterday.setDate(yesterday.getDate() - 1);
  const previous = zonedParts(yesterday, timeZone);
  const isYesterday = source.year === previous.year
    && source.month === previous.month
    && source.day === previous.day;

  if (isYesterday) return `Stand: gestern, ${time}`;

  return `Stand: ${source.day}.${source.month}.` + `, ${time}`;
}

/**
 * @param {string|null|undefined} date ISO-Datum (YYYY-MM-DD)
 * @param {{ now?: Date }} [options]
 * @returns {string} z. B. „Di., 29.12.“
 */
export function formatDayHeading(date, { now = new Date() } = {}) {
  if (!date) return 'ohne Datum';
  const parsed = new Date(`${date}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return String(date);

  const currentYear = new Intl.DateTimeFormat('en-CA', { year: 'numeric', timeZone: 'UTC' }).format(now);
  const options = {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
  };
  if (Number(currentYear) !== parsed.getFullYear()) options.year = 'numeric';

  const formatter = new Intl.DateTimeFormat('de-DE', options);
  return formatter.format(parsed);
}

export function formatTemp(value) {
  const number = finiteNumberOrNull(value);
  return number === null ? '—' : `${Math.round(number)} °`;
}

export function formatPercent(value) {
  const number = finiteNumberOrNull(value);
  return number === null ? '—' : `${Math.round(number)} %`;
}

export function formatWind(value) {
  const number = finiteNumberOrNull(value);
  return number === null ? '—' : `${Math.round(number)} km/h`;
}

/** „2026-12-29T08:17“ oder „2026-12-29T08:17:00+01:00“ → „08:17“. */
export function formatClock(value) {
  if (typeof value !== 'string') return '—';
  const match = value.match(/T(\d{2}:\d{2})/);
  if (match) return match[1];
  const short = value.match(/^(\d{2}:\d{2})/);
  return short ? short[1] : '—';
}

/* ---------------------------- Service / Cache ---------------------------- */

function isUsableCacheEntry(entry) {
  if (!entry || !Array.isArray(entry.days) || entry.days.length === 0) return false;
  if (Number.isNaN(Date.parse(entry.fetchedAt ?? ''))) return false;
  return entry.days.every((day) => (
    day && typeof day.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day.date)
  ));
}

export function isCacheFresh(entry, now, ttlMs) {
  if (!isUsableCacheEntry(entry)) return false;

  const fetchedAt = Date.parse(entry.fetchedAt);
  const expiresAt = Date.parse(entry.expiresAt ?? '');
  const limit = Number.isNaN(expiresAt) ? fetchedAt + ttlMs : expiresAt;

  return limit > now.getTime();
}

/**
 * Bündelt Fetch, Cache und Fallback zu einer nicht-throwenden API.
 *
 * Status:
 * - `online`: frische/API-Daten (Cache wurde aktualisiert)
 * - `cached`: gültiger Cache, kein Netzwerkversuch
 * - `offline-cache`: Netzfehler, älterer Cache wird angezeigt (stale)
 * - `fallback`: keine Daten, `weatherFallback` aus den Reisedaten
 * - `error`: überhaupt keine Daten
 *
 * @param {object} [options]
 * @param {typeof fetch} [options.fetchImpl]
 * @param {object} [options.store] Injizierbarer Cache (Tests)
 * @param {() => Date} [options.now]
 * @param {number} [options.ttlMs] Standard: 3 h
 * @param {number} [options.timeoutMs] Standard: 8 s
 * @param {(message: string, error?: unknown) => void} [options.warn]
 */
export function createWeatherService({
  fetchImpl,
  store,
  now = () => new Date(),
  ttlMs = WEATHER_CACHE_TTL_MS,
  timeoutMs = 8000,
  warn = (message, error) => console.warn(message, error),
} = {}) {
  const primaryStore = store ?? createWeatherStore();
  const memoryStore = createMemoryStore();

  async function readCache() {
    try {
      const entry = await primaryStore.get();
      if (entry) return entry;
    } catch (error) {
      warn('Wetter-Cache konnte nicht gelesen werden; nutze In-Memory-Cache.', error);
    }
    try {
      return await memoryStore.get();
    } catch {
      return null;
    }
  }

  async function writeCache(entry) {
    try {
      await primaryStore.put(entry);
    } catch (error) {
      warn('Wetter-Cache konnte nicht geschrieben werden.', error);
    }
    try {
      await memoryStore.put(entry);
    } catch {
      // In-Memory ist nur ein Hilfscache; der Online-Response bleibt gültig.
    }
  }

  return {
    async getWeather({ days, forceRefresh = false, signal } = {}) {
      const tripDays = Array.isArray(days) ? days : [];
      const cached = await readCache();
      const currentTime = now();

      if (!forceRefresh && isCacheFresh(cached, currentTime, ttlMs)) {
        return {
          days: cached.days,
          status: 'cached',
          stale: false,
          source: 'cache',
          fetchedAt: cached.fetchedAt ?? null,
          expiresAt: cached.expiresAt ?? null,
          error: null,
        };
      }

      try {
        const payload = await fetchForecast({ fetchImpl, timeoutMs, signal });
        const normalized = normalizeForecast(payload);
        const merged = mergeWeatherDays(normalized.days, tripDays);
        // Einheitliche Uhr: fetchedAt/expiresAt folgen derselben `now`-Funktion
        // wie der TTL-Vergleich (macht Tests und Simulationen deterministisch).
        const fetchedAt = now().toISOString();

        const entry = {
          id: WEATHER_CACHE_ID,
          latitude: normalized.latitude,
          longitude: normalized.longitude,
          timezone: normalized.timezone,
          days: merged,
          fetchedAt,
          expiresAt: new Date(Date.parse(fetchedAt) + ttlMs).toISOString(),
          source: 'api',
        };

        await writeCache(entry);

        return {
          days: merged,
          status: 'online',
          stale: false,
          source: 'api',
          fetchedAt,
          expiresAt: entry.expiresAt,
          error: null,
        };
      } catch (error) {
        const weatherError = error instanceof WeatherError
          ? error
          : new WeatherError('weather-network', 'Wetter konnte nicht abgerufen werden.', { cause: error });

        if (isUsableCacheEntry(cached)) {
          return {
            days: cached.days,
            status: 'offline-cache',
            stale: true,
            source: 'cache',
            fetchedAt: cached.fetchedAt ?? null,
            expiresAt: cached.expiresAt ?? null,
            error: weatherError,
          };
        }

        const fallbackDays = buildFallbackDays(tripDays);
        if (fallbackDays.length > 0) {
          return {
            days: fallbackDays,
            status: 'fallback',
            stale: true,
            source: 'weatherFallback',
            fetchedAt: null,
            expiresAt: null,
            error: weatherError,
          };
        }

        return {
          days: [],
          status: 'error',
          stale: true,
          source: null,
          fetchedAt: null,
          expiresAt: null,
          error: weatherError,
        };
      }
    },
  };
}