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
  98 Tests grün (76 Wetter + 15 Tagesplan + 7 Styles).

## Tagesplan-UI & Alternativen (Phase 2)

- **Daten:** 7 Tage × 3 Alternativen (21) aus `trip-data.json` (öffentlich, ohne
  PNR/Buchung/Kontakte) via `src/tagesplan/days.js`. Liegt im entschlüsselten
  Paket `days` vor, werden diese verwendet (`resolveDays`), sonst die öffentlichen
  Tage. `sensitive-data.json` bleibt die Quelle für Safe-Daten und enthält keine
  Tagespläne.
- **UI:** `src/tagesplan/tagesplan.js` – Segmented Controls (Feldset + Legend) pro
  Tag, 7-Tag-Navigation, Favorit (lokal), Reminder-Banner (Check-in/Bag-Drop/
  Transfer), iOS-Hinweis (nicht Standalone), Checkliste (11 Punkte) + Fortschritt,
  Notiz (IndexedDB), Taxi-Card (spanischer Text, Fokus-Falle, Esc/Overlay), Wetter-
  leiste mit Schlechtwetter-Hervorhebung, Silvester-Fixpunkt mit als ungeprüft
  markierter 21:00-Uhr (Entscheidung 3b).
- **Schlechtwetter:** Schwellen aus dem Wetter-Modul (Regen ≥ 50 %, Wind ≥ 30 km/h,
  Entscheidung 2a); jede der 21 Alternativen trägt eine konkrete Fallback-Alternative.
- **Design-Entscheidungen:** 2a Schwellen, 3b Uhrzeit ungeprüft, 4a Warn-Tokens
  (`--warn-text`/`--warn-soft`) für AA-Kontrast, 5a keine Karten-Links
  (`MAP_LINKS_ENABLED = false` in `days.js`; mit Flag werden nur https-Ziele gerendert).
- **Speicher:** `src/tagesplan/storage.js` – localStorage für UI-Präferenzen
  (Tag/Option/Favorit/dismissed), IndexedDB für Checkliste/Notiz mit Memory-
  Fallback (Private Mode). Der Tagesplan startet ohne Netzwerk (Wetter fallback).
- **Tests:** `tests/tagesplan.test.js` (jsdom, 15 Tests: 21 Alternativen, Fallbacks,
  Persistenz, Favorit, Checkliste/Notiz, Taxi, Reminder, iOS, Wetter, Silvester,
  04.01, Maps-Flag, Tabs/Tastatur, Offline, entschlüsselte Tage) und
  `tests/tagesplan-styles.test.js` (7 Tests: 44 px, Safe Areas, kein Overflow,
  Breakpoints, Fokus, Warn-Tokens, Taxi-Kontrast).
- **E2E-Layout:** `npm run test:e2e:layout` startet Vite-Dev + headless Chrome
  (CDP) und prüft 375/430/1280: kein Horizontal-Overflow (Document/Body/Elemente),
  Touch-Ziele ≥ 44 px (Checkbox-Ausnahme: Label-Zone), Segment-/Chip-Grid nicht
  beschnitten, Taxi-Card voll im Viewport mit 56 px-Schließen. Harness:
  `tests/e2e/harness.html` + `harness.js` (echt Daten/CSS, Key-Gate außen vor).
- **Build:** `npm run build` inkl. Build-Check (keine Sourcemaps, keine Klartext-
  Buchungsdaten). Insgesamt 98 Unit-Tests grün; E2E separat (Chrome nötig).

## Versorgung & Anreise (Recherche)

- **Daten:** `src/versorgung/versorgung-data.json` – öffentliche Recherche vom
  26.12.2026 aus dem Vault-Notizspiegel. Enthält die Bus-Vorlage (11:55/16:30),
  die Fremdquelle checkmybus (07:15/12:15/17:15, Beispiel 27.12.), rome2rio
  (Beispiel), die sieben Einkaufsorte mit Luftlinie sowie vier offene Prüfpunkte.
  Keine Telefonnummern, keine Buglines, keine verbindlichen Fahrpläne.
- **UI:** `src/versorgung/versorgung.js` – Sektion `#versorgung` direkt nach dem
  Tagesplan. Zwei Tabellen (Anreise, Einkaufen), Warnbanner, Kontextliste,
  externe Portale (`target=_blank`, `rel=noopener noreferrer`), offene Punkte.
  Alles über `textContent`; Status „ungeprüft“ ist Pflicht bestand.
- **Tests:** `tests/versorgung.test.js` (jsdom, 5 Tests: Struktur/2 Tabellen,
  Zeiten/Status, 7 Orte, Link-Härtung, Prüfpunkte).
- **Build:** `npm run build` inkl. Build-Check; `npm test` (122 Tests) und
  `tests/plaintext-guard.mjs` grün.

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
- `src/tagesplan/tagesplan.js` – Tagesplan-UI (7×3, Steuerung, Checkliste, Notiz,
  Reminder, iOS-Hinweis, Taxi-Card, Wetterleiste).
- `src/tagesplan/days.js` – Datenladung (öffentlich/entschlüsselt), Formate,
  `MAP_LINKS_ENABLED`.
- `src/tagesplan/storage.js` – localStorage/IndexedDB/Memory-Stores.
- `src/tagesplan/taxi-card.js` – Taxidialog (Fokus, Esc, Overlay).
- `src/tagesplan/weather-strip.js` – kompakte Wetterzeile pro Tag.
- `src/versorgung/versorgung-data.json` – Recherche zu Anreise/Einkaufen (öffentlich).
- `src/versorgung/versorgung.js` – Versorgungssektion nach dem Tagesplan.
- `tests/e2e/layout.mjs` + `tests/e2e/harness.*` – E2E-Layout 375/430/1280.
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