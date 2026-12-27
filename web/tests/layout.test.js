import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { attachContent } from '../src/layout.js';

const dom = new JSDOM('<!doctype html><html><body></body></html>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;

test('Layout: POI-Übersicht zwischen Tagesplan und Wetter', () => {
  const view = document.createElement('div');
  view.className = 'safe-view';
  document.body.append(view);

  const header = document.createElement('header');
  header.className = 'app__header';
  view.append(header);

  const footer = document.createElement('footer');
  footer.className = 'app__footer';
  view.append(footer);

  const tagesplan = { element: document.createElement('section') };
  tagesplan.element.className = 'tagesplan';
  const weather = { element: document.createElement('section') };
  weather.element.className = 'weather';
  const versorgung = { element: document.createElement('section') };
  versorgung.element.className = 'versorgung';
  let mounted = false;
  const pois = {
    element: document.createElement('section'),
    mount: () => {
      mounted = true;
    },
  };
  pois.element.className = 'pois';

  attachContent({ view, tagesplan, weather, versorgung, footer, pois });

  assert.deepEqual(
    [...view.children].map((node) => node.className),
    ['app__header', 'tagesplan', 'pois', 'weather', 'versorgung', 'app__footer'],
  );
  assert.equal(mounted, true);
});

test('Layout: Tagesplan, Wetter, Versorgung in dieser Reihenfolge', () => {
  const view = document.createElement('div');
  view.className = 'safe-view';
  document.body.append(view);

  const header = document.createElement('header');
  header.className = 'app__header';
  view.append(header);

  const footer = document.createElement('footer');
  footer.className = 'app__footer';
  view.append(footer);

  const tagesplan = { element: document.createElement('section') };
  tagesplan.element.className = 'tagesplan';
  const weather = { element: document.createElement('section') };
  weather.element.className = 'weather';
  const versorgung = { element: document.createElement('section') };
  versorgung.element.className = 'versorgung';

  attachContent({ view, tagesplan, weather, versorgung, footer });

  assert.deepEqual(
    [...view.children].map((node) => node.className),
    ['app__header', 'tagesplan', 'weather', 'versorgung', 'app__footer'],
  );
});