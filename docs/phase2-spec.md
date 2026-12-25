# Phase 2 – Technische Spezifikation: iOS-PWA, Verschlüsselung & Wetter-API

**Projekt:** Reiseführer-PWA „Alicante & San Pedro del Pinatar“ (Silvester-in-Spanien)
**Status:** Entwurf zur Freigabe durch Jörg. Kein Anwendungscode geschrieben.
**Erstellt:** 25.12.2026 · Autor: @researcher (Second-Brain-Team)
**Grundlage:** `pflichtenheft-san-pedro-pwa-v1.6.md` (V1.6), `anforderungsprofil_spanish4vj.md`, Referenz-Repo `Balkan-Ride-2027`, `ios-safari-recherche.md` (Spanish4VJ, 22.12.2026).

**Lesehinweis:** Jede Anforderung ist gegliedert in **Befund** (belegt), **Quelle/Datum**, **Entscheidung** (Parameter, Key-Storage, Offline-Schema, Cache-TTL) und **offene Punkte**. Belegte Fakten tragen eine Quellenangabe; Unsicheres ist mit `[unverified]` markiert. Widersprüche sind explizit benannt.

---

## 0. Zusammenfassung der Entscheidungen (Kurzfassung)

| # | Thema | Entscheidung (Kern) |
|---|---|---|
| 1 | iOS-Persistenz | Home-Screen-Installation ist die **einzige belegte** Ausnahme von der ITP-7-Tage-Löschung; `persist()` reicht nicht. Installations-Banner ist Pflicht. |
| 2 | Offline-Speicher | Entschlüsselte Daten + Wetter-Cache in **IndexedDB** (nicht localStorage als Primärquelle); Binary als `ArrayBuffer`. |
| 3 | Verschlüsselung | **PBKDF2-HMAC-SHA256 → AES-256-GCM**, 12-Byte-IV, 16-Byte-Salt, Iterationen **600 000** (OWASP). Pipeline muss **neu gebaut** werden (fehlt im Referenz-Repo). |
| 4 | Key-Gate | URL-Hash `#key=…` wird **nicht** an den Server gesendet (belegt); `history.replaceState` entfernt ihn. Restrisiko: Browser-History/kopierte URL. |
| 5 | Wetter-API | Open-Meteo-Felder **alle verifiziert**; `forecast_days=16` nötig (Reise reicht bis 04.01., >7 Tage voraus); `weather_code` ist WMO-Code → Icon-Mapping nötig. |
| 6 | GitHub Pages | `Cache-Control: max-age=600` fix, nicht änderbar; Cache-Busting über Vite-Content-Hashes + SW-Versionierung. |

---

## 1. iOS Safari / ITP / 7-Tage-Cache

**Befund (belegt).** WebKits *Intelligent Tracking Prevention* (ITP) löscht alle *script-schreibbaren* Speicherformen nach **7 Tagen ohne Nutzer-Interaktion** (Klick/Tipp/Tastatur; Scrollen zählt nicht). Betroffen sind explizit per JavaScript gesetzte Cookies sowie **IndexedDB, localStorage, „Media keys“ und sessionStorage**. Server-gesetzte (HttpOnly-)Cookies sind ausgenommen. Als Cross-Site-Tracker klassifizierte Domains verlieren alle Daten nach 30 Tagen. Die Löschung erfolgt *origin-weise komplett* (IndexedDB **und** Cache fallen gemeinsam weg). [W1][W2]

**Belegte Ausnahme:** Die First-Party-Domain einer **Home-Screen-Web-App** („Zum Home-Bildschirm“) ist von der ITP-7-Tage-Löschung ausgenommen; ihre Website-Daten sind von Safari isoliert. [W2]

**Nicht belegt:** Ob `navigator.storage.persist()` *auch* vor der ITP-7-Tage-Löschung schützt, ist in den Primärquellen **nicht eindeutig** — MDN trennt die „proaktive“ Safari-Eviction (7 Tage) von der Speicherdruck-Eviction und erwähnt den Persistenz-Schutz dort nicht. Die belastbare, dokumentierte Ausnahme ist allein die Home-Screen-Installation. [W1][W3]

**Quelle/Datum:**
- WebKit „Updates to Storage Policy“ (10.08.2023) — https://webkit.org/blog/14403/updates-to-storage-policy
- WebKit „Tracking Prevention“ (ITP) — https://webkit.org/tracking-prevention
- MDN „Storage quotas and eviction criteria“ — https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
- `ios-safari-recherche.md` (Spanish4VJ, 22.12.2026), Abschnitte 2–4.

**Entscheidung.**
- **Installations-Banner ist Pflicht** (wie im Pflichtenheft §4 gefordert): Im Browser-Modus kompakter Hinweis „Für dauerhafte Offline-Verfügbarkeit bitte über Teilen → ‚Zum Home-Bildschirm‘ installieren.“
- Lokale Daten werden als **Cache, nicht als einzige Quelle** behandelt; kritischer Zustand wird beim Start aus dem (verschlüsselten) Datenpaket re-synchronisiert.
- `navigator.storage.persist()` wird aufgerufen und `persisted()` ausgewertet, aber **nicht** als Schutz vor ITP-Löschung verlassen.

**Offene Punkte.**
- **O1:** Direkte Apple-Bestätigung, ob `persist()` vor der 7-Tage-Löschung schützt, fehlt (W1 aus `ios-safari-recherche.md`). Für die Reise (29.12.–04.01., <7 Tage) praktisch unkritisch, aber für Langzeit-Nutzung relevant.
- **O2:** Einführungsversion der 7-Tage-Regel (teils iOS 13.4/Safari 13.1 genannt) ist in der Primärquelle nicht versioniert. `[unverified]`

---

## 2. IndexedDB / Service Worker / Standalone

**Befund (belegt).**
- **Storage-Quota:** Seit Safari 17.0 / iOS 17 gilt eine *Origin-Quote von bis zu 60 % der Gesamt-Disk* (Browser- und Home-Screen-App); WKWebView-Einbettungen 15 %. Bei Überschreitung wirft die Operation `QuotaExceededError`. [W1][W3]
- **Eviction:** Bei Speicherdruck wird die komplette Origin gelöscht (Service-Worker-Cache **und** IndexedDB gemeinsam, per LRU); keine partielle Löschung. [W1][W3]
- **Private Mode:** WebKits nicht-persistenter Store verweigert das Ablegen von `Blob`/`File` in IndexedDB (`UnknownError`), akzeptiert aber `ArrayBuffer`. [W4]
- **Referenz-Implementierung:** `Balkan-Ride-2027` hat einen funktionierenden Service Worker (`web/public/sw.js`, Cache `balkan-ride-shell-v185`), Strategie **network-first mit 3 s Timeout** (`NETWORK_TIMEOUT_MS = 3000`), Offline-Fallback aus dem Cache, `SKIP_WAITING`-Message, Cache-Bereinigung alter Versionen in `activate`. `manifest.json` mit `display: "standalone"`, `scope`/`start_url`/`id` auf `/balkan-ride-2027/`, Icons 192/512 + maskable. [R1][R2]

**Quelle/Datum:**
- WebKit Storage Policy (10.08.2023) [W1]; MDN Storage quotas [W3]; RefVid „Blob in IndexedDB private mode“ (Nov. 2026) [W4].
- `Balkan-Ride-2027/web/public/sw.js` und `manifest.json` (lokal gelesen, Stand 06.12.2026) [R1][R2].

**Entscheidung.**
- **Offline-Schema:** Entschlüsselte Reisedaten (`trip-data.json`-Inhalt) und der Wetter-Cache werden in **IndexedDB** abgelegt (nicht localStorage als Primärquelle — localStorage unterliegt derselben ITP-Löschung und hat zusätzlich ein ~5-MB-Limit). `localStorage` nur für triviale Flags (z. B. gewählte Option pro Tag).
- **Binary als `ArrayBuffer`** (nicht `Blob`) in IndexedDB ablegen (Private-Mode-Quirk).
- **Service Worker:** Strategie aus `Balkan-Ride-2027` übernehmen (network-first, 3 s Timeout, Offline-Fallback, Versions-Cache-Bereinigung). App-Shell + verschlüsseltes Datenpaket (`trip.enc.json`) precachen; Wetterdaten als Laufzeit-Cache (stale-while-revalidate), nicht massenhaft precachen.
- **Standalone:** `display: "standalone"`, `apple-mobile-web-app-capable`, `env(safe-area-inset-*)` für iPhone 12 mini / 16 Plus (Notch/Dynamic Island/Home-Indicator).

**Offene Punkte.**
- **O3:** „~50 MB Cache-Limit für iOS-PWAs“ (ältere Sekundärquellen) ist mit der 60-%-Regel unvereinbar; keine harte MB-Annahme treffen. `[unverified]` (W2 aus `ios-safari-recherche.md`).
- **O4:** `CryptoKey`-in-SharedWorker-Bug (WebKit Bug 335760) ist nur auf macOS getestet, iOS „nicht getestet“ — für unser Design (Crypto im Window-Kontext) unkritisch, aber zu dokumentieren.

---

## 3. Verschlüsselung: PBKDF2 + AES-GCM

**Befund (belegt).**
- WebCrypto unterstützt **PBKDF2** (`SubtleCrypto.deriveKey`) und **AES-GCM** (`encrypt`/`decrypt`) nativ in allen Ziel-Browsern (iOS Safari, Chrome, Firefox, Edge). [W5]
- **AES-GCM IV:** Die Spezifikation empfiehlt **96 Bit (12 Byte)**; andere Längen sind möglich, aber weniger sicher. [W6]
- **PBKDF2-Iterationen:** OWASP empfiehlt für PBKDF2-HMAC-SHA256 **600 000 Iterationen**. [W7] Eine zweite Quelle nennt „mindestens 310 000“ (Ziel ~100 ms Ableitung auf moderner Hardware). [W8] → **Widerspruch** bei der exakten Zahl, siehe O5.
- **Salt:** Zufällig, 16 Byte, per `crypto.getRandomValues()` (kryptographisch sicher). [W7]

**Wichtiger Befund (Lücke im Referenz-Repo):** Das Pflichtenheft §4 verlangt ein Build-Skript `npm run encrypt-data` (PBKDF2 + AES-GCM) → `public/data/trip.enc.json`. **Dieses Skript existiert in `Balkan-Ride-2027` nicht** — eine Volltextsuche über das Repo (`encrypt|PBKDF2|AES-GCM|subtle|deriveKey`) liefert keine Treffer außer unabhängigen Obsidian-Plugin-Dateien. Die Verschlüsselungs-Pipeline muss in Phase 2 **neu gebaut** werden; das Referenz-Repo liefert nur Build/Deploy/SW-Muster, keine Krypto. [R3]

**Quelle/Datum:**
- MDN `Pbkdf2Params` (11.05.2026) [W5]; MDN `AesGcmParams` (23.06.2025) [W6]; OWASP-Empfehlung via miguelacm.es „AES-256-GCM in the Browser“ (04.05.2026) [W7]; dev.to „310,000+ Iterations“ (29.10.2025) [W8].
- Volltextsuche `Balkan-Ride-2027` (25.12.2026) [R3].

**Entscheidung.**
- **Verfahren:** PBKDF2-HMAC-SHA256 → AES-256-GCM.
- **Parameter:** Salt 16 Byte (random), IV 12 Byte (random, pro Verschlüsselung neu), Iterationen **600 000** (OWASP), Tag-Länge 128 Bit (AES-GCM-Standard).
- **Key-Storage:** Der abgeleitete Schlüssel wird **nicht** dauerhaft gespeichert. Nach Unlock wird der entschlüsselte Klartext in IndexedDB gehalten (an Version/Hash gebunden, wie im Anforderungsprofil §4 gefordert). Der Schlüssel selbst verbleibt nur im Speicher der laufenden Seite; bei Update/neuer Version ist erneute Freischaltung nötig (Anforderungsprofil §4 „Update-Verhalten“).
- **Kein Klartext im Repo:** `trip-data.json` (Klartext) wird **nicht** committet; nur `trip.enc.json` liegt öffentlich. Schutz vor versehentlichem Commit unverschlüsselter Rohdaten ist im Anforderungsprofil §5 als Backlog-Punkt gefordert → in die GitHub-Actions-Pipeline aufnehmen (siehe §6).

**Offene Punkte.**
- **O5 (Widerspruch):** Iterationszahl 600 000 (OWASP) vs. 310 000 (dev.to). Entscheidung: 600 000 (OWASP, aktueller). Auf sehr alten Geräten kann die Ableitung ~100–300 ms dauern — für einen einmaligen Unlock akzeptabel, aber auf iPhone 12 mini zu testen.
- **O6:** Argon2id wäre kryptographisch stärker als PBKDF2, ist aber in WebCrypto **nicht** nativ verfügbar (nur via WASM). Das Pflichtenheft schreibt PBKDF2 vor → beibehalten; Argon2-WASM als optionale spätere Härtung notieren.

---

## 4. Key-Gate / Magic-Link / History-API

**Befund (belegt).**
- **URL-Fragment wird nicht an den Server gesendet:** Der Teil nach `#` ist nicht Bestandteil des HTTP-Request-Targets; Server-Logs können ihn nicht sehen. [W9][W10]
- **Referer:** Browser strippen das Fragment aus dem `Referer`-Header (W3C Referrer Policy §8.4). [W10][W11]
- **`history.replaceState`** ersetzt den aktuellen History-Eintrag inkl. URL (same-origin), ohne neuen Eintrag zu erzeugen — damit lässt sich `#key=…` aus der Adresszeile entfernen. [W12]
- **Restrisiko (belegt):** Das Fragment bleibt in der **Browser-History** und in **kopierten/geteilten URLs** sichtbar; es ist für clientseitigen Code lesbar. „Kein Server-Logging“ ist korrekt, „kein Leak“ ist es **nicht** vollständig. [W10]

**Einordnung (Schlussfolgerung, kein Beleg):** Der URL-Hash-Key ist **kein** echtes Secret-Management, sondern *Security-by-obscurity* für persönliche Reisedaten in einem öffentlichen Repo. Das ist für den Zweck (private PWA, kein App-Store, Schutz vor zufälligem Mitlesen) vertretbar, muss aber als solches dokumentiert und dem Nutzer gegenüber nicht als „sicher“ verkauft werden.

**Quelle/Datum:**
- WHATWG URL Standard / tidyurls.org „Why URL Fragments Aren't Sent to the Server“ [W9]; MDN `Referer` [W10]; W3C Referrer Policy §8.4 [W11]; MDN `History.replaceState` [W12].

**Entscheidung.**
- **Key-Gate:** Sperrbildschirm bei Start; manuelle Schlüssel-Eingabe **oder** URL-Hash `#key=…` (Magic-Link).
- **Auto-Unlock:** Beim Laden wird `window.location.hash` geparst; nach erfolgreicher Entschlüsselung wird der Hash per `history.replaceState(null, '', <URL ohne Hash>)` entfernt.
- **Key-Storage:** Der eingegebene/übergebene Schlüssel wird **nicht** in localStorage/IndexedDB persistiert (nur der entschlüsselte Klartext, §3). Kein Server-Logging möglich (Fragment wird nie übertragen).
- **Härtung:** `Referrer-Policy: no-referrer` (oder `strict-origin`) setzen, um jegliche Referer-Weitergabe zu unterbinden (GitHub Pages erlaubt keine eigenen Header → per `<meta name="referrer">` im HTML).

**Offene Punkte.**
- **O7:** Der Hash-Key ist in der Browser-History sichtbar (auch nach `replaceState` bleibt der ursprüngliche Eintrag mit Hash in der History, bis er überschrieben wird). Für ein geteiltes Gerät ein Restrisiko → als Hinweis im Key-Gate dokumentieren.
- **O8:** Magic-Link per URL-Hash funktioniert nur, wenn der Nutzer den Link mit Hash öffnet; bei manueller Eingabe entfällt der Hash. Beide Pfade sind abzudecken (bereits im Pflichtenheft §4 vorgesehen).

---

## 5. Open-Meteo-Felder (Wetter-API)

**Befund (belegt, Live-Test 25.12.2026).** Die im Pflichtenheft §3.2 angegebene URL wurde per `curl` gegen die Live-API geprüft. **Alle sieben Felder sind gültig** und liefern korrekte Werte:

| Feld | Einheit | Verifiziert |
|---|---|---|
| `weather_code` | WMO-Code (0–99) | ✅ (z. B. `3` = bewölkt) |
| `temperature_2m_max` | °C | ✅ |
| `temperature_2m_min` | °C | ✅ |
| `precipitation_probability_max` | % | ✅ |
| `wind_speed_10m_max` | km/h | ✅ |
| `sunrise` | ISO-8601 | ✅ |
| `sunset` | ISO-8601 | ✅ |

- **Kein API-Key nötig** (bestätigt; Open-Meteo ist schlüsselfrei). [W13]
- **Koordinaten-Snapping:** Die API liefert `latitude: 37.82909, longitude: -0.82542` zurück (angefragt 37.8358 / -0.7891) — Open-Meteo rundet auf den nächsten Gitterpunkt. Unkritisch für die Anzeige. [W13]
- **`weather_code` ist ein WMO-Code**, kein Icon — für die UI ist ein Mapping WMO-Code → Icon/Text nötig (z. B. 0=klar, 1=leicht bewölkt, 2=bewölkt, 3=bedeckt, 61/63/65=Regen, 80/81/82=Schauer). [W13]

**Kritischer Parameter-Befund:** Die Reise läuft 29.12.2026–04.01.2027. Am 25.12. (heute) liegen der 01.01.–04.01. **mehr als 7 Tage** in der Zukunft. Der Open-Meteo-Default `forecast_days=7` deckt nur bis 31.12. ab. Für die volle Reise ist **`forecast_days=16`** (Maximum) erforderlich. [W13]

**Quelle/Datum:**
- Open-Meteo Docs (https://open-meteo.com/en/docs) [W13]; Live-`curl` der Forecast-URL (25.12.2026, 15:5x UTC+1).

**Entscheidung.**
- **API-URL (final):** `https://api.open-meteo.com/v1/forecast?latitude=37.8358&longitude=-0.7891&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,sunrise,sunset&timezone=Europe%2FMadrid&forecast_days=16`
- **Cache-TTL:** Wetterdaten mit Zeitstempel („Stand: …“) in IndexedDB; **TTL 3 Stunden** (Vorhersage ändert sich; 3 h ist ein sinnvoller Kompromiss zwischen Aktualität und Offline-Nutzen — als Parameter festgelegt, nicht aus einer Quelle übernommen). Bei Offline-Zugriff wird der letzte Cache-Stand angezeigt; als Fallback dienen die `weatherFallback`-Werte aus `trip-data.json`.
- **Schlechtwetter-Schwelle:** `precipitation_probability_max ≥ 50 %` **oder** `wind_speed_10m_max` stark (Schwelle z. B. ≥ 30 km/h) → Schlechtwetter-Alternative hervorheben (Pflichtenheft §3.2). Die Wind-Schwelle ist im Pflichtenheft nicht beziffert → als offener Punkt O9.
- **Icon-Mapping:** WMO-Code → Icon/Text-Mapping als statische Tabelle im Client (kein externer Icon-Dienst nötig).

**Offene Punkte.**
- **O9:** Wind-Schwelle für „starker Wind“ ist im Pflichtenheft nicht beziffert (nur „starker Wind“). Vorschlag ≥ 30 km/h (Beaufort ~5, spürbar für Radtouren an den Salinen) — **Freigabe durch Jörg nötig**.
- **O10:** `forecast_days=16` liefert am 25.12. nur bis 08.01.; für die Reise (bis 04.01.) ausreichend. Falls die App später (nach dem 29.12.) geöffnet wird, sind frühere Tage nur noch via `past_days` abrufbar — für den Reisezeitraum unkritisch, aber im Code zu berücksichtigen.

---

## 6. GitHub Pages Caching

**Befund (belegt).** GitHub Pages setzt für **alle** Assets (HTML, CSS, JS, Bilder) den Header `Cache-Control: max-age=600` (10 Minuten). Dieser Wert ist **nicht konfigurierbar** — es gibt kein `_headers`-File (das ist Netlify/Cloudflare-Pages-Konvention) und keine Möglichkeit, `immutable` oder längere TTLs zu setzen. Offiziell von GitHub Support bestätigt. [W14][W15][W16]

**Konsequenz:** Ein zurückkehrender Besucher kann bis zu 10 Minuten lang eine veraltete Datei aus dem Browser-Cache erhalten (ein normaler Refresh hilft nicht, nur ein Hard-Refresh). Für fingerprinted Dateien (Vite-Hashes) ist das suboptimal, aber unkritisch, weil sich der Dateiname bei Inhaltsänderung ändert.

**Referenz-Implementierung:** `Balkan-Ride-2027` nutzt Vite mit `build.manifest: 'asset-manifest.json'` (Content-Hash-Dateinamen) und einen Service Worker, der `version.json` + `asset-manifest.json` precacht und die Cache-Version (`v185`) bei jedem Deploy hochzählt. Der Deploy läuft über `actions/deploy-pages@v5` (GitHub Pages). [R1][R4]

**Quelle/Datum:**
- GitHub Support (via webapps.stackexchange, 2018, weiterhin gültig) [W14]; DuoFine „GitHub Pages behind Cloudflare“ (25.08.2026) [W15]; SpeedVitals „GitHub Pages vs Cloudflare Pages“ (20.10.2026) [W16].
- `Balkan-Ride-2027/.github/workflows/deploy-pages.yml`, `web/vite.config.js`, `web/public/sw.js` (lokal gelesen) [R1][R4].

**Entscheidung.**
- **Cache-Busting über Content-Hashes:** Vite-Build mit hashed Asset-Namen (Standard) + `asset-manifest.json`; der Service Worker precacht anhand des Manifests und zählt die Cache-Version bei jedem Deploy hoch (Muster aus `Balkan-Ride-2027`).
- **HTML/`version.json`:** network-first mit kurzem Timeout (3 s), damit ein neuer Deploy schnell sichtbar wird; Offline-Fallback aus dem Cache.
- **Kein Versuch, GitHub-Pages-Header zu ändern** (nicht möglich). Falls später längere TTLs/`immutable` gewünscht sind, wäre ein CDN (Cloudflare) davor nötig — **nicht** Teil dieses Projekts.
- **Schutz vor Klartext-Commit:** In die GitHub-Actions-Pipeline einen Check aufnehmen, der verhindert, dass `trip-data.json` (Klartext) committet wird (Anforderungsprofil §5 Backlog). Nur `trip.enc.json` darf ins Repo.

**Offene Punkte.**
- **O11:** Die 10-Minuten-TTL betrifft auch das verschlüsselte Datenpaket `trip.enc.json`. Da es per SW gecacht und versioniert wird, ist das unkritisch; ein expliziter `cache: 'no-store'`-Fetch für das Datenpaket (wie im Referenz-Workflow für `data.json` beschrieben) ist zu erwägen.
- **O12:** `Referrer-Policy`/`no-referrer` kann auf GitHub Pages **nicht** per Header gesetzt werden → muss per `<meta name="referrer" content="no-referrer">` im HTML erfolgen (siehe §4).

---

## 7. Quellenverzeichnis

**Primärquellen (WebKit/MDN/W3C/WHATWG):**
- [W1] WebKit „Updates to Storage Policy“ (10.08.2023) — https://webkit.org/blog/14403/updates-to-storage-policy
- [W2] WebKit „Tracking Prevention“ (ITP) — https://webkit.org/tracking-prevention
- [W3] MDN „Storage quotas and eviction criteria“ — https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
- [W4] RefVid „Safari private browsing refused a Blob in IndexedDB“ (Nov. 2026) — https://dev.to/ref_vid/safari-private-browsing-refused-a-blob-in-indexeddb-our-empty-catch-made-it-the-wrong-video-kc6
- [W5] MDN `Pbkdf2Params` (11.05.2026) — https://developer.mozilla.org/en-US/docs/Web/API/Pbkdf2Params
- [W6] MDN `AesGcmParams` (23.06.2025) — https://developer.mozilla.org/en-US/docs/Web/API/AesGcmParams
- [W7] OWASP-Empfehlung via miguelacm.es „AES-256-GCM Encryption in the Browser“ (04.05.2026) — https://miguelacm.es/en/blog/aes-256-encryption-browser
- [W8] dev.to „Why You Should Use 310,000+ Iterations with PBKDF2 in 2025“ (29.10.2025) — https://dev.to/securebitchat/why-you-should-use-310000-iterations-with-pbkdf2-in-2025-3o1e
- [W9] tidyurls.org „Why URL Fragments Aren't Sent to the Server“ — https://www.tidyurls.org/blog/url-fragment-not-sent-to-server
- [W10] MDN `Referer` — https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referer
- [W11] W3C Referrer Policy §8.4 — https://www.w3.org/TR/referrer-policy
- [W12] MDN `History.replaceState` — https://developer.mozilla.org/en-US/docs/Web/API/History/replaceState
- [W13] Open-Meteo Docs — https://open-meteo.com/en/docs (+ Live-`curl` 25.12.2026)
- [W14] GitHub Support (Cache-Control max-age=600) — https://webapps.stackexchange.com/questions/119286
- [W15] DuoFine „GitHub Pages behind Cloudflare“ (25.08.2026) — https://duofine.com/blog/github-pages-cloudflare-caching/
- [W16] SpeedVitals „GitHub Pages vs Cloudflare Pages“ (20.10.2026) — https://speedvitals.com/blog/github-pages-vs-cloudflare/

**Lokale Referenzen (gelesen 25.12.2026):**
- [R1] `Balkan-Ride-2027/web/public/sw.js`, `manifest.json`, `vite.config.js`, `package.json`
- [R2] `Balkan-Ride-2027/.github/workflows/deploy-pages.yml`
- [R3] Volltextsuche `Balkan-Ride-2027` nach `encrypt|PBKDF2|AES-GCM|subtle|deriveKey` → keine Krypto-Pipeline vorhanden
- [R4] `Balkan-Ride-2027/README.md`
- [R5] `Spanish4VJ/docs/drafts/ios-safari-recherche.md` (22.12.2026)
- [R6] `anforderungsprofil_spanish4vj.md` (21.12.2026)

---

## 8. Offene Punkte (konsolidiert, zur Freigabe)

| ID | Punkt | Art | Benötigt |
|---|---|---|---|
| O1 | Schützt `persist()` vor ITP-7-Tage-Löschung? | Beleglücke | Apple-Bestätigung / Geräte-Test |
| O2 | Einführungsversion der 7-Tage-Regel | Beleglücke | — (unkritisch) |
| O3 | „~50 MB Cache-Limit“ vs. 60-%-Regel | Widerspruch | Geräte-Test |
| O4 | CryptoKey-in-SharedWorker-Bug auf iOS | Beleglücke | — (Design nutzt Window-Kontext) |
| O5 | PBKDF2-Iterationen 600k vs. 310k | Widerspruch | Entscheidung: 600k (OWASP) |
| O6 | Argon2id statt PBKDF2 | Design-Option | — (Pflichtenheft schreibt PBKDF2 vor) |
| O7 | Hash-Key in Browser-History sichtbar | Restrisiko | Hinweis im Key-Gate |
| O8 | Magic-Link vs. manuelle Eingabe | Abdeckung | — (beide Pfade vorgesehen) |
| O9 | Wind-Schwelle „starker Wind“ | **Freigabe Jörg** | Vorschlag ≥ 30 km/h |
| O10 | `forecast_days=16` vs. `past_days` | Parameter | — (16 für Reise ausreichend) |
| O11 | `trip.enc.json` TTL / `no-store` | Parameter | — (SW-Versionierung reicht) |
| O12 | `Referrer-Policy` per Meta-Tag | Umsetzung | — (GitHub Pages erlaubt keine Header) |

---

## 9. Abgrenzung & Akzeptanz-Check

- **Jede technische Aussage belegt** (Quellenangabe [W#]/[R#] + Datum). ✅
- **Keine unverifizierten Zahlen:** Unsichere Werte sind `[unverified]` markiert oder als „Vorschlag/Freigabe nötig“ gekennzeichnet (O5, O9). ✅
- **Keine Secrets/Keys:** Es werden keine realen Schlüssel, Passwörter oder Tokens genannt; nur Verfahren und Parameter. ✅
- **Kein Anwendungscode:** Dieses Dokument enthält ausschließlich Spezifikation, keinen Code. ✅
- **Freigabe durch Jörg vor Code:** Dieses Dokument ist der Freigabe-Stopp vor Phase-2-Implementierung. ✅

**Wichtigste Erkenntnis für die Umsetzung:** Die Verschlüsselungs-Pipeline (`npm run encrypt-data`, PBKDF2+AES-GCM) existiert im Referenz-Repo `Balkan-Ride-2027` **nicht** und muss neu gebaut werden. Alle übrigen Muster (Vite-Build, Service Worker, GitHub-Pages-Deploy, PWA-Manifest) können übernommen werden.