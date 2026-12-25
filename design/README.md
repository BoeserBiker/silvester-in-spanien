# Design-Paket · Reiseführer-PWA „Alicante & San Pedro del Pinatar“

**Phase 2 · UI-Konzept & Responsive-Paket** · Grundlage: `pflichtenheft-san-pedro-pwa-v1.6.md` (Abschnitte 3.1–3.5, 4, 5.1–5.2)

Dieses Paket ist ein **Entwurf** (Wireframe-nahe Screens mit finalen Tokens). Es ist kein Produktivcode. Es ändert keine Themes und keine Dateien außerhalb von `design/`.

## Einstieg

- **`index.html`** – Design-Index: Viewport-Prüfung (375 / 430 / 1280), Theme-Vorschau, Review-Status je Anforderung, offene Punkte.
- **`../docs/design-review.md`** – Review gegen Pflichtenheft 3.1–3.5 und 5.1 mit Befunden (F-01 bis F-18), Messwerten und offenen Fragen.
- **`screens.html`** – eigenständige Seite mit allen Pflicht-Screens 01–08 (Key-Gate, Cockpit, Taxi-Card, Tageskarte mit 3 Optionen, Wetter, Install-Banner, Checklisten/Notizen, Orte). Vorschau-Parameter: `?theme=light` oder `?theme=dark`.
- **`tokens.css`** – Design-Tokens: Farben (Light/Dark), Typografie, Abstände, Radien, Schatten, Touch-Mindestmaß 44 px, Container 1100 px, Safe-Area-Variablen.
- **`assets/flow-diagram.svg`** – Informationsarchitektur und Nutzerfluss.

## Richtung

Die visuelle Richtung heißt „Costa Cálida Salina“: warmes Papier-Weiß, Mar-Menor-Petrol als Primärakzent, Terrakotta für den Silvester-Fixpunkt, Gelb-auf-Schwarz nur für die Taxi-Card. Die Schrift ist eine Systemschrift-Kette (Avenir Next / Iowan Old Style). Es gibt keine Web-Fonts und keine CDN-Abhängigkeiten.

## Verifikation (lokal, headless Chrome)

| Prüfung | Ergebnis |
|---|---|
| Horizontal-Scroll bei 375 px, 430 px, 1280 px (Light) | keiner (`scrollWidth = clientWidth`) |
| Horizontal-Scroll bei 375 / 430 / 1280 (Dark) | keiner |
| Buttons, Segmente, Tabs, Eingabefelder ≥ 44 × 44 px | ja |
| Checkboxen | sichtbar 24 px, Klickfläche = Label-Zeile ≥ 44 px |
| Überlappungen / abgeschnittener Text (Screenshot-Sichtprüfung) | keine gefunden |

## Annahmen und offene Punkte

1. **Wetter:** Die Werte sind die `weatherFallback`-Werte aus `trip-data.json`. Regen %, Wind und Sonnenzeiten sind im Pflichtenheft nicht belegt und bleiben als „—“. Es gibt keinen Live-Abruf in diesem Entwurf.
2. **Ungeprüfte Daten:** Adressen von Casa el Huertano, Vista del Mar, La Terracica, Venezuela und El Rubio sind laut Pflichtenheft nicht belegt. Sie bleiben im Entwurf als „ungeprüft“ gekennzeichnet.
3. **Buchungsdaten:** Der Entwurf zeigt keine PNR-, Buchungs- oder Zahlungsdaten. Der Safe-Bereich ist nur ein Platzhalter.
4. **Silvester:** Die 8er-Party ist im Entwurf fester Bestandteil aller 3 Optionen am 31.12. (laut Pflichtenheft 3.3).
5. **Gestaltungsrichtung** ist ein Vorschlag und braucht Freigabe durch Jörg.
6. **Schriften:** Systemschriften. Auf Geräten ohne Avenir Next oder Iowan Old Style fallen die Schriften auf Systemfonts zurück.
7. **Nicht geprüft:** echte iOS-Safari-Standalone-Darstellung mit `env(safe-area-inset-*)` auf einem Gerät. Die Safe-Area-Werte sind als Variablen definiert, aber nur mit Fallback 0 px getestet.

## Nächste Schritte

- Freigabe der Gestaltungsrichtung durch Jörg.
- Danach Umsetzung in der PWA (Phase 2, Code) – erst nach Freigabe, siehe Pflichtenheft Abschnitt 0 und 6.
