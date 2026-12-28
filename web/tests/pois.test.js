import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createPoiOverview } from '../src/pois/pois.js';
import { hasCoordinates, poiData } from '../src/pois/poi-data.js';

const dom = new JSDOM('<!doctype html><html><body></body></html>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;

function setupOverview() {
  document.body.replaceChildren();
  const overview = createPoiOverview({ initMap: false });
  document.body.append(overview.element);
  return overview;
}

function filterButtons(overview) {
  return [...overview.element.querySelectorAll('.poi-filter')];
}

function filterTo(overview, label) {
  for (const button of filterButtons(overview)) {
    if (!button.textContent.includes(label)) button.click();
  }
}

function summary(overview) {
  return overview.element.querySelector('.pois__summary').textContent;
}

test('POI-Übersicht: startet mit allen 12 POIs und 8 Karten', () => {
  const overview = setupOverview();

  assert.equal(overview.element.querySelectorAll('.poi-item').length, 12);
  assert.equal(overview.element.querySelectorAll('.poi-item a[href]').length, 12);
  const mapLinks = [...overview.element.querySelectorAll('.poi-item a[href*="maps.google.com"]')];
  assert.equal(mapLinks.length, 12);
  assert.ok(mapLinks.every((link) => link.textContent === 'Google Maps öffnen'));
  assert.equal(summary(overview), '12 POIs · 8 mit Karte · 4 ohne Koordinate');
  assert.equal(
    overview.element.querySelector('.pois__map-note').textContent,
    'Karte zeigt 8 von 12 aktiven POIs; 4 ohne Koordinate.',
  );
});

test('POI-Datenstand: Hotel ist eigener Marker mit Koordinate', () => {
  assert.ok(poiData.hotel);
  assert.equal(poiData.hotel.shortName, 'Hotel Lodomar');
  assert.ok(hasCoordinates(poiData.hotel));
});

test('POI-Übersicht: nur Restaurants anzeigen', () => {
  const overview = setupOverview();
  filterTo(overview, 'Restaurants');

  assert.equal(overview.element.querySelectorAll('.poi-item').length, 6);
  assert.equal(summary(overview), '6 POIs · 6 mit Karte');
  assert.equal(
    overview.element.querySelector('.pois__map-note').textContent,
    'Karte zeigt 6 von 6 aktiven POIs; 0 ohne Koordinate.',
  );
  assert.equal(
    overview.element.querySelector('.pois__map-note').textContent.includes('0 ohne Koordinate'),
    true,
  );
});

test('POI-Übersicht: Restaurants zeigen eine Beschreibung', () => {
  const overview = setupOverview();
  filterTo(overview, 'Restaurants');

  assert.equal(overview.element.querySelectorAll('.poi-item__description').length, 6);
  assert.equal(overview.element.querySelectorAll('.poi-item__details').length, 6);
  assert.ok(
    overview.element.querySelectorAll('.poi-item__detail').length === 12,
    'jeder Restaurant-Eintrag soll Lage und Essen enthalten',
  );
  assert.ok(
    overview.element.textContent.includes('San Pedro del Pinatar, ca. 250 m'),
    'die Lage soll in der POI-Übersicht erscheinen',
  );
  assert.ok(
    overview.element.textContent.includes('Venezolanische Küche'),
    'die Essen-Information soll im Kartenbereich erscheinen',
  );
  assert.ok(
    overview.element.textContent.includes('Küche/Essen: im Pflichtenheft nicht dokumentiert'),
    'fehlende Essen-Informationen sollen ausdrücklich markiert sein',
  );
});

test('POI-Übersicht: nur Busbahnhof anzeigen', () => {
  const overview = setupOverview();
  filterTo(overview, 'Busbahnhof');

  assert.equal(overview.element.querySelectorAll('.poi-item').length, 1);
  assert.equal(summary(overview), '1 POI · 0 mit Karte · 1 ohne Koordinate');
  const busLink = overview.element.querySelector('.poi-item a[href*="maps.google.com"]');
  assert.ok(busLink, 'der Busbahnhof soll einen Google-Maps-Link haben');
  assert.equal(busLink.textContent, 'Google Maps öffnen');
});

test('POI-Übersicht: alle Kategorien aus lassen die Liste leer', () => {
  const overview = setupOverview();
  for (const button of filterButtons(overview)) button.click();

  assert.equal(overview.element.querySelectorAll('.poi-item').length, 0);
  assert.equal(overview.element.querySelector('.pois__empty').hidden, false);
  assert.equal(summary(overview), 'Keine aktiven POI.');
  assert.equal(overview.element.querySelector('.pois__map-note').textContent, 'Keine Kategorie aktiv.');

  const reset = [...overview.element.querySelectorAll('.btn')].find((button) =>
    button.textContent === 'Alle anzeigen',
  );
  reset.click();

  assert.equal(overview.element.querySelectorAll('.poi-item').length, 12);
  assert.equal(overview.element.querySelector('.pois__empty').hidden, true);
  assert.equal(summary(overview), '12 POIs · 8 mit Karte · 4 ohne Koordinate');
});
