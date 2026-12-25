/**
 * Wetter-Cache.
 *
 * IndexedDB ist die primäre Quelle (siehe docs/phase2-spec.md §2: ITP-Löschung
 * und ~5-MB-Limit von localStorage). Für Private Mode / fehlende IndexedDB
 * gibt es einen In-Memory-Fallback; der Wetter-Service entscheidet dann, ob
 * online gefetcht oder der Fallback angezeigt wird.
 *
 * Der Cache speichert den Zeitstempel (`fetchedAt`) und das Ablaufdatum
 * (`expiresAt`). TTL: 3 Stunden (Entscheidung in docs/phase2-spec.md §5).
 */

export const WEATHER_DB_NAME = 'silvester-weather';
export const WEATHER_DB_VERSION = 1;
export const WEATHER_STORE_NAME = 'forecasts';
export const WEATHER_CACHE_ID = 'forecast';

/** 3 Stunden in Millisekunden. */
export const WEATHER_CACHE_TTL_MS = 3 * 60 * 60 * 1000;

/** In-Memory-Speicher: kein Storage-Zugriff, aber pro Sitzung stabil. */
export function createMemoryStore({ initial = null } = {}) {
  let entry = initial;

  return {
    backend: 'memory',
    async get() {
      return entry;
    },
    async put(value) {
      entry = value;
      return value;
    },
    async clear() {
      entry = null;
    },
  };
}

function openDatabase(idb, { dbName, version, storeName }) {
  return new Promise((resolve, reject) => {
    if (!idb || typeof idb.open !== 'function') {
      reject(new Error('IndexedDB ist nicht verfügbar.'));
      return;
    }

    let request;
    try {
      request = idb.open(dbName, version);
    } catch (error) {
      reject(error);
      return;
    }

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(storeName)) {
        database.createObjectStore(storeName, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB konnte nicht geöffnet werden.'));
    request.onblocked = () => reject(new Error('IndexedDB-Blockade: eine andere Verbindung nutzt die Datenbank.'));
  });
}

function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB-Anfrage fehlgeschlagen.'));
  });
}

function transactionToPromise(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('Schreiben im Wetter-Cache fehlgeschlagen.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Schreiben im Wetter-Cache abgebrochen.'));
  });
}

/** IndexedDB-Store mit einem Eintrag (`id: 'forecast'`). */
export function createIdbStore({
  idb = globalThis.indexedDB,
  dbName = WEATHER_DB_NAME,
  version = WEATHER_DB_VERSION,
  storeName = WEATHER_STORE_NAME,
} = {}) {
  let databasePromise = null;

  const getDatabase = () => {
    if (!databasePromise) databasePromise = openDatabase(idb, { dbName, version, storeName });
    return databasePromise;
  };

  return {
    backend: 'indexeddb',

    async get() {
      const database = await getDatabase();
      const transaction = database.transaction(storeName, 'readonly');
      const value = await requestToPromise(transaction.objectStore(storeName).get(WEATHER_CACHE_ID));
      return value ?? null;
    },

    async put(entry) {
      const database = await getDatabase();
      const transaction = database.transaction(storeName, 'readwrite');
      transaction.objectStore(storeName).put(entry);
      await transactionToPromise(transaction);
      return entry;
    },

    async clear() {
      const database = await getDatabase();
      const transaction = database.transaction(storeName, 'readwrite');
      transaction.objectStore(storeName).clear();
      await transactionToPromise(transaction);
    },

    async close() {
      const database = await databasePromise.catch(() => null);
      database?.close();
    },
  };
}

/**
 * Bietet einen Store: injizierten Store, expliziten In-Memory-Store oder
 * IndexedDB (bzw. In-Memory, wenn keine IndexedDB verfügbar ist).
 */
export function createWeatherStore({
  store,
  backend = 'auto',
  idb = globalThis.indexedDB,
  dbName = WEATHER_DB_NAME,
  version = WEATHER_DB_VERSION,
  storeName = WEATHER_STORE_NAME,
} = {}) {
  if (store) return store;
  if (backend === 'memory' || !idb) return createMemoryStore();

  try {
    return createIdbStore({ idb, dbName, version, storeName });
  } catch {
    return createMemoryStore();
  }
}