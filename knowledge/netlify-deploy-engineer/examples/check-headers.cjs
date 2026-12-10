// Example 3: parse _headers the way Netlify documents it, check our rules, then serve a tiny app with those
// headers and prove in Chromium that OpenCV.js boots in the worker while eval stays blocked on the page.
// Run: OPENCV_JS=/path/to/opencv.js NODE_PATH=$(npm root -g) node check-headers.cjs
const fs = require('fs'), http = require('http'), path = require('path');
const assert = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1); } };

// 1) Parse: a path line, then indented "Name: value" lines. '#' lines are comments.
function parseHeaders(text) {
  const rules = []; let cur = null;
  for (const raw of text.split('\n')) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    if (!/^\s/.test(raw)) { cur = { path: raw.trim(), headers: [] }; rules.push(cur); continue; }
    const i = raw.indexOf(':'); assert(cur && i > 0, 'header line without a path: ' + raw);
    cur.headers.push([raw.slice(0, i).trim().toLowerCase(), raw.slice(i + 1).trim()]);
  }
  return rules;
}
// '*' matches anything (Netlify: "at any place inside of a path segment"; a trailing /* also matches deeper paths).
const toRe = (p) => new RegExp('^' + p.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$');
function headersFor(rules, url) {
  const out = {};
  for (const r of rules) if (toRe(r.path).test(url))
    for (const [k, v] of r.headers) (out[k] ||= []).push(v);
  return out; // several values for one name = what would be concatenated into ONE header
}

const rules = parseHeaders(fs.readFileSync(path.join(__dirname, '_headers'), 'utf8'));
const urls = ['/', '/index.html', '/src/app/main.js', '/src/worker/cv-worker.js', '/vendor/opencv-4.13.0.js', '/styles/app.css'];
const table = Object.fromEntries(urls.map((u) => [u, headersFor(rules, u)]));
for (const u of urls) assert((table[u]['content-security-policy'] || []).length <= 1, 'two CSPs would merge on ' + u);
const page = table['/']['content-security-policy'][0], worker = table['/src/worker/cv-worker.js']['content-security-policy'][0];
assert(!page.includes("'unsafe-eval'"), 'page CSP must not allow eval');
assert(worker.includes("'unsafe-eval'") && worker.includes("'wasm-unsafe-eval'"), 'worker CSP needs both');
assert(table['/vendor/opencv-4.13.0.js']['cache-control'][0].includes('immutable'), 'vendor immutable');
assert(!table['/index.html']['cache-control'], 'app shell keeps the Netlify default (revalidate)');
assert(table['/']['permissions-policy'][0].includes('camera=(self)'), 'camera allowed for self only');
console.log('static checks OK:', rules.length, 'rules; one CSP per URL; page strict; worker eval; vendor immutable');

// 2) Serve a minimal app with exactly these headers and boot OpenCV in Chromium.
const OPENCV = process.env.OPENCV_JS; assert(OPENCV && fs.existsSync(OPENCV), 'set OPENCV_JS');
const files = {
  '/index.html': ['text/html', '<!doctype html><title>t</title><script type="module" src="/src/app/main.js"></script>'],
  '/src/app/main.js': ['text/javascript', `
    let pageEval; try { (0, eval)('1'); pageEval = 'allowed'; } catch (e) { pageEval = e.name; }
    const w = new Worker('/src/worker/cv-worker.js');
    w.onmessage = (e) => { window.__result = { pageEval, ...e.data }; };
    w.onerror = (e) => { window.__result = { pageEval, error: e.message || 'worker error' }; };`],
  '/src/worker/cv-worker.js': ['text/javascript', `
    try { importScripts('/vendor/opencv-4.13.0.js'); } catch (e) { postMessage({ error: String(e) }); }
    // self.cv is an Emscripten Module, which is a thenable: never resolve a promise WITH it (that hangs). Box it.
    new Promise((res) => { const m = self.cv; if (m.Mat) res({ cv: m }); else m.onRuntimeInitialized = () => res({ cv: m }); })
      .then(({ cv }) => { const a = new cv.Mat(2, 2, cv.CV_8UC1); const v = a.rows * a.cols; a.delete();
        postMessage({ ok: true, cells: v, version: (cv.getBuildInformation().match(/Version control:\\s*(\\S+)/) || [])[1] }); })
      .catch((e) => postMessage({ error: String(e) }));`],
  '/vendor/opencv-4.13.0.js': ['text/javascript', null],
};
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x').pathname, f = files[u === '/' ? '/index.html' : u];
  if (!f) { res.writeHead(404); return res.end(); }
  const h = { 'content-type': f[0] };
  for (const [k, vs] of Object.entries(headersFor(rules, u))) h[k] = vs.join(', ');
  res.writeHead(200, h); res.end(f[1] ?? fs.readFileSync(OPENCV));
}).listen(0, async () => {
  const port = server.address().port;
  const { chromium } = require('playwright');
  const b = await chromium.launch(); const p = await b.newPage();
  p.on('console', (m) => console.log('  console:', m.text().slice(0, 160))); p.on('requestfailed', (q) => console.log('  failed:', q.url(), q.failure()?.errorText));
  const resp = await p.goto(`http://localhost:${port}/`);
  const r = await p.waitForFunction(() => window.__result, null, { timeout: 15000 }).then((h) => h.jsonValue());
  console.log('served page CSP:', (await resp.allHeaders())['content-security-policy'].slice(0, 60) + '…');
  console.log('result:', JSON.stringify(r));
  assert(r.ok && r.cells === 4, 'OpenCV must boot in the worker under the worker CSP');
  assert(r.pageEval === 'EvalError', 'eval must stay blocked on the page');
  await b.close(); server.close();
  console.log('ALL OK');
});
