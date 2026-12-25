/**
 * Kartenvorschau je Tagesplan-Eintrag über OpenStreetMap (Embed-iframe).
 *
 * Die Karte wird direkt von www.openstreetmap.org geladen:
 *   https://www.openstreetmap.org/export/embed.html?bbox=...&layer=mapnik&marker=lat,lon
 * Ein Eintrag bekommt genau einen Pin. Fehlen Koordinaten oder ist das Netz
 * weg, bleibt kein leerer/schwarzer iframe stehen, sondern ein lesbarer
 * Hinweis. Der Service Worker führt OSM-Domain-Anfragen nicht vor (cross-
 * origin) und vorcacht sie nicht; der Offline-Fall wird hier abgedeckt.
 *
 * Alle Texte werden über textContent gesetzt – keine HTML-Interpretation.
 */

export const OSM_EMBED_URL = 'https://www.openstreetmap.org/export/embed.html';
export const MAP_SPAN_DEG = 0.012; // ca. 1,3 km Kartenbreite um den Pin
export const DEFAULT_LOAD_TIMEOUT_MS = 10_000;

export function isValidCoordinate(lat, lon) {
  return typeof lat === 'number'
    && Number.isFinite(lat)
    && typeof lon === 'number'
    && Number.isFinite(lon)
    && lat >= -90
    && lat <= 90
    && lon >= -180
    && lon <= 180;
}

/**
 * Buildet die OSM-Embed-URL mit Pin und passendem BBox-Fenster.
 * Liefert null bei ungültigen/fehlenden Koordinaten.
 */
export function buildEmbedUrl(lat, lon) {
  if (!isValidCoordinate(lat, lon)) return null;

  const halfLat = MAP_SPAN_DEG / 2;
  const latitudeRad = (lat * Math.PI) / 180;
  // Längenmaß skaliert mit cos(Breite), damit das Fenster fast quadratisch ist.
  const halfLon = MAP_SPAN_DEG / 2 / Math.max(Math.cos(latitudeRad), 0.01);
  const bbox = [lon - halfLon, lat - halfLat, lon + halfLon, lat + halfLat]
    .map((value) => value.toFixed(6))
    .join(',');
  const marker = `${lat.toFixed(6)},${lon.toFixed(6)}`;

  return `${OSM_EMBED_URL}?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${encodeURIComponent(marker)}`;
}

function fallbackElement(title, text) {
  const fallback = document.createElement('div');
  fallback.className = 'tp-map__fallback';
  fallback.setAttribute('role', 'status');
  const head = document.createElement('strong');
  head.textContent = title;
  fallback.append(head, document.createTextNode(` ${text}`));
  return fallback;
}

function isOnlineNow() {
  if (typeof window !== 'undefined' && window.navigator) return Boolean(window.navigator.onLine);
  if (typeof navigator !== 'undefined') return Boolean(navigator.onLine);
  return true;
}

/**
 * Erzeugt die Kartenvorschau für einen Eintrag.
 *
 * @param {object} options
 * @param {number} [options.lat] Breitengrad
 * @param {number} [options.lon] Längengrad
 * @param {string} [options.label] Platzname für iframe-Title/Barrierefreiheit
 * @param {string} [options.note] optionaler Hinweis zur Koordinaten-Genauigkeit
 * @param {boolean} [options.online] Anfangsnetzstatus (Default: navigator.onLine)
 * @param {number} [options.loadTimeoutMs] Timeout bis zum Hinweis „nicht ladbar“
 * @returns {HTMLElement} mit `dispose()` (entfernt Listener/Timeout)
 */
export function createMapPreview({
  lat,
  lon,
  label,
  note,
  approximate = false,
  online,
  loadTimeoutMs = DEFAULT_LOAD_TIMEOUT_MS,
} = {}) {
  const root = document.createElement('div');
  root.className = 'tp-map';
  root.dataset.map = 'true';
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', `Kartenvorschau: ${label || 'Ort'}`);

  const viewport = document.createElement('div');
  viewport.className = 'tp-map__viewport';
  root.append(viewport);

  if (note) {
    const noteElement = document.createElement('p');
    noteElement.className = 'tp-map__note';
    noteElement.textContent = note;
    root.append(noteElement);
  }

  let timer = null;
  let isOnline = typeof online === 'boolean' ? online : isOnlineNow();

  const clearTimer = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const approximateBadge = () => {
    const badge = document.createElement('span');
    badge.className = 'tp-map__approx';
    badge.textContent = 'ungefähre Lage';
    return badge;
  };

  const showFallback = (title, text) => {
    clearTimer();
    viewport.replaceChildren();
    const content = fallbackElement(title, text);
    if (approximate) viewport.append(approximateBadge(), content);
    else viewport.append(content);
    root.classList.remove('tp-map--map', 'tp-map--loading', 'tp-map--ready', 'tp-map--offline');
    root.classList.add('tp-map--fallback');
  };

  const showMap = () => {
    clearTimer();
    const url = buildEmbedUrl(lat, lon);
    if (!url) {
      showFallback('Keine Karte verfügbar', 'Die Koordinaten für diesen Ort fehlen oder sind ungültig.');
      return;
    }

    viewport.replaceChildren();
    if (approximate) viewport.append(approximateBadge());

    const loading = document.createElement('p');
    loading.className = 'tp-map__loading';
    loading.textContent = 'Karte wird geladen …';

    const frame = document.createElement('iframe');
    frame.src = url;
    frame.title = `OpenStreetMap-Karte: ${label || 'Ort'}`;
    frame.setAttribute('referrerpolicy', 'no-referrer');
    frame.setAttribute('loading', 'eager');

    let settled = false;
    const settle = () => {
      if (settled) return;
      settled = true;
      clearTimer();
      loading.remove();
      root.classList.remove('tp-map--loading');
      root.classList.add('tp-map--ready');
    };

    frame.addEventListener('load', settle, { once: true });
    frame.addEventListener('error', () => {
      if (settled) return;
      settled = true;
      showFallback(
        'Karte nicht ladbar',
        'Die Kartenansicht konnte nicht geladen werden. Prüfe die Netzverbindung oder nutze den Tagesplan offline.',
      );
    }, { once: true });

    timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      showFallback(
        'Karte nicht ladbar',
        'Die Kartenansicht hat nicht rechtzeitig geantwortet. Prüfe die Netzverbindung.',
      );
    }, loadTimeoutMs);

    viewport.append(loading, frame);
    root.classList.remove('tp-map--fallback', 'tp-map--offline');
    root.classList.add('tp-map--map', 'tp-map--loading');
  };

  const applyConnectivity = () => {
    if (!isOnline) {
      showFallback(
        'Offline',
        'Die Karte lädt nur mit Netzverbindung. Der Tagesplan und alle Notizen bleiben nutzbar.',
      );
      return;
    }
    showMap();
  };

  const handleOnlineOrOffline = () => {
    if (!root.isConnected) return;
    isOnline = isOnlineNow();
    applyConnectivity();
  };

  window.addEventListener('online', handleOnlineOrOffline);
  window.addEventListener('offline', handleOnlineOrOffline);

  root.dispose = () => {
    window.removeEventListener('online', handleOnlineOrOffline);
    window.removeEventListener('offline', handleOnlineOrOffline);
    clearTimer();
  };

  applyConnectivity();
  return root;
}