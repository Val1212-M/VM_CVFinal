---
name: cv-mat-memory
description: "Memory-safety rules for OpenCV.js: why every cv.Mat/MatVector must be deleted, the try/finally tracker pattern, copying results out of the WASM heap, detached views, and worker respawn as the reset. Use when writing, reviewing or testing code that creates cv.Mat objects."
---

# cv.Mat memory discipline

A `cv.Mat` in JS is a small Embind handle to C++ memory in the **Emscripten/Wasm heap**. The JS
garbage collector never frees it. OpenCV docs: "You have to call delete method of cv.Mat to free
memory allocated in Emscripten's heap."

## The pattern (mandatory)
```js
const mats = []; const track = m => (mats.push(m), m);
try {
  const src = track(cv.matFromImageData(imageData));
  const dst = track(new cv.Mat());
  // ... every Mat created goes through track(...)
  const out = new Uint8ClampedArray(dst.data);   // copy OUT before deleting
  return out;
} finally {
  for (const m of mats) if (!m.isDeleted()) m.delete();
}
```

## Rules
1. Delete everything you create: `new cv.Mat`, `matFromImageData`, `matFromArray`, `clone()`, `roi()`,
   `new cv.MatVector()`, and each `matVector.get(i)`.
2. Reassigning a variable (`small = blurred`) does not free the old Mat. Track both.
3. Copy results out (`new Uint8ClampedArray(mat.data)`) before deletion. Never keep `mat.data`
   views across OpenCV calls: heap growth detaches them.
4. Downscale input before `matFromImageData` (≤ 1024 px). A 12 MP RGBA Mat is 48 MB.
5. Ultimate reset: `worker.terminate()` frees the whole heap. The client respawns the worker on timeout or abort.

## How to detect leaks (QA)
- Run 20+ consecutive generations at 128 px / K=16 and confirm no crash and stable memory (Chrome Task Manager, or `performance.memory` where available).
- Review rule: every `track(` count matches allocation sites. Grep for `new cv.Mat` that is not inside `track(`.

---
_Preloaded by: `opencv-js-expert`, `webassembly-expert`, `qa-test-engineer`._
