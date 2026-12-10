# Loading OpenCV.js and knowing when it is ready

**Sources**
- OpenCV 4.13.0, *Using OpenCV.js*: https://docs.opencv.org/4.13.0/d0/d84/tutorial_js_usage.html
- OpenCV 4.13.0, *OpenCV.js Tutorials* index: https://docs.opencv.org/4.13.0/d5/d10/tutorial_js_root.html
- Emscripten `Module.onRuntimeInitialized` (linked from the tutorial): https://emscripten.org/docs/api_reference/module.html#Module.onRuntimeInitialized

Retrieved 2026-12-10. Facts were checked earlier against the same pages (see `docs/01-opencv-js-pipeline.md` §2).

## Getting the file
- Each GitHub release ships `opencv-{VERSION}-docs.zip`, which contains `opencv.js`. A prebuilt copy is also at
  `https://docs.opencv.org/{VERSION}/opencv.js` (for example `https://docs.opencv.org/4.13.0/opencv.js`).
- Project rule: download one pinned version, commit it as `vendor/opencv-4.13.0.js`, never hot-link docs.opencv.org.
  (The `vendor/` folder belongs to the WebAssembly expert.)

## Script tags from the tutorial
```html
<script src="opencv.js" type="text/javascript"></script>
<script async src="opencv.js" onload="onOpenCvReady();" type="text/javascript"></script>
```

## Readiness: `onload` does not mean ready
- The 4.13.0 tutorial says the **promise-typed `cv` object should be unwrapped with `await`**:
  `cv = (cv instanceof Promise) ? await cv : cv;`
- The classic Emscripten hook, set **before** the script loads:
  ```js
  var Module = { onRuntimeInitialized() { /* OpenCV.js is ready */ } };
  ```
- `<script onload>` fires when the JS has been parsed. The embedded Wasm may still be compiling.

## Our helper (works on the page and in a worker)
```js
async function getCv() {
  let m = self.cv;
  if (m instanceof Promise) m = await m;   // promise-typed 4.x builds
  if (!m.Mat) await new Promise((res) => { m.onRuntimeInitialized = () => res(); });
  // Emscripten's Module has its own `then`: returning it from an async function never settles, so wrap it.
  return { cv: m };
}
```
In the worker, call `importScripts('/vendor/opencv-4.13.0.js')` first, then `const { cv } = await getCv()`. Put a
30 s boot timeout around it. That is owned by the WebAssembly expert, but this agent must not call `cv.*` before it resolves.

## Gotcha verified by running code: the module is a thenable
The Emscripten `Module` object (which is `cv`) has its **own `then` method**. JavaScript treats any object with `then`
as a promise-like value, so `return cv` from an `async` function, `resolve(cv)`, or `.then(() => cv)` makes the outer
promise try to adopt it, and that **never settles**. `examples/_load-cv.cjs` hung for 60 s until the helper was
changed to resolve to `{ cv }`. Always pass the module around wrapped (`{ cv }`), or `await` it directly at the top level.

## Debugging
- `cv.getBuildInformation()` returns the build string (version, SIMD and threads).
- Basic ops tutorial: "`src.type()` is very important while debugging because **a large number of errors in OpenCV.js
  code are caused by invalid data type**."
