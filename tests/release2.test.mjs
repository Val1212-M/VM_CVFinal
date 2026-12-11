// Release 2 end-to-end tests: Bead Pattern Maker (owner: Quinn, qa-test-engineer).
// Same harness as e2e.test.mjs: node:test + the `playwright` library, served by tests/serve-netlify.py (netlify.toml
// headers applied). Playwright browser contexts start with empty storage, like a fresh private window
// (https://playwright.dev/docs/browser-contexts).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch { ({ chromium } = require(path.join(process.env.NODE_PATH || '/opt/node22/lib/node_modules', 'playwright'))); }

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIX = path.join(ROOT, 'tests', 'fixtures');
const EVAL = path.join(ROOT, 'tests', 'eval', 'images');
const SHOTS = path.join(ROOT, 'tests', 'screenshots');
const PORT = 8125;
const BASE = `http://127.0.0.1:${PORT}`;

let server, browser;
const problems = [];
before(async () => {
  server = spawn('python3', [path.join(ROOT, 'tests', 'serve-netlify.py'), String(PORT)], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE + '/')).ok) break; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
});
after(async () => { await browser?.close(); server?.kill(); });

async function newPage(opts = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, ...opts });
  const page = await context.newPage();
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`${page.url()}: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`${page.url()}: pageerror ${e.message}`));
  return { context, page };
}
const tid = (id) => `[data-testid="${id}"]`;
const engineReady = (page, timeout = 60_000) => page.waitForSelector(`${tid('engine')}[data-state="ready"]`, { timeout });
const pick = (page, setting, value) => page.click(`[data-setting="${setting}"] [data-value="${value}"]`);
async function upload(page, file) {
  await page.setInputFiles(tid('file-input'), file);
  await page.waitForFunction(() => document.querySelector('[data-testid="status"]').textContent.startsWith('Photo ready'));
}
async function generate(page) {
  await page.click(tid('generate'));
  await page.waitForFunction(() => /Pattern ready/.test(document.querySelector('[data-testid="status"]').textContent)
    && document.body.dataset.busy === 'false', null, { timeout: 30_000 });
}
const listBeads = (page) => page.locator(`${tid('palette')} .swatch-beads`).allTextContents()
  .then((t) => t.map((s) => Number(s.replace(/\D/g, ''))));

test('bead flow: 29-bead board, shopping list, tiny spots, merge, pattern, print, CSV, gallery record', async () => {
  const { context, page } = await newPage();
  await page.goto(BASE + '/');
  assert.equal(await page.title(), 'Bead Pattern Maker');
  assert.match(await page.textContent(tid('intro')), /about an hour per design/);
  assert.equal(await page.getAttribute(tid('file-input'), 'accept'), 'image/*');
  await engineReady(page);
  await pick(page, 'spriteWidth', 29); await pick(page, 'paletteSize', 8); await pick(page, 'smoothing', 'none');
  await upload(page, path.join(EVAL, 'tree-with-apples.png'));               // 5 apples of 2 beads each
  await generate(page);
  assert.match(await page.textContent(tid('result-meta')), /^29 × 29 beads · 4 colors/);
  const beads = await listBeads(page);
  assert.equal(beads.reduce((a, b) => a + b, 0), 29 * 29, 'shopping list adds up to the board');
  assert.match(await page.textContent(tid('bead-total')), /^841 beads · 4 colors · 8 regions$/);
  assert.match(await page.textContent(tid('tiny-note')), /^5 tiny spots \(1–2 beads\) are boxed in pink/);
  assert.match((await page.locator(`${tid('palette')} .swatch-regions.has-tiny`).allTextContents()).join(), /5 regions · 5 tiny/);
  await page.screenshot({ path: path.join(SHOTS, '11-bead-list.png'), fullPage: true });

  // pattern view
  await page.click('[data-view] [data-value="pattern"]');
  assert.equal(await page.isVisible(tid('pattern-pane')), true);
  assert.equal(await page.isHidden(tid('compare')), true);
  const size = await page.evaluate(() => { const c = document.querySelector('[data-testid="pattern-canvas"]'); return [c.width, c.height]; });
  assert.deepEqual(size, [29 * 35, 29 * 35]);
  // a tiny-spot box (magenta 214,0,122) is drawn on the pattern
  const hasPink = await page.evaluate(() => {
    const c = document.querySelector('[data-testid="pattern-canvas"]'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    for (let i = 0; i < d.length; i += 4) if (d[i] === 214 && d[i + 1] === 0 && d[i + 2] === 122) return true; return false;
  });
  assert.ok(hasPink, 'tiny spots boxed on the pattern');
  await page.screenshot({ path: path.join(SHOTS, '12-bead-pattern-view.png'), fullPage: true });

  // downloads: pattern PNG + CSV list; print calls window.print
  const [dp] = await Promise.all([page.waitForEvent('download'), page.click(tid('download-pattern'))]);
  assert.match(dp.suggestedFilename(), /^bead-pattern-29x29-4c-\d{8}\.png$/);
  assert.equal(fs.readFileSync(await dp.path()).subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  const [dc] = await Promise.all([page.waitForEvent('download'), page.click(tid('download-list'))]);
  assert.match(dc.suggestedFilename(), /^bead-list-29x29-4c-\d{8}\.csv$/);
  const csv = fs.readFileSync(await dc.path(), 'utf8').trim().split(/\r\n/);
  assert.equal(csv[0], 'color,hex,beads,regions,tiny_regions');
  assert.equal(csv.length, 1 + 4 + 2);
  assert.equal(csv[5], 'total,,841,,');
  await page.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
  await page.click(tid('print-pattern'));
  assert.equal(await page.evaluate(() => window.__printed), 1);
  // print stylesheet: only the pattern and the list
  await page.emulateMedia({ media: 'print' });
  assert.equal(await page.isVisible(tid('pattern-canvas')), true);
  assert.equal(await page.isVisible('.create'), false);
  assert.equal(await page.isVisible(tid('palette')), true);
  await page.emulateMedia({ media: 'screen' });

  // merge tiny spots: switch on, Make Again -> no tiny spots, apples merged into the tree
  await page.check(tid('merge-tiny'));
  assert.equal(await page.textContent('[data-testid="generate"] .btn-label'), 'Make Again');
  await generate(page);
  assert.match(await page.textContent(tid('tiny-note')), /^5 tiny spots were merged into a neighbouring color\.$/);
  assert.match(await page.textContent(tid('result-meta')), /3 colors/);
  assert.equal((await listBeads(page)).reduce((a, b) => a + b, 0), 841);

  // 58 = 2 x 2 boards
  await pick(page, 'spriteWidth', 58); await generate(page);
  assert.match(await page.textContent(tid('result-meta')), /^58 × 58 beads/);

  // stored record (db-schema v2) and reload restores the merge switch
  const rec = await page.evaluate(() => window.__pixelArt.db.listSprites().then((l) => {
    const r = l[0]; return { n: l.length, shopping: r.shoppingList, regions: r.regions, patternType: r.pattern?.type, cell: r.cell,
      merge: r.settings.mergeTiny, schema: r.schemaVersion, w: r.width };
  }));
  assert.equal(rec.n, 3); assert.equal(rec.w, 58); assert.equal(rec.patternType, 'image/png'); assert.equal(rec.schema, 2);
  assert.equal(rec.merge, true); assert.ok(rec.cell >= 1);
  assert.equal(rec.shopping.reduce((a, c) => a + c.beads, 0), 58 * 58);
  assert.ok(rec.shopping.every((c) => Number.isInteger(c.regions) && Number.isInteger(c.tiny)));
  assert.equal(rec.regions.total, rec.shopping.reduce((a, c) => a + c.regions, 0));
  await page.reload();
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="gallery"] li').length === 3);
  assert.equal(await page.isChecked(tid('merge-tiny')), true);
  await page.click(`${tid('gallery')} li:last-child .gallery-open`);           // the first (29-bead, unmerged) pattern
  await page.waitForSelector(`${tid('result')}:not([hidden])`);
  assert.match(await page.textContent(tid('tiny-note')), /^5 tiny spots/);
  await page.click('[data-view] [data-value="pattern"]');
  assert.equal(await page.evaluate(() => document.querySelector('[data-testid="pattern-canvas"]').width), 29 * 35);
  await context.close();
});

test('IndexedDB migration: a v1 database with a v1 sprite opens as v2 with a backfilled shopping list', async () => {
  const { context, page } = await newPage();
  await page.goto(BASE + '/styles/tokens.css');                               // same origin, app not loaded
  await page.evaluate(() => new Promise((resolve, reject) => {
    const req = indexedDB.open('pixelart-db', 1);
    req.onupgradeneeded = () => {                                               // exactly the release-1 schema
      const db = req.result;
      db.createObjectStore('sprites', { keyPath: 'id' }).createIndex('createdAt', 'createdAt');
      db.createObjectStore('settings');
      const h = db.createObjectStore('history', { keyPath: 'id', autoIncrement: true }); h.createIndex('at', 'at'); h.createIndex('spriteId', 'spriteId');
    };
    req.onsuccess = async () => {
      const db = req.result;
      const c = new OffscreenCanvas(32, 21); const x = c.getContext('2d'); x.fillStyle = '#d62828'; x.fillRect(0, 0, 32, 21);
      const png = await c.convertToBlob({ type: 'image/png' });
      const tx = db.transaction(['sprites', 'settings'], 'readwrite');
      tx.objectStore('sprites').put({ id: 'v1-sprite', createdAt: 1765400000000, name: 'Old sprite · 32px', source: 'upload', original: png, sprite: png,
        width: 32, height: 21, scale: 16, palette: [{ hex: '#d62828', r: 214, g: 40, b: 40, count: 672 }],
        settings: { spriteWidth: 32, paletteSize: 8, smoothing: 'median' }, stats: { compactness: 0, ms: 9 }, appVersion: '1.0.0' });
      tx.objectStore('settings').put({ spriteWidth: 32, paletteSize: 8, smoothing: 'none' }, 'user');
      tx.oncomplete = () => { db.close(); resolve(); }; tx.onerror = () => reject(tx.error);
    };
    req.onerror = () => reject(req.error);
  }));
  await page.goto(BASE + '/');
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="gallery"] li').length === 1);
  const after = await page.evaluate(() => new Promise((res) => {
    indexedDB.open('pixelart-db').onsuccess = (e) => {
      const db = e.target.result; const tx = db.transaction('sprites');
      tx.objectStore('sprites').get('v1-sprite').onsuccess = (ev) => res({ version: db.version, indexes: [...tx.objectStore('sprites').indexNames],
        shopping: ev.target.result.shoppingList, regions: ev.target.result.regions, schema: ev.target.result.schemaVersion, palette: ev.target.result.palette });
    };
  }));
  assert.equal(after.version, 2);
  assert.deepEqual(after.indexes.sort(), ['createdAt', 'width']);
  assert.deepEqual(after.shopping, [{ hex: '#d62828', r: 214, g: 40, b: 40, beads: 672, regions: null, tiny: null }]);
  assert.equal(after.regions, null); assert.equal(after.schema, 2);
  assert.equal(after.palette[0].count, 672, 'v1 fields kept');
  assert.equal(await page.getAttribute('[data-setting="spriteWidth"] [data-value="32"]', 'aria-checked'), 'true', 'v1 settings restored');
  assert.equal(await page.isChecked(tid('merge-tiny')), false);
  await page.click(`${tid('gallery')} li:first-child .gallery-open`);
  await page.waitForSelector(`${tid('result')}:not([hidden])`);
  assert.match(await page.textContent(tid('tiny-note')), /Saved before region counting existed/);
  assert.match(await page.textContent(`${tid('palette')} .swatch-regions`), /– regions · – tiny/);
  assert.equal(await page.isDisabled(tid('download-pattern')), true);
  await context.close();
});

test('first visit in a fresh (private-window-like) context on a slow 2.4 Mbit/s link: the engine still loads', async () => {
  const { context, page } = await newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 300_000, uploadThroughput: 100_000 });
  const state = await context.storageState({ indexedDB: true });
  assert.deepEqual([state.cookies.length, state.origins.length], [0, 0], 'no cookies, no stored origins: like a new private window');
  const t0 = Date.now();
  await page.goto(BASE + '/');
  assert.equal(await page.evaluate(() => window.__pixelArt.db.countSprites()), 0, 'empty gallery on first visit');
  // the page is usable while the engine loads: a photo can be chosen right away
  await upload(page, path.join(FIX, 'character.png'));
  assert.equal(await page.isDisabled(tid('generate')), true);
  await engineReady(page, 95_000);
  const secs = (Date.now() - t0) / 1000;
  console.log(`engine ready after ${secs.toFixed(1)} s at 2.4 Mbit/s (old 30 s boot timeout ${secs > 30 ? 'would have fired' : 'would have been enough'})`);
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await generate(page);
  await context.close();
});

test('phone: 390 x 844 touch viewport, no sideways scroll, Take Photo opens the camera input, full flow works', async () => {
  const { context, page } = await newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36' });
  await page.goto(BASE + '/');
  assert.equal(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), true, 'touch device');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(overflow <= 0, `page scrolls sideways by ${overflow}px`);
  // every board-width segment fits on screen and is at least 44 px tall
  const boxes = await page.locator('[data-setting="spriteWidth"] [role="radio"]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
  assert.equal(boxes.length, 5);
  for (const b of boxes) { assert.ok(b.right <= 390 && b.left >= 0, JSON.stringify(b)); assert.ok(b.height >= 44, `height ${b.height}`); }
  await engineReady(page);
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.tap(tid('camera-open'))]);
  assert.equal(await chooser.element().getAttribute('capture'), 'environment');
  assert.equal(await chooser.element().getAttribute('accept'), 'image/*');
  assert.equal(await page.isHidden(tid('camera')), true, 'no in-page camera preview on phones');
  await chooser.setFiles(path.join(FIX, 'character.png'));
  await page.waitForFunction(() => document.querySelector('[data-testid="photo-name"]').textContent === 'Camera photo');
  await pick(page, 'spriteWidth', 29);
  await page.tap(tid('generate'));
  await page.waitForFunction(() => /Pattern ready, 29 by 29 beads/.test(document.querySelector('[data-testid="status"]').textContent), null, { timeout: 30_000 });
  assert.equal((await listBeads(page)).reduce((a, b) => a + b, 0), 29 * 29);
  await page.tap('[data-view] [data-value="pattern"]');
  assert.equal(await page.isVisible(tid('pattern-canvas')), true);
  const after = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(after <= 0, `result scrolls sideways by ${after}px`);
  const src = await page.evaluate(() => window.__pixelArt.db.listSprites().then((l) => l[0].source));
  assert.equal(src, 'webcam');
  await page.screenshot({ path: path.join(SHOTS, '13-phone-pattern.png'), fullPage: true });
  await context.close();
});

test('How it works: starts from the problem, technique table, evaluation table from results.json, two failure cases', async () => {
  const { context, page } = await newPage();
  const violations = [];
  await page.exposeFunction('reportViolation', (v) => violations.push(v));
  await page.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => window.reportViolation(`${e.violatedDirective} ${e.blockedURI}`)));
  await page.goto(BASE + '/how-it-works.html');
  const main = await page.textContent('main');
  assert.ok(main.indexOf('Anya') < main.indexOf('k-means'), 'the page starts from the user and her problem');
  for (const w of ['A. Histograms and color segmentation', 'A. Filtering', 'B. Contours, counting and shape measurement', 'calcHist', 'findContours'])
    assert.ok(main.includes(w), w);
  const results = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'eval', 'results.json'), 'utf8'));
  const rows = await page.locator(`${tid('eval-table')} tbody tr`).allTextContents();
  assert.equal(rows.length, 3);
  assert.ok(rows[2].includes(results.summary['median:all'].paletteDE.toFixed(2)), 'table numbers come from results.json');
  assert.equal(results.rows.length / results.configs.length, JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'eval', 'truth.json'), 'utf8')).length);
  const imgs = await page.locator('.eval-pair img').evaluateAll((els) => Promise.all(els.map((e) => e.decode().then(() => e.naturalWidth, () => 0))));
  assert.equal(imgs.length, 4); assert.ok(imgs.every((w) => w > 0), 'failure images load');
  assert.deepEqual(violations, []);
  await page.screenshot({ path: path.join(SHOTS, '14-how-it-works-eval.png'), fullPage: true });
  await page.goto(BASE + '/resources.html');
  const links = await page.locator('main a[href^="http"]').evaluateAll((as) => as.map((a) => a.href));
  for (const k of ['tutorial_js_contours_begin', 'tutorial_js_histogram_begins', 'attributes/capture', '0734-189X(85)90016-7'])
    assert.ok(links.some((l) => l.toLowerCase().includes(k.toLowerCase())), k);
  await context.close();
});

test('no unexpected console errors in release 2 tests', () => {
  const unexpected = problems.filter((m) => !/404|Failed to load resource/.test(m));
  if (unexpected.length) console.log(unexpected.join('\n'));
  assert.deepEqual(unexpected, []);
});
