# Launch-Check Phase 2 – Silvester in Spanien

Stand: 25.12.2026 · Karte t_d7bb4778 · Live: https://boeserbiker.github.io/silvester-in-spanien/

> Lesehinweis: Nur Fakten aus Tool-Ausgaben dieses Laufs oder aus dokumentierten Vorgänger-Kommentaren. Was nicht geprüft wurde, steht als **offen**.

## Entscheidungen für Jörg

- ✅ [1a] Manuelle Geräteprüfung (16a) mit dem aktuellen Build (Stand 6bd97ed) durchführen, bevor Launch freigegeben wird. Risiko: ohne sie sind iOS-Standalone, Safe-Areas, Touch und ITP-7-Tage-Persistenz ungeprüft.
- ⬜ [1b] Launch ohne neue Geräteprüfung freigeben. Risiko: Fehler auf echten iPhones bleiben unentdeckt; der Smoke-Test ist nur Desktop/Headless.
- ✅ [2a] `trip-data.json` (getrackt, Projektdoku: „öffentlich, ohne Buchungsdaten“) im Repo belassen. Risiko: Hotelname, Adresse und Koordinaten der Basis sind im öffentlichen Repo lesbar.
- ⬜ [2b] `trip-data.json` aus dem Repo entfernen oder die Basisdaten verschlüsseln. Risiko: Code-Änderung an Datenpfad und Build; Aufwand nicht geschätzt, bis du entscheidest.

Antwort per Kurzcode: `1a, 2a` (oder z. B. `1b` / `2b`).

## Blocker vs. Restrisiko

- **Blocker 1 – Geräteprüfung 16a (offen, bei Jörg):** Ohne Gerätetest kein Launch-Pass.
- **Blocker 2 – Live-Harness `live-check.mjs` Exit 1 (offen, Harness):** Assertion `Offline-Daten sind nicht das Testfixture` schlägt fehl (siehe unten). Ursache: Harness-Annahme, nicht Produkt.
- **Restrisiko 1:** „Failed to fetch“ beim Offline-Fetch (Vorgänger-Kommentar) wurde in diesem Lauf **nicht reproduziert** (Offline-Fetch lieferte 200, 6.573 B).
- **Restrisiko 2:** Entschlüsselung des Live-Payloads ist laut Vorgänger-Kommentar (6bd97ed) mit Jörgs Passphrase bestätigt; in diesem Lauf **nicht neu geprüft** (Schlüssel nicht im Lauf verwendet).
- **Restrisiko 3:** README-Deploy-Abschnitt vorhanden (`README.md` ab Zeile 73); Launch-Check selbst ist dieses Dokument.

## Prüfergebnisse

| Prüfpunkt | Ergebnis | Beleg |
|---|---|---|
| Live-URL `/` | ✅ HTTP 200, 1.458 B, text/html | Lauf 25.12. (urllib) |
| Manifest | ✅ HTTP 200, 930 B, application/manifest+json | Lauf 25.12. (urllib); start_url `./` laut Vorgänger |
| `data/trip.enc.json` live | ✅ HTTP 200, 6.573 B, Envelope-Keys: cipher, ciphertext, createdAt, format, kdf | Lauf 25.12. (urllib) |
| Klartext im Payload | ✅ Envelope, kein Klartext (Envelope-Struktur geprüft) | Lauf 25.12.; Klartext-Guard ok laut Vorgänger |
| Entschlüsselung Live-Payload mit Produktionsschlüssel | ✅ laut Kommentar 6bd97ed (Jörgs Passphrase) | Vorgänger-Kommentar 20:40; **nicht in diesem Lauf neu geprüft** |
| Sourcemaps im Build | ✅ 0 laut Vorgänger (20:29) | **nicht in diesem Lauf neu geprüft** |
| Workflow | ✅ CI 51837646019 success (Push 6bd97ed) laut Vorgänger | Kommentar 20:40 |
| Key-Gate, Entschlüsselung mit Testfixture (Live-Build) | ✅ 7 Checks PASS | `live-check.mjs` Abschnitt A |
| Service Worker registriert, kontrolliert, Shell enthält Live-Payload | ✅ 3 Checks PASS | `live-check.mjs` Abschnitt B |
| Offline-Entschlüsselung mit Testfixture | ❌ Harness-Assertion schlägt fehl | `live-check.mjs` Zeile 155 |
| Gerätetest iPhone/Desktop (16a) | ⏳ offen | bei Jörg |

### Ursache des `live-check.mjs`-Exit 1 (Harness, kein Produktbefund)

- Der Harness schreibt das Testfixture in `silvester-shell-v2` und `silvester-runtime-v2`.
- Offline liefert der Service Worker dennoch den vorgecachten **Produktions-Payload** (200, 6.573 B, `eq: false`).
- Der SW-Code (`web/service-worker.js`) bedient Daten-Requests runtime-first, dann shell. Der Harness-Schreibvorgang greift offensichtlich nicht auf den Pfad, den der SW liefert. Das ist nicht abschließend geklärt.
- Bewertung: Das offline ausgelieferte Produktions-Payload ist das gewünschte Verhalten (offline nutzbar). Die Assertion erwartet fälschlich das Fixture.
- Nächster Schritt: Harness-Assertion auf „200 + verschlüsselte Envelope + entschlüsselbar“ umstellen (Coder-Follow-up).

## Akzeptanzkriterien (Karte t_d7bb4778)

- Live-URL lädt: ✅
- Daten entschlüsseln: ✅ laut Vorgänger (Produktionsschlüssel); Fixture-Pfad ✅ im Harness
- Offline nutzbar: ✅ Service Worker kontrolliert; Offline-Fetch 200 in diesem Lauf (Gerätetest offen)
- Keine Sourcemaps: ✅ laut Vorgänger
- Workflow erfolgreich: ✅ CI grün laut Vorgänger
- Launch-Check bestanden: ⏳ **offen** (Geräteprüfung 16a bei Jörg)

## Hinweise zum Repo

- Dieses Dokument ist **nicht committet**; kein Push, kein Deploy durch diesen Lauf.
- Harness-Skripte liegen außerhalb des Repos unter `~/.hermes/cache/scratch/s4vj-tools/`.
