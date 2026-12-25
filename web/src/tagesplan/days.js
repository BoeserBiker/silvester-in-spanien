/**
 * Reisetage und Alternativen aus trip-data.json (public, keine Buchungsdaten).
 *
 * Die 7 Tage × 3 Optionen (21 Alternativen) liegen als Klartext-JSON im Repo
 * und werden gebündelt; sie enthalten bewusst keine PNR-, Buchungs- oder
 * Kontaktdaten. Die entschlüsselte Quelle (`sensitive-data.json`) enthält
 * dagegen die Safe-Daten und keine Tagespläne.
 */

import tripData from '../../../trip-data.json' with { type: 'json' };

export const TRIP_DAYS = Array.isArray(tripData?.days) ? tripData.days : [];
export const TRIP_META = tripData?.meta ?? {};

/**
 * Standard-Schlechtwetter-Schwellen (Pflichtenheft §3.2: Regen ≥ 50 %;
 * Wind ≥ 30 km/h ist der freigegebene Vorschlag O9/2a). Quelle ist das
 * Wetter-Modul, damit UI und Wetter-Service nie auseinanderlaufen.
 */
export { DEFAULT_BAD_WEATHER as DEFAULT_THRESHOLDS } from '../weather/weather.js';

/**
 * Karten-Links (F-07): Die Koordinaten der Lokale sind nicht verifiziert.
 * Entscheidung 3b/5a lautet „keine Karten-Links“; der Standard ist daher
 * false. Ist später 5b/5c freigegeben, hier auf true stellen – der Renderer
 * prüft zusätzlich, dass das Ziel ein https-URL ist. Der Override
 * (`mapLinks`) bleibt für Tests/Freigaben verfügbar, gilt aber nicht als Standard.
 */
export const MAP_LINKS_ENABLED = false;

/** Formatierung einer Distanz im Deutschen (Komma, eine Nachkommastelle). */
export function formatKm(kilometres) {
  const value = Number(kilometres);
  if (!Number.isFinite(value)) return '—';
  return `${value.toFixed(1).replace('.', ',')} km`;
}

/**
 * Liefert die Tagespläne: vorhandene, gültige Tage aus dem entschlüsselten
 * Datenpaket, sonst die gebündelten öffentlichen Tagespläne.
 */
export function resolveDays(decryptedDays) {
  const valid = Array.isArray(decryptedDays)
    ? decryptedDays.filter((day) => day && Array.isArray(day.options) && day.options.length > 0)
    : [];
  return valid.length > 0 ? valid : TRIP_DAYS;
}

export function findDay(days, date) {
  return days.find((day) => day?.date === date) ?? null;
}

export function findOption(day, optionId) {
  return day?.options?.find((option) => option?.id === optionId) ?? null;
}

export function optionNumber(day, optionId) {
  const index = day?.options?.findIndex((option) => option?.id === optionId) ?? -1;
  return index >= 0 ? index + 1 : null;
}

export function countAlternatives(days = TRIP_DAYS) {
  return days.reduce((total, day) => total + (day?.options?.length ?? 0), 0);
}

/** Längere Datumsform für die Tageskarte (Wochentag aus den Daten). */
export function formatDayLong(day) {
  if (!day?.date) return 'ohne Datum';
  const date = new Date(`${day.date}T00:00:00`);
  if (Number.isNaN(date.getTime())) return day.date;
  const readable = new Intl.DateTimeFormat('de-DE', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date);
  return day.weekday ? `${day.weekday}, ${readable}` : readable;
}

/** Kurze Chip-Bezeichnung, z. B. „Di. 29.12.“. */
export function formatDayShort(date) {
  if (!date) return '—';
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat('de-DE', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
  }).format(parsed);
}