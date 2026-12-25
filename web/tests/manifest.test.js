import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const webDirectory = fileURLToPath(new URL('../', import.meta.url));
const manifestPath = path.join(webDirectory, 'manifest.webmanifest');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));

const manifestUrl = new URL('/silvester-in-spanien/manifest.webmanifest', 'https://boeserbiker.github.io/');

test('Manifest ist gültiges JSON mit den Pflichtfeldern', () => {
  for (const field of ['name', 'short_name', 'start_url', 'scope', 'display', 'icons']) {
    assert.ok(field in manifest, `Feld "${field}" fehlt.`);
  }
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.lang, 'de');
  assert.match(manifest.theme_color, /^#[0-9a-f]{6}$/i);
  assert.match(manifest.background_color, /^#[0-9a-f]{6}$/i);
});

test('start_url und scope sind relativ und bleiben im Repo-Unterpfad', () => {
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');

  const startUrl = new URL(manifest.start_url, manifestUrl);
  const scope = new URL(manifest.scope, manifestUrl);
  assert.equal(startUrl.pathname, '/silvester-in-spanien/');
  assert.equal(scope.pathname, '/silvester-in-spanien/');
  assert.equal(startUrl.origin, scope.origin);
});

test('Icons sind vorhanden, korrekt dimensioniert und nicht absolut verlinkt', async () => {
  assert.ok(manifest.icons.length >= 4);
  const sizes = manifest.icons.map((icon) => icon.sizes);
  assert.ok(sizes.includes('192x192'));
  assert.ok(sizes.includes('512x512'));
  assert.ok(manifest.icons.some((icon) => icon.purpose === 'maskable'));

  for (const icon of manifest.icons) {
    assert.ok(icon.src.startsWith('icons/'), `Icon muss relativ zum Manifest liegen: ${icon.src}`);
    const iconPath = path.join(webDirectory, icon.src);
    await assert.doesNotReject(readFile(iconPath));
  }
});

test('Manifest enthält keine externen URLs', () => {
  const serialized = JSON.stringify(manifest);
  assert.ok(!serialized.includes('https://'), 'Manifest darf keine externen URLs enthalten.');
});