/**
 * Tagesplan-UI: 7 Reisetage × 3 Alternativen (21) mit Segmented Controls,
 * lokalem Favorit, Checkliste, Notiz, Reminder-Banner, iOS-Hinweis und
 * Taxi-Card (Pflichtenheft §3.1, §3.3, §3.5, §5.1).
 *
 * Alle Texte werden über textContent/append gesetzt; Daten werden nie als
 * HTML interpretiert. Die Tagespläne kommen aus trip-data.json (public) oder
 * – falls vorhanden – aus dem entschlüsselten Datenpaket.
 */

import {
  MAP_LINKS_ENABLED,
  TRIP_DAYS,
  findDay,
  findOption,
  formatDayLong,
  formatDayShort,
  formatKm,
  optionNumber,
} from './days.js';
import { createLocalStorageStore, createPersistentStore, createPreferencesStore } from './storage.js';
import { renderWeatherStrip } from './weather-strip.js';
import { createTaxiCard } from './taxi-card.js';
import { createMapPreview, isValidCoordinate } from './map-preview.js';
import { buildFallbackDay, DEFAULT_BAD_WEATHER } from '../weather/weather.js';

const SILVER_DATE = '2026-12-31';

const CHECKLIST_GROUPS = [
  {
    id: 'vor-abreise',
    title: 'Vor Abreise',
    items: [
      { id: 'check-in', text: 'Ryanair Online-Check-in (28.12., 08:15 Uhr; Bag-Drop schließt 60 Min. vor Abflug)' },
      { id: 'boarding-passes', text: 'Bordkarten als PDF/Wallet sichern' },
      { id: 'parking', text: 'Parkplatz Weeze (P2 überdacht oder P3 Budget) buchen' },
      { id: 'return-transfer', text: 'Rückflug-Transfer 04.01., 06:30 Uhr vorbestellen' },
      { id: 'bikes', text: 'Fahrräder per WhatsApp anfragen' },
      { id: 'spa-times', text: 'Spa-Zeiten im Hotel Lodomar reservieren (reservas@lodomar.com)' },
    ],
  },
  {
    id: 'koffer',
    title: 'Koffer & Kleidung',
    items: [
      { id: 'bathing', text: 'Badekleidung & Badeschlappen (Thalasso-Spa)' },
      { id: 'layers', text: 'Zwiebellook, winddichte Jacke & Schal (5–19 °C)' },
      { id: 'shoes', text: 'Bequeme Schuhe (Wege ≤ 3 km)' },
      { id: 'red-underwear', text: 'Rote Unterwäsche für Silvester' },
    ],
  },
  {
    id: 'vor-ort',
    title: 'Vor Ort',
    items: [
      { id: 'uvas', text: '12 Uvas de la suerte & Cava für Silvester besorgen' },
    ],
  },
];

const REMINDERS = [
  'Ryanair Online-Check-in: Mo., 28.12., 08:15 Uhr (24 h vor Abflug). Bordkarten offline speichern.',
  'Bag-Drop schließt 60 Min. vor Abflug: Rückflug am 04.01. spätestens 08:35 Uhr abgeben.',
  'Rückflug-Transfer am 04.01. um 06:30 Uhr vorbestellen (Abholung Hotel Lodomar).',
  'Spa-Zeiten im Hotel Lodomar reservieren (reservas@lodomar.com), besonders am 01.01.',
  '31.12. Feiertag: Geschäfte mittags oft nur bis 16/18 Uhr · 01.01. viele Lokale geschlossen.',
];

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function normalizePreferences(raw) {
  const base = isPlainObject(raw) ? raw : {};
  return {
    selectedDay: typeof base.selectedDay === 'string' ? base.selectedDay : null,
    selectedOption: isPlainObject(base.selectedOption) ? base.selectedOption : {},
    favorites: isPlainObject(base.favorites) ? base.favorites : {},
    dismissed: {
      installHint: Boolean(base.dismissed?.installHint),
      reminders: Boolean(base.dismissed?.reminders),
    },
  };
}

function isHttpsUrl(value) {
  if (typeof value !== 'string' || value === '') return false;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

function formatTime(value) {
  return typeof value === 'string' && value.trim() !== '' ? value : '—';
}

function walkBadge(kilometres) {
  if (typeof kilometres !== 'number' || !Number.isFinite(kilometres)) return null;
  const text = `Gehen ${formatKm(kilometres)}`;
  return kilometres <= 3
    ? el('span', 'badge badge--ok', `${text} ≤ 3 km`)
    : el('span', 'badge badge--warn', `${text} (über 3 km)`);
}

function slotTime(slot) {
  return el('time', 'tp-slot__time', formatTime(slot?.time));
}

/**
 * True, wenn der Slot einen Ort mit Karte/Verweis hat. Ohne Ort (Spaziergang,
 * Spa, Transfer) bleibt der Slot kartefrei – kein Hinweis für jeden Block.
 */
function isPlaceSlot(slot) {
  if (!slot) return false;
  return isHttpsUrl(slot.mapsUrl) || isValidCoordinate(slot.lat, slot.lon);
}

function slotLabel(slot) {
  return slot?.venue || slot?.activity || slot?.address || 'Ort';
}

/**
 * Baut einen Zeitblock (Vormittag/Nachmittag/Abend).
 *
 * @param {string} label
 * @param {object} slot
 * @param {{ evening?: boolean, links?: boolean }} [options]
 */
function buildSlot(label, slot, { evening = false, links = false, loadTimeoutMs = 10_000 } = {}) {
  const wrap = el('div', 'tp-slot');
  const body = el('div', 'tp-slot__body');
  body.append(el('p', 'tp-slot__label', label));

  if (evening) {
    body.append(el('p', 'tp-slot__activity', slot?.venue || '—'));
    if (slot?.address) body.append(el('p', 'tp-slot__meta', slot.address));
    if (slot?.note) body.append(el('p', 'tp-slot__note', slot.note));
  } else {
    body.append(el('p', 'tp-slot__activity', slot?.activity || '—'));
  }

  wrap.append(slotTime(slot), body);

  const badges = el('div', 'tp-badges');
  const walk = walkBadge(slot?.walkDistanceKm);
  if (walk) badges.append(walk);
  if (typeof slot?.bikeDistanceKm === 'number' && Number.isFinite(slot.bikeDistanceKm)) {
    badges.append(el('span', 'badge', `Rad ${formatKm(slot.bikeDistanceKm)}`));
  }
  if (links && isHttpsUrl(slot?.mapsUrl)) {
    const link = document.createElement('a');
    link.className = 'badge badge--link';
    link.href = slot.mapsUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Karte öffnen';
    badges.append(link);
  }

  if (badges.childElementCount > 0) body.append(badges);
  return wrap;
}

function buildBadWeather(fallback) {
  const box = el('div', 'tp-badweather');
  box.append(el('h4', 'tp-badweather__title', 'Schlechtwetter-Alternative'));
  const text = el('p', 'tp-badweather__text');
  text.append(el('strong', '', fallback?.title || 'Alternative'));
  if (fallback?.description) text.append(document.createTextNode(` — ${fallback.description}`));
  box.append(text);
  return box;
}

function buildOptionDetail(option, links = false, loadTimeoutMs = 10_000) {
  const wrap = el('div', 'tp-option');
  const head = el('div', 'tp-option__head');
  head.append(el('h4', 'tp-option__title', option?.label || 'Option'));
  head.append(el('p', 'tp-option__summary', option?.summary || ''));
  wrap.append(head);

  wrap.append(buildSlot('Vormittag', option?.morning, { links, loadTimeoutMs }));
  wrap.append(buildSlot('Nachmittag', option?.afternoon, { links, loadTimeoutMs }));
  wrap.append(buildSlot('Abend', option?.evening, { evening: true, links, loadTimeoutMs }));

  if (option?.badWeatherFallback) wrap.append(buildBadWeather(option.badWeatherFallback));
  return wrap;
}

function buildSilvesterCallout(day) {
  if (day?.date !== SILVER_DATE) return null;

  const times = new Set(
    (day.options ?? []).map((option) => option?.evening?.time).filter((value) => typeof value === 'string' && value !== ''),
  );
  const time = times.size === 1 ? [...times][0] : null;

  const box = el('div', 'tp-silvester');
  box.setAttribute('role', 'note');
  const title = el('p', 'tp-silvester__title');
  title.append(
    el('strong', '', 'Silvester-Fixpunkt: '),
    document.createTextNode('organisierte 8-Personen-Party, fußläufig, kein Transfer — in allen drei Optionen.'),
  );
  box.append(title);

  const meta = el('p', 'tp-silvester__meta');
  meta.append(el('span', 'badge badge--warn', time ? `${time} ungeprüft` : 'Uhrzeit ungeprüft'));
  meta.append(el('span', 'badge', '12 Uvas de la suerte um Mitternacht'));
  box.append(meta);
  return box;
}

/**
 * @param {object} [options]
 * @param {Array<object>} [options.days] Tagespläne (Default: trip-data.json)
 * @param {Array<object>} [options.weatherDays] Vereinheitlichte Wetterdaten
 * @param {object} [options.storage] localStorage-ähnlicher UI-Speicher
 * @param {object} [options.dataStore] Asynchroner Store (IndexedDB/In-Memory)
 * @param {object} [options.thresholds] Schlechtwetter-Schwellen
 * @param {boolean} [options.mapLinks] Karten-Links (Default: false, F-07/5a)
 * @param {boolean} [options.showInstallHint] iOS-Hinweis einblenden
 * @param {boolean} [options.standalone] Standalone-Modus (Default: Erkennung)
 * @returns {{ element: HTMLElement, ready: Promise<object>, setWeatherDays: Function, flush: Function }}
 */
export function createTagesplan({
  days = TRIP_DAYS,
  weatherDays = days,
  storage = createLocalStorageStore(),
  dataStore = createPersistentStore(),
  thresholds = DEFAULT_BAD_WEATHER,
  mapLinks = MAP_LINKS_ENABLED,
  mapLoadTimeoutMs = 10_000,
  showInstallHint,
  standalone,
} = {}) {
  const tripDays = Array.isArray(days) && days.length > 0 ? days : TRIP_DAYS;
  const preferencesStore = createPreferencesStore({ storage });
  const preferences = normalizePreferences(preferencesStore.read());

  let activeDate = tripDays.some((day) => day?.date === preferences.selectedDay)
    ? preferences.selectedDay
    : tripDays[0]?.date ?? null;
  let activeOptionId = preferences.selectedOption[activeDate]
    ?? findOption(findDay(tripDays, activeDate), preferences.selectedOption[activeDate])?.id
    ?? tripDays.find((day) => day?.date === activeDate)?.options?.[0]?.id
    ?? null;
  let activeTab = 'plan';
  let activeDay = findDay(tripDays, activeDate);
  let activeOption = findOption(activeDay, activeOptionId) ?? activeDay?.options?.[0] ?? null;

  const weatherByDate = new Map();
  for (const day of Array.isArray(weatherDays) ? weatherDays : []) {
    if (day?.date) weatherByDate.set(day.date, day);
  }
  for (const day of tripDays) {
    if (!weatherByDate.has(day.date)) weatherByDate.set(day.date, buildFallbackDay(day));
  }

  let checked = {};
  let note = '';
  let saveTimer = null;

  let currentDayArticle = null;
  let weatherSlot = null;
  let favoriteButton = null;
  let favoriteStatus = null;
  let optionInputs = [];
  let optionStars = [];
  let optionDetail = null;
  let mapPanel = null;

  const checklistInputs = [];
  let noteElement = null;
  let progressText = null;
  let progressTrack = null;
  let progressFill = null;

  // ----- Baum ----------------------------------------------------------------

  const root = el('section', 'tp');
  root.setAttribute('aria-labelledby', 'tp-title');
  root.dataset.tagesplan = 'true';

  const taxi = createTaxiCard();

  const header = el('header', 'tp__header');
  const headerText = el('div', 'tp__header-text');
  headerText.append(el('p', 'tp__eyebrow', 'Tagesplan · offline'));
  const title = el('h2', 'tp__title', 'Tagesplan & Alternativen');
  title.id = 'tp-title';
  headerText.append(
    title,
    el('p', 'tp__meta', '29. Dezember 2026 – 4. Januar 2027 · 7 Tage · je 3 Alternativen (21)'),
  );
  const taxiTrigger = el('button', 'btn btn--primary tp__taxi', '🚕 Taxi-Card zeigen');
  taxiTrigger.type = 'button';
  taxiTrigger.addEventListener('click', () => taxi.open());
  header.append(headerText, taxiTrigger);
  root.append(header);

  const alerts = el('div', 'tp__alerts');
  const installHint = buildInstallHint();
  if (installHint) alerts.append(installHint);
  const reminderBanner = buildReminder();
  if (reminderBanner) alerts.append(reminderBanner);
  root.append(alerts);

  const layout = el('div', 'tp__layout');
  const sidebar = el('div', 'tp__sidebar');
  const dayGroup = el('div', 'tp__days-group');
  dayGroup.setAttribute('role', 'radiogroup');
  dayGroup.setAttribute('aria-label', 'Reisetag wählen');
  const dayInputs = [];
  for (const day of tripDays) {
    const label = el('label', 'tp-day-chip');
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'tp-day';
    input.value = day.date;
    input.checked = day.date === activeDate;
    input.addEventListener('change', () => {
      if (input.checked) setActiveDate(day.date);
    });
    const text = el('span', 'tp-day-chip__label', formatDayShort(day.date));
    text.title = formatDayLong(day);
    label.append(input, text);
    dayGroup.append(label);
    dayInputs.push(input);
  }
  mapPanel = el('div', 'tp__map-panel');
  mapPanel.setAttribute('aria-label', 'Karte der Orte');
  sidebar.append(
    el('p', 'tp__days-label', 'Reisetag'),
    dayGroup,
    el('p', 'tp__side-note', 'Optionen und Favoriten bleiben in diesem Browser gespeichert.'),
    mapPanel,
  );

  const main = el('div', 'tp__main');
  const tabs = el('div', 'tp__tabs');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Bereiche');

  const planTab = el('button', 'tp-tab', 'Tagesplan');
  planTab.type = 'button';
  planTab.setAttribute('role', 'tab');
  planTab.id = 'tp-tab-plan';
  planTab.setAttribute('aria-selected', 'true');
  planTab.setAttribute('aria-controls', 'tp-panel-plan');
  planTab.tabIndex = 0;

  const listTab = el('button', 'tp-tab', 'Checkliste & Notizen');
  listTab.type = 'button';
  listTab.setAttribute('role', 'tab');
  listTab.id = 'tp-tab-list';
  listTab.setAttribute('aria-selected', 'false');
  listTab.setAttribute('aria-controls', 'tp-panel-list');
  listTab.tabIndex = -1;

  tabs.append(planTab, listTab);

  const planPanel = el('div', 'tp-panel');
  planPanel.id = 'tp-panel-plan';
  planPanel.setAttribute('role', 'tabpanel');
  planPanel.setAttribute('aria-labelledby', 'tp-tab-plan');

  const listPanel = el('div', 'tp-panel');
  listPanel.id = 'tp-panel-list';
  listPanel.setAttribute('role', 'tabpanel');
  listPanel.setAttribute('aria-labelledby', 'tp-tab-list');
  listPanel.hidden = true;

  main.append(tabs, planPanel, listPanel);
  layout.append(sidebar, main);
  root.append(layout);

  // ----- Tab-Logik ----------------------------------------------------------

  function activateTab(name, focus = true) {
    activeTab = name;
    const isPlan = name === 'plan';
    planPanel.hidden = !isPlan;
    listPanel.hidden = isPlan;
    planTab.setAttribute('aria-selected', String(isPlan));
    listTab.setAttribute('aria-selected', String(!isPlan));
    planTab.tabIndex = isPlan ? 0 : -1;
    listTab.tabIndex = isPlan ? -1 : 0;
    if (focus) (isPlan ? planTab : listTab).focus();
  }

  planTab.addEventListener('click', () => activateTab('plan'));
  listTab.addEventListener('click', () => activateTab('list'));
  tabs.addEventListener('keydown', (event) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'ArrowRight' || event.key === 'End') activateTab('list');
    else activateTab('plan');
  });

  // ----- Tageskarte ----------------------------------------------------------

  function persistPreferences() {
    preferencesStore.write(preferences);
  }

  function setActiveDate(date) {
    const day = findDay(tripDays, date);
    if (!day) return;
    activeDate = date;
    activeDay = day;
    activeOptionId = preferences.selectedOption[date] ?? day.options?.[0]?.id ?? null;
    activeOption = findOption(day, activeOptionId) ?? day.options?.[0] ?? null;
    preferences.selectedDay = date;
    persistPreferences();
    for (const input of dayInputs) input.checked = input.value === date;
    renderPlan();
  }

  function selectOption(optionId) {
    if (!activeDay) return;
    const option = findOption(activeDay, optionId) ?? activeDay.options?.[0];
    if (!option) return;
    activeOptionId = option.id;
    activeOption = option;
    preferences.selectedOption[activeDay.date] = option.id;
    persistPreferences();
    for (const input of optionInputs) input.checked = input.value === option.id;
    updateFavoriteControls();
    renderOptionDetail(option, mapLinks, mapLoadTimeoutMs);
  }

  function toggleFavorite() {
    if (!activeDay) return;
    const favorite = preferences.favorites[activeDay.date];
    if (favorite === activeOptionId) delete preferences.favorites[activeDay.date];
    else preferences.favorites[activeDay.date] = activeOptionId;
    persistPreferences();
    updateFavoriteControls();
  }

  function updateFavoriteControls() {
    if (!activeDay || !favoriteButton || !favoriteStatus) return;
    const favorite = preferences.favorites[activeDay.date] ?? null;
    const isFavorite = favorite === activeOptionId;
    favoriteButton.textContent = isFavorite ? '★ Favorit entfernen' : '☆ Als Favorit für diesen Tag';
    favoriteButton.setAttribute('aria-pressed', String(isFavorite));
    const number = optionNumber(activeDay, favorite);
    favoriteStatus.textContent = favorite
      ? `Favorit: Option ${number} für ${activeDay.weekday ?? 'diesen Tag'}.`
      : 'Kein Favorit für diesen Tag.';
    optionStars.forEach((star, index) => {
      star.hidden = activeDay.options[index]?.id !== favorite;
    });
  }

  function disposeMapPreviews(container) {
    if (!container) return;
    for (const map of container.querySelectorAll('[data-map]')) {
      if (typeof map.dispose === 'function') map.dispose();
    }
  }

  function renderOptionDetail(option, links = false, loadTimeoutMs = 10_000) {
    if (!optionDetail) return;
    disposeMapPreviews(optionDetail);
    optionDetail.replaceChildren(buildOptionDetail(option, links, loadTimeoutMs));
    renderSidebarMaps(option, loadTimeoutMs);
  }

  /** Zeigt die Karten der Orte der gewählten Option in der linken Spalte. */
  function renderSidebarMaps(option, loadTimeoutMs = 10_000) {
    if (!mapPanel) return;
    disposeMapPreviews(mapPanel);
    const places = [
      ['Vormittag', option?.morning],
      ['Nachmittag', option?.afternoon],
      ['Abend', option?.evening],
    ].filter(([, slot]) => isPlaceSlot(slot));
    if (places.length === 0) {
      mapPanel.replaceChildren();
      return;
    }
    const maps = places.map(([label, slot]) => {
      const figure = el('div', 'tp__map-item');
      figure.append(el('p', 'tp-slot__label', label));
      figure.append(createMapPreview({
        lat: slot.lat,
        lon: slot.lon,
        label: slotLabel(slot),
        note: slot.mapNote,
        approximate: slot.mapApproximate === true,
        loadTimeoutMs,
      }));
      return figure;
    });
    mapPanel.replaceChildren(el('p', 'tp__map-title', 'Karte'), ...maps);
  }


  function renderPlan() {
    if (!activeDay) {
      planPanel.replaceChildren(el('p', 'tp-empty', 'Kein Tagesplan verfügbar.'));
      return;
    }
    activeOptionId = preferences.selectedOption[activeDate] ?? activeDay.options?.[0]?.id ?? null;
    activeOption = findOption(activeDay, activeOptionId) ?? activeDay.options?.[0] ?? null;
    disposeMapPreviews(planPanel);
    planPanel.replaceChildren(buildDayCard(activeDay));
    updateWeather();
  }

  function buildDayCard(day) {
    const article = el('article', 'tp-day');
    article.dataset.date = day.date;
    currentDayArticle = article;

    const header = el('header', 'tp-day__header');
    header.append(
      el('p', 'tp-day__date', formatDayLong(day)),
      el('h3', 'tp-day__title', day.title || 'Tagesplan'),
      el('p', 'tp-day__note', day.holidayNote || ''),
    );
    article.append(header);

    weatherSlot = el('div', 'tp-day__weather');
    article.append(weatherSlot);

    const silvester = buildSilvesterCallout(day);
    if (silvester) article.append(silvester);

    const optionsBlock = el('div', 'tp-day__options');
    const fieldset = el('fieldset', 'tp-segment');
    const legend = el('legend', 'tp-segment__legend', 'Option wählen');
    const row = el('div', 'tp-segment__row');

    optionInputs = [];
    optionStars = [];
    day.options.forEach((option, index) => {
      const label = el('label', 'tp-segment__item');
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = `tp-option-${day.date}`;
      input.value = option.id;
      input.checked = option.id === activeOptionId;
      input.addEventListener('change', () => {
        if (input.checked) selectOption(option.id);
      });

      const text = el('span', 'tp-segment__text', `Option ${index + 1}`);
      const star = el('span', 'tp-segment__star', '★');
      star.setAttribute('aria-hidden', 'true');
      star.hidden = option.id !== (preferences.favorites[day.date] ?? null);

      label.append(input, text, star);
      row.append(label);
      optionInputs.push(input);
      optionStars.push(star);
    });

    fieldset.append(legend, row);
    optionsBlock.append(fieldset);

    const actions = el('div', 'tp-option-actions');
    favoriteButton = el('button', 'btn tp-favorite', '');
    favoriteButton.type = 'button';
    favoriteButton.addEventListener('click', toggleFavorite);
    favoriteStatus = el('p', 'tp-favorite-status', '');
    favoriteStatus.setAttribute('role', 'status');
    actions.append(favoriteButton, favoriteStatus);
    optionsBlock.append(actions);

    article.append(optionsBlock);

    optionDetail = el('div', 'tp-option-detail');
    article.append(optionDetail);
    renderOptionDetail(activeOption, mapLinks, mapLoadTimeoutMs);
    updateFavoriteControls();

    return article;
  }

  function updateWeather() {
    if (!activeDay || !weatherSlot) return;
    const weather = weatherByDate.get(activeDay.date) ?? buildFallbackDay(activeDay);
    const strip = renderWeatherStrip(weather, { thresholds, date: activeDay.date });
    weatherSlot.replaceChildren(strip);
    const isBad = strip.dataset.badWeather === 'true';
    currentDayArticle?.classList.toggle('tp-day--bad', isBad);
  }

  // ----- Listen & Notiz -------------------------------------------------------

  function buildLists() {
    const wrapper = el('div', 'tp-lists');

    const head = el('div', 'tp-lists__head');
    head.append(el('h3', 'tp-lists__title', 'Checkliste & Vorbereitung'));
    progressText = el('p', 'tp-progress', '');
    progressText.setAttribute('role', 'status');
    progressTrack = el('div', 'tp-progress__track');
    progressTrack.setAttribute('role', 'progressbar');
    progressTrack.setAttribute('aria-valuemin', '0');
    progressTrack.setAttribute('aria-valuemax', String(CHECKLIST_GROUPS.reduce((total, group) => total + group.items.length, 0)));
    progressTrack.setAttribute('aria-label', 'Checkliste abgeschlossen');
    progressFill = el('span', 'tp-progress__fill');
    progressTrack.append(progressFill);
    head.append(progressText, progressTrack);
    wrapper.append(head);

    const groups = el('div', 'tp-lists__groups');
    for (const group of CHECKLIST_GROUPS) {
      const section = el('section', 'tp-list-group');
      const heading = el('h4', '', group.title);
      heading.id = `tp-group-${group.id}`;
      section.setAttribute('aria-labelledby', heading.id);

      const list = el('ul', 'tp-checklist');
      for (const item of group.items) {
        const id = `tp-check-${group.id}-${item.id}`;
        const li = el('li');
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.id = id;
        checkbox.dataset.itemId = item.id;
        const label = el('label', '', item.text);
        label.htmlFor = id;
        li.append(checkbox, label);
        list.append(li);
        checklistInputs.push(checkbox);
      }
      section.append(heading, list);
      groups.append(section);
    }
    wrapper.append(groups);

    const notes = el('section', 'tp-notes');
    notes.setAttribute('aria-labelledby', 'tp-notes-title');
    const title = el('h4', '', 'Notiz & Treffpunkt (8er-Party)');
    title.id = 'tp-notes-title';
    notes.append(title);

    noteElement = document.createElement('textarea');
    noteElement.id = 'tp-note';
    noteElement.name = 'note';
    noteElement.rows = '4';
    noteElement.maxLength = 2000;
    noteElement.placeholder = 'Treffpunkt, Uhrzeit, Wohnung der Freunde (300 m) …';
    const hint = el('p', 'tp-hint', 'Wird lokal in diesem Browser gespeichert (IndexedDB). Beim Löschen der Browserdaten entfällt der Inhalt.');
    notes.append(noteElement, hint);
    wrapper.append(notes);

    for (const checkbox of checklistInputs) {
      checkbox.addEventListener('change', () => {
        checked[checkbox.dataset.itemId] = checkbox.checked;
        updateProgress();
        saveNow();
      });
    }
    noteElement.addEventListener('input', () => {
      note = noteElement.value;
      scheduleSave();
    });

    return wrapper;
  }

  function updateProgress() {
    if (!progressText || !progressTrack || !progressFill) return;
    const total = CHECKLIST_GROUPS.reduce((sum, group) => sum + group.items.length, 0);
    const done = checklistInputs.filter((checkbox) => checkbox.checked).length;
    progressText.textContent = `${done} von ${total} erledigt`;
    progressTrack.setAttribute('aria-valuenow', String(done));
    progressFill.style.width = `${total > 0 ? (done / total) * 100 : 0}%`;
  }

  function applyStoredState(stored) {
    const state = isPlainObject(stored) ? stored : {};
    checked = isPlainObject(state.checked) ? state.checked : {};
    note = typeof state.note === 'string' ? state.note : '';
    for (const checkbox of checklistInputs) {
      checkbox.checked = Boolean(checked[checkbox.dataset.itemId]);
    }
    if (noteElement) noteElement.value = note;
    updateProgress();
  }

  function saveNow() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    Promise.resolve(dataStore.set('state', { checked, note })).catch(() => {});
  }

  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 150);
  }

  function flush() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    saveNow();
  }

  // ----- Bannern -------------------------------------------------------------

  function isStandaloneMode() {
    if (typeof window === 'undefined') return true;
    try {
      return window.matchMedia?.('(display-mode: standalone)').matches === true
        || window.navigator?.standalone === true;
    } catch {
      return false;
    }
  }

  function buildInstallHint() {
    if (showInstallHint === false) return null;
    if (standalone ?? isStandaloneMode()) return null;
    if (preferences.dismissed.installHint) return null;

    const banner = el('div', 'tp-banner tp-banner--install');
    banner.setAttribute('role', 'status');
    banner.append(
      el('p', 'tp-banner__text', 'Für dauerhafte Offline-Verfügbarkeit bitte über Teilen → „Zum Home-Bildschirm“ installieren.'),
    );
    const close = el('button', 'btn tp-banner__close', '✕');
    close.type = 'button';
    close.setAttribute('aria-label', 'Hinweis schließen');
    close.addEventListener('click', () => {
      preferences.dismissed.installHint = true;
      persistPreferences();
      banner.remove();
    });
    banner.append(close);
    return banner;
  }

  function buildReminder() {
    if (preferences.dismissed.reminders) return null;

    const banner = el('div', 'tp-banner tp-banner--reminder');
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'Live-Reminder');

    const head = el('div', 'tp-banner__head');
    head.append(el('p', 'tp-banner__title', 'Live-Reminder'));
    const close = el('button', 'btn tp-banner__close', '✕');
    close.type = 'button';
    close.setAttribute('aria-label', 'Reminder schließen');
    head.append(close);

    const list = el('ul', 'tp-banner__list');
    for (const item of REMINDERS) list.append(el('li', '', item));

    banner.append(head, list);
    close.addEventListener('click', () => {
      preferences.dismissed.reminders = true;
      persistPreferences();
      banner.remove();
    });
    return banner;
  }

  // ----- Zusammensetzung -----------------------------------------------------

  const lists = buildLists();
  listPanel.append(lists);

  const ready = (async () => {
    const stored = await dataStore.get('state');
    applyStoredState(stored);
    return stored ?? null;
  })();

  const api = {
    element: root,
    ready,
    setWeatherDays(days) {
      for (const day of Array.isArray(days) ? days : []) {
        if (day?.date) weatherByDate.set(day.date, day);
      }
      for (const day of tripDays) {
        if (!weatherByDate.has(day.date)) weatherByDate.set(day.date, buildFallbackDay(day));
      }
      updateWeather();
    },
    flush,
  };

  // Initial render (nach dem Laden der Nutzerdaten).
  renderPlan();

  return api;
}