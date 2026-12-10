// Example 2: the full pixel-art pipeline (INTER_AREA → kmeans PP → paint → INTER_NEAREST) with invariant checks.
// Docs: resize (Geometric Transformations), kmeans/TermCriteria (core clustering), Mat data views (Basic Operations).
const assert = require('node:assert/strict');
const getCv = require('./_load-cv.cjs');

function pixelate(cv, imageData, { spriteWidth = 64, k = 12, smoothing = 'median', scale = 8 } = {}) {
  const mats = []; const track = (m) => (mats.push(m), m);
  try {
    const src = track(cv.matFromImageData(imageData));                       // CV_8UC4
    const rgb = track(new cv.Mat()); cv.cvtColor(src, rgb, cv.COLOR_RGBA2RGB);
    const w = spriteWidth, h = Math.max(1, Math.round(rgb.rows * w / rgb.cols));
    let small = track(new cv.Mat()); cv.resize(rgb, small, new cv.Size(w, h), 0, 0, cv.INTER_AREA);
    if (smoothing === 'median') { const t = track(new cv.Mat()); cv.medianBlur(small, t, 3); small = t; }
    if (smoothing === 'bilateral') { const t = track(new cv.Mat()); cv.bilateralFilter(small, t, 5, 60, 60); small = t; }

    const N = w * h;                                                          // no Mat.reshape in OpenCV.js
    const samples = track(new cv.Mat(N, 3, cv.CV_32F));
    { const s = samples.data32F, p = small.data; for (let i = 0; i < N * 3; i++) s[i] = p[i]; }

    const K = Math.min(k, N);
    const labels = track(new cv.Mat()), centers = track(new cv.Mat());
    const T_ITER = cv.TermCriteria_MAX_ITER ?? cv.TermCriteria_COUNT ?? 1;
    const T_EPS = cv.TermCriteria_EPS ?? 2;
    const compactness = cv.kmeans(samples, K, labels, new cv.TermCriteria(T_ITER + T_EPS, 20, 1.0), 3,
                                  cv.KMEANS_PP_CENTERS ?? 2, centers);

    const L = labels.data32S, C = centers.data32F;                            // re-read views after kmeans
    const sprite = track(new cv.Mat(h, w, cv.CV_8UC4)); const o = sprite.data;
    const counts = new Array(K).fill(0);
    for (let i = 0; i < N; i++) {
      const c = L[i] * 3; counts[L[i]]++;
      o[i * 4] = Math.round(C[c]); o[i * 4 + 1] = Math.round(C[c + 1]); o[i * 4 + 2] = Math.round(C[c + 2]); o[i * 4 + 3] = 255;
    }
    const palette = [];
    for (let j = 0; j < K; j++) if (counts[j] > 0) {
      const [r, g, b] = [C[j * 3], C[j * 3 + 1], C[j * 3 + 2]].map((v) => Math.max(0, Math.min(255, Math.round(v))));
      palette.push({ hex: '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join(''), count: counts[j] });
    }
    palette.sort((a, b) => b.count - a.count);

    const big = track(new cv.Mat());
    cv.resize(sprite, big, new cv.Size(w * scale, h * scale), 0, 0, cv.INTER_NEAREST);
    return { w, h, scale, palette, compactness,
             sprite: { data: new Uint8ClampedArray(sprite.data), width: w, height: h },        // copied out
             preview: { data: new Uint8ClampedArray(big.data), width: w * scale, height: h * scale } };
  } finally { for (const m of mats) if (!m.isDeleted()) m.delete(); }
}

function syntheticPhoto(W, H) {            // smooth gradients + noise = many distinct colors
  const data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, n = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1 * 20;
    data[i] = 255 * x / W + n; data[i + 1] = 255 * y / H + n; data[i + 2] = 128 + 100 * Math.sin(x / 40) + n; data[i + 3] = 255;
  }
  return { data, width: W, height: H };
}

(async () => {
  const { cv } = await getCv();
  const img = syntheticPhoto(640, 480);
  for (const [spriteWidth, k] of [[32, 8], [64, 12], [128, 16]]) {
    const t0 = performance.now();
    const r = pixelate(cv, img, { spriteWidth, k, scale: 4 });
    const ms = (performance.now() - t0).toFixed(0);
    assert.equal(r.w, spriteWidth);
    assert.equal(r.h, Math.round(480 * spriteWidth / 640));                 // aspect ratio kept
    const unique = new Set();
    for (let i = 0; i < r.sprite.data.length; i += 4) unique.add(r.sprite.data.slice(i, i + 3).join(','));
    assert.ok(unique.size <= k, `≤${k} colors, got ${unique.size}`);
    assert.equal(r.palette.reduce((s, p) => s + p.count, 0), r.w * r.h);      // every pixel counted once
    // INTER_NEAREST with an integer scale: each sprite pixel is an exact scale×scale block.
    const P = r.preview, S = r.sprite;
    for (let y = 0; y < P.height; y++) for (let x = 0; x < P.width; x++) {
      const pi = (y * P.width + x) * 4, si = ((y / r.scale | 0) * S.width + (x / r.scale | 0)) * 4;
      if (P.data[pi] !== S.data[si] || P.data[pi + 1] !== S.data[si + 1] || P.data[pi + 2] !== S.data[si + 2]) throw new Error('block mismatch');
    }
    console.log(`02 OK: ${spriteWidth}px K=${k} → ${r.w}x${r.h}, ${unique.size} colors, top ${r.palette[0].hex}, ${ms} ms`);
  }
})();
