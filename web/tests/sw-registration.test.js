import test from 'node:test';
import assert from 'node:assert/strict';
import { registerServiceWorker, serviceWorkerScriptUrl } from '../src/sw-registration.js';

test('Service-Worker-URL bleibt im Base-Path', () => {
  assert.equal(serviceWorkerScriptUrl('/'), '/service-worker.js');
  assert.equal(
    serviceWorkerScriptUrl('/silvester-in-spanien/'),
    '/silvester-in-spanien/service-worker.js',
  );
  assert.equal(
    serviceWorkerScriptUrl('/silvester-in-spanien'),
    '/silvester-in-spanien/service-worker.js',
  );
});

test('Ohne Service-Worker-Unterstützung wird kein registriert', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {
    value: {},
    configurable: true,
    writable: true,
  });

  try {
    const result = await registerServiceWorker('/test/');
    assert.equal(result.supported, false);
    assert.equal(result.registered, false);
  } finally {
    if (original) Object.defineProperty(globalThis, 'navigator', original);
  }
});

test('Registrierung nutzt den Base-Path und überträgt Fehlschläge', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const calls = [];
  Object.defineProperty(globalThis, 'navigator', {
    value: {
      serviceWorker: {
        register: async (url) => {
          calls.push(url);
          return { active: null };
        },
      },
    },
    configurable: true,
    writable: true,
  });

  try {
    const result = await registerServiceWorker('/silvester-in-spanien/');
    assert.deepEqual(calls, ['/silvester-in-spanien/service-worker.js']);
    assert.equal(result.registered, true);
    assert.ok(result.registration);

    Object.defineProperty(globalThis, 'navigator', {
      value: {
        serviceWorker: {
          register: async () => {
            throw new Error('Abbruch');
          },
        },
      },
      configurable: true,
      writable: true,
    });

    const failed = await registerServiceWorker('/silvester-in-spanien/');
    assert.equal(failed.registered, false);
    assert.match(String(failed.error), /Abbruch/);
  } finally {
    if (original) Object.defineProperty(globalThis, 'navigator', original);
  }
});