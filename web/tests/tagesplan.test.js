import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createTagesplan } from '../src/tagesplan/tagesplan.js';
import { createMemoryStorage, createPersistentStore } from '../src/tagesplan/storage.js';
import { formatKm, MAP_LINKS_ENABLED, resolveDays, countAlternatives, TRIP_DAYS } from '../src/tagesplan/days.js';
import tripData from '../../trip-data.json' with { type: 'json' };

const DAYS = tripData.days;
assert.equal(DAYS.length, 7);
assert.equal(DAYS.reduce((total, day) => total + day.options.length, 0), 21);

function createEnv() {
  return {
    storage: createMemoryStorage(),
    dataStore: createPersistentStore({ idb: null, fallback: createMemoryStorage() }),
  };
}

async function mount(env, options = {}) {
  const dom = new JSDOM('<!doctype html><html><body><div id="app"></div></body></html>', {
    url: 'https://silvester.test/silvester-in-spanien/',
  });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  dom.window.matchMedia = (query) => ({
    matches: query === '(display-mode: standalone)' ? Boolean(options.standalone) : false,
    addEventListener() {},
    removeEventListener() {},
  });
  Object.defineProperty(dom.window.navigator, 'standalone', {
    configurable: true,
    value: options.standalone ? true : undefined,
  });
  Object.defineProperty(dom.window.navigator, 'onLine', {
    configurable: true,
    get: () => options.online ?? true,
  });

  const view = createTagesplan({
    days: options.days ?? DAYS,
    weatherDays: options.weatherDays ?? DAYS,
    storage: env.storage,
    dataStore: env.dataStore,
    standalone: options.standalone ?? false,
    showInstallHint: options.showInstallHint ?? true,
    mapLinks: options.mapLinks ?? false,
    mapLoadTimeoutMs: options.mapLoadTimeoutMs ?? 10_000,
  });
  document.querySelector('#app').append(view.element);
  await view.ready;
  return view;
}

const dayInputs = (view) => [...view.element.querySelectorAll('.tp-day-chip input')];
const optionInputs = (view) => [...view.element.querySelectorAll('.tp-segment__item input')];
const selectDay = (view, index) => dayInputs(view)[index].click();
const selectOption = (view, index) => optionInputs(view)[index].click();
const text = (view, selector) => view.element.querySelector(selector)?.textContent ?? '';
const optionText = (view) => view.element.querySelector('.tp-option')?.textContent ?? '';

test('Tagesplan: 7 Tage, je 3 Optionen – alle 21 Alternativen erreichbar', async () => {
  const env = createEnv();
  const view = await mount(env);
  assert.equal(dayInputs(view).length, 7);
  assert.equal(optionInputs(view).length, 3);

  const seen = new Set();
  for (let dayIndex = 0; dayIndex < DAYS.length; dayIndex += 1) {
    selectDay(view, dayIndex);
    const day = DAYS[dayIndex];
    assert.ok(text(view, '.tp-day__title').includes(day.title), `Titel fehlt für ${day.date}`);

    for (let optionIndex = 0; optionIndex < day.options.length; optionIndex += 1) {
      selectOption(view, optionIndex);
      const option = day.options[optionIndex];

      assert.ok(optionText(view).includes(option.label), `Option fehlt: ${day.date}/${option.id}`);
      assert.ok(optionText(view).includes(option.summary), `Summary fehlt: ${day.date}/${option.id}`);
      assert.ok(optionText(view).includes(option.badWeatherFallback.title), 'Schlechtwetter-Alternative fehlt');
      assert.ok(optionText(view).includes(option.evening.venue), 'Abendveranstaltung fehlt');

      const morningBadges = view.element.querySelectorAll('.tp-slot')[0]?.querySelectorAll('.badge') ?? [];
      const walkText = [...morningBadges].map((badge) => badge.textContent).join(' ');
      if (typeof option.morning.walkDistanceKm === 'number') {
        assert.ok(walkText.includes(`Gehen ${formatKm(option.morning.walkDistanceKm)}`), 'Gehen-Badge fehlt');
        assert.ok(walkText.includes('≤ 3 km'), '≤-3-km-Badge fehlt');
        assert.ok(!walkText.includes('über 3 km'), 'Falsch über 3 km');
      }

      seen.add(`${day.date}:${option.id}`);
    }
  }

  assert.equal(seen.size, 21);
});

test('Tagesplan: jede Alternative hat eine konkrete Schlechtwetter-Alternative', async () => {
  const env = createEnv();
  const view = await mount(env);

  for (let dayIndex = 0; dayIndex < DAYS.length; dayIndex += 1) {
    selectDay(view, dayIndex);
    for (let optionIndex = 0; optionIndex < 3; optionIndex += 1) {
      selectOption(view, optionIndex);
      const fallback = DAYS[dayIndex].options[optionIndex].badWeatherFallback;
      assert.ok(optionText(view).includes(fallback.title));
      assert.ok(optionText(view).length > fallback.title.length + 20);
    }
  }
});

test('Tagesplan: gewählter Tag und Option bleiben lokal', async () => {
  const env = createEnv();
  const view = await mount(env);
  selectDay(view, 3);
  selectOption(view, 1);
  assert.ok(dayInputs(view)[3].checked);
  assert.ok(optionInputs(view)[1].checked);
  assert.ok(text(view, '.tp-favorite-status').length > 0);

  const reopened = await mount(env);
  assert.ok(dayInputs(reopened)[3].checked, 'Tag wird nicht wiederhergestellt');
  assert.ok(optionInputs(reopened)[1].checked, 'Option wird nicht wiederhergestellt');
  assert.ok(text(reopened, '.tp-option__title').includes(DAYS[3].options[1].label));
});

test('Tagesplan: Favorit pro Tag bleibt lokal und ist entfernbar', async () => {
  const env = createEnv();
  const view = await mount(env);
  selectDay(view, 1);
  selectOption(view, 1);
  view.element.querySelector('.tp-favorite').click();

  assert.equal(view.element.querySelector('.tp-favorite').getAttribute('aria-pressed'), 'true');
  assert.match(text(view, '.tp-favorite-status'), /Favorit: Option 2/);
  const stars = [...view.element.querySelectorAll('.tp-segment__star')];
  assert.equal(stars.filter((star) => !star.hidden).length, 1);
  assert.ok(!stars[1].hidden, 'Stern fehlt bei Option 2');

  const reopened = await mount(env);
  assert.match(text(reopened, '.tp-favorite-status'), /Favorit: Option 2/);
  assert.equal([...reopened.element.querySelectorAll('.tp-segment__star')].filter((star) => !star.hidden).length, 1);

  reopened.element.querySelector('.tp-favorite').click();
  assert.match(text(reopened, '.tp-favorite-status'), /Kein Favorit/);
  assert.equal([...reopened.element.querySelectorAll('.tp-segment__star')].filter((star) => !star.hidden).length, 0);
});

test('Tagesplan: Checkliste, Fortschritt und Notiz bleiben lokal', async () => {
  const env = createEnv();
  const view = await mount(env);
  view.element.querySelector('#tp-tab-list').click();

  const checkboxes = [...view.element.querySelectorAll('.tp-checklist input')];
  assert.equal(checkboxes.length, 11);
  assert.equal(text(view, '.tp-progress'), '0 von 11 erledigt');

  checkboxes[0].click();
  checkboxes[5].click();
  assert.equal(text(view, '.tp-progress'), '2 von 11 erledigt');
  assert.equal(view.element.querySelector('.tp-progress__track').getAttribute('aria-valuenow'), '2');
  view.flush();

  const note = view.element.querySelector('#tp-note');
  note.value = 'Treffpunkt 20:30 an der Wohnung der Freunde (300 m).';
  note.dispatchEvent(new window.Event('input', { bubbles: true }));
  view.flush();

  const reopened = await mount(env);
  reopened.element.querySelector('#tp-tab-list').click();
  const reopenedCheckboxes = [...reopened.element.querySelectorAll('.tp-checklist input')];
  assert.equal(reopenedCheckboxes.filter((checkbox) => checkbox.checked).length, 2);
  assert.equal(text(reopened, '.tp-progress'), '2 von 11 erledigt');
  assert.equal(reopened.element.querySelector('#tp-note').value, 'Treffpunkt 20:30 an der Wohnung der Freunde (300 m).');
});

test('Tagesplan: Taxi-Card zeigt spanischen Text, schließt per Esc und stellt den Fokus wieder her', async () => {
  const env = createEnv();
  const view = await mount(env);
  const trigger = view.element.querySelector('.tp__taxi');
  trigger.focus();

  trigger.click();
  const dialog = document.querySelector('.taxi');
  assert.ok(dialog, 'Taxi-Card fehlt');
  assert.equal(dialog.getAttribute('role'), 'dialog');
  assert.equal(dialog.getAttribute('aria-modal'), 'true');
  assert.match(dialog.textContent, /Por favor, lléveme al Hotel Lodomar Spa & Talasoterapia/);
  assert.match(dialog.textContent, /Calle Río Bidasoa, 1, San Pedro del Pinatar/);
  assert.equal(document.activeElement, dialog.querySelector('.taxi__close'));

  dialog.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(document.querySelector('.taxi'), null);
  assert.equal(document.activeElement, trigger);
});

test('Tagesplan: iOS-Hinweis nur im Browser-Modus und merkt sich das Schließen', async () => {
  const env = createEnv();
  const view = await mount(env, { standalone: false });
  const install = view.element.querySelector('.tp-banner--install');
  assert.ok(install, 'Install-Hinweis fehlt im Browser-Modus');
  assert.match(install.textContent, /Zum Home-Bildschirm/);

  install.querySelector('.tp-banner__close').click();
  assert.equal(view.element.querySelector('.tp-banner--install'), null);

  const reopened = await mount(env, { standalone: false });
  assert.equal(reopened.element.querySelector('.tp-banner--install'), null, 'Schließen wird nicht erinnert');

  const standaloneView = await mount(env, { standalone: true });
  assert.equal(standaloneView.element.querySelector('.tp-banner--install'), null, 'Hinweis erscheint in Standalone');
});

test('Tagesplan: Reminder-Banner mit Check-in, Bag-Drop und Transfer; Schließen merkt sich', async () => {
  const env = createEnv();
  const view = await mount(env);
  const reminder = view.element.querySelector('.tp-banner--reminder');
  assert.ok(reminder, 'Reminder-Banner fehlt');
  assert.match(reminder.textContent, /28\.12\./);
  assert.match(reminder.textContent, /08:15/);
  assert.match(reminder.textContent, /08:35/);
  assert.match(reminder.textContent, /06:30/);
  assert.match(reminder.textContent, /reservas@lodomar\.com/);

  reminder.querySelector('.tp-banner__close').click();
  const reopened = await mount(env);
  assert.equal(reopened.element.querySelector('.tp-banner--reminder'), null);
});

test('Tagesplan: Wetterleiste zeigt Fallback — und Schlechtwetter-Hervorhebung', async () => {
  const env = createEnv();
  const view = await mount(env);
  assert.match(text(view, '.tp-weather'), /Sonnig bis leicht bewölkt/);
  assert.match(text(view, '.tp-weather'), /Max 17 ° \/ Min 7 °/);
  assert.match(text(view, '.tp-weather'), /Regen—/);
  assert.equal(view.element.querySelector('.tp-weather').dataset.badWeather, 'false');
  assert.equal(view.element.querySelector('.tp-day').classList.contains('tp-day--bad'), false);

  const weatherDays = DAYS.map((day) => ({
    ...day,
    weatherCode: 61,
    tempMaxC: 14,
    tempMinC: 9,
    precipitationProbabilityMax: 80,
    windSpeedMaxKmh: 40,
    sunrise: '2026-12-29T08:17',
    sunset: '2026-12-29T17:48',
    source: 'api',
  }));
  const wet = await mount(env, { weatherDays });
  selectDay(wet, 0);
  const strip = wet.element.querySelector('.tp-weather');
  assert.equal(strip.dataset.badWeather, 'true');
  assert.ok(strip.textContent.includes('80 %'));
  assert.ok(strip.textContent.includes('40 km/h'));
  assert.ok(strip.textContent.includes('Schlechtwetter'));
  assert.ok(strip.textContent.includes('Regenwahrscheinlichkeit ≥ 50 %'));
  assert.ok(strip.textContent.includes('Wind ≥ 30 km/h'));
  assert.ok(wet.element.querySelector('.tp-day').classList.contains('tp-day--bad'));

  const reopened = await mount(env, { weatherDays });
  selectDay(reopened, 0);
  assert.equal(reopened.element.querySelector('.tp-weather').dataset.badWeather, 'true');
});

test('Tagesplan: Silvester-Fixpunkt mit als ungeprüft markierter Uhrzeit', async () => {
  const env = createEnv();
  const view = await mount(env);
  selectDay(view, 2);

  const callout = view.element.querySelector('.tp-silvester');
  assert.ok(callout, 'Silvester-Fixpunkt fehlt');
  assert.match(callout.textContent, /8-Personen/);
  assert.match(callout.textContent, /fußläufig/);
  assert.match(callout.textContent, /21:00 ungeprüft/);
  assert.match(callout.textContent, /12 Uvas de la suerte/);

  // 21:00 steht in allen drei Optionen; die Uhrzeit bleibt als ungeprüft markiert.
  for (let optionIndex = 0; optionIndex < 3; optionIndex += 1) {
    selectOption(view, optionIndex);
    assert.ok(optionText(view).includes('21:00'));
    assert.ok(view.element.querySelector('.tp-silvester__meta').textContent.includes('ungeprüft'));
  }
});

test('Tagesplan: Rückflugtag ohne Abendprogramm und ohne Uhrzeit', async () => {
  const env = createEnv();
  const view = await mount(env);
  selectDay(view, 6);
  selectOption(view, 0);

  const slots = view.element.querySelectorAll('.tp-slot');
  assert.equal(slots.length, 3);
  assert.equal(slots[2].querySelector('.tp-slot__time').textContent, '—');
  assert.ok(slots[2].textContent.includes('Zuhause / Anreise abgeschlossen'));
  assert.ok(slots[2].textContent.includes('Kein Abendprogramm'));
});

test('Tagesplan: Standard ohne Karten-Links (Entscheidung 3b/5a), aus per Override', async () => {
  const env = createEnv();
  const off = await mount(env);
  assert.equal(off.element.querySelectorAll('a[href*="maps.google"]').length, 0, 'Standard (Entscheidung 3b/5a) hat keine Karten-Links');

  const on = await mount(env, { mapLinks: true });
  selectDay(on, 1);
  selectOption(on, 0);
  const links = on.element.querySelectorAll('a[href*="maps.google"]');
  assert.ok(links.length > 0, 'Override true rendert Karten-Links');
  for (const link of links) {
    assert.equal(link.getAttribute('target'), '_blank');
    assert.equal(link.getAttribute('rel'), 'noopener noreferrer');
  }
});

test('Tagesplan: je Ort-Eintrag OSM-Kartenvorschau am Ende der Beschreibung', async () => {
  const env = createEnv();
  const view = await mount(env);

  assert.equal(view.element.querySelector('.tp__sidebar .tp__map-panel'), null, 'Kartenbereich in der Seitenleiste sollte nicht existieren');

  const slot = view.element.querySelector('.tp-slot');
  assert.ok(slot, 'Zeitblock fehlt');
  const body = slot.querySelector(':scope > .tp-slot__body');
  assert.ok(body, 'Beschreibung fehlt im Zeitblock');
  const map = body.querySelector(':scope > .tp-map');
  assert.ok(map, 'Kartenvorschau fehlt am Ende der Beschreibung');
  assert.equal(slot.querySelector(':scope > .tp-map'), null, 'Karte steht direkt im Zeitblock');
  assert.equal(body.lastElementChild, map, 'Karte ist nicht das letzte Element der Beschreibung');
  assert.equal(view.element.querySelectorAll('.tp__sidebar .tp-map').length, 0, 'Karte steht in der Seitenleiste');

  const frame = map.querySelector('iframe');
  assert.ok(frame, 'OSM-iframe fehlt');
  assert.ok(frame.src.startsWith('https://www.openstreetmap.org/export/embed.html?'));
  assert.ok(frame.src.includes('marker='), 'Marker fehlt in der Embed-URL');
  assert.match(frame.title, /^OpenStreetMap-Karte: /);
  assert.equal(frame.getAttribute('referrerpolicy'), 'no-referrer');
  assert.equal(frame.getAttribute('loading'), 'eager');

  // Standard (3b/5a): keine externen Karten-Links, trotzdem Kartenvorschau.
  assert.equal(view.element.querySelectorAll('a[href*="maps.google"]').length, 0);

  frame.dispatchEvent(new window.Event('load'));
  assert.equal(map.querySelector('.tp-map__loading'), null, 'Ladezustand bleibt nach load');
  assert.ok(map.classList.contains('tp-map--ready'));
});

test('Tagesplan: 26 Orte-Einträge – je Ort eine Kartenfläche mit genau einem Pin', async () => {
  const env = createEnv();
  const view = await mount(env, { mapLoadTimeoutMs: 1000 });

  let placeSlots = 0;
  let approximateSlots = 0;
  for (let dayIndex = 0; dayIndex < DAYS.length; dayIndex += 1) {
    selectDay(view, dayIndex);
    for (let optionIndex = 0; optionIndex < DAYS[dayIndex].options.length; optionIndex += 1) {
      selectOption(view, optionIndex);
      const option = DAYS[dayIndex].options[optionIndex];
      const slots = [option.morning, option.afternoon, option.evening].filter(Boolean);
      const places = slots.filter((slot) => slot.mapsUrl);
      placeSlots += places.length;

      const maps = view.element.querySelectorAll('.tp-slot .tp-map');
      assert.equal(maps.length, places.length, `${dayIndex}/${optionIndex}: Karte für jeden Ort`);
      assert.equal(
        view.element.querySelectorAll('.tp-slot .tp-map iframe').length,
        places.length,
        `${dayIndex}/${optionIndex}: genau ein Iframe pro Ort`,
      );
      assert.equal(
        view.element.querySelectorAll('.tp__sidebar .tp-map').length,
        0,
        `${dayIndex}/${optionIndex}: Karte in der Seitenleiste`,
      );

      for (const map of maps) {
        const frame = map.querySelector('iframe');
        assert.ok(frame, `${dayIndex}/${optionIndex}: iframe fehlt`);
        assert.ok(frame.src.includes('marker='), `${dayIndex}/${optionIndex}: Marker fehlt`);
        assert.ok(!map.querySelector('.tp-map__fallback'), `${dayIndex}/${optionIndex}: falscher Fallback`);
        assert.equal(map.parentElement?.classList.contains('tp-slot__body'), true, `${dayIndex}/${optionIndex}: Karte nicht in der Beschreibung`);
        assert.equal(map.parentElement?.lastElementChild, map, `${dayIndex}/${optionIndex}: Karte nicht am Ende der Beschreibung`);
        if (map.querySelector('.tp-map__approx')) approximateSlots += 1;
      }
    }
  }
  assert.equal(placeSlots, 26, '26 Orte-Einträge mit mapsUrl');
  assert.equal(approximateSlots, 4, '4 unsichere Orte mit Kennzeichnung „ungefähre Lage“');

  // Lade-Timer auflösen, damit der Testlauf nicht auf Timeouts wartet.
  for (const frame of view.element.querySelectorAll('.tp-map iframe')) {
    frame.dispatchEvent(new window.Event('load'));
  }
});

test('Tagesplan: 31.12. Vormittag trägt die Karte am Ende der Beschreibung', async () => {
  const env = createEnv();
  const view = await mount(env, { mapLoadTimeoutMs: 1000 });

  selectDay(view, 2);
  selectOption(view, 0);

  const slots = [...view.element.querySelectorAll('.tp-slot')];
  const slot = slots.find(
    (el) => el.querySelector(':scope > .tp-slot__time')?.textContent === '08:00 – 12:00',
  );
  assert.ok(slot, 'Zeitblock "08:00 – 12:00" fehlt');
  assert.equal(slot.classList.contains('tp-slot--map'), false, 'Zeitblock hat noch den alten Kartenzustand');

  const body = slot.querySelector(':scope > .tp-slot__body');
  assert.ok(body, 'Beschreibung fehlt im Zeitblock');
  assert.equal(slot.querySelector(':scope > .tp-map'), null, 'Karte steht direkt im Zeitblock');
  const map = body.querySelector(':scope > .tp-map');
  assert.ok(map, 'Karte fehlt am Ende der Beschreibung');
  assert.equal(body.lastElementChild, map, 'Karte ist nicht das letzte Element der Beschreibung');
  assert.equal(slot.querySelectorAll('.tp__map-panel').length, 0, 'Karte steht wieder in der Seitenleiste');

  assert.ok(map.querySelector('iframe'), 'OSM-iframe fehlt');
  assert.match(map.querySelector('.tp-map__approx')?.textContent ?? '', /ungefähre Lage/i, 'Unsicherheit fehlt');

  for (const frame of slot.querySelectorAll('iframe')) {
    frame.dispatchEvent(new window.Event('load'));
  }
});

test('Tagesplan: unsichere Orte tragen die Kennzeichnung „ungefähre Lage“', async () => {
  const env = createEnv();
  const view = await mount(env, { mapLoadTimeoutMs: 1000 });

  // 31.12. Option 3: Wochenmarkt (Calle Las Palmas) + Reparación (Av. del Puerto 113)
  selectDay(view, 2);
  selectOption(view, 2);
  const uncertainMaps = [...view.element.querySelectorAll('.tp-slot .tp-map')];
  assert.equal(uncertainMaps.length, 2, 'Erwartet: Wochenmarkt + Reparación');
  assert.ok(uncertainMaps.every((map) => map.querySelector('.tp-map__approx')), 'Unsicherheitskennzeichnung fehlt');

  // 29.12. Option 1: Hotel + Casa el Huertano – keine Unsicherheitskennzeichnung
  selectDay(view, 0);
  selectOption(view, 0);
  const calmMaps = [...view.element.querySelectorAll('.tp-slot .tp-map')];
  assert.ok(calmMaps.length > 0, 'Kartenflächen fehlen');
  assert.ok(calmMaps.every((map) => !map.querySelector('.tp-map__approx')), 'Falsche Unsicherheitskennzeichnung');

  for (const frame of view.element.querySelectorAll('.tp-map iframe')) {
    frame.dispatchEvent(new window.Event('load'));
  }
});

test('Tagesplan: fehlende Koordinaten zeigen Hinweis statt leerer Karte', async () => {
  const custom = [
    {
      date: '2027-02-01',
      title: 'Testtag ohne Koordinaten',
      options: [
        {
          id: 'custom-1',
          label: 'Option A',
          summary: 'Kurze Beschreibung',
          morning: { activity: 'Restaurant ohne Koordinate', mapsUrl: 'https://maps.google.com/?q=Test' },
          afternoon: { activity: 'Spaziergang' },
          evening: { venue: 'Zu Hause' },
          badWeatherFallback: { title: 'Hotel', note: 'Innen' },
        },
      ],
    },
  ];
  const view = await mount(createEnv(), { days: custom, weatherDays: custom, mapLoadTimeoutMs: 1000 });

  const maps = view.element.querySelectorAll('.tp-slot .tp-map');
  assert.equal(maps.length, 1, 'Nur der Ort mit mapsUrl darf eine Kartenfläche haben');
  assert.equal(maps[0].querySelector('iframe'), null, 'Trotzdem iframe vorhanden');
  assert.match(maps[0].querySelector('.tp-map__fallback').textContent, /Koordinaten.*fehlen/);
});

test('Tagesplan: ohne Netz zeigt jede Karte den Offline-Hinweis statt iframe', async () => {
  const view = await mount(createEnv(), { online: false });

  const maps = view.element.querySelectorAll('.tp-map');
  assert.ok(maps.length > 0, 'Kartenflächen fehlen');
  assert.equal(view.element.querySelectorAll('.tp-map iframe').length, 0, 'iframe offline trotzdem vorhanden');
  assert.ok(view.element.querySelectorAll('.tp-map__fallback').length > 0, 'Fallback fehlt');
  assert.match(view.element.querySelector('.tp-map__fallback').textContent, /Offline/);
});

test('Tagesplan: Tabs per Klick und Pfeiltaste, Panels sind korrekt verknüpft', async () => {
  const env = createEnv();
  const view = await mount(env);
  const planPanel = view.element.querySelector('#tp-panel-plan');
  const listPanel = view.element.querySelector('#tp-panel-list');
  const planTab = view.element.querySelector('#tp-tab-plan');
  const listTab = view.element.querySelector('#tp-tab-list');

  assert.equal(planTab.getAttribute('aria-selected'), 'true');
  assert.equal(listTab.getAttribute('aria-selected'), 'false');
  assert.equal(planPanel.hidden, false);
  assert.equal(listPanel.hidden, true);

  listTab.click();
  assert.equal(listTab.getAttribute('aria-selected'), 'true');
  assert.equal(planPanel.hidden, true);
  assert.equal(listPanel.hidden, false);

  planTab.focus();
  planTab.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  assert.equal(listTab.getAttribute('aria-selected'), 'true');
  assert.equal(document.activeElement, listTab);

  listTab.focus();
  listTab.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
  assert.equal(planTab.getAttribute('aria-selected'), 'true');
  assert.equal(document.activeElement, planTab);
});

test('Tagesplan: entschlüsselte Tage haben Vorrang, sonst die öffentlichen Daten', async () => {
  assert.equal(MAP_LINKS_ENABLED, false, 'Standard ist laut Entscheidung 3b/5a ohne Karten-Links (Override mapLinks:true bleibt)');
  assert.equal(countAlternatives(DAYS), 21);
  assert.equal(resolveDays(undefined), TRIP_DAYS);
  assert.equal(resolveDays([]), TRIP_DAYS);
  assert.equal(resolveDays([{ date: 'x', options: [] }]), TRIP_DAYS, 'Leere Optionen dürfen nicht gelten');

  const custom = [
    {
      date: '2027-01-05',
      title: 'Eigener Testtag',
      options: [
        {
          id: 'custom-1',
          label: 'Option A',
          summary: 'Kurze Beschreibung',
          morning: { activity: 'Spaziergang', walkDistanceKm: 0.5 },
          afternoon: { activity: 'Café' },
          evening: { venue: 'Zu Hause' },
          badWeatherFallback: { title: 'Hotel', note: 'Innen' },
        },
      ],
    },
  ];
  assert.deepEqual(resolveDays(custom), custom);
  assert.equal(resolveDays(custom)[0], custom[0], 'Tagesobjekte bleiben unverändert');

  const view = await mount(createEnv(), { days: custom, weatherDays: custom });
  assert.equal(dayInputs(view).length, 1);
  assert.ok(text(view, '.tp-day__title').includes('Eigener Testtag'));
  assert.ok(optionText(view).includes('Option A'));
});

test('Tagesplan: offline ohne Netzwerk rendert und interagiert (keine Fetch-Abhängigkeit)', async () => {
  const env = createEnv();
  let fetchCalls = 0;
  globalThis.fetch = () => {
    fetchCalls += 1;
    throw new Error('offline');
  };

  const view = await mount(env);
  selectDay(view, 4);
  selectOption(view, 2);
  assert.ok(optionText(view).length > 0);
  assert.equal(view.element.querySelectorAll('.tp-badweather').length, 1);

  view.element.querySelector('#tp-tab-list').click();
  const checkbox = view.element.querySelector('.tp-checklist input');
  checkbox.click();
  view.flush();
  assert.equal(text(view, '.tp-progress'), '1 von 11 erledigt');

  assert.equal(fetchCalls, 0, 'Der Tagesplan darf keine Netzwerkanforderung starten');
  delete globalThis.fetch;
});