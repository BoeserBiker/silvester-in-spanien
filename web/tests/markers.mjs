/**
 * Marker für den Klartext-Guard.
 *
 * Die echten Buchungswerte stehen nicht im Repo. Lokal können sie über
 * `sensitive-markers.json` (gitignored, aus sensitive-data.json generiert)
 * oder `SENSITIVE_MARKERS` (kommasepariert) geladen werden. Ohne diese
 * Quelle prüft der Guard generische Muster (EXP-…, PNR…/6 Zeichen,
 * 14-stellige Reiseplan-Nummer).
 */

import { readFile } from 'node:fs/promises';

export const GENERIC_PATTERNS = [
  { name: 'Expedia-Bestätigung', pattern: /\bEXP-\d{6,}\b/ },
  { name: 'PNR-Muster', pattern: /\bPNR\b\s*[:=]?\s*["']?[A-Z0-9]{6}\b/i },
  { name: 'Reiseplan-Nummer', pattern: /\b\d{14}\b/ },
];

export async function loadSensitiveMarkers() {
  const markers = new Set();

  if (process.env.SENSITIVE_MARKERS) {
    for (const value of process.env.SENSITIVE_MARKERS.split(',')) {
      const trimmed = value.trim();
      if (trimmed) markers.add(trimmed);
    }
    return [...markers];
  }

  try {
    const raw = await readFile(new URL('./sensitive-markers.json', import.meta.url), 'utf8');
    const parsed = JSON.parse(raw);
    const values = Array.isArray(parsed) ? parsed : parsed.markers ?? [];
    for (const value of values) {
      if (typeof value === 'string' && value.length > 0) markers.add(value);
    }
  } catch {
    // Kein lokales Marken-File: generische Muster reichen.
  }

  return [...markers];
}