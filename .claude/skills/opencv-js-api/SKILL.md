---
name: opencv-js-api
description: "Exact OpenCV.js 4.13 API facts and gotchas for the pixel-art pipeline: matFromImageData, cvtColor, resize flags, medianBlur/bilateralFilter constraints, kmeans/TermCriteria in JS, data views, missing Mat.reshape, imread/imshow DOM dependency. Use when writing or reviewing any code that calls cv.*."
---

# OpenCV.js API facts (verified against the 4.13 docs and the 4.x binding source)

| Need | API | Notes |
|---|---|---|
| Pixels → Mat | `cv.matFromImageData(imageData)` | Gives CV_8UC4 RGBA. **Use this in workers.** |
| Element → Mat | `cv.imread(imgOrCanvasOrId)` | **Main thread only** (uses `document`, `HTMLImageElement`). Returns RGBA. |
| Mat → canvas | `cv.imshow(canvasOrId, mat)` | **Main thread only** (requires `HTMLCanvasElement`). Scales 16U/32S/32F. |
| Color | `cv.cvtColor(src, dst, cv.COLOR_RGBA2RGB)` / `COLOR_RGB2RGBA` | Signature `(src, dst, code, dstCn = 0)`. |
| Resize | `cv.resize(src, dst, new cv.Size(w, h), 0, 0, interp)` | Docs: "cv.INTER_AREA for shrinking", LINEAR/CUBIC for zooming. **Pixel art uses INTER_NEAREST to enlarge.** |
| Median | `cv.medianBlur(src, dst, ksize)` | ksize odd > 1. 1/3/4 channels. ksize > 5 needs CV_8U. |
| Bilateral | `cv.bilateralFilter(src, dst, d, sigmaColor, sigmaSpace)` | **8-bit or float, 1 or 3 channels only.** d > 5 is very slow. |
| k-means | `cv.kmeans(data, K, labels, criteria, attempts, flags, centers)` | `data` must be CV_32F, one row per sample. Returns compactness. |
| Criteria | `new cv.TermCriteria(type, maxCount, epsilon)` | A plain value object (helpers.js). C++ values: COUNT=MAX_ITER=1, EPS=2. |
| Flags | `cv.KMEANS_PP_CENTERS` (2), `KMEANS_RANDOM_CENTERS` (0), `KMEANS_USE_INITIAL_LABELS` (1) | Prefer PP with 3 attempts. |
| Data views | `mat.data` (Uint8), `data32S`, `data32F`, … | Only valid for continuous Mats. **Re-read after any allocating call.** |
| Construct | `new cv.Mat(rows, cols, type)`, `cv.matFromArray(rows, cols, type, arr)` | `clone()` is a deep copy (overridden in helpers.js). |
| Errors | thrown numbers = C++ exception pointers | `cv.exceptionFromPtr(err).msg` gives readable text. |
| Build info | `cv.getBuildInformation()` | Shows version, SIMD, threads. |

## Gotchas
- **No `Mat.reshape` in OpenCV.js.** Build N×3 samples with a loop over `small.data` into `samples.data32F`.
- Constant names for TermCriteria vary by build. Use
  `cv.TermCriteria_MAX_ITER ?? cv.TermCriteria_COUNT ?? 1` and `cv.TermCriteria_EPS ?? 2`.
- `K` must be ≤ the number of samples.
- `cv.Size`, `cv.Point`, `cv.Scalar`, `cv.TermCriteria` are plain JS objects and do not need deleting.
- Read `labels.data32S` (int labels) and `centers.data32F` (K×3 floats). Clamp and round the centers.

Sources and a full implementation: `docs/01-opencv-js-pipeline.md`.

---
_Preloaded by: `opencv-js-expert`, `webassembly-expert`, `qa-test-engineer`._
