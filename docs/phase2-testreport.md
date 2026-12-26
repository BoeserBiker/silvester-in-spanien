# Phase 2 – Tests & Geräteprüfung

**Projekt:** Reiseführer-PWA „Silvester in Spanien“ (Alicante / San Pedro del Pinatar)
**Kanban-Karte:** t_74c01473 – Phase 2: Tests & Geräteprüfung
**Stand:** 25.12.2026; Aktualstand 26.12.2026 (Nachlauf §0)
**Erstellt von:** @default (Phase-2-Worker)
**Zieldatei:** `docs/phase2-testreport.md` (in `7120cff` versioniert; Abschluss-Nachlauf 26.12.2026 als separater Doku-Commit, nur diese Notiz)

> **Lesehinweis:** Diese Notiz trennt **Pass**, **Fail** und **Offen/Teilweise**. Ein Pass steht nur, wenn ein konkreter Beleg (Smoke-Log, Unit-Test, Build/Guard, Design-Review oder Code-Check) vorliegt. Manuelle Prüfungen auf echten iPhones wurden vom Worker nicht durchgeführt und sind als offen markiert. Es werden keine Zugangsdaten, Keys oder Klartext-Buchungsdaten ausgegeben.

---

## 0. Stand 26.12.2026 – Nachlauf (aktueller Build)

> Der Nachlauf ergänzt den historischen Abschnitt; die Pass-/Fail-/Offen-Ergebnisse in den Abschnitten 1–7 bleiben unverändert. Er ist kein Ersatz für frühere Läufe, sondern der aktuelle Stand.

- App-Build `27b5f9e` (`fix(tagesplan): Kartenvorschau am Ende der Beschreibung`); Live `https://boeserbiker.github.io/silvester-in-spanien/` lädt `assets/index-C8wUZPRf.js`; CI-Run `51872282977` success.
- `npm test`: **117 Tests, 117 pass, 0 fail** (Exit 0). `npm run build`, `npm run verify`, `npm run guard:plaintext`: Exit 0; Klartext-Guard ok.
- Smoke Lauf 9 (aktueller Build): **95/95 Pass, 0 Fail, 0 page/console errors** (Lauf 8 95/95 auf `7d124b2`; Lauf 9 nach D-17/D-18).
- Kartenvorschau aktuell: `map-check-current.mjs` auf `web/dist` + Testfixture/Testschlüssel: **63/63** Kombinationen (375/430/1280 × 21 Tag/Option) sauber; max. 2 `.tp-map` je Kombination, 78 Map-Previews gesamt; Cold-Offline 2 Fallbacks, 0 iframe/ready; Overflow 0 px; kein `[object HTML…]`-Text.
- Abgrenzung: Der frühere Panel-Check 63/63 (`map-check-prod.mjs`, Lauf 8) gilt für `000d477` mit Kartenvorschau im linken Panel. Ab `5f33283`/`27b5f9e` steht die Kartenvorschau am Ende der Beschreibung; der alte Check ist dort nicht direkt übertragbar. Der neue Check oben deckt den aktuellen Build ab.
- Manuelle Geräteprüfung iPhone 12 mini / 16 Plus: weiterhin offen (Checkliste in §7/„Offen“); der Worker kann echte iPhones nicht bedienen.
- Keine Secrets, Keys oder Klartext-Buchungsdaten in dieser Notiz.

---

## 1. Ziel, Scope und Abgrenzung

**Ziel:** Phase-2-Anforderungen 3.1–3.5/5.1 mit nachweisbarem Evidence prüfen, Defekte und offene Punkte loggen und ein Reviewpaket für Jörg liefern.

**Scope dieser Prüfung:**
- Playwright/Desktop-Smoke (headless Chromium, Viewports 1280/430/375) gegen den aktuellen Build.
- Unit-Tests, Build/Build-Check und Plaintext-Guard.
- Manuelle Geräteprüfung iPhone 12 mini / 16 Plus (Safari/Standalone) als **Checkliste für Jörg/Hardware** – vom Worker nicht ausgeführt.
- Key-Gate, Taxi-Card, Wetter offline, Install-Hinweis, Accessibility/Responsive.

**Abgrenzung:**
- Die manuellen Geräte-Checks sind nicht im Smoke enthalten; ein headless-Lauf ersetzt keine echte iOS-/Standalone-Prüfung.
- Der Smoke nutzt einen lokalen Testfixture und einen kontrollierten Wetter-Mock. Der Mock-Mapping-Zwischenfall ist in D-02/D-14 dokumentiert und durch den Harness-Fix 2a geschlossen (Lauf 8: badCount=2, ROUTE_HIT=1, 0 page/console errors); die produktiven Wetterdaten werden nicht als Smoke-Evidence ausgegeben.
- `design/` und `docs/` sind in `7120cff` versioniert; der Abschluss-Nachlauf committet nur diesen Bericht. Der verschlüsselte Datenbestand `web/public/data/trip.enc.json` wird nur referenziert, nicht exponiert.

**Belege/Quellen:**
- Smoke: `node smoke.mjs` (Playwright, `chromium_headless_shell`), Build aus `web/dist`, lokaler Server `http://127.0.0.1:4180/silvester-in-spanien/` (Lauf 8; vorher 4173).
- Unit: `npm test` → **98 Tests, 98 pass, 0 fail** (Exit 0).
- Build: `npm run build` → Exit 0; „Build ok: Base /silvester-in-spanien/, 14 Dateien in dist/ ohne Sourcemaps und ohne Klartext-Buchungsdaten.“
- Guard: `npm run guard:plaintext` → Exit 0; „Klartext-Guard ok: 65 versionierte Dateien geprüft, keine Klartext-Buchungsdaten, trip.enc.json vorhanden.“ (Lauf 8; vorher 57).
- Vorgänger-Handoffs: `e83f2fe` (Verschlüsselung/Key-Gate/Guard, CI 51809124890), `032ada0` (Tagesplan, CI 51816206422), `8576c8f` (Wetter, CI 51810880429). Die CI-Runs sind laut Vorgänger-Handoff grün; der Smoke selbst prüft keine CI.

---

## 2. Ergebnis in Kürze

**Smoke: Lauf 8 final (nach Harness-Fix 2a, 25.12.2026): 95 Checks – 95 Pass, 0 Fail, 0 pageErrors, 0 consoleErrors. Lauf 7 (Vorher, nach D-17-/Harness-Fix): 94 Checks – 92 Pass, 2 Fail (2a), 1 consoleError; Lauf 6: 91 Pass, 3 Fail. D-17 ist erledigt; D-18 (Cold-Fallback-Status) ist nach Harness-Fix und eigenem Kaltstart-E2E erledigt (12a, kein Produkt-Change). Die beiden 2a-Fails (`weather-online-status` fallback, `weather-bad-count` badCount=0) waren der Wetter-Harness, nicht das Produkt: Der Service Worker bediente die API-Antwort im Runtime-Cache, sodass `page.route` nicht traf (0 Intercepts) und der Mock nicht angewendet wurde; die App zeigte den Bundled-Default `18/7`. Harness-Fix 2a: SW-Bypass in den Wetter-Kontexten, IndexedDB-Seed für SW-Kontexte, ungültige (aber erfolgreiche) API-Antwort im Cold-Fallback, Mock-Daten auf die Reisetage 29.12–04.01. Lauf 8: `weather-online-status` online, `weather-mock-active` ROUTE_HIT=1, `weather-bad-count` badCount=2, Cold-Fallback `fallback`/7 Karten/`Stand: —`, Offline `cached` + Zeitstempel; zwei Läufe reproduzierbar 95/95, 0/0. Kein Produkt-Change für 2a; Build/Guard/Unit grün, CI 51832702685 (7d124b2) grün.**

| Gruppe | Checks | Pass | Fail |
|---|---:|---:|---:|
| Key-Gate | 14 | 14 | 0 |
| Layout (1280/430/375, inkl. späte Tagesplan-Ziele) | 22 | 22 | 0 |
| Offline (Safe/Taxi/Wetter/Overflow) | 9 | 9 | 0 |
| 3.1/5.1 Install-Hinweis | 5 | 5 | 0 |
| 5.1/5.2 A11y/Tastatur/SW | 9 | 9 | 0 |
| 3.1 Cockpit/Taxi/Safe-View | 6 | 6 | 0 |
| 3.2 Wetter | 13 | 13 | 0 |
| 3.3 Tagesplan (21 Optionen/Fallbacks/Struktur) | 4 | 4 | 0 |
| 3.4/5a Karten-Links (inkl. späte Tagesplan-Prüfung) | 3 | 3 | 0 |
| 3.5 Checkliste/Notiz/Fortschritt | 5 | 5 | 0 |
| Taxi-Dialog (375/430) | 4 | 4 | 0 |
| 3b 21:00 (nicht Teil der Prüfung) | 1 | 1* | 0 |
| **Gesamt** | **95** | **95** | **0** |

\* Der Check `content-hour21` ist ausdrücklich „nicht Teil dieser Prüfung“; er belegt **nicht** die 21:00-Uhr. Lauf 6 zeigt `21:00 im Text: false`; die 21:00-Uhr bleibt Daten-/Dokumentationsoffen (D-05/D-15), die UI-Anzeige ist nicht ausgeführt (Entscheidung 4a: nicht anzeigen).

**Status der frühen Smoke-Fails (Lauf 6 / Lauf 7):**
1. **D-02 – `weather-bad-count` (Testharness) — erledigt durch Harness-Fix 2a (Lauf 8):** Der erwartete Mock (2 von 7 Schlechtwetter-Tagen) wurde nicht angewendet (`badCount=0`, 0 Intercepts, Anzeige Bundled-Default `18/7`); die Ursache war der Service Worker, der die API-Antwort im Runtime-Cache bediente und `page.route` umging (D-14), nicht die Produktlogik. Mit SW-Bypass/IDB-Seed und Mock auf den Reisetagen 29.12–04.01 liefert Lauf 8 `badCount=2`, `ROUTE_HIT=1`, Status `online`; der Vorgänger-E2E bei 375 px bestätigt 3 hervorgehobene Tage. 2a/13a umgesetzt/verifiziert; 2b/13b ist nicht gewählt. Kein Produktfehler behauptet.
2. **D-18 – `weather-fallback-status` (3.2/Verhalten, mittel) – erledigt (12a, kein Produkt-Change):** Lauf 6 zeigt für frischen Kontext/API-Abbruch/kein Cache `status=online` mit Bundled-Default (`18/7`, 0 bad) statt `fallback`/`offline-cache`; der Offline-Cache-Fall nach Cache-Clear zeigt `cached`. Ursache war der Service-Worker-Runtime-Cache im Harness, nicht die Produktlogik: Nach Harness-Fix (SW-Registrierung blockieren, Reload, Caches/IDB leeren) und eigenem Kaltstart-E2E (frisches Chrome-Profil, SW blockiert, API abgebrochen, IDB geleert) liefert der Service `status=fallback`/Quelle `weatherFallback`/7 Karten/`Stand: —`; ein abgelaufener Cache ergibt `offline-cache` mit `fetchedAt`/Quelle `Cache (offline)`; nach Cache-Clear `fallback` (nicht `cached`). Lauf 8 (Cold-Fallback mit ungültiger API-Antwort, SW blockiert): `fallback`/7 Karten/`Stand: —`. Unit 98/98, Build/Guard grün. 2a ist mit Lauf 8 geschlossen.
3. **D-17 – erledigt (Lauf 7):** Die 2 externen Google-Maps-Links „Karte öffnen“ (Hotel Lodomar, Restaurante Casa el Huertano; 94×44, `target="_blank"`) sind aus dem Standard-Tagesplan entfernt (`MAP_LINKS_ENABLED = false`, Entscheidung 3b/5a). Der Override `mapLinks: true` bleibt für Tests/Freigaben und behält den 94×44-Target. Lauf 7: `content-no-map-links-late` PASS (`[]`), `layout-touch-targets-tagesplan` PASS; der frühere `content-no-map-links` war ein false negative. Die 11a-Empfehlung (Links entfernen/internen Map-View ersetzen) ist umgesetzt; 11b/11c sind nicht gewählt.

**Lauf 7 final (Vorher): 94 Checks, 92 Pass, 2 Fail, 0 pageErrors, 1 consoleError.** Die zwei Fails waren der Wetter-Harness 2a: `weather-online-status` (fallback) und `weather-bad-count` (badCount=0) — Mock/Intercept-Simulation (D-02/D-14), kein Produktbefund. D-18 war durch den Harness-Fix und den Kaltstart-E2E erledigt; die Offline-Varianten waren grün. Der Klartext-Guard, die Unit-Tests (98/98) und der Build waren grün; CI-Run 51832702685 (Commit 7d124b2) build/deploy grün. Die D-17-Follow-up-Karte war erledigt; der 2a-Follow-up t_82b2c870 ist mit Lauf 8 geschlossen.

**Lauf 8 final (nach Harness-Fix 2a, 25.12., dieser Lauf): 95 Checks, 95 Pass, 0 Fail, 0 pageErrors, 0 consoleErrors.** Zwei Läufe reproduzierbar (`/tmp/s4vj-run27.log`, `/tmp/s4vj-run28.log`, `/tmp/s4vj-smoke.json` 95/95). Ursache der beiden 2a-Fails war der Harness: Der Service Worker bediente die API-Antwort im Runtime-Cache; `route.abort()`/Mock-Requests traten nicht an (Log `req|done:?` statt `fail`), deshalb zeigten Cold-Start und Online-Pfad `online`/Bundled-Default. Fix: SW in den Wetter-Kontexten blockieren, für SW-Kontexte den Wetter-Cache per IndexedDB-Seed auf den Mock setzen, im Cold-Fallback eine ungültige (aber erfolgreiche) API-Antwort statt `abort` (kein `net::ERR_FAILED`-Console-Error), Mock-Daten auf die Reisetagen 29.12–04.01 und die Sonnenauf/-untergangs-Daten korrigiert. Ergebnis: `weather-online-status` online, `weather-mock-active` ROUTE_HIT=1, `weather-bad-count` badCount=2, Offline `cached` + Zeitstempel, Cold-Fallback `fallback`/7 Karten/`Stand: —`. Der SW-Runtime-Cache ist über den Kaltstart-E2E abgedeckt; der Smoke prüft den Online-Pfad mit SW-Bypass und den App-Cache (IndexedDB) im Offline-Fall. Produktcode für 2a/12a wurde nicht geändert: Der Service liefert bei Netzwerkefehler/keinem Cache bereits `fallback` (Unit 98/98); der beobachtete `online` war der SW-Cache, nicht die Logik. Build/Guard/Unit grün, CI 51832702685 (7d124b2) grün.

**Lauf 7 final (Detail, Vorher): 94 Checks, 92 Pass, 2 Fail.** Ursache ist der Harness, nicht das Produkt: Im Cold-Start antwortete ein Service Worker aus dem Runtime-Cache mit API-Daten; der `route.abort()` auf `https://api.open-meteo.com/**` trat nicht mehr an (Log: `req|done:?` statt `fail`), deshalb zeigte der Cold-Start `online` mit 18/7. Fix im Harness: Service-Worker-Registrierung blockieren, Caches/IDB leeren, erneut laden. Danach: `status=fallback`, `source=Fallback aus den Reisedaten`, 7 Karten, `17/7` (DOM-Dump `COLD_ELS`); die vier bisherigen Offline-Varianten-Checks sind damit grün. Der Online-Pfad (Mock) war im Harness nicht interceptierbar → `weather-online-status` (fallback) und `weather-bad-count` (badCount=0) waren der Harness-Offenpunkt 2a; mit SW-Bypass/IDB-Seed ist er in Lauf 8 geschlossen (95/95). Produktcode für 12a wurde nicht geändert: Der Service liefert bei Netzwerkefehler ohne Cache bereits `fallback` (Unit-Tests 98/98, inkl. `status=fallback` bei Fehler); der beobachtete `online` war der SW-Cache, nicht die Logik. **Ergänzender Kaltstart-E2E (eigenständig, frisches Chrome-Profil, SW blockiert, API abgebrochen, IDB geleert):** Cold → `fallback`/7 Karten/`Stand: —`/Quelle `Fallback aus den Reisedaten`; abgelaufener Cache → `offline-cache`/7 Karten/`Stand: heute, 08:00 Uhr`/`fetchedAt=2026-12-25T08:00:00+01:00`/Quelle `Cache (offline)`; nach Cache-Clear → `fallback` (nicht `cached`). Alle Checks grün.

**Manuelle Geräteprüfung:** Offen. Der Worker kann keine echten iPhones bedienen. Die Checkliste ist in Abschnitt 6 aufgebaut; die frühere Abnahme `t_52841d0b` (25.12. 13:14, Desktop/iPhone 12 mini/iPhone 16 Plus) betraf den Stand **vor** den Tagesplan-/Wetter-Features. Eine frische Geräteprüfung für den aktuellen Build ist erforderlich (Review-Option 5a).

**Anforderungsmatrix:** Abschnitt 4. Kernanforderungen sind überwiegend Pass; 3.2 ist nach Lauf 8 grün (95/95, 0/0) — die zwei frühen Fails waren Harness (D-02/D-14: Der Service Worker bediente die API außerhalb von `page.route`), und sind durch SW-Bypass/IDB-Seed geschlossen; D-18 ist erledigt (12a, kein Produkt-Change, Kaltstart-E2E grün); 3.4/5a ist nach Lauf 7 grün (keine Maps-Links; D-17 erledigt); die Kartenvorschau ist danach als interne OSM-Embed-Ansicht umgesetzt (t_0a0ba7f1, 26.12.) – weiterhin ohne externe Links (3b/5a), 21:00/3b ist durch 4a als „nicht anzeigen“ umgesetzt (Lauf 6 `content-hour21` false), die manuellen Geräte-Checks sind offen. Keine Anforderung wird ohne Beleg als Pass geführt.

---

## 3. Testumgebung und Durchführung

| Punkt | Wert/Beleg |
|---|---|
| Build | `npm run build` Exit 0; 14 Dateien in `dist/`, keine Sourcemaps, keine Klartext-Buchungsdaten |
| Unit | `npm test` Exit 0; 98 Tests, 98 pass, 0 fail |
| Guard | `npm run guard:plaintext` Exit 0; 65 versionierte Dateien geprüft, keine Klartext-Buchungsdaten |
| Smoke | Lauf 8 final (nach Harness-Fix 2a): 95 Checks, 95 Pass, 0 Fail, 0 pageErrors, 0 consoleErrors; zwei Läufe (`/tmp/s4vj-run27.log`, `/tmp/s4vj-run28.log`), JSON `/tmp/s4vj-smoke.json` 95/95. Lauf 7 (Vorher): 94/92/2 (2a), 1 consoleError; Lauf 6: 91/3. Historisch `/tmp/s4vj-smoke-run7.log` (90/4) und `/tmp/s4vj-smoke-run6.log` (91/3); Verify-Logs `/tmp/s4vj-verify-d17.log`, `/tmp/s4vj-verify-d18.log`. Harness: `smoke.mjs` im Scratch-Tools; Root Cause D-14 = SW bediente die API außerhalb von `page.route` (0 Intercepts); Fix = SW-Bypass/IDB-Seed/ungültige API-Antwort im Cold-Fallback, Mock auf 29.12–04.01. |
| Browser | Playwright Chromium headless (`chromium_headless_shell`), Viewports 1280/430/375 |
| Server | Lokaler statischer Server `http://127.0.0.1:4180/silvester-in-spanien/` mit `Cache-Control: no-store` (Lauf 8; vorher 4173) |
| Testdaten | Lokaler Testfixture/Testschlüssel im Scratch-Ordner; nicht in Karte/Repo/Notiz |
| Commits | `e83f2fe`, `032ada0`, `8576c8f` (Vorgänger-Handoffs), `7d124b2` (D-17, gepusht), `7120cff` (D-18/Report, gepusht) |
| CI | 51809124890, 51816206422, 51810880429 (Vorgänger-Handoff, grün), 51832702685 (D-17/7d124b2, build+deploy grün) |
| Working Tree | `main`; HEAD `7120cff` (D-18/Report) und `7d124b2` (D-17) gepusht; lokal geändert ist nur dieser Report (kein Commit). Kein Produkt-Change für 2a/12a; der Harness-Fix 2a liegt extern im Scratch-Tools (`smoke.mjs`), nicht im Produkt-Repo. |

**Wichtige Einschränkung:** Der Smoke ist ein Desktop-/Headless-Test. Er kann physisches iOS, Standalone, Notch/Safe-Areas, echte Touch-Geste, VoiceOver/TalkBack und die ITP-7-Tage-Persistenz nicht prüfen. Diese Punkte sind im Report als offen geführt, nicht als Pass.

---

## 4. Anforderungsmatrix 3.1–3.5/5.1

**Bewertungsschlüssel:** Pass = mit Beleg nachgewiesen; Fail = Smoke-Test negativ/Defekt; Offen = nicht im Smoke/Worker geprüft, nicht implementiert oder Design-/Gerätethema; Teilweise = Kern pass, ein Teil offen (im Text benannt).

### 3.1 Reise-Cockpit, Live-Begleitung, Taxi-Card

| Anforderung | Status | Beleg / offener Teil |
|---|---|---|
| Safe-Bereich nach Schlüssel (Flugdaten, Buchungscodes, Check-in/out, Notfallkontakte) | **Teilweise** | 11/11 Smoke für Cockpit/Taxi/Safe/Install; Safe-View 7 Karten, Offline-Inhalt 5563 Zeichen, Key nicht in URL/DOM und localStorage/sessionStorage leer (Smoke); IndexedDB nicht direkt gescannt (D-03). **Notfallkontakte-Nummern** nicht im Smoke geprüft (Design-Review O-03 offen). |
| 1-Klick-Vollbild-Taxi-Card mit spanischem Text | **Pass** | `content-taxi` (Ziel/Adresse, keine Aktionen/Links), `offline-taxi-text` (142 Zeichen), `taxi-dialog-375/430` (passt, Fokus/Close). |
| Live-Reminder: Ryanair Check-in/Bag-Drop/Transfer/Silvester/Feiertage | **Pass** | `content-reminder` (Inhalt) und `content-reminder-close` (schließt). |
| Vollbild-Taxi-Card „optimiert für 12 mini & 16 Plus“ | **Pass (Layout)** | `layout-iPhone 375/430-*`, `taxi-dialog-375/430`; Touch-Targets/Overflow grün. Manuelle Geräteprüfung **offen** (D-12). |
| Install-Hinweis (Browser/Standalone) | **Pass** | 5 Install-Checks: sichtbar im Browser, kein Standalone-Behauptung, schließbar, nach Reload geschlossen, in Standalone nicht sichtbar. |
| Key-Gate/Magic-Link/Offline-Entsperrung | **Pass** | 14 Key-Gate-Checks; Code-Check `web/key-gate.js` ohne Storage-API; Magic-Link, kein Key in URL/DOM, Offline-Safe-View. **Harness-Label-Lücke** D-03 (IndexedDB nicht direkt gescannt). |

### 3.2 Tages-Wetter

| Anforderung | Status | Beleg / offener Teil |
|---|---|---|
| Pro Reisetag: Icon, Max/Min °C, Regen %, Wind km/h, Sonnenauf/-untergang, Kleidungstipp | **Pass** | Lauf 8: `weather-temp-labels` PASS (Labels `Max 14 ° / Min 3 °` aus dem Mock), `weather-fields` PASS, `weather-7-cards` PASS, `weather-mock-active` (ROUTE_HIT=1), `weather-bad-count` PASS (`badCount=2`); Mock auf den Reisetagen 29.12–04.01. Der Vorgänger-E2E bestätigt 7 Karten/3 bad days bei 375 (Schwellen/UI); die vollständige Werteprüfung ist im Smoke jetzt über den Mock abgedeckt. |
| Tipp „Mild & sonnig – abends Jacke mitnehmen“ | **Pass** | `weather-fields` (Felder/Tipp); `weather-offline-*` (Fallback/Tipp). |
| Schlechtwetter-Hervorhebung bei Regen ≥ 50 % oder starkem Wind | **Pass** | Lauf 8: `weather-bad-count` PASS (`badCount=2`; Mock-Tage 30.12/31.12 mit 65 %/42 km/h und 55 %/35 km/h), `weather-mock-active` ROUTE_HIT=1. Prior-E2E bei 375 bestätigt 3 hervorgehobene Tage; die Schwelle 50 %/30 km/h ist im Code/README dokumentiert. Kein Produktfehler durch den Smoke. |
| Offline-Cache mit Zeitstempel „Stand: …“ | **Pass** | `offline-weather-not-error/state/timestamp`, `weather-offline-*`: Status `cached`, Quelle `Cache`, Zeitstempel/Fallback. |
| Cold-Fallback (frischer Kontext, API ungültig/abgebrochen, kein Cache) | **Pass (erledigt, 12a/kein Produkt-Change)** | Lauf 6: `weather-fallback-status` FAIL (`status=online`, Bundled-Default `18/7`, 0 bad) war der SW-Runtime-Cache im Harness. Nach Harness-Fix (SW blockiert, Reload, Caches/IDB geleert) und eigenem Kaltstart-E2E: `status=fallback`, 7 Karten, Quelle `weatherFallback`, `Stand: —`; abgelaufener Cache → `offline-cache` mit `fetchedAt`/Quelle `Cache (offline)`; nach Cache-Clear → `fallback` (nicht `cached`). Lauf 8 (SW blockiert, ungültige API-Antwort): `fallback`/7 Karten/`Stand: —`, 0 page/console errors. Unit 98/98, Build/Guard grün. 2a ist mit Lauf 8 geschlossen. |
| Open-Meteo-URL ohne Key | **Pass (Code/README)** | `src/weather/forecast.js`: `FORECAST_DAYS = 16`, `buildForecastUrl` ohne Key, sieben Felder; Vorgänger `t_732ce4f5` (76 Tests/E2E). Der Smoke prüft den Live-Status, nicht die URL-Parameter. |

### 3.3 Tagesplanung mit 3 Alternativen

| Anforderung | Status | Beleg / offener Teil |
|---|---|---|
| Segmented Control 3 gleich breit, Favorit lokal | **Pass (Layout) / Favorit per Unit-Tests** | `layout-*-segmented-equal` (3 gleich breite Segmente bei 1280/430/375); `content-options-21/7-days`; Favorit/Reminder/Checkliste/Notiz per 15 Tagesplan-Unit-Tests (Vorgänger, 98/98 insgesamt). Der Smoke prüft die 21 Optionen, nicht den Favorit-Zustand separat. |
| Pflichtstruktur: Titel, Vormittag, Nachmittag, Abend, Schlechtwetter-Alternative | **Pass** | `content-option-structure`: 21/21 Titel/Summary/Morning/Afternoon/Evening/Fallback; `content-options-21` n=21, 7 Tage × 3; `content-fallbacks-21` fallback=21. |
| Silvester-Fixpunkt 8er-Party in allen 3 Optionen; 21:00 nicht anzeigen (4a) | **Pass (4a: nicht angezeigt) / Daten offen** | 21 Optionen/7 Tage/Fallbacks passen; `content-hour21` PASS (`21:00 im Text: false`, Lauf 6). Die 8er-Party als Fixpunkt ist Daten/Code; der Datensatz enthält `evening` 21:00 (3 Treffer), die UI zeigt die Uhrzeit nicht (4a). Design-Review F-03. |
| Umschalten über alle 7 Tage / 21 Optionen | **Pass** | `content-options-7-days` (dayChips=7, optionItems=3, n=21), `content-options-21` (perDay 3/7 Tage), `content-option-structure` (7 Tage/21). |
| Schlechtwetter-Fallback in jeder Alternative | **Pass** | `content-fallbacks-21` (fallback=21/n=21), `content-option-structure` (fallback=21). |

### 3.4 POIs, Fahrradverleih, Restaurants

| Anforderung | Status | Beleg / offener Teil |
|---|---|---|
| Badge „≤ 3 km“ für Gehdistanzen | **Pass (Design/Code)** | Design-Review F-06: für alle 4 Verleihe und 6 Restaurants ergänzt. Der Smoke prüft keine Karten-Links und keine Badges; die Abgleich-Prüfung ist der Design-Review/Code, nicht der Smoke. |
| Fahrradverleih mit Preis/WhatsApp | **Pass (Design/Code)** | Design-Review 3.4/Screen 08 (Mar Menor: Preis, WhatsApp); nicht im Smoke. |
| Restaurants mit Öffnungs-Hinweisen 31.12./01.01. | **Pass (Design/Code)** | Design-Review 3.4: La Terracica offen, Venezuela ungeprüft, Angru geschlossen; nicht im Smoke. |
| `mapsUrl`-Deep-Link und Koordinaten je POI | **Pass (5a/keine Links, Lauf 7) + interne OSM-Vorschau (t_0a0ba7f1, 26.12.; keine externen Links, Override `mapLinks:true`)** | 3b/5a: Standard-Tagesplan ohne Karten-Links; Lauf 7 `content-no-map-links-late` PASS (`[]`), `layout-touch-targets-tagesplan` PASS. `mapsUrl`/Koordinaten bleiben nicht implementiert (Open). Der frühere `content-no-map-links` war ein false negative; die späte Prüfung ist jetzt grün. Design-Review F-07 offen; 11a umgesetzt (Commit 7d124b2). |
| Adressen nicht belegter Lokale | **Offen (Design)** | Design-Review: „Adresse ungeprüft“ für Casa el Huertano, Vista del Mar, El Rubio; nicht im Smoke. |

### 3.5 Checklisten & Notizen

| Anforderung | Status | Beleg / offener Teil |
|---|---|---|
| Vor Abreise (Check-in, Bordkarten, Parkplatz, Rückflug-Transfer, Spa-Zeiten, Fahrräder) | **Pass (Design/Code)** | `content-checklist-count` 11, `content-progress-0/3`, `content-checklist-persist`; Design-Review 3.5/F-05 (Spa-Reservierung ergänzt). Der Smoke prüft Anzahl/Fortschritt/Persistenz, nicht jeden Checklistentext. |
| Koffer & Kleidung (Badezeug, Zwiebellook/Jacke/Schal, bequeme Schuhe, rote Unterwäsche) | **Pass (Design/Code)** | Design-Review 3.5/F-05 (fehlende Punkte ergänzt); Smoke 11 Punkte/Fortschritt/Persistenz. |
| Vor Ort (12 Uvas & Cava) | **Pass (Design/Code)** | Design-Review 3.5; Smoke 11 Punkte/Fortschritt/Persistenz. |
| Notiz- & Treffpunkt-Feld | **Pass (Notiz) / Offen (Treffpunkt)** | `content-note-persist` (Text bleibt nach Reload); Design-Review 3.5 (Textarea ≥ 96 px, Fokus-Ring). Das Treffpunkt-Feld ist nicht im Smoke geprüft; Design-Review/Code nötig. |
| Abhakbar, lokal gespeichert | **Pass** | `content-checklist-persist` (3 Haken nach Reload), `content-note-persist`; IndexedDB/Store mit Memory-Fallback im Code/README. |

### 5.1 Responsive & Zielgeräte

| Anforderung | Status | Beleg / offener Teil |
|---|---|---|
| 375 px ohne horizontales Scrollen, Texte nicht abgeschnitten, keine Überlappungen | **Pass (Overflow) / Teilweise (Text/Abschnitt)** | `layout-iPhone 375-no-overflow`, `layout-iPhone 430/1280-no-overflow`, Karten/Taxi/Target-Checks; Design-Review 5.1 ✅/Screenshots. Der Smoke misst den horizontalen Overflow/Touch-Targets, aber keine Textabschnitte/Überlappungen explizit; manuelle Sichtprüfung offen (D-12). |
| 3 Segmente nebeneinander ohne Overflow | **Pass** | `layout-*-segmented-equal`: 3 Segmente gleich breit, 44 px hoch, bei 1280/430/375. |
| Safe Areas `env(safe-area-inset-*)` für Notch/Home-Indicator | **Offen** | Code/README: Variablen im Body; Smoke nur 0-px-Fallback. Design-Review F-15: kein iOS-Gerät. Manuelle Prüfung offen (D-07/D-12). |
| Touch-Ziele ≥ 44 × 44 px | **Pass** | Lauf 7: `layout-*-touch-targets` PASS; Standard ohne Tagesplan-Link-Ziele (leere Liste, Check grün); Override `mapLinks: true` behält den 94×44-Target (`min-height: 44px`), `layout-touch-targets-tagesplan` PASS. Der frühere `94×28` aus Lauf 5 ist mit dem aktuellen Build nicht reproduziert. `taxi-dialog-375/430` Close-Fokus. |
| 430 px: Breite nutzen, ergonomische Bottom-Navigation | **Teilweise** | `layout-iPhone 430-*`: Breite/Karten/Taxi/Tabs/Weather/Touch grün. Bottom-Navigation ist nach Design-Review F-14 statisch am Ende, nicht fixiert; ergonomische Daumenbedienung nicht im Smoke geprüft (D-08). |
| Desktop ≥ 1280 px, max. 1100 px zentriert oder 2-Spalten | **Pass** | `layout-Desktop 1280-*`: kein Overflow, 7 Karten, Taxi-Trigger, 3 Segmente, 7 Tabs, 7 Wetterkarten, Touch-Targets; Design-Review F-02 behoben. |
| Volle Maus-/Tastaturbedienung, Focus-States, Enter im Key-Gate | **Pass (Tastatur/A11y) / Offen (Hover)** | `keyboard-gate-error`, `keyboard-focus-visible` (3 px Ring), `keyboard-tabs-reachable`, `keyboard-tab-activates`, `keyboard-radio-arrow`, `a11y-axe-violations` (0 critical/serious), `a11y-safe-visible`. Hover-Zustände fehlen nach F-16 (D-09); der Smoke prüft keinen Hover. |
| Manuelle iPhone 12 mini/16 Plus (Safari/Standalone) | **Offen** | Nicht vom Worker durchgeführt; Checkliste in Abschnitt 6. Frühere Abnahme `t_52841d0b` vor den neuen Features; Nachbesserung `t_32b20cdc`. |

### 5.2/Key-Gate/Service Worker (Kontext)

| Anforderung | Status | Beleg / offener Teil |
|---|---|---|
| Service Worker aktiv/Offline | **Pass (Smoke/Offline)** | `sw-supported-active` (SW aktiv/Controller), 9 Offline-Checks (Safe-View 7 Karten/Inhalt, Taxi-Text/Esc, Wetter `cached`, kein Overflow). SW-Runtime-Cache/SWR und 76 Wetter-Unit-Tests laut Vorgänger `t_732ce4f5`; der Smoke prüft SW-Aktivität/Offline-Verhalten, nicht jede Cache-Version. Für die Wetter-Checks setzt der Harness den SW in den Online-Kontexten blockiert (Mock via `page.route`) und in SW-Kontexten den Wetter-Cache per IndexedDB-Seed; der SW-Runtime-Cache ist über den Kaltstart-E2E abgedeckt. |
| Key-Gate ohne Key in Storage/URL/DOM | **Pass (Smoke) / Harness-Label D-03** | 14 Key-Gate-Checks: Gate sichtbar, falscher Schlüssel/Fehler, korrekter Schlüssel/Safe-View, Magic-Link, Hash-Entfernung, kein Key in URL/DOM, `gate-no-key-storage` (localStorage/sessionStorage leer). Code-Check: `web/key-gate.js` keine Storage-API. **IndexedDB wird nicht direkt gescannt**; der Testlabel überclaims das. Der Key wird nicht persistiert; der entschlüsselte Klartext liegt in IndexedDB (by design). |

---

## 5. Defekte und offene Punkte

| ID | Art | Befund | Beleg/Status | Empfehlung/Offen |
|---|---|---|---|---|
| D-01 | Erledigt (UI) | Explizite Min/Max-Beschriftung ist vorhanden; Wetter zeigt `Max 18 ° / Min 7 °`. | Lauf 6 `weather-temp-labels` PASS; `weather-fields` PASS. | Kein offener Punkt; die frühere Label-Lücke ist mit dem aktuellen Build nicht reproduziert. |
| D-02 | Erledigt (Harness-Fix 2a) | Wetter-Mock nicht angewendet; 0 Intercepts/`badCount=0`/Bundled-Default `18/7`. Ursache: Der SW bediente die API im Runtime-Cache und umging `page.route` (D-14). | Lauf 8: `weather-mock-active` ROUTE_HIT=1, `weather-bad-count` `badCount=2`, `weather-online-status` online; Vorgänger-E2E 375: 3 hervorgehobene Tage. | 2a/13a umgesetzt/verifiziert; 2b/13b nicht gewählt. Kein Produktfehler; Harness-Fix extern im Scratch-Tools. |
| D-03 | Testharness-Label | `gate-no-key-storage` labelt IndexedDB, scannt aber nur localStorage/sessionStorage (`scanAllStorageNoIDB`). | Smoke-Label/Lücke; Code-Check `web/key-gate.js` ohne Storage-API. | Label/Scan korrigieren; Key-Gate-Code-Check trägt die Aussage. Kein Produktfehler. |
| D-04 | Offen (Design) | Notfallkontakte-Nummern nicht im Smoke/verifiziert; Design O-03. | Safe-View enthält „Notfall“ (5563 Zeichen), aber keine Nummernprüfung. | Nummern prüfen/füllen oder als nicht verfügbar dokumentieren. |
| D-05 | Erledigt (4a) | 21:00 nicht im UI-Text; der Datensatz enthält `evening` 21:00 (3 Treffer); UI-Anzeige nicht ausgeführt. | `content-hour21` PASS (`21:00 im Text: false`, Lauf 6); Design F-03. | 4a umgesetzt (nicht anzeigen); 4b/4c nur falls die Anzeige später gewünscht ist. |
| D-06 | 5a erledigt (Lauf 7) + Kartenvorschau umgesetzt (t_0a0ba7f1, 26.12.) | Interne OSM-Embed-Ansicht je Orte-Eintrag; keine Standard-Maps-Links (D-17 erledigt), Override `mapLinks:true` bleibt. | `MAP_LINKS_ENABLED = false` gilt für POI-Daten und Standard-Badges; `content-no-map-links-late` PASS (Lauf 7, `[]`). | 3b/5a beibehalten; D-17-Fix/Entscheidung 11 erledigt (7d124b2); mapsUrl weiter Open. |
| D-07 | Offen (Gerät) | Safe Areas/Notch/Home-Indicator nur 0-px-Fallback; kein echtes iPhone. | Design F-15; Smoke `layout-*`-Overflow/Target nur headless. | 6a Gerätetest (mit 5a) oder 6b 0-px-Fallback mit Risiko akzeptieren. |
| D-08 | Akzeptiert (7b) | 430-Bottom-Navigation statisch, nicht fixiert; ergonomische Daumenbedienung nicht geprüft. | Design F-14; Smoke `layout-iPhone 430-*` Breite/Targets grün. | 7b gewählt/akzeptiert; 7a/7c nur bei neuer Design-Anforderung. |
| D-09 | Akzeptiert (9b) | Hover-Zustände für Desktop fehlen (F-16); niedrige Priorität. | Design F-16; Smoke prüft keine Hover. | 9b gewählt/akzeptiert; 9a/9c nur bei neuer Anforderung. |
| D-10 | Erledigt (8a) | Kontrast F-11: `--ink-muted` auf `#56656F` in `design/tokens.css:17`; 5.1:1 auf `bg-elevated #F2ECE1` (AA); axe 0 im Smoke. | `design/tokens.css:17` (Kommentar 5.1:1); Design-Review F-11; axe 0. | Kein offener Punkt; Token/Neu-Messung umgesetzt. |
| D-11 | Erledigt (10a, Dokumentation) | F-17: Pflichtenheft-URL auf `forecast_days=16` korrigiert; Code/README `FORECAST_DAYS=16`. | `forecast.js` `FORECAST_DAYS=16`; Design-Review F-17. | Dokumentationskorrektur umgesetzt; keine Code-Änderung. |
| D-12 | Offen (Gerät) | Manuelle iPhone-12-mini/16-Plus-Checks (Safari/Standalone) nicht vom Worker durchgeführt. | Checkliste Abschnitt 6; frühere Abnahme `t_52841d0b` vor neuen Features. | 5a frische Geräteprüfung durch Jörg/Hardware; 5b frühere Abnahme + Risiko; 5c Release verschieben. |
| D-13 | Risiko | IndexedDB/ITP-7-Tage außerhalb Home-Screen, Private Mode, SW-Cache/Versionierung nicht auf echter iOS-IoT reproduziert. | Design/Spec O1/O3/O4; Smoke Offline im Headless. | Beobachten/Gerätetest; für die Reise (< 7 Tage) als Restrisiko dokumentieren. |
| D-14 | Erledigt (Harness-Fix 2a) | Mock-Daten/Trigger lagen nicht auf den Reisetagen bzw. wurden durch den SW-Runtime-Cache umgangen; Lauf 6 mit 10-s-Wartezeit 0 Intercepts/`badCount=0`, Bundled-Default. | Lauf 8: Mock auf 29.12–04.01 (Sonnenauf/-untergangs-Daten korrigiert), SW-Bypass/IDB-Seed; `badCount=2`, `ROUTE_HIT=1`, 0 page/console errors. | Reproduzierbar: `node smoke.mjs` → 95/95, 0/0 (zwei Läufe). Mock/Trigger im Harness korrigiert; SW-Bypass dokumentiert. |
| D-15 | Erledigt (4a) / Test/Scope | `content-hour21` ist nicht Teil der Prüfung; Lauf 6 zeigt `21:00 im Text: false`; 21:00 nicht angezeigt (4a). | Smoke-Lauf 6; Design F-03. | 4a umgesetzt (nicht anzeigen); Test/Scope klar. |
| D-16 | Prüfumfang — erledigt (Lauf 8) | `weather-fields` prüft Feldbezeichner/Tipp, nicht jede Zelle; Lauf 6 zeigt Bundled-Default `18/7`. | Lauf 8: Mock-Daten mit 2 bad days, `weather-bad-count`/labels/fields grün; die Zellenwerte sind über den Mock abgedeckt. | Kein Produktfehler; Prüfumfang durch den Mock geschlossen. |
| D-17 | UI/5a (hoch) — **erledigt (Lauf 7)** | Tagesplan UI hatte 2 externe Google-Maps-Links „Karte öffnen“ (Hotel Lodomar, Restaurante Casa el Huertano; `target="_blank"`, 94×44); jetzt Standard ohne Links (`MAP_LINKS_ENABLED=false`), Override mit 94×44. | Lauf 6 FAIL; Lauf 7 `content-no-map-links-late` PASS (`[]`), `layout-touch-targets-tagesplan` PASS. | 11a umgesetzt: Links entfernt, Override bleibt; Unit-Test 3b/5a; Commit 7d124b2/CI 51832702685; Follow-up t_93e1adb0 erledigt. |
| D-18 | Verhalten/3.2 (mittel) — **erledigt (12a, kein Produkt-Change)** | Cold-Fallback (frischer Kontext, API ungültig/abgebrochen, kein Cache): Status `online`, Anzeige Bundled-Default `18/7`, 0 bad statt `fallback`/`offline-cache`; Offline-Cache-Fall nach Cache-Clear zeigt `cached`. | Lauf 6 `weather-fallback-status` FAIL (`status=online`); Lauf 7 nach Harness-Fix named Check PASS (`fallback`), 7 Karten/17/7 (`COLD_ELS`), Offline-Varianten grün. Lauf 8 (SW blockiert, ungültige API-Antwort): `fallback`/7 Karten/`Stand: —`, 0 page/console errors. Eigener Kaltstart-E2E (frisches Profil, SW blockiert, API abgebrochen, IDB geleert): Cold → `fallback`/7 Karten/`Stand: —`; abgelaufener Cache → `offline-cache` mit `fetchedAt=2026-12-25T08:00:00+01:00`/Quelle `Cache (offline)`; nach Cache-Clear → `fallback` (nicht `cached`). Unit 98/98, Build/Guard grün. | **Erledigt:** 12a verifiziert, kein Produkt-Change; der Lauf-6/`online` war der SW-Runtime-Cache (Harness). 2a ist mit Lauf 8 geschlossen (95/95); Karte t_bbf13522 ist mit dieser Aktualisierung erledigt. |

**Produkt-/Verhaltensfehler durch den Smoke:** D-17 ist durch den Lauf-7-Fix erledigt (keine Maps-Links, 5a grün). D-18 ist durch den Harness-Fix und den Kaltstart-E2E erledigt (named Check `weather-fallback-status` PASS, Offline-Varianten grün, kein falsches `online`; kein Produkt-Change). 2a ist durch den Harness-Fix 2a geschlossen: Lauf 8 95/95, 0 Fail, 0 page/console errors; `weather-mock-active` ROUTE_HIT=1, `weather-bad-count` badCount=2, Cold-Fallback `fallback`, Offline `cached` + Zeitstempel. D-02/D-14/D-16 sind damit erledigt (Harness-/Prüfumfang), D-01/D-03/D-05/D-11/D-15 erledigt/Dokumentation/Label. Offen bleiben nur D-04/D-07/D-12/D-13 (Design/Gerät/Risiko); D-12 ist die manuelle Geräteprüfung.

---

## 6. Manuelle Geräteprüfung iPhone 12 mini / 16 Plus (offen)

**Status: offen – nicht vom Worker durchgeführt.** Die folgende Checkliste ist für Jörg/Hardware gedacht. Die frühere Abnahme `t_52841d0b` (25.12. 13:14, Desktop/iPhone 12 mini/iPhone 16 Plus) ergab Abnahme 1a mit zwei offenen Mängeln und freigab `t_32b20cdc`; dieser Stand lag **vor** den aktuellen Tagesplan-/Wetter-Features. Eine frische Prüfung für den aktuellen Build ist erforderlich.

| Prüfung | iPhone 12 mini (Safari/Standalone) | iPhone 16 Plus (Safari/Standalone) | Notiz/Stand |
|---|---|---|---|
| Installieren: Teilen → „Zum Home-Bildschirm“; Install-Hinweis im Browser; in Standalone kein Install-Hinweis | offen | offen | Manuelle Schritte/Screenshot |
| Key-Gate: korrekt/falsch, Magic-Link, kein Key in URL/DOM/Storage, Offline-Entsperrung | offen | offen | Testschlüssel lokal; keine echten Keys notieren |
| Taxi-Card: öffnen/schließen, Fokus-Falle, Esc, keine Links/Aktionen, Text, Layout | offen | offen | 375/430-Layout im Smoke grün; physisch offen |
| Wetter: online/offline/cached/fallback, 7 Karten, Min/Max, bad-Highlight, Zeitstempel, kein Fehler/Overflow | offen | offen | Mock/Datenstand notieren; D-01 erledigt (Labels); D-18 erledigt (12a, kein Produkt-Change, Kaltstart-E2E grün; Lauf 7 named/Offline grün); D-17 erledigt (Links entfernt, Lauf 7 PASS); 2a erledigt (Lauf 8: 95/95, badCount=2, SW-Bypass/IDB-Seed); manuell bestätigen |
| Checkliste/Notiz: 11 Punkte, Fortschritt, Reload-Persistenz, Offline, Notiz | offen | offen | IndexedDB/Memory-Fallback notieren |
| Accessibility/Responsive: 375/430, kein horizontaler Scroll, Touch-Ziele, VoiceOver, Fokus, Safe Areas/Notch/Home-Indicator, Orientierung | offen | offen | Screenreader/Touchphysis notieren |
| Persistenz/Offline: Neustart, Home-Screen-IoT, ITP-7-Tage (Reise < 7 Tage), SW-Update/Offline-Reload, Cold-Fallback-Status (D-18) | offen | offen | D-18 erledigt (12a, Kaltstart-E2E grün); 2a erledigt (Lauf 8, 95/95); Restrisiko D-13; keine Aussage ohne Test |
| Update/Release: aktuelle Build/Commit 7120cff, keine Klartext-Daten, 5a: Standard ohne Maps-Links (D-17 erledigt, Lauf 7 PASS) — manuelle Geräteprüfung offen | offen | offen | Build/Commit/Guard/CI notieren |

**Abnahmeregel:** Eine Zeile gilt nur als Pass, wenn der Test auf dem genannten Gerät/Modus durchgeführt und mit Datum/Build/Screenshot belegt ist. „Offen“ bleibt offen; die frühere Abnahme ersetzt keine frische Prüfung der neuen Features.

---

## 7. Grenzen des Tests / bekannte Risiken

1. **Keine echten Geräte:** Der Smoke ist headless; Standalone, Notch/Safe-Areas, echte Touch-/Sensorik, VoiceOver/TalkBack und die ITP-7-Tage-Persistenz sind nicht belegt.
2. **Wetter-Mock/Harness:** Der Mock liegt jetzt auf den Reisetagen 29.12–04.01 mit 2 bad days (30.12/31.12); die Sonnenauf/-untergangs-Daten sind korrigiert. Lauf 8: `weather-mock-active` ROUTE_HIT=1, `weather-bad-count` badCount=2, 0 page/console errors; reproduzierbar in zwei Läufen. Der Vorgänger-E2E bei 375 bestätigt 7 Karten/3 bad days (Schwellen/UI); die vollständige Werteprüfung ist jetzt über den Mock abgedeckt. Der SW-Runtime-Cache bleibt über den Kaltstart-E2E abgedeckt; der Smoke nutzt SW-Bypass/IDB-Seed, damit der Mock deterministisch ist.
3. **Harness-Labels:** `gate-no-key-storage` labelt IndexedDB, scannt aber nur localStorage/sessionStorage; der Code-Check `web/key-gate.js` (keine Storage-API) ergänzt die Aussage. `content-hour21` ist nicht Teil der Prüfung.
4. **Design-/Scope-Offen:** Notfallkontakte-Nummern (O-03), mapsUrl/Koordinaten (5a/F-07), Safe Areas (F-15), 430-Bottom-Nav (F-14), Hover (F-16); D-17 ist erledigt (Lauf 7, keine Links), D-18 (Cold-Fallback-Status) ist erledigt (12a, kein Produkt-Change, Kaltstart-E2E grün), 2a (Online-Mock/Bad-Count) ist mit Lauf 8 geschlossen (95/95, SW-Bypass/IDB-Seed); 21:00/4a, Kontrast F-11/8a und F-17/10a sind erledigt; manuelle Geräte (D-12) offen.
5. **Risiken:** IndexedDB/ITP außerhalb Home-Screen, Private Mode, SW-Cache/Versionierung; nicht auf echter iOS-IoT reproduziert. Für die Reise (< 7 Tage) als Restrisiko dokumentieren.

---

## 8. Review für Jörg / Entscheidungen

Die Entscheidungen sind im Review-Format mit Kurzcodes; die Empfehlung ist mit ✅ markiert. Die vollständige Begründung steht in den Defekten/Details oben.

| # | Frage | Optionen | Empfehlung / Status |
|---|---|---|---|
| 1 | D-01 Min/Max-Labels | 1a Labels ergänzen; 1b Werte ohne Labels akzeptieren; 1c defer | ✅ 1a – umgesetzt/verifiziert: Lauf 6 `weather-temp-labels` PASS (Labels `Max 18 ° / Min 7 °`). |
| 2 | D-02 Wetter-Mock/Harness | 2a Harness korrigieren; 2b mit Vorgänger-E2E schließen; 2c Live-Neustart | ✅ 2a – umgesetzt/verifiziert (Lauf 8): SW-Bypass/IDB-Seed, Mock auf 29.12–04.01, `weather-mock-active` ROUTE_HIT=1, `weather-bad-count` badCount=2, 95/95, 0/0. 2b/13b nicht gewählt. Kein Produktfehler. |
| 3 | 3.4 `mapsUrl`/Koordinaten (5a) | 3a implementieren; 3b 5a beibehalten/3.4 als out of scope dokumentieren; 3c Anforderung klären | 3b gewählt/umgesetzt (Lauf 7): Standard ohne Maps-Links, D-17 erledigt; Kartenvorschau als interne OSM-Embed-Ansicht umgesetzt (t_0a0ba7f1, 26.12.), keine externen Links; Override `mapLinks:true` bleibt. |
| 4 | 21:00/3b | 4a ungeprüft/nicht anzeigen; 4b 21:00 bestätigen/anzeigen; 4c Uhrzeit streichen | ✅ 4a – umgesetzt/verifiziert: Lauf 6 `content-hour21` PASS (`21:00 im Text: false`); Datensatz `evening` 21:00 (3 Treffer), UI nicht anzeigen. |
| 5 | Manuelle Geräteprüfung | 5a Jörg/Hardware frische Checkliste; 5b frühere Abnahme + Risiko; 5c Release verschieben | ✅ 5a – gewählt; Checkliste Abschnitt 6 offen (Jörg/Hardware); keine echten Geräte durch Worker. |
| 6 | Safe Areas/Notch | 6a mit 5a Gerätetest; 6b 0-px-Fallback mit Risiko akzeptieren; 6c Tests umsetzen | ✅ 6a – gewählt; mit 5a frischem Gerätetest offen (D-07); bisher 0-px-Fallback. |
| 7 | 430-Bottom-Navigation (F-14) | 7a fixierte Bottom-Nav; 7b statisch akzeptieren; 7c defer | ✅ 7b – gewählt/akzeptiert; statische Bottom-Nav, keine Code-Änderung. |
| 8 | Kontrast F-11 | 8a Token/Kontrast prüfen/ändern und neu messen; 8b dokumentierte Ausnahme; 8c defer | ✅ 8a – umgesetzt: `design/tokens.css:17` `#56656F`, 5.1:1 auf `#F2ECE1`; axe 0. |
| 9 | Hover F-16 | 9a Hover implementieren; 9b akzeptieren; 9c defer | ✅ 9b – gewählt/akzeptiert; Hover fehlt, niedrige Priorität. |
| 10 | F-17 Pflichtenheft-URL | 10a auf `forecast_days=16` korrigieren; 10b Spec beibehalten; 10c defer | ✅ 10a – umgesetzt (Dokumentation): URL `forecast_days=16`; Code/README 16. |
| 11 | D-17 Tagesplan externe Maps-Links (5a) | 11a Links entfernen/internen Map-View ersetzen; 11b Links behalten/5a revidieren; 11c defer | ✅ 11a – gewählt/umgesetzt (Lauf 7): Standard ohne Links (`MAP_LINKS_ENABLED=false`), Override `mapLinks:true` mit 94×44; `content-no-map-links-late` PASS ([]); Commit 7d124b2/CI 51832702685. |
| 12 | D-18 Cold-Fallback-Status (3.2) | 12a Status/Fallback-Logik korrigieren (fallback/offline-cache statt online); 12b Bundled-Default/Doku akzeptieren; 12c defer | ✅ 12a – **erledigt/verifiziert, kein Produkt-Change:** Service liefert bei Netzwerkefehler ohne Cache `fallback` (98/98 Unit-Tests); der Lauf-6-`online` war SW-Runtime-Cache (Harness). Harness-Fix: SW-Registrierung blockieren, Reload, Caches/IDB leeren → `status=fallback`, 7 Karten, 17/7 (`COLD_ELS`), Offline-Varianten grün. Eigener Kaltstart-E2E: Cold → fallback/7 Karten/ohne Zeitstempel; abgelaufener Cache → offline-cache mit `fetchedAt`; Cache-Clear → fallback (nicht cached). Karte t_bbf13522 erledigt. 2a ist mit Lauf 8 geschlossen (95/95, SW-Bypass/IDB-Seed). |
| 13 | 2a Wetter-Mock/Harness (Reproduktion) | 13a Trigger/clean Context für 2/7 bad days; 13b Vorgänger-E2E 3 bad days + Doku akzeptieren; 13c defer | ✅ 13a – umgesetzt/verifiziert (Lauf 8): SW-Bypass/IDB-Seed, Mock auf 29.12–04.01, `weather-mock-active` ROUTE_HIT=1, `weather-bad-count` badCount=2, 95/95, 0/0 (zwei Läufe). 13b nicht gewählt. |

**Antwort-Hinweis:** per Kurzcode freigeben, z. B. „alle wie markiert“ oder „außer 11b/12b“. Die 10 Vorabbrufen sind umgesetzt/dokumentiert; die Entscheidungen 11–13 betreffen D-17/D-18 und den 2a-Harness. 12a ist umgesetzt/dokumentiert (kein Produkt-Change, Karte t_bbf13522 erledigt); 2a ist mit Lauf 8 geschlossen (Harness-Fix 2a, 95/95, 0/0) — keine offene 2a-Karte.

**Entscheidungen 14–17 (25.12., nach Lauf 7/8):** 14 – 12a ist **erledigt** (verifiziert, kein Produkt-Change; `t_bbf13522` geschlossen). 15b – jetzt umsetzbar: D-18 ist fertig und `7120cff` gepusht; der nächste Deploy sollte den aktuellen Stand (7120cff) verwenden. Der Arbeitsstand enthält nur diese Doku-Änderung (kein Commit); ein vorläufiger Deploy vor dem nächsten Feature wäre ein halbfertiger Arbeitsstand. 16a – iPhone-Checkliste nach dem Deploy auf dem neuen Stand. `t_d7bb4778` kann nach dem Deploy freigegeben werden; ein Deploy vorher wäre ein halbfertiger Arbeitsstand. 17 – 2a ist **erledigt** (Harness-Fix 2a, Lauf 8 95/95, 0/0; kein Produkt-Change; Karte t_82b2c870 mit dieser Aktualisierung geschlossen).

**Deploy-Verifikation (25.12., nach 15b):** Push `7120cff` (`7d124b2..7120cff` main), CI-Run 51836533748 success, Live-URL https://boeserbiker.github.io/silvester-in-spanien/ 200, Bundle enthält die Max/Min-Labels und verweist auf `trip.enc.json`; servierte `trip.enc.json` 6.573 B (Envelope format/kdf/cipher/ciphertext), keine Klartext-Buchungsdaten, keine Sourcemaps im Build (0), `manifest.webmanifest` mit `start_url "./"`, Guard ok, Unit 98/98. Offen: Datenentschlüsselung/Offline/PWA im Headless-Check (`t_d7bb4778`) und die Gerätecheckliste (16a) bei Jörg.

---

## Kartenvorschau OSM (Karte t_0a0ba7f1, 26.12.2026)

**Umsetzung.** `web/src/tagesplan/map-preview.js` rendert je Ort-Eintrag ein
OSM-Embed-iframe (`www.openstreetmap.org/export/embed.html` mit BBox/Pin),
Ladezustand, Fehler-/Timeout-Hinweis und online/offline-Umschaltung. Der
Renderer setzt die Karte über dem Badge (Badges liegen im Slot-Body darunter);
nicht-orte (Spaziergang, Spa, Transfer) bleiben kartefrei. Fehlen
Koordinaten, ist das Netz weg oder antwortet die Karte nicht, zeigt es einen
lesbaren Hinweis statt einer leeren/schwarzen Fläche.
`trip-data.json` enthält jetzt Koordinaten für alle 26 Orte-Einträge (10
eindeutige Orte), `mapApproximate` für Av. del Puerto 113 und Calle Las Palmas
(badge „ungefähre Lage“) und `mapNote` für die beiden ungefahrenen Orte.
La Terracica: Hausnummer 9 bestätigt, der Unsicherheits-Hinweis ist entfernt.

**Entscheidungen 1a/2a/3 (Jörg, 26.12.).** 1a: Hotel-Koordinate in
`meta.base` und alle Hotel-Pins auf 37.8259/-0.7763 (Calle Río Bidasoa 1)
korrigiert. 2a: beide unsicheren Orte bekommen einen Pin und sind als
„ungefähre Lage“ gekennzeichnet. 3: La Terracica-Hausnummer 9, kein
Näherungs-Hinweis mehr.

**3b/5a.** Standard ohne externe Karten-Links
(`MAP_LINKS_ENABLED=false`), Override `mapLinks:true` bleibt für Tests/
Freigaben. Der frühere Re-Enable aus `87d167d` wird für den Standard
zurückgenommen, weil der Smoke-Check `content-no-map-links-late` (`[]`) und
die Entscheidung 3b/5a kein externes Link-Ziel verlangen.

**CSP / Service Worker.** `web/index.html` trägt eine meta-CSP
`frame-src https://www.openstreetmap.org` (GitHub Pages kann keine
Response-Header setzen); der Build-Check prüft sie. Der Service Worker bleibt
unverändert: OSM ist cross-origin und wird weder vor- noch zur Laufzeit
bedient/vorgecacht; der Offline-Fall wird von der Kartenkomponente abgedeckt.

**Belege (26.12.).** `npm run verify`: 116/116 Unit, Build ok (14 Dateien,
keine Sourcemaps/Klartext-Buchungsdaten), Guard ok (66 versionierte Dateien),
Build-Check inkl. CSP. Layout-E2E (`tests/e2e/layout.mjs`): 375/430/1280 PASS,
kein Overflow. Smoke (`s4vj-tools/smoke.mjs`): 95/95, 0 Fail,
0 pageErrors/0 consoleErrors, inkl. `content-no-map-links-late` ([]).
Einmal-E2E `s4vj-tools/map-check.mjs` gegen das fertige Build: 2/2 Maps
ready, iframe-URL mit Marker `37.825900,-0.776300`, OSM-Inhalt lädt
(“OpenStreetMap incrustado”), 31.12. Option 3: 2× „ungefähre Lage“, offline
live/kalt: 0 iframes + 2 Offline-Hinweise, 0 page/console errors.

**Status.** Lokal committet (Commit siehe Handoff), **nicht gepusht** –
Push/Deploy erst nach ausdrücklicher Freigabe durch Jörg. Der uncommittete
Layout-Fix `.tp__alerts { align-items: flex-start }` ist mit eingebunden.
Offen: Push/Deploy nach Freigabe; Gerätecheck 16a weiter offen.

---

## 9. Artefakte und Verweise

- **Report:** `docs/phase2-testreport.md` (diese Datei, in `7120cff` versioniert; für diesen Follow-up kein Commit).
- **Smoke-Log:** Lauf 8 final (`/tmp/s4vj-run27.log` und `/tmp/s4vj-run28.log`, je 95 Checks/95 Pass/0 Fail/0 pageErrors/0 consoleErrors) und `/tmp/s4vj-smoke.json` (95/95); Lauf 7 (`/tmp/s4vj-run24.log`, 94/92/2 2a, 1 consoleError) und historisch `/tmp/s4vj-smoke-run7.log` (90/4) und `/tmp/s4vj-smoke-run6.log` (91/3). Der Harness liegt extern im Scratch-Tools (`s4vj-tools/smoke.mjs`); Ausführen: `cd /Users/jorg/.hermes/cache/scratch/s4vj-tools && node smoke.mjs` (nutzt `web/dist`, Testfixture/Testschlüssel im selben Ordner). Die Lauf-8-Testliste steht im JSON; Anhang A ist historisch (Lauf 2/6/7).
- **Unit/Build/Guard:** `/tmp/s4vj-unit.log`, `/tmp/s4vj-build.log`, `/tmp/s4vj-guard.log` (Vorgänger; 98/98, Build ok, Guard ok) und `/tmp/s4vj-verify-d17.log` (Lauf 7/Verify: `npm run verify` Exit 0; 98/98, Build ok, Guard ok) sowie `/tmp/s4vj-verify-d18.log` (D-18/Verify: `npm run verify` Exit 0; 98/98, Build ok, Guard ok). Lauf 8/Verify: `npm run build` ok (14 Dateien, keine Sourcemaps/Klartext-Daten), `npm test` 98/98, `npm run guard:plaintext` ok (65 versionierte Dateien) — Exit 0.
- **Code-/Vorgängerreferenzen:** `web/key-gate.js`, `web/src/weather/forecast.js` (`FORECAST_DAYS=16`, kein Key), `web/src/tagesplan/days.js` (`MAP_LINKS_ENABLED=false` für POI-Daten und Standard-Badges; Override `mapLinks` bleibt), die Tagesplan-UI-Badges (D-17 erledigt, keine Standard-Links), Commit 7d124b2, `design/tokens.css:17` (`--ink-muted: #56656F`, F-11/8a), `web/README.md`, `docs/design-review.md` (F-03/F-07/F-11/F-14/F-15/F-16/F-17), Vorgänger-Handoffs `t_28143124`, `t_2c51bea2`, `t_732ce4f5`.
- **Keine Secrets:** Testschlüssel/Testfixture liegen lokal im Scratch; keine Produktionskeys, Klartext-Buchungsdaten oder den verschlüsselten Datenbestand in dieser Notiz.

---

## Anhang A – Smoke-Testliste (Lauf 2: 92 Checks; Lauf 6: 94 Checks, ergänzt um die beiden späten Checks; Lauf 7: 94 Checks, D-17-PASS; Lauf 8: 95 Checks, neu `weather-mock-active`, D-02/D-14 geschlossen — die Rows sind historisch, Lauf 8 steht in §2/§5; die `weather-bad-count`-Row ist auf Lauf 8 PASS aktualisiert)

| Gruppe | Ergebnis | Check | Evidence (gekürzt; Fail-Labels vollständig) |
|---|---|---|---|
| Key-Gate | PASS | `gate-visible` | Key-Gate ist sichtbar vor dem Entsperren — URL=http://127.0.0.1:4173/silvester-in-spanien/ |
| Key-Gate | PASS | `gate-no-safe-before` | Keine Safe-View vor Entsperrung — count=0 |
| Key-Gate | PASS | `gate-wrong-error` | Falscher Schlüssel zeigt einen sichtbaren Fehler — text="Schlüssel nicht korrekt." |
| Key-Gate | PASS | `gate-wrong-no-safe` | Falscher Schlüssel öffnet keine Safe-View — count=0 |
| Key-Gate | PASS | `gate-wrong-url` | Falscher Schlüssel steht nicht in der URL — http://127.0.0.1:4173/silvester-in-spanien/ |
| Key-Gate | PASS | `key-input-password` | Schlüsselfeld ist als Passwort masked — type=password |
| Key-Gate | PASS | `key-input-autocomplete` | Schlüsselfeld deaktiviert Autofill — autocomplete=off |
| Key-Gate | PASS | `gate-correct-safe` | Korrekter Schlüssel öffnet die Safe-View — http://127.0.0.1:4173/silvester-in-spanien/ |
| Key-Gate | PASS | `gate-no-key-url` | Kein Schlüssel in der URL nach Entsperrung — http://127.0.0.1:4173/silvester-in-spanien/ |
| Key-Gate | PASS | `gate-no-key-dom` | Kein Schlüssel im gerenderten DOM/HTML — html=24768 |
| Key-Gate | PASS | `gate-no-key-storage` | Kein Schlüssel in localStorage/sessionStorage/IndexedDB — [] |
| Key-Gate | PASS | `magic-link-safe` | Magic-Link entsperrt die Safe-View — http://127.0.0.1:4173/silvester-in-spanien/ |
| Key-Gate | PASS | `magic-link-hash-removed` | Magic-Link-Hash ist nach Entsperrung entfernt — http://127.0.0.1:4173/silvester-in-spanien/ |
| Key-Gate | PASS | `magic-no-key-storage` | Magic-Link-Schlüssel nicht in Storage — [] |
| Offline | PASS | `offline-safe-load` | Offline: Safe-View lädt (Datenpaket über SW/HTTP-Cache) — url=http://127.0.0.1:4173/silvester-in-spanien/ |
| Offline | PASS | `offline-safe-cards` | Offline: Safe-View zeigt die Karten — cards=7 |
| Offline | PASS | `offline-safe-content` | Offline: Safe-View enthält Buchung/Hotel/Notfall — len=5563 |
| Offline | PASS | `offline-taxi-trigger` | Offline: Taxi-Card-Trigger vorhanden |
| Offline | PASS | `offline-taxi-text` | Offline: Taxi-Card-Text vollständig — len=142 |
| Offline | PASS | `offline-taxi-close` | Offline: Taxi-Card schließt per Esc — count=0 |
| Offline | PASS | `offline-weather-not-error` | Offline: Wetter zeigt keinen Fehlerzustand — status="cached" source="Cache" |
| Offline | PASS | `offline-weather-state` | Offline: Wetter steht auf Cache/offline-cache/fallback — status="cached" source="Cache" |
| Offline | PASS | `offline-no-overflow` | Offline: kein horizontaler Überlauf — scrollWidth=1280, innerWidth=1280 |
| Layout | PASS | `layout-Desktop 1280-no-overflow` | Desktop 1280: kein horizontaler Überlauf — scrollWidth=1280, innerWidth=1280 |
| Layout | PASS | `layout-Desktop 1280-cards` | Desktop 1280: Safe-View-Karten vorhanden — cards=7 |
| Layout | PASS | `layout-Desktop 1280-taxi-trigger` | Desktop 1280: Taxi-Card-Trigger im Sichtbereich — {"x":934.046875,"y":217.78125,"w":185.953125,"h":48.375} |
| Layout | PASS | `layout-Desktop 1280-segmented-equal` | Desktop 1280: 3 Alternativen gleich breit — [{"w":200.40625,"h":44},{"w":200.40625,"h":44},{"w":200.40625,"h":44}] |
| Layout | PASS | `layout-Desktop 1280-tabs` | Desktop 1280: 7 Reisetag-Chips vorhanden — count=7, visible=7 |
| Layout | PASS | `layout-Desktop 1280-weather-days` | Desktop 1280: 7 Wetter-Karten — weatherDays=7 |
| Layout | PASS | `layout-Desktop 1280-touch-targets` | Desktop 1280: Interaktive Elemente >= 44x44 — [] |
| Layout | PASS | `layout-iPhone 430-no-overflow` | iPhone 430: kein horizontaler Überlauf — scrollWidth=430, innerWidth=430 |
| Layout | PASS | `layout-iPhone 430-cards` | iPhone 430: Safe-View-Karten vorhanden — cards=7 |
| Layout | PASS | `layout-iPhone 430-taxi-trigger` | iPhone 430: Taxi-Card-Trigger im Sichtbereich — {"x":16,"y":273.65625,"w":185.953125,"h":48.375} |
| Layout | PASS | `layout-iPhone 430-segmented-equal` | iPhone 430: 3 Alternativen gleich breit — [{"w":118.140625,"h":44},{"w":118.140625,"h":44},{"w":118.15625,"h":44}] |
| Layout | PASS | `layout-iPhone 430-tabs` | iPhone 430: 7 Reisetag-Chips vorhanden — count=7, visible=7 |
| Layout | PASS | `layout-iPhone 430-weather-days` | iPhone 430: 7 Wetter-Karten — weatherDays=7 |
| Layout | PASS | `layout-iPhone 430-touch-targets` | iPhone 430: Interaktive Elemente >= 44x44 — [] |
| Taxi-Dialog | PASS | `taxi-dialog-430` | Taxi-Dialog 430px passt in den Viewport — {"w":430,"h":932,"left":0,"top":0} |
| Taxi-Dialog | PASS | `taxi-dialog-430-close-focus` | Taxi-Dialog 430px: Schließen-Fokus sichtbar — {"tag":"BUTTON","cls":"btn btn--block taxi__close","text":"✕ Schließen","outline":"3px"} |
| Layout | PASS | `layout-iPhone 375-no-overflow` | iPhone 375: kein horizontaler Überlauf — scrollWidth=375, innerWidth=375 |
| Layout | PASS | `layout-iPhone 375-cards` | iPhone 375: Safe-View-Karten vorhanden — cards=7 |
| Layout | PASS | `layout-iPhone 375-taxi-trigger` | iPhone 375: Taxi-Card-Trigger im Sichtbereich — {"x":16,"y":271.859375,"w":185.953125,"h":48.375} |
| Layout | PASS | `layout-iPhone 375-segmented-equal` | iPhone 375: 3 Alternativen gleich breit — [{"w":99.8125,"h":44},{"w":99.8125,"h":44},{"w":99.8125,"h":44}] |
| Layout | PASS | `layout-iPhone 375-tabs` | iPhone 375: 7 Reisetag-Chips vorhanden — count=7, visible=7 |
| Layout | PASS | `layout-iPhone 375-weather-days` | iPhone 375: 7 Wetter-Karten — weatherDays=7 |
| Layout | PASS | `layout-iPhone 375-touch-targets` | iPhone 375: Interaktive Elemente >= 44x44 — [] |
| Layout | PASS (Lauf 6) | `layout-touch-targets-tagesplan` | Späte Tagesplan-Ziele 94×44; der frühere 94×28 aus Lauf 5 ist nicht reproduziert |
| Taxi-Dialog | PASS | `taxi-dialog-375` | Taxi-Dialog 375px passt in den Viewport — {"w":375,"h":812,"left":0,"top":0} |
| Taxi-Dialog | PASS | `taxi-dialog-375-close-focus` | Taxi-Dialog 375px: Schließen-Fokus sichtbar — {"tag":"BUTTON","cls":"btn btn--block taxi__close","text":"✕ Schließen","outline":"3px"} |
| 3.1 Cockpit | PASS | `content-reminder` | 3.1 Reminder-Banner enthält Ryanair/Check-in/Bag-Drop/Transfer/Silvester — Live-Reminder ✕ Ryanair Online-Check-in: Mo., 28.12., 08:15 Uhr (24 h vor Abflug). Bordkarten offline speichern. Bag-Drop schließt 60 Min. vor Abflug: Rückflug am 04.01. spätestens 08:3 |
| 3.1 Cockpit | PASS | `content-reminder-close` | 3.1 Reminder-Banner lässt sich schließen — count=0 |
| 3.1 Taxi | PASS | `content-taxi` | 3.1 Taxi-Card: Ziel, Adresse, keine Aktionen — ZEIGE DEM FAHRER Taxi-Card Por favor, lléveme al Hotel Lodomar Spa & Talasoterapia Calle Río Bidasoa, 1, San Pedro del Pinatar ✕ Schließen |
| 3.1 Taxi | PASS | `content-taxi-no-links` | 3.1 Taxi-Card ohne Karten-Links — links=0 |
| 3.1 Taxi | PASS | `content-taxi-no-actions` | 3.1 Taxi-Card ohne Aktionsbuttons/Links — disabled=0 |
| 3.3 Tagesplan | PASS | `content-options-21` | 3.3 21 Alternativen (7 Tage × 3) — {"n":21,"days":7,"perDay":[{"day":0,"items":3},{"day":1,"items":3},{"day":2,"items":3},{"day":3,"items":3},{"day":4,"items":3},{"day":5,"items":3},{"day":6,"items":3}]} |
| 3.3 Tagesplan | PASS | `content-options-7-days` | 3.3 7 Tage sichtbar, 3 Optionen je Tag — dayChips=7, optionItems=3, n=21 |
| 3.3 Tagesplan | PASS | `content-fallbacks-21` | 3.3 21 Schlechtwetter-Fallbacks — fallback=21, n=21 |
| 3.1 Safe-View | PASS | `content-safe-cards-7` | 3.1 Safe-View 7 Karten — safeCards=7 |
| 3.2 Wetter | PASS | `content-weather-7` | 3.2 7 Wetter-Karten — weatherDays=7 |
| 3.3 Tagesplan | PASS | `content-option-structure` | 3.3 jede Alternative: Titel/Charakter + Vormittag + Nachmittag + Abend + Fallback — {"n":21,"title":21,"summary":21,"morning":21,"afternoon":21,"evening":21,"fallback":21,"days":7,"perDay":[{"day":0,"items":3},{"day":1,"items":3},{"day":2,"items":3},{"day":3," |
| 3.4/5a Karten | PASS (Lauf 2) | `content-no-map-links` | Lauf 2: keine externen Karten-/Links — []; false negative für die späten Tagesplan-Badges. |
| 3.4/5a Karten | PASS (Lauf 7) | `content-no-map-links-late` | 3.4/5a: 0 externe Karten-/Links inkl. Tagesplan — D-17 erledigt (Lauf 7; Lauf 6 hatte 2 Links, 94×44, target=_blank) |
| 3.4/5a Karten | PASS | `content-no-maps-text` | 3.4/5a: kein Karten-Link-Text |
| 3.5 Checkliste/Notiz | PASS | `content-checklist-count` | 3.5 Checkliste 11 Punkte — checkboxes=11 |
| 3.5 Checkliste/Notiz | PASS | `content-progress-0` | 3.5 Fortschritt beginnt bei 0 — 0 von 11 erledigt |
| 3.5 Checkliste/Notiz | PASS | `content-progress-3` | 3.5 Fortschritt nach 3 Haken = 3 von 11 — 3 von 11 erledigt |
| 3.5 Checkliste/Notiz | PASS | `content-checklist-persist` | 3.5 Checkliste bleibt nach Reload gepersistiert — checked=3 |
| 3.5 Checkliste/Notiz | PASS | `content-note-persist` | 3.5 Notiz bleibt nach Reload gepersistiert — value="Testnotiz für die Phase-2-Prüfung." |
| 3b 21:00 (offen) | PASS | `content-hour21` | 3b 21:00-Verhalten dokumentiert (nicht Teil dieser Prüfung) — 21:00 im Text: false |
| 3.2 Wetter | PASS | `weather-online-status` | 3.2 Wetter online zeigt Status online — online |
| 3.2 Wetter | PASS | `weather-7-cards` | 3.2 Wetter 7 Karten — weatherDays=7 |
| 3.2 Wetter | PASS | `weather-fields` | 3.2 Wetter zeigt Temperaturen, Regen, Wind, Sonnenauf-/Untergang, Kleidungstipp — Tageswetter |
| 3.2 Wetter | PASS (Lauf 6) | `weather-temp-labels` | Lauf 6: Labels `Max 18 ° / Min 7 °` — D-01 erledigt |
| 3.2 Wetter | PASS (Lauf 8) | `weather-bad-count` | 3.2 Schlechtwetter-Hervorhebung für Mock-Tage (2 von 7) — badCount=2, ROUTE_HIT=1 (Lauf 8; Lauf 6/7 historisch badCount=0, Harness) |
| 3.2 Wetter | PASS (Lauf 8) | `weather-mock-active` | 3.2 Wetter-Mock wird tatsächlich angewendet (SW-Bypass) — ROUTE_HIT=1, status=online (Lauf 8; neuer Check gegen Re-Griff des SW) |
| 3.2 Wetter | PASS | `weather-offline-no-error` | 3.2 Offline: kein Wetterfehler — status="cached" |
| 3.2 Wetter | PASS | `weather-offline-cache-or-fallback` | 3.2 Offline: Cache oder Fallback mit Zeitstempel — status="cached" |
| 3.2 Wetter | PASS | `weather-offline-timestamp` | 3.2 Offline: Cache-Zeitstempel oder Fallback — status="cached" |
| 3.2 Wetter | PASS (Lauf 7 final; Lauf 6 historisch FAIL) | `weather-fallback-status` | Lauf 6: `status=online`/Bundled-Default `18/7` war der SW-Runtime-Cache (Harness). Lauf 7 final nach Harness-Fix: `status=fallback`, 7 Karten, Quelle `Fallback aus den Reisedaten`; Kaltstart-E2E: Cold → fallback, abgelaufener Cache → offline-cache (Zeitstempel/Quelle), Cache-Clear → fallback (nicht cached). Lauf 8 (SW blockiert, ungültige API-Antwort): `fallback`/7 Karten/`Stand: —`, 0 page/console errors. D-18 erledigt (12a, kein Produkt-Change); 2a mit Lauf 8 geschlossen (95/95). |
| 3.2 Wetter | PASS | `weather-fallback-visible` | 3.2 Offline-Fallback: weatherFallback sichtbar — Tageswetter |
| 3.2 Wetter | PASS | `weather-fallback-no-error` | 3.2 Offline-Fallback: kein unhandled Fehler — Tageswetter |
| 3.1/5.1 Install | PASS | `install-visible-browser` | 3.1/5.1 Install-Hinweis im Browser sichtbar — Für dauerhafte Offline-Verfügbarkeit bitte über Teilen → „Zum Home-Bildschirm“ installieren. ✕ |
| 3.1/5.1 Install | PASS | `install-not-standalone` | 3.1/5.1 Install-Hinweis behauptet keinen Standalone-Modus — Für dauerhafte Offline-Verfügbarkeit bitte über Teilen → „Zum Home-Bildschirm“ installieren. ✕ |
| 3.1/5.1 Install | PASS | `install-dismiss` | 3.1 Install-Hinweis lässt sich schließen — count=0 |
| 3.1/5.1 Install | PASS | `install-persist` | 3.1 Install-Hinweis bleibt nach Reload geschlossen — count=0 |
| 3.1/5.1 Install | PASS | `install-hidden-standalone` | 3.1/5.1 Standalone: kein Install-Hinweis — count=0 |
| 5.1/5.2 A11y/SW | PASS | `keyboard-gate-error` | 5.1 Gate: Enter löst Fehler aus |
| 5.1/5.2 A11y/SW | PASS | `keyboard-focus-visible` | 5.1 Fokus mit sichtbarem Fokusring — {"found":{"tag":"BUTTON","cls":"btn btn--primary tp__taxi","outline":"3px","style":"solid","text":"🚕 Taxi-Card zeigen"},"samples":[{"tag":"BODY","cls":"","outline":"3px","style":"none","text":"Reiseführer · offlineSilvester |
| 5.1/5.2 A11y/SW | PASS | `keyboard-tabs-reachable` | 5.1 Tages-Tabs per Tab erreichbar — {"tag":"BUTTON","cls":"tp-tab","text":"Tagesplan","role":"tab"} |
| 5.1/5.2 A11y/SW | PASS | `keyboard-tab-activates` | 5.1 Tages-Tab per Enter aktiviert — Ankommen & Promenade |
| 5.1/5.2 A11y/SW | PASS | `keyboard-radio-arrow` | 5.1 Pfeiltasten in Radio-Gruppe wechseln Auswahl — before=Ankommen & Promenade after=Aktiv & Fahrrad |
| 5.1/5.2 A11y/SW | PASS | `a11y-axe-violations` | 5.1 axe: keine critical/serious Violations — [] |
| 5.1/5.2 A11y/SW | PASS | `a11y-axe-total` | 5.1 axe: Anzahl Violations dokumentiert — [] |
| 5.1/5.2 A11y/SW | PASS | `a11y-safe-visible` | 5.1 Accessibility: Safe-View vor axe-Lauf sichtbar — axe violations=0 |
| 5.1/5.2 A11y/SW | PASS | `sw-supported-active` | 5.2/5.1 Service-Worker aktiv — {"supported":true,"scope":"http://127.0.0.1:4173/silvester-in-spanien/","active":true,"controller":true} |
