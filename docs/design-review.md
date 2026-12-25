# Design-Review · Phase 2 · Reiseführer-PWA „Alicante & San Pedro del Pinatar“

**Task:** t_48291206 „Phase 2: Design-Paket prüfen“ · **Prüfer:** @designer · **Datum:** 25.12.2026
**Prüfgegenstand:** `design/` (index.html, screens.html, tokens.css, assets/flow-diagram.svg, README.md)
**Abgleich gegen:** `pflichtenheft-san-pedro-pwa-v1.6.md` Abschnitte 3.1–3.5 und 5.1 (zusätzlich 4 und 5.2 als Kontext), `trip-data.json`, `docs/phase2-spec.md`.
**Scope-Grenzen eingehalten:** kein Produktivcode, `tokens.css` (Themes) unverändert, keine Dateien außerhalb von `design/` und `docs/design-review.md` verändert, nichts gelöscht/verschoben/umbenannt.

---

## 1. Ergebnis in Kürze

- Das Design-Paket ist als **Entwurf brauchbar**, aber nicht in allen Pflichtpunkten vollständig.
- **Im Review behoben (5 Befunde):** kaputte Theme-Vorschau im Index, wirkungslose Desktop-Breitenbegrenzung, Key-Gate ohne Enter-Bestätigung, unvollständige Checkliste (3.5), fehlende ≤-3-km-Badges (3.4), uneinheitliche Screen-Nummern im Flussdiagramm.
- **Offen markiert:** 3.3 Tageswechsel über 7 Tage, 3.4 Karten-Links, 3.1 Notfallkontakte, 3.2 Wetter pro Tag, Wind-Schwelle, Freigabe der Gestaltungsrichtung.
- **Entscheidung nötig (nicht von mir geändert):** Kontrastproblem bei hellem `ink-muted` auf `bg-elevated` (Befund F-11, betrifft `tokens.css`, dort sind Themes gesperrt).
- **Unverifizierte Daten:** Die Silvester-Uhrzeit 21:00 stammt nicht aus dem Pflichtenheft (F-03) und ist jetzt als „ungeprüft“ markiert.

## 2. Methode & Prüfumgebung

| Prüfung | Werkzeug | Ergebnis |
|---|---|---|
| Vollständiger Lesetest Pflichtenheft, design/, docs/, trip-data.json | read_file / search_files | ✅ alle Dateien gelesen |
| Horizontaler Überlauf (Iframe-freie Simulation) bei 375, 430, 1280 px, Light & Dark | headless Chrome + Probe-Skript (Scratch-Kopie) | ✅ vor und nach den Fixes, siehe 2.1 |
| Touch-Ziele ≥ 44 × 44 px | Probe (Buttons, Segmente, Tabs, Textarea) | ✅ alle erfüllt; Checkboxen sind 24 px, die Klickfläche ist die Label-Zeile (≥ 44 px) |
| Theme-Vorschau im Index (`?theme=dark`) | headless Chrome, DOM-Dump der Iframe-Quellen | ❌ vor dem Fix (F-01), ✅ danach |
| Kontrast der Token-Kommentare | WCAG-Formel (Python-Skript in Scratch) | siehe 4. |
| Datenabgleich Screens ↔ trip-data.json ↔ Pflichtenheft | manueller Abgleich | siehe 3. und F-03, F-07 |

### 2.1 Viewport-Messung und Grenzen dieser Prüfung

- Die headless Chrome-Instanz lässt **keine Fensterbreite unter 500 px** zu (geprüft mit `--window-size`, `--headless=old` und `--headless=new`). Deshalb wurde die Breite für 375 und 430 px **simuliert**, indem der Body auf die Zielbreite begrenzt wurde. Die Layouts reagieren über Container Queries auf die `.wrap`-Breite, daher ist das aussagekräftig. Eine echte Messung auf einem iPhone 12 mini / 16 Plus steht aus.
- Gemessen wurde `maxRight` (rechter Rand aller sichtbaren Elemente) gegen die Viewport-Breite, weil `overflow-x: hidden` einen Scrollbalken verbergen würde.

| Viewport | Vorher | Nachher |
|---|---|---|
| 375 px Light/Dark | maxRight 375, kein Überlauf, Segment 309 px | unverändert ✅ |
| 430 px Light/Dark | maxRight 430, kein Überlauf, Segment 364 px | unverändert ✅ |
| 1280 px Light | **wrap 1280 px** (Begrenzung 1100 px wirkungslos) | wrap 1100 px, zentriert (links 90 px) ✅ |
| Index `?theme=dark` | **alle Iframes `theme=light`**, body `light` | alle Iframes `theme=dark` ✅ |

## 3. Anforderungsmatrix Pflichtenheft 3.1–3.5 und 5.1

Legende: ✅ abgedeckt · 🟡 teilweise · ⛔ offen. Verweise auf Befunde (F-xx) in Abschnitt 5.

### 3.1 Reise-Cockpit, Live-Begleitung, Taxi-Card

| Anforderung | Status | Umsetzung / Befund |
|---|---|---|
| Safe-Bereich (Flugdaten, Buchungscodes, Check-in/-out, Notfallkontakte), nach Schlüssel | 🟡 | Platzhalter in Screen 02, bewusst ohne Codes. **Notfallkontakte** fehlen, im Pflichtenheft ist keine Nummer belegt → offen (O-03). |
| 1-Klick-Vollbild Taxi-Card mit spanischem Text | ✅ | Screen 03. Text wortgleich zu §3.1 („Por favor, lléveme al Hotel Lodomar Spa & Talasoterapia“ + Adresse). Schließen-Button 56 px. |
| Live-Reminder: Ryanair Online-Check-in 28.12. 08:15, Bag-Drop 60 Min., Rückflug-Transfer 04.01. 06:30, Spa, Feiertage 31.12./01.01. | ✅ | Screen 02. Daten stimmen mit §2 und §3.1 überein (28.12. = 24 h vor 29.12., 08:15). |
| Vollbild-Taxi-Card „optimiert für 12 mini & 16 Plus“ | ✅ | Schriftgröße `clamp(1.75rem, 6vw, 2.5rem)`, geprüft bei 375 und 430 px ohne Überlauf. |

### 3.2 Tages-Wetter

| Anforderung | Status | Umsetzung / Befund |
|---|---|---|
| Pro Reisetag: Icon, Max/Min °C, Regen %, Wind km/h, Sonnenauf-/-untergang, Kleidungstipp | 🟡 | Screen 05 zeigt nur **29.12.** Die Wetterzeile in der Tageskarte (30.12.) wurde ergänzt. Regen, Wind und Sonnenzeiten sind nicht belegt und bleiben „—“ (F-09). Eine Wetterzeile für **alle 7 Tage** ist offen. |
| Tipp „Mild & sonnig – abends Jacke mitnehmen“ | ✅ | Screen 05. |
| Schlechtwetter-Hervorhebung bei Regen ≥ 50 % oder starkem Wind | 🟡 | Zustand als Beispiel-Box vorhanden. Die **Wind-Schwelle** ist nicht beziffert (Vorschlag ≥ 30 km/h, O9, Freigabe Jörg). |
| Offline-Cache mit Zeitstempel „Stand: …“ | ✅ | Zustand in Screen 05 beschrieben, Fallback aus `weatherFallback`. |
| Open-Meteo-URL ohne Key | ✅ (Hinweis) | Design unabhängig. Die URL im Pflichtenheft fragt **ohne** `forecast_days=16` an (F-17). |

### 3.3 Tagesplanung mit 3 Alternativen

| Anforderung | Status | Umsetzung / Befund |
|---|---|---|
| Segmented Control „Option 1/2/3“, gleich breit, Favorit lokal | 🟡 | Segmente 3 × gleich breit ✅ (Screen 04). **Favorit-Button** ergänzt, aber ohne Zustand (F-09). |
| Pflichtstruktur: Titel, Vormittag ≤ 3 km, Nachmittag, Abend (auswärts, ≤ 3 km), Schlechtwetter-Alternative | ✅ | Screen 04 zeigt Option 1 vom 30.12. mit allen Feldern, Werte stimmen mit `trip-data.json` überein. |
| Silvester-Fixpunkt 8er-Party in allen 3 Optionen | 🟡 | Als Karte dargestellt. **Uhrzeit 21:00 nicht im Pflichtenheft belegt** → als „ungeprüft“ markiert (F-03). |
| Umschalten über alle 7 Reisetage / 21 Optionen | ⛔ | Nur Tages-Badges in Screen 02. Tageswechsel-UI fehlt (F-10). |

### 3.4 POIs, Fahrradverleih, Restaurants

| Anforderung | Status | Umsetzung / Befund |
|---|---|---|
| Badge „≤ 3 km“ für Gehdistanzen | ✅ | Ergänzt für alle 4 Verleihe und alle 6 Restaurants (F-06). |
| Fahrradverleih mit Preis / WhatsApp | ✅ | Screen 08 (Mar Menor: Preis, WhatsApp). |
| Restaurants mit Öffnungs-Hinweisen 31.12./01.01. | ✅ | La Terracica geöffnet, Venezuela ungeprüft, Angru geschlossen (laut §3.4). |
| `mapsUrl`-Deep-Link und Koordinaten je POI | ⛔ | Nicht im Entwurf. Die Koordinaten der Phase-1-Daten sind fehlerhaft oder ungeprüft (F-07). |
| Adressen nicht belegter Lokale | 🟡 | Als „Adresse ungeprüft“ markiert (Casa el Huertano, Vista del Mar, El Rubio). |

### 3.5 Checklisten & Notizen

| Anforderung | Status | Umsetzung / Befund |
|---|---|---|
| Vor Abreise (Check-in, Bordkarten, Parkplatz, Rückflug-Transfer, Spa-Zeiten, Fahrräder) | ✅ | Screen 07. **Spa-Reservierung fehlte** und wurde ergänzt (F-05). |
| Koffer & Kleidung (Badezeug, Zwiebellook/Jacke/Schal, bequeme Schuhe, rote Unterwäsche) | ✅ | Screen 07 ergänzt (F-05). Vorher fehlten 3 von 4 Punkten. |
| Vor Ort (12 Uvas & Cava) | ✅ | Screen 07. |
| Notiz- & Treffpunkt-Feld | ✅ | Screen 07, Textarea ≥ 96 px, Fokus-Ring. |
| Abhakbar, lokal gespeichert | ⛔ (Code) | Im Entwurf nur statische Checkboxen. Speicherung ist Code-Thema, im Design nicht darstellbar. |

### 5.1 Responsive & Zielgeräte

| Anforderung | Status | Umsetzung / Befund |
|---|---|---|
| 375 px ohne horizontales Scrollen, Texte nicht abgeschnitten, keine Überlappungen | ✅ | Simulierte Messung, Abschnitt 2.1. Sichtprüfung der Screenshots aus t_bc0b98ff hat keine Überlappung gezeigt. |
| 3 Segmente nebeneinander ohne Overflow | ✅ | 309 px Segmentbreite bei 375 px. |
| Safe Areas `env(safe-area-inset-*)` für Notch und Home-Indicator | 🟡 | Variablen in `tokens.css`, im Body verwendet. Nur mit 0-px-Fallback getestet, kein iOS-Gerät (F-15). |
| Touch-Ziele ≥ 44 × 44 px | ✅ | Probe: alle Buttons, Segmente, Tabs, Eingabefelder erfüllen die Mindestgröße. Checkboxen über Label-Zeile. |
| 430 px: Nutzung der Breite, ergonomische Bottom-Navigation | 🟡 | Breite ✅. Bottom-Navigation ist im Dokument statisch am Ende, nicht fixiert, daher nicht ergonomisch am Daumen (F-14). |
| Desktop ≥ 1280 px, max. 1100 px zentriert oder 2-Spalten | ✅ (nach Fix) | Breitenbegrenzung war wirkungslos (F-02, behoben). 2-Spalten-Layout nur in Screen 08 gezeigt. |
| Volle Maus-/Tastaturbedienung, Focus-States, Enter im Key-Gate | 🟡 | Focus-Ring vorhanden ✅. Enter im Key-Gate über Formular (F-04, behoben). Hover-Zustände fehlen (F-16). |

**Ergänzend, Abschnitt 4 und 5.2 (Kontext):** Key-Gate, Magic-Link, iOS-Banner sind abgedeckt (Screens 01 und 06). Dark/Light vorhanden (Tokens). Offline-Shell ist Code-Thema.

## 4. Tokens und Kontrast

Gemessen mit der WCAG-2.x-Formel (Python-Skript, Scratch). `tokens.css` wurde **nicht** verändert (Themes gesperrt).

| Paar | Gemessen | Kommentar in tokens.css | Bewertung |
|---|---|---|---|
| Light ink-primary auf #FFFFFF | 16.18:1 | 15.8 | AAA ✅, Kommentar ungenau (F-12) |
| Light ink-secondary auf #FFFFFF | 7.37:1 | 7.2 | AAA ✅, Kommentar ungenau (F-12) |
| Light ink-muted auf #FFFFFF | 4.98:1 | 4.9 | AA ✅, Kommentar ungenau (F-12) |
| Light accent-primary auf #FFFFFF | 6.22:1 | 6.1 | AA+ ✅, Kommentar ungenau (F-12) |
| Light accent-warm auf #FFFFFF | 4.87:1 | 4.8 | AA ✅, Kommentar ungenau (F-12) |
| Dark ink-primary auf #16222B | 14.78:1 | 14.3 | AAA ✅ (F-12) |
| Dark ink-secondary auf #16222B | 8.96:1 | 8.6 | AAA ✅ (F-12) |
| Dark ink-muted auf #16222B | 6.19:1 | 5.7 | AA ✅ (F-12) |
| Dark accent-primary auf #16222B | 7.75:1 | 8.1 | AAA ✅ (F-12) |
| Taxi #0B0F14 auf #F5C400 | 11.69:1 | — | AAA ✅ |
| Light ink-muted auf **bg-elevated #F2ECE1** | **4.24:1** | — | ❌ AA für kleinen Text (4.5 nötig), betrifft `.wx-cell span` in Screen 05 (F-11) |
| Light status-warn/danger/accent-warm-ink auf Soft-Flächen | 7.75–9.34:1 | — | AAA ✅ |
| Dark status-warn/danger/accent-warm-ink auf Soft-Flächen | 8.56–9.77:1 | — | AAA ✅ |
| Dark ink-muted auf bg-elevated #1F2F3B | 5.26:1 | — | AA ✅ |
| Accent-primary-ink auf Soft (Light / Dark) | 9.51 / 8.92:1 | — | AAA ✅ |

## 5. Befunde

Schwere: **hoch** = Anforderung verletzt oder falsche Information, **mittel** = Anforderung teilweise, **niedrig** = Hinweis.

| ID | Schwere | Befund | Status |
|---|---|---|---|
| F-01 | hoch | `index.html`: Theme-Skript lief vor den Iframes. Mit `?theme=dark` blieben alle Iframes auf `light`, `body` ebenfalls. | ✅ behoben (DOMContentLoaded), verifiziert |
| F-02 | hoch | `screens.html`: `@container (min-width:1000px) .wrap { max-width:1100px }` greift nicht, weil eine Container Query das eigene Element nicht stylen kann. Desktop war 1280 px breit statt 1100 px. | ✅ behoben (`@media`), verifiziert (wrap 1100 px, zentriert) |
| F-03 | hoch | Silvesterparty „21:00“: Die Uhrzeit steht nur in `trip-data.json` und in Anhang A, nicht im Pflichtenheft (§2 nennt nur „Treffpunkt-Uhrzeit“, ohne Wert). Unverifiziert. | 🟡 als „21:00 ungeprüft“ markiert; **Entscheidung Jörg:** Uhrzeit bestätigen oder streichen |
| F-04 | mittel | Key-Gate: „Enter zum Bestätigen“ war Text ohne Funktion (kein Formular). | ✅ behoben (`<form>`, `type="submit"`) |
| F-05 | mittel | Checkliste 3.5 unvollständig: Spa-Reservierung, Zwiebellook/Jacke/Schal, bequeme Schuhe, rote Unterwäsche fehlten. | ✅ ergänzt, Screen 07 |
| F-06 | mittel | 3.4: „≤ 3 km“-Badge fehlte bei Restaurants und bei Ciclos JR (2,5 km ist ≤ 3 km). Name „Reparación y Alquiler… Lo Pagán“ war abgeschnitten. | ✅ behoben |
| F-07 | mittel | Karten-Links/Koordinaten: In **Anhang A** des Pflichtenheft-Beispiels verweist Angru (`maps.google.com/?q=37.8358,-0.7891`) auf die **Hotel-Koordinaten**, nicht auf das Restaurant. `trip-data.json` nutzt Textsuche-Links, keine Koordinaten. Kein `mapsUrl` im Design. | 🟡 offen; **Entscheidung:** echte Restaurant-Koordinaten vor Umsetzung klären |
| F-08 | mittel | `assets/flow-diagram.svg` nummerierte die Screens anders als `screens.html` (z. B. Taxi = SCR-05 statt 03, Banner = SCR-07 statt 06). | ✅ behoben, Nummern angeglichen |
| F-09 | mittel | 3.2/3.3: Wetterzeile in der Tageskarte fehlte, Favorit-Markierung fehlte. | 🟡 teilweise ergänzt (Wetter 30.12., Favorit-Button), Zustandslogik offen |
| F-10 | mittel | 3.3: Umschalten über 7 Tage / 21 Optionen nicht dargestellt. | ⛔ offen (Design-Entscheidung: Tagesauswahl als Chips oder Bottom-Nav-Tab „Tage“) |
| F-11 | mittel | Kontrast: Light `ink-muted` (#62727C) auf `bg-elevated` (#F2ECE1) = 4.24:1, unter AA-Schwelle 4.5:1 für kleinen Text. Betrifft die Wetterzellen (`.wx-cell span`, 12 px). | ⛔ **Entscheidung Jörg:** dunkler Muted-Wert in `tokens.css` (z. B. Richtung #56656F, dann neu messen). Nicht von mir geändert (Themes gesperrt). |
| F-12 | niedrig | Kommentare in `tokens.css` weichen von der Messung ab (z. B. Dark ink-muted 5.7 statt 6.19). Schwellen werden trotzdem erreicht. | ⛔ offen (Kommentar-Korrektur bei nächster Token-Freigabe) |
| F-13 | niedrig | Index-Tabelle „Abdeckung“ war grob („Screen 04 · Zustand hervorgehoben“). | ✅ Ergänzt um Review-Status-Tabelle im Index |
| F-14 | niedrig | Bottom-Navigation im Dokument statisch am Ende, nicht `position: fixed` am unteren Rand. | ⛔ offen (Designfrage, Umsetzung im Code) |
| F-15 | niedrig | Safe Areas nur mit 0-px-Fallback geprüft. Kein Test auf iPhone (Notch, Home-Indicator, Standalone). | ⛔ offen, Geräte-Test nötig |
| F-16 | niedrig | Hover-Zustände für Desktop (5.1) fehlen im Entwurf. | ⛔ offen |
| F-17 | niedrig | Widerspruch zwischen Dokumenten: Pflichtenheft §3.2 nennt die Open-Meteo-URL ohne `forecast_days=16`; `docs/phase2-spec.md` §5 verlangt `forecast_days=16`, weil die Reise bis 04.01. reicht. Für den Code, nicht für das Design. | ⛔ offen: Pflichtenheft-URL vor Umsetzung korrigieren |
| F-18 | niedrig | Inline-Styles mit hart codierten Farben (Taxi-Button Screen 02: `#182228`, `#F5C400`) statt Tokens. | ⛔ offen (Aufräumen, wenn Tokens final sind) |

## 6. Annahmen

1. Wetterwerte im Entwurf sind die `weatherFallback`-Werte aus `trip-data.json` (keine Live-Daten). Sie stimmen mit der Quelle überein (29.12.: 17/7 °C, 30.12.: 18/8 °C).
2. Wochentage und Datumsangaben in `trip-data.json` wurden gegen den Kalender geprüft (29.12.2026 Dienstag bis 04.01.2027 Montag) → korrekt.
3. Restaurant- und Adressangaben ohne Quelle im Pflichtenheft bleiben als „ungeprüft“ markiert.
4. Die 8er-Party als Fixpunkt am 31.12. ist laut Pflichtenheft §0 und §3.3 verbindlich, die Uhrzeit nicht (F-03).

## 7. Offene Fragen an Jörg (Freigabe nötig)

1. **Gestaltungsrichtung** „Costa Cálida Salina“ freigeben oder ändern? (Vorschlag, nicht belegt.)
2. **Wind-Schwelle** für Schlechtwetter: ≥ 30 km/h (Vorschlag O9)?
3. **Silvester-Uhrzeit** 21:00: bestätigen oder streichen? (F-03)
4. **Kontrast** Light-Muted: `tokens.css` anpassen (F-11)? Themes sind laut Auftrag gesperrt, daher ist das Deine Entscheidung.
5. **Karten-Links**: echte Restaurant-Koordinaten recherchieren oder Links weglassen? (F-07)
6. **Notfallkontakte** für den Safe-Bereich: welche Nummern sollen rein? Im Pflichtenheft nicht belegt.
7. **Tageswechsel** über 7 Tage: Chips oben oder Bottom-Nav-Tab „Tage“? (F-10)
8. **Open-Meteo-URL**: Pflichtenheft-URL um `forecast_days=16` ergänzen (F-17)?

## 8. Nächste Schritte

- Freigabe der Fragen aus Abschnitt 7 durch Jörg.
- Danach Tagesplan-UI in Phase 2 (Code) nach Freigabe, siehe Pflichtenheft Abschnitt 0 und 6.
- Geräte-Test auf iPhone 12 mini und 16 Plus (F-15) vor Abnahme.

## 9. Geänderte Dateien (diese Review-Runde)

- `design/screens.html`: Desktop-Breite (F-02), Key-Gate-Formular (F-04), Tageskarte Wetter und Favorit (F-09), Silvester-Uhrzeit ungeprüft (F-03), Checkliste (F-05), Orte-Badges und Namen (F-06).
- `design/index.html`: Theme-Skript (F-01), Review-Status-Tabelle (F-13).
- `design/assets/flow-diagram.svg`: SCR-Nummern (F-08).
- `docs/design-review.md`: dieses Dokument (neu).

Nicht verändert: `design/tokens.css` (Themes), `trip-data.json`, Pflichtenheft, `docs/phase2-spec.md`, alle Dateien außerhalb von `design/` und `docs/design-review.md`.
