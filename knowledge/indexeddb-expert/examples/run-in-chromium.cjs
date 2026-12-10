// Serves this folder, runs phase 1, RELOADS the page (same profile), runs phase 2, checks the results.
// Usage: node run-in-chromium.cjs   (needs `playwright`)
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { chromium } = require('playwright');
const types = { '.html': 'text/html', '.mjs': 'text/javascript' };
const server = http.createServer((req, res) => fs.readFile(path.join(__dirname, req.url.split('?')[0]), (e, b) => {
  if (e) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(req.url.split('?')[0])] }); res.end(b);
})).listen(0, async () => {
  const base = `http://localhost:${server.address().port}/harness.html`;
  const browser = await chromium.launch(); const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('[pageerror]', e.message));
  page.on('console', (m) => console.log('[console]', m.text()));
  const grab = async (phase) => { await page.goto(`${base}?phase=${phase}`);
    return (await page.waitForFunction(() => window.__out, null, { timeout: 30000 })).jsonValue(); };
  const p1 = await grab(1);
  const p2 = await grab(2);                                       // a new navigation = a refresh of the app
  console.log(JSON.stringify({ p1, p2 }, null, 1));
  assert.deepEqual(p1.ex1.stores, ['history', 'settings', 'sprites']);
  assert.deepEqual(p2.ex1.order, ['b', 'a']); assert.equal(p2.ex1.isBlob, true); assert.equal(p2.ex1.type, 'image/png');
  assert.deepEqual(p2.ex1.size, [64, 48]); assert.deepEqual(p2.ex1.afterDelete, ['b']);
  assert.deepEqual(p2.ex1.v2, { version: 2, indexes: ['createdAt', 'spriteWidth'], kept: 1 });
  assert.equal(p2.ex1.openOlder, 'VersionError');
  assert.deepEqual(p2.ex2, { wrongA: 'TransactionInactiveError', wrongB: 'InvalidStateError', right: true, abort: 'ConstraintError', zWritten: false });
  assert.deepEqual(p2.ex3, { ignoring: ['blocked', 'upgradeneeded'], polite: ['upgradeneeded'], oldTabNotified: true });
  console.log('ALL OK'); await browser.close(); server.close();
});
