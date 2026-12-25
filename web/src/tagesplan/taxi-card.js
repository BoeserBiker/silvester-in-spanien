/**
 * 1-Klick-Vollbild „Taxi-Card“ (Pflichtenheft §3.1).
 *
 * Zeigt dem Fahrer den spanischen Text in großer Schrift. Das Dialog ist
 * fokussierbar, escapable, mit Fokus-Falle und stellt den Fokus nach dem
 * Schließen wieder auf den Auslöser wieder her. Es wird immer an <body>
 * angehängt, damit keine transformierte Eltern-Komponente den Vollbild-
 * Bereich einschränkt.
 */

const TAXI_TEXT = 'Por favor, lléveme al Hotel Lodomar Spa & Talasoterapia';
const TAXI_ADDRESS = 'Calle Río Bidasoa, 1, San Pedro del Pinatar';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function focusableWithin(container) {
  return [...container.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
    .filter((node) => !node.hasAttribute('disabled') && node.offsetParent !== null);
}

export function createTaxiCard() {
  let dialog = null;
  let previouslyFocused = null;

  function close() {
    if (!dialog) return;
    const node = dialog;
    dialog = null;
    node.removeEventListener('keydown', onKeyDown);
    node.remove();
    if (previouslyFocused && typeof previouslyFocused.focus === 'function' && previouslyFocused.isConnected) {
      previouslyFocused.focus();
    }
    previouslyFocused = null;
  }

  function onKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = focusableWithin(dialog);
    if (focusable.length === 0) {
      event.preventDefault();
      dialog.focus?.();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function open() {
    if (dialog) return dialog;

    previouslyFocused = document.activeElement;

    dialog = el('div', 'taxi');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'taxi-title');
    dialog.setAttribute('aria-describedby', 'taxi-text');
    dialog.tabIndex = -1;

    const band = el('p', 'taxi__band', 'ZEIGE DEM FAHRER');
    const title = el('p', 'taxi__title', 'Taxi-Card');
    title.id = 'taxi-title';

    const text = el('p', 'taxi__text', TAXI_TEXT);
    text.id = 'taxi-text';

    const address = el('p', 'taxi__address', TAXI_ADDRESS);

    const closeButton = el('button', 'btn btn--block taxi__close', '✕ Schließen');
    closeButton.type = 'button';
    closeButton.addEventListener('click', close);

    dialog.append(band, title, text, address, closeButton);
    dialog.addEventListener('keydown', onKeyDown);
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) close();
    });

    document.body.append(dialog);
    closeButton.focus();
    return dialog;
  }

  return {
    open,
    close,
    get isOpen() {
      return dialog !== null;
    },
    get element() {
      return dialog;
    },
  };
}