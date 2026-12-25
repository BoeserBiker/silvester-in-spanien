/**
 * WMO-Wettercodes (Open-Meteo `weather_code`) auf deutsches Label, Icon und
 * eine grobe Kategorie.
 *
 * Die Tabelle ist statisch: kein externer Icon-Dienst, funktioniert offline.
 * Emojis sind nur deklarativ (`aria-hidden`), der Text steht immer daneben.
 */

export const UNKNOWN_WEATHER = Object.freeze({
  code: null,
  label: 'Keine Wetterdaten',
  short: '—',
  icon: '•',
  group: 'unknown',
});

/** @typedef {{ code: number|null, label: string, short: string, icon: string, group: string }} WeatherDescription */

const TABLE = {
  0: { label: 'Klar', short: 'Klar', icon: '☀️', group: 'clear' },
  1: { label: 'Meist klar', short: 'Meist klar', icon: '🌤️', group: 'clear' },
  2: { label: 'Teilweise bewölkt', short: 'Teilwolkig', icon: '⛅', group: 'cloudy' },
  3: { label: 'Bewölkt', short: 'Bewölkt', icon: '☁️', group: 'cloudy' },
  45: { label: 'Nebel', short: 'Nebel', icon: '🌫️', group: 'fog' },
  48: { label: 'Nebel mit Reif', short: 'Nebel/Reif', icon: '🌫️', group: 'fog' },
  51: { label: 'leichter Nieselregen', short: 'Niesel', icon: '🌦️', group: 'drizzle' },
  53: { label: 'Nieselregen', short: 'Niesel', icon: '🌦️', group: 'drizzle' },
  55: { label: 'starker Nieselregen', short: 'Niesel', icon: '🌧️', group: 'drizzle' },
  56: { label: 'Gefrierender Nieselregen', short: 'Gefrier-Niesel', icon: '🌧️', group: 'drizzle' },
  57: { label: 'Gefrierender Nieselregen', short: 'Gefrier-Niesel', icon: '🌧️', group: 'drizzle' },
  61: { label: 'Regen (leichter)', short: 'Regen', icon: '🌧️', group: 'rain' },
  63: { label: 'Regen', short: 'Regen', icon: '🌧️', group: 'rain' },
  65: { label: 'Regen (stark)', short: 'Regen stark', icon: '🌧️', group: 'rain' },
  66: { label: 'Gefrierender Regen', short: 'Gefrier-Regen', icon: '🌧️', group: 'rain' },
  67: { label: 'Gefrierender Regen', short: 'Gefrier-Regen', icon: '🌧️', group: 'rain' },
  71: { label: 'Schnee (leichter)', short: 'Schnee', icon: '🌨️', group: 'snow' },
  73: { label: 'Schnee', short: 'Schnee', icon: '🌨️', group: 'snow' },
  75: { label: 'Schnee (stark)', short: 'Schnee stark', icon: '❄️', group: 'snow' },
  77: { label: 'Schneegriesel', short: 'Griesel', icon: '🌨️', group: 'snow' },
  80: { label: 'Schauer (leichter)', short: 'Schauer', icon: '🌦️', group: 'rain' },
  81: { label: 'Schauer', short: 'Schauer', icon: '🌧️', group: 'rain' },
  82: { label: 'Starke Schauer', short: 'Schauer stark', icon: '⛈️', group: 'rain' },
  85: { label: 'Schneeschauer (leichter)', short: 'Schneeschauer', icon: '🌨️', group: 'snow' },
  86: { label: 'Schneeschauer (stark)', short: 'Schneeschauer stark', icon: '❄️', group: 'snow' },
  95: { label: 'Gewitter', short: 'Gewitter', icon: '⛈️', group: 'thunderstorm' },
  96: { label: 'Gewitter mit Hagel', short: 'Gewitter/Hagel', icon: '⛈️', group: 'thunderstorm' },
  99: { label: 'Gewitter mit starkem Hagel', short: 'Gewitter/Hagel', icon: '⛈️', group: 'thunderstorm' },
};

export function describeWeatherCode(code) {
  const normalized = typeof code === 'number' && Number.isFinite(code) ? Math.trunc(code) : null;
  if (normalized === null) return UNKNOWN_WEATHER;
  return TABLE[normalized] ?? UNKNOWN_WEATHER;
}

/** Starker Regen/Schauer/Gewitter (für Hinweise, nicht für die Schlechtwetter-Schwelle). */
export function isSignificantWeatherCode(code) {
  const { group } = describeWeatherCode(code);
  return group === 'rain' || group === 'thunderstorm' || group === 'snow';
}

export function weatherGroup(code) {
  return describeWeatherCode(code).group;
}