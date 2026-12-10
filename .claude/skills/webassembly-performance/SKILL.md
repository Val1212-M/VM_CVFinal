---
name: webassembly-performance
description: "WebAssembly performance and footprint guidance for OpenCV.js in this app: build variants (single-file, split .wasm, SIMD, threads), heap growth and OOM, performance budgets and how to measure them. Use when optimizing speed, load time or memory, or choosing an OpenCV.js build."
---

# WebAssembly performance

Why it's fast: OpenCV's C++ is compiled by Emscripten to Wasm, a "binary instruction format… aims to
execute at native speed" (webassembly.org), running inside the browser sandbox. Our hot paths
(`resize`, `cvtColor`, `medianBlur`, `kmeans`) run as compiled loops over linear memory.

## Budgets (mid-range laptop, Chrome)
| Metric | Budget |
|---|---|
| OpenCV boot in the worker (cached) | ≤ 1.5 s to `ready` |
| First load (network) | show progress; app shell interactive immediately |
| `pixelate` 64 px, K=12 | ≤ 150 ms in the worker |
| `pixelate` 128 px, K=16, bilateral | ≤ 600 ms in the worker |
| Main-thread long tasks during generation | none > 50 ms |
| 20 consecutive generations | no OOM, no growth trend |

Measure with `performance.now()` inside the worker (report `ms` in the result) and with the DevTools Performance panel.

## Levers
1. **Shrink before k-means** (biggest win). Cap input at 1024 px before it reaches the worker.
2. k-means: `KMEANS_PP_CENTERS`, attempts 3, maxCount 20, eps 1.0.
3. Bilateral only on the small image, `d = 5`.
4. Transfer buffers (zero-copy) instead of cloning.
5. Build choice: single-file (default) vs `--disable_single_file` (smaller, separate `.wasm` with
   `application/wasm`) vs `--simd` (faster pixel loops) vs `--threads` (needs COOP/COEP and
   `crossOriginIsolated`; **not used**). A custom whitelist build (`opencv_js.config.py`) shrinks the download a lot.
6. Cache the vendor file as `immutable` (see `netlify-static-deploy`).

## Memory
The Wasm heap grows on demand. Growth can fail and abort the runtime ("OOM"). Prevent it with input caps
and Mat deletion; recover with worker respawn.

---
_Preloaded by: `opencv-js-expert`, `webassembly-expert`, `qa-test-engineer`, `netlify-deploy-engineer`._
