# WebAssembly expert: worked examples

All three examples run together in headless Chromium through `run-in-chromium.cjs`. It starts a tiny static server,
serves `/vendor/opencv.js`, and serves a hand-written `add.wasm` with the right MIME type and with a wrong one.

| # | Files | Shows |
|---|---|---|
| 1 | `cv-worker.js`, `cv-client.js`, `page.html` | A classic worker loads OpenCV.js with `importScripts`, readiness handled without returning the thenable `Module`. The input `ArrayBuffer` is **transferred** (sender `byteLength` becomes 0). Results are copied out of the Wasm heap before `delete()`. The client has job ids, a boot timeout, and a **watchdog** that terminates and respawns a hung worker. |
| 2 | `page.html`, `run-in-chromium.cjs` | `WebAssembly.instantiateStreaming` works with `Content-Type: application/wasm` and **rejects with a TypeError** for any other MIME type. `WebAssembly.instantiate(arrayBuffer)` still works (the slow fallback). |
| 3 | `page.html` | `WebAssembly.Memory.grow()` **detaches** old views (`byteLength` 0) while keeping the data. This is why views of `mat.data` must never be held across allocating calls. |

## Run
```bash
npm i playwright @techstark/opencv-js@4.12.0-release.1   # 4.13.0 is not on npm; same JS API
OPENCV_JS=node_modules/@techstark/opencv-js/dist/opencv.js node run-in-chromium.cjs
```

## Recorded result (2026-12-10, Chromium headless, OpenCV.js 4.12.0)
```
version 4.12.0 · transferredByteLength 0 · centers [250,10,10] and [10,10,250]
hang → "Job timed out", restarts 1, respawned worker answers [200,200,200]
addGood 5 · wrongMime "TypeError: Failed to execute 'compile' on 'WebAssembly': Incorrect response MIME type.
Expected 'application/wasm'." · addFallback 42
oldViewLengthAfterGrow 0 · newBufferBytes 131072 · valueKept 7
ALL OK
```
