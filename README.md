# Silvester in Spanien

PWA für den Reisetag **29.12.2026 – 04.01.2027** in San Pedro del Pinatar.

## Repository-Inhalt

- `trip-data.json` – 7 Tage × 3 Tagesplan-Alternativen (Phase 1, freigegeben).

## Bewusst nicht eingecheckt

- `pflichtenheft-san-pedro-pwa-v1.6.md` und `phase1-freigabe.md` enthalten Buchungs- und Flugdaten.
- Der Anwendungscode folgt in Phase 2.

## Hinweis

`trip-data.json` enthält keine Buchungs-, PNR- oder Zahlungsdaten.

## Deployment (GitHub Pages)

- Repository: `https://github.com/BoeserBiker/silvester-in-spanien` (öffentlich)
- Pages: `https://boeserbiker.github.io/silvester-in-spanien/` (Build: GitHub Actions)
- Workflow: `.github/workflows/deploy-pages.yml`
- Der Workflow löst bei Änderungen unter `web/` auf `main` aus, führt `npm ci`,
  `npm test` und `npm run build` in `web/` aus, prüft `dist/index.html`,
  `dist/manifest.webmanifest` und die Abwesenheit von Sourcemaps und deployt
  danach mit `actions/deploy-pages`.
- Basis-Pfad: `/silvester-in-spanien/`. Über die Repository-Variable `PWA_BASE`
  lässt sich der Pfad ändern (z. B. `/` bei eigener Domain).
- Der Workflow ist bis Phase 2 passiv: Ohne `web/package.json` läuft er nicht.
- Der Klartext-Guard aus Spanish4VJ wird in Phase 2 mit der Verschlüsselungs-Pipeline
  und dem Anwendungscode angepasst.