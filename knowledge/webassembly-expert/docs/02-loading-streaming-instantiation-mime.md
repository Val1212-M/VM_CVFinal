# Loading Wasm: streaming instantiation and the application/wasm MIME type

**Sources**
- MDN, *WebAssembly.instantiateStreaming()*: https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/instantiateStreaming_static
- MDN, *Loading and running WebAssembly code*: https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Loading_and_running

Retrieved 2026-12-10.

## instantiateStreaming
- "Compiles and instantiates a WebAssembly module directly from a streamed underlying source. This is **the most
  efficient, optimized way to load Wasm code**."
- Syntax: `WebAssembly.instantiateStreaming(source, importObject?, compileOptions?)`. `source` is a `Response` or a
  promise of one, so `fetch()` can be passed directly.
- Resolves to `{ module, instance }`. The `module` "can be instantiated again or shared via postMessage()".
- **Exceptions:**
  - "If the response has an incorrect MIME type (instead of `application/wasm`), the promise rejects with a `TypeError`."
  - Compile, link or runtime failures reject with `CompileError`, `LinkError` or `RuntimeError`.
  - A missing import gives a `LinkError` ("There must be one matching property for each declared import").
- Note on the page: "For this to work, `.wasm` files should be returned with an `application/wasm` MIME type by the server."
- Note on the page: "Webpages that have strict Content Security Policy (CSP) might block WebAssembly from compiling and
  executing modules." See CSP `script-src` (the security reviewer's notes cover `'wasm-unsafe-eval'`).
- Baseline: widely available since September 2021 (Chrome 60, Firefox 58, Safari 15).

## Older path (no streaming)
```js
fetch("module.wasm")
  .then((response) => response.arrayBuffer())
  .then((bytes) => WebAssembly.instantiate(bytes, importObject));
```
MDN: the streaming methods "are a lot more efficient — they perform their actions directly on the raw stream of bytes
coming from the network, cutting out the need for the ArrayBuffer step." `WebAssembly.instantiate` does not care about
the MIME type, which is why a wrong MIME type usually shows up only as a **slower load plus a console warning** in
Emscripten builds (they try streaming first, then fall back).

## Not yet possible
"WebAssembly is not yet integrated with `<script type='module'>` or import statements."

## What this means for the Pixel-Art Maker
- The default OpenCV.js 4.x build **embeds the Wasm binary inside `opencv.js`** (single file), so no separate `.wasm`
  request is made. If we ever switch to a split build, `_headers` must serve `/vendor/*.wasm` as
  `Content-Type: application/wasm` (Netlify engineer owns the header).
- The CSP must allow Wasm compilation: `script-src 'self' 'wasm-unsafe-eval'`.
