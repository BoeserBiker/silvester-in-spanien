# Silvester in Spanien

PWA für den Reisetag **29.12.2026 – 04.01.2027** in San Pedro del Pinatar.

## Repository-Inhalt

- `trip-data.json` – 7 Tage × 3 Tagesplan-Alternativen (Phase 1, freigegeben).
- `web/` – Vite-App und PWA (Phase 2): Build, Manifest, Service Worker,
  Base-Path, Tests und Build-Prüfung.
- `sensitive-data.json` – lokale Klartext-Quelle für das Safe-Datenpaket
  (nicht versioniert, gitignored).
- `tools/generate-icons.py` – erzeugt die PWA-Icons (Pillow).

## Entwicklung (Phase 2)

Alle Befehle laufen in `web/`:

```sh
cd web
npm ci              # Abhängigkeiten aus package-lock.json
npm run dev         # Dev-Server: http://localhost:5173/silvester-in-spanien/
npm test            # Unit-Tests (Base-Path, Manifest, Service Worker, HTML)
npm run build       # Vite-Build + Build-Prüfung
npm run verify      # npm test && guard:plaintext && build
npm run preview     # Vorschau des produktions-Builds
npm run encrypt-data  # sensitive-data.json → public/data/trip.enc.json (Schlüssel aus ENCRYPTION_KEY)
npm run guard:plaintext  # Klartext-Guard über den git-Track
```

- **Base-Path:** standardmäßig `/silvester-in-spanien/` (GitHub-Project-Seite).
  Über `PWA_BASE` überschreibbar, z. B. `PWA_BASE=/ npm run build` für eine eigene
  Domain oder das Wurzelverzeichnis. Der CI-Workflow setzt den Wert passend zum
  Repository.
- **PWA:** `web/manifest.webmanifest` nutzt `start_url`/`scope` als `./`, damit der
  Base-Path universell bleibt. `web/service-worker.js` arbeitet Network-First mit
  3-Sekunden-Timeout und Offline-Fallback; precacht die App-Shell aus dem Vite-
  Build-Manifest und optional das verschlüsselte Datenpaket unter
  `web/public/data/`.
- **Icons:** `web/icons/` (192/512 any + maskable, Apple-Touch-Icon). Neu erzeugen
  mit `python3 tools/generate-icons.py` (Pillow).
- **Keine Secrets:** keine `.env`, keine Keys/Tokens im Repo; der
  Produktionsschlüssel wird lokal festgelegt. Der Build prüft keine Sourcemaps
  und keine Klartext-Buchungsdaten (Marker/generische Muster via Guard).

## Daten und Verschlüsselung

`trip-data.json` ist die öffentliche Tagesdatenquelle (Phase 1) und enthält keine
Buchungs-, PNR- oder Zahlungsdaten. Die sensiblen Daten (Flüge/PNR, Hotel/Kontakte,
Transfer, Reminder, Notfallkontakte) liegen lokal in `sensitive-data.json`
(gitignored) und werden mit `npm run encrypt-data` (PBKDF2-HMAC-SHA256,
600 000 Iterationen → AES-256-GCM) nach `web/public/data/trip.enc.json`
verschlüsselt; nur diese Datei wird versioniert. Der Key-Gate entschlüsselt sie im
Browser nach manueller Eingabe oder Magic-Link (`#key=…`) und entfernt den Hash per
`history.replaceState`; der Schlüssel wird nicht persistiert. Der Service Worker
cached das Paket optional – offline entsperrbar nach dem ersten Zugriff.
`npm run guard:plaintext` prüft den git-Track (kein Klartext,
`sensitive-data.json` nicht versioniert, `trip.enc.json` versioniert);
`npm run build` prüft das Paket und scannt `dist/`. Der Produktionsschlüssel wird
lokal festgelegt und nicht in Repo/Chat/Card gespeichert; Testschlüssel nur für
die Pipeline.

## Bewusst nicht eingecheckt

- `sensitive-data.json` und `web/tests/sensitive-markers.json` enthalten
  Klartext-/lokale Marker und sind gitignored.
- `pflichtenheft-san-pedro-pwa-v1.6.md` und `phase1-freigabe.md` enthalten Buchungs- und Flugdaten.
- `design/` und `docs/` sind lokale Arbeitsdokumente (nicht Teil des Deployments).

## Hinweis

`trip-data.json` enthält keine Buchungs-, PNR- oder Zahlungsdaten.

## Deployment (GitHub Pages)

- Repository: `https://github.com/BoeserBiker/silvester-in-spanien` (öffentlich)
- Pages: `https://boeserbiker.github.io/silvester-in-spanien/` (Build: GitHub Actions)
- Workflow: `.github/workflows/deploy-pages.yml`
- Der Workflow löst bei Änderungen unter `web/**` auf `main` aus, führt `npm ci`,
  `npm test`, `npm run guard:plaintext` und `npm run build` in `web/` aus, prüft `dist/index.html`,
  `dist/manifest.webmanifest`, das Build-Manifest und die Abwesenheit von
  Sourcemaps sowie Klartext-Buchungsdaten und deployt danach mit
  `actions/deploy-pages`.
- Basis-Pfad: `/silvester-in-spanien/`. Über die Repository-Variable `PWA_BASE`
  lässt sich der Pfad ändern (z. B. `/` bei eigener Domain).
- Der Klartext-Guard aus Spanish4VJ wird in Phase 2 mit der Verschlüsselungs-Pipeline
  und dem Anwendungscode angepasst.