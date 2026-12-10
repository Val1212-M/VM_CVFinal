# Transferable objects

**Source:** MDN, *Transferable objects*: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects
(retrieved 2026-12-10).

## Key facts
- Transferable objects "own resources that can be transferred from one context to another … Following a transfer, the
  **original object is no longer usable**".
- For an `ArrayBuffer`, the memory "is literally moved between contexts in a fast and efficient **zero-copy** operation".
- Syntax: `worker.postMessage(message, [transferList])`. The transferred object **must also be in the message**: "the
  transferable array only indicates how certain resources should be sent, but does not actually send them".
- **Typed arrays are not transferable; their `.buffer` is.** MDN example:
  ```js
  const uInt8Array = new Uint8Array(1024 * 1024 * 8).map((v, i) => i);
  worker.postMessage(uInt8Array, [uInt8Array.buffer]);
  console.log(uInt8Array.byteLength); // 0
  ```
- Transferable types include `ArrayBuffer`, `ImageBitmap`, `OffscreenCanvas`, `MessagePort`, `ReadableStream`,
  `VideoFrame`.
- `structuredClone(value, { transfer: [buf] })` uses the same mechanism.

## What this means for the Pixel-Art Maker
- Send the input `ImageData`'s `data.buffer` to the worker in the transfer list. Send the output pixel buffers back the
  same way.
- **Never transfer a view of the Wasm heap** (`mat.data.buffer` is the whole Emscripten heap!). Copy first:
  `const out = new Uint8ClampedArray(mat.data); postMessage({ out }, [out.buffer]);`
- After the transfer, the sender's buffer has `byteLength === 0`. Don't reuse it.
