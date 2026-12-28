import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { APP_VERSION } from '../src/version.js';

test('Versionshistorie: aktuelle Version, Paketversion und Historie zeigen dieselbe Nummer', async () => {
  const packageJson = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  const html = await readFile(new URL('../public/versions.html', import.meta.url), 'utf8');

  assert.equal(packageJson.version, APP_VERSION, 'package.json und version.js müssen übereinstimmen');
  assert.match(html, new RegExp(`Version ${APP_VERSION}`));
  assert.match(html, new RegExp(`<th scope="row">${APP_VERSION}</th>`));
});