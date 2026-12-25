# Silvester in Spanien

PWA für den Reisetag **29.12.2026 – 04.01.2027** in San Pedro del Pinatar.

**Live:** https://boeserbiker.github.io/silvester-in-spanien/
(Stand der Prüfung: 25.12.2026, siehe [Launch-Check](#launch-check))

## Repository-Inhalt

- `trip-data.json` – Tagesplan-Daten: 7 Tage × 3 Tagesplan-Alternativen (Phase 1, freigegeben).
- `web/` – Vite-App und PWA (Phase 2): Build, Manifest, Service Worker, Base-Path, Tests, Build-Prüfung.
- `.github/workflows/deploy-pages.yml` – CI und Deployment auf GitHub Pages.
- `tools/generate-icons.py` – erzeugt die PWA-Icons (Pillow).
- `docs/` – Phase-2-Spezifikation, Testreport, Design-Review und Launch-Check (versioniert, nicht Teil des Builds).
- `design/` – Design-Tokens und Screens (versioniert, nicht Teil des Builds).
- Lokal, nicht versioniert (gitignored): `sensitive-data.json` (Klartext-Quelle der sensiblen Daten), `web/tests/sensitive-markers.json`, `pflichtenheft-*.md`, `phase1-freigabe.md` (enthalten Buchungs- und Flugdaten).

## Voraussetzungen

- Node.js: `^20.19.0 || >=22.12.0` (laut `web/package.json` `engines`; CI nutzt Node 26).
- npm (mit `package-lock.json` in `web/`).
- Python 3 mit Pillow nur für `tools/generate-icons.py`.
- Für `npm run encrypt-data`: den Produktionsschlüssel, lokal in der Umgebungsvariable `ENCRYPTION_KEY`. Er gehört weder ins Repo noch in Chats oder Karten.

## Entwicklung

Alle Befehle laufen in `web/`:

```sh
cd web
npm ci                    # Abhängigkeiten aus package-lock.json
npm run dev               # Dev-Server: http://localhost:5173/silvester-in-spanien/
npm test                  # Unit-Tests (Base-Path, Manifest, Service Worker, HTML)
npm run build             # Vite-Build + Build-Prüfung (dist/)
npm run verify            # npm test && guard:plaintext && build
npm run preview           # Vorschau des Produktions-Builds
npm run encrypt-data      # sensitive-data.json → public/data/trip.enc.json
npm run guard:plaintext   # Klartext-Guard über den git-Track
```

- **Base-Path:** Standard `/silvester-in-spanien/` (GitHub-Project-Seite). Überschreibbar über `PWA_BASE`, z. B. `PWA_BASE=/ npm run build` für eine eigene Domain.
- **PWA:** `manifest.webmanifest` nutzt `start_url` und `scope` als `./`, damit der Base-Path frei bleibt. Der Service Worker (`service-worker.js`) arbeitet Network-First mit 3-s-Timeout und Offline-Fallback. Er precacht die App-Shell aus dem Build-Manifest (`asset-manifest.json`) und optional `data/trip.enc.json`. Wetterdaten (Open-Meteo) werden mit 3 h Laufzeit-Cache gehalten.
- **Asset-Hashing:** Vite benennt JS/CSS mit Content-Hash (z. B. `assets/index-<hash>.js`); der Service Worker liest die Dateinamen aus `asset-manifest.json`.
- **Icons:** `web/icons/` (192/512 any + maskable, Apple-Touch-Icon). Neu erzeugen mit `python3 tools/generate-icons.py`.

## Daten und Verschlüsselung

- `trip-data.json` ist die Tagesdatenquelle (Phase 1). Laut Projektdoku enthält sie keine Buchungs-, PNR- oder Zahlungsdaten. Offen ist, ob Basisdaten (Hotelname, Adresse, Koordinaten) öffentlich bleiben dürfen (siehe [Launch-Check](#launch-check)).
- Sensible Daten (Flüge/PNR, Hotel/Kontakte, Transfer, Reminder, Notfallkontakte) liegen lokal in `sensitive-data.json` und werden mit `npm run encrypt-data` verschlüsselt (PBKDF2-HMAC-SHA256, 600 000 Iterationen → AES-256-GCM) nach `web/public/data/trip.enc.json`. Nur diese verschlüsselte Datei wird versioniert.
- Das Key-Gate entschlüsselt im Browser nach manueller Eingabe oder über Magic-Link (`#key=…`). Der Hash wird per `history.replaceState` entfernt; der Schlüssel wird nicht persistiert. Nach dem ersten Entsperren ist das Paket offline nutzbar, weil der Service Worker es cached.
- Die CI nutzt keinen Schlüssel. Sie deployt die bereits verschlüsselte Datei.

## Deployment (GitHub Pages)

- Repository: https://github.com/BoeserBiker/silvester-in-spanien (öffentlich)
- Live: https://boeserbiker.github.io/silvester-in-spanien/ (Quelle: GitHub Actions, Pages-Environment `github-pages`)
- Workflow: `.github/workflows/deploy-pages.yml`
  - Trigger: Push auf `main` oder Pull Request mit Änderungen unter `web/**`; zusätzlich manuell (`workflow_dispatch`).
  - Job `build`: `npm ci`, `npm test`, `npm run guard:plaintext`, `npm run build` in `web/`; prüft `dist/index.html`, `dist/manifest.webmanifest` und das Fehlen von Sourcemaps; lädt `web/dist` als Pages-Artefakt hoch (nur auf `main`).
  - Job `deploy` (nur `main`): `actions/deploy-pages`.
- Base-Path über die Repository-Variable `PWA_BASE` (Standard: `/<Repo-Name>/`). Für eine eigene Domain auf `/` setzen.
- Deploy ist nur über Push auf `main` (oder manuell) möglich. Ein Pull Request baut nur, deployt nicht.

## Launch-Check

Vor Freigabe des Launches alle Punkte prüfen. Die Befunde und offenen Punkte stehen im Detail in `docs/launch-check.md`.

**1. Workflow**
- [ ] Letzter `main`-Lauf in GitHub Actions ist grün: `gh run list --repo BoeserBiker/silvester-in-spanien --limit 3`
- [ ] Der Commit des Laufs entspricht dem Stand, der live sein soll: `git rev-parse HEAD` vs. `git rev-parse origin/main`

**2. Live-URL und Assets**
- [ ] `curl -s -o /dev/null -w "%{http_code}\n" https://boeserbiker.github.io/silvester-in-spanien/` liefert `200`
- [ ] `…/manifest.webmanifest` liefert `200` mit `application/manifest+json`
- [ ] `…/asset-manifest.json` liefert `200`; die darin gelisteten Dateien existieren unter `assets/` mit Hash im Namen
- [ ] `…/data/trip.enc.json` liefert `200`; Inhalt ist ein JSON-Envelope (`cipher`, `ciphertext`, `kdf`, `format`, `createdAt`) ohne Klartext

**3. Manifest-Scope**
- [ ] Im Manifest stehen `start_url: "./"` und `scope: "./"`; die Icons (192/512, maskable) sind unter `icons/` erreichbar
- [ ] Die App lässt sich unter `/silvester-in-spanien/` öffnen, nicht nur unter `/`

**4. Keine Sourcemaps und kein Klartext**
- [ ] `find web/dist -name '*.map'` ergibt nichts
- [ ] `cd web && npm run guard:plaintext` meldet „Klartext-Guard ok“
- [ ] Die Live-Dateien enthalten keine Buchungsdaten im Klartext (z. B. keine PNR, keine Flugnummern, keine Hotelkontakte)

**5. PWA-Installation (Gerätetest, manuell)**
- [ ] iPhone (Safari): Teilen → „Zum Home-Bildschirm“; App startet im Standalone-Modus mit richtigem Icon und Namen „Silvester“
- [ ] Desktop-Chrome/Edge: Installations-Symbol erscheint und Installation funktioniert
- [ ] Der Install-Hinweis in der App erscheint wie vorgesehen

**6. Offline-Nutzung (manuell)**
- [ ] Einmal online öffnen, Key-Gate mit Produktionsschlüssel entsperren
- [ ] Flugmodus aktivieren, App neu laden: Shell und Tagesplan laden
- [ ] Nach Entsperren offline: Sicherheits-/Notfall-Daten sind verfügbar; Wetter zeigt den Zeitstempel des Caches („cached“)
- [ ] Service Worker ist registriert und kontrolliert die Seite (Entwicklerwerkzeuge → Application → Service Workers)

**7. Keine Klartext-Buchungsdaten auf dem Gerät und im Repo**
- [ ] Browser-Speicher prüfen (Entwicklerwerkzeuge → Application → Storage): Der Schlüssel darf dort nicht liegen; sensible Daten nur verschlüsselt.
- [ ] `git ls-files | grep -E 'sensitive-data|pflichtenheft|phase1-freigabe'` ergibt nichts
- [ ] `git ls-files web/public/data` enthält nur `trip.enc.json` (und `.gitkeep`)

Die Punkte 5 und 6 sind manuelle Tests auf echten Geräten. Ein Headless-Smoke ersetzt sie nicht.

## Bewusst nicht eingecheckt

- `sensitive-data.json`, `web/tests/sensitive-markers.json`, `pflichtenheft-*.md`, `phase1-freigabe.md` (Klartext bzw. Buchungs- und Flugdaten; gitignored).
- Schlüssel, `.env`, Tokens: nie im Repo.

## Hinweis

`trip-data.json` enthält laut Projektdoku keine Buchungs-, PNR- oder Zahlungsdaten. Die Frage, ob Basisdaten (Hotel, Adresse, Koordinaten) öffentlich bleiben, ist offen.
