---
name: perf-budget
description: "Performance budgets for the Pixel-Art Maker: OpenCV.js boot, per-job time by sprite size, and memory growth, with how to measure each. Use when measuring speed or memory, or deciding whether a change is too slow."
---

# Performance budgets

| Metric | Budget | Measure with |
|---|---|---|
| OpenCV boot in the worker | < 5 s on a mid laptop, hard timeout 30 s | `performance.now()` around `getCv()` in the worker |
| `pixelate` 128 px, K = 16 | < 300 ms | the worker's `done` message `ms` field |
| Heap after 20 jobs | grows < 5 % | `cv.HEAPU8.length` before and after |
