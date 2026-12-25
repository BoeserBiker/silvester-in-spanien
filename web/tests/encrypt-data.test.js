import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SafeDataError,
  decryptSafe,
  parseMagicLink,
  stripKeyFromHash,
} from '../src/crypto/safe-crypto.js';

const execFileAsync = promisify(execFile);
const webDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const encryptScript = path.join(webDirectory, 'scripts/encrypt-data.mjs');

// Testschlüssel ausschließlich für die Pipeline/Tests – nicht der Produktionsschlüssel.
const TEST_KEY = 'pipeline-test-key-2026-12-25';
const PLAINTEXT = {
  meta: { title: 'Roundtrip-Test' },
  flights: { outbound: { pnr: 'TEST123' } },
  reminders: [{ id: 'test', title: 'Erinnerung' }],
};

async function withTempDirectory(fn) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'silvester-enc-'));
  try {
    return await fn(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

async function encryptPayload(directory, { key = TEST_KEY, input = PLAINTEXT, args = [] } = {}) {
  const inputFile = path.join(directory, 'input.json');
  const outputFile = path.join(directory, 'trip.enc.json');
  await writeFile(inputFile, `${JSON.stringify(input, null, 2)}\n`, 'utf8');

  await execFileAsync(process.execPath, [
    encryptScript,
    '--in',
    inputFile,
    '--out',
    outputFile,
    ...args,
  ], {
    cwd: webDirectory,
    env: { ...process.env, ENCRYPTION_KEY: key },
  });

  return {
    inputFile,
    outputFile,
    payload: JSON.parse(await readFile(outputFile, 'utf8')),
  };
}

test('CLI: Roundtrip mit Testschlüssel (PBKDF2 + AES-GCM)', async () => {
  await withTempDirectory(async (directory) => {
    const { payload, outputFile } = await encryptPayload(directory);

    assert.equal(payload.format, 'silvester-safe-v1');
    assert.equal(payload.kdf.name, 'PBKDF2-HMAC-SHA256');
    assert.equal(payload.kdf.hash, 'SHA-256');
    assert.equal(payload.kdf.iterations, 600_000);
    assert.equal(Buffer.from(payload.kdf.salt, 'base64').length, 16);
    assert.equal(Buffer.from(payload.cipher.iv, 'base64').length, 12);
    assert.equal(Buffer.from(payload.cipher.authTag, 'base64').length, 16);

    const decrypted = await decryptSafe(payload, TEST_KEY);
    assert.deepEqual(decrypted, PLAINTEXT);

    const output = await readFile(outputFile, 'utf8');
    assert.ok(!output.includes(PLAINTEXT.meta.title), 'Klartext im verschlüsselten Output.');
    assert.ok(!output.includes(PLAINTEXT.flights.outbound.pnr), 'PNR im verschlüsselten Output.');
  });
});

test('CLI: falscher Schlüssel wird abgelehnt', async () => {
  await withTempDirectory(async (directory) => {
    const { payload } = await encryptPayload(directory);
    await assert.rejects(
      decryptSafe(payload, 'falscher-schluessel'),
      (error) => error instanceof SafeDataError && error.code === 'INVALID_AUTH',
    );
  });
});

test('CLI: manipulierter Ciphertext wird abgelehnt', async () => {
  await withTempDirectory(async (directory) => {
    const { payload } = await encryptPayload(directory);
    const tampered = structuredClone(payload);
    const bytes = Buffer.from(tampered.ciphertext, 'base64');
    bytes[0] = bytes[0] === 0 ? 1 : 0;
    tampered.ciphertext = bytes.toString('base64');

    await assert.rejects(
      decryptSafe(tampered, TEST_KEY),
      (error) => error instanceof SafeDataError && error.code === 'INVALID_AUTH',
    );
  });
});

test('CLI: fehlender Schlüssel bricht ab und schreibt keine Datei', async () => {
  await withTempDirectory(async (directory) => {
    const inputFile = path.join(directory, 'input.json');
    const outputFile = path.join(directory, 'trip.enc.json');
    await writeFile(inputFile, `${JSON.stringify(PLAINTEXT)}\n`, 'utf8');

    await assert.rejects(
      execFileAsync(process.execPath, [
        encryptScript,
        '--in',
        inputFile,
        '--out',
        outputFile,
      ], {
        cwd: webDirectory,
        env: { ...process.env, ENCRYPTION_KEY: '' },
      }),
      /ENCRYPTION_KEY/,
    );

    await assert.rejects(readFile(outputFile), /ENOENT/);
  });
});

test('CLI: --iterations wird übernommen', async () => {
  await withTempDirectory(async (directory) => {
    const { payload } = await encryptPayload(directory, { args: ['--iterations', '100000'] });
    assert.equal(payload.kdf.iterations, 100_000);
    assert.deepEqual(await decryptSafe(payload, TEST_KEY), PLAINTEXT);
  });
});

test('URL: Magic-Link parsen und Hash entfernen', () => {
  const key = 's3cr et+=/x';
  const url = `https://example.test/silvester-in-spanien/?a=1#key=${encodeURIComponent(key)}`;

  assert.equal(parseMagicLink(url), key);
  assert.equal(parseMagicLink(`${url.split('#')[0]}#section`), null);
  assert.equal(parseMagicLink('https://example.test/#key='), null);
  assert.equal(stripKeyFromHash(url), '/silvester-in-spanien/?a=1');
  assert.equal(stripKeyFromHash('https://example.test/repo/p#section'), 'https://example.test/repo/p#section');
});