---
name: pixel-art-pipeline
description: "The Pixel-Art Maker algorithm and its output contract: shrink with INTER_AREA, optional median/bilateral smoothing, k-means palette quantization, nearest-neighbour upscale, palette extraction. Use when implementing, testing, explaining or designing UI around the pixel-art conversion."
---

# Pixel-art pipeline (the computer-vision core)

Full research: `docs/01-opencv-js-pipeline.md`.

## Steps (order matters: shrink first, then quantize)
1. Input `ImageData` (RGBA). It is already capped at 1024 px on the long side by the main thread.
2. `cv.matFromImageData` → CV_8UC4 → `cv.cvtColor(RGBA2RGB)`.
3. `cv.resize(..., new cv.Size(w, h), 0, 0, cv.INTER_AREA)`, where `w = spriteWidth` and
   `h = max(1, round(H * w / W))`.
4. Optional smoothing on the small image: `medianBlur(k=3)` or `bilateralFilter(d=5, σc=σs=60)` (3-channel only).
5. Pack pixels into an **N×3 CV_32F** Mat by hand (OpenCV.js has no `reshape`).
6. `cv.kmeans(samples, K=min(paletteSize, N), labels, new cv.TermCriteria(MAX_ITER+EPS, 20, 1.0), 3, cv.KMEANS_PP_CENTERS, centers)`.
7. Paint each pixel with its center (rounded, clamped 0–255, alpha 255) → `sprite` CV_8UC4 (w×h).
8. Count pixels per label. Drop empty clusters. Sort the palette by count (descending).
9. `cv.resize(sprite, preview, new cv.Size(w*s, h*s), 0, 0, cv.INTER_NEAREST)` with an integer `s`.
10. Copy the outputs out of the WASM heap, then delete every Mat.

## Output contract (`pipeline-output`)
```js
{
  w, h, scale,                         // sprite size and integer preview scale
  sprite:  ImageData,                  // w×h RGBA, ≤ K unique colors, alpha = 255
  preview: ImageData,                  // (w*scale)×(h*scale), nearest-neighbour blocks
  palette: [{ hex: '#rrggbb', r, g, b, count }],   // sorted by count desc, length ≤ K
  compactness: Number,                 // kmeans return value
  ms: Number                           // processing time inside the worker
}
```

## Invariants (tested by QA)
- Unique colors in `sprite` ≤ K, and every sprite color ∈ palette.
- `sprite.width === spriteWidth`, and the aspect ratio is preserved within ±1 px.
- Every `scale×scale` block in `preview` is a single color.
- Σ palette.count === w*h.
- The same input and settings give a visually equivalent result (k-means++ is randomized; colors may differ slightly).

## Quality knobs (UX-visible)
Sprite width, palette size, smoothing. Optional later: Lab color space, dithering, palette lock.

---
_Preloaded by: `orchestrator`, `opencv-js-expert`, `webassembly-expert`, `ux-designer-apple-hig`, `qa-test-engineer`, `technical-writer`._
