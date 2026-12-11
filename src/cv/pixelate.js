/* Bead-pattern pipeline (owner: Iris, opencv-js-expert). Contract: pipeline-output v2 (docs/team/contracts.md),
 * a strict superset of v1 (pixel-art-pipeline skill).
 *
 * Classic, worker-safe script: no DOM, no cv.imread/imshow, no ES export. It attaches `self.pixelate`.
 * Loaded by src/worker/cv-worker.js via importScripts() after OpenCV.js is ready.
 *
 * Steps (OpenCV 4.13 docs):
 *   1 matFromImageData -> cvtColor(RGBA2RGB) -> resize(INTER_AREA) to the board width in beads
 *   2 filtering: optional medianBlur(3) | bilateralFilter(5, 60, 60) so single noisy pixels don't become stray beads
 *   3 color segmentation: pack N x 3 CV_32F (no Mat.reshape in OpenCV.js) -> kmeans(K, KMEANS_PP_CENTERS) -> label map;
 *     centers closer than ΔE 3 (CIE76) are merged so one real color never shows up as two bead colors
 *   4 contours: per color mask -> findContours(RETR_CCOMP) -> count regions, boundingRect + countNonZero measure them,
 *     regions of 1-2 beads are "tiny"; optional merge into the neighbouring color they touch most
 *   5 histogram: calcHist on the label map = beads per color (the shopping list)
 *   6 paint centers -> sprite; resize(INTER_NEAREST) -> preview; pattern = nearest upscale + grid (line)
 *     + region outlines (drawContours) + tiny-region boxes (rectangle)
 *   7 copy every output out of the Wasm heap -> delete every Mat / MatVector.
 * Docs: https://docs.opencv.org/4.13.0/da/d54/group__imgproc__transform.html (resize, INTER_AREA / INTER_NEAREST)
 *       https://docs.opencv.org/4.13.0/dd/d6a/tutorial_js_filtering.html (medianBlur, bilateralFilter)
 *       https://docs.opencv.org/4.13.0/d5/d38/group__core__cluster.html (kmeans)
 *       https://docs.opencv.org/4.13.0/d5/daa/tutorial_js_contours_begin.html (findContours, drawContours)
 *       https://docs.opencv.org/4.13.0/d3/d05/tutorial_py_table_of_contents_contours.html (hierarchy, RETR_CCOMP)
 *       https://docs.opencv.org/4.13.0/d7/d32/tutorial_js_histogram_begins.html (calcHist)
 *       https://docs.opencv.org/4.13.0/de/d06/tutorial_js_basic_ops.html (Mat / delete)
 */
(function (root) {
  'use strict';

  var SPRITE_WIDTHS = [29, 32, 58, 64, 128];   // 29 = one small pegboard, 58 = 2 x 2 small boards
  var PALETTE_SIZES = [8, 12, 16];
  var SMOOTHING = ['none', 'median', 'bilateral'];
  var KMEANS = { attempts: 3, maxIter: 20, eps: 1.0, init: 'pp' };
  var TINY_MAX = 2;                            // regions of 1-2 beads are hard to place with tweezers
  var MAX_TINY_LIST = 500;
  var PATTERN_MAX_W = 1024, PATTERN_MAX_PIXELS = 2.5e6;
  var SIMILAR_DE = 3;                          // CIE76 ΔE: centers closer than this look like one bead color (JND ≈ 2.3)

  function clamp255(v) { return v < 0 ? 0 : v > 255 ? 255 : Math.round(v); }
  function hex2(v) { return (v < 16 ? '0' : '') + v.toString(16); }
  function hexOf(c) { return '#' + hex2(c[0]) + hex2(c[1]) + hex2(c[2]); }
  function dist2(a, b) { var r = a[0] - b[0], g = a[1] - b[1], bl = a[2] - b[2]; return r * r + g * g + bl * bl; }
  /** sRGB (0-255) -> CIE L*a*b* (D65). Formulas: CIE 15 / IEC 61966-2-1 (sRGB transfer function). */
  function toLab(c) {
    function lin(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    var R = lin(c[0]), G = lin(c[1]), B = lin(c[2]);
    var X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B,
        Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
    function f(t) { return t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116; }
    return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
  }
  function deltaE(a, b) { var p = toLab(a), q = toLab(b); return Math.sqrt(dist2(p, q)); }

  /**
   * Merge k-means centers that are closer than SIMILAR_DE (pixel-weighted mean). k-means always hands out K clusters;
   * when the picture has fewer real colors (noise, flat art) it splits one color into shades nobody can tell apart,
   * which would put two "different" bead colors on the shopping list. Found by the evaluation (docs/evaluation.md).
   * @returns {{map:number[], colors:number[][], merged:number}} map[old] = new index
   */
  function mergeSimilarColors(colors, counts) {
    var groups = colors.map(function (c, i) { return { c: c.slice(), n: counts[i], members: [i] }; });
    var merged = 0;
    for (;;) {
      var bi = -1, bj = -1, best = SIMILAR_DE;
      for (var i = 0; i < groups.length; i++) for (var j = i + 1; j < groups.length; j++) {
        var d = deltaE(groups[i].c, groups[j].c);
        if (d < best) { best = d; bi = i; bj = j; }
      }
      if (bi < 0) break;
      var A = groups[bi], Bg = groups[bj], n = A.n + Bg.n || 1;
      A.c = [0, 1, 2].map(function (k) { return clamp255((A.c[k] * A.n + Bg.c[k] * Bg.n) / n); });
      A.n += Bg.n; A.members = A.members.concat(Bg.members);
      groups.splice(bj, 1);
      merged++;
    }
    var map = new Array(colors.length);
    groups.forEach(function (g, gi) { g.members.forEach(function (m) { map[m] = gi; }); });
    return { map: map, colors: groups.map(function (g) { return g.c; }), merged: merged };
  }

  function normalizeSettings(s) {
    s = s || {};
    var spriteWidth = Number(s.spriteWidth) || 64;
    var paletteSize = Number(s.paletteSize) || 12;
    var smoothing = s.smoothing || 'median';
    if (SPRITE_WIDTHS.indexOf(spriteWidth) < 0) throw new RangeError('spriteWidth must be 29, 32, 58, 64 or 128');
    if (PALETTE_SIZES.indexOf(paletteSize) < 0) throw new RangeError('paletteSize must be 8, 12 or 16');
    if (SMOOTHING.indexOf(smoothing) < 0) throw new RangeError('smoothing must be none, median or bilateral');
    var scale = Math.floor(Number(s.scale)) || Math.max(1, Math.floor(512 / spriteWidth));
    scale = Math.max(1, Math.min(32, scale));
    var seed = Number.isInteger(s.seed) ? s.seed : null;
    return { spriteWidth: spriteWidth, paletteSize: paletteSize, smoothing: smoothing, scale: scale,
             mergeTiny: s.mergeTiny === true, mergeSimilar: s.mergeSimilar !== false, pattern: s.pattern !== false, seed: seed };
  }

  /**
   * Find the separate regions of every color in the label map with cv.findContours.
   * RETR_CCOMP puts the outer boundary of every connected component at the top level (parent === -1), including
   * components that sit inside a hole of another component, so counting top-level contours counts components
   * (8-connected, as findContours traces them).
   * @returns {Array<Array<{x,y,w,h,beads:number|null}>>} regions per color index; beads is measured for small boxes
   */
  function findRegions(cv, lab, w, h, U) {
    var out = [];
    var mask = new cv.Mat(h, w, cv.CV_8UC1);
    var contours = new cv.MatVector();
    var hier = new cv.Mat();
    try {
      for (var c = 0; c < U; c++) {
        var md = mask.data;                                  // re-read the view: the heap may have grown
        var any = false;
        for (var i = 0; i < md.length; i++) { var on = lab[i] === c; md[i] = on ? 255 : 0; if (on) any = true; }
        var list = [];
        out.push(list);
        if (!any) continue;
        cv.findContours(mask, contours, hier, cv.RETR_CCOMP, cv.CHAIN_APPROX_SIMPLE);
        for (var k = 0; k < contours.size(); k++) {
          // re-read hier.data32S every time: get()/boundingRect() allocate and may detach an older view
          if (hier.data32S[k * 4 + 3] !== -1) continue;      // a hole boundary, not a region
          var cnt = contours.get(k);
          var r = cv.boundingRect(cnt);
          cnt.delete();
          var beads = null;
          if (r.width <= TINY_MAX && r.height <= TINY_MAX) {
            // Inside a box of at most 2 x 2 every pixel of this color touches the region (8-connectivity),
            // so countNonZero on the ROI is the exact bead count of the region.
            var roi = mask.roi(r);
            beads = cv.countNonZero(roi);
            roi.delete();
          }
          list.push({ x: r.x, y: r.y, w: r.width, h: r.height, beads: beads });
        }
      }
    } finally {
      mask.delete(); contours.delete(); hier.delete();
    }
    return out;
  }

  function isTiny(r) { return r.beads !== null && r.beads <= TINY_MAX; }

  /** Recolor every tiny region with the neighbouring color it shares the most 8-neighbour contacts with. */
  function mergeTinyRegions(lab, w, h, regions, colors) {
    var merged = 0;
    for (var c = 0; c < regions.length; c++) {
      for (var q = 0; q < regions[c].length; q++) {
        var r = regions[c][q];
        if (!isTiny(r)) continue;
        var px = [];
        for (var y = r.y; y < r.y + r.h; y++) for (var x = r.x; x < r.x + r.w; x++) if (lab[y * w + x] === c) px.push(y * w + x);
        if (px.length !== r.beads) continue;                 // changed by an earlier merge: skip, re-measured later
        var votes = {};
        for (var p = 0; p < px.length; p++) {
          var py = (px[p] / w) | 0, pxx = px[p] % w;
          for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
            var ny = py + dy, nx = pxx + dx;
            if ((dx || dy) && ny >= 0 && ny < h && nx >= 0 && nx < w) {
              var l = lab[ny * w + nx];
              if (l !== c) votes[l] = (votes[l] || 0) + 1;
            }
          }
        }
        var best = -1, bestVotes = 0;
        for (var key in votes) {
          var n = votes[key], lk = Number(key);
          if (n > bestVotes || (n === bestVotes && best >= 0 && dist2(colors[lk], colors[c]) < dist2(colors[best], colors[c]))) {
            best = lk; bestVotes = n;
          }
        }
        if (best < 0) continue;                              // no neighbour (the whole image is this region)
        for (p = 0; p < px.length; p++) lab[px[p]] = best;
        merged++;
      }
    }
    return merged;
  }

  /**
   * @param {object} cv        ready OpenCV.js module (never return/resolve it: the Module is a thenable)
   * @param {ImageData|{data:Uint8ClampedArray,width:number,height:number}} imageData RGBA input (<= 1024 px long side)
   * @param {{spriteWidth:number,paletteSize:number,smoothing:string,scale?:number,mergeTiny?:boolean,pattern?:boolean,seed?:number}} settings
   * @param {(stage:string)=>void} [onStage] optional progress callback
   * @returns pipeline-output v2 object (ImageData outputs are copies, safe after delete())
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
      if (opt.seed !== null && typeof cv.setRNGSeed === 'function') cv.setRNGSeed(opt.seed);
      var compactness = cv.kmeans(samples, K, labels, criteria, KMEANS.attempts, PP, centers);

      // Re-read the heap views after kmeans: allocations may have grown (and detached) Wasm memory.
      // Two centers can round to the same 8-bit color: give them one label so every color is unique.
      var Lk = labels.data32S, C = centers.data32F;
      var canon = new Array(K), colors = [], hexIndex = {};
      for (var j = 0; j < K; j++) {
        var rgbJ = [clamp255(C[j * 3]), clamp255(C[j * 3 + 1]), clamp255(C[j * 3 + 2])];
        var hx = hexOf(rgbJ);
        if (hexIndex[hx] === undefined) { hexIndex[hx] = colors.length; colors.push(rgbJ); }
        canon[j] = hexIndex[hx];
      }
      var lab = new Uint8Array(N);                                         // JS-owned label map (survives heap growth)
      for (i = 0; i < N; i++) lab[i] = canon[Lk[i]];
      var similarMerged = 0;
      if (opt.mergeSimilar && colors.length > 1) {
        var pre = new Array(colors.length);
        for (j = 0; j < colors.length; j++) pre[j] = 0;
        for (i = 0; i < N; i++) pre[lab[i]]++;
        var ms = mergeSimilarColors(colors, pre);
        if (ms.merged) {
          for (i = 0; i < N; i++) lab[i] = ms.map[lab[i]];
          colors = ms.colors; similarMerged = ms.merged;
          // keep colors unique by hex even if a rounded mean lands on another color's hex
          var seenHex = {}, remap = new Array(colors.length), uniqColors = [];
          for (j = 0; j < colors.length; j++) {
            var hj = hexOf(colors[j]);
            if (seenHex[hj] === undefined) { seenHex[hj] = uniqColors.length; uniqColors.push(colors[j]); }
            remap[j] = seenHex[hj];
          }
          if (uniqColors.length !== colors.length) { for (i = 0; i < N; i++) lab[i] = remap[lab[i]]; colors = uniqColors; }
        }
      }
      var U = colors.length;

      // Contours: separate regions per color; optionally merge the tiny ones, then measure again.
      stage('regions');
      var regions = findRegions(cv, lab, w, h, U);
      var merged = 0;
      if (opt.mergeTiny) {
        for (var pass = 0; pass < 3; pass++) {
          var m = mergeTinyRegions(lab, w, h, regions, colors);
          merged += m;
          regions = findRegions(cv, lab, w, h, U);
          if (!m) break;
        }
      }

      // Histogram: beads per color = calcHist of the label map with one bin per color.
      var labelMat = track(new cv.Mat(h, w, cv.CV_8UC1));
      labelMat.data.set(lab);
      var labelVec = track(new cv.MatVector());
      labelVec.push_back(labelMat);
      var hist = track(new cv.Mat());
      var noMask = track(new cv.Mat());
      cv.calcHist(labelVec, [0], noMask, hist, [U], [0, U], false);
      var hd = hist.data32F, counts = new Array(U);
      for (j = 0; j < U; j++) counts[j] = Math.round(hd[j]);

      stage('paint');
      var spriteMat = track(new cv.Mat(h, w, cv.CV_8UC4));
      var o = spriteMat.data;
      for (i = 0; i < N; i++) {
        var c = colors[lab[i]];
        o[i * 4] = c[0]; o[i * 4 + 1] = c[1]; o[i * 4 + 2] = c[2]; o[i * 4 + 3] = 255;
      }
      var sprite = new ImageData(new Uint8ClampedArray(spriteMat.data), w, h);   // copy out before delete

      var palette = [], totalRegions = 0, totalTiny = 0, tinyList = [];
      for (j = 0; j < U; j++) {
        if (counts[j] === 0) continue;                                    // empty cluster or merged away
        var tiny = 0;
        for (var q = 0; q < regions[j].length; q++) {
          var rg = regions[j][q];
          if (isTiny(rg)) {
            tiny++;
            if (tinyList.length < MAX_TINY_LIST) tinyList.push({ hex: hexOf(colors[j]), x: rg.x, y: rg.y, w: rg.w, h: rg.h, beads: rg.beads });
          }
        }
        totalRegions += regions[j].length; totalTiny += tiny;
        palette.push({ hex: hexOf(colors[j]), r: colors[j][0], g: colors[j][1], b: colors[j][2], count: counts[j],
                       regions: regions[j].length, tiny: tiny });
      }
      palette.sort(function (a, b) { return b.count - a.count; });

      stage('upscale');
      var s = opt.scale;
      var big = track(new cv.Mat());
      cv.resize(spriteMat, big, new cv.Size(w * s, h * s), 0, 0, cv.INTER_NEAREST); // hard pixel edges
      var preview = new ImageData(new Uint8ClampedArray(big.data), w * s, h * s);

      var pattern = null, cell = 0;
      if (opt.pattern) {
        cell = Math.max(1, Math.min(Math.floor(PATTERN_MAX_W / w), Math.floor(Math.sqrt(PATTERN_MAX_PIXELS / N))));
        pattern = renderPattern(cv, track, spriteMat, lab, w, h, U, cell, tinyList);
      }

      return {
        w: w, h: h, scale: s,
        sprite: sprite, preview: preview, palette: palette,
        compactness: compactness,
        settings: { spriteWidth: opt.spriteWidth, paletteSize: opt.paletteSize, smoothing: opt.smoothing, mergeTiny: opt.mergeTiny,
                    mergeSimilar: opt.mergeSimilar, similarDeltaE: SIMILAR_DE,
                    kmeans: { attempts: KMEANS.attempts, maxIter: KMEANS.maxIter, eps: KMEANS.eps, init: KMEANS.init } },
        pipelineVersion: 2,
        regions: { total: totalRegions, tiny: totalTiny, merged: merged, tinyMax: TINY_MAX },
        similarMerged: similarMerged,
        tinyRegions: tinyList,
        pattern: pattern, cell: cell,
        ms: Math.round((root.performance || Date).now() - t0)
      };
    } finally {
      for (var mi = 0; mi < mats.length; mi++) if (!mats[mi].isDeleted()) mats[mi].delete();
    }
  }

  /** Printable pattern: every bead becomes a cell; grid every bead (bold every 10); region outlines; tiny boxes. */
  function renderPattern(cv, track, spriteMat, lab, w, h, U, cell, tinyList) {
    var W = w * cell, H = h * cell;
    var pat = track(new cv.Mat());
    cv.resize(spriteMat, pat, new cv.Size(W, H), 0, 0, cv.INTER_NEAREST);
    if (cell >= 4) {
      var thin = new cv.Scalar(150, 150, 150, 255), bold = new cv.Scalar(70, 70, 70, 255);
      for (var x = 0; x <= w; x++) {
        var X = Math.min(W - 1, x * cell);
        cv.line(pat, new cv.Point(X, 0), new cv.Point(X, H - 1), x % 10 === 0 ? bold : thin, 1, cv.LINE_8);
      }
      for (var y = 0; y <= h; y++) {
        var Y = Math.min(H - 1, y * cell);
        cv.line(pat, new cv.Point(0, Y), new cv.Point(W - 1, Y), y % 10 === 0 ? bold : thin, 1, cv.LINE_8);
      }
    }
    // Pegboard seams: a small square pegboard is 29 x 29 beads, so 29 and 58 bead patterns show where boards meet.
    if (w % 29 === 0 && cell >= 4) {
      var seam = new cv.Scalar(0, 0, 0, 255);
      for (var bx = 29; bx < w; bx += 29) cv.line(pat, new cv.Point(bx * cell, 0), new cv.Point(bx * cell, H - 1), seam, 3, cv.LINE_8);
      for (var by = 29; by < h; by += 29) cv.line(pat, new cv.Point(0, by * cell), new cv.Point(W - 1, by * cell), seam, 3, cv.LINE_8);
    }
    // Region outlines: contours of each color's mask at pattern scale (nearest upscaling keeps the topology).
    var mask = track(new cv.Mat(h, w, cv.CV_8UC1));
    var maskBig = track(new cv.Mat());
    var outline = new cv.Scalar(17, 17, 17, 255);
    var thickness = cell >= 12 ? 2 : 1;
    for (var c = 0; c < U; c++) {
      var md = mask.data, any = false;
      for (var i = 0; i < md.length; i++) { var on = lab[i] === c; md[i] = on ? 255 : 0; if (on) any = true; }
      if (!any) continue;
      cv.resize(mask, maskBig, new cv.Size(W, H), 0, 0, cv.INTER_NEAREST);
      var contours = new cv.MatVector(), hier = new cv.Mat();
      try {
        cv.findContours(maskBig, contours, hier, cv.RETR_CCOMP, cv.CHAIN_APPROX_SIMPLE);
        cv.drawContours(pat, contours, -1, outline, thickness, cv.LINE_8);
      } finally { contours.delete(); hier.delete(); }
    }
    // Tiny regions: a magenta box so they are easy to find on the printout.
    var tinyColor = new cv.Scalar(214, 0, 122, 255), pad = Math.max(2, Math.round(cell / 4));
    for (var t = 0; t < tinyList.length; t++) {
      var r = tinyList[t];
      cv.rectangle(pat, new cv.Point(Math.max(0, r.x * cell - pad), Math.max(0, r.y * cell - pad)),
        new cv.Point(Math.min(W - 1, (r.x + r.w) * cell + pad - 1), Math.min(H - 1, (r.y + r.h) * cell + pad - 1)),
        tinyColor, 2, cv.LINE_8);
    }
    return new ImageData(new Uint8ClampedArray(pat.data), W, H);
  }

  root.pixelate = pixelate;
  root.pixelate.normalizeSettings = normalizeSettings;
  root.pixelate.KMEANS = KMEANS;
  root.pixelate.SPRITE_WIDTHS = SPRITE_WIDTHS;
  root.pixelate.TINY_MAX = TINY_MAX;
  root.pixelate.SIMILAR_DE = SIMILAR_DE;
  root.pixelate.deltaE = deltaE;
})(typeof self !== 'undefined' ? self : this);
