import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GENERIC_PATTERNS, loadSensitiveMarkers } from './markers.mjs';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const sensitiveMarkers = await loadSensitiveMarkers();

test('HTML-Grundgerüst ist pwa- und deutschsprachig', () => {
  assert.match(html, /<html lang="de">/);
  assert.match(html, /viewport-fit=cover/);
  assert.match(html, /name="referrer"\s+content="no-referrer"/);
  assert.match(html, /name="theme-color"/);
  assert.match(html, /apple-mobile-web-app-capable/);
  assert.match(html, /mobile-web-app-capable/);
});

test('Manifest und Icons folgen dem Base-Path-Platzhalter', () => {
  assert.match(html, /<link rel="manifest" href="%BASE_URL%manifest\.webmanifest" \/>/);
  assert.match(html, /href="%BASE_URL%icons\/apple-touch-icon\.png"/);
  assert.match(html, /href="%BASE_URL%favicon\.svg"/);
});

test('Keine externen Ressourcen und keine Secrets im HTML', () => {
  assert.ok(!/(?:src|href)="https?:\/\//.test(html), 'Externe Ressourcen im index.html.');
  for (const marker of [...sensitiveMarkers, 'password', 'BEGIN PRIVATE KEY']) {
    assert.ok(!html.includes(marker), 'Sensibel-Marker im index.html.');
  }
  for (const { name, pattern } of GENERIC_PATTERNS) {
    assert.ok(!pattern.test(html), `${name} im index.html.`);
  }
});