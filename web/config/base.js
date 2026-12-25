/**
 * Base-Path der PWA.
 *
 * GitHub Pages liefert den Repo-Namen als Unterpfad (`/silvester-in-spanien/`).
 * Lokal und bei eigener Domain kann `PWA_BASE` überschrieben werden (`/`).
 * Die Normalize-Logik hängt bewusst außerhalb von vite.config.js, damit sie
 * ohne Vite- und Build-Ausführung testbar ist.
 */

export const DEFAULT_BASE = '/silvester-in-spanien/';

/**
 * Normalisiert einen Base-Path auf ein Vite-Konstrukt:
 * führender und abschließender Slash, kein Leerzeichen, keine URL.
 *
 * @param {string | undefined | null} raw Wert aus PWA_BASE (oder äquivalentem Env)
 * @returns {string} Base-Path, z. B. "/silvester-in-spanien/"
 */
export function resolveBase(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return DEFAULT_BASE;
  }

  let base = String(raw).trim();

  if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(base) || base.startsWith('//')) {
    throw new Error(`PWA_BASE muss ein absoluter Pfad sein, keine URL: "${raw}"`);
  }

  if (!base.startsWith('/')) {
    base = `/${base}`;
  }
  if (!base.endsWith('/')) {
    base = `${base}/`;
  }

  return base;
}