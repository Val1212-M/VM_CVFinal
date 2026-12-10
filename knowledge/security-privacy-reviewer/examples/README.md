# Security and privacy reviewer: worked examples

`security-checks.cjs` serves small test pages from a local Node server with real headers and runs them in Chromium.

| Test | What it proves | Recorded result (2026-12-10) |
|---|---|---|
| `cvNoWasm` | OpenCV.js worker under `script-src 'self'` | fails, `EvalError` |
| `cvWasmOnly` | worker under `script-src 'self' 'wasm-unsafe-eval'` | **fails, `EvalError`** ("'unsafe-eval' is not an allowed source") |
| `cvSplit` | strict page CSP, worker script served with `'unsafe-eval'` added | **OpenCV boots** (`v = 7` from a Mat computation) |
| `pageEvalBlocked` | under that split, the *page* still can't eval (checked from a page script) | `EvalError` |
| `xss` | a hostile sprite name rendered with `textContent`, and an `innerHTML` attempt under CSP | text shown literally, handler never ran (`hit: 0`), `script-src-attr` violation reported |
| `camBlocked` | `Permissions-Policy: camera=()` | `getUserMedia` → `NotAllowedError` |
| `camAllowed` | `camera=(self)` with Chromium's fake camera | track `live`, then `ended` after `stop()` |
| every test | `foreign` = requests to any other origin | always `[]`: nothing leaves the device |

## Run
```bash
OPENCV_JS=/path/to/opencv.js NODE_PATH=$(npm root -g) node security-checks.cjs
```
Ends with `ALL OK`. Tested with the `@techstark/opencv-js` 4.12.0 build (same Embind JS API as 4.13).

## Lessons
- `'wasm-unsafe-eval'` is not enough for OpenCV.js: Embind needs `'unsafe-eval'`. Give it **only** to the worker
  script's response (workers take their CSP from their own script).
- Playwright's `page.evaluate` bypasses CSP. Test eval from page code, or you get a false "allowed".
