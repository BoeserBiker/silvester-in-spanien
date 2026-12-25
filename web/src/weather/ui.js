import {
  badWeatherReasonText,
  badWeatherReasons,
  buildFallbackDays,
  clothingTip,
  createWeatherService,
  formatClock,
  formatDayHeading,
  formatPercent,
  formatStand,
  formatTemp,
  formatWind,
  DEFAULT_BAD_WEATHER,
} from './weather.js';
import { describeWeatherCode } from './wmo.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function fact(label, value) {
  const item = el('li', 'weather-day__fact');
  item.append(el('span', 'weather-day__fact-label', label));
  item.append(el('span', 'weather-day__fact-value', value));
  return item;
}

/**
 * Baut eine Tageskarte. Nur textContent/append: Fallback-Texte und API-Daten
 * werden nie als HTML interpretiert.
 *
 * @param {object} day Tageswetter (API oder weatherFallback)
 * @param {{ thresholds?: object, now?: Date }} [options]
 * @returns {HTMLLIElement}
 */
export function renderWeatherDay(day, { thresholds = DEFAULT_BAD_WEATHER, now } = {}) {
  const reasons = badWeatherReasons(day, thresholds);
  const item = el('li', 'weather-day');
  item.dataset.weatherDate = day?.date ?? '';
  item.dataset.badWeather = reasons.length > 0 ? 'true' : 'false';
  if (reasons.length > 0) item.classList.add('weather-day--bad');

  const header = el('div', 'weather-day__header');
  const heading = el('h3', 'weather-day__date');
  const time = el('time', '', formatDayHeading(day?.date, { now }));
  if (day?.date) time.setAttribute('datetime', day.date);
  heading.append(time);
  header.append(heading);

  if (reasons.length > 0) {
    header.append(el('span', 'badge badge--bad', 'Schlechtwetter'));
  }
  item.append(header);

  const description = describeWeatherCode(day?.weatherCode);
  const condition = day?.source === 'weatherFallback'
    ? (day.condition ?? 'Keine Wetterdaten')
    : description.label;

  const conditionRow = el('p', 'weather-day__condition');
  const icon = el('span', 'weather-day__icon', description.icon);
  icon.setAttribute('aria-hidden', 'true');
  conditionRow.append(icon, document.createTextNode(` ${condition}`));
  item.append(conditionRow);

  if (reasons.length > 0) {
    item.append(
      el(
        'p',
        'weather-day__warning',
        `Schlechtwetter: ${badWeatherReasonText(reasons, thresholds)}.`,
      ),
    );
  }

  const temps = el('p', 'weather-day__temps');
  temps.append(
    el('strong', '', `Max ${formatTemp(day?.tempMaxC)}`),
    document.createTextNode(' / '),
    el('strong', '', `Min ${formatTemp(day?.tempMinC)}`),
  );
  item.append(temps);

  const facts = el('ul', 'weather-day__facts');
  facts.append(
    fact('Regen', formatPercent(day?.precipitationProbabilityMax)),
    fact('Wind', formatWind(day?.windSpeedMaxKmh)),
    fact('Sonnenaufgang', formatClock(day?.sunrise)),
    fact('Sonnenuntergang', formatClock(day?.sunset)),
  );
  item.append(facts);

  item.append(el('p', 'weather-day__tip', clothingTip(day, thresholds)));

  return item;
}

/**
 * Baut die Wetter-Leiste. Initial wird der Fallback gerendert; nach dem
 * ersten Ergebnis wird der Inhalt aktualisiert (online, Cache oder Fehler).
 *
 * @param {Array<object>} days Reisetage mit `weatherFallback`
 * @param {{ thresholds?: object, now?: Date, service?: object, fetchImpl?: Function, store?: object, ttlMs?: number, timeoutMs?: number, warn?: Function }} [options]
 * @returns {HTMLElement}
 */
export function createWeatherSection(days, options = {}) {
  const section = el('section', 'weather');
  section.setAttribute('aria-labelledby', 'weather-title');
  section.dataset.weatherStatus = 'loading';

  const header = el('div', 'weather__header');
  const title = el('h2', 'weather__title', 'Tageswetter');
  title.id = 'weather-title';

  const stand = el('p', 'weather__stand');
  const standTime = el('span', 'weather__stand-time', 'Stand: —');
  standTime.dataset.weatherStand = 'true';
  const source = el('span', 'weather__source', 'Wetter wird geladen …');
  source.dataset.weatherSource = 'true';
  stand.append(standTime, source);
  header.append(title, stand);
  section.append(header);

  const list = el('ul', 'weather__grid');
  list.setAttribute('aria-label', 'Wetter pro Reisetag');
  for (const day of buildFallbackDays(days)) {
    list.append(renderWeatherDay(day, options));
  }
  section.append(list);

  section.append(
    el(
      'p',
      'weather__note',
      'Werte in °C, Regen in %, Wind in km/h. Bei Schlechtwetter ist die Alternative im Tagesplan zu prüfen.',
    ),
  );

  return section;
}

/**
 * Aktualisiert Leiste und Tageskarten mit einem Ergebnis des Services.
 *
 * @param {HTMLElement} section
 * @param {{ days: Array<object>, status: string, fetchedAt?: string|null, source?: string|null }} result
 * @param {{ thresholds?: object, now?: Date }} [options]
 * @returns {HTMLElement}
 */
export function updateWeatherSection(section, result, options = {}) {
  if (!section) return section;

  const stand = section.querySelector('[data-weather-stand]');
  const source = section.querySelector('[data-weather-source]');
  const list = section.querySelector('.weather__grid');
  const note = section.querySelector('.weather__note');

  if (result.status === 'error') {
    section.dataset.weatherStatus = 'error';
    if (stand) stand.textContent = 'Wetter derzeit nicht verfügbar.';
    if (source) source.textContent = '';
    if (list) list.replaceChildren();
    if (note) {
      note.textContent = 'Die Wetterdaten konnten weder online noch aus dem Cache geladen werden.';
    }
    return section;
  }

  section.dataset.weatherStatus = result.status;

  if (stand) {
    stand.textContent = result.fetchedAt
      ? formatStand(result.fetchedAt, { now: options.now instanceof Date ? options.now : new Date() })
      : 'Stand: —';
  }
  if (source) {
    source.textContent = result.status === 'fallback'
      ? 'Fallback aus den Reisedaten'
      : result.status === 'offline-cache'
        ? 'Cache (offline)'
        : result.status === 'cached'
          ? 'Cache'
          : 'Open-Meteo';
  }

  if (list) {
    list.replaceChildren(...(result.days ?? []).map((day) => renderWeatherDay(day, options)));
  }

  if (note) {
    note.textContent = result.status === 'fallback'
      ? 'Die Live-Daten sind nicht verfügbar; gezeigt werden die verifizierten Fallback-Werte aus den Reisedaten.'
      : 'Werte in °C, Regen in %, Wind in km/h. Bei Schlechtwetter ist die Alternative im Tagesplan zu prüfen.';
  }

  return section;
}

/**
 * Hängt die Wetter-Leiste an `host` und lädt asynchron.
 *
 * @param {HTMLElement} host
 * @param {Array<object>} days Reisetage mit `weatherFallback`
 * @param {object} [options] Siehe createWeatherSection/service
 * @returns {{ element: HTMLElement, ready: Promise<object> }}
 */
export function mountWeather(host, days, options = {}) {
  const section = createWeatherSection(days, options);
  const source = section.querySelector('[data-weather-source]');
  if (source) source.textContent = 'Fallback aus den Reisedaten';
  section.dataset.weatherStatus = 'fallback';
  host.append(section);

  const service = options.service ?? createWeatherService({
    fetchImpl: options.fetchImpl,
    store: options.store,
    now: typeof options.now === 'function' ? options.now : () => options.now ?? new Date(),
    ttlMs: options.ttlMs,
    timeoutMs: options.timeoutMs,
    warn: options.warn,
  });

  const ready = (async () => {
    try {
      const result = await service.getWeather({ days });
      updateWeatherSection(section, result, options);
      return result;
    } catch (error) {
      const result = {
        days: buildFallbackDays(days),
        status: 'error',
        stale: true,
        source: null,
        fetchedAt: null,
        expiresAt: null,
        error,
      };
      updateWeatherSection(section, result, options);
      return result;
    }
  })();

  return { element: section, ready };
}