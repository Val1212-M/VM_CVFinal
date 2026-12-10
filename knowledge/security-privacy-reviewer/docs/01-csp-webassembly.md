# Content-Security-Policy for an OpenCV.js (WebAssembly) app

**Sources (MDN, retrieved 2026-12-10)**
- `Content-Security-Policy` header: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy
- `script-src`: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src
- `worker-src`: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/worker-src
- `WebAssembly.instantiateStreaming()` (CSP note): https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/instantiateStreaming_static

## Facts
- CSP "allows website administrators to control resources the user agent is allowed to load … This helps guard against
  cross-site scripting attacks." Syntax: `Content-Security-Policy: <directive> <value>; <directive> <value>`.
- `script-src` "specifies valid sources for **JavaScript and WebAssembly** resources". It also blocks **inline event
  handlers** (`onclick=`): use `addEventListener`.
- **`'wasm-unsafe-eval'`**: "controls WebAssembly execution. If a page has a CSP header and 'wasm-unsafe-eval' isn't
  specified in the script-src directive, **WebAssembly is blocked from loading and executing** on the page." It is
  "more specific than 'unsafe-eval'", which also allows JS `eval()`. If `'unsafe-eval'` is present, it overrides.
- Without `'unsafe-eval'`, `eval()`, `Function()` and string `setTimeout` are blocked.
- `worker-src` covers `Worker`, `SharedWorker`, `ServiceWorker`. **Fallback order: `child-src` → `script-src` →
  `default-src`.** A `data:` worker URL is blocked unless allowed.
- Fallbacks: `default-src` covers every fetch directive that is missing.
- MDN's "CSP in workers" section: workers get their own policy from the worker script's response headers.

## Our policy: split by response (verified 2026-12-10 in Chromium, see `examples/README.md`)
OpenCV.js runs in a worker, and **a worker uses the CSP of its own script response**, not the page's. That lets us keep
the page strict and give only the worker script what Embind needs.

**Page** (`/` and `/index.html`): no eval, and no WebAssembly either, because the page never runs any:
```
Content-Security-Policy: default-src 'self'; script-src 'self'; worker-src 'self';
  img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self'; connect-src 'self';
  object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; upgrade-insecure-requests
```
**Worker script** (`/src/worker/*`):
```
Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval';
  connect-src 'self'; object-src 'none'; base-uri 'none'
```
### Evidence (`examples/security-checks.cjs`, real OpenCV.js build in a worker)
| Worker policy | Result |
|---|---|
| `script-src 'self'` | fails: `EvalError` |
| `script-src 'self' 'wasm-unsafe-eval'` | **fails: `EvalError`.** Embind builds functions with `new Function` |
| `script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval'` (worker only) | OpenCV boots, and **page eval is still blocked** (`EvalError`) |

So `'wasm-unsafe-eval'` alone is **not** enough for this OpenCV.js build. Accept `'unsafe-eval'` **only in the worker's
policy**: the worker gets no DOM and no user HTML, it only receives pixels by `postMessage`, which keeps the risk low.
Re-run the check after every OpenCV.js upgrade. A build without Embind's dynamic code could drop it.

### Header placement (with the Netlify engineer)
- Netlify concatenates repeated header names into one header, which would mean two policies. The docs don't say how
  overlapping path rules merge. So **CSP goes on disjoint paths only** (`/`, `/index.html`, `/src/worker/*`, never `/*`).
- Live check after every deploy: `curl -sI <site>/` and `curl -sI <site>/src/worker/cv-worker.js` each show exactly one
  `Content-Security-Policy`. See `knowledge/netlify-deploy-engineer/examples/_headers` and `check-headers.cjs`.
- Testing note: Playwright's `page.evaluate` **bypasses CSP**, so an eval check must run from a page script.
