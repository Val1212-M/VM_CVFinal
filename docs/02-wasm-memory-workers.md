# 02: WebAssembly, memory management, and Web Workers

Why OpenCV.js is fast, why every `cv.Mat` must be deleted by hand, and how to run the heavy work (especially `kmeans`) in a Web Worker so the page never freezes.

---

## 1. What WebAssembly is and why OpenCV.js is fast

**webassembly.org:** "WebAssembly (abbreviated *Wasm*) is a binary instruction format for a stack-based virtual machine. Wasm is designed as a portable compilation target for programming languages." It is:
- **Efficient and fast:** "encoded in a size- and load-time-efficient binary format" and "aims to execute at native speed by taking advantage of common hardware capabilities".
- **Safe:** "a memory-safe, sandboxed execution environment… WebAssembly will enforce the same-origin and permissions security policies of the browser."
- **Part of the open web platform:** modules "call into and out of the JavaScript context and access browser functionality through the same Web APIs accessible from JavaScript".

**MDN, WebAssembly concepts:** Wasm is "a low-level bytecode format… designed to be an effective compilation target for source languages like C, C++, Rust". It runs "at near-native speed". MDN names "computer vision, image/video editing" among the workloads where plain JavaScript hit performance limits. Wasm complements JavaScript; it does not replace it.

**Key concepts (MDN), and how OpenCV.js maps to them:**
| Wasm concept | Meaning (MDN) | In OpenCV.js |
|---|---|---|
| Module | Compiled, stateless Wasm binary. Can be shared with workers via `postMessage`. | The compiled OpenCV C++ library. |
| Memory | "A growable buffer that contains the linear array of bytes read and written by WebAssembly's low-level memory access instructions." | The **Emscripten heap**. Every `cv.Mat`'s pixel buffer lives here, not in the JS garbage-collected heap. |
| Table | Growable array of references (for example function pointers). | Internal (virtual calls, callbacks). |
| Instance | Module + its Memory, Tables, imports. | The ready `cv` object. |

**How OpenCV.js is built (Build OpenCV.js, 4.13.0):** Emscripten ("an LLVM-to-JavaScript compiler") compiles the C++ sources. MDN describes the toolchain as clang+LLVM → Wasm binary, plus generated JavaScript glue code that loads the module and connects it to Web APIs.
- `build_js.py` "builds WebAssembly version by default".
- "By default everything is bundled into one JavaScript file by `base64` encoding the WebAssembly code." That is why `opencv.js` is one large `.js` file.
- `--disable_single_file` writes a separate `.wasm` file, which "will reduce total size" (base64 inflates binary data by about 33%).
- `--simd` enables Wasm SIMD (vector instructions, a big win for pixel loops such as resize and cvtColor). `--threads` enables pthread-based parallelism (`cv.parallel_pthreads_set_threads_num(n)`), but threads need `SharedArrayBuffer`, which in turn needs a cross-origin-isolated page (COOP/COEP headers). **Recommendation for this project:** use the standard single-thread build. It needs no special headers, and a 64 × 64 k-means is fast without threads.
- `--build_loader` produces `loader.js`, which uses `wasm-feature-detect` to choose between wasm / simd / threads / threads+simd builds at runtime. This is optional and an advanced step.

**Why it's fast for us, in short:** `resize`, `cvtColor`, `medianBlur`, `bilateralFilter` and `kmeans` run as compiled C++ loops on typed memory (with SIMD if the build has it) instead of interpreted or JITted JS over object arrays. Our JS only packs about 16 k pixels and paints the result.

**Costs to plan for:**
- **Download and compile:** opencv.js is roughly 8–11 MB (single-file build). That download, plus Wasm compile, plus init, happens on first load. Cache it hard (doc 04) and load it in the worker so the UI renders immediately.
- **Memory:** the heap grows when big Mats are allocated (full-resolution photos). Growth is expensive and the heap can fail to grow (out of memory → abort).

---

## 2. Why every `cv.Mat` must be deleted

The OpenCV.js tutorials repeat it on almost every page:
- "You have to call delete method of cv.Mat to free memory allocated in Emscripten's heap. Please refer to Memory management of Emscripten for details." (Using OpenCV.js)
- "Don't forget to delete cv.Mat when you don't want to use it any more." (Basic Operations)
- "Don't forget to delete cv.Mat, cv.MatVector and cnt (the Mat you get from MatVector)…" (MatVector section)

**Why:** a `cv.Mat` in JS is just a small **Embind handle** (a pointer) to a C++ `cv::Mat` whose pixel buffer is in Wasm linear memory. The JavaScript garbage collector only sees the tiny handle. It cannot know how many megabytes it pins, and it never runs the C++ destructor. Emscripten's Embind documentation covers manual memory management of bound C++ objects: you must call `.delete()` on objects you create or receive. If you don't, the C++ memory leaks until the page or worker is destroyed.

**What a leak looks like here:** each "Generate" on a 12 MP photo allocates `src` (48 MB RGBA) + `rgb` (36 MB) + intermediates. Forget to delete them and after a few clicks the heap can't grow → `Aborted(OOM)` / "Cannot enlarge memory arrays" → the worker is dead and the app "hangs" (doc 05).

**Rules for the team:**
1. **Every `new cv.Mat()`, `cv.matFromImageData()`, `cv.matFromArray()`, `mat.clone()`, `mat.roi()`, `MatVector.get(i)` and `new cv.MatVector()` must be paired with `.delete()`.**
2. Use a `try { … } finally { for (m of mats) m.delete() }` tracker (see the reference implementation in doc 01). Exceptions thrown by OpenCV (bad type, bad size) must not skip cleanup.
3. Value types (`cv.Size`, `cv.Point`, `cv.Scalar`, `cv.TermCriteria`, `cv.Rect`) are plain JS objects (defined in `helpers.js`) and do **not** need deleting.
4. In the OpenCV 4.x `helpers.js`, `cv.Mat.prototype[Symbol.dispose]` is set to `delete`. Environments that support explicit resource management can write `using m = new cv.Mat()`. Don't rely on it for browser compatibility; the `finally` pattern always works.
5. Copy results out (`new Uint8ClampedArray(mat.data)`) **before** deleting, and never keep `mat.data` views across OpenCV calls (heap growth can detach them).
6. `clone()` is a **deep copy**: `helpers.js` replaces Emscripten's shallow `ClassHandle.clone()` with OpenCV's `mat_clone` after runtime init (OpenCV PR 26643 / issue 27572). Deep copies cost memory, so delete them too.
7. **Defensive limit:** downscale huge inputs *before* `matFromImageData` (for example to at most 1024 px on the long side using `createImageBitmap(file, { resizeWidth, resizeQuality: 'high' })` or a canvas). The sprite is at most 128 px wide, so nothing is lost.
8. As a backstop, **terminating and recreating the worker frees its entire Wasm heap.** This is the "big reset button" for leaks or aborts.

---

## 3. Running OpenCV in a Web Worker

### Why
JavaScript on the page runs on the **main thread**, which also paints and handles clicks. A long synchronous call such as `cv.kmeans` with many attempts on a big image blocks it: the page can't repaint or respond, and Chrome may show "Page Unresponsive". A **dedicated worker** runs on its own thread.

### Worker basics (MDN, "Using Web Workers")
- Create: `const worker = new Worker('cv-worker.js');`
- Messages: `worker.postMessage(msg)` / `onmessage = (e) => …` on both sides. "When a message is passed between the main thread and worker, it is copied or 'transferred' (moved), not shared."
- **Terminate:** `worker.terminate()`: "The worker thread is killed immediately." This is our cancel and recovery mechanism.
- **Errors:** "When a runtime error occurs in the worker, its `onerror` event handler is called" with an `ErrorEvent` (`message`, `filename`, `lineno`). Also handle `messageerror`.
- **Loading libraries:** classic workers have `importScripts('opencv.js')`, which loads and executes scripts synchronously. This is the simplest way to get `cv` into a worker. URIs are resolved relative to the worker script.
- **Transferable objects:** "transferred from one context to another with a zero-copy operation, which results in a vast performance improvement when sending large data sets." After transfer the sender's `ArrayBuffer` "is cleared and no longer usable". Transfer `imageData.data.buffer`, `ImageBitmap`s, and so on: `worker.postMessage(msg, [buffer])`.

### Architecture

```
main thread (UI)                                  cv-worker.js (classic worker)
────────────────                                  ────────────────────────────
new Worker('cv-worker.js')  ───────────────────▶  importScripts('opencv.js')
                                                  { cv } = await getCv()
                            ◀──────────────────── postMessage({type:'ready'})
file/webcam → ImageData (downscaled)
postMessage({type:'pixelate', id, imageData,
             settings}, [imageData.data.buffer]) ─▶  pixelate(cv, …)  (doc 01 §4)
start watchdog timer (e.g. 20 s)                   (all Mats deleted in finally)
                            ◀──────────────────── postMessage({type:'result', id, sprite,
                                                    preview, palette}, [buffers])
clear watchdog; draw; save to IndexedDB
on timeout / onerror: worker.terminate(); spawn new worker; show "Try smaller image"
```

### Worker script skeleton

```js
// cv-worker.js (classic worker, so importScripts is available)
self.Module = {};                          // lets onRuntimeInitialized hook in, if the build uses it
importScripts('opencv.js');                // same-origin path on Netlify (e.g. /vendor/opencv-4.13.0.js)

async function getCv() {
  let m = self.cv;
  if (m instanceof Promise) m = await m;
  if (!m.Mat) await new Promise(r => (m.onRuntimeInitialized = () => r()));
  // Emscripten's Module has its own `then`: returning it from an async function never settles, so wrap it.
  return { cv: m };
}

const ready = getCv().then((box) => { self.postMessage({ type: 'ready', build: box.cv.getBuildInformation?.().split('\n')[1] }); return box; })
                     .catch(err => { self.postMessage({ type: 'fatal', error: String(err) }); throw err; });

self.onmessage = async (e) => {
  const { type, id, imageData, settings } = e.data;
  if (type !== 'pixelate') return;
  try {
    const { cv } = await ready;             // keep the module wrapped: it is a thenable
    const r = pixelate(cv, imageData, settings);          // from doc 01
    self.postMessage({ type: 'result', id, ...r }, [r.sprite.data.buffer, r.preview.data.buffer]);
  } catch (err) {
    // OpenCV C++ exceptions surface as numbers (pointers); translate when possible
    const msg = typeof err === 'number' && self.cv?.exceptionFromPtr ? self.cv.exceptionFromPtr(err).msg : String(err?.message ?? err);
    self.postMessage({ type: 'error', id, error: msg });
  }
};
```

(`cv.exceptionFromPtr` is exported in `core_bindings.cpp` for turning a thrown pointer into `{code, msg}`.)

### Main-thread client with watchdog and restart

```js
class CvClient {
  constructor(url = 'cv-worker.js') { this.url = url; this.spawn(); }
  spawn() {
    this.worker?.terminate();
    this.pending = new Map();
    this.ready = new Promise((res, rej) => {
      const w = this.worker = new Worker(this.url);
      const bootTimer = setTimeout(() => rej(new Error('OpenCV load timeout')), 30000);
      w.onmessage = ({ data }) => {
        if (data.type === 'ready') { clearTimeout(bootTimer); res(); }
        else if (data.type === 'fatal') { clearTimeout(bootTimer); rej(new Error(data.error)); }
        else this.pending.get(data.id)?.(data);
      };
      w.onerror = (ev) => { clearTimeout(bootTimer); rej(new Error(ev.message)); this.failAll(ev.message); };
    });
  }
  failAll(msg) { for (const cb of this.pending.values()) cb({ type: 'error', error: msg }); this.pending.clear(); }
  async pixelate(imageData, settings, timeoutMs = 20000) {
    await this.ready;
    const id = crypto.randomUUID();
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => {               // stuck worker → kill and respawn
        this.pending.delete(id); this.spawn(); reject(new Error('Processing timed out, try a smaller image or fewer colors'));
      }, timeoutMs);
      this.pending.set(id, (d) => { clearTimeout(t); this.pending.delete(id); d.type === 'result' ? resolve(d) : reject(new Error(d.error)); });
      this.worker.postMessage({ type: 'pixelate', id, imageData, settings }, [imageData.data.buffer]);
    });
  }
  cancel() { this.failAll('cancelled'); this.spawn(); }   // a "Cancel" button = terminate + respawn
}
```

Notes:
- **Process one job at a time.** Disable the Generate button while busy, or keep only the latest request ("latest wins"), so rapid clicks don't queue many k-means runs.
- **Encoding PNGs:** either in the worker (`new OffscreenCanvas(w, h)` → `putImageData` → `convertToBlob({ type: 'image/png' })`, then transfer the Blob) or on the main thread (`canvas.toBlob(cb, 'image/png')`). Blobs go straight into IndexedDB (doc 03).
- **Module worker vs classic worker:** `new Worker(url, { type: 'module' })` lets you use `import`, but `importScripts` is **not available** in module workers. The prebuilt `opencv.js` is a UMD/classic script, so use a **classic** worker for simplicity.
- **IndexedDB is available in workers too**, but keep DB writes on the main thread (one owner of the connection) unless there is a reason to move them.
- **Threads build:** if a threaded OpenCV.js is ever used, `SharedArrayBuffer` requires `crossOriginIsolated`, which requires the `Cross-Origin-Opener-Policy: same-origin` + `Cross-Origin-Embedder-Policy: require-corp` headers (configurable in Netlify `_headers`, doc 04). Not needed for the default build.

---

## Sources
- WebAssembly home: https://webassembly.org/
- MDN WebAssembly docs: https://developer.mozilla.org/en-US/docs/WebAssembly
- MDN WebAssembly concepts: https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Concepts
- Build OpenCV.js (single file, `--disable_single_file`, `--simd`, `--threads`, loader): https://docs.opencv.org/4.13.0/d4/da1/tutorial_js_setup.html
- Using OpenCV.js (delete note): https://docs.opencv.org/4.13.0/d0/d84/tutorial_js_usage.html
- Basic Operations (delete notes): https://docs.opencv.org/4.13.0/de/d06/tutorial_js_basic_ops.html
- Emscripten Embind (memory management of bound objects): https://emscripten.org/docs/porting/connecting_cpp_and_javascript/embind.html#memory-management
- MDN, Using Web Workers: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers
- MDN, Transferable objects: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects
- MDN, OffscreenCanvas: https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas
- OpenCV.js helpers.js (Symbol.dispose, deep clone override): https://github.com/opencv/opencv/blob/4.x/modules/js/src/helpers.js
- OpenCV.js core_bindings.cpp (exceptionFromPtr, getBuildInformation): https://github.com/opencv/opencv/blob/4.x/modules/js/src/core_bindings.cpp
