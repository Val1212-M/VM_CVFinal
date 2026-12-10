// Example 3: proves the documented constraints of medianBlur, bilateralFilter and kmeans.
const assert = require('node:assert/strict');
const getCv = require('./_load-cv.cjs');

(async () => {
  const { cv } = await getCv();
  const free = (...m) => m.forEach((x) => x.delete());

  // medianBlur: "highly effective against salt-and-pepper noise"; output is always an existing pixel value.
  const gray = new cv.Mat(9, 9, cv.CV_8UC3, new cv.Scalar(100, 100, 100));
  gray.data.set([255, 255, 255], (4 * 9 + 4) * 3);                 // one white "salt" pixel in the middle
  const med = new cv.Mat(); cv.medianBlur(gray, med, 3);
  assert.equal(med.data[(4 * 9 + 4) * 3], 100, 'salt pixel removed');
  // ksize "must be odd and greater than 1"
  assert.throws(() => cv.medianBlur(gray, med, 4));

  // bilateralFilter: "source 8-bit or floating-point, 1-channel or 3-channel image"
  const rgba = new cv.Mat(9, 9, cv.CV_8UC4, new cv.Scalar(0, 0, 0, 255));
  const out = new cv.Mat();
  assert.throws(() => cv.bilateralFilter(rgba, out, 5, 60, 60), 'RGBA rejected');
  cv.bilateralFilter(gray, out, 5, 60, 60);                        // RGB accepted
  assert.equal(out.type(), cv.CV_8UC3);

  // kmeans on 3 known colors recovers them (KMEANS_PP_CENTERS, eps+iter criteria).
  const truth = [[255, 0, 0], [0, 255, 0], [0, 0, 255]], N = 300;
  const samples = new cv.Mat(N, 3, cv.CV_32F);
  for (let i = 0; i < N; i++) samples.data32F.set(truth[i % 3].map((v) => v + ((i * 7) % 5) - 2), i * 3);
  const labels = new cv.Mat(), centers = new cv.Mat();
  const crit = new cv.TermCriteria(cv.TermCriteria_MAX_ITER + cv.TermCriteria_EPS, 20, 1.0);
  const compactness = cv.kmeans(samples, 3, labels, crit, 3, cv.KMEANS_PP_CENTERS, centers);
  assert.equal(centers.rows, 3); assert.equal(centers.cols, 3); assert.equal(labels.rows, N);
  const found = [0, 1, 2].map((j) => Array.from(centers.data32F.slice(j * 3, j * 3 + 3), Math.round).join(','));
  for (const t of truth) assert.ok(found.includes(t.join(',')), `center ${t} found in ${found}`);
  assert.ok(compactness < N * 10, `compactness ${compactness}`);
  assert.equal(typeof new cv.Mat().reshape, 'undefined', 'no Mat.reshape in OpenCV.js');
  free(gray, med, rgba, out, samples, labels, centers);
  console.log('03 OK: median removes salt, even ksize throws, bilateral rejects RGBA, kmeans recovers 3 centers,',
              'compactness', compactness.toFixed(1));
})();
