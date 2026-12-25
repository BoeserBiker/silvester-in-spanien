import './styles.css';
import { registerServiceWorker } from './sw-registration.js';

function createApp() {
  const app = document.querySelector('#app');
  if (!app) return;

  const header = document.createElement('header');
  header.className = 'app__header';

  const eyebrow = document.createElement('p');
  eyebrow.className = 'app__eyebrow';
  eyebrow.textContent = 'Reiseführer · offline';

  const title = document.createElement('h1');
  title.textContent = 'Silvester in Spanien';

  header.append(eyebrow, title);

  const main = document.createElement('main');

  const card = document.createElement('section');
  card.className = 'app__card';

  const heading = document.createElement('h2');
  heading.textContent = 'Alicante & San Pedro del Pinatar';

  const dates = document.createElement('p');
  dates.textContent = '29. Dezember 2026 bis 4. Januar 2027';

  const note = document.createElement('p');
  note.className = 'app__note';
  note.textContent =
    'Skelett: Die Tagesplan-UI mit Alternativen, Wetter und Verschlüsselung folgt in Phase 2. ' +
    'Die App ist installierbar und funktioniert offline.';

  card.append(heading, dates, note);
  main.append(card);

  const footer = document.createElement('footer');
  footer.className = 'app__footer';
  footer.textContent = 'Hotel Lodomar Spa & Talasoterapia · San Pedro del Pinatar';

  app.append(header, main, footer);
}

createApp();
registerServiceWorker();