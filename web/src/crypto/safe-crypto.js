/**
 * Verschlüsselung für das Safe-Datenpaket (Browser und Node).
 *
 * Verfahren: PBKDF2-HMAC-SHA256 (600 000 Iterationen, 16-Byte-Salt) →
 * AES-256-GCM (12-Byte-IV, 128-Bit-Tag). Der Klartext wird nirgends
 * persistiert; der Schlüssel bleibt nur im Speicher der laufenden Seite.
 *
 * Das Modul ist bewusst framework-neutral und ohne Browser-APIs außer
 * globalThis.crypto geschrieben, damit dieselbe Implementation in Node
 * (Tests/CLI) und im Browser (App) läuft.
 */

export const SAFE_FORMAT = 'silvester-safe-v1';
export const DEFAULT_ITERATIONS = 600_000;
export const SALT_BYTES = 16;
export const IV_BYTES = 12;
export const KEY_BYTES = 32;
export const TAG_BYTES = 16;

export class SafeDataError extends Error {
  constructor(message, code = 'SAFE_DATA_ERROR') {
    super(message);
    this.name = 'SafeDataError';
    this.code = code;
  }
}

const textEncoder = new TextEncoder();

function toBase64(bytes) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(view).toString('base64');
  }
  let binary = '';
  for (const byte of view) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value) {
  if (typeof value !== 'string') throw new SafeDataError('Datenpaket ist unvollständig.', 'INVALID_PAYLOAD');
  const binary = typeof atob === 'function'
    ? atob(value)
    : Buffer.from(value, 'base64').toString('binary');
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function subtle() {
  if (!globalThis.crypto?.subtle) {
    throw new SafeDataError('WebCrypto ist in diesem Umgebung nicht verfügbar.', 'NO_CRYPTO');
  }
  return globalThis.crypto.subtle;
}

function randomBytes(length) {
  return globalThis.crypto.getRandomValues(new Uint8Array(length));
}

async function deriveAesKey(password, salt, iterations) {
  if (typeof password !== 'string' || password.length === 0) {
    throw new SafeDataError('Schlüssel muss nicht leer sein.', 'INVALID_KEY');
  }
  const baseKey = await subtle().importKey(
    'raw',
    textEncoder.encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return subtle().deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: KEY_BYTES * 8 },
    false,
    ['encrypt', 'decrypt'],
  );
}

function validatePayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new SafeDataError('Datenpaket ist unvollständig.', 'INVALID_PAYLOAD');
  }
  if (payload.format !== SAFE_FORMAT) {
    throw new SafeDataError('Unbekanntes Datenpaket-Format.', 'INVALID_PAYLOAD');
  }
  if (payload.kdf?.name !== 'PBKDF2-HMAC-SHA256' || payload.kdf?.hash !== 'SHA-256') {
    throw new SafeDataError('Unbekannter Ableitungsalgorithmus.', 'INVALID_PAYLOAD');
  }
  if (payload.cipher?.name !== 'AES-256-GCM') {
    throw new SafeDataError('Unbekannter Chiffrierverfahren.', 'INVALID_PAYLOAD');
  }
  const iterations = Number(payload.kdf?.iterations);
  if (!Number.isInteger(iterations) || iterations < 100_000) {
    throw new SafeDataError('Ungültige PBKDF2-Iterationen.', 'INVALID_PAYLOAD');
  }
  const salt = fromBase64(payload.kdf?.salt);
  const iv = fromBase64(payload.cipher?.iv);
  const authTag = fromBase64(payload.cipher?.authTag);
  const ciphertext = fromBase64(payload.ciphertext);
  if (salt.length !== SALT_BYTES || iv.length !== IV_BYTES || authTag.length !== TAG_BYTES || ciphertext.length === 0) {
    throw new SafeDataError('Datenpaket ist unvollständig.', 'INVALID_PAYLOAD');
  }
  return { iterations, salt, iv, authTag, ciphertext };
}

/**
 * Verschlüsselt einen Klartext (String oder serialisierbares Objekt) und
 * gibt das öffentliche Datenpaket im Format `silvester-safe-v1` zurück.
 *
 * @param {string | unknown} plaintext
 * @param {string} password
 * @param {{ iterations?: number }} [options]
 * @returns {Promise<Record<string, unknown>>}
 */
export async function encryptSafe(plaintext, password, { iterations = DEFAULT_ITERATIONS } = {}) {
  if (!Number.isInteger(iterations) || iterations < 100_000) {
    throw new SafeDataError('Iterationsanzahl muss mindestens 100 000 betragen.', 'INVALID_PARAMETERS');
  }
  const salt = randomBytes(SALT_BYTES);
  const iv = randomBytes(IV_BYTES);
  const key = await deriveAesKey(password, salt, iterations);
  const ciphertext = await subtle().encrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData: textEncoder.encode(SAFE_FORMAT),
      tagLength: TAG_BYTES * 8,
    },
    key,
    textEncoder.encode(typeof plaintext === 'string' ? plaintext : JSON.stringify(plaintext)),
  );

  return {
    format: SAFE_FORMAT,
    kdf: {
      name: 'PBKDF2-HMAC-SHA256',
      hash: 'SHA-256',
      iterations,
      salt: toBase64(salt),
    },
    cipher: {
      name: 'AES-256-GCM',
      iv: toBase64(iv),
      authTag: toBase64(ciphertext.slice(-TAG_BYTES)),
      tagLengthBits: TAG_BYTES * 8,
    },
    createdAt: new Date().toISOString(),
    ciphertext: toBase64(ciphertext.slice(0, -TAG_BYTES)),
  };
}

function concatBytes(parts) {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const result = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

/**
 * Entschlüsselt ein Datenpaket. Bei falschem Schlüssel oder manipuliertem
 * Tag wird eine SafeDataError geworfen; Details zum Schlüssel werden nie
 * ausgeworfen.
 *
 * Die zuerst verwandte Form ist die spezificationskonforme Trennung von
 * Ciphertext und Auth-Tag. Fallback: manche WebCrypto-Implementierungen
 * (z. B. Node) erwarten das Tag am Ende des Ciphertextes bei leerem
 * authTag; beide Varianten werden gegen dasselbe GCM-Zertifikat geprüft.
 */
export async function decryptSafe(payload, password) {
  const { iterations, salt, iv, authTag, ciphertext } = validatePayload(payload);
  const key = await deriveAesKey(password, salt, iterations);
  const attempts = [
    { data: ciphertext, authTag },
    { data: concatBytes([ciphertext, authTag]), authTag: new Uint8Array(0) },
  ];

  let plaintext = null;
  for (const attempt of attempts) {
    try {
      plaintext = await subtle().decrypt(
        {
          name: 'AES-GCM',
          iv,
          additionalData: textEncoder.encode(SAFE_FORMAT),
          tagLength: TAG_BYTES * 8,
          authTag: attempt.authTag,
        },
        key,
        attempt.data,
      );
      break;
    } catch {
      // Nächste Versuchsform (siehe Kommentar).
    }
  }

  if (plaintext === null) {
    throw new SafeDataError('Schlüssel nicht korrekt oder Datenpaket beschädigt.', 'INVALID_AUTH');
  }
  try {
    return JSON.parse(new TextDecoder().decode(plaintext));
  } catch {
    throw new SafeDataError('Datenpaket ist beschädigt.', 'INVALID_PAYLOAD');
  }
}

/** Liest den Schlüssel aus einem URL-Hash der Form `#key=…`. */
export function readKeyFromHash(hash) {
  if (typeof hash !== 'string' || !hash.startsWith('#key=')) return null;
  const raw = hash.slice('#key='.length);
  if (raw.length === 0) return null;
  try {
    const decoded = decodeURIComponent(raw);
    return decoded.length > 0 ? decoded : null;
  } catch {
    return raw;
  }
}

/** Liest einen Magic-Link-Schlüssel aus einer vollständigen URL (oder einem Hash). */
export function parseMagicLink(href = globalThis.location?.href ?? '') {
  if (typeof href !== 'string' || href.length === 0) return null;
  let url;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  return readKeyFromHash(url.hash);
}

/**
 * Liefert die URL ohne `#key=…` (nur Path + Search) für
 * `history.replaceState`. Andere Fragmente bleiben unangetastet.
 */
export function stripKeyFromHash(href) {
  const url = new URL(href);
  if (!readKeyFromHash(url.hash)) return href;
  url.hash = '';
  return `${url.pathname}${url.search}`;
}