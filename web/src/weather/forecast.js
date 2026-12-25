import { WeatherError, WEATHER_ERROR_CODES } from './errors.js';

/**
 * Open-Meteo ist schlüsselfrei. Die Koordinaten sind das Hotel Lodomar
 * (37.8358 / -0.7891) laut Pflichtenheft §3.2; die API rundet auf ihr
 * Gitter (37.82909 / -0.82542) — unkritisch für die Anzeige.
 */

export const FORECAST_ENDPOINT = 'https://api.open-meteo.com/v1/forecast';
export const LATITUDE = 37.8358;
export const LONGITUDE = -0.7891;
export const TIMEZONE = 'Europe/Madrid';

/** Pflichtenheft §3.2: bis 04.01. liegt am 25.12. mehr als 7 Tage voraus. */
export const FORECAST_DAYS = 16;

export const WEATHER_DAILY_FIELDS = Object.freeze([
  'weather_code',
  'temperature_2m_max',
  'temperature_2m_min',
  'precipitation_probability_max',
  'wind_speed_10m_max',
  'sunrise',
  'sunset',
]);

export const DEFAULT_TIMEOUT_MS = 8000;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Bauet die (key-freie) Forecast-URL.
 *
 * @param {{ latitude?: number, longitude?: number, forecastDays?: number, timezone?: string }} [options]
 * @returns {string}
 */
export function buildForecastUrl({
  latitude = LATITUDE,
  longitude = LONGITUDE,
  forecastDays = FORECAST_DAYS,
  timezone = TIMEZONE,
} = {}) {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    daily: WEATHER_DAILY_FIELDS.join(','),
    timezone,
    forecast_days: String(forecastDays),
  });
  return `${FORECAST_ENDPOINT}?${params.toString()}`;
}

/**
 * Ruft die Tagesvorhersage ab.
 *
 * @param {object} [options]
 * @param {typeof fetch} [options.fetchImpl] Injectierbarer Client (Tests)
 * @param {string} [options.url] Volle URL (Tests)
 * @param {number} [options.timeoutMs] Abbruch nach dieser Zeit
 * @param {AbortSignal} [options.signal] Zusätzlicher Abbruch durch den Aufrufer
 * @returns {Promise<object>} Roh-JSON aus Open-Meteo
 * @throws {WeatherError} NETWORK, TIMEOUT, HTTP_STATUS oder INVALID_RESPONSE
 */
export async function fetchForecast({
  fetchImpl = globalThis.fetch,
  url = buildForecastUrl(),
  timeoutMs = DEFAULT_TIMEOUT_MS,
  signal,
} = {}) {
  if (typeof fetchImpl !== 'function') {
    throw new WeatherError(WEATHER_ERROR_CODES.NETWORK, 'Kein Netzwerk-Client für den Wetter-Abruf verfügbar.');
  }

  const controller = new AbortController();
  let timedOut = false;
  let callerAborted = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onCallerAbort = () => {
    callerAborted = true;
    controller.abort();
  };

  if (signal) {
    if (signal.aborted) {
      callerAborted = true;
      controller.abort();
    } else {
      signal.addEventListener('abort', onCallerAbort, { once: true });
    }
  }

  try {
    const response = await fetchImpl(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      throw new WeatherError(
        WEATHER_ERROR_CODES.HTTP_STATUS,
        `Open-Meteo antwortet mit HTTP ${response.status}.`,
        { status: response.status },
      );
    }

    try {
      return await response.json();
    } catch (error) {
      throw new WeatherError(
        WEATHER_ERROR_CODES.INVALID_RESPONSE,
        'Antwort von Open-Meteo ist kein gültiges JSON.',
        { cause: error },
      );
    }
  } catch (error) {
    if (error instanceof WeatherError) throw error;
    if (callerAborted) {
      throw new WeatherError(WEATHER_ERROR_CODES.NETWORK, 'Wetter-Abruf wurde abgebrochen.', { cause: error });
    }
    if (timedOut) {
      throw new WeatherError(
        WEATHER_ERROR_CODES.TIMEOUT,
        `Zeitlimit von ${timeoutMs} ms beim Wetter-Abruf überschritten.`,
        { cause: error },
      );
    }
    const reason = error?.message ?? 'unbekannter Fehler';
    throw new WeatherError(WEATHER_ERROR_CODES.NETWORK, `Netzwerkfehler beim Wetter-Abruf: ${reason}.`, { cause: error });
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onCallerAbort);
  }
}

function dailyNumber(daily, field, index) {
  const values = daily?.[field];
  if (!Array.isArray(values)) return null;
  const value = values[index];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function dailyString(daily, field, index) {
  const values = daily?.[field];
  if (!Array.isArray(values)) return null;
  const value = values[index];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/**
 * Normalisiert die Open-Meteo-Antwort auf das interne Tagesmodell.
 * Fehlende Werte werden zu `null` (nicht zu 0), damit die UI „—“ zeigt
 * und Schlechtwetter nicht fälschlich aus `null` ableitet.
 *
 * @param {unknown} payload Roh-Antwort
 * @returns {{ latitude: number|null, longitude: number|null, timezone: string|null, days: Array<object> }}
 * @throws {WeatherError} INVALID_RESPONSE
 */
export function normalizeForecast(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new WeatherError(WEATHER_ERROR_CODES.INVALID_RESPONSE, 'Antwort von Open-Meteo ist kein Objekt.');
  }

  const daily = payload.daily;
  if (!daily || typeof daily !== 'object' || !Array.isArray(daily.time) || daily.time.length === 0) {
    throw new WeatherError(WEATHER_ERROR_CODES.INVALID_RESPONSE, 'Antwort von Open-Meteo enthält keine tagesweisen Daten.');
  }

  const days = daily.time
    .map((date, index) => {
      if (typeof date !== 'string' || !DATE_PATTERN.test(date)) return null;
      return {
        date,
        weatherCode: dailyNumber(daily, 'weather_code', index),
        tempMaxC: dailyNumber(daily, 'temperature_2m_max', index),
        tempMinC: dailyNumber(daily, 'temperature_2m_min', index),
        precipitationProbabilityMax: dailyNumber(daily, 'precipitation_probability_max', index),
        windSpeedMaxKmh: dailyNumber(daily, 'wind_speed_10m_max', index),
        sunrise: dailyString(daily, 'sunrise', index),
        sunset: dailyString(daily, 'sunset', index),
        source: 'api',
      };
    })
    .filter((day) => day !== null);

  if (days.length === 0) {
    throw new WeatherError(WEATHER_ERROR_CODES.INVALID_RESPONSE, 'Kein gültiges Tagesdatum in der Antwort.');
  }

  return {
    latitude: typeof payload.latitude === 'number' && Number.isFinite(payload.latitude) ? payload.latitude : null,
    longitude: typeof payload.longitude === 'number' && Number.isFinite(payload.longitude) ? payload.longitude : null,
    timezone: typeof payload.timezone === 'string' && payload.timezone.length > 0 ? payload.timezone : null,
    days,
  };
}