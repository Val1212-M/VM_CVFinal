# 01: The OpenCV.js pixel-art pipeline

How the Pixel-Art Maker turns a photo into a sprite with OpenCV.js, which functions it uses, and how to load OpenCV.js and know when it is ready.

> **Verified against:** the OpenCV 4.13.0 docs and the OpenCV.js binding source on the `4.x` branch (`modules/js/src/core_bindings.cpp`, `modules/js/src/helpers.js`, `platforms/js/opencv_js.config.py`). See [Sources](#sources).

---

## 1. The pipeline at a glance

```
photo (File / webcam frame)
   │  createImageBitmap / drawImage → ImageData (RGBA, 8-bit)
   ▼
cv.matFromImageData          → src    CV_8UC4  (W × H)
cv.cvtColor RGBA2RGB         → rgb    CV_8UC3  (drop alpha before clustering)
cv.resize  INTER_AREA        → small  CV_8UC3  (spriteW × spriteH, e.g. 64 × 48)
[optional] cv.medianBlur 3   → small  (remove speckle so k-means isn't wasted on noise)
   or cv.bilateralFilter      (flatten areas, keep edges, "cartoon" look)
pack pixels to N × 3 CV_32F  → samples (N = spriteW × spriteH)
cv.kmeans K, KMEANS_PP_CENTERS → labels (N × 1 CV_32S), centers (K × 3 CV_32F)
paint each pixel with its center → sprite CV_8UC4 (spriteW × spriteH)   ← this is the PNG
cv.resize  INTER_NEAREST     → preview CV_8UC4 (spriteW·s × spriteH·s, hard blocky edges)
centers → palette swatches (#RRGGBB) + pixel counts per color
```

The order is the key design decision: **shrink first, then quantize.** k-means cost grows with the number of samples N × K × iterations × attempts. Clustering a 64 × 48 sprite (3,072 pixels) is trivial; clustering a 12-megapixel photo is what freezes browsers (see [05-troubleshooting](05-troubleshooting-hangs-devtools.md)).

---

## 2. Loading OpenCV.js and knowing when it is ready

### Where to get it
The "Using OpenCV.js" tutorial says: get `opencv.js` from `opencv-{VERSION}-docs.zip` in each GitHub release, or download the prebuilt script from `https://docs.opencv.org/{VERSION}/opencv.js` (for example `https://docs.opencv.org/4.13.0/opencv.js`; `4.x` for the latest build). **For this project, download one fixed version and commit it next to `index.html`** (see [04-netlify-deployment](04-netlify-deployment.md)); do not hot-link docs.opencv.org from production.

### Script tag, synchronous or async
```html
<!-- synchronous -->
<script src="opencv.js"></script>

<!-- asynchronous, with an onload callback -->
<script async src="opencv.js" onload="onOpenCvReady();"></script>
```

### The ready signal (important for 4.13)
The 4.13.0 tutorial states that "the promise-typed `cv` object should be unwrapped with `await`", and its example does:

```js
cv = (cv instanceof Promise) ? await cv : cv;
```

It also shows the classic Emscripten hook, which you set **before** the script loads:

```js
var Module = {
  // https://emscripten.org/docs/api_reference/module.html#Module.onRuntimeInitialized
  onRuntimeInitialized() {
    document.getElementById('status').innerHTML = 'OpenCV.js is ready.';
  }
};
```

`<script onload>` fires when the **JS file** has been parsed, which can be **before** the WebAssembly is compiled. Don't treat `onload` as "ready". Use one robust helper everywhere (page or worker):

```js
// Works whether the build exposes cv as a Promise, an already-initialized
// module, or a module that is still initializing.
async function getCv() {
  let m = self.cv;
  if (m instanceof Promise) m = await m;              // 4.x "promise-typed" builds
  if (!m.Mat) {                                        // still compiling WASM
    await new Promise(res => { m.onRuntimeInitialized = () => res(); });
  }
  // Emscripten's Module has its own `then`: returning it from an async function never settles, so wrap it.
  return { cv: m };
}
```

The `@techstark/opencv-js` npm wrapper's README documents the same three-way check, which confirms the different build shapes exist in practice.

> Note: OpenCV's `helpers.js` wraps `Module.onRuntimeInitialized` itself (it chains your handler and then replaces `cv.Mat.prototype.clone` with a deep-copy `mat_clone`). Set your handler **before** loading `opencv.js`, or use the helper above. Don't overwrite it after load.

Show a "Loading OpenCV…" state and keep the Generate button disabled until `getCv()` resolves. A timeout (for example 30 s) helps: if it fires, tell the user that the 8–10 MB engine failed to load and offer a retry (see doc 05).

### Checking what the build contains
`cv.getBuildInformation()` returns the build string (useful in a debug panel to show the OpenCV version and whether SIMD or threads are on).

---

## 3. The functions, one by one

All of the functions below are in the OpenCV.js export whitelist (`platforms/js/opencv_js.config.py`). `core` includes `kmeans`, `split` and `merge`, and `imgproc` includes `cvtColor`, `resize`, `medianBlur`, `bilateralFilter` and `GaussianBlur`.

### 3.1 Getting pixels in: `cv.imread` vs `cv.matFromImageData`

The **Getting Started with Images** tutorial says `cv.imread(imageSource)` reads from a canvas or img element (or its id) and "returns mat with channels stored in RGBA order". Canvas only supports 8-bit RGBA, so the Mat is `cv.CV_8UC4`. This differs from native OpenCV, which uses BGR.

**Worker caveat (verified in `helpers.js`):** `cv.imread` calls `document.getElementById` for string ids and checks `instanceof HTMLImageElement`. `cv.imshow` requires `instanceof HTMLCanvasElement`. **Neither works inside a Web Worker** (there is no DOM there). In the worker, use only:

```js
const src = cv.matFromImageData(imageData);   // new cv.Mat(h, w, CV_8UC4) + data.set(...)
```

Build the `ImageData` on the main thread (from an `<img>`, a `<canvas>`, or `createImageBitmap(file)` drawn to a canvas), or in the worker with `OffscreenCanvas`. `cv.imread`/`cv.imshow` are fine on the main thread for quick demos.

### 3.2 `cv.cvtColor(src, dst, code, dstCn = 0)`
More than 150 conversion codes exist. Use:
- `cv.COLOR_RGBA2RGB`: drop alpha before clustering, so k-means sees 3 features (R, G, B).
- `cv.COLOR_RGB2RGBA`: go back to 4 channels for display or PNG export.
- Optional: cluster in a perceptual space (`cv.COLOR_RGB2Lab`) for nicer palettes, then convert the centers back. Lab on 8-bit is scaled, so keep it optional and test it.

### 3.3 `cv.resize(src, dst, dsize, fx = 0, fy = 0, interpolation = cv.INTER_LINEAR)`
From the Geometric Transformations tutorial: "Preferable interpolation methods are **cv.INTER_AREA for shrinking** and cv.INTER_CUBIC (slow) & cv.INTER_LINEAR for zooming." Either `dsize` or both `fx` and `fy` must be non-zero. `dsize` is a `new cv.Size(w, h)`.

For pixel art:
| Step | Interpolation | Why |
|---|---|---|
| Photo → sprite (shrink) | `cv.INTER_AREA` | Averages every source pixel under each target pixel, which gives clean, alias-free colors. The OpenCV docs call it the preferred method for decimation. |
| Sprite → preview (enlarge) | `cv.INTER_NEAREST` | Copies each pixel into an s × s block, which gives hard, blocky edges. LINEAR or CUBIC would blur the pixels. |

Compute the sprite height from the aspect ratio: `spriteH = max(1, round(H * spriteW / W))`. Use an **integer** upscale factor (for example `s = floor(512 / spriteW)`, or user-selected 4×/8×) so every sprite pixel becomes an equal square block.

Alternative for the preview only: draw the small sprite to a canvas with `ctx.imageSmoothingEnabled = false` and CSS `image-rendering: pixelated`. That costs no memory. Still use `cv.resize(..., INTER_NEAREST)` when you need a large PNG export.

### 3.4 Optional pre-smoothing (from "Smoothing Images")
- **`cv.medianBlur(src, dst, ksize)`**: replaces each pixel with the median of its neighbourhood. It is "highly effective against salt-and-pepper noise", and the output is always an existing pixel value. `ksize` must be odd and greater than 1 (3, 5, 7…). The input can have 1, 3 or 4 channels. For ksize 3 or 5 the depth may be CV_8U, CV_16U or CV_32F; larger apertures need CV_8U. Recommended: **ksize 3 on the small sprite** (or 5 on a medium image before the final shrink).
- **`cv.bilateralFilter(src, dst, d, sigmaColor, sigmaSpace, borderType)`**: "highly effective in noise removal while keeping edges sharp", but slower. **The source must be 8-bit or floating-point, with 1 or 3 channels**, so convert RGBA→RGB first or it throws. The docs advise: sigmas < 10 have little effect, > 150 look "cartoonish"; "Large filters (d > 5) are very slow… use d=5 for real-time". Suggested: `d = 5, sigmaColor = sigmaSpace = 50–75`, and only on a moderate-size image.
- `cv.GaussianBlur(src, dst, ksize, sigmaX, sigmaY = 0)` is also available, but it blurs edges, which is usually worse for pixel art.

Expose this as a "Smoothing: none / median / bilateral" setting and save it with the sprite.

### 3.5 Preparing data for k-means (no `reshape` in OpenCV.js)
`cv::kmeans` needs "an array of N-Dimensional points with float coordinates": one row per sample, `CV_32F`. The Python tutorial does `img.reshape((-1,3))` then `np.float32(...)`.

**Verified gap:** the OpenCV.js `Mat` binding has **no `reshape` method** (it exposes `convertTo`, `row`, `col`, `rowRange`, `roi`, `data*` views, `isContinuous`, `clone`, and so on, but not `reshape`). So pack the samples yourself. That is cheap because the sprite is small:

```js
// small: CV_8UC3, continuous (fresh output of resize/cvtColor is continuous)
const N = small.rows * small.cols;
const samples = new cv.Mat(N, 3, cv.CV_32F);
const s = samples.data32F, p = small.data;     // Float32Array / Uint8Array views into WASM memory
for (let i = 0; i < N * 3; i++) s[i] = p[i];
```

(`convertTo` would also work, but it keeps the 3-channel H × W shape and kmeans needs N × 3. Doing the copy loop gives the right shape directly.) The docs warn that "data manipulation is only valid for continuous Mat"; check `small.isContinuous()`.

> Typed-array views such as `mat.data` / `mat.data32F` point into the WASM heap. **Re-read them after any OpenCV call that may allocate**, because heap growth can detach old views. Never keep them across calls.

### 3.6 `cv.kmeans(data, K, bestLabels, criteria, attempts, flags, centers)`
From the C++ reference (`cv::kmeans`, Clustering group):
- **data**: N × dims, `CV_32F`, one row per sample.
- **K**: number of clusters, which is the palette size (8, 12 or 16).
- **bestLabels**: in/out integer array: "a 0-based cluster index for the sample stored in the i-th row". In JS pass `new cv.Mat()` and read `labels.data32S` afterwards.
- **criteria**: "the maximum number of iterations and/or the desired accuracy… As soon as each of the cluster centers moves by less than criteria.epsilon on some iteration, the algorithm stops."
- **attempts**: number of runs with different initial labellings. It returns the best (most compact) result.
- **flags**: `KMEANS_RANDOM_CENTERS = 0`, `KMEANS_USE_INITIAL_LABELS = 1`, `KMEANS_PP_CENTERS = 2` ("kmeans++ center initialization by Arthur and Vassilvitskii").
- **centers**: "Output matrix of the cluster centers, one row per each cluster center" → K × 3 `CV_32F`, read with `centers.data32F`.
- **Return value**: compactness, Σ‖samplesᵢ − centers_labelsᵢ‖². Lower is tighter. Worth logging.

The tutorial uses `criteria = (TERM_CRITERIA_EPS + TERM_CRITERIA_MAX_ITER, 10, 1.0)`, `attempts = 10`, `K = 8`, `KMEANS_RANDOM_CENTERS`. For an interactive app, prefer **`KMEANS_PP_CENTERS` with 3 attempts and about 20 iterations**: k-means++ seeding converges in fewer iterations and is more stable, so fewer attempts are needed.

**TermCriteria in JS (verified in `helpers.js` / `core_bindings.cpp`):** `cv.TermCriteria` is a plain value object with fields `type`, `maxCount`, `epsilon`. `helpers.js` defines `new cv.TermCriteria(type, maxCount, epsilon)`. The C++ type flags are `COUNT = MAX_ITER = 1` and `EPS = 2`. The exact JS constant names have varied between builds, so read them defensively:

```js
const T_ITER = cv.TermCriteria_MAX_ITER ?? cv.TermCriteria_COUNT ?? cv.TERM_CRITERIA_MAX_ITER ?? 1;
const T_EPS  = cv.TermCriteria_EPS ?? cv.TERM_CRITERIA_EPS ?? 2;
const criteria = new cv.TermCriteria(T_ITER + T_EPS, 20, 1.0);
const flags = cv.KMEANS_PP_CENTERS ?? 2;
```

### 3.7 Painting the quantized sprite
```js
const L = labels.data32S, C = centers.data32F;
const sprite = new cv.Mat(small.rows, small.cols, cv.CV_8UC4);
const o = sprite.data;
for (let i = 0; i < N; i++) {
  const c = L[i] * 3;
  o[i*4]   = Math.round(C[c]);
  o[i*4+1] = Math.round(C[c+1]);
  o[i*4+2] = Math.round(C[c+2]);
  o[i*4+3] = 255;
}
```
Also count the pixels per label. That gives "usage %" for each swatch and lets you sort the palette (by frequency or by luminance). Some clusters can end up with zero pixels on tiny or flat images. Drop or flag them so the UI never shows a phantom swatch.

### 3.8 Showing it
- **Main thread:** `cv.imshow(canvasOrId, mat)` handles CV_8U/16U/32S/32F scaling and 1/3/4 channels, then sets canvas width and height and calls `putImageData`.
- **Worker:** return `new ImageData(new Uint8ClampedArray(sprite.data), cols, rows)` (copy the bytes out of the WASM heap first), or encode a PNG with `OffscreenCanvas.convertToBlob({type: 'image/png'})` and transfer the Blob.

---

## 4. Reference implementation (worker-side, all Mats freed)

```js
// pixelate.js: runs inside the worker after `({ cv } = await getCv())`
function pixelate(cv, imageData, { spriteWidth = 64, k = 12, smoothing = 'median', scale = 8 }) {
  const mats = [];                         // track every Mat; free all in finally
  const track = m => (mats.push(m), m);
  try {
    const src   = track(cv.matFromImageData(imageData));                 // CV_8UC4
    const rgb   = track(new cv.Mat()); cv.cvtColor(src, rgb, cv.COLOR_RGBA2RGB);
    const w = spriteWidth, h = Math.max(1, Math.round(rgb.rows * w / rgb.cols));
    let small   = track(new cv.Mat()); cv.resize(rgb, small, new cv.Size(w, h), 0, 0, cv.INTER_AREA);

    if (smoothing === 'median') {
      const t = track(new cv.Mat()); cv.medianBlur(small, t, 3); small = t;
    } else if (smoothing === 'bilateral') {
      const t = track(new cv.Mat()); cv.bilateralFilter(small, t, 5, 60, 60); small = t;
    }

    const N = w * h;
    const samples = track(new cv.Mat(N, 3, cv.CV_32F));
    { const s = samples.data32F, p = small.data; for (let i = 0; i < N * 3; i++) s[i] = p[i]; }

    const K = Math.min(k, N);                                            // K must be <= N
    const labels  = track(new cv.Mat());
    const centers = track(new cv.Mat());
    const T_ITER = cv.TermCriteria_MAX_ITER ?? cv.TermCriteria_COUNT ?? 1;
    const T_EPS  = cv.TermCriteria_EPS ?? 2;
    const compactness = cv.kmeans(samples, K, labels,
        new cv.TermCriteria(T_ITER + T_EPS, 20, 1.0), 3, cv.KMEANS_PP_CENTERS ?? 2, centers);

    const L = labels.data32S, C = centers.data32F;
    const sprite = track(new cv.Mat(h, w, cv.CV_8UC4)); const o = sprite.data;
    const counts = new Array(K).fill(0);
    for (let i = 0; i < N; i++) {
      const c = L[i] * 3; counts[L[i]]++;
      o[i*4] = Math.round(C[c]); o[i*4+1] = Math.round(C[c+1]); o[i*4+2] = Math.round(C[c+2]); o[i*4+3] = 255;
    }
    const palette = [];
    for (let j = 0; j < K; j++) if (counts[j] > 0) {
      const [r, g, b] = [C[j*3], C[j*3+1], C[j*3+2]].map(v => Math.max(0, Math.min(255, Math.round(v))));
      palette.push({ r, g, b, hex: '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join(''), count: counts[j] });
    }
    palette.sort((a, b) => b.count - a.count);

    const big = track(new cv.Mat());
    cv.resize(sprite, big, new cv.Size(w * scale, h * scale), 0, 0, cv.INTER_NEAREST);

    // Copy out of the WASM heap BEFORE the Mats are deleted.
    const spriteRGBA = new Uint8ClampedArray(sprite.data);
    const bigRGBA    = new Uint8ClampedArray(big.data);
    return { w, h, scale, palette, compactness,
             sprite: new ImageData(spriteRGBA, w, h),
             preview: new ImageData(bigRGBA, w * scale, h * scale) };
  } finally {
    for (const m of mats) if (!m.isDeleted()) m.delete();
  }
}
```

Notes:
- `isDeleted()` is the standard Embind handle method. If a build lacks it, delete in a plain loop.
- Copying sample and paint loops in JS is fine for sprites up to 128 × 128 (16 k pixels). The heavy part is still the WASM `kmeans`.
- Optional: dithering (Floyd–Steinberg using the k-means palette) can be added as a JS pass after the centers are known. It is not part of OpenCV.

---

## 5. Webcam input
OpenCV.js has a camera tutorial (`tutorial_js_imgproc_camera`) and a `cv.VideoCapture(videoElement)` helper whose `read(frame)` draws the `<video>` to an internal canvas and copies the pixels into a CV_8UC4 Mat (the Mat must match the video's `width` and `height`). For a **single snapshot** (our use case) it is simpler to:
1. `navigator.mediaDevices.getUserMedia({ video: true })` → `<video>.srcObject`.
2. On "Capture": `ctx.drawImage(video, 0, 0, w, h)` → `getImageData` (or `createImageBitmap(video)`), then post it to the worker exactly like an uploaded photo.
3. Stop the tracks (`stream.getTracks().forEach(t => t.stop())`) when the camera panel closes.

`getUserMedia` requires a secure context (HTTPS or localhost). Netlify serves HTTPS by default.

---

## Sources
- OpenCV.js tutorials index (4.13.0): https://docs.opencv.org/4.13.0/d5/d10/tutorial_js_root.html
- Using OpenCV.js: https://docs.opencv.org/4.13.0/d0/d84/tutorial_js_usage.html
- Getting Started with Images: https://docs.opencv.org/4.13.0/df/d24/tutorial_js_image_display.html
- Basic Operations on Images (Mat, convertTo, data views, delete): https://docs.opencv.org/4.13.0/de/d06/tutorial_js_basic_ops.html
- Changing Colorspaces: https://docs.opencv.org/4.13.0/db/d64/tutorial_js_colorspaces.html
- Geometric Transformations (resize): https://docs.opencv.org/4.13.0/dd/d52/tutorial_js_geometric_transformations.html
- Smoothing Images (medianBlur, bilateralFilter): https://docs.opencv.org/4.13.0/dd/d6a/tutorial_js_filtering.html
- Image Processing index (incl. camera tutorial): https://docs.opencv.org/4.13.0/d2/df0/tutorial_js_table_of_contents_imgproc.html
- cv::kmeans / KmeansFlags: https://docs.opencv.org/4.13.0/d5/d38/group__core__cluster.html
- K-Means Clustering in OpenCV (color quantization): https://docs.opencv.org/4.13.0/d1/d5c/tutorial_py_kmeans_opencv.html
- OpenCV.js export whitelist: https://github.com/opencv/opencv/blob/4.x/platforms/js/opencv_js.config.py
- OpenCV.js Mat / TermCriteria bindings: https://github.com/opencv/opencv/blob/4.x/modules/js/src/core_bindings.cpp
- OpenCV.js helpers (imread, imshow, TermCriteria, matFromImageData): https://github.com/opencv/opencv/blob/4.x/modules/js/src/helpers.js
- @techstark/opencv-js README (ready-check pattern): https://github.com/techstark/opencv-js
