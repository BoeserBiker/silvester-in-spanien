import {
  SafeDataError,
  decryptSafe,
  parseMagicLink,
  stripKeyFromHash,
} from './crypto/safe-crypto.js';

/**
 * Sperrbildschirm (Key-Gate) für das verschlüsselte Datenpaket.
 *
 * - Manuelle Schlüssel-Eingabe per Formular (Enter bestätigt).
 * - URL-Hash `#key=…` wird automatisch verwendet und nach erfolgreicher
 *   Entschlüsselung per `history.replaceState` entfernt.
 * - Der Schlüssel wird weder gespeichert noch geloggt; der Klartext
 *   bleibt nur im Speicher der laufenden Seite.
 *
 * @param {{ root: HTMLElement, payloadUrl: string, onUnlock: (data: unknown) => void }} options
 * @returns {void}
 */
export function mountKeyGate({ root, payloadUrl, onUnlock }) {
  if (!root) throw new Error('mountKeyGate: root-Element fehlt.');

  let busy = false;
  let payloadPromise = null;

  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
  };

  const gate = element('main', 'gate');
  gate.setAttribute('aria-labelledby', 'gate-title');

  const lock = element('div', 'gate__lock', '🔒');
  lock.setAttribute('aria-hidden', 'true');

  const eyebrow = element('p', 'app__eyebrow', 'Reiseführer · offline');
  const title = element('h1', 'gate__title', 'Reisedaten entsperren');
  title.id = 'gate-title';

  const intro = element(
    'p',
    'gate__intro',
    'Flüge, Hotel, Transfer und Notfallkontakte sind verschlüsselt. Schlüssel eingeben oder Magic-Link öffnen.',
  );

  const form = element('form', 'gate__form');
  form.noValidate = true;

  const label = element('label', 'sr-only', 'Schlüssel');
  label.htmlFor = 'safe-key';

  const input = element('input', 'gate__input');
  input.id = 'safe-key';
  input.type = 'password';
  input.name = 'key';
  input.placeholder = 'Schlüssel';
  input.autocomplete = 'off';
  input.autocapitalize = 'off';
  input.spellcheck = false;
  input.setAttribute('enterkeyhint', 'go');
  input.setAttribute('aria-describedby', 'gate-hint gate-error');

  const hint = element('p', 'gate__hint', 'Enter zum Bestätigen · Entschlüsselung lokal (PBKDF2 + AES-GCM)');
  hint.id = 'gate-hint';

  const status = element('p', 'gate__status');
  status.id = 'gate-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');

  const error = element('p', 'gate__error');
  error.id = 'gate-error';
  error.setAttribute('role', 'alert');
  error.hidden = true;

  const submit = element('button', 'btn btn-primary btn-block', 'Entsperren');
  submit.type = 'submit';

  form.append(label, input, hint, status, error, submit);

  const note = element(
    'p',
    'gate__note',
    'Der Magic-Link #key=… öffnet die App automatisch; nach dem Entsperren wird der Hash aus der Adresszeile entfernt. Der Schlüssel wird nicht gespeichert.',
  );
  const risk = element(
    'p',
    'gate__note gate__note--muted',
    'Restrisiko: Der Hash bleibt in der Browser-History sichtbar. Auf einem geteilten Gerät keine Magic-Links aus der URL kopieren.',
  );

  gate.append(lock, eyebrow, title, intro, form, note, risk);
  root.replaceChildren(gate);

  const clearError = () => {
    error.hidden = true;
    error.textContent = '';
  };

  const showError = (message) => {
    error.textContent = message;
    error.hidden = false;
    input.focus();
  };

  const setBusy = (isBusy) => {
    busy = isBusy;
    submit.disabled = isBusy;
    input.disabled = isBusy;
    submit.textContent = isBusy ? 'Entschlüsselt …' : 'Entsperren';
  };

  const messageFor = (error_) => {
    if (!(error_ instanceof SafeDataError)) return 'Schlüssel nicht korrekt.';
    if (error_.code === 'PAYLOAD_UNAVAILABLE') return 'Datenpaket nicht verfügbar.';
    if (error_.code === 'INVALID_PAYLOAD') return 'Datenpaket ist unvollständig oder beschädigt.';
    return 'Schlüssel nicht korrekt.';
  };

  const removeKeyFromUrl = () => {
    if (!parseMagicLink(globalThis.location?.href)) return;
    const clean = stripKeyFromHash(globalThis.location.href);
    if (clean !== globalThis.location.href) {
      globalThis.history.replaceState(null, '', clean);
    }
  };

  const submitKey = async (value) => {
    if (busy) return;
    const key = value ?? input.value;
    if (key.length === 0) {
      showError('Bitte Schlüssel eingeben.');
      return;
    }

    setBusy(true);
    clearError();
    status.textContent = 'Entschlüsselt …';

    try {
      payloadPromise ??= fetch(payloadUrl, { cache: 'no-store' }).then(async (response) => {
        if (!response.ok) {
          throw new SafeDataError('Datenpaket nicht verfügbar.', 'PAYLOAD_UNAVAILABLE');
        }
        try {
          return await response.json();
        } catch {
          throw new SafeDataError('Datenpaket ist unvollständig oder beschädigt.', 'INVALID_PAYLOAD');
        }
      });

      const payload = await payloadPromise;
      const data = await decryptSafe(payload, key);
      removeKeyFromUrl();
      status.textContent = '';
      setBusy(false);
      onUnlock(data);
      return;
    } catch (error_) {
      status.textContent = '';
      if (error_ instanceof SafeDataError && (error_.code === 'PAYLOAD_UNAVAILABLE' || error_.code === 'INVALID_PAYLOAD')) {
        payloadPromise = null;
      }
      showError(messageFor(error_));
      setBusy(false);
    }
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    void submitKey();
  });

  const magicKey = parseMagicLink(globalThis.location?.href);
  if (magicKey) {
    status.textContent = 'Magic-Link wird geprüft …';
    input.value = magicKey;
    void submitKey(magicKey);
  } else {
    // Nach dem ersten Frame fokussieren, damit der Mobile-Keyboard-Blick nicht
    // sofort die Seite scrollt.
    globalThis.queueMicrotask(() => input.focus());
  }
}