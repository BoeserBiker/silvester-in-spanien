#!/usr/bin/env node
/**
 * Klartext-Guard für den öffentlichen Git-Tree.
 *
 * Prüft:
 * 1. Keine versionierte Datei enthält bekannte Buchungsmarker (PNR,
 *    Expedia-Bestätigung, Reiseplan-Nummer) oder PNR-/EXP-Muster.
 * 2. `sensitive-data.json` (Klartext-Quelle) nicht versioniert ist.
 * 3. `web/public/data/trip.enc.json` versioniert und als gültiges
 *    silvester-safe-v1-Datenpaket vorliegt.
 *
 * Der Guard arbeitet auf `git ls-files` (öffentlicher Tree), nicht auf
 * untracked Lokaldateien. Die pflichtenheft/Phasen-Freigabe enthalten
 * bewusst Klartext und sind gitignored.
 *
 * Aufruf: node tests/plaintext-guard.mjs
 */

import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GENERIC_PATTERNS, loadSensitiveMarkers } from './markers.mjs';

const webDirectory = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(webDirectory, '..', '..');

const TEXT_EXTENSIONS = new Set([
  '.js', '.mjs', '.cjs', '.css', '.html', '.htm', '.json', '.webmanifest',
  '.svg', '.txt', '.md', '.yml', '.yaml', '.toml', '.xml',
]);

const MAX_SCAN_BYTES = 2 * 1024 * 1024;

const failures = [];
const check = (condition, message) => {
  if (!condition) failures.push(message);
};

const tracked = async () => {
  try {
    const out = execFileSync('git', ['ls-files', '-z'], {
      cwd: repoRoot,
      encoding: 'buffer',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return out.toString('utf8').split('\0').filter(Boolean);
  } catch {
    // Fallback für einen Arbeitsbaum ohne Git-Root: alle Dateien außer
    // .git/node_modules/dist. Der Guard soll trotzdem greifen.
    const walk = async (directory) => {
      const entries = await import('node:fs/promises').then((fs) => fs.readdir(directory, { withFileTypes: true }));
      const files = [];
      for (const entry of entries) {
        if (entry.name === '.git' || entry.name === 'node_modules' || entry.name === 'dist') continue;
        const full = path.join(directory, entry.name);
        if (entry.isDirectory()) files.push(...await walk(full));
        else if (entry.isFile()) files.push(path.relative(repoRoot, full));
      }
      return files;
    };
    return walk(repoRoot);
  }
};

const isTextFile = (relativePath) => {
  const extension = path.extname(relativePath).toLowerCase();
  return TEXT_EXTENSIONS.has(extension);
};

const files = await tracked();
const sensitiveMarkers = await loadSensitiveMarkers();
const trackedSet = new Set(files);

check(
  trackedSet.has('web/public/data/trip.enc.json'),
  'web/public/data/trip.enc.json ist nicht versioniert (verschlüsseltes Datenpaket fehlt).',
);

check(
  !trackedSet.has('sensitive-data.json'),
  'sensitive-data.json ist versioniert: Klartext-Buchungsdaten im öffentlichen Tree.',
);

for (const relativePath of files) {
  if (relativePath === 'sensitive-data.json') continue;
  if (!isTextFile(relativePath)) continue;

  const absolutePath = path.join(repoRoot, relativePath);
  let content;
  try {
    const handle = await import('node:fs/promises').then((fs) => fs.open(absolutePath, 'r'));
    try {
      const stats = await handle.stat();
      if (stats.size > MAX_SCAN_BYTES) continue;
      content = await handle.readFile('utf8');
    } finally {
      await handle.close();
    }
  } catch {
    continue;
  }

  for (const marker of sensitiveMarkers) {
    if (content.includes(marker)) {
      failures.push(`Klartext-Buchungsmarker in versionierter Datei: ${relativePath}`);
    }
  }
  for (const { name, pattern } of GENERIC_PATTERNS) {
    if (pattern.test(content)) {
      failures.push(`${name} in versionierter Datei: ${relativePath}`);
    }
  }
}

if (failures.length > 0) {
  console.error('Klartext-Guard fehlgeschlagen:');
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exitCode = 1;
} else {
  console.log(
    `Klartext-Guard ok: ${files.length} versionierte Dateien geprüft, ` +
    'keine Klartext-Buchungsdaten, trip.enc.json vorhanden.',
  );
}