/**
 * Kompakte Wetterleiste oben in der Tageskarte (Pflichtenheft §3.2).
 *
 * Wiederverwendet die Formatierungen und die Schlechtwetter-Schwellen des
 * Wetter-Moduls; die vollständige Übersicht bleibt die Wetter-Sektion im
 * Safe-Bereich. Fehlende Werte werden als „—“ angezeigt, nie als 0.
 */

import {
  DEFAULT_BAD_WEATHER,
  badWeatherReasonText,
  badWeatherReasons,
  buildFallbackDay,
  clothingTip,
  formatClock,
  formatPercent,
  formatTemp,
  formatWind,
} from '../weather/weather.js';
import { describeWeatherCode } from '../weather/wmo.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function fact(label, value) {
  const item = el('li', 'tp-weather__fact');
  item.append(el('span', 'tp-weather__fact-label', label), el('strong', 'tp-weather__fact-value', value));
  return item;
}

/**
 * @param {object} day Tageswetter (API-Merge oder weatherFallback)
 * @param {{ thresholds?: object, date?: string }} [options]
 * @returns {HTMLElement}
 */
export function renderWeatherStrip(day, { thresholds = DEFAULT_BAD_WEATHER, date } = {}) {
  const weather = day?.weatherFallback && day.precipitationProbabilityMax === undefined
    ? buildFallbackDay(day)
    : day;

  const reasons = badWeatherReasons(weather, thresholds);
  const root = el('div', 'tp-weather');
  root.dataset.weatherDate = weather?.date ?? date ?? '';
  root.dataset.badWeather = reasons.length > 0 ? 'true' : 'false';
  if (reasons.length > 0) root.classList.add('tp-weather--bad');

  const main = el('div', 'tp-weather__main');
  const description = describeWeatherCode(weather?.weatherCode);
  const icon = el('span', 'tp-weather__icon', description.icon);
  icon.setAttribute('aria-hidden', 'true');

  const condition = el(
    'span',
    'tp-weather__condition',
    weather?.source === 'weatherFallback'
      ? (weather.condition ?? 'Keine Wetterdaten')
      : description.label,
  );

  const temps = el('span', 'tp-weather__temps');
  temps.append(
    el('strong', '', `Max ${formatTemp(weather?.tempMaxC)}`),
    document.createTextNode(' / '),
    el('strong', '', `Min ${formatTemp(weather?.tempMinC)}`),
  );

  main.append(icon, condition, temps);
  if (reasons.length > 0) main.append(el('span', 'badge badge--bad', 'Schlechtwetter'));
  root.append(main);

  const facts = el('ul', 'tp-weather__facts');
  facts.append(
    fact('Regen', formatPercent(weather?.precipitationProbabilityMax)),
    fact('Wind', formatWind(weather?.windSpeedMaxKmh)),
    fact('Sonnenaufgang', formatClock(weather?.sunrise)),
    fact('Sonnenuntergang', formatClock(weather?.sunset)),
  );
  root.append(facts);

  if (reasons.length > 0) {
    root.append(
      el('p', 'tp-weather__warning', `Schlechtwetter: ${badWeatherReasonText(reasons, thresholds)}.`),
    );
  }

  root.append(el('p', 'tp-weather__tip', clothingTip(weather, thresholds)));
  return root;
}