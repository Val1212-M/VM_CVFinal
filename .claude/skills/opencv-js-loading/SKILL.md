---
name: opencv-js-loading
description: "How to self-host, load and detect readiness of OpenCV.js 4.13 (promise-typed cv, onRuntimeInitialized, importScripts in a classic worker, boot timeout, version pinning). Use when loading OpenCV, debugging 'stuck on loading', or changing the vendor file."
---

# Loading OpenCV.js

- **Pin and self-host:** `vendor/opencv-4.13.0.js` (from the `opencv-4.13.0-docs.zip` release asset or
  `https://docs.opencv.org/4.13.0/opencv.js`). Never hot-link docs.opencv.org in production.
  The versioned filename allows `immutable` caching.
- **Load only in the worker:** `importScripts('/vendor/opencv-4.13.0.js', '/src/cv/pixelate.js')` in a classic worker.
- **Readiness.** 4.13 docs: "the promise-typed `cv` object should be unwrapped with `await`".
  Script load ≠ ready. Use:
```js
async function getCv() {
  let m = self.cv;
  if (m instanceof Promise) m = await m;
  if (!m.Mat) await new Promise(r => (m.onRuntimeInitialized = () => r()));
  // Emscripten's Module has its own `then`: returning it from an async function never settles, so wrap it.
  return { cv: m };
}
```
- If you set `Module.onRuntimeInitialized`, do it **before** the script loads (helpers.js chains it).
- The worker posts `{type:'ready', version}` when ready, or `{type:'fatal', error}` on failure.
- The client enforces a **30 s boot timeout** and shows "Couldn't load the image engine. Retry."
- The engine is about 8–11 MB (single file with base64 Wasm). Show a loading state and keep Generate disabled until ready.
- Build variants: single-file (default, no MIME issues), `--disable_single_file` (separate `.wasm`, needs
  `application/wasm`), `--simd`, `--threads` (needs COOP/COEP; not used).

See `docs/01-opencv-js-pipeline.md` §2 and `docs/02-wasm-memory-workers.md`.

---
_Preloaded by: `opencv-js-expert`, `webassembly-expert`, `web-app-engineer`, `netlify-deploy-engineer`._
