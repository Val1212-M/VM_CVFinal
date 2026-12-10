# Web Workers

**Source:** MDN, *Using Web Workers*: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers
(retrieved 2026-12-10). Related: MDN `importScripts()`: https://developer.mozilla.org/en-US/docs/Web/API/WorkerGlobalScope/importScripts

## Key facts
- "Web Workers are a simple means for web content to run scripts in background threads. The worker thread can perform
  tasks **without interfering with the user interface**."
- A dedicated worker runs in a `DedicatedWorkerGlobalScope`. Use `self`, not `window`: "using the window shortcut …
  within a Worker will return an error".
- "You **can't directly manipulate the DOM** from inside a worker", but workers can use many APIs, including
  **IndexedDB**, `fetch()` and WebSockets.
- Messages: both sides use `postMessage()` and an `onmessage` handler; the payload is in `event.data`. "The data is
  **copied rather than shared**" (structured clone), unless it is transferred.
- Create: `const myWorker = new Worker("worker.js");` A module worker uses `new Worker(url, { type: "module" })`.
- Terminate: `myWorker.terminate();` "The worker thread is **killed immediately**."
- Errors: a runtime error in the worker fires `onerror` with an `ErrorEvent` (`message`, `filename`, `lineno`).
- Classic workers can load scripts synchronously with `importScripts("a.js")`; module workers can't use
  `importScripts` and use `import` instead.
- Feature detection: `if (window.Worker) { … }`.

## What this means for the Pixel-Art Maker
- OpenCV.js must run in a worker so a 1–3 s k-means pass never freezes the UI.
- Use a **classic** worker (`new Worker('src/worker/cv-worker.js')`) because the OpenCV.js UMD build is loaded with
  `importScripts('/vendor/opencv-4.13.0.js')`.
- `terminate()` is our hard reset: on a watchdog timeout, terminate and respawn the worker. That also frees the entire
  Wasm heap.
- `cv.imread` / `cv.imshow` touch the DOM and can't be used in the worker. Use `cv.matFromImageData` and return
  `ImageData` buffers.
