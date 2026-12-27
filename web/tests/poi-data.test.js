import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countWithCoordinates,
  filterPois,
  hasCoordinates,
  poiData,
} from '../src/pois/poi-data.js';

test('POI-Datenstand: 12 POIs in vier Kategorien, ohne Duplikate', () => {
  assert.equal(poiData.pois.length, 12);
  assert.equal(new Set(poiData.pois.map((poi) => poi.id)).size, 12);
  assert.equal(poiData.pois.filter((poi) => poi.category === 'shopping').length, 1);
  assert.equal(poiData.pois.filter((poi) => poi.category === 'bus').length, 1);
  assert.equal(poiData.pois.filter((poi) => poi.category === 'restaurants').length, 6);
  assert.equal(poiData.pois.filter((poi) => poi.category === 'bike').length, 4);
});

test('POI-Datenstand: alle sechs Restaurants haben Beschreibung, Lage und Essen', () => {
  const restaurants = poiData.pois.filter((poi) => poi.category === 'restaurants');
  assert.equal(restaurants.length, 6);
  assert.ok(
    restaurants.every(
      (poi) =>
        typeof poi.description === 'string' &&
        poi.description.length >= 20 &&
        typeof poi.location === 'string' &&
        poi.location.length >= 20 &&
        typeof poi.food === 'string' &&
        poi.food.length >= 20,
    ),
    'jede Restaurantbeschreibung soll Lage und Essen enthalten',
  );
  const byId = new Map(restaurants.map((poi) => [poi.id, poi]));
  assert.match(byId.get('la-terracica').description, /31\.12\. und 01\.01\./);
  assert.match(byId.get('la-terracica').location, /Hausnummer 9/);
  assert.match(byId.get('angru').food, /mediterran/);
});

test('POI-Datenstand: 8 POIs mit Koordinate, 4 Karte offen', () => {
  assert.equal(countWithCoordinates(poiData.pois), 8);
  assert.equal(poiData.pois.filter((poi) => poi.coordinateStatus === 'open').length, 4);
  assert.equal(poiData.pois.filter((poi) => poi.coordinateStatus === 'inferred').length, 1);
  assert.equal(
    poiData.pois.filter((poi) => hasCoordinates(poi) !== (poi.coordinateStatus !== 'open')).length,
    0,
  );
});

test('filterPois: Kategorien bleiben getrennt und die Reihenfolge bleibt erhalten', () => {
  assert.deepEqual(
    filterPois(poiData.pois, ['restaurants']).map((poi) => poi.id),
    poiData.pois.filter((poi) => poi.category === 'restaurants').map((poi) => poi.id),
  );
  assert.equal(filterPois(poiData.pois, []).length, 0);
  assert.equal(filterPois(poiData.pois, ['bus', 'bike']).length, 5);
  assert.equal(filterPois(poiData.pois, ['unbekannt']).length, 0);
});

test('filterPois: keine Mutation der Quelldaten', () => {
  const before = poiData.pois.map((poi) => poi.id).join('|');
  filterPois(poiData.pois, ['bike']);
  assert.equal(poiData.pois.map((poi) => poi.id).join('|'), before);
});
