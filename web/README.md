# web/ – App-Skelett (Phase 2)

Vite-App und PWA-Skelett für die Reiseführer-PWA. Dieses Skelett enthält keine
App-Features; Tagesplan-UI, Verschlüsselung/Key-Gate und Wetter-Modul folgen in
den zugehörigen Tasks.

## Befehle

```sh
npm ci              # Installation aus package-lock.json
npm run dev         # Dev-Server unter /silvester-in-spanien/
npm test            # Unit-Tests
npm run build       # Build + Build-Prüfung (tests/build-check.mjs)
npm run preview     # Vorschau des Builds
```

## Aufbau

- `index.html` – Einstiegspunkt, Metadaten, Base-Path-Platzhalter `%BASE_URL%`.
- `src/main.js`, `src/styles.css`, `src/sw-registration.js` – App-Schale und
  Service-Worker-Registrierung.
- `manifest.webmanifest`, `service-worker.js`, `icons/`, `favicon.svg` – PWA-Statik
  (kommen im Build nach `dist/` Root).
- `public/data/` – Ziel für das verschlüsselte Datenpaket (z. B. `trip.enc.json`);
  Klartext-Buchungsdaten gehören hier nicht hin.
- `config/base.js` – Base-Path-Normalisierung (getestet, ohne Vite).
- `tests/` – Unit-Tests und `build-check.mjs` (läuft als Teil von `npm run build`).

## Base-Path

Default `/silvester-in-spanien/`, über `PWA_BASE` überschreibbar (`/` für Wurzel/
eigene Domain). Manifest und Service Worker verwenden relative URLs, daher funktionieren
sie ohne Anpassung in jedem Base-Path.

## Service Worker

Network-First mit 3-Sekunden-Timeout, Offline-Fallback aus dem Shell-Cache,
Precache der App-Shell aus dem Vite-Build-Manifest, optionales Precache der
verschlüsselten Datenpakete. Die Cache-Version steht in `service-worker.js`
(`CACHE_VERSION`) und muss bei deploy-relevanten Änderungen erhöht werden.