import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { resolveBase } from './config/base.js';

const webDirectory = path.dirname(fileURLToPath(import.meta.url));

/** Statische PWA-Dateien im Wurzelverzeichnis von web/ (nicht in public/). */
const STATIC_FILES = ['favicon.svg', 'manifest.webmanifest', 'service-worker.js'];
const STATIC_ICON_FILES = [
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-192.png',
  'icon-maskable-512.png',
  'apple-touch-icon.png',
];

/**
 * Kopiert die PWA-Dateien aus dem web-Root nach dist/ und dient sie im Dev-Server
 * unter dem Base-Path. Grund: manifest/SW/Icons sind die kanonischen Quellen
 * (web/manifest.webmanifest, web/service-worker.js) und gehören nicht in public/,
 * damit der Build sie genau einmal ausliefert.
 */
function pwaStaticAssets() {
  const readStatic = async (fileName) => readFile(path.join(webDirectory, fileName));

  return {
    name: 'pwa-static-assets',
    apply: 'build',

    async generateBundle() {
      for (const fileName of STATIC_FILES) {
        this.emitFile({
          type: 'asset',
          fileName,
          source: await readStatic(fileName),
        });
      }
      for (const icon of STATIC_ICON_FILES) {
        this.emitFile({
          type: 'asset',
          fileName: `icons/${icon}`,
          source: await readStatic(path.join('icons', icon)),
        });
      }
    },
  };
}

/** Serviert die PWA-Dateien in `npm run dev`, damit SW/Manifest lokal testbar sind. */
function pwaStaticDevServer() {
  const routes = new Map(
    [...STATIC_FILES, ...STATIC_ICON_FILES.map((icon) => `icons/${icon}`)]
      .map((route) => [`/${route}`, path.join(webDirectory, route)]),
  );

  const contentTypes = {
    '.webmanifest': 'application/manifest+json; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
  };

  return {
    name: 'pwa-static-dev-server',
    apply: 'serve',

    configureServer(server) {
      return () => {
        server.middlewares.use((request, response, next) => {
          const pathname = decodeURI(new URL(request.url, 'http://localhost').pathname);
          const route = [...routes.keys()].find((candidate) => pathname === candidate || pathname.endsWith(candidate));
          if (!route) {
            next();
            return;
          }

          readFile(routes.get(route)).then((file) => {
            const extension = path.extname(route);
            response.setHeader('Content-Type', contentTypes[extension] ?? 'application/octet-stream');
            response.setHeader('Cache-Control', 'no-cache');
            response.end(file);
          }, next);
        });
      };
    },
  };
}

export default defineConfig(() => {
  const base = resolveBase(process.env.PWA_BASE);

  return {
    base,
    build: {
      // Keine Sourcemaps: Build-Artefakte enthalten keine Quellzeilen und keine .map-Dateien.
      sourcemap: false,
      // Manifest für Service-Worker-Precaching (Einstiegspunkt + statische Imports).
      manifest: 'asset-manifest.json',
      target: 'es2022',
    },
    plugins: [pwaStaticAssets(), pwaStaticDevServer()],
  };
});