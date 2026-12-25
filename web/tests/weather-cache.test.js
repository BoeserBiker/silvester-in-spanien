import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createIdbStore,
  createMemoryStore,
  createWeatherStore,
  WEATHER_CACHE_ID,
  WEATHER_DB_NAME,
  WEATHER_STORE_NAME,
} from '../src/weather/cache.js';

/**
 * Minimaler IndexedDB-Fake: genügt für open/upgrade/get/put/clear/transaction.
 * Reine Microtask-Timing, kein echtes Speicher-Modell.
 */
class FakeStore {
  constructor(keyPath) {
    this.keyPath = keyPath;
    this.rows = new Map();
  }

  request(factory) {
    const request = { result: undefined, error: null, onsuccess: null, onerror: null };
    queueMicrotask(() => {
      try {
        request.result = factory();
        request.onsuccess?.();
      } catch (error) {
        request.error = error;
        request.onerror?.();
      }
    });
    return request;
  }

  get(key) {
    return this.request(() => this.rows.get(key));
  }

  put(value) {
    return this.request(() => {
      this.rows.set(value[this.keyPath], value);
      return value;
    });
  }

  clear() {
    return this.request(() => {
      this.rows.clear();
      return undefined;
    });
  }

  keys() {
    return this.request(() => [...this.rows.keys()]);
  }
}

function createFakeIDB() {
  const databases = new Map();

  const makeDatabase = (name, initialVersion = 0) => {
    const stores = new Map();
    const db = {
      name,
      version: initialVersion,
      stores,
      closed: false,
      objectStoreNames: {
        contains: (storeName) => stores.has(storeName),
      },
      createObjectStore(storeName, options) {
        const store = new FakeStore(options?.keyPath);
        stores.set(storeName, store);
        return store;
      },
      transaction(storeName) {
        const store = stores.get(storeName);
        if (!store) throw new Error(`Store "${storeName}" fehlt.`);

        const transaction = {
          objectStore: () => store,
          error: null,
          oncomplete: null,
          onerror: null,
          onabort: null,
        };

        queueMicrotask(() => {
          try {
            transaction.oncomplete?.();
          } catch (error) {
            transaction.error = error;
            transaction.onerror?.();
          }
        });

        return transaction;
      },
      close() {
        db.closed = true;
      },
    };
    return db;
  };

  return {
    databases,
    open(name, version) {
      const request = {
        result: null,
        error: null,
        onupgradeneeded: null,
        onsuccess: null,
        onerror: null,
        onblocked: null,
      };

      queueMicrotask(() => {
        let db = databases.get(name);
        if (!db) {
          db = makeDatabase(name, 0);
          databases.set(name, db);
        }
        request.result = db;

        if (version > db.version) {
          db.version = version;
          request.onupgradeneeded?.({ target: request });
        }

        request.onsuccess?.();
      });

      return request;
    },
  };
}

const entry = {
  id: WEATHER_CACHE_ID,
  latitude: 37.82909,
  longitude: -0.82542044,
  timezone: 'Europe/Madrid',
  days: [
    {
      date: '2026-12-29',
      weatherCode: 0,
      tempMaxC: 19.4,
      tempMinC: 7.1,
      precipitationProbabilityMax: 10,
      windSpeedMaxKmh: 12.3,
      sunrise: '2026-12-29T08:17',
      sunset: '2026-12-29T17:48',
      source: 'api',
    },
  ],
  fetchedAt: '2026-12-25T10:00:00+01:00',
  expiresAt: '2026-12-25T13:00:00+01:00',
  source: 'api',
};

test('IndexedDB-Store: Schema, Put/Get und Leeren', async () => {
  const idb = createFakeIDB();
  const store = createIdbStore({ idb });

  assert.equal(store.backend, 'indexeddb');
  assert.equal(await store.get(), null, 'erstens ist der Cache leer');

  await store.put(entry);
  assert.deepEqual(await store.get(), entry);

  await store.clear();
  assert.equal(await store.get(), null);

  // Datenbank und Store wurden beim ersten Open korrekt angelegt.
  const database = idb.databases.get(WEATHER_DB_NAME);
  assert.ok(database, 'Datenbank wurde nicht angelegt');
  assert.ok(database.stores.has(WEATHER_STORE_NAME), 'Object Store fehlt');
  assert.equal(database.stores.get(WEATHER_STORE_NAME).keyPath, 'id');
});

test('IndexedDB-Store: fester Cache-Key wird überschrieben', async () => {
  const idb = createFakeIDB();
  const store = createIdbStore({ idb });
  const second = { ...entry, days: [], fetchedAt: '2026-12-25T11:00:00+01:00' };

  await store.put(entry);
  await store.put(second);

  assert.deepEqual(await store.get(), second, 'Der feste Cache-Key wird überschrieben');
});

test('In-Memory-Store: Roundtrip, Clear und Backend-Name', async () => {
  const store = createMemoryStore();
  assert.equal(store.backend, 'memory');
  assert.equal(await store.get(), null);

  await store.put(entry);
  assert.deepEqual(await store.get(), entry);

  await store.clear();
  assert.equal(await store.get(), null);
});

test('createWeatherStore: expliziter Store, Memory-Fallback und IndexedDB', () => {
  const injected = createMemoryStore();
  assert.equal(createWeatherStore({ store: injected }), injected);

  const memory = createWeatherStore({ backend: 'memory' });
  assert.equal(memory.backend, 'memory');

  const indexed = createWeatherStore({ idb: createFakeIDB() });
  assert.equal(indexed.backend, 'indexeddb');

  // Ohne IndexedDB global ist ein In-Memory-Store der sichere Fallback.
  const original = globalThis.indexedDB;
  globalThis.indexedDB = undefined;
  try {
    assert.equal(createWeatherStore().backend, 'memory');
  } finally {
    globalThis.indexedDB = original;
  }
});

test('IndexedDB-Store: Öffnungsfehler werden propagiert', async () => {
  const brokenIdb = {
    open() {
      throw new Error('IndexedDB blockiert');
    },
  };

  await assert.rejects(createIdbStore({ idb: brokenIdb }).get(), /blockiert/);
});