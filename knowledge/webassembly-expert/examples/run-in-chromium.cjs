// Runs page.html in headless Chromium against a tiny static server and checks every result.
// Usage: OPENCV_JS=/path/to/opencv.js node run-in-chromium.cjs   (needs `playwright`)
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { chromium } = require('playwright');
// Minimal valid module exporting add(i32,i32)->i32, written byte by byte (WebAssembly binary format).
const ADD_WASM = Uint8Array.from([0,97,115,109,1,0,0,0,1,7,1,96,2,127,127,1,127,3,2,1,0,7,7,1,3,97,100,100,0,0,10,9,1,7,0,32,0,32,1,106,11]);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm' };
const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/add.wasm') { res.writeHead(200, { 'Content-Type': 'application/wasm' }); return res.end(ADD_WASM); }
  if (url === '/wrong-mime/add.wasm') { res.writeHead(200, { 'Content-Type': 'application/octet-stream' }); return res.end(ADD_WASM); }
  const file = url === '/vendor/opencv.js' ? process.env.OPENCV_JS : path.join(__dirname, url);
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }); res.end(buf);
  });
}).listen(0, async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on('console', (m) => m.type() === 'error' && console.error('[page]', m.text()));
  await page.goto(`http://localhost:${server.address().port}/page.html`);
  const log = await page.waitForFunction(() => window.__log, null, { timeout: 90000 }).then((h) => h.jsonValue());
  console.log(JSON.stringify(log, null, 1));
  assert.match(log.version, /^4\./);
  assert.equal(log.transferredByteLength, 0);
  assert.deepEqual([log.centers.slice(0, 3), log.centers.slice(3)].map(String).sort(), ['10,10,250', '250,10,10']);
  assert.equal(log.hang, 'Job timed out'); assert.equal(log.restarts, 1);
  assert.deepEqual(log.afterRespawnCenters, [200, 200, 200]);
  assert.equal(log.addGood, 5); assert.match(log.wrongMime, /^TypeError/); assert.equal(log.addFallback, 42);
  assert.equal(log.oldViewLengthAfterGrow, 0); assert.equal(log.newBufferBytes, 131072); assert.equal(log.valueKept, 7);
  console.log('ALL OK');
  await browser.close(); server.close();
});
