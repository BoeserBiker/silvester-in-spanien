# Launch-Check Phase 2 – Silvester in Spanien

Stand: 26.12.2026 · Lauf 85 · Karte t_d7bb4778 · Live: https://boeserbiker.github.io/silvester-in-spanien/

> Lesehinweis: Nur Fakten aus Tool-Ausgaben dieses Laufs oder aus dokumentierten Vorgänger-Kommentaren. Was nicht geprüft wurde, steht als **offen**.

## Entscheidungen für Jörg

- ✅ [1a] Doku-Lauf 85 lokal committet lassen, aber **nicht pushen** (kein neuer Deploy). Risiko: Live bleibt auf dem bisherigen Build; Dokumentation ist lokal nur.
- ⬜ [1b] Dokumentation committen **und pushen** (Deploy-Workflow läuft erneut). Risiko: zusätzlicher Deploy-Lauf; Inhalt der Seite bleibt unverändert (nur `docs/`, nicht Pages-Output).
- ✅ [2a] Geräteprüfung 16a mit dem aktuellen Build (000d477) durchführen. Risiko: ohne sie bleibt der Launch-Pass offen (iOS-Standalone, Offline, Touch, Safe-Areas).
- ⬜ [2b] Launch ohne neue Geräteprüfung freigeben. Risiko: Fehler auf echten Geräten bleiben unentdeckt; Smoke nur Desktop/Headless.
- ✅ [3a] Vorgängerbestätigung der Live-Entschlüsselung (Kommentar 20:40, Passphrase von Jörg) übernehmen, erneute Prüfung nicht nötig. Risiko: im Lauf 85 nicht wiederholt.
- ⬜ [3b] Produktionsschlüssel für eine erneute Live-Prüfung bereitstellen. Risiko: Schlüssel liegt außerhalb dieser Werkzeugläufe; erst nach Bereitstellung möglich.

Antwort per Kurzcode: `alle wie markiert` oder `außer 2a`.

## Blocker vs. Restrisiko

- **Blocker: keiner.** Deployment, Live-URL und Build sind grün.
- **Restrisiko 1:** Geräteprüfung 16a offen (bei Jörg) – Launch-Pass hängt daran.
- **Restrisiko 2:** Live-Entschlüsselung mit Produktionsschlüssel nicht wiederholt (Vorgänger bestätigt).
- **Restrisiko 3:** Push der Doku (nur bei 1b) erzeugt einen weiteren Deploy-Lauf.
- **Restrisiko 4:** Screenshots konnte ich nicht auswerten (kein Bildmodell-Guthaben); die Kartenvorschau-Korrektur beruht auf Code und Headless-Tests.

## Prüfergebnisse (Lauf 85, gegen Live-Build 000d477)

| Prüfpunkt | Ergebnis | Beleg |
|---|---|---|
| Live-URL `/` | ✅ HTTP 200, text/html | `curl` (Lauf 85) |
| Manifest | ✅ HTTP 200, `application/manifest+json`, `start_url ./` | Lauf 85 |
| `data/trip.enc.json` live | ✅ HTTP 200, 6.573 B, Envelope (format/kdf/cipher/ciphertext), AES-256-GCM, 600000 Iterationen | Lauf 85 (Node) |
| Klartext im Live-Build | ✅ 0 Treffer für `"booking"`, `"hotel"`, `"contacts"` in den zwei JS/CSS-Bundles | Lauf 85 (`grep` per `curl`) |
| Klartext-Guard Repo | ✅ ok, 68 versionierte Dateien, keine Klartext-Buchungsdaten, `trip.enc.json` vorhanden | `npm run guard:plaintext` |
| Unit-Tests | ✅ 116/116, 0 Fail | `npm test` |
| Build | ✅ ok, 0 Sourcemaps | `npm run verify` (26.12.) |
| Layout 375/430/1280 | ✅ 7/21 Optionen je Breite, kein Horizontal-Overflow, Taxikarte vollständig sichtbar | `tests/e2e/layout.mjs` |
| Kartenvorschau mit Produktionsdaten | ✅ 63/63 Zustände sauber (21 Optionen × 3 Breiten), 78 Kartenergebnisse, alle 2-Karten-Optionen mit 2 ladenen Karten, kein `[object HTMLLIElement]`, keine Console-/Page-Fehler | `map-check-prod.mjs` (Produktions-Plaintext mit Testschlüssel) |
| Kartenspalte | ✅ ab 1280 in der linken Spalte (21/21 Zustände); mobil (375/430) über dem Tagesplan, sichtbar | `map-check-prod.mjs`, `mobile-probe.mjs` |
| Optionen ohne Ort | ✅ 9 leere Panels (begründet: kein Platzslot in dieser Option), keine Fehler | `map-check-prod.mjs` |
| Offline-Entschlüsselung (Produktionsdaten) | ✅ Entschlüsselung offline ok: 376 Zeilen, kein Testfixture-Marker, 2 Karten mit Offline-Hinweis, 0 Iframes (Karten benötigen Tiles), keine Fehler | `offline-prod.mjs` |
| Online-Entschlüsselung (Produktionsdaten) | ✅ 375 Zeilen, 2 Karten, 2 Iframes (OSM), 0 Offline-Hinweise | `offline-prod.mjs` |
| Offline vs. online | ⚠️ Offline 72 Zeichen länger und eine Zeile mehr; im Diff 113 Zeilen, ausschließlich Wetter-, Zeit- und Empfehlungstext plus Offline-Kartenhinweis; Tagesplanstruktur und Slots unverändert (keine Slot-/Tageszeilen im Diff) | `diff` der `offline-prod`-Textsnapshots |
| Cold-Start offline | ✅ 2 Karten, 0 Iframes, 2 Offline-Hinweise, kein `[object]` | `map-check-prod.mjs` |
| CI / Deploy | ✅ Run 51867567451 success (Push 000d477) | `gh run list` (Lauf 85) |
| Live-Asset-Hash = lokal | ✅ `index-Bzw_AW79.js` / `index-CEtRQr_H.css` = Build nach 000d477 | Lauf 85 |
| Gerätetest 16a | ⏳ offen | bei Jörg |

### Ursache des `live-check.mjs`-Exit 1 (Harness, kein Produktbefund)

- Der Harness schreibt das Testfixture in `silvester-shell-v2` / `silvester-runtime-v2`; der Service Worker liefert offline aber den vorgecachten **Produktions-Payload** (200, 6.573 B, `eq: false`).
- Die Assertion erwartet fälschlich das Fixture. Produktverhalten ist „offline nutzbar“.
- Ersatzprüfung mit Produktionsdaten: `offline-prod.mjs` entschlüsselt offline erfolgreich (siehe Tabelle).

### Offline-vs-online: Ursache geklärt

- Unterschied ist kein Rendering-Bug: Online liefert die Live-Wetterquelle (Zeiten 17:52/17:53, Max 18 °/Min 8 °), offline der eingebettete Snapshot („Stand: heute, 01:11 Uhr“, Max 16 °/Min 7 °) plus den Offline-Kartenhinweis.
- Tagesplan, Slots, Notizen und Kartenpositionen bleiben gleich (keine Slot-/Tageszeilen im Diff).

## Akzeptanzkriterien (Karte t_d7bb4778)

- Live-URL lädt: ✅
- Daten entschlüsseln: ✅ Testfixture/Produktionsdaten lokal und offline; Live mit Produktionsschlüssel laut Vorgänger (6bd97ed) bestätigt, hier nicht wiederholt
- Offline nutzbar: ✅ SW kontrolliert, Offline-Entschlüsselung ok, Karten-Hinweis bei fehlenden Tiles
- Keine Sourcemaps: ✅ 0 laut Build (26.12.)
- Workflow erfolgreich: ✅ 51867567451 success
- Launch-Check bestanden: ⏳ offen bis Geräteprüfung 16a (bei Jörg)

## Hinweise zum Repo

- Dieses Dokument ist lokal committet; Push/Deploy erst nach Freigabe (Entscheidung 1a/1b).
- Harness-Skripte liegen außerhalb des Repos unter `~/.hermes/cache/scratch/s4vj-tools/`.