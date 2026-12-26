/**
 * E2E-Layouttest für den Tagesplan (echte Daten + echtes CSS) über Vite-Dev
 * und headless Chrome per CDP. Prüft 375/430/1280:
 * - kein Horizontal-Overflow (Document, Body und alle sichtbaren Elemente)
 * - Touch-Ziele >= 44 px (Ausnahme: Checkbox, deren Label-Zone die 44 px liefert)
 * - Segment-/Chip-Grid schneidet nichts ab
 * - Taxi-Card bleibt im Viewport, close-Zone 56 px
 *
 * Ausführen: node tests/e2e/layout.mjs
 */

import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const CDP_PORT = 9340;
const DEV_PORT = 5199;
const HARNESS = `http://127.0.0.1:${DEV_PORT}/silvester-in-spanien/tests/e2e/harness.html`;
const SCRATCH = '/Users/jorg/.hermes/profiles/coder/cache/scratch';

const waitFor = async (fn, timeoutMs, label) => {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (await fn()) return;
    await delay(150);
  }
  throw new Error(`Timeout beim Warten auf ${label}`);
};

class Cdp {
  constructor(websocket) {
    this.websocket = websocket;
    this.nextId = 0;
    this.pending = new Map();
    websocket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (!message.id || !this.pending.has(message.id)) return;
      const { resolve, reject } = this.pending.get(message.id);
      this.pending.delete(message.id);
      if (message.error) reject(new Error(`${message.method}: ${JSON.stringify(message.error)}`));
      else resolve(message.result);
    };
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++this.nextId;
      this.pending.set(id, { resolve, reject });
      this.websocket.send(JSON.stringify({ id, method, params }));
    });
  }
}

const MEASURE = `(() => {
  const width = window.innerWidth;
  const doc = document.documentElement;
  const visible = (el) => {
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };
  const offenders = [...document.querySelectorAll('body *')]
    .filter((el) => visible(el) && getComputedStyle(el).position !== 'fixed')
    .filter((el) => {
      const rect = el.getBoundingClientRect();
      return rect.right > width + 1 || rect.left < -1;
    })
    .slice(0, 12)
    .map((el) => ({
      tag: el.tagName,
      cls: String(el.className || '').slice(0, 90),
      left: Math.round(el.getBoundingClientRect().left),
      right: Math.round(el.getBoundingClientRect().right),
    }));

  const selector = 'button, .tp-day-chip__label, .tp-segment__text, .tp-tab, .tp-checklist label, .tp-favorite, .tp__taxi, .tp-banner__close, .tp-notes textarea, .tp-segment__item input, .tp-day-chip input';
  const small = [...document.querySelectorAll(selector)]
    .filter((el) => visible(el) && !el.closest('.taxi'))
    .filter((el) => {
      const rect = el.getBoundingClientRect();
      return rect.width < 43.9 || rect.height < 43.9;
    })
    .slice(0, 12)
    .map((el) => ({
      tag: el.tagName,
      cls: String(el.className || '').slice(0, 60),
      width: Math.round(el.getBoundingClientRect().width),
      height: Math.round(el.getBoundingClientRect().height),
    }));

  const rows = (selector) => [...document.querySelectorAll(selector)].map((el) => ({
    scrollWidth: el.scrollWidth,
    clientWidth: el.clientWidth,
  }));

  const mapSlots = [...document.querySelectorAll('.tp-slot:has(.tp-map)')].map((slot) => {
    const map = slot.querySelector(':scope > .tp-slot__body > .tp-map');
    const time = slot.querySelector(':scope > .tp-slot__time');
    const body = slot.querySelector(':scope > .tp-slot__body');
    if (!map || !time || !body) return null;
    const m = map.getBoundingClientRect();
    const t = time.getBoundingClientRect();
    const b = body.getBoundingClientRect();
    return {
      time: time.textContent,
      mapTop: Math.round(m.top),
      mapLeft: Math.round(m.left),
      mapRight: Math.round(m.right),
      mapHeight: Math.round(m.height),
      timeBottom: Math.round(t.bottom),
      bodyLeft: Math.round(b.left),
      bodyRight: Math.round(b.right),
      mapFullWidth: Math.abs(m.left - b.left) <= 1 && Math.abs(m.right - b.right) <= 1,
      mapLastChild: body.lastElementChild === map,
      mapBelowTime: m.top >= t.bottom - 8,
      inDay: !!map.closest('.tp-day'),
      inMain: !!map.closest('.tp__main'),
      sidebar: !!map.closest('.tp__sidebar'),
    };
  }).filter(Boolean);

  const layout = document.querySelector('.tp__layout');
  const dayGrid = document.querySelector('.tp-day-grid');
  return {
    width,
    docScrollWidth: doc.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    offenders,
    small,
    segmentRows: rows('.tp-segment__row'),
    dayChips: rows('.tp-day-chip'),
    layoutColumns: layout ? getComputedStyle(layout).gridTemplateColumns : null,
    dayColumns: dayGrid ? getComputedStyle(dayGrid).gridTemplateColumns : null,
    dayCount: document.querySelectorAll('.tp-day-chip').length,
    optionCount: document.querySelectorAll('.tp-segment__item').length,
    mapSlots,
  };
})()`;

const TAXI_MEASURE = `(() => {
  const dialog = document.querySelector('.taxi');
  if (!dialog) return { open: false };
  const rect = dialog.getBoundingClientRect();
  const close = dialog.querySelector('.taxi__close')?.getBoundingClientRect();
  return {
    open: true,
    left: Math.round(rect.left),
    right: Math.round(rect.right),
    width: Math.round(rect.width),
    scrollWidth: dialog.scrollWidth,
    clientWidth: dialog.clientWidth,
    closeWidth: close ? Math.round(close.width) : null,
    closeHeight: close ? Math.round(close.height) : null,
    scrollsVertically: dialog.scrollHeight > dialog.clientHeight + 1,
  };
})()`;

const main = async () => {
  const profile = await mkdtemp(join(SCRATCH, 'tp-e2e-'));
  const dev = spawn('npm', ['run', 'dev', '--', '--port', String(DEV_PORT), '--strictPort'], {
    cwd: new URL('../..', import.meta.url),
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let chrome = null;
  let websocket = null;
  const chromeOutput = [];

  try {
    chrome = spawn(CHROME, [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--remote-allow-origins=*',
      `--remote-debugging-port=${CDP_PORT}`,
      `--user-data-dir=${profile}`,
      'about:blank',
    ], { stdio: ['ignore', 'pipe', 'pipe'] });
    chrome.stdout.on('data', (chunk) => chromeOutput.push(chunk));
    chrome.stderr.on('data', (chunk) => chromeOutput.push(chunk));

    await waitFor(async () => {
      try {
        const response = await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`);
        return response.ok;
      } catch {
        return false;
      }
    }, 15000, 'Chrome/CDP');

    await waitFor(async () => {
      try {
        const response = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
        const targets = await response.json();
        return targets.some((target) => target.type === 'page');
      } catch {
        return false;
      }
    }, 15000, 'Chrome-Target');

    const targets = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
    const page = targets.find((target) => target.type === 'page');
    websocket = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      websocket.onopen = resolve;
      websocket.onerror = reject;
    });
    const cdp = new Cdp(websocket);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    const navigate = async () => {
      await cdp.send('Page.navigate', { url: HARNESS });
      await waitFor(async () => {
        const result = await cdp.send('Runtime.evaluate', {
          expression: 'window.__tpReady === true',
          returnByValue: true,
        });
        return result?.result?.value === true;
      }, 20000, 'Tagesplan-Harness').catch(async (error) => {
        const snapshot = await cdp.send('Runtime.evaluate', {
          expression: 'JSON.stringify({ ready: window.__tpReady === true, error: window.__tpError, url: location.href, title: document.title, text: document.body.innerText.slice(0, 300) })',
          returnByValue: true,
        });
        throw new Error(`${error.message} – Snapshot: ${snapshot?.result?.value ?? 'kein Snapshot'}`);
      });
    };

    const results = [];
    for (const width of [375, 430, 1280]) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width,
        height: 900,
        deviceScaleFactor: 2,
        mobile: width < 500,
        screenWidth: width,
        screenHeight: 900,
      });
      await navigate();
      const metrics = await cdp.send('Runtime.evaluate', { expression: MEASURE, returnByValue: true });
      const data = metrics.result.value;

      const horizontalOverflow = data.docScrollWidth > data.width + 1 || data.bodyScrollWidth > data.width + 1;
      const offenders = data.offenders.length > 0;
      const smallTargets = data.small.length > 0;
      const segmentsClipped = data.segmentRows.some((row) => row.scrollWidth > row.clientWidth + 1);
      const chipsClipped = data.dayChips.some((chip) => chip.scrollWidth > chip.clientWidth + 1);

      const mapSlotsOk =
        data.mapSlots.length > 0
        && data.mapSlots.every((slot) => slot.mapFullWidth && slot.mapLastChild && slot.mapBelowTime && slot.inDay && slot.inMain && !slot.sidebar);

      const result = {
        width,
        dayCount: data.dayCount,
        optionCount: data.optionCount,
        layoutColumns: data.layoutColumns,
        dayColumns: data.dayColumns,
        docScrollWidth: data.docScrollWidth,
        offenders: data.offenders,
        smallTargets: data.small,
        segmentsClipped,
        chipsClipped,
        mapSlots: data.mapSlots.length,
        mapSlotsOk,
        pass:
          !horizontalOverflow
          && !offenders
          && !smallTargets
          && !segmentsClipped
          && !chipsClipped
          && mapSlotsOk,
      };
      results.push(result);

      // 31.12. Vormittag: Karte am Ende der Beschreibung, volle Breite
      await cdp.send('Runtime.evaluate', {
        expression: `(() => {
          const chip = [...document.querySelectorAll('.tp-day-chip')].find((el) => el.textContent.includes('31.12'));
          chip?.click();
          document.querySelector('.tp-segment__item')?.click();
          return true;
        })()`,
        returnByValue: true,
      });
      await delay(100);
      const slotData = await cdp.send('Runtime.evaluate', {
        expression: `(() => {
          const slot = [...document.querySelectorAll('.tp-slot')].find(
            (el) => el.querySelector(':scope > .tp-slot__time')?.textContent === '08:00 – 12:00',
          );
          if (!slot) return { found: false };
          const map = slot.querySelector(':scope > .tp-slot__body > .tp-map');
          const time = slot.querySelector(':scope > .tp-slot__time');
          const body = slot.querySelector(':scope > .tp-slot__body');
          if (!map || !time || !body) return { found: true, missing: 'Karte, Zeit oder Beschreibung fehlt' };
          const m = map.getBoundingClientRect();
          const t = time.getBoundingClientRect();
          const b = body.getBoundingClientRect();
          return {
            found: true,
            mapLeft: Math.round(m.left),
            mapTop: Math.round(m.top),
            mapRight: Math.round(m.right),
            mapWidth: Math.round(m.width),
            bodyLeft: Math.round(b.left),
            bodyRight: Math.round(b.right),
            timeBottom: Math.round(t.bottom),
            mapFullWidth: Math.abs(m.left - b.left) <= 1 && Math.abs(m.right - b.right) <= 1,
            mapLastChild: body.lastElementChild === map,
            mapBelowTime: m.top >= t.bottom - 8,
            inSidebar: !!map.closest('.tp__sidebar'),
          };
        })()`,
        returnByValue: true,
      });
      const slot = slotData.result.value;
      const slotPass = slot.found && slot.mapFullWidth && slot.mapLastChild && slot.mapBelowTime && !slot.inSidebar;
      result.slot3112 = slot;
      result.slot3112Pass = slotPass;
      result.pass = result.pass && slotPass;

      if (!result.pass) {
        if (offenders) console.log('  Overflow-Elemente:', JSON.stringify(data.offenders));
        if (smallTargets) console.log('  Zu kleine Ziele:', JSON.stringify(data.small));
        if (segmentsClipped) console.log('  Segment-Rows:', JSON.stringify(data.segmentRows));
        if (chipsClipped) console.log('  Chips:', JSON.stringify(data.dayChips));
        if (!mapSlotsOk) console.log('  Kartenzahl/Geometrie:', JSON.stringify(data.mapSlots));
        if (!slotPass) console.log('  31.12.-Karte:', JSON.stringify(slot));
      }
      console.log(
        `${result.pass ? 'PASS' : 'FAIL'} ${width}px – Tage ${data.dayCount}/21 Optionen, Kartenzahl ${data.mapSlots.length}, 31.12. Vormittag: ${slotPass ? 'OK' : 'FEHLT'} (Karte left ${slot.mapLeft ?? '-'} / top ${slot.mapTop ?? '-'}, Zeit bottom ${slot.timeBottom ?? '-'}, Beschreibung left ${slot.bodyLeft ?? '-'}), Layout: ${data.layoutColumns}, Overflow: ${data.docScrollWidth}/${data.width}`,
      );

      if (width < 500) {
        await cdp.send('Runtime.evaluate', { expression: "document.querySelector('.tp__taxi')?.click()", returnByValue: true });
        await delay(200);
        const taxi = await cdp.send('Runtime.evaluate', { expression: TAXI_MEASURE, returnByValue: true });
        const taxiData = taxi.result.value;
        const taxiPass = taxiData.open
          && taxiData.left === 0
          && taxiData.right === width
          && taxiData.scrollWidth <= width + 1
          && taxiData.closeWidth >= 56
          && taxiData.closeHeight >= 56;
        console.log(`${taxiPass ? 'PASS' : 'FAIL'} ${width}px – Taxi-Card: ${JSON.stringify(taxiData)}`);
        result.taxiPass = taxiPass;
        result.pass = result.pass && taxiPass;

        await cdp.send('Runtime.evaluate', { expression: "document.querySelector('.taxi__close')?.click()", returnByValue: true });
        await delay(150);
      }
    }

    const failed = results.filter((result) => !result.pass);
    console.log(`\n${failed.length === 0 ? 'Alle Layout-Checks grün.' : `${failed.length} Layout-Check(s) fehlgeschlagen.`}`);
    process.exitCode = failed.length === 0 ? 0 : 1;
  } catch (error) {
    console.error(error);
    if (chromeOutput.length > 0) console.error(chromeOutput.join('').slice(0, 4000));
    process.exitCode = 1;
  } finally {
    websocket?.close();
    chrome?.kill();
    dev.kill();
    await rm(profile, { recursive: true, force: true }).catch(() => {});
  }
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});