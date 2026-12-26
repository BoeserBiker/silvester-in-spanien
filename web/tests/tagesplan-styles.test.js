import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const css = await readFile(new URL('../src/styles.css', import.meta.url), 'utf8');

const rule = (selector) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(^|\\n)\\s*${escaped}\\s*\\{`, 'g').exec(css);
  assert.ok(match, `Regel für "${selector}" fehlt`);
  const start = match.index + match[0].indexOf('{');
  const end = css.indexOf('\n}', start);
  assert.notEqual(end, -1, `Schließende Klammer für "${selector}" fehlt`);
  return css.slice(start, end + 2);
};

test('Styles: Touch-Ziele ≥ 44 px (Chip, Segment, Tab, Checkliste, Taxi)', async () => {
  assert.match(rule('.tp-day-chip__label'), /min-height:\s*44px/);
  assert.match(rule('.tp-segment__text'), /min-height:\s*44px/);
  assert.match(rule('.tp-tab'), /min-height:\s*44px/);
  assert.match(rule('.tp-checklist li'), /min-height:\s*44px/);
  assert.match(rule('.tp-checklist label'), /min-height:\s*44px/);
  assert.match(rule('.tp-banner__close'), /min-width:\s*44px/);
  assert.match(rule('.taxi__close'), /min-height:\s*56px/);
  assert.match(rule('.tp-notes textarea'), /min-height:\s*96px/);
});

test('Styles: Safe Areas für Notch/Home-Indicator (Standalone & Taxi)', async () => {
  const safeView = rule('.safe-view');
  assert.match(safeView, /env\(safe-area-inset-top\)/);
  assert.match(safeView, /env\(safe-area-inset-bottom\)/);

  const taxi = rule('.taxi');
  assert.match(taxi, /position:\s*fixed/);
  assert.match(taxi, /inset:\s*0/);
  assert.match(taxi, /env\(safe-area-inset-top\)/);
  assert.match(taxi, /env\(safe-area-inset-bottom\)/);
  assert.match(taxi, /env\(safe-area-inset-left\)/);
  assert.match(taxi, /env\(safe-area-inset-right\)/);
});

test('Styles: Kein Horizontal-Scroll – flexible Spalten und min-width: 0', async () => {
  assert.match(css, /html[^{]*\{[^}]*overflow-x:\s*visible[^}]*\}/s);
  assert.match(css, /body[^{]*\{[^}]*overflow-x:\s*visible[^}]*\}/s);
  assert.match(rule('.tp__layout'), /grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(rule('.tp-segment__row'), /grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(rule('.tp-slot'), /grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(css, /\.tp-map\s*\{[^}]*margin-top:\s*0\.5rem/s);
  assert.match(css, /\.tp-map__viewport\s*\{[^}]*width:\s*100%/s);
  assert.doesNotMatch(css, /\.tp-slot--map\s*\{/);
  assert.match(rule('.tp-slot__body'), /min-width:\s*0/);
  assert.match(rule('.tp__main'), /min-width:\s*0/);
  assert.match(rule('.tp-notes textarea'), /max-width:\s*100%/);
  assert.match(rule('.tp-day'), /min-width:\s*0/);
  assert.match(rule('.tp-option'), /min-width:\s*0/);
});

test('Styles: Desktop 2-Spalten ab 64rem, Listen 2 Spalten ab 48rem', async () => {
  assert.match(css, /@media\s*\(min-width:\s*64rem\)\s*\{(?:(?!\}).)*\.tp__layout\s*\{[^}]*grid-template-columns:\s*minmax\(14rem,\s*18rem\)\s*minmax\(0,\s*1fr\)/s);
  assert.match(css, /@media\s*\(min-width:\s*48rem\)\s*\{(?:(?!\}).)*\.tp-lists__groups\s*\{[^}]*repeat\(2,\s*minmax\(0,\s*1fr\)\)/s);
});

test('Styles: Fokus-Ringe für Chips, Segmente, Tabs und Felder', async () => {
  const focus = css.slice(css.indexOf('.tp-day-chip input:focus-visible'));
  assert.match(focus, /\.tp-day-chip input:focus-visible \+ \.tp-day-chip__label/);
  assert.match(focus, /\.tp-segment__item input:focus-visible \+ \.tp-segment__text/);
  assert.match(focus, /\.tp-tab:focus-visible/);
  assert.match(focus, /outline:\s*3px solid var\(--accent-primary\)/);
});

test('Styles: Kartenvorschau nutzt Theme-Tokens, 16:10 und volle Breite', () => {
  assert.match(rule('.tp-map'), /min-width:\s*0/);
  const viewport = rule('.tp-map__viewport');
  assert.match(viewport, /aspect-ratio:\s*16\s*\/\s*10/);
  assert.match(viewport, /background:\s*var\(--bg-canvas\)/);
  assert.match(viewport, /border-radius:\s*12px/);
  assert.match(rule('.tp-map iframe'), /position:\s*absolute/);
  assert.match(rule('.tp-map iframe'), /width:\s*100%/);
  assert.match(rule('.tp-map__fallback'), /background:\s*var\(--bg-surface\)/);
  assert.match(rule('.tp-map__fallback'), /color:\s*var\(--ink-secondary\)/);
  assert.match(rule('.tp-map__note'), /color:\s*var\(--ink-secondary\)/);
  assert.match(rule('.tp-map__approx'), /background:\s*var\(--warn-soft\)/);
  assert.match(rule('.tp-map__approx'), /color:\s*var\(--warn-text\)/);
});

test('Styles: Warn-Tokens in beiden Themen', async () => {
  const light = css.slice(css.indexOf(':root'), css.indexOf('@media (prefers-color-scheme: dark)'));
  const dark = css.slice(css.indexOf('@media (prefers-color-scheme: dark)'));
  assert.match(light, /--warn-text:\s*#8a4b00/);
  assert.match(light, /--warn-soft:\s*#fdf1e3/);
  assert.match(dark, /--warn-text:\s*#ffd2a8/);
  assert.match(dark, /--warn-soft:\s*#3a2a1b/);
});

test('Styles: Taxi-Card hoher Kontrast und große Schrift', async () => {
  const taxi = rule('.taxi__text');
  assert.match(taxi, /clamp\(1\.75rem,\s*6vw,\s*3rem\)/);
  assert.match(taxi, /color:\s*#ffffff/);
  const close = rule('.taxi__close');
  assert.match(close, /background:\s*#f5c400/);
  assert.match(close, /color:\s*#0b0f14/);
});