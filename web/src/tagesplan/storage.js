/**
 * Lokale Speicherung für Tagesplan und Listen.
 *
 * - UI-Flags (gewählter Tag/Option, Favoriten, geschlossene Hinweise) gehören
 *   nach docs/phase2-spec.md §2 in localStorage (trivale Flags, ~5-MB-Limit
 *   unkritisch).
 * - Checkliste und Notizen sind Nutzerinhalte und liegen in IndexedDB; bei
 *   fehlender/blockierter IndexedDB (Private Mode) gibt es einen In-Memory-
 *   Fallback. Der Schlüssel bzw. die Nutzerdaten werden nie an einen Server
 *   geschickt.
 */

/** In-Memory-Key-Value-Speicher (Fallback und Tests). */
export function createMemoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));

  return {
    backend: 'memory',
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      data.set(key, String(value));
    },
    removeItem(key) {
      data.delete(key);
    },
    clear() {
      data.clear();
    },
  };
}

/**
 * localStorage-Wrapper mit Präfix. Ist localStorage unavailable oder
 * schreibgeschützt (Private Mode), wird auf In-Memory umgestellt.
 */
export function createLocalStorageStore({
  storage = globalThis.localStorage,
  prefix = 'silvester.ui.',
} = {}) {
  let target = null;
  try {
    const probe = `${prefix}__probe__`;
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    target = storage;
  } catch {
    target = createMemoryStorage();
  }

  return {
    backend: target === storage ? 'localstorage' : 'memory',
    getItem(key) {
      return target.getItem(`${prefix}${key}`);
    },
    setItem(key, value) {
      target.setItem(`${prefix}${key}`, String(value));
    },
    removeItem(key) {
      target.removeItem(`${prefix}${key}`);
    },
  };
}

/** JSON-Store für die UI-Präferenzen (ein Schlüssel, ganzer Zustand). */
export function createPreferencesStore({ storage = createLocalStorageStore(), key = 'preferences' } = {}) {
  return {
    backend: storage.backend,
    read() {
      try {
        const raw = storage.getItem(key);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : null;
      } catch {
        return null;
      }
    },
    write(value) {
      storage.setItem(key, JSON.stringify(value));
    },
  };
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
    transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB-Schreiben fehlgeschlagen.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB-Schreiben abgebrochen.'));
  });
}

/**
 * IndexedDB-Key-Value-Store mit In-Memory-Fallback. Werte werden als JSON
 * gespeichert, damit Speicher und Fallback dasselbe Format nutzen.
 */
export function createPersistentStore({
  idb = globalThis.indexedDB,
  dbName = 'silvester-tagesplan',
  version = 1,
  storeName = 'state',
  fallback = createMemoryStorage(),
} = {}) {
  let databasePromise = null;
  let backend = 'indexeddb';

  const memoryGet = (key) => {
    const raw = fallback.getItem(key);
    if (raw === null) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  };

  const memorySet = (key, value) => {
    fallback.setItem(key, JSON.stringify(value));
  };

  const open = () => {
    if (!idb || typeof idb.open !== 'function') {
      backend = 'memory';
      return Promise.reject(new Error('IndexedDB ist nicht verfügbar.'));
    }
    if (databasePromise) return databasePromise;

    databasePromise = new Promise((resolve, reject) => {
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
          database.createObjectStore(storeName, { keyPath: 'key' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('IndexedDB konnte nicht geöffnet werden.'));
      request.onblocked = () => reject(new Error('IndexedDB-Blockade.'));
    });

    return databasePromise;
  };

  const ensureBackend = async () => {
    if (backend === 'memory') return;
    try {
      await open();
    } catch {
      backend = 'memory';
    }
  };

  return {
    get backend() {
      return backend;
    },

    async get(key) {
      await ensureBackend();
      if (backend === 'memory') return memoryGet(key);

      try {
        const database = await open();
        const transaction = database.transaction(storeName, 'readonly');
        const record = await requestToPromise(transaction.objectStore(storeName).get(key));
        if (!record?.value) return null;
        return JSON.parse(record.value);
      } catch {
        backend = 'memory';
        return memoryGet(key);
      }
    },

    async set(key, value) {
      await ensureBackend();
      if (backend === 'memory') {
        memorySet(key, value);
        return value;
      }

      try {
        const database = await open();
        const transaction = database.transaction(storeName, 'readwrite');
        transaction.objectStore(storeName).put({ key, value: JSON.stringify(value) });
        await transactionToPromise(transaction);
        return value;
      } catch {
        backend = 'memory';
        memorySet(key, value);
        return value;
      }
    },

    async remove(key) {
      await ensureBackend();
      if (backend === 'memory') {
        fallback.removeItem(key);
        return;
      }
      try {
        const database = await open();
        const transaction = database.transaction(storeName, 'readwrite');
        transaction.objectStore(storeName).delete(key);
        await transactionToPromise(transaction);
      } catch {
        backend = 'memory';
        fallback.removeItem(key);
      }
    },

    async clear() {
      await ensureBackend();
      if (backend === 'memory') {
        fallback.clear();
        return;
      }
      try {
        const database = await open();
        const transaction = database.transaction(storeName, 'readwrite');
        transaction.objectStore(storeName).clear();
        await transactionToPromise(transaction);
      } catch {
        backend = 'memory';
        fallback.clear();
      }
    },
  };
}