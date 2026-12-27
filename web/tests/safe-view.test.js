import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { renderSafeView } from '../src/safe-view.js';
import { APP_VERSION } from '../src/version.js';

const dom = new JSDOM('<!doctype html><html><body></body></html>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;

test('Safe-Bereich: Version und Versionshistorie weit oben im Kopf', () => {
  const view = renderSafeView({
    days: [],
    hotel: { name: 'Hotel Lodomar', address: 'Musterstraße 1' },
    contacts: { emergencyContacts: [] },
    transfers: null,
    reminders: [],
    silvester: null,
  });

  const header = view.querySelector('.app__header');
  assert.ok(header, 'Kopfzeile fehlt');
  const meta = header.querySelector('.app__meta');
  assert.ok(meta, 'Meta-Zeile fehlt');
  assert.match(meta.textContent, new RegExp(`Version ${APP_VERSION}`));

  const link = meta.querySelector('a');
  assert.ok(link, 'Link auf die Versionshistorie fehlt');
  assert.equal(link.getAttribute('href'), 'versions.html');
  assert.equal(link.textContent, 'Versionshistorie');

  const title = header.querySelector('h1');
  assert.ok(title, 'Titel fehlt');
  assert.equal(title.textContent, 'Silvester in Spanien');
  assert.ok(title.compareDocumentPosition(meta) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING);
});