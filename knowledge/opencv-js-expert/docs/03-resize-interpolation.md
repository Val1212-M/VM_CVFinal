# cv.resize with INTER_AREA (shrink) and INTER_NEAREST (enlarge)

**Sources**
- OpenCV 4.13.0, *Geometric Transformations of Images* (JS): https://docs.opencv.org/4.13.0/dd/d52/tutorial_js_geometric_transformations.html
- OpenCV 4.13.0, `cv::resize` and `InterpolationFlags` (Geometric Image Transformations): https://docs.opencv.org/4.13.0/da/d54/group__imgproc__transform.html

Retrieved 2026-12-10 (resize facts checked earlier for `docs/01-opencv-js-pipeline.md` §3.3).

## Signature (JS tutorial)
`cv.resize(src, dst, dsize, fx = 0, fy = 0, interpolation = cv.INTER_LINEAR)`
- `dsize`: output size, `new cv.Size(width, height)`. "If it is zero, it is computed from `dsize = Size(round(fx*src.cols), round(fy*src.rows))`."
  **Either `dsize` or both `fx` and `fy` must be non-zero.**
- Tutorial: "Preferable interpolation methods are **cv.INTER_AREA for shrinking** and cv.INTER_CUBIC (slow) &
  cv.INTER_LINEAR for zooming."

## Interpolation flags (C++ reference)
| Flag | Value | Reference description |
|---|---|---|
| `INTER_NEAREST` | 0 | nearest neighbor interpolation |
| `INTER_LINEAR` | 1 | bilinear interpolation |
| `INTER_CUBIC` | 2 | bicubic interpolation |
| `INTER_AREA` | 3 | resampling using pixel area relation. "It may be a preferred method for image decimation, as it gives moiré-free results. But when the image is zoomed, it is similar to the INTER_NEAREST method." |

## Pixel-art usage
| Step | Flag | Why |
|---|---|---|
| photo → sprite (shrink) | `INTER_AREA` | averages all source pixels under each target pixel, giving clean colors without moiré |
| sprite → preview/export (enlarge) | `INTER_NEAREST` | each sprite pixel becomes an exact s×s block, giving hard edges |

- Height from aspect ratio: `h = Math.max(1, Math.round(src.rows * w / src.cols))`.
- Use an **integer** upscale factor so every block is the same size (verified in `examples/02-pixelate-pipeline.mjs`).
- A browser-only alternative for preview: `ctx.imageSmoothingEnabled = false` plus CSS `image-rendering: pixelated`.
