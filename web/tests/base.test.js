import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveBase, DEFAULT_BASE } from '../config/base.js';

test('Default ist der Repo-Unterpfad von GitHub Pages', () => {
  assert.equal(resolveBase(undefined), DEFAULT_BASE);
  assert.equal(resolveBase(null), DEFAULT_BASE);
  assert.equal(resolveBase(''), DEFAULT_BASE);
  assert.equal(resolveBase('   '), DEFAULT_BASE);
});

test('PWA_BASE "/" bleibt die Domain-Wurzel', () => {
  assert.equal(resolveBase('/'), '/');
});

test('PWA_BASE ohne führenden oder abschließenden Slash wird normalisiert', () => {
  assert.equal(resolveBase('silvester-in-spanien'), '/silvester-in-spanien/');
  assert.equal(resolveBase('/silvester-in-spanien'), '/silvester-in-spanien/');
  assert.equal(resolveBase('/silvester-in-spanien/'), '/silvester-in-spanien/');
  assert.equal(resolveBase('  /foo/bar  '), '/foo/bar/');
});

test('PWA_BASE lehnt absolute URLs und protocol-relative Pfade ab', () => {
  assert.throws(() => resolveBase('https://example.test/path'), /muss ein absoluter Pfad sein/);
  assert.throws(() => resolveBase('//example.test/path'), /muss ein absoluter Pfad sein/);
});