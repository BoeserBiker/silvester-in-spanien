/**
 * Rendert das entschlüsselte Safe-Datenpaket (nur nach dem Key-Gate).
 *
 * Bewusst über textContent aufgebaut, damit keine Daten als HTML interpretiert
 * werden. Der Schlüssel steht hier nicht; der Klartext lebt nur im Speicher.
 */

import { APP_VERSION, VERSION_HISTORY_URL } from './version.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}

function formatDate(value) {
  if (!value) return 'ohne Datum';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('de-DE', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

function formatPrice(value) {
  if (typeof value === 'number') return `${value.toFixed(2).replace('.', ',')} €`;
  return String(value);
}

function card(title, ...children) {
  const node = el('article', 'card');
  node.append(el('h3', '', title));
  node.append(...children);
  return node;
}

function meta(text) {
  return el('p', 'safe__meta', text);
}

function list(items) {
  const node = el('ul', 'safe__list');
  for (const item of items) {
    if (item instanceof Node) {
      const li = el('li');
      li.append(item);
      node.append(li);
    } else {
      node.append(el('li', '', item));
    }
  }
  return node;
}

function flightCard(data) {
  const children = [];
  const flights = data.flights ?? {};

  for (const [key, label] of [['outbound', 'Hinflug'], ['inbound', 'Rückflug']]) {
    const flight = flights[key];
    if (!flight) continue;
    const operator = flight.operatedBy && flight.operatedBy !== flight.airline
      ? ` (durchgeführt von ${flight.operatedBy})`
      : '';
    children.push(el('p', 'safe__flight', `${flight.flightNumber} · ${flight.airline}${operator}`));
    children.push(meta(
      `${label}: ${flight.dateLabel} · ${flight.departureTime} ${flight.origin.code} → `
      + `${flight.arrivalTime} ${flight.destination.code} · ${flight.duration}`,
    ));
    children.push(meta(`PNR ${flight.pnr} · ${flight.cabin}`));
  }

  const booking = data.booking;
  if (booking) {
    children.push(meta(
      `Expedia-Reiseplan ${booking.expediaTravelPlanNumber} · Bestätigung ${booking.expediaConfirmationNumber}`,
    ));
    children.push(meta(`${booking.adults} Erwachsene, ${booking.rooms} Zimmer`));
  }

  return card('Flüge & Buchung', ...children);
}

function hotelCard(data) {
  const hotel = data.hotel;
  if (!hotel) return card('Hotel');

  const children = [meta(hotel.address)];
  if (hotel.stars) children.push(meta(`${hotel.stars} Sterne`));

  for (const phone of hotel.phone ?? []) children.push(meta(`Tel. ${phone}`));
  if (hotel.email) children.push(meta(`E-Mail ${hotel.email}`));

  if (hotel.checkIn) {
    children.push(meta(`Check-in ab ${hotel.checkIn.from} (${hotel.checkIn.dateLabel})`));
  }
  if (hotel.checkOut) {
    children.push(meta(`Check-out bis ${hotel.checkOut.until} (${hotel.checkOut.dateLabel})`));
  }
  if (hotel.breakfastIncluded) children.push(meta('Frühstück inklusive'));
  if (hotel.spa) children.push(meta(hotel.spa));
  if (hotel.bookingConfirmation) children.push(meta(`Buchungsbestätigung ${hotel.bookingConfirmation}`));

  return card('Hotel & Unterkunft', ...children);
}

function contactsCard(data) {
  const contacts = data.contacts ?? {};
  const children = [];

  const friends = contacts.friendsApartment;
  if (friends) {
    children.push(meta(
      `Freunde: Mietwohnung ca. ${friends.distanceFromHotelKm} km / `
      + `${friends.walkingMinutes} Min. vom Hotel entfernt`,
    ));
    if (friends.note) children.push(meta(friends.note));
  }

  if (contacts.personalEmergencyContactsNote) {
    children.push(meta(contacts.personalEmergencyContactsNote));
  }

  return card('Kontakte', ...children);
}

function emergencyCard(data) {
  const contacts = data.contacts ?? {};
  const emergency = contacts.emergencyContacts ?? [];
  if (emergency.length === 0) return card('Notfall');

  const children = emergency.map((entry) => {
    const row = el('div', 'safe__emergency');
    row.append(
      el('span', 'safe__emergency-label', entry.label),
      el('strong', 'safe__emergency-number', entry.number),
    );
    if (entry.note) row.append(meta(entry.note));
    return row;
  });

  return card('Notfallkontakte', ...children);
}

function transfersCard(data) {
  const transfers = data.transfers;
  if (!transfers) return card('Transfer');

  const children = [];
  const airportHotel = transfers.airportHotel;
  if (airportHotel) {
    children.push(meta(
      `ALC ↔ Hotel: ${airportHotel.distanceKm} km, ca. ${airportHotel.drivingMinutes} Min.`,
    ));
    if (airportHotel.note) children.push(meta(airportHotel.note));
  }

  for (const option of transfers.options ?? []) {
    const lines = [option.title];
    if (option.price) lines.push(option.price);
    if (option.durationMinutes) lines.push(`ca. ${option.durationMinutes} Min.`);
    if (option.route) lines.push(option.route);
    if (option.stopAddress) lines.push(option.stopAddress);
    if (option.includesLuggageKg) lines.push(`inkl. ${option.includesLuggageKg} kg Gepäck`);
    if (option.departures?.length) lines.push(`Abfahrten: ${option.departures.join(' / ')}`);
    children.push(el('p', 'safe__option', lines.join(' · ')));
    if (option.notes) children.push(meta(option.notes));
  }

  const pickup = transfers.returnPickup;
  if (pickup) {
    children.push(meta(
      `Rückflug-Transfer: ${formatDate(pickup.date)} um ${pickup.time} `
      + `(Flug ${pickup.flightDeparture}, Bag-Drop bis ${pickup.bagDropDeadline})`,
    ));
    if (pickup.note) children.push(meta(pickup.note));
  }

  const parking = transfers.parking;
  if (parking) {
    if (parking.booking) {
      const booking = parking.booking;
      const entry = booking.entry ?? {};
      const exit = booking.exit ?? {};
      children.push(el(
        'p',
        'safe__option',
        `${booking.provider ?? 'Parkplatz'} · Buchung ${booking.bookingNumber ?? '—'} · ${booking.zone ?? '—'}`,
      ));

      const arrival = entry.date
        ? `${formatDate(entry.date)} ${entry.time ? `${entry.approx ? 'ca. ' : ''}${entry.time}` : ''}`
        : '';
      const departure = exit.date
        ? `${formatDate(exit.date)} ${exit.time ? `${exit.approx ? 'ca. ' : ''}${exit.time}` : ''}`
        : '';
      if (arrival || departure) {
        children.push(meta(
          [arrival && `Einfahrt ${arrival}`, departure && `Ausfahrt ${departure}`]
            .filter(Boolean)
            .join(' · '),
        ));
      }

      const details = [];
      if (booking.plate) details.push(`Nummernschild ${booking.plate}`);
      if (booking.price?.totalEUR != null) {
        let price = `Gesamt ${formatPrice(booking.price.totalEUR)}`;
        if (booking.price.netEUR != null && booking.price.vatEUR != null) {
          price += ` (netto ${formatPrice(booking.price.netEUR)} + MwSt. `
            + `${formatPrice(booking.price.vatEUR)})`;
        }
        details.push(price);
      }
      if (details.length) children.push(meta(details.join(' · ')));
      if (booking.cancellation) children.push(meta(booking.cancellation));
      if (booking.conditions) children.push(meta(booking.conditions));
    } else {
      children.push(meta(
        `Parkplatz ${parking.airport}: ${parking.recommendations?.join(' / ') ?? '—'}`,
      ));
      if (parking.note) children.push(meta(parking.note));
    }
  }

  return card('Transfer', ...children);
}

function remindersCard(data) {
  const reminders = data.reminders ?? [];
  if (reminders.length === 0) return card('Reminder');

  const items = reminders.map((entry) => {
    const item = el('div');
    item.append(el('strong', '', entry.title));
    item.append(el('br'));
    item.append(meta(`${formatDate(entry.date)}${entry.time ? ` · ${entry.time}` : ''}`));
    item.append(el('br'));
    item.append(el('span', '', entry.text));
    return item;
  });

  return card('Reminder & Vorbereitung', list(items));
}

function silvesterCard(data) {
  const party = data.silvester;
  if (!party) return null;
  return card(
    'Silvester',
    meta(`${formatDate(party.date)} · ${party.guests} Personen`),
    meta(party.note),
  );
}

/**
 * Baut die angezeigte Ansicht nach dem Entsperren.
 *
 * @param {Record<string, unknown>} data Entschlüsseltes Datenpaket
 * @returns {HTMLElement}
 */
export function renderSafeView(data) {
  const safe = el('div', 'safe-view');

  const header = el('header', 'app__header');
  header.append(
    el('p', 'app__eyebrow', 'Reiseführer · offline'),
    el('h1', '', 'Silvester in Spanien'),
    el('p', 'safe__dates', '29. Dezember 2026 bis 4. Januar 2027'),
  );

  const metaRow = el('p', 'app__meta');
  metaRow.append(
    el('span', 'app__version', `Version ${APP_VERSION}`),
  );
  const versionLink = el('a', 'app__version-link', 'Versionshistorie');
  versionLink.setAttribute('href', VERSION_HISTORY_URL);
  metaRow.append(versionLink);
  header.append(metaRow);

  const main = el('main');
  const title = el('div', 'safe__head');
  const headText = el('div', 'safe__head-text');
  headText.append(
    el('p', 'app__eyebrow', 'Safe-Bereich'),
    el('h2', 'safe__title', 'Entschlüsselte Reisedaten'),
  );
  title.append(headText, el('span', 'badge badge-ok', 'entschlüsselt'));

  const note = el(
    'p',
    'safe__note',
    'Nur im Speicher dieser Seite. Der Schlüssel wird nicht gespeichert; bei neuem Laden erneut entsperren.',
  );

  const lock = el('button', 'btn btn--ghost safe__lock', 'Sperren');
  lock.type = 'button';
  lock.addEventListener('click', () => globalThis.location.reload());

  const toolbar = el('div', 'safe__toolbar');
  toolbar.append(note, lock);

  const grid = el('div', 'safe__grid');
  const cards = [
    flightCard(data),
    hotelCard(data),
    emergencyCard(data),
    contactsCard(data),
    transfersCard(data),
    remindersCard(data),
    silvesterCard(data),
  ].filter(Boolean);

  for (const node of cards) grid.append(node);
  main.append(title, toolbar, grid);

  const footer = el('footer', 'app__footer', 'Hotel Lodomar Spa & Talasoterapia · San Pedro del Pinatar');

  safe.append(header, main, footer);
  return safe;
}