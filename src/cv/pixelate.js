/* Pixel-art pipeline (owner: Iris, opencv-js-expert). Contract: pipeline-output v1 (pixel-art-pipeline skill).
 *
 * Classic, worker-safe script: no DOM, no cv.imread/imshow, no ES export. It attaches `self.pixelate`.
 * Loaded by src/worker/cv-worker.js via importScripts() after OpenCV.js is ready.
 *
 * Steps (OpenCV 4.13 docs):
 *   matFromImageData -> cvtColor(RGBA2RGB) -> resize(INTER_AREA) to the sprite width
 *   -> optional medianBlur(3) | bilateralFilter(5, 60, 60) -> pack N x 3 CV_32F (no Mat.reshape in OpenCV.js)
 *   -> kmeans(K, KMEANS_PP_CENTERS, 3 attempts, MAX_ITER+EPS 20 / 1.0) -> paint centers -> palette by count
 *   -> resize(INTER_NEAREST) with an integer scale -> copy out of the Wasm heap -> delete every Mat.
 * Docs: https://docs.opencv.org/4.13.0/da/d54/group__imgproc__transform.html (resize, INTER_AREA / INTER_NEAREST)
 *       https://docs.opencv.org/4.13.0/d5/d38/group__core__cluster.html (kmeans)
 *       https://docs.opencv.org/4.13.0/de/d06/tutorial_js_basic_ops.html (Mat / delete)
 */
(function (root) {
  'use strict';

  var SPRITE_WIDTHS = [32, 64, 128];
  var PALETTE_SIZES = [8, 12, 16];
  var SMOOTHING = ['none', 'median', 'bilateral'];
  var KMEANS = { attempts: 3, maxIter: 20, eps: 1.0, init: 'pp' };

  function clamp255(v) { return v < 0 ? 0 : v > 255 ? 255 : Math.round(v); }
  function hex2(v) { return (v < 16 ? '0' : '') + v.toString(16); }

  function normalizeSettings(s) {
    s = s || {};
    var spriteWidth = Number(s.spriteWidth) || 64;
    var paletteSize = Number(s.paletteSize) || 12;
    var smoothing = s.smoothing || 'median';
    if (SPRITE_WIDTHS.indexOf(spriteWidth) < 0) throw new RangeError('spriteWidth must be 32, 64 or 128');
    if (PALETTE_SIZES.indexOf(paletteSize) < 0) throw new RangeError('paletteSize must be 8, 12 or 16');
    if (SMOOTHING.indexOf(smoothing) < 0) throw new RangeError('smoothing must be none, median or bilateral');
    var scale = Math.floor(Number(s.scale)) || Math.max(1, Math.floor(512 / spriteWidth));
    scale = Math.max(1, Math.min(32, scale));
    return { spriteWidth: spriteWidth, paletteSize: paletteSize, smoothing: smoothing, scale: scale };
  }

  /**
   * @param {object} cv        ready OpenCV.js module (never return/resolve it: the Module is a thenable)
   * @param {ImageData|{data:Uint8ClampedArray,width:number,height:number}} imageData RGBA input (<= 1024 px long side)
   * @param {{spriteWidth:number,paletteSize:number,smoothing:string,scale?:number}} settings
   * @param {(stage:string)=>void} [onStage] optional progress callback
   * @returns pipeline-output v1 object (ImageData-like sprite and preview are copies, safe after delete())
   */
  function pixelate(cv, imageData, settings, onStage) {
    var t0 = (root.performance || Date).now();
    var opt = normalizeSettings(settings);
    var stage = typeof onStage === 'function' ? onStage : function () {};
    if (!imageData || !imageData.width || !imageData.height) throw new TypeError('pixelate: empty image');

    var mats = [];
    function track(m) { mats.push(m); return m; }
    try {
      var src = track(cv.matFromImageData(imageData));                    // CV_8UC4
      var rgb = track(new cv.Mat());
      cv.cvtColor(src, rgb, cv.COLOR_RGBA2RGB);

      var w = opt.spriteWidth;
      var h = Math.max(1, Math.round(rgb.rows * w / rgb.cols));
      stage('resize');
      var small = track(new cv.Mat());
      cv.resize(rgb, small, new cv.Size(w, h), 0, 0, cv.INTER_AREA);    // area averaging: best for shrinking

      if (opt.smoothing !== 'none') {
        stage('smooth');
        var smooth = track(new cv.Mat());
        if (opt.smoothing === 'median') cv.medianBlur(small, smooth, 3);
        else cv.bilateralFilter(small, smooth, 5, 60, 60, cv.BORDER_DEFAULT); // 3-channel input only
        small = smooth;
      }

      // Pack into N x 3 float samples by hand (OpenCV.js has no Mat.reshape).
      var N = w * h;
      var samples = track(new cv.Mat(N, 3, cv.CV_32F));
      var sv = samples.data32F, pv = small.data;
      for (var i = 0; i < N * 3; i++) sv[i] = pv[i];

      stage('kmeans');
      var K = Math.min(opt.paletteSize, N);
      var labels = track(new cv.Mat());
      var centers = track(new cv.Mat());
      var T_ITER = cv.TermCriteria_MAX_ITER !== undefined ? cv.TermCriteria_MAX_ITER : (cv.TermCriteria_COUNT || 1);
      var T_EPS = cv.TermCriteria_EPS !== undefined ? cv.TermCriteria_EPS : 2;
      var criteria = new cv.TermCriteria(T_ITER + T_EPS, KMEANS.maxIter, KMEANS.eps);
      var PP = cv.KMEANS_PP_CENTERS !== undefined ? cv.KMEANS_PP_CENTERS : 2;
      var compactness = cv.kmeans(samples, K, labels, criteria, KMEANS.attempts, PP, centers);

      stage('paint');
      // Re-read the heap views after kmeans: allocations may have grown (and detached) Wasm memory.
      var L = labels.data32S, C = centers.data32F;
      var rgbC = new Array(K);
      for (var j = 0; j < K; j++) rgbC[j] = [clamp255(C[j * 3]), clamp255(C[j * 3 + 1]), clamp255(C[j * 3 + 2])];
      var spriteMat = track(new cv.Mat(h, w, cv.CV_8UC4));
      var o = spriteMat.data;
      var counts = new Array(K);
      for (j = 0; j < K; j++) counts[j] = 0;
      for (i = 0; i < N; i++) {
        var lab = L[i], c = rgbC[lab];
        counts[lab]++;
        o[i * 4] = c[0]; o[i * 4 + 1] = c[1]; o[i * 4 + 2] = c[2]; o[i * 4 + 3] = 255;
      }
      var sprite = new ImageData(new Uint8ClampedArray(spriteMat.data), w, h);   // copy out before delete

      var palette = [];
      for (j = 0; j < K; j++) {
        if (counts[j] === 0) continue;                                       // drop empty clusters
        var p = rgbC[j];
        palette.push({ hex: '#' + hex2(p[0]) + hex2(p[1]) + hex2(p[2]), r: p[0], g: p[1], b: p[2], count: counts[j] });
      }
      // Two centers can round to the same 8-bit color: merge them so palette entries are unique.
      var merged = {}, uniq = [];
      palette.forEach(function (e) {
        if (merged[e.hex]) merged[e.hex].count += e.count; else { merged[e.hex] = e; uniq.push(e); }
      });
      uniq.sort(function (a, b) { return b.count - a.count; });

      stage('upscale');
      var s = opt.scale;
      var big = track(new cv.Mat());
      cv.resize(spriteMat, big, new cv.Size(w * s, h * s), 0, 0, cv.INTER_NEAREST); // hard pixel edges
      var preview = new ImageData(new Uint8ClampedArray(big.data), w * s, h * s);

      return {
        w: w, h: h, scale: s,
        sprite: sprite, preview: preview, palette: uniq,
        compactness: compactness,
        settings: { spriteWidth: opt.spriteWidth, paletteSize: opt.paletteSize, smoothing: opt.smoothing,
                    kmeans: { attempts: KMEANS.attempts, maxIter: KMEANS.maxIter, eps: KMEANS.eps, init: KMEANS.init } },
        ms: Math.round((root.performance || Date).now() - t0)
      };
    } finally {
      for (var m = 0; m < mats.length; m++) if (!mats[m].isDeleted()) mats[m].delete();
    }
  }

  root.pixelate = pixelate;
  root.pixelate.normalizeSettings = normalizeSettings;
  root.pixelate.KMEANS = KMEANS;
})(typeof self !== 'undefined' ? self : this);
