/**
 * Typisierte Fehler für den Wetter-Layer.
 *
 * Die Oberfläche (UI) zeigt dem Nutzer keine technischen Meldungen, aber die
 * Tests und die Fehlerlogs brauchen eine stabile Kategorie. Der API-Key existiert
 * nicht; Fehler enthalten daher keine Geheimnisse.
 */

export const WEATHER_ERROR_CODES = Object.freeze({
  NETWORK: 'weather-network',
  TIMEOUT: 'weather-timeout',
  HTTP_STATUS: 'weather-http-status',
  INVALID_RESPONSE: 'weather-invalid-response',
});

export class WeatherError extends Error {
  /**
   * @param {keyof typeof WEATHER_ERROR_CODES|string} code Kategorie des Fehlers
   * @param {string} message Für Logs/Tests (nicht für die Anzeige)
   * @param {{ cause?: unknown, status?: number }} [options]
   */
  constructor(code, message, options = {}) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.name = 'WeatherError';
    this.code = code;
    this.status = options.status;
  }
}