---
name: static-web-app-architecture
description: "The architecture rules for the Pixel-Art Maker: a static, browser-only app with no build step, no server and no API keys, plus the folder layout, module boundaries and local dev server. Use before creating files or choosing libraries."
---

# Static browser-only architecture

**Decision (fixed):** everything runs in the browser and is deployed to Netlify as a static site.
There are no servers, functions, API keys, accounts, analytics or third-party network calls.
OpenCV.js (WebAssembly) does the computer vision in a Web Worker, and IndexedDB stores the gallery.

## Layout
```
index.html                 # single page
src/app/main.js            # boot, wiring, state (ES module)
src/app/ui.js              # rendering helpers, controls
src/app/gallery.js         # gallery grid, detail, delete
src/app/camera.js          # getUserMedia capture
src/app/download.js        # PNG export
src/cv/pixelate.js         # OpenCV pipeline (loaded by the worker via importScripts)
src/worker/cv-worker.js    # CLASSIC worker: importScripts('/vendor/opencv-4.13.0.js', '/src/cv/pixelate.js')
src/worker/cv-client.js    # main-thread wrapper: ready/timeout/cancel/respawn (ES module)
src/db/db.js               # IndexedDB access (ES module)
styles/tokens.css          # design tokens (Sable)
styles/app.css             # component styles (Sable)
vendor/opencv-4.13.0.js    # pinned OpenCV.js, self-hosted
tests/                     # Playwright specs + fixtures
_headers, netlify.toml     # Netlify config
```

## Rules
- **No bundler or framework required.** Native ES modules (`<script type="module">`) on the main
  thread. The worker is a **classic** worker, because `importScripts` is not available in module workers
  and the prebuilt `opencv.js` is a classic script.
- `pixelate.js` must be worker-safe: no `document`, no `cv.imread`/`cv.imshow`. Write it so it attaches
  `self.pixelate` (classic script) and does not use ES `export`.
- The main thread never touches `cv`. Only the worker loads OpenCV.
- The main thread is the only owner of the IndexedDB connection.
- Paths are root-relative (`/vendor/...`) so they work on Netlify and on the local server.
- Dependencies: none at runtime besides `vendor/opencv-4.13.0.js`. Dev-only tooling (Playwright)
  is fine and must not be shipped.

## Local dev
Wasm and workers need `http://`, not `file://`:
```bash
python3 -m http.server 8080
```
Then open http://localhost:8080. `localhost` counts as a secure context, so the webcam works.

## Settings domain
- spriteWidth ∈ {32, 64, 128} (default 64)
- paletteSize ∈ {8, 12, 16} (default 12)
- smoothing ∈ {none, median, bilateral} (default median)
- preview scale: integer, default `floor(512 / spriteWidth)`
- Input is capped at 1024 px on the long side before it reaches OpenCV.

See `docs/README.md` and `docs/04-netlify-deployment.md`.

---
_Preloaded by: `orchestrator`, `meta-agent`, `opencv-js-expert`, `webassembly-expert`, `indexeddb-expert`, `web-app-engineer`, `netlify-deploy-engineer`, `security-privacy-reviewer`, `technical-writer`._
