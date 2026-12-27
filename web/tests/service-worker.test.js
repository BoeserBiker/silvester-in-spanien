import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const swSource = await readFile(new URL('../service-worker.js', import.meta.url), 'utf8');
const SCOPE = 'https://silvester.test/silvester-in-spanien/';
const SCRIPT_URL = `${SCOPE}service-worker.js`;

/** Relative URLs im SW (new Request('./x')) gegen das SW-URL auflösen. */
class RequestPolyfill {
  constructor(input, init = {}) {
    this._request = new Request(new URL(String(input), SCRIPT_URL).href, init);
  }

  get url() {
    return this._request.url;
  }

  get method() {
    return this._request.method;
  }

  get mode() {
    return this._request.mode;
  }

  clone() {
    return this._request.clone();
  }
}

const BUILD_MANIFEST = {
  'index.html': {
    file: 'assets/index-abc123.js',
    src: 'index.html',
    isEntry: true,
    css: ['assets/index-def456.css'],
    imports: ['vendor-789.js'],
  },
  'vendor-789.js': { file: 'assets/vendor-789ghi.js' },
};

const REQUIRED_URLS = [
  './',
  './index.html',
  './versions.html',
  './manifest.webmanifest',
  './favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];

const absolute = (path) => new URL(path, SCRIPT_URL).href;

const responsesFor = () => {
  const responses = {};
  for (const url of REQUIRED_URLS) {
    responses[absolute(url)] = new Response(`body ${url}`);
  }
  responses[absolute('./asset-manifest.json')] = new Response(JSON.stringify(BUILD_MANIFEST), {
    headers: { 'content-type': 'application/json' },
  });
  responses[absolute('assets/index-abc123.js')] = new Response('js');
  responses[absolute('assets/index-def456.css')] = new Response('css');
  responses[absolute('assets/vendor-789ghi.js')] = new Response('vendor');
  responses[absolute('assets/lazy-123.js')] = new Response('lazy');
  // Optionales Datenpaket fehlt im Build -> darf den Install nicht abbrechen.
  responses[absolute('./data/trip.enc.json')] = new Response('missing', { status: 404 });
  responses[absolute('./data/sensitive.enc.json')] = new Response('missing', { status: 404 });
  return responses;
};

const createHarness = ({ responses = responsesFor(), online = true } = {}) => {
  const stores = new Map();
  const listeners = new Map();
  let skippedWaiting = false;
  let isOnline = online;

  const requestUrl = (request) => (typeof request === 'string' ? request : request.url);

  const createStore = () => {
    const store = new Map();
    return {
      match: async (request) => store.get(requestUrl(request)) ?? null,
      put: async (request, response) => {
        store.set(requestUrl(request), response);
        return response;
      },
      keys: async () => [...store.keys()],
      delete: async (key) => {
        store.delete(requestUrl(key));
        return true;
      },
    };
  };

  const fetchMock = async (request) => {
    if (!isOnline) throw new Error('Network offline');
    const url = requestUrl(request);
    const handler = responses[url];
    if (!handler) throw new Error(`Unexpected fetch: ${url}`);
    return typeof handler === 'function' ? handler() : handler;
  };

  const caches = {
    open: async (name) => {
      if (!stores.has(name)) stores.set(name, createStore());
      return stores.get(name);
    },
    keys: async () => [...stores.keys()],
    delete: async (name) => {
      stores.delete(name);
      return true;
    },
  };

  const self = {
    registration: { scope: SCOPE },
    location: { origin: 'https://silvester.test' },
    clients: { claim: async () => {} },
    skipWaiting: () => {
      skippedWaiting = true;
    },
    addEventListener: (type, handler) => {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(handler);
    },
  };

  const sandbox = {
    self,
    caches,
    fetch: fetchMock,
    Request: RequestPolyfill,
    Response,
    Headers,
    URL,
    AbortController,
    setTimeout,
    clearTimeout,
    console,
  };

  vm.runInNewContext(swSource, sandbox, { filename: 'service-worker.js' });

  const runEvent = async (type, event = {}) => {
    let until;
    const fullEvent = { ...event, waitUntil: (promise) => { until = promise; } };
    for (const handler of listeners.get(type) ?? []) await handler(fullEvent);
    if (until) await until;
  };

  const dispatchFetch = async (url, { method = 'GET', mode = 'cors' } = {}) => {
    let promise;
    const event = {
      request: { url, method, mode },
      respondWith: (value) => {
        promise = value;
      },
    };
    for (const handler of listeners.get('fetch') ?? []) await handler(event);
    return promise;
  };

  return {
    runEvent,
    dispatchFetch,
    caches,
    cacheKeys: async (name) => (stores.get(name) ? stores.get(name).keys() : []),
    setOnline: (value) => {
      isOnline = value;
    },
    get skippedWaiting() {
      return skippedWaiting;
    },
  };
};

test('Install vorgecached Shell, Manifest, Icons und Build-Einträge', async () => {
  const harness = createHarness();
  await harness.runEvent('install');

  const shell = await harness.cacheKeys('silvester-shell-v3');
  assert.ok(shell.includes(absolute('./')), './ fehlt im Precache');
  assert.ok(shell.includes(absolute('./index.html')), './index.html fehlt im Precache');
  assert.ok(shell.includes(absolute('./versions.html')), './versions.html fehlt im Precache');
  assert.ok(shell.includes(absolute('./manifest.webmanifest')), 'manifest fehlt im Precache');
  assert.ok(shell.includes(absolute('./favicon.svg')), 'favicon fehlt im Precache');
  assert.ok(shell.includes(absolute('./icons/icon-512.png')), 'Icon fehlt im Precache');

  // Build-Manifest: Eintrag, CSS und transitiver Import müssen vorgecacht werden.
  assert.ok(shell.includes(absolute('assets/index-abc123.js')), 'JS-Eintrag fehlt im Precache');
  assert.ok(shell.includes(absolute('assets/index-def456.css')), 'CSS fehlt im Precache');
  assert.ok(shell.includes(absolute('assets/vendor-789ghi.js')), 'transitiver Import fehlt im Precache');

  // Optionales Datenpaket ist 404 und darf den Install nicht abbrechen.
  assert.ok(!shell.includes(absolute('./data/trip.enc.json')), '404-Datei wurde vorgecacht.');
});

test('Offline-Navigation liefert die gecachte Shell', async () => {
  const harness = createHarness();
  await harness.runEvent('install');

  const online = await harness.dispatchFetch(absolute('./'), { mode: 'navigate' });
  assert.equal(online.status, 200);
  assert.equal(await online.text(), 'body ./');

  harness.setOnline(false);
  const offline = await harness.dispatchFetch(`${SCOPE}anzwei/`, { mode: 'navigate' });
  assert.equal(offline.status, 200);
  assert.equal(await offline.text(), 'body ./', 'Offline-Antwort sollte die frische Shell sein.');
});

test('Offline-Navigation auf Versionshistorie liefert die gecachte Seite', async () => {
  const harness = createHarness();
  await harness.runEvent('install');

  harness.setOnline(false);
  const offline = await harness.dispatchFetch(absolute('./versions.html'), { mode: 'navigate' });
  assert.equal(offline.status, 200);
  assert.equal(await offline.text(), 'body ./versions.html');
});

test('Offline-Navigation ohne Cache lehnt ab', async () => {
  const harness = createHarness();
  harness.setOnline(false);
  await assert.rejects(harness.dispatchFetch(absolute('./'), { mode: 'navigate' }));
});

test('Laufzeit-Assets werden gecacht und offline geliefert', async () => {
  const harness = createHarness();
  await harness.runEvent('install');

  const url = absolute('assets/lazy-123.js');
  const online = await harness.dispatchFetch(url);
  assert.equal(await online.text(), 'lazy');
  assert.ok((await harness.cacheKeys('silvester-runtime-v2')).includes(url));

  harness.setOnline(false);
  const offline = await harness.dispatchFetch(url);
  assert.equal(await offline.text(), 'lazy');
});

test('Activate löscht alte Caches, behält aber die aktuellen', async () => {
  const harness = createHarness();
  await harness.caches.open('silvester-shell-v0');
  await harness.caches.open('silvester-old-v0');
  await harness.caches.open('other-cache');
  await harness.caches.open('silvester-runtime-v2');

  await harness.runEvent('activate');

  const names = await harness.caches.keys();
  assert.ok(names.includes('silvester-runtime-v2'));
  assert.ok(!names.includes('silvester-shell-v0'));
  assert.ok(!names.includes('silvester-old-v0'));
  assert.ok(names.includes('other-cache'), 'Caches außerhalb des Namenspräfixes dürfen nicht gelöscht werden.');
});

test('SKIP_WAITING ruft skipWaiting auf', async () => {
  const harness = createHarness();
  await harness.runEvent('message', { data: { type: 'SKIP_WAITING' } });
  assert.equal(harness.skippedWaiting, true);
});

test('POST und Cross-Origin-Requests werden nicht abgefangen', async () => {
  const harness = createHarness();
  await harness.runEvent('install');

  assert.equal(await harness.dispatchFetch(absolute('./'), { method: 'POST' }), undefined);
  assert.equal(
    await harness.dispatchFetch('https://other.example.test/asset.js'),
    undefined,
  );
});
const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast?latitude=37.8358&longitude=-0.7891';
const WEATHER_CACHE = 'silvester-weather-runtime-v2';
const WEATHER_META_CACHE = 'silvester-weather-meta-v2';

const weatherResponse = (body) => new Response(body, {
  headers: { 'content-type': 'application/json' },
});

const putWeatherCache = async (harness, body, cachedAt = Date.now()) => {
  await harness.caches.open(WEATHER_CACHE).then((cache) => cache.put(new Request(WEATHER_URL), weatherResponse(body)));
  await harness.caches.open(WEATHER_META_CACHE).then((cache) => cache.put(
    new Request(WEATHER_URL),
    new Response(JSON.stringify({ cachedAt }), { headers: { 'content-type': 'application/json' } }),
  ));
};

const readWeatherCache = async (harness) => {
  const cache = await harness.caches.open(WEATHER_CACHE);
  return cache.match(new Request(WEATHER_URL));
};

test('Wetter-API: erste Anfrage wird gecacht und offline geliefert', async () => {
  const harness = createHarness({
    responses: {
      ...responsesFor(),
      [WEATHER_URL]: weatherResponse('{"daily":{"time":["2026-12-29"]}}'),
    },
  });
  await harness.runEvent('install');

  const online = await harness.dispatchFetch(WEATHER_URL);
  assert.equal(online.status, 200);
  assert.equal(await online.text(), '{"daily":{"time":["2026-12-29"]}}');
  assert.ok((await harness.cacheKeys(WEATHER_CACHE)).includes(WEATHER_URL), 'Wetter nicht gecacht');

  harness.setOnline(false);
  const offline = await harness.dispatchFetch(WEATHER_URL);
  assert.equal(offline.status, 200);
  assert.equal(await offline.text(), '{"daily":{"time":["2026-12-29"]}}');
});

test('Wetter-API: veralteter Cache wird offline noch geliefert', async () => {
  const harness = createHarness({
    responses: {
      ...responsesFor(),
      [WEATHER_URL]: weatherResponse('{"fresh":true}'),
    },
  });
  await harness.runEvent('install');

  await harness.dispatchFetch(WEATHER_URL);
  await putWeatherCache(harness, '{"stale":true}', Date.now() - 4 * 60 * 60 * 1000);

  harness.setOnline(false);
  const offline = await harness.dispatchFetch(WEATHER_URL);

  assert.equal(offline.status, 200);
  assert.equal(await offline.text(), '{"stale":true}');
});

test('Wetter-API: frischer Cache wird sofort geliefert (SWR) und im Hintergrund aktualisiert', async () => {
  let revalidations = 0;
  const harness = createHarness({
    responses: {
      ...responsesFor(),
      [WEATHER_URL]: () => {
        revalidations += 1;
        return weatherResponse('{"updated":true}');
      },
    },
  });
  await harness.runEvent('install');
  await putWeatherCache(harness, '{"old":true}', Date.now());

  const response = await harness.dispatchFetch(WEATHER_URL);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), '{"old":true}', 'SWR sollte sofort den Stand liefern');

  await new Promise((resolve) => setTimeout(resolve, 30));

  assert.equal(revalidations, 1, 'Hintergrundaktualisierung fehlt');
  const updated = await readWeatherCache(harness);
  assert.equal(await updated.text(), '{"updated":true}');
});

test('Wetter-API: ohne Cache und offline lehnt ab', async () => {
  const harness = createHarness({
    responses: {
      ...responsesFor(),
      [WEATHER_URL]: weatherResponse('{"online":true}'),
    },
  });
  await harness.runEvent('install');
  harness.setOnline(false);

  await assert.rejects(harness.dispatchFetch(WEATHER_URL));
});

test('Activate behält Wetter-Caches und räumt nur alte Versionen', async () => {
  const harness = createHarness();
  await harness.caches.open(WEATHER_CACHE);
  await harness.caches.open(WEATHER_META_CACHE);
  await harness.caches.open('silvester-weather-runtime-v1');

  await harness.runEvent('activate');

  const names = await harness.caches.keys();
  assert.ok(names.includes(WEATHER_CACHE));
  assert.ok(names.includes(WEATHER_META_CACHE));
  assert.ok(!names.includes('silvester-weather-runtime-v1'), 'alte Wetter-Version wurde nicht gelöscht');
});
