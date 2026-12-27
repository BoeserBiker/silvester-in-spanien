import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APP_VERSION, VERSION_HISTORY_URL } from '../src/version.js';

const packageJson = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
);

test('Version: Anzeige und package.json bleiben synchron', () => {
  assert.equal(APP_VERSION, packageJson.version);
  assert.equal(VERSION_HISTORY_URL, 'versions.html');
});