import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createVersorgung } from '../src/versorgung/versorgung.js';

function mount() {
  const dom = new JSDOM('<!doctype html><html><body><div id="app"></div></body></html>', {
    url: 'https://silvester.test/',
  });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;

  const app = document.querySelector('#app');
  const { element } = createVersorgung();
  app.append(element);
  return element;
}

function tbodyRows(table) {
  return [...table.tBodies[0].rows];
}

test('Versorgung: Sektion, Überschrift und drei Tabellen', () => {
  const section = mount();
  assert.equal(section.id, 'versorgung');
  assert.equal(section.querySelector('h2').textContent, 'Versorgung & Anreise');

  const tables = [...section.querySelectorAll('table')];
  assert.equal(tables.length, 3);
  assert.equal(tbodyRows(tables[0]).length, 4);
  assert.equal(tbodyRows(tables[1]).length, 7);
});

test('Versorgung: ÖPNV Apps mit Anbietern, Empfehlung und keine Telefonnummern', () => {
  const section = mount();
  const appsCard = [...section.querySelectorAll('.card')].find(
    (card) => card.querySelector('h3')?.textContent === 'ÖPNV Apps',
  );
  assert.ok(appsCard, 'Karte „ÖPNV Apps“ fehlt');

  const text = appsCard.textContent;
  for (const name of ['Moovit', 'Movelia', 'ALSA', 'Autocares Costa Azul', 'Busbud', 'Omio', 'PideTaxi']) {
    assert.ok(text.includes(name), `App fehlt: ${name}`);
  }
  for (const detail of ['46', '47', '48', '48A/B', '410', 'Pilar de la Horadada', 'Hotel Lodomar', 'Torrevieja', 'Kurzempfehlung']) {
    assert.ok(text.includes(detail), `Detail fehlt: ${detail}`);
  }
  assert.equal(appsCard.querySelectorAll('tbody tr').length, 7);
  assert.ok(text.includes('keine Telefonnummern'));
  assert.ok(!/\b\d{3}\s?\d{3}\s?\d{3}\b/.test(text), 'keine Telefonnummer');

  const portal = appsCard.querySelector('a[href*="costazul.net"]');
  assert.ok(portal, 'Portal-Link für Costa Azul fehlt');
  assert.equal(portal.target, '_blank');
  assert.match(portal.rel, /noopener/);
  assert.match(portal.rel, /noreferrer/);
});

test('Versorgung: Anreisezeiten und Statusmarkierungen', () => {
  const section = mount();
  const rows = tbodyRows(section.querySelectorAll('table')[0]);
  const texts = rows.map((row) => row.textContent);

  assert.ok(texts.some((text) => text.includes('11:55')));
  assert.ok(texts.some((text) => text.includes('16:30')));
  assert.ok(texts.some((text) => text.includes('07:15')));
  assert.ok(texts.some((text) => text.includes('2 h 10 Min.')));
  assert.ok(section.textContent.includes('Bus BAM'));
  assert.ok(section.textContent.includes('VAC-228/250'));
  assert.ok(section.textContent.includes('Globalia Autocares'));
  assert.ok(section.textContent.includes('El Altet'));
  assert.ok(section.textContent.includes('12:20'));
  assert.ok(section.textContent.includes('17:20'));

  const statuses = rows.map((row) => row.lastElementChild.textContent);
  assert.ok(statuses[0].includes('bestätigt'), '29.12.-Zeile muss Linie/Anbieter als bestätigt markieren');
  assert.ok(statuses[1].includes('bestätigt'), '30.12.-Zeile muss Linie/Anbieter als bestätigt markieren');
  assert.equal(statuses[2], 'ungeprüft');
  assert.equal(statuses[3], 'ungeprüft');
});

test('Versorgung: Einkaufen mit sieben Orten und Warnhinweis', () => {
  const section = mount();
  const shoppingCard = [...section.querySelectorAll('.card')].find(
    (card) => card.querySelector('h3')?.textContent === 'Einkaufen im Hotel- und Ortunumfeld',
  );
  assert.ok(shoppingCard, 'Karte „Einkaufen im Hotel- und Ortunumfeld“ fehlt');
  const rows = tbodyRows(shoppingCard.querySelector('table'));
  const orte = rows.map((row) => row.cells[0].textContent);

  for (const ort of ['Gourmet food', 'Mercadona', 'Maxi Market', 'San Pedro', 'Zeulenroda', 'Campos', 'La Manga']) {
    assert.ok(orte.includes(ort), `Ort fehlt: ${ort}`);
  }
  for (const row of rows) {
    assert.ok(row.lastElementChild.textContent.includes('ungeprüft'));
  }
  assert.ok(section.textContent.includes('keine Telefonnummern'));
});

test('Versorgung: Portale sind externe Links ohne gegenseitige Weiterleitung', () => {
  const section = mount();
  const links = [...section.querySelectorAll('.vportal')];
  assert.equal(links.length, 10);
  const hrefs = links.map((link) => link.href);
  assert.ok(hrefs.some((href) => href.includes('busbam.com/horarios/almeria-cartagena-alicante')));
  assert.ok(hrefs.some((href) => href.includes('busbam.com/taquillas')));
  assert.ok(hrefs.some((href) => href.includes('costazul.net')));

  for (const link of links) {
    assert.ok(link.href.startsWith('https://'));
    assert.equal(link.target, '_blank');
    assert.match(link.rel, /noopener/);
    assert.match(link.rel, /noreferrer/);
  }
});

test('Versorgung: offene Prüfpunkte und Plausibilität', () => {
  const section = mount();
  const points = [...section.querySelectorAll('ol.vlist--ordered li')].map((li) => li.textContent);

  assert.equal(points.length, 6);
  assert.ok(points.some((text) => text.includes('11:55 und 16:30')));
  assert.ok(points.some((text) => text.includes('31.12. und 1.1.')));
  assert.ok(points.some((text) => text.includes('Gepäckregel')));
  assert.ok(points.some((text) => text.includes('Globalia')));
  assert.ok(!section.textContent.includes('[object Object]'));
});