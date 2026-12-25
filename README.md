# Silvester in Spanien

PWA für den Reisetag **29.12.2026 – 04.01.2027** in San Pedro del Pinatar.

## Repository-Inhalt

- `trip-data.json` – 7 Tage × 3 Tagesplan-Alternativen (Phase 1, freigegeben).
- `web/` – Vite-App und PWA-Skelett (Phase 2): Build, Manifest, Service Worker,
  Base-Path, Tests und Build-Prüfung.
- `tools/generate-icons.py` – erzeugt die PWA-Icons (Pillow).

## Entwicklung (Phase 2)

Alle Befehle laufen in `web/`:

```sh
cd web
npm ci              # Abhängigkeiten aus package-lock.json
npm run dev         # Dev-Server: http://localhost:5173/silvester-in-spanien/
npm test            # Unit-Tests (Base-Path, Manifest, Service Worker, HTML)
npm run build       # Vite-Build + Build-Prüfung
npm run verify      # npm test && npm run build
npm run preview     # Vorschau des produktions-Builds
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
- **Keine Secrets:** keine `.env`, keine Keys/Tokens im Repo. Der Build prüft
  keine Sourcemaps und keine Klartext-Buchungsdaten (PNR, Expedia-Bestätigungs-
  nummer, Reiseplan-Nummer).

## Daten und Verschlüsselung

`trip-data.json` ist die öffentliche Tagesdatenquelle (Phase 1) und enthält keine
Buchungs-, PNR- oder Zahlungsdaten. Das verschlüsselte Safe-Datenpaket wird in
Phase 2 unter `web/public/data/trip.enc.json` erzeugt; der Service Worker cached es
optional und startet trotzdem, wenn es fehlt. Klartext-Buchungsdaten werden nicht
ausgeliefert (Build-Guard).

## Bewusst nicht eingecheckt

- `pflichtenheft-san-pedro-pwa-v1.6.md` und `phase1-freigabe.md` enthalten Buchungs- und Flugdaten.
- `design/` und `docs/` sind lokale Arbeitsdokumente (nicht Teil des Deployments).

## Hinweis

`trip-data.json` enthält keine Buchungs-, PNR- oder Zahlungsdaten.

## Deployment (GitHub Pages)

- Repository: `https://github.com/BoeserBiker/silvester-in-spanien` (öffentlich)
- Pages: `https://boeserbiker.github.io/silvester-in-spanien/` (Build: GitHub Actions)
- Workflow: `.github/workflows/deploy-pages.yml`
- Der Workflow löst bei Änderungen unter `web/**` auf `main` aus, führt `npm ci`,
  `npm test` und `npm run build` in `web/` aus, prüft `dist/index.html`,
  `dist/manifest.webmanifest`, das Build-Manifest und die Abwesenheit von
  Sourcemaps sowie Klartext-Buchungsdaten und deployt danach mit
  `actions/deploy-pages`.
- Basis-Pfad: `/silvester-in-spanien/`. Über die Repository-Variable `PWA_BASE`
  lässt sich der Pfad ändern (z. B. `/` bei eigener Domain).
- Der Klartext-Guard aus Spanish4VJ wird in Phase 2 mit der Verschlüsselungs-Pipeline
  und dem Anwendungscode angepasst.