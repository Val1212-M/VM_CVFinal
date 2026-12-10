# Pixel-Art Maker: research docs (OpenCV.js + WebAssembly + IndexedDB + Netlify)

Context pack for the team of agents that will build the **Pixel-Art Maker**, a computer-vision final project that runs **100% in the browser**:

> The user uploads a photo (or takes one with the webcam), picks a **sprite width** (32 / 64 / 128 px) and a **palette size** (8 / 12 / 16 colors). The app **shrinks** the image (`cv.resize` + `INTER_AREA`), **reduces it to a small palette with k-means** (`cv.kmeans` + `KMEANS_PP_CENTERS`), and **scales it back up with hard, blocky edges** (`cv.resize` + `INTER_NEAREST`). It shows the palette as swatches, downloads the sprite as a PNG, and keeps every sprite in a **gallery stored in IndexedDB** that survives a page refresh. Deployed as a **static site on Netlify**.

## Index

| # | Doc | Covers |
|---|---|---|
| 01 | [OpenCV.js pipeline](01-opencv-js-pipeline.md) | Loading opencv.js and detecting readiness (4.13's promise-typed `cv`); `matFromImageData`/`imread`, `cvtColor`, `resize` (AREA down, NEAREST up), `medianBlur`/`bilateralFilter`, packing pixels to N×3 `CV_32F`, `kmeans` + `TermCriteria`, painting, `imshow`; a full reference implementation; webcam capture |
| 02 | [WebAssembly, memory, workers](02-wasm-memory-workers.md) | What Wasm is and why OpenCV.js is fast; single-file vs split builds, SIMD and threads; why every `cv.Mat` needs `.delete()`; running kmeans in a Web Worker with transferables, a watchdog, cancel and respawn |
| 03 | [IndexedDB storage](03-indexeddb-storage.md) | Schema for sprites (original + sprite as Blobs, palette, settings), settings and history; versioning and `onupgradeneeded`; `blocked`/`versionchange`; transaction lifetime pitfalls; quotas, `persist()`, `estimate()`, eviction |
| 04 | [Netlify deployment](04-netlify-deployment.md) | Static layout, self-hosting a pinned opencv.js, file size (≤ 10 MB guidance), `application/wasm`, `_headers`/`netlify.toml` caching (immutable vendor file, revalidated app shell), COOP/COEP only for threads, post-deploy checks |
| 05 | [Troubleshooting hangs + Chrome DevTools](05-troubleshooting-hangs-devtools.md) | Stuck loading, frozen page, stuck worker, OOM, blocked DB upgrade, quota/eviction; step-by-step fixes in Application → IndexedDB / Storage → Clear site data; a triage table |

## Top 10 facts every agent must know

1. **Shrink first, then quantize.** Run k-means on the ≤ 128-px sprite (≤ 16 k pixels), never on the full photo. That one choice prevents most freezes.
2. **`INTER_AREA` to shrink, `INTER_NEAREST` to enlarge.** The OpenCV docs: "Preferable interpolation methods are cv.INTER_AREA for shrinking…". NEAREST keeps hard pixel edges.
3. **OpenCV.js `Mat` has no `reshape`** (verified in `core_bindings.cpp`). Build the N×3 `CV_32F` sample Mat yourself from `small.data`.
4. **`cv.kmeans(data, K, labels, criteria, attempts, flags, centers)`**: data must be `CV_32F`, one row per sample. Read `labels.data32S` and `centers.data32F`. `KMEANS_PP_CENTERS = 2`. Criteria = `new cv.TermCriteria(MAX_ITER + EPS, 20, 1.0)` (C++ values: `MAX_ITER = 1`, `EPS = 2`).
5. **Readiness:** in 4.13, `cv` may be a Promise. Use the `getCv()` helper (await Promise, else wait for `onRuntimeInitialized` until `cv.Mat` exists). `<script onload>` ≠ ready.
6. **`cv.imread`/`cv.imshow` need the DOM**, so they don't work in a worker. In the worker use `cv.matFromImageData` and return `ImageData` or PNG Blobs.
7. **Delete every Mat** (`try/finally` tracker). The JS GC can't free the Emscripten heap. Terminating the worker is the ultimate reset.
8. **All OpenCV work runs in a classic Web Worker** (`importScripts('/vendor/opencv-4.13.0.js')`), with a per-job timeout that terminates and respawns it.
9. **IndexedDB:** create stores only in `onupgradeneeded`; handle `blocked` + `versionchange`; **make Blobs before opening a transaction** (awaiting anything else inside it auto-commits it); catch `QuotaExceededError`; call `navigator.storage.persist()`.
10. **Netlify:** self-host a pinned, versioned `opencv.js`; serve `/vendor/*` with `Cache-Control: public, max-age=31536000, immutable`; keep the app shell `max-age=0, must-revalidate` (Netlify's default); `.wasm` → `application/wasm`; per-file guidance is ≤ 10 MB.

## Default parameters (starting point)

| Setting | Values | Default |
|---|---|---|
| Sprite width | 32, 64, 128 | 64 |
| Palette size (K) | 8, 12, 16 | 12 |
| Smoothing | none, median (k=3), bilateral (d=5, σ=60) | median |
| k-means | `KMEANS_PP_CENTERS`, attempts 3, maxCount 20, eps 1.0 | — |
| Preview scale | integer, e.g. `floor(512 / spriteWidth)` | 8 for 64 px |
| Input cap | longest side ≤ 1024 px before OpenCV | 1024 |
| Job timeout | worker watchdog | 20 s (boot 30 s) |

## How this research was done
The official pages named in the brief were read for this pack: the OpenCV 4.13.0 OpenCV.js tutorials (root, Using OpenCV.js, Getting Started with Images, Basic Operations, Colorspaces, Geometric Transformations, Smoothing, Build OpenCV.js), the `cv::kmeans` reference and the K-Means color-quantization tutorial, webassembly.org, MDN (WebAssembly concepts, IndexedDB, Using IndexedDB, Storage quotas, Using Web Workers), Chrome DevTools "View and change IndexedDB data", and Netlify's Custom headers and Caching docs. JS-binding details (`kmeans` export, missing `reshape`, `TermCriteria` shape, `imread` DOM dependency, deep `clone`) were checked in the OpenCV `4.x` source (`opencv_js.config.py`, `core_bindings.cpp`, `helpers.js`). Each doc ends with its source list.

**Not verified directly, so confirm while building:**
- The exact byte size of the pinned `opencv.js` 4.13.0. Measure it after download; ~8–11 MB is expected.
- The exact JS names of the TermCriteria type constants in the chosen build. The docs use defensive fallbacks to the numeric C++ values.
- Netlify's default `Content-Type` for `.wasm`. The docs set it explicitly instead.
- Netlify's 10 MB per-file figure comes from a Netlify support-forum answer that cites their troubleshooting docs, not from a spec page.

## Team

- [Agent knowledge](../knowledge/README.md): per-agent notes from official docs and tested worked examples, plus the findings from running them.
- [Agent brains](agent-brains.md): each agent's name, model (opus, sonnet or haiku) and why, personality, and knowledge folder.
- [expert-roster.md](expert-roster.md): the expert agents, their one-line jobs, and which agents share each skill (built as `.claude/agents/` and `.claude/skills/`; see `CLAUDE.md`).
