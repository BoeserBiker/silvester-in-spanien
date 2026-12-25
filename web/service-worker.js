/* Service Worker der Reiseführer-PWA.
 *
 * Strategie: Network-First mit 3-s-Timeout, Offline-Fallback aus dem Shell-Cache.
 * Alle URLs sind relativ zum Scope, damit der Base-Path (z. B. /silvester-in-spanien/)
 * unabhängig von der Deploy-Umgebung funktioniert.
 *
 * Die Verschlüsselung liefert öffentlich ein verschlüsseltes Datenpaket unter
 * public/data/ (trip.enc.json bzw. sensitive.enc.json); es wird optional vorgecacht,
 * fehlt es, startet der Worker trotzdem.
 */

const CACHE_VERSION = 'v2';
const SHELL_CACHE = `silvester-shell-${CACHE_VERSION}`;
const RUNTIME_CACHE = 'silvester-runtime-v2';
const NETWORK_TIMEOUT_MS = 3000;
const BUILD_MANIFEST_URL = './asset-manifest.json';

const REQUIRED_PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];

const OPTIONAL_PRECACHE_URLS = ['./data/trip.enc.json', './data/sensitive.enc.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(install());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(activate());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const scope = new URL(self.registration.scope);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(scope.pathname)) return;

  event.respondWith(handleRequest(request));
});

async function install() {
  const shell = await caches.open(SHELL_CACHE);
  await precacheUrls(shell, REQUIRED_PRECACHE_URLS, 'Pflicht-Assets');
  await precacheUrls(shell, OPTIONAL_PRECACHE_URLS, 'optionale Assets', { optional: true });
  await precacheBuildEntries(shell);
}

async function activate() {
  const keys = await caches.keys();
  await Promise.all(
    keys
      .filter((name) => name.startsWith('silvester-') && name !== SHELL_CACHE && name !== RUNTIME_CACHE)
      .map((name) => caches.delete(name)),
  );
  await self.clients.claim();
}

async function precacheUrls(cache, urls, label, { optional = false } = {}) {
  for (const url of urls) {
    const request = new Request(url, { cache: 'reload' });
    try {
      const response = await fetch(request);
      if (!response.ok) {
        if (optional) {
          console.warn(`Service Worker: ${label} übersprungen (HTTP ${response.status}): ${url}`);
          continue;
        }
        throw new Error(`${label} nicht verfügbar (HTTP ${response.status}): ${url}`);
      }
      if (optional && url.endsWith('.json') && !response.headers.get('content-type')?.includes('json')) {
        // Manche Server liefern für fehlende Pfade das SPA-Fallback (HTML) mit 200 zurück.
        console.warn(`Service Worker: ${label} übersprungen (kein JSON): ${url}`);
        continue;
      }
      await cache.put(request, response);
    } catch (error) {
      if (optional) {
        console.warn(`Service Worker: ${label} übersprungen: ${url}`, error);
        continue;
      }
      throw error;
    }
  }
}

async function precacheBuildEntries(shell) {
  let manifestResponse;
  try {
    manifestResponse = await fetch(new Request(BUILD_MANIFEST_URL, { cache: 'reload' }));
  } catch (error) {
    console.warn('Service Worker: Build-Manifest nicht ladebar, precache statischer Assets nur.', error);
    return;
  }
  if (!manifestResponse.ok) {
    console.warn(`Service Worker: Build-Manifest HTTP ${manifestResponse.status}, precache statischer Assets nur.`);
    return;
  }

  let manifest;
  try {
    manifest = await manifestResponse.json();
  } catch (error) {
    console.warn('Service Worker: Build-Manifest nicht lesbar, precache statischer Assets nur.', error);
    return;
  }

  const entryKey = Object.entries(manifest).find(([, asset]) => asset.isEntry && asset.src === 'index.html')?.[0];
  if (!entryKey) {
    console.warn('Service Worker: Build-Manifest ohne index.html-Eintrag, precache statischer Assets nur.');
    return;
  }

  const assets = new Set();
  const visited = new Set();
  const collect = (key) => {
    if (visited.has(key)) return;
    visited.add(key);
    const asset = manifest[key];
    if (!asset) throw new Error(`Build-Manifest verweist auf einen fehlenden Eintrag: ${key}`);
    if (asset.file) assets.add(asset.file);
    for (const css of asset.css ?? []) assets.add(css);
    for (const imported of asset.imports ?? []) collect(imported);
  };
  collect(entryKey);

  await precacheUrls(shell, [...assets].map((file) => `./${file}`), 'Build-Assets');
}

async function handleRequest(request) {
  const isNavigation = request.mode === 'navigate';
  const shell = await caches.open(SHELL_CACHE);
  const runtime = await caches.open(RUNTIME_CACHE);
  const cacheKey = isNavigation ? './index.html' : request;
  const fallback = isNavigation
    ? await shell.match(cacheKey)
    : (await runtime.match(cacheKey)) ?? (await shell.match(cacheKey));

  try {
    const response = await fetchWithTimeout(request);
    if (response.ok) {
      await cachePut(isNavigation ? shell : runtime, cacheKey, response);
    }
    return response;
  } catch (error) {
    if (fallback) return fallback;
    if (isNavigation) {
      const offline = await shell.match('./index.html');
      if (offline) return offline;
    }
    throw error;
  }
}

async function cachePut(cache, key, response) {
  try {
    await cache.put(key, response.clone());
  } catch (error) {
    // Ein Batch-Write darf die Online-Antwort nicht verwerfen.
    console.warn('Service Worker: Antwort konnte nicht gecacht werden.', error);
  }
}

async function fetchWithTimeout(request) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), NETWORK_TIMEOUT_MS);
  try {
    return await fetch(request, { cache: 'no-cache', signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}