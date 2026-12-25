import './styles.css';
import { registerServiceWorker } from './sw-registration.js';
import { mountKeyGate } from './key-gate.js';
import { renderSafeView } from './safe-view.js';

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
      app.replaceChildren(renderSafeView(data));
    },
  });
}

createApp();
registerServiceWorker();