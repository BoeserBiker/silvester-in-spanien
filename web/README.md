# web/ – App (Phase 2: Verschlüsselung & Key-Gate)

Vite-App und PWA für die Reiseführer-PWA „Silvester in Spanien“. Der Start liegt
hinter dem Key-Gate: Erst nach erfolgreicher Entschlüsselung von
`public/data/trip.enc.json` wird der Safe-Bereich (Flüge, Hotel, Kontakte,
Transfer, Reminder, Notfall) gerendert. Die Tagesplan-UI folgt im nächsten Task.

## Befehle

```sh
npm ci                    # Installation aus package-lock.json
npm run dev               # Dev-Server unter /silvester-in-spanien/
npm test                  # Unit-Tests (inkl. Roundtrip/falscher Schlüssel/URL-Hash)
npm run encrypt-data      # Klartext → public/data/trip.enc.json (Schlüssel aus ENCRYPTION_KEY)
npm run guard:plaintext   # Klartext-Guard über den git-Track
npm run build             # Build + Build-Prüfung (tests/build-check.mjs)
npm run verify            # test + guard + build
npm run preview           # Vorschau des produktions-Builds
```

## Verschlüsselung & Key-Gate

- **Verfahren:** PBKDF2-HMAC-SHA256 (600 000 Iterationen, 16-Byte-Salt) →
  AES-256-GCM (12-Byte-IV, 128-Bit-Tag), Format-AAD `silvester-safe-v1`.
  Implementierung in `src/crypto/safe-crypto.js`, von Browser und Node
  gemeinsam genutzt.
- **CLI:** `npm run encrypt-data` liest die Quelle (Standard
  `../sensitive-data.json`) und schreibt `public/data/trip.enc.json`. Der
  Schlüssel kommt ausschließlich aus einer Umgebungsvariable
  (`ENCRYPTION_KEY`, optional `--key-env <NAME>`) – nie aus argv, Repo oder Log.
  Die Ausgabe wird atomar geschrieben; bei Fehlern bleibt die alte Version
  unverändert.
- **Daten:** `sensitive-data.json` (Flüge/PNR, Hotel/Kontakte, Transfer,
  Reminder, Notfallkontakte) liegt lokal im Repo-Root und ist **gitignored** –
  sie enthält Klartext-Buchungsdaten. Versioniert wird nur
  `public/data/trip.enc.json`.
- **Schlüssel:** Der Produktionsschlüssel wird lokal vom Betreiber festgelegt
  und nicht in Karte/Repo/Chat gespeichert. Testschlüssel dienen nur der
  Pipeline/Tests. Für eine neue Quelle: Schlüssel setzen,
  `npm run encrypt-data` erneut ausführen, `trip.enc.json` committen.
- **Key-Gate:** Manuelle Schlüssel-Eingabe oder URL-Hash `#key=…`
  (Magic-Link). Nach erfolgreicher Entschlüsselung wird der Hash per
  `history.replaceState` aus der Adresszeile entfernt. Der Schlüssel wird
  weder in `localStorage`/`sessionStorage` noch in IndexedDB gespeichert;
  der Klartext lebt nur im Speicher der laufenden Seite. Falscher Schlüssel
  oder manipulierter Ciphertext wird durch die GCM-Authentifizierung abgelehnt.
- **Offline:** Der Service Worker precacht `data/trip.enc.json` optional;
  nach dem ersten Zugriff ist das Entsperren auch offline möglich (siehe
  `service-worker.js`, `OPTIONAL_PRECACHE_URLS`).
- **Build/Guard:** `npm run build` prüft das Datenpaket (Format,
  Iterationen, Salt/IV/Tag-Längen) und scannt `dist/` gegen lokale Marker
  (falls vorhanden) sowie generische Muster (`EXP-…`, PNR…, 14-stellige
  Reiseplan-Nummer). `npm run guard:plaintext` prüft den git-Track:
  `sensitive-data.json` nicht versioniert, `trip.enc.json` versioniert,
  keine Klartext-Buchungsdaten.

## Wetter-Modul & Offline-Cache (Phase 2)

- **Quelle:** Open-Meteo, schlüsselfrei, ohne API-Key. `src/weather/forecast.js`
  baut `...?latitude=37.8358&longitude=-0.7891&daily=...&timezone=Europe/Madrid&forecast_days=16`
  (16 Tage, weil 01.01.–04.01. mehr als 7 Tage vorausliegen) mit allen sieben
  Pflichtfeldern. `forecast_days=7` würde ab 31.12. abbrechen.
- **Cache:** IndexedDB (`silvester-weather`, Store `forecasts`, Key `forecast`) mit
  `fetchedAt`/`expiresAt`, TTL 3 h. Fällt IndexedDB aus (Private Mode/Blockade),
  wird ein In-Memory-Cache genutzt; der Service verhält sich dann im Lauf gleich.
  `src/weather/cache.js`.
- **Fallback:** `weatherFallback` aus `trip-data.json` (Temperatur/Condition) pro Tag,
  wenn kein API-Tag vorliegt (z. B. Vergangenheit oder Lücke in der Antwort).
  `src/weather/weather.js` (`buildFallbackDays`, `mergeWeatherDays`).
- **Status:** `online` (Fetch + Cache-Schreib), `cached` (gültiger Cache),
  `offline-cache` (Netzfehler, alter Cache, stale), `fallback` (nur weatherFallback),
  `error` (keine Daten). Die UI zeigt „Stand: heute, 08:30 Uhr“ (Europe/Madrid) bzw.
  „Fallback aus den Reisedaten“; fehlende Werte werden als „—“ angezeigt, nie als 0.
- **Schlechtwetter:** Regenwahrscheinlichkeit ≥ 50 % oder Wind ≥ 30 km/h
  (O9-Vorschlag; das Pflichtenheft beziffert die Windschwelle nicht) → Karte mit
  Badge `Schlechtwetter`, Warnung und `data-bad-weather="true"`. Dazu ein
  kompakter Kleidungstipp (`clothingTip`).
- **Service Worker:** Open-Meteo-Antworten (nur `/v1/forecast`) werden im Laufzeit-Cache
  gehalten (Stale-While-Revalidate, 3 h, Zeitstempel im separaten Meta-Cache), nicht
  precached. Offline ist auch ein älterer Wetter-Cache möglich; die App-Ebene
  (IndexedDB) bleibt für die 3-h-Frische maßgeblich.
- **UI:** `src/main.js` mountet nach dem Unlock `src/weather/ui.js` in den Safe-Bereich
  (Wetterkarte vor dem Footer). `renderWeatherDay(day)` ist für die Tageskarten der
  Tagesplan-UI wiederverwendbar; `mountWeather(host, days, { service, store, fetchImpl })`
  dient der Integration/Tests. Alle Texte werden über `textContent` gesetzt.
- **Kein API-Key / Fehler:** Typisierte `WeatherError`
  (`NETWORK`/`TIMEOUT`/`HTTP_STATUS`/`INVALID_RESPONSE`). Der Service wirft für
  Netz-/Cache-Probleme nicht, sondern liefert einen Status; die UI zeigt einen
  klaren Zustand. Fehler enthalten keine Geheimnisse (der Client hat keinen Key).
- **Tests:** `tests/weather-forecast.test.js`, `weather-cache.test.js` (inkl. Fake-
  IndexedDB), `weather-service.test.js`, `weather-ui.test.js` (jsdom) und die
  Wetter-Fälle in `service-worker.test.js` (SWR/Offline/Activate). `npm test`:
  76 Tests grün.

## Aufbau

- `index.html` – Einstiegspunkt, Metadaten, Base-Path-Platzhalter `%BASE_URL%`.
- `src/main.js`, `src/styles.css`, `src/sw-registration.js` – App-Schale,
  Key-Gate-Integration und Service-Worker-Registrierung.
- `src/key-gate.js` – Sperrbildschirm, Magic-Link, `history.replaceState`.
- `src/safe-view.js` – Rendern der entschlüsselten Daten (`textContent` nur).
- `src/weather/forecast.js` – key-freie Open-Meteo-URL, Fetch (Timeout/Abbruch),
  Normalisierung der sieben Tagesfelder.
- `src/weather/cache.js` – IndexedDB-Store (mit In-Memory-Fallback) und TTL-Konstante.
- `src/weather/weather.js` – Service (online/cache/offline/fallback/error), Merge mit
  `weatherFallback`, Schlechtwetter-Schwellen, Formate („Stand: …“).
- `src/weather/ui.js` – Wetterleiste/Tageskarten (accessible, kein innerHTML).
- `src/crypto/safe-crypto.js` – PBKDF2/AES-GCM und URL-Hash-Helfer
  (Browser/Node).
- `scripts/encrypt-data.mjs` – CLI für die Verschlüsselung.
- `manifest.webmanifest`, `service-worker.js`, `icons/`, `favicon.svg` – PWA-Statik
  (kommen im Build nach `dist/` Root).
- `public/data/` – verschlüsseltes Datenpaket (`trip.enc.json`, committed);
  Klartext-Buchungsdaten gehören hier nicht hin.
- `config/base.js` – Base-Path-Normalisierung (getestet, ohne Vite).
- `tests/` – Unit-Tests (`encrypt-data.test.js`, `markers.mjs`),
  `plaintext-guard.mjs` und `build-check.mjs` (läuft als Teil von
  `npm run build`). `sensitive-markers.json` ist optional/gitignored und
  enthält lokal die echten Marker; im Repo stehen nur generische Muster.

## Base-Path

Default `/silvester-in-spanien/`, über `PWA_BASE` überschreibbar (`/` für Wurzel/
eigene Domain). Manifest und Service Worker verwenden relative URLs, daher funktionieren
sie ohne Anpassung in jedem Base-Path.

## Service Worker

Network-First mit 3-Sekunden-Timeout, Offline-Fallback aus dem Shell-Cache,
Precache der App-Shell aus dem Vite-Build-Manifest, optionales Precache der
verschlüsselten Datenpakete (`./data/trip.enc.json`,
`./data/sensitive.enc.json`). Die Cache-Version steht in `service-worker.js`
(`CACHE_VERSION`) und muss bei deploy-relevanten Änderungen erhöht werden.