// End-to-end tests in real Chromium (owner: Quinn, qa-test-engineer).
// Runner: node:test + the `playwright` library (no @playwright/test needed). Server: tests/serve-netlify.py, which
// applies the [[headers]] from netlify.toml, so CSP/caching/MIME behave like the Netlify config.
// Run: node --test tests/          (or: npm test)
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
const SHOTS = path.join(ROOT, 'tests', 'screenshots');
const PORT = 8123;
const BASE = `http://127.0.0.1:${PORT}`;
fs.mkdirSync(SHOTS, { recursive: true });

let server, browser;
const consoleProblems = [];

before(async () => {
  server = spawn('python3', [path.join(ROOT, 'tests', 'serve-netlify.py'), String(PORT)], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(BASE + '/'); if (r.ok) break; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
});
after(async () => { await browser?.close(); server?.kill(); });

async function newPage(opts = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...opts });
  const page = await context.newPage();
  page.on('console', (m) => { if (m.type() === 'error') consoleProblems.push(`${page.url()}: ${m.text()}`); });
  page.on('pageerror', (e) => consoleProblems.push(`${page.url()}: pageerror ${e.message}`));
  return { context, page };
}
const tid = (id) => `[data-testid="${id}"]`;
async function engineReady(page) {
  await page.waitForSelector(`${tid('engine')}[data-state="ready"]`, { timeout: 60_000 });
}
async function pick(page, setting, value) {
  await page.click(`[data-setting="${setting}"] [data-value="${value}"]`);
}
async function upload(page, file) {
  await page.setInputFiles(tid('file-input'), path.join(FIX, file));
  await page.waitForFunction(() => document.querySelector('[data-testid="status"]').textContent.startsWith('Photo ready'));
}
async function generate(page) {
  await page.click(tid('generate'));
  await page.waitForFunction(() => /Pattern ready/.test(document.querySelector('[data-testid="status"]').textContent)
    && document.body.dataset.busy === 'false', null, { timeout: 30_000 });
}
/** Decode PNG bytes in the page (no network): returns size + unique colors. */
async function analyzePng(page, buf) {
  return page.evaluate(async (bytes) => {
    const bmp = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/png' }));
    const c = new OffscreenCanvas(bmp.width, bmp.height); const x = c.getContext('2d'); x.drawImage(bmp, 0, 0);
    const d = x.getImageData(0, 0, bmp.width, bmp.height).data; const set = new Set(); let opaque = true;
    for (let i = 0; i < d.length; i += 4) { set.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]); if (d[i + 3] !== 255) opaque = false; }
    return { w: bmp.width, h: bmp.height, unique: set.size, opaque, colors: [...set].map((v) => '#' + v.toString(16).padStart(6, '0')) };
  }, [...buf]);
}

// ---------------------------------------------------------------------------------------------------------------
test('headers: one CSP per response, strict page, worker eval, vendor immutable, JS MIME', async () => {
  const h = async (p) => (await fetch(BASE + p)).headers;
  for (const p of ['/', '/index.html', '/how-it-works.html', '/resources.html']) {
    const csp = (await h(p)).get('content-security-policy');
    assert.ok(csp, `CSP on ${p}`);
    assert.equal(csp.split("default-src").length - 1, 1, `exactly one policy on ${p}`);
    assert.ok(!csp.includes('unsafe-eval'), `page policy has no eval on ${p}`);
  }
  const w = await h('/src/worker/cv-worker.js');
  assert.match(w.get('content-security-policy'), /'wasm-unsafe-eval' 'unsafe-eval'/);
  assert.equal(w.get('content-security-policy').split('default-src').length - 1, 1);
  assert.match(w.get('content-type'), /javascript/);
  const v = await h('/vendor/opencv-4.13.0.js');
  assert.equal(v.get('cache-control'), 'public, max-age=31536000, immutable');
  assert.equal(v.get('content-security-policy'), null);
  assert.match(v.get('content-type'), /javascript/);
  const app = await h('/src/app/main.js');
  assert.equal(app.get('cache-control'), 'public, max-age=0, must-revalidate');
  assert.equal((await h('/')).get('x-content-type-options'), 'nosniff');
  assert.match((await h('/')).get('permissions-policy'), /camera=\(self\)/);
  // .wasm rule exists in netlify.toml (the single-file build has no .wasm request, but any future one is covered)
  assert.match(fs.readFileSync(path.join(ROOT, 'netlify.toml'), 'utf8'), /for = "\/\*\.wasm"[\s\S]*?Content-Type = "application\/wasm"/);
  const size = fs.statSync(path.join(ROOT, 'vendor', 'opencv-4.13.0.js')).size;
  console.log(`vendor/opencv-4.13.0.js: ${size} bytes`);
});

test('boots: OpenCV.js 4.13.0 loads in the worker under the strict page CSP; page eval is blocked', async () => {
  const { context, page } = await newPage();
  const violations = [];
  await page.exposeFunction('reportViolation', (v) => violations.push(v));
  await page.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => window.reportViolation(`${e.violatedDirective} ${e.blockedURI}`)));
  await page.goto(BASE + '/');
  await engineReady(page);
  assert.equal(await page.textContent(tid('engine-text')), 'Engine ready');
  assert.match(await page.getAttribute(tid('engine'), 'title'), /OpenCV\.js 4\.13\.0/);
  // the main thread never loads OpenCV
  assert.equal(await page.evaluate(() => typeof window.cv), 'undefined');
  // page-level eval must be blocked: inject a same-origin script element that tries eval (runs under the page CSP)
  const evalResult = await page.evaluate(() => new Promise((res) => {
    window.addEventListener('securitypolicyviolation', (e) => { if (e.violatedDirective.startsWith('script-src')) res('blocked'); }, { once: true });
    try { setTimeout('window.__evalRan = true', 0); } catch { res('blocked'); }
    setTimeout(() => res(window.__evalRan ? 'ran' : 'blocked'), 300);
  }));
  assert.equal(evalResult, 'blocked');
  await page.screenshot({ path: path.join(SHOTS, '01-empty-light.png'), fullPage: true });
  await context.close();
  assert.deepEqual(violations.filter((v) => !v.startsWith('script-src') && !v.includes('eval')), [], 'no unexpected CSP violations');
});

test('pipeline: every sprite width x palette size gives exact width, <= K colors, blocky preview', async () => {
  const { context, page } = await newPage();
  await page.goto(BASE + '/');
  await engineReady(page);
  await upload(page, 'landscape.png');
  const results = [];
  for (const [w, k] of [[32, 8], [32, 16], [64, 12], [64, 8], [128, 16], [128, 12]]) {
    await pick(page, 'spriteWidth', w); await pick(page, 'paletteSize', k);
    await generate(page);
    const swatches = await page.locator(`${tid('palette')} li`).count();
    assert.ok(swatches >= 2 && swatches <= k, `${swatches} swatches <= ${k}`);
    const meta = await page.textContent(tid('result-meta'));
    const expectH = Math.round(640 * w / 960);
    assert.ok(meta.startsWith(`${w} × ${expectH} beads`), meta);
    // Download the native PNG and check it
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click(tid('download'))]);
    assert.match(dl.suggestedFilename(), new RegExp(`^pixelart-${w}x${expectH}-${swatches}c-\\d{8}\\.png$`));
    const bytes = fs.readFileSync(await dl.path());
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    const a = await analyzePng(page, bytes);
    assert.equal(a.w, w); assert.equal(a.h, expectH);
    assert.ok(a.unique <= k, `unique ${a.unique} <= ${k}`);
    assert.ok(a.opaque);
    // every sprite color is a palette swatch
    const hexes = await page.locator(`${tid('palette')} .swatch-hex`).allTextContents();
    for (const c of a.colors) assert.ok(hexes.includes(c), `${c} in palette`);
    // preview (after canvas): every scale x scale block is one color
    const blocky = await page.evaluate(() => {
      const c = document.querySelector('[data-testid="after-canvas"]');
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; const W = c.width;
      const s = Math.round(c.width / Number(document.querySelector('[data-testid="result-meta"]').textContent.split(' ')[0]));
      for (let y = 0; y < c.height; y++) for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4, j = (((y / s) | 0) * s * W + ((x / s) | 0) * s) * 4;
        if (d[i] !== d[j] || d[i + 1] !== d[j + 1] || d[i + 2] !== d[j + 2]) return { ok: false, x, y, s };
      }
      return { ok: true, s, W: c.width };
    });
    assert.ok(blocky.ok, JSON.stringify(blocky));
    results.push(`${w}px/${k}c -> ${a.w}x${a.h}, ${a.unique} colors, preview x${blocky.s}`);
  }
  console.log(results.join('\n'));
  await page.screenshot({ path: path.join(SHOTS, '02-result-landscape-light.png'), fullPage: true });
  await context.close();
});

test('character: upload, side-by-side and slider views, Download PNG and Download x8, smoothing options', async () => {
  const { context, page } = await newPage();
  await page.goto(BASE + '/');
  await engineReady(page);
  await upload(page, 'character.png');
  for (const sm of ['none', 'bilateral', 'median']) { await pick(page, 'smoothing', sm); await generate(page); }
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click(tid('download-big'))]);
  assert.match(dl.suggestedFilename(), /^pixelart-64x64-\d+c-x8-\d{8}\.png$/);
  const a = await analyzePng(page, fs.readFileSync(await dl.path()));
  assert.equal(a.w, 512); assert.equal(a.h, 512); assert.ok(a.unique <= 12);
  await page.screenshot({ path: path.join(SHOTS, '03-result-character-side.png'), fullPage: true });
  await page.click('[data-view] [data-value="slider"]');
  assert.equal(await page.getAttribute(tid('compare'), 'data-mode'), 'slider');
  await page.fill(tid('compare-slider'), '30');
  await page.screenshot({ path: path.join(SHOTS, '04-result-character-slider.png'), fullPage: true });
  await context.close();
});

test('gallery: survives a reload, settings restored, open and delete work', async () => {
  const { context, page } = await newPage();
  await page.goto(BASE + '/');
  await engineReady(page);
  await pick(page, 'spriteWidth', 32); await pick(page, 'paletteSize', 16);
  await upload(page, 'character.png'); await generate(page);
  await upload(page, 'landscape.png'); await generate(page);
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="gallery"] li').length === 2);
  await page.reload();
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="gallery"] li').length === 2);
  assert.equal(await page.getAttribute('[data-setting="spriteWidth"] [data-value="32"]', 'aria-checked'), 'true');
  assert.equal(await page.getAttribute('[data-setting="paletteSize"] [data-value="16"]', 'aria-checked'), 'true');
  // stored record shape (db-schema v2: v1 fields + shoppingList, regions, pattern)
  const rec = await page.evaluate(() => new Promise((res) => {
    indexedDB.open('pixelart-db').onsuccess = (e) => {
      const db = e.target.result;
      db.transaction('sprites').objectStore('sprites').getAll().onsuccess = (ev) => {
        const r = ev.target.result[0];
        res({ n: ev.target.result.length, version: db.version, stores: [...db.objectStoreNames],
          originalIsBlob: r.original instanceof Blob, spriteType: r.sprite.type, w: r.width, h: r.height,
          k: r.settings.paletteSize, palette: r.palette.length, hasDate: typeof r.createdAt === 'number', name: r.name });
        db.close();
      };
    };
  }));
  assert.equal(rec.n, 2); assert.equal(rec.version, 2);   // db-schema v2 (release 2)
  assert.deepEqual(rec.stores.sort(), ['history', 'settings', 'sprites']);
  assert.ok(rec.originalIsBlob); assert.equal(rec.spriteType, 'image/png'); assert.equal(rec.w, 32);
  assert.equal(rec.k, 16); assert.ok(rec.palette <= 16); assert.ok(rec.hasDate); assert.ok(rec.name.length > 0);
  // open from gallery
  await page.click(`${tid('gallery')} li:first-child .gallery-open`);
  await page.waitForSelector(`${tid('result')}:not([hidden])`);
  await page.screenshot({ path: path.join(SHOTS, '05-gallery-light.png'), fullPage: true });
  // delete with confirm
  await page.click(`${tid('gallery')} li:first-child .btn-danger-quiet`);
  await page.click(tid('confirm-ok'));
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="gallery"] li').length === 1);
  await page.reload();
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="gallery"] li').length === 1);
  await context.close();
});

test('webcam: fake camera -> capture -> sprite (source webcam)', async () => {
  const { context, page } = await newPage();
  await context.grantPermissions(['camera'], { origin: BASE });
  await page.goto(BASE + '/');
  await engineReady(page);
  await page.click(tid('camera-open'));
  await page.waitForFunction(() => document.querySelector('.camera-video').videoWidth > 0);
  await page.click(tid('camera-capture'));
  await page.waitForFunction(() => document.querySelector('[data-testid="photo-name"]').textContent === 'Webcam photo');
  assert.equal(await page.evaluate(() => document.querySelector('.camera-video').srcObject), null, 'tracks stopped');
  await generate(page);
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="gallery"] li').length === 1);
  const src = await page.evaluate(() => window.__pixelArt.db.listSprites().then((l) => l[0].source));
  assert.equal(src, 'webcam');
  await context.close();
});

test('errors: damaged file, unsupported type, camera denied, OpenCV load failure, quota', async () => {
  // damaged + unsupported
  let { context, page } = await newPage();
  await page.goto(BASE + '/');
  await page.setInputFiles(tid('file-input'), { name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('nope') });
  await page.waitForSelector(`${tid('error')}:not([hidden])`);
  assert.equal(await page.textContent(tid('error')), "This photo couldn't be opened. It may be damaged.");
  await page.setInputFiles(tid('file-input'), { name: 'doc.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await page.waitForFunction(() => document.querySelector('[data-testid="error"]').textContent.includes("isn't supported"));
  assert.equal(await page.isDisabled(tid('generate')), true);
  await context.close();

  // camera denied: a browser without the fake-UI auto-accept flag, permission not granted
  const b2 = await chromium.launch({ args: ['--use-fake-device-for-media-stream'] });
  const c2 = await b2.newContext(); const p2 = await c2.newPage();
  await p2.goto(BASE + '/');
  await p2.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('denied', 'NotAllowedError')); });
  await p2.click(tid('camera-open'));
  await p2.waitForSelector(`${tid('error')}:not([hidden])`);
  assert.match(await p2.textContent(tid('error')), /Camera access is off/);
  assert.equal(await p2.isHidden(tid('camera')), true);
  await b2.close();

  // OpenCV load failure -> fatal pill + Retry
  ({ context, page } = await newPage());
  await page.route('**/vendor/opencv-4.13.0.js', (r) => r.fulfill({ status: 404, body: 'missing' }));
  await page.goto(BASE + '/');
  await page.waitForSelector(`${tid('engine')}[data-state="fatal"]`, { timeout: 40_000 });
  assert.equal(await page.isVisible(tid('engine-retry')), true);
  assert.match(await page.textContent(tid('error')), /pixel engine couldn't load/);
  await page.screenshot({ path: path.join(SHOTS, '06-engine-error.png') });
  await page.unroute('**/vendor/opencv-4.13.0.js');
  await page.click(tid('engine-retry'));
  await engineReady(page);
  await context.close();

  // QuotaExceededError on save -> friendly message, result still shown
  ({ context, page } = await newPage());
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...a) {
      if (this.name === 'sprites') throw new DOMException('Quota exceeded', 'QuotaExceededError');
      return put.apply(this, a);
    };
  });
  await page.goto(BASE + '/');
  await engineReady(page);
  await upload(page, 'character.png'); await generate(page);
  await page.waitForSelector(`${tid('error')}:not([hidden])`);
  assert.equal(await page.textContent(tid('error')), 'Storage is full. Delete some sprites from the gallery and try again.');
  assert.equal(await page.isVisible(tid('result')), true);
  await context.close();
});

test('blocked: Reset app data while another tab holds the database open shows the blocked message', async () => {
  const { context, page } = await newPage();
  await page.goto(BASE + '/');
  await engineReady(page);
  await upload(page, 'character.png'); await generate(page);
  const other = await context.newPage();
  await other.goto(BASE + '/styles/tokens.css');            // same origin, not the app: holds a stubborn connection
  await other.evaluate(() => new Promise((res) => { const r = indexedDB.open('pixelart-db'); r.onsuccess = () => { window.__db = r.result; r.result.onversionchange = null; res(); }; }));
  await page.click(tid('reset'));
  await page.click(tid('confirm-ok'));
  await page.waitForFunction(() => document.querySelector('[data-testid="error"]').textContent.includes('open in another tab'), null, { timeout: 15_000 });
  // closing the other connection lets the reset finish; after reload the gallery is empty
  await other.evaluate(() => window.__db.close());
  await other.close();
  await page.waitForTimeout(300);
  await page.reload();
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="gallery"] li').length === 0);
  assert.equal(await page.isVisible(tid('gallery-empty')), true);
  // Reset happy path: no other tab -> page reloads with an empty gallery
  await upload(page, 'landscape.png'); await engineReady(page); await generate(page);
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="gallery"] li').length === 1);
  await Promise.all([page.waitForEvent('load'), (async () => { await page.click(tid('reset')); await page.click(tid('confirm-ok')); })()]);
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="gallery"] li').length === 0);
  await context.close();
});

test('worker: 20 generations without Wasm heap growth; UI stays responsive; cancel and watchdog respawn', async () => {
  const { context, page } = await newPage();
  await page.goto(BASE + '/');
  await engineReady(page);
  const r = await page.evaluate(async () => {
    const { cv } = window.__pixelArt;
    const W = 1024, H = 768, d = new Uint8ClampedArray(W * H * 4);
    for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0; d[i * 4] = x / 4; d[i * 4 + 1] = y / 3; d[i * 4 + 2] = (x * y) % 255; d[i * 4 + 3] = 255; }
    const run = () => cv.pixelate(new ImageData(new Uint8ClampedArray(d), W, H), { spriteWidth: 128, paletteSize: 16, smoothing: 'bilateral' });
    // responsiveness: count animation frames while one job runs
    let frames = 0, on = true; const tick = () => { frames++; if (on) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
    const t0 = performance.now(); await run(); const jobMs = performance.now() - t0; on = false;
    const heaps = [];
    for (let i = 0; i < 20; i++) { const res = await run(); heaps.push(res.heapBytes); }
    const pong = await cv.ping();
    return { heaps, pong: pong.heapBytes, frames, jobMs };
  });
  console.log(`heap after gen 1: ${r.heaps[0]} B, after gen 20: ${r.heaps[19]} B; ${r.frames} frames during a ${Math.round(r.jobMs)} ms job`);
  assert.equal(r.heaps[19], r.heaps[0], 'Wasm heap did not grow across 20 generations');
  assert.ok(r.frames >= Math.max(1, Math.floor(r.jobMs / 50)), 'main thread kept painting frames during the job');
  // too-large input is rejected by the worker cap (client caps first, so post directly)
  const cap = await page.evaluate(async () => {
    const { cv } = window.__pixelArt;
    const big = new ImageData(2000, 10);
    const res = await cv.pixelate(big, { spriteWidth: 32, paletteSize: 8, smoothing: 'none' });   // client downscales to 1024
    return { w: res.w, h: res.h };
  });
  assert.deepEqual(cap, { w: 32, h: 1 });
  // cancel: terminate + respawn, UI returns to ready
  await upload(page, 'landscape.png');
  await pick(page, 'spriteWidth', 128); await pick(page, 'paletteSize', 16);
  // click Generate and Cancel in the same task so the job can't finish first (it takes ~60 ms)
  await page.evaluate(() => { document.querySelector('[data-testid="generate"]').click(); document.querySelector('[data-testid="cancel"]').click(); });
  await page.waitForFunction(() => document.querySelector('[data-testid="status"]').textContent.startsWith('Cancelled'));
  await engineReady(page);
  await generate(page);
  // client-level: cancel while a job is running in the worker -> rejects 'cancelled', next job works
  const cancelRunning = await page.evaluate(async () => {
    const { CvClient } = await import('/src/worker/cv-client.js');
    const c = new CvClient('/src/worker/cv-worker.js'); await c.ready;
    const p = c._send('hang', {}, []);                     // a job that never ends on its own
    await new Promise((r) => setTimeout(r, 200));
    c.cancel();
    let code = null; try { await p; } catch (e) { code = e.code; }
    const res = await c.pixelate(new ImageData(64, 64), { spriteWidth: 32, paletteSize: 8, smoothing: 'none' });
    c.worker.terminate();
    return { code, w: res.w };
  });
  assert.deepEqual(cancelRunning, { code: 'cancelled', w: 32 });
  // watchdog: a hung job times out, the worker is respawned and works again
  const wd = await page.evaluate(async () => {
    const { CvClient } = await import('/src/worker/cv-client.js');
    const c = new CvClient('/src/worker/cv-worker.js', { jobMs: 1500 });
    await c.ready;
    let code = null;
    try { await c._send('hang', {}, []); } catch (e) { code = e.code; }
    await c.ready;
    const res = await c.pixelate(new ImageData(64, 64), { spriteWidth: 32, paletteSize: 8, smoothing: 'none' });
    c.worker.terminate();
    return { code, restarts: c.restarts, w: res.w };
  });
  assert.deepEqual(wd, { code: 'timeout', restarts: 1, w: 32 });
  await context.close();
});

test('accessibility and pages: keyboard segments, live regions, How it works + Resources linked, dark and mobile screenshots', async () => {
  const { context, page } = await newPage();
  await page.goto(BASE + '/');
  assert.equal(await page.getAttribute(tid('status'), 'role'), 'status');
  assert.equal(await page.getAttribute(tid('error'), 'role'), 'alert');
  await page.focus('[data-setting="spriteWidth"] [aria-checked="true"]');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.getAttribute('[data-setting="spriteWidth"] [data-value="128"]', 'aria-checked'), 'true');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.value), '128');
  await page.click('.topnav a[href="/how-it-works.html"]');
  await page.waitForURL('**/how-it-works.html');
  for (const word of ['OpenCV.js', 'WebAssembly', 'IndexedDB', 'k-means']) assert.ok((await page.textContent('main')).includes(word));
  await page.screenshot({ path: path.join(SHOTS, '07-how-it-works.png'), fullPage: true });
  await page.click('.topnav a[href="/resources.html"]');
  await page.waitForURL('**/resources.html');
  const links = await page.locator('main a[href^="http"]').evaluateAll((as) => as.map((a) => a.href));
  assert.ok(links.length >= 30, `${links.length} resource links`);
  assert.ok(links.some((l) => l.includes('github.com/val1212-m/vm_cvfinal')));
  assert.ok(links.some((l) => l.includes('docs.opencv.org')) && links.some((l) => l.includes('webassembly.org')) && links.some((l) => l.includes('docs.netlify.com')));
  await page.screenshot({ path: path.join(SHOTS, '08-resources.png'), fullPage: true });
  // the footer of the app links both pages
  await page.goto(BASE + '/');
  assert.equal(await page.locator('.footer a[href="/how-it-works.html"]').count(), 1);
  assert.equal(await page.locator('.footer a[href="/resources.html"]').count(), 1);
  await context.close();

  const dark = await newPage({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await dark.page.goto(BASE + '/');
  await engineReady(dark.page);
  await upload(dark.page, 'character.png'); await generate(dark.page);
  await dark.page.screenshot({ path: path.join(SHOTS, '09-result-dark.png'), fullPage: true });
  await dark.context.close();

  const mobile = await newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await mobile.page.goto(BASE + '/');
  await engineReady(mobile.page);
  await upload(mobile.page, 'landscape.png'); await generate(mobile.page);
  await mobile.page.screenshot({ path: path.join(SHOTS, '10-mobile.png'), fullPage: true });
  await mobile.context.close();
});

test('no unexpected console errors across the run', () => {
  const unexpected = consoleProblems.filter((m) => !/404|Failed to load resource|OpenCV failed to load|NetworkError|importScripts|eval|Refused to evaluate|Content Security Policy/.test(m));
  if (unexpected.length) console.log(unexpected.join('\n'));
  assert.deepEqual(unexpected, []);
});
