# WebAssembly concepts: modules, memory, tables, instances

**Sources**
- MDN, *WebAssembly concepts*: https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Concepts
- MDN, *WebAssembly.Memory*: https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/Memory

Retrieved 2026-12-10.

## What WebAssembly is
- "A low-level bytecode format originally designed for the web … designed to be an effective compilation target
  for source languages like C, C++, Rust." It runs "at near-native speed". (MDN Concepts)
- It is meant to **complement** JavaScript, not replace it. JS calls Wasm exports as normal functions, and Wasm can
  import and synchronously call JS functions.
- Security goal: it runs "in a safe, sandboxed execution environment" and "will enforce the browser's same-origin and
  permissions policies".
- MDN names **computer vision** and **image/video editing** among the workloads where plain JS hit performance limits.
- For C/C++, "you can also port its whole execution environment using Emscripten". This is how OpenCV.js is built.

## The four key objects (mirrored 1:1 in the JS API)
| Object | Meaning (MDN) |
|---|---|
| `WebAssembly.Module` | A binary "compiled by the browser into executable machine code". **Stateless**, so "like a Blob, can be explicitly shared between windows and workers (via postMessage())". |
| `WebAssembly.Memory` | "A growable buffer that contains the linear array of bytes read and written by WebAssembly's low-level memory access instructions." |
| `WebAssembly.Table` | "A growable array of references (e.g., to functions)" that can't be stored as raw bytes. |
| `WebAssembly.Instance` | "A Module paired with all the state it uses at runtime including Memories, Tables, and imported values." |

## WebAssembly.Memory
- "A resizable `ArrayBuffer` or `SharedArrayBuffer` that holds raw bytes of memory accessed by a `WebAssembly.Instance`."
- `Memory.prototype.grow(pages)`: grows by WebAssembly **pages of 64 KiB** each, and **"Detaches the previous buffer."**
- Constructor example: `new WebAssembly.Memory({ initial: 10, maximum: 100 })` = 640 KiB initial, 6.4 MiB max.
- `shared: true` makes `buffer` a `SharedArrayBuffer` (needed only for threads).
- Wasm memory is **always little-endian**; read multi-byte values from JS with `DataView`.

## What this means for the Pixel-Art Maker
- OpenCV.js is an Emscripten build: all `cv.Mat` pixel data lives in **one Wasm linear memory** (the Emscripten heap).
  JS garbage collection never frees it, so every `Mat` needs `.delete()` (see the OpenCV.js expert's notes).
- When the heap grows, **old views into it are detached**. Never keep a `Uint8Array` view of `mat.data` across calls
  that may allocate. Copy (`slice()`) before posting to the main thread.
- A compiled `Module` can be posted to a worker, but our worker loads `opencv.js` itself with `importScripts`, which is
  simpler and keeps all OpenCV state inside the worker.
