import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { renderSafeView } from '../src/safe-view.js';
import { APP_VERSION } from '../src/version.js';

const dom = new JSDOM('<!doctype html><html><body></body></html>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;

test('Safe-Bereich: Version und Versionshistorie weit oben im Kopf', () => {
  const view = renderSafeView({
    days: [],
    hotel: { name: 'Hotel Lodomar', address: 'Musterstraße 1' },
    contacts: { emergencyContacts: [] },
    transfers: null,
    reminders: [],
    silvester: null,
  });

  const header = view.querySelector('.app__header');
  assert.ok(header, 'Kopfzeile fehlt');
  const meta = header.querySelector('.app__meta');
  assert.ok(meta, 'Meta-Zeile fehlt');
  assert.match(meta.textContent, new RegExp(`Version ${APP_VERSION}`));

  const link = meta.querySelector('a');
  assert.ok(link, 'Link auf die Versionshistorie fehlt');
  assert.equal(link.getAttribute('href'), 'versions.html');
  assert.equal(link.textContent, 'Versionshistorie');

  const title = header.querySelector('h1');
  assert.ok(title, 'Titel fehlt');
  assert.equal(title.textContent, 'Silvester in Spanien');
  assert.ok(title.compareDocumentPosition(meta) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING);
});

test('Transfer-Karte: Flughafen-Hotel-Info vollständig und ohne Duplikate', () => {
  const view = renderSafeView({
    days: [],
    hotel: { name: 'Hotel Lodomar', address: 'Musterstraße 1' },
    contacts: { emergencyContacts: [] },
    transfers: {
      airportHotel: {
        distanceKm: 84,
        drivingMinutes: 55,
        note: 'Taxi/Transfer-Haltestelle am Terminal (Level 0).',
      },
      options: [
        {
          id: 'taxi',
          title: 'Uber, lizenziertes Taxi oder Privattransfer',
          price: '88–147 €',
          durationMinutes: 55,
          notes: 'Referenz: Taxi 88 € / 102 €; Privattransfer 110–147 €; Airport-Surcharge 4,25 €. Offizielle Taxi: A 965 427 777; B 965 323 952.',
        },
        {
          id: 'bus',
          title: 'Bus BAM',
          route: 'Aeropuerto Alicante (ALC) → Estación de Autobuses San Pedro del Pinatar',
          stopAddress: 'Calle José María Tárraga, s/n',
          price: '10,00 €',
          durationMinutes: 100,
          includesLuggageKg: 23,
          departures: ['07:15', '12:15', '17:15'],
          notes: 'Ab EL ALTET AEROPUERTO (EB1/EB2). Nach der Ankunft in San Pedro del Pinatar sind es ca. 1,6–2 km / ca. 20–25 Min. zu Fuß oder kurz per lokalem Taxi (Taxi San Pedro del Pinatar: 630 054 934; Taxi 10 San Pedro). Taquilla 12:15/17:15; Fahrplantabelle 12:20/17:20.',
        },
        {
          id: 'hotel-shuttle',
          title: 'Hotel-Shuttle vom Flughafen',
          price: 'auf Anfrage',
          durationMinutes: 55,
          route: 'ALC → Hotel Lodomar',
          notes: 'Über das Hotel anfragen (reservas@lodomar.com / +34 968 186 802).',
        },
      ],
      returnPickup: {
        date: '2027-01-04',
        time: '06:30',
        flightDeparture: '09:35',
        bagDropDeadline: '08:35',
        note: 'Vorbestellen für die Abholung am Hotel; Bag-Drop-Frist 60 Min. vor Abflug. VTC/Transfer am Haltestellenbereich (Level 0) nicht garantiert; wenn Hot-Stand keine Abholung anbietet, zusätzlichen Taxiautomaten oder privaten Transfer nachfragen.',
      },
      parking: {
        airport: 'Weeze (NRN)',
        recommendations: ['P2 überdacht', 'P3 Budget'],
        note: 'Buchung vor Abflug abschließen.',
      },
    },
    reminders: [],
    silvester: null,
  });

  const text = view.textContent;
  assert.match(text, /ALC ↔ Hotel: 84 km, ca\. 55 Min\./);
  assert.match(text, /Taxi\/Transfer-Haltestelle am Terminal \(Level 0\)\./);
  assert.match(text, /88–147 €/);
  assert.match(text, /10,00 €/);
  assert.match(text, /07:15 \/ 12:15 \/ 17:15/);
  assert.match(text, /1,6–2 km/);
  assert.match(text, /Calle José María Tárraga, s\/n/);
  assert.match(text, /23 kg/);
  assert.match(text, /12:20\/17:20/);
  assert.match(text, /Hotel-Shuttle vom Flughafen/);
  assert.match(text, /Taxiautomaten/);
  assert.match(text, /4,25 €/);
  assert.equal((text.match(/965 427 777/g) || []).length, 1, 'offizielle Taxonummer nur einmal');
  assert.equal((text.match(/630 054 934/g) || []).length, 1, 'lokale Taxonummer nur einmal');
  assert.equal((text.match(/Bag-Drop-Frist 60 Min\./g) || []).length, 1, 'Bag-Drop-Frist nur einmal');
  assert.match(text, /Parkplatz Weeze \(NRN\): P2 überdacht \/ P3 Budget/);
  assert.match(text, /Buchung vor Abflug abschließen/);
});

test('Transfer-Karte: bestehende Parkplatzbuchung mit Stornofrist und Preis', () => {
  const view = renderSafeView({
    days: [],
    hotel: { name: 'Hotel Lodomar', address: 'Musterstraße 1' },
    contacts: { emergencyContacts: [] },
    transfers: {
      parking: {
        airport: 'Weeze (NRN)',
        note: 'Buchung vor Abflug abschließen',
        booking: {
          provider: 'Parkplatz Test',
          bookingNumber: 'TESTBOOKING01',
          bookingDate: '2026-10-27',
          entry: { date: '2027-01-01', time: '05:00', approx: true },
          exit: { date: '2027-01-02', time: '14:00', approx: true },
          zone: 'P2',
          plate: 'TESTPLATE',
          price: {
            netEUR: 10,
            vatEUR: 2,
            totalEUR: 12,
            currency: 'EUR',
          },
          cancellation: 'Kostenfrei bis 24:00 am Vortag des Anreisedatums (31.12.2026); danach 12,00 € in voller Höhe.',
          conditions: 'Eine Ein- und Ausfahrt pro Buchung; Mehrfachbesuche und anteilige Rückerstattung sind ausgeschlossen.',
        },
      },
    },
    reminders: [],
    silvester: null,
  });

  const text = view.textContent;
  assert.match(text, /Parkplatz Test · Buchung TESTBOOKING01 · P2/);
  assert.match(text, /Einfahrt .*01\.01\.2027 ca\. 05:00/);
  assert.match(text, /Ausfahrt .*02\.01\.2027 ca\. 14:00/);
  assert.match(text, /Nummernschild TESTPLATE · Gesamt 12,00 € \(netto 10,00 € \+ MwSt\. 2,00 €\)/);
  assert.match(text, /Kostenfrei bis 24:00/);
  assert.match(text, /Eine Ein- und Ausfahrt pro Buchung/);
  assert.doesNotMatch(text, /Buchung vor Abflug abschließen/, 'Altbuchungshinweis nicht doppelt anzeigen');
});