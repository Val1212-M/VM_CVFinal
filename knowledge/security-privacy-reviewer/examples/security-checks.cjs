// Runs three security examples in headless Chromium against a tiny server that sets real response headers.
//   1. CSP × WebAssembly: does OpenCV.js boot in a worker with/without 'wasm-unsafe-eval' (and does it need 'unsafe-eval')?
//   2. XSS: a hostile sprite name rendered with textContent vs innerHTML under our CSP.
//   3. Permissions-Policy camera=() vs camera=(self) with Chromium's fake camera.
// Usage: OPENCV_JS=/path/to/opencv.js node security-checks.cjs   (needs `playwright`)
const http = require('node:http'), fs = require('node:fs'), assert = require('node:assert/strict');
const { chromium } = require('playwright');

const BASE = "default-src 'self'; worker-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const POLICIES = {
  'no-wasm': `${BASE}; script-src 'self'`,
  'wasm-only': `${BASE}; script-src 'self' 'wasm-unsafe-eval'`,
  // Workers take their CSP from the worker script's OWN response (MDN, CSP in workers), so the eval allowance that
  // Embind needs can be limited to the worker script while the page stays strict.
  'worker': `${BASE}; script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval'`,
};
POLICIES.ours = POLICIES['wasm-only'];          // page policy
const WORKER = `importScripts('/vendor/opencv.js');
(async () => { try { let m = self.cv; if (m instanceof Promise) m = await m;
  if (!m.Mat) await new Promise((r) => { m.onRuntimeInitialized = () => r(); });
  const a = m.matFromArray(1, 1, m.CV_8UC1, [7]); const v = a.data[0]; a.delete();
  postMessage({ ok: true, v }); } catch (e) { postMessage({ ok: false, err: String(e && e.message || e) }); } })();`;
const PAGE_CV = `<!doctype html><script src="/cv-page.js"></script>`;
const CV_PAGE_JS = `window.__violations = []; document.addEventListener('securitypolicyviolation', (e) => __violations.push(e.violatedDirective + ' ' + e.blockedURI));
const w = new Worker('/cv-worker.js'); const t = setTimeout(() => window.__r = { ok: false, err: 'timeout' }, 25000);
w.onmessage = (e) => { clearTimeout(t); window.__r = e.data; }; w.onerror = (e) => { clearTimeout(t); window.__r = { ok: false, err: 'worker error: ' + e.message }; };`;
const PAGE_XSS = `<!doctype html><ul id="g"></ul><script src="/xss.js"></script>`;
const XSS_JS = `window.__hit = []; window.__violations = [];
document.addEventListener('securitypolicyviolation', (e) => __violations.push(e.violatedDirective));
const name = '<img src=x onerror="__hit.push(1)">Cat';
const safe = document.createElement('li'); safe.textContent = name; g.append(safe);          // correct
const unsafe = document.createElement('li'); unsafe.innerHTML = name; g.append(unsafe);      // wrong: CSP is the safety net
let evalInPage; try { (0, eval)('1'); evalInPage = 'allowed'; } catch (e) { evalInPage = e.name; }
setTimeout(() => window.__r = { safeText: safe.textContent, hit: __hit.length, violations: __violations, evalInPage }, 500);`;
const PAGE_CAM = `<!doctype html><script src="/cam.js"></script>`;
const CAM_JS = `navigator.mediaDevices.getUserMedia({ video: true }).then((s) => { const t = s.getVideoTracks()[0];
  const live = t.readyState; t.stop(); window.__r = { ok: true, live, after: t.readyState }; },
  (e) => window.__r = { ok: false, name: e.name });`;

function start(csp, permissions, workerCsp = csp) {
  const requests = [];
  const server = http.createServer((req, res) => {
    requests.push(req.url);
    const policy = req.url === '/cv-worker.js' ? workerCsp : csp;
    const send = (type, body) => { res.writeHead(200, { 'Content-Type': type, 'Content-Security-Policy': policy,
      'X-Content-Type-Options': 'nosniff', 'Permissions-Policy': permissions }); res.end(body); };
    switch (req.url) {
      case '/cv.html': return send('text/html', PAGE_CV);
      case '/cv-page.js': return send('text/javascript', CV_PAGE_JS);
      case '/cv-worker.js': return send('text/javascript', WORKER);
      case '/vendor/opencv.js': return send('text/javascript', fs.readFileSync(process.env.OPENCV_JS));
      case '/xss.html': return send('text/html', PAGE_XSS);
      case '/xss.js': return send('text/javascript', XSS_JS);
      case '/cam.html': return send('text/html', PAGE_CAM);
      case '/cam.js': return send('text/javascript', CAM_JS);
      default: res.writeHead(404); res.end();
    }
  });
  return new Promise((r) => server.listen(0, () => r({ server, requests, url: `http://localhost:${server.address().port}` })));
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const run = async (csp, perms, path, workerCsp) => {
    const s = await start(csp, perms, workerCsp); const ctx = await browser.newContext(); const page = await ctx.newPage();
    await ctx.grantPermissions(['camera'], { origin: s.url });
    await page.goto(s.url + path);
    const r = await page.waitForFunction(() => window.__r, null, { timeout: 40000 }).then((h) => h.jsonValue());
    const v = await page.evaluate(() => window.__violations || []);
    await ctx.close(); s.server.close();
    return { ...r, violations: v, foreign: s.requests.filter((u) => !u.startsWith('/')) };
  };
  const out = {
    cvNoWasm: await run(POLICIES['no-wasm'], 'camera=(self)', '/cv.html'),
    cvWasmOnly: await run(POLICIES['wasm-only'], 'camera=(self)', '/cv.html'),
    cvSplit: await run(POLICIES.ours, 'camera=(self)', '/cv.html', POLICIES.worker),
    xss: await run(POLICIES.ours, 'camera=(self)', '/xss.html'),
    camBlocked: await run(POLICIES.ours, 'camera=()', '/cam.html'),
    camAllowed: await run(POLICIES.ours, 'camera=(self)', '/cam.html'),
  };
  out.pageEvalBlocked = out.xss.evalInPage;      // measured by the page's own script (Playwright's evaluate bypasses CSP)
  console.log(JSON.stringify(out, null, 1));
  assert.equal(out.cvNoWasm.ok, false, 'without wasm-unsafe-eval OpenCV must not boot');
  assert.equal(out.cvWasmOnly.ok, false, "Embind in this build needs 'unsafe-eval': wasm-unsafe-eval alone fails");
  assert.match(out.cvWasmOnly.err, /EvalError/);
  assert.equal(out.cvSplit.ok, true, 'strict page + worker-only unsafe-eval boots OpenCV'); assert.equal(out.cvSplit.v, 7);
  assert.equal(out.pageEvalBlocked, 'EvalError', 'the page itself still blocks eval()');
  assert.equal(out.xss.safeText, '<img src=x onerror="__hit.push(1)">Cat', 'textContent shows the name as text');
  assert.equal(out.xss.hit, 0, 'injected handler did not run');
  assert.ok(out.xss.violations.some((d) => d.startsWith('script-src')), 'CSP blocked the inline handler');
  assert.deepEqual([out.camBlocked.ok, out.camBlocked.name], [false, 'NotAllowedError']);
  assert.deepEqual([out.camAllowed.ok, out.camAllowed.live, out.camAllowed.after], [true, 'live', 'ended']);
  console.log('ALL OK'); await browser.close();
})();
