#!/usr/bin/env node
/**
 * Verschlüsselt die lokale Safe-Datenquelle (`sensitive-data.json`) mit
 * PBKDF2-HMAC-SHA256 + AES-256-GCM und schreibt das öffentliche
 * Datenpaket (`public/data/trip.enc.json`).
 *
 * Der Schlüssel wird ausschließlich aus einer Umgebungsvariable gelesen
 * (`ENCRYPTION_KEY` bzw. `--key-env`), niemals aus argv, Datei oder Log.
 * Beispiel:
 *   ENCRYPTION_KEY='...' npm run encrypt-data
 *
 * Die Ausgabe ist atomar geschrieben; bei einem Fehler bleibt die
 * vorherige Version unverändert.
 */

import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_ITERATIONS,
  SAFE_FORMAT,
  encryptSafe,
} from '../src/crypto/safe-crypto.js';

const webDirectory = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const defaultInput = path.resolve(webDirectory, '..', 'sensitive-data.json');
const defaultOutput = path.resolve(webDirectory, 'public/data/trip.enc.json');

const usage = `\
Verschlüsselt die Safe-Daten für die PWA.

Aufruf (im web/-Verzeichnis):
  ENCRYPTION_KEY='<schlüssel>' npm run encrypt-data [--in <datei>] [--out <datei>] [--iterations <n>] [--key-env <NAME>]

Optionen:
  --in <datei>         Klartext-Quelle (Standard: ../sensitive-data.json)
  --out <datei>        Verschlüsseltes Ziel (Standard: public/data/trip.enc.json)
  --iterations <n>     PBKDF2-Iterationen (Standard: 600000, min. 100000)
  --key-env <NAME>     Umgebungsvariable mit dem Schlüssel (Standard: ENCRYPTION_KEY)
  --help               Diese Hilfe

Der Schlüssel wird nicht ausgegeben oder in die Datei geschrieben.
`;

function parseArgs(argv) {
  const options = {
    input: defaultInput,
    output: defaultOutput,
    iterations: DEFAULT_ITERATIONS,
    keyEnv: 'ENCRYPTION_KEY',
  };

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    const value = () => {
      const next = argv[index + 1];
      if (next === undefined) throw new Error(`Fehlender Wert für ${argument}.`);
      index += 1;
      return next;
    };

    switch (argument) {
      case '--in':
        options.input = value();
        break;
      case '--out':
        options.output = value();
        break;
      case '--iterations': {
        const parsed = Number(value());
        if (!Number.isInteger(parsed) || parsed < 100_000) {
          throw new Error('--iterations muss eine Ganzzahl >= 100000 sein.');
        }
        options.iterations = parsed;
        break;
      }
      case '--key-env':
        options.keyEnv = value();
        break;
      case '--help':
      case '-h':
        process.stdout.write(usage);
        process.exit(0);
        break;
      default:
        throw new Error(`Unbekannte Option: ${argument}`);
    }
  }

  return options;
}

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`Fehler: ${error.message}\n\n${usage}`);
    process.exitCode = 2;
    return;
  }

  const password = process.env[options.keyEnv];
  if (typeof password !== 'string' || password.length === 0) {
    console.error(`Fehler: Umgebungsvariable ${options.keyEnv} ist nicht gesetzt oder leer.`);
    console.error('Den Schlüssel niemals in argv, Repo oder Logs geben.');
    process.exitCode = 2;
    return;
  }

  let source;
  try {
    source = JSON.parse(await readFile(options.input, 'utf8'));
  } catch (error) {
    console.error(`Fehler: Klartext-Quelle konnte nicht gelesen werden: ${error.message}`);
    process.exitCode = 1;
    return;
  }

  if (source === null || typeof source !== 'object' || Array.isArray(source) || Object.keys(source).length === 0) {
    console.error('Fehler: Die Klartext-Quelle muss ein nicht-leeres JSON-Objekt sein.');
    process.exitCode = 1;
    return;
  }

  let payload;
  try {
    payload = await encryptSafe(source, password, { iterations: options.iterations });
  } catch (error) {
    console.error(`Fehler: Verschlüsselung fehlgeschlagen: ${error.message}`);
    process.exitCode = 1;
    return;
  }

  const temporary = `${options.output}.tmp-${process.pid}`;
  try {
    await mkdir(path.dirname(options.output), { recursive: true });
    await writeFile(temporary, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
    await rename(temporary, options.output);
  } catch (error) {
    await unlink(temporary).catch(() => {});
    console.error(`Fehler: Ausgabe konnte nicht geschrieben werden: ${error.message}`);
    process.exitCode = 1;
    return;
  }

  const bytes = Buffer.byteLength(`${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(
    `Verschlüsselt: ${path.relative(process.cwd(), options.output) || options.output} ` +
    `(${bytes} Bytes, ${SAFE_FORMAT}, PBKDF2 ${options.iterations} Iterationen, AES-256-GCM)`,
  );
}

await main();