# webassembly.org: Web embedding and security model

**Sources**
- webassembly.org, *Web Embedding*: https://webassembly.org/docs/web/
- webassembly.org, *Security*: https://webassembly.org/docs/security/
- Normative Web API spec (linked from the page): https://webassembly.github.io/spec/web-api/index.html

Retrieved 2026-12-10.

## Web embedding
- The JavaScript API lets JS "compile WebAssembly modules, perform limited reflection on compiled modules, store and
  retrieve compiled modules from offline storage, instantiate compiled modules with JavaScript imports, call the
  exported functions …, alias the exported memory of instantiated modules".
- "WebAssembly MVP will be **no looser from a security point of view than if the module was JavaScript**."
- The security model depends on the **same-origin policy**, with CORS and subresource integrity used for CDN
  distribution. (We self-host, so no CORS concerns.)
- WebIDL bindings are still proposals. Today, tools generate JS wrappers, for example Emscripten's binders. OpenCV.js
  uses Emscripten's **Embind**, which is why `cv.Mat` is a JS wrapper object around C++ memory.

## Security model
- "Each WebAssembly module executes within a **sandboxed environment** separated from the host runtime using fault
  isolation techniques." It "can't escape the sandbox without going through appropriate APIs".
- Linear memory is "an isolated memory region with fixed maximum size that is zero initialized by default". Accesses
  are bounds-checked at the region level.
- **Traps** "immediately terminate execution … In a browser, this is represented as a JavaScript exception." Trapping
  operations include out-of-bounds memory access, stack overflow, an indirect call with a mismatched signature, and
  division by zero.
- Inside linear memory, C/C++ buffer overflows **can still overwrite adjacent objects** ("bounds checking is performed
  at linear memory region granularity and is not context-sensitive"), but control-flow integrity prevents code
  injection.

## What this means for the Pixel-Art Maker
- An OpenCV failure inside Wasm arrives in JS as an exception. In OpenCV.js a C++ `cv::Exception` arrives as a **number**
  (a pointer). Translate it with `cv.exceptionFromPtr(err).msg` when `typeof err === 'number'`.
- After a trap or an out-of-memory abort, the Emscripten runtime may be unusable. **Terminate and respawn the worker**
  instead of trying to recover in place.
- The sandbox plus same-origin self-hosting is why the app needs no server: the image never leaves the tab.
