/**
 * Versorgung & Anreise aus der Recherche vom 26.12.2026.
 *
 * Rein präsentationsseitig: Alle Inhalte kommen aus versorgung-data.json und
 * werden mit textContent aufgebaut, damit keine Daten als HTML interpretiert
 * werden. Statusangaben sind bewusst auf „ungeprüft“ gesetzt.
 */

import data from './versorgung-data.json' with { type: 'json' };

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function badge(text) {
  return el('span', 'badge badge--warn', text);
}

function list(items, className = 'vlist') {
  const node = el('ul', className);
  for (const item of items) {
    if (isNode(item)) {
      const li = el('li');
      li.append(item);
      node.append(li);
    } else {
      node.append(el('li', '', item));
    }
  }
  return node;
}

function isNode(value) {
  return Boolean(value && typeof value.nodeType === 'number');
}

function table(caption, headers, rows) {
  const wrap = el('div', 'vtable');
  const tableEl = el('table', 'vtable__table');
  tableEl.append(el('caption', 'vtable__caption', caption));

  const thead = el('thead');
  const headRow = el('tr');
  for (const header of headers) {
    const th = el('th', '', header);
    th.scope = 'col';
    headRow.append(th);
  }
  thead.append(headRow);
  tableEl.append(thead);

  const tbody = el('tbody');
  for (const row of rows) {
    const tr = el('tr');
    for (const cell of row) {
      const td = el('td');
      if (isNode(cell)) td.append(cell);
      else td.textContent = String(cell);
      tr.append(td);
    }
    tbody.append(tr);
  }
  tableEl.append(tbody);
  wrap.append(tableEl);
  return wrap;
}

function card(title, ...children) {
  const node = el('article', 'card');
  node.append(el('h3', '', title));
  node.append(...children);
  return node;
}

function portalLink({ label, url }) {
  const anchor = el('a', 'vportal', label);
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  return anchor;
}

/**
 * Baut den Versorgungs-Block.
 *
 * @returns {{ element: HTMLElement }}
 */
export function createVersorgung() {
  const section = el('section', 'versorgung');
  section.id = 'versorgung';
  section.setAttribute('aria-labelledby', 'versorgung-title');

  const head = el('div', 'versorgung__head');
  head.append(el('p', 'app__eyebrow', 'Recherche'));
  const title = el('h2', 'versorgung__title', data.title);
  title.id = 'versorgung-title';
  head.append(title);
  section.append(head);

  section.append(
    el(
      'p',
      'versorgung__basis',
      `Recherche vom ${data.basis.zustand}. Entscheidung: ${data.basis.entscheidung}.`,
    ),
  );
  section.append(el('p', 'versorgung__hinweis', data.basis.hinweis));

  const banner = el('div', 'vbanner');
  banner.setAttribute('role', 'note');
  banner.append(
    el('strong', 'vbanner__title', 'Vor der Reise prüfen'),
    el(
      'span',
      'vbanner__text',
      'Alle Angaben sind Recherche und vor Ort zu prüfen. Es sind keine verbindlichen Fahrpläne, keine Telefonnummern und keine Buglines vorhanden.',
    ),
  );
  section.append(banner);

  const transportCard = card('Anreise: ALC → BAM → Hotel');
  const transportRows = data.anreise.rows.map((row) => [
    row.option,
    row.ab,
    row.an,
    row.dauer,
    row.nummer,
    row.anbieter,
    badge(row.status),
  ]);
  transportCard.append(
    table(
      'Bus-Vorlage und Fremdquellen (Beispieltage)',
      ['Option', 'Abfahrt', 'Ziel', 'Dauer', 'Busnummer', 'Anbieter', 'Status'],
      transportRows,
    ),
  );
  transportCard.append(list(data.anreise.kontext, 'vlist vlist--context'));
  const fremd = data.anreise.fremdquelle;
  transportCard.append(
    el(
      'p',
      'vnote',
      `Fremdquelle checkmybus (${fremd.beispiel}): ${fremd.zeiten}. ${fremd.hinweis}`,
    ),
  );
  transportCard.append(el('p', 'vnote__label', 'Portale zum Prüfen:'));
  transportCard.append(list(data.anreise.portale.map(portalLink), 'vlist vlist--portals'));
  transportCard.append(el('p', 'vnote', data.anreise.hinweis));
  section.append(transportCard);

  const bamCard = card('BAM vor Ort: Betrieb, Fahrplan und Anschlüsse');
  bamCard.append(el('p', 'vnote', data.bam_vor_ort.hinweis));
  bamCard.append(el('p', 'vnote__label', 'Betrieb und Buchung:'));
  bamCard.append(list(data.bam_vor_ort.betrieb, 'vlist'));
  bamCard.append(
    el(
      'p',
      'vnote',
      `Mo–Sa: ${data.bam_vor_ort.fahrplan.mo_sa} So/Feiertag: ${data.bam_vor_ort.fahrplan.so_feiertag} ${data.bam_vor_ort.fahrplan.dienstleistung}`,
    ),
  );
  bamCard.append(el('p', 'vnote__label', 'Taquilla:'));
  bamCard.append(
    el(
      'p',
      'vnote',
      `Mo–Sa: ${data.bam_vor_ort.taquilla.mo_sa}; So/Feiertag: ${data.bam_vor_ort.taquilla.so_feiertag}. ${data.bam_vor_ort.taquilla.hinweis}`,
    ),
  );
  bamCard.append(el('p', 'vnote__label', 'Beispielreise (Vorlage):'));
  bamCard.append(list(data.bam_vor_ort.beispielreise, 'vlist vlist--context'));
  bamCard.append(el('p', 'vnote__label', 'Nach Ankunft am BAM:'));
  bamCard.append(list(data.bam_vor_ort.nach_ankunft, 'vlist vlist--context'));
  bamCard.append(el('p', 'vnote', `Anzug-Regel: ${data.bam_vor_ort.regel_anzuege}`));
  bamCard.append(el('p', 'vnote', `Gepäck: ${data.bam_vor_ort.regel_gepaeck}`));
  bamCard.append(el('p', 'vnote__label', 'Quellen zum Prüfen:'));
  bamCard.append(list(data.bam_vor_ort.quellen.map(portalLink), 'vlist vlist--portals'));
  section.append(bamCard);

  const appsCard = card('ÖPNV Apps');
  appsCard.append(el('p', 'vnote', data.opnv_apps.hinweis));
  appsCard.append(
    table(
      'Anbieter- und Allround-Apps',
      ['App', 'Plattform', 'Einsatz', 'Abdeckung / Hinweis'],
      data.opnv_apps.apps.map((app) => [
        app.name,
        app.plattform,
        app.einsatz,
        app.abdeckung,
      ]),
    ),
  );
  appsCard.append(el('p', 'vnote__label', 'Letzte Meile:'));
  appsCard.append(el('p', 'vnote', data.opnv_apps.letzte_meile));
  appsCard.append(el('p', 'vnote__label', 'Kurzempfehlung:'));
  appsCard.append(list(data.opnv_apps.empfehlung, 'vlist vlist--context'));
  if (data.opnv_apps.portale) {
    appsCard.append(el('p', 'vnote__label', 'Portale zum Prüfen:'));
    appsCard.append(
      list(data.opnv_apps.portale.map(portalLink), 'vlist vlist--portals'),
    );
  }
  section.append(appsCard);

  const shoppingCard = card('Einkaufen im Hotel- und Ortunumfeld');
  shoppingCard.append(
    table(
      'Orte und Luftlinie (Luftlinie laut Notiz, nicht berechnet)',
      ['Ort', 'Sortiment', 'Luftlinie', 'Öffnungszeiten'],
      data.einkaufen.rows.map((row) => [
        row.ort,
        row.sortiment,
        row.luftlinie,
        row.oeffnungszeiten,
      ]),
    ),
  );
  shoppingCard.append(el('p', 'vnote', data.einkaufen.hinweis));
  section.append(shoppingCard);

  const pointsCard = card('Offene Prüfpunkte');
  const ordered = el('ol', 'vlist vlist--ordered');
  for (const point of data.offene_punkte) ordered.append(el('li', '', point));
  pointsCard.append(ordered);
  section.append(pointsCard);

  section.append(
    el(
      'p',
      'vnote',
      'Cross-Referenz: Taxi-Card im Tagesplan (1-Klick-Vollbild für den Fahrertext) und Transfer-Karte im Safe-Bereich für Flughafen-Hotel-Daten.',
    ),
  );

  return { element: section };
}