import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import {
  MAP_SPAN_DEG,
  buildEmbedUrl,
  createMapPreview,
  isValidCoordinate,
} from '../src/tagesplan/map-preview.js';

const BASE_URL = 'https://silvester.test/silvester-in-spanien/';

function installDom({ online = true } = {}) {
  let onlineState = online;
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: BASE_URL });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  Object.defineProperty(dom.window.navigator, 'onLine', {
    configurable: true,
    get: () => onlineState,
  });
  dom.setOnline = (value) => {
    onlineState = value;
  };
  return dom;
}

test('Map: Koordinatenprüfung akzeptiert gültige und verwirft ungültige Werte', () => {
  assert.equal(isValidCoordinate(37.8259, -0.7763), true);
  assert.equal(isValidCoordinate(-90, -180), true);
  assert.equal(isValidCoordinate(90, 180), true);
  assert.equal(isValidCoordinate(90.1, 0), false);
  assert.equal(isValidCoordinate(0, 180.1), false);
  assert.equal(isValidCoordinate(Number.NaN, 0), false);
  assert.equal(isValidCoordinate(Number.POSITIVE_INFINITY, 0), false);
  assert.equal(isValidCoordinate('37.8', -0.7), false);
  assert.equal(isValidCoordinate(null, 0), false);
  assert.equal(isValidCoordinate(undefined, undefined), false);
});

test('Map: Embed-URL enthält BBox um den Pin und einen Marker', () => {
  const lat = 37.8259;
  const lon = -0.7763;
  const url = buildEmbedUrl(lat, lon);
  assert.ok(url.startsWith('https://www.openstreetmap.org/export/embed.html?'));
  assert.equal(new URL(url).searchParams.get('layer'), 'mapnik');

  const params = new URL(url).searchParams;
  const bbox = params.get('bbox').split(',').map(Number);
  assert.equal(bbox.length, 4);
  assert.ok(bbox[0] < lon && lon < bbox[2], 'Längengrad muss im BBox-Fenster liegen');
  assert.ok(bbox[1] < lat && lat < bbox[3], 'Breitengrad muss im BBox-Fenster liegen');
  assert.ok(Math.abs(bbox[3] - bbox[1] - MAP_SPAN_DEG) < 1e-5, 'BBox-Höhe entspricht MAP_SPAN_DEG');
  assert.equal(params.get('marker'), '37.825900,-0.776300');
});

test('Map: Embed-URL ist ohne gültige Koordinaten nicht buildbar', () => {
  assert.equal(buildEmbedUrl(undefined, -0.7763), null);
  assert.equal(buildEmbedUrl(37.8, null), null);
  assert.equal(buildEmbedUrl(120, 10), null);
});

test('Map: gültige Koordinaten erzeugen OSM-iframe mit Pin und Ladezustand', () => {
  const dom = installDom();
  const map = createMapPreview({ lat: 37.8259, lon: -0.7763, label: 'Hotel Lodomar' });
  dom.window.document.body.append(map);

  const frame = map.querySelector('iframe');
  assert.ok(frame, 'iframe fehlt');
  assert.equal(frame.title, 'OpenStreetMap-Karte: Hotel Lodomar');
  assert.ok(frame.src.startsWith('https://www.openstreetmap.org/export/embed.html?'));
  assert.ok(frame.src.includes('marker=37.825900%2C-0.776300'));
  assert.equal(map.querySelector('.tp-map__fallback'), null, 'Falscher Fallback sichtbar');
  assert.equal(map.querySelector('.tp-map__loading').textContent, 'Karte wird geladen …');

  frame.dispatchEvent(new dom.window.Event('load'));
  assert.equal(map.querySelector('.tp-map__loading'), null, 'Ladezustand bleibt');
  assert.ok(map.classList.contains('tp-map--ready'));
  map.dispose();
});

test('Map: ungefähre Lage wird im iframe und im Fallback gekennzeichnet', () => {
  const dom = installDom();
  const map = createMapPreview({
    lat: 37.823,
    lon: -0.7899,
    label: 'Wochenmarkt Lo Pagán',
    note: 'Straßenmitte, kein exakter Marktpunkt.',
    approximate: true,
  });
  dom.window.document.body.append(map);

  const badge = map.querySelector('.tp-map__approx');
  assert.ok(badge, 'Kennzeichnung „ungefähre Lage“ fehlt');
  assert.equal(badge.textContent, 'ungefähre Lage');
  assert.ok(map.querySelector('iframe'));

  dom.setOnline(false);
  dom.window.dispatchEvent(new dom.window.Event('offline'));
  assert.ok(map.querySelector('.tp-map__approx'), 'Fallback verliert die Kennzeichnung');
  assert.match(map.querySelector('.tp-map__fallback').textContent, /Offline/);
  map.dispose();
});

test('Map: ohne Unsicherheitsflag keine Kennzeichnung', () => {
  const dom = installDom();
  const map = createMapPreview({ lat: 37.8259, lon: -0.7763, label: 'Hotel Lodomar' });
  dom.window.document.body.append(map);
  assert.equal(map.querySelector('.tp-map__approx'), null);
  map.dispose();
});

test('Map: fehlende Koordinaten zeigen Hinweis statt iframe', () => {
  const dom = installDom();
  const map = createMapPreview({ lat: undefined, lon: undefined, label: 'Unbekannter Ort' });
  dom.window.document.body.append(map);

  assert.equal(map.querySelector('iframe'), null, 'Trotzdem iframe vorhanden');
  const fallback = map.querySelector('.tp-map__fallback');
  assert.ok(fallback, 'Fallback fehlt');
  assert.match(fallback.textContent, /Koordinaten.*fehlen/);
  assert.ok(!map.classList.contains('tp-map--map'));
  map.dispose();
});

test('Map: offline zeigt Offline-Hinweis und lädt keinen iframe', () => {
  const dom = installDom({ online: false });
  const map = createMapPreview({ lat: 37.8259, lon: -0.7763, label: 'Hotel Lodomar' });
  dom.window.document.body.append(map);

  assert.equal(map.querySelector('iframe'), null, 'iframe trotz Offline vorhanden');
  const fallback = map.querySelector('.tp-map__fallback');
  assert.ok(fallback, 'Fallback fehlt');
  assert.match(fallback.textContent, /Offline/);
  assert.match(fallback.textContent, /Netzverbindung/);
  map.dispose();
});

test('Map: iframe-Fehler wird durch Hinweis ersetzt', () => {
  const dom = installDom();
  const map = createMapPreview({ lat: 37.8259, lon: -0.7763, label: 'Hotel Lodomar' });
  dom.window.document.body.append(map);
  const frame = map.querySelector('iframe');
  assert.ok(frame);

  frame.dispatchEvent(new dom.window.Event('error'));
  assert.equal(map.querySelector('iframe'), null, 'iframe bleibt nach Fehler');
  assert.match(map.querySelector('.tp-map__fallback').textContent, /nicht ladbar/);
  map.dispose();
});

test('Map: Timeout zeigt Hinweis, wenn die Karte nicht antwortet', async () => {
  const dom = installDom();
  const map = createMapPreview({
    lat: 37.8259,
    lon: -0.7763,
    label: 'Hotel Lodomar',
    loadTimeoutMs: 20,
  });
  dom.window.document.body.append(map);
  assert.ok(map.querySelector('iframe'));

  await new Promise((resolve) => setTimeout(resolve, 80));
  assert.equal(map.querySelector('iframe'), null, 'iframe bleibt nach Timeout');
  assert.match(map.querySelector('.tp-map__fallback').textContent, /nicht rechtzeitig/);
  map.dispose();
});

test('Map: online/offline-Wechsel aktualisiert die Ansicht', () => {
  const dom = installDom({ online: true });
  const map = createMapPreview({ lat: 37.8259, lon: -0.7763, label: 'Hotel Lodomar' });
  dom.window.document.body.append(map);
  const first = map.querySelector('iframe');
  assert.ok(first);

  dom.setOnline(false);
  dom.window.dispatchEvent(new dom.window.Event('offline'));
  assert.equal(map.querySelector('iframe'), null, 'iframe bleibt offline sichtbar');
  assert.match(map.querySelector('.tp-map__fallback').textContent, /Offline/);

  dom.setOnline(true);
  dom.window.dispatchEvent(new dom.window.Event('online'));
  const second = map.querySelector('iframe');
  assert.ok(second, 'iframe kehrt nicht online zurück');
  assert.equal(second.src, first.src);
  assert.equal(map.querySelector('.tp-map__loading').textContent, 'Karte wird geladen …');
  map.dispose();
});

test('Map: dispose entfernt Netzwerk-Listener und Timeout', async () => {
  const dom = installDom({ online: true });
  const map = createMapPreview({
    lat: 37.8259,
    lon: -0.7763,
    label: 'Hotel Lodomar',
    loadTimeoutMs: 20,
  });
  dom.window.document.body.append(map);
  map.dispose();

  dom.window.dispatchEvent(new dom.window.Event('offline'));
  assert.ok(map.querySelector('iframe'), 'dispose lässt Listener hängen');
  await new Promise((resolve) => setTimeout(resolve, 80));
  assert.ok(map.querySelector('iframe'), 'dispose lässt Timer hängen');
});