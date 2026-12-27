import { access, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveBase } from '../config/base.js';
import { GENERIC_PATTERNS, loadSensitiveMarkers } from './markers.mjs';

const webDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(webDirectory, '..');
const distDirectory = path.join(projectRoot, 'dist');
const base = resolveBase(process.env.PWA_BASE);
const sensitiveMarkers = await loadSensitiveMarkers();

const failures = [];
const textExtensions = new Set(['.html', '.js', '.css', '.json', '.webmanifest', '.svg', '.txt', '.md']);
let allFiles = [];

const check = (condition, message) => {
  if (!condition) failures.push(message);
};

const exists = async (relativePath) => {
  try {
    await access(path.join(distDirectory, relativePath));
    return true;
  } catch {
    return false;
  }
};

const walk = async (directory) => {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(fullPath)));
    else if (entry.isFile()) files.push(fullPath);
  }
  return files;
};

const collectAssets = (manifest, entryKey, visited = new Set(), assets = new Set()) => {
  if (visited.has(entryKey)) return assets;
  visited.add(entryKey);
  const asset = manifest[entryKey];
  if (!asset) throw new Error(`Build-Manifest kennt den Eintrag "${entryKey}" nicht.`);
  if (asset.file) assets.add(asset.file);
  for (const css of asset.css ?? []) assets.add(css);
  for (const imported of asset.imports ?? []) collectAssets(manifest, imported, visited, assets);
  return assets;
};

try {
  check(await exists('index.html'), 'dist/index.html fehlt.');
  check(await exists('versions.html'), 'dist/versions.html fehlt.');
  check(await exists('manifest.webmanifest'), 'dist/manifest.webmanifest fehlt.');
  check(await exists('service-worker.js'), 'dist/service-worker.js fehlt.');
  check(await exists('favicon.svg'), 'dist/favicon.svg fehlt.');
  check(await exists('asset-manifest.json'), 'dist/asset-manifest.json fehlt (Vite-Build-Manifest).');

  for (const icon of [
    'icons/icon-192.png',
    'icons/icon-512.png',
    'icons/icon-maskable-192.png',
    'icons/icon-maskable-512.png',
    'icons/apple-touch-icon.png',
  ]) {
    check(await exists(icon), `dist/${icon} fehlt (Icon für Manifest/SW).`);
  }

  const manifestUrl = new URL(`${base}manifest.webmanifest`, 'https://pages.example.test');
  const manifest = JSON.parse(await readFile(path.join(distDirectory, 'manifest.webmanifest'), 'utf8'));

  for (const field of ['name', 'short_name', 'start_url', 'scope', 'display', 'icons']) {
    check(field in manifest, `manifest.webmanifest fehlt das Feld "${field}".`);
  }
  check(manifest.display === 'standalone', 'manifest.display muss "standalone" sein.');
  check(manifest.start_url && manifest.scope, 'manifest.start_url/scope fehlen.');

  const startUrl = new URL(manifest.start_url, manifestUrl);
  const scope = new URL(manifest.scope, manifestUrl);
  check(startUrl.pathname.startsWith(base), `manifest.start_url liegt außerhalb von "${base}": ${startUrl.pathname}`);
  check(scope.pathname.startsWith(base), `manifest.scope liegt außerhalb von "${base}": ${scope.pathname}`);
  check(startUrl.origin === scope.origin, 'manifest.start_url und scope vergleichen sich über Origins.');

  for (const icon of manifest.icons ?? []) {
    const iconUrl = new URL(icon.src, manifestUrl);
    const relativePath = iconUrl.pathname.slice(base.length);
    check(await exists(relativePath), `Manifest-Icon fehlt in dist: ${icon.src}`);
    check(/^\d+x\d+$/.test(icon.sizes ?? ''), `Manifest-Icon hat ungültige sizes: ${icon.src}`);
  }
  const iconSizes = new Set((manifest.icons ?? []).map((icon) => icon.sizes));
  check(iconSizes.has('192x192') && iconSizes.has('512x512'), 'Manifest braucht Icons 192x192 und 512x512.');
  check((manifest.icons ?? []).some((icon) => icon.purpose === 'maskable'), 'Manifest braucht mindestens ein maskable-Icon.');

  const html = await readFile(path.join(distDirectory, 'index.html'), 'utf8');
  check(
    html.includes('http-equiv="Content-Security-Policy"')
      && html.includes('frame-src https://www.openstreetmap.org'),
    'dist/index.html fehlt die CSP für den OSM-Embed (frame-src https://www.openstreetmap.org).',
  );
  for (const match of html.matchAll(/(?:src|href)="([^"]*)"/g)) {
    const value = match[1];
    if (!value || value.startsWith('#') || value.startsWith('data:') || value.startsWith('mailto:')) continue;
    if (value.startsWith('http://') || value.startsWith('https://')) continue;
    check(value.startsWith(base), `index.html referenziert außerhalb von "${base}": ${value}`);
  }
  check(!html.includes('sourceMappingURL'), 'dist/index.html enthält eine Sourcemap-Referenz.');

  const assetManifest = JSON.parse(await readFile(path.join(distDirectory, 'asset-manifest.json'), 'utf8'));
  const entryKey = Object.entries(assetManifest).find(([, asset]) => asset.isEntry && asset.src === 'index.html')?.[0];
  check(Boolean(entryKey), 'asset-manifest.json enthält keinen index.html-Eintrag.');
  if (entryKey) {
    const assets = collectAssets(assetManifest, entryKey);
    check(assets.size > 0, 'Build-Manifest liefert keine Assets für index.html.');
    for (const asset of assets) {
      check(await exists(asset), `Build-Manifest weist auf nicht gebaute Datei hin: ${asset}`);
    }
  }

  const swSource = await readFile(path.join(distDirectory, 'service-worker.js'), 'utf8');
  const precacheUrls = [...swSource.matchAll(/'(\.\/[^']+)'/g)].map((match) => match[1]);
  check(precacheUrls.length > 0, 'service-worker.js enthält keine relativen Precache-URLs.');
  const optionalPrecache = new Set(['./data/trip.enc.json', './data/sensitive.enc.json']);
  for (const url of precacheUrls) {
    if (optionalPrecache.has(url)) continue;
    check(await exists(url.replace(/^\.\//, '')), `service-worker.js precacht fehlende Datei: ${url}`);
  }

  const dataFile = 'data/trip.enc.json';
  check(await exists(dataFile), 'dist/data/trip.enc.json fehlt (verschlüsseltes Datenpaket).');
  if (await exists(dataFile)) {
    const data = JSON.parse(await readFile(path.join(distDirectory, dataFile), 'utf8'));
    check(data.format === 'silvester-safe-v1', 'trip.enc.json hat ein unbekanntes Format.');
    check(Number(data.kdf?.iterations) >= 100_000, 'trip.enc.json hat zu wenige PBKDF2-Iterationen.');
    check(Buffer.from(data.kdf?.salt ?? '', 'base64').length === 16, 'trip.enc.json: Salt ist nicht 16 Byte.');
    check(Buffer.from(data.cipher?.iv ?? '', 'base64').length === 12, 'trip.enc.json: IV ist nicht 12 Byte.');
    check(Buffer.from(data.cipher?.authTag ?? '', 'base64').length === 16, 'trip.enc.json: Auth-Tag ist nicht 16 Byte.');
    check(Buffer.from(data.ciphertext ?? '', 'base64').length > 0, 'trip.enc.json: Ciphertext ist leer.');
  }

  allFiles = await walk(distDirectory);
  check(allFiles.some((file) => file.endsWith('.js')), 'dist enthält kein JavaScript.');
  check(allFiles.some((file) => file.endsWith('.css')), 'dist enthält kein CSS.');

  const maps = allFiles.filter((file) => file.endsWith('.map'));
  check(maps.length === 0, `Sourcemaps im Build: ${maps.join(', ')}`);

  for (const file of allFiles) {
    const extension = path.extname(file).toLowerCase();
    if (!textExtensions.has(extension)) continue;
    const content = await readFile(file, 'utf8');
    for (const marker of sensitiveMarkers) {
      check(!content.includes(marker), `Klartext-Buchungsmarker im Build gefunden in ${path.relative(distDirectory, file)}`);
    }
    for (const { name, pattern } of GENERIC_PATTERNS) {
      check(!pattern.test(content), `${name} im Build gefunden in ${path.relative(distDirectory, file)}`);
    }
  }

  for (const file of allFiles) {
    const name = path.basename(file).toLowerCase();
    check(!(name === '.env' || name.endsWith('.pem') || name.endsWith('.key')), `Sensibel-Datei im Build: ${path.relative(distDirectory, file)}`);
  }
} catch (error) {
  failures.push(`Build-Prüfung konnte nicht abschließen: ${error.message}`);
}

if (failures.length > 0) {
  console.error('Build-Prüfung fehlgeschlagen:');
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exitCode = 1;
} else {
  console.log(`Build ok: Base ${base}, ${allFiles.length} Dateien in dist/ ohne Sourcemaps und ohne Klartext-Buchungsdaten.`);
}