/**
 * E2E-Harness: mountet den echten Tagesplan mit echten Daten und CSS in einem
 * Container wie der Safe-Bereich der App. Der Key-Gate bleibt bewusst außen
 * vor (der Test entsperrt nicht, sondern prüft die UI direkt).
 */

import '../../src/styles.css';
import { createTagesplan } from '../../src/tagesplan/tagesplan.js';
import { createMemoryStorage, createPersistentStore } from '../../src/tagesplan/storage.js';
import { TRIP_DAYS } from '../../src/tagesplan/days.js';

const shell = document.createElement('div');
shell.className = 'safe-view';
document.body.append(shell);

const app = document.createElement('div');
app.id = 'app';
shell.append(app);

const view = createTagesplan({
  days: TRIP_DAYS,
  weatherDays: TRIP_DAYS,
  storage: createMemoryStorage(),
  dataStore: createPersistentStore({ idb: null, fallback: createMemoryStorage() }),
  standalone: true,
  showInstallHint: false,
});

app.append(view.element);

try {
  await view.ready;
  window.__tpReady = true;
} catch (error) {
  window.__tpError = String(error?.stack ?? error);
}