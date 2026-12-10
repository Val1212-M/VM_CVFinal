# Netlify deploy engineer: worked examples

| File | Shows |
|---|---|
| `_headers` | The app's headers. CSP sits on **non-overlapping** paths: a strict page policy on `/` and `/index.html`, and a worker policy with `'unsafe-eval'` on `/src/worker/*`. The versioned vendor file is `immutable`, and `.wasm` is `application/wasm` |
| `netlify.toml` | No build step, publish `.`, headers kept in `_headers` only |
| `check-headers.cjs` | Parses `_headers` the documented way and checks the rules (one CSP per URL, page strict, worker eval, vendor immutable, shell revalidated, camera self-only). Then it **serves a tiny app with exactly those headers** and boots OpenCV.js in a worker in Chromium |

## Run
```bash
OPENCV_JS=/path/to/opencv.js NODE_PATH=$(npm root -g) node check-headers.cjs
```
## Recorded result (2026-12-10, Chromium via Playwright, @techstark/opencv-js 4.12.0 build)
```
static checks OK: 6 rules; one CSP per URL; page strict; worker eval; vendor immutable
served page CSP: default-src 'self'; script-src 'self'; worker-src 'self'; im…
result: {"pageEval":"EvalError","ok":true,"cells":4,"version":"4.12.0"}
ALL OK
```
## Lessons
- A local test cannot prove how Netlify merges *overlapping* path rules (the docs don't say). Keep CSP paths disjoint and
  check the live site with `curl -sI` (see `docs/03-file-based-config-and-deploy.md`).
- The first run of this test hung: `Promise.resolve(self.cv)` adopts the Emscripten Module, which is a thenable. Box it
  as `{ cv }` (the same gotcha the OpenCV.js and WebAssembly experts document).
