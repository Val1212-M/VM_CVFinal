# OpenCV.js expert: worked examples

Each example is a standalone Node script that asserts what the docs say. The app runs the same calls inside the Web
Worker (see `knowledge/webassembly-expert/examples/cv-worker.js`).

| # | File | Shows |
|---|---|---|
| — | `_load-cv.cjs` | Readiness helper. Resolves to `{ cv }` because the Emscripten Module is a **thenable** (returning it from an async function hangs; found while running these). |
| 1 | `01-mat-tracker-and-delete.cjs` | Track every `cv.Mat` and delete it in `finally`; copy results out first; `MatVector.get()` returns a handle that must be deleted; cleanup still happens when OpenCV throws. |
| 2 | `02-pixelate-pipeline.cjs` | The full pipeline: `cvtColor` → `resize INTER_AREA` → `medianBlur 3` → N×3 packing (no `reshape`) → `kmeans` (PP, 3 attempts, 20 iterations, eps 1) → paint → `resize INTER_NEAREST`. Checks the aspect ratio, ≤K colors, that palette counts sum to N, and that each sprite pixel becomes an exact scale×scale block. |
| 3 | `03-smoothing-and-kmeans-facts.cjs` | `medianBlur` removes salt noise and rejects an even ksize; `bilateralFilter` rejects RGBA and accepts RGB; `kmeans` recovers 3 known centers; `Mat.reshape` is undefined in OpenCV.js. |

## Run
```bash
npm i @techstark/opencv-js@4.12.0-release.1   # 4.13.0 is not published on npm; the JS API is the same
node 01-mat-tracker-and-delete.cjs && node 02-pixelate-pipeline.cjs && node 03-smoothing-and-kmeans-facts.cjs
```

## Recorded result (2026-12-10, Node 22, OpenCV.js 4.12.0)
```
01 OK: copy-out-then-delete, MatVector.get cleanup, cleanup on throw
02 OK: 32px K=8 → 32x24, 8 colors, top #45c9b9, 14 ms
02 OK: 64px K=12 → 64x48, 12 colors, top #1abfbd, 13 ms
02 OK: 128px K=16 → 128x96, 16 colors, top #e22bb9, 81 ms
03 OK: median removes salt, even ksize throws, bilateral rejects RGBA, kmeans recovers 3 centers, compactness 1800.0
```
