import './styles.css';
import { registerServiceWorker } from './sw-registration.js';
import { mountKeyGate } from './key-gate.js';
import { renderSafeView } from './safe-view.js';
import { mountWeather } from './weather/ui.js';
import { createTagesplan } from './tagesplan/tagesplan.js';
import { createVersorgung } from './versorgung/versorgung.js';
import { resolveDays } from './tagesplan/days.js';
import { createLocalStorageStore, createPersistentStore } from './tagesplan/storage.js';

/**
 * Öffentlicher Einstiegspunkt.
 *
 * Die App startet hinter dem Key-Gate. Erst nach erfolgreicher
 * Entschlüsselung von `public/data/trip.enc.json` wird der Safe-Bereich
 * gerendert. Der Schlüssel bleibt im Speicher; es wird nichts persistiert.
 */
const payloadUrl = `${import.meta.env.BASE_URL}data/trip.enc.json`;

function createApp() {
  const app = document.querySelector('#app');
  if (!app) return;

  mountKeyGate({
    root: app,
    payloadUrl,
    onUnlock: (data) => {
      if (!data || typeof data !== 'object') {
        const message = document.createElement('p');
        message.className = 'gate__error';
        message.setAttribute('role', 'alert');
        message.textContent = 'Datenpaket hat unerwartetes Format.';
        app.replaceChildren(message);
        return;
      }
      const view = renderSafeView(data);
      app.replaceChildren(view);

      const days = resolveDays(data.days);
      const tagesplan = createTagesplan({
        days,
        weatherDays: days,
        storage: createLocalStorageStore(),
        dataStore: createPersistentStore(),
      });

      // Tagesplan direkt unter der Kopfzeile, dann die Recherche zu Versorgung/Anreise.
      const header = view.querySelector('.app__header');
      if (header) header.after(tagesplan.element);
      else view.prepend(tagesplan.element);

      const versorgung = createVersorgung();
      tagesplan.element.after(versorgung.element);

      const weather = mountWeather(view, days);
      weather.ready.then((result) => tagesplan.setWeatherDays(result.days));
      const footer = view.querySelector('.app__footer');
      if (footer) view.insertBefore(weather.element, footer);
      else view.append(weather.element);
    },
  });
}

createApp();
registerServiceWorker();