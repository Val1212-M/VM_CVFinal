// Example 1: every cv.Mat is tracked and deleted in finally, and results are copied out of the Wasm heap first.
// Source rules: "Don't forget to delete cv.Mat when you don't want to use it any more." (OpenCV.js Basic Operations)
const assert = require('node:assert/strict');
const getCv = require('./_load-cv.cjs');

function withMats(cv, fn) {
  const mats = [];
  const track = (m) => (mats.push(m), m);
  try {
    return fn(track);
  } finally {
    for (const m of mats) if (!m.isDeleted()) m.delete();
  }
}

(async () => {
  const { cv } = await getCv();
  let leaked;
  const copy = withMats(cv, (track) => {
    const a = track(cv.matFromArray(2, 2, cv.CV_8UC1, [1, 2, 3, 4]));
    const b = track(new cv.Mat());
    a.convertTo(b, cv.CV_32F, 0.5);               // depth changes, channels stay 1
    leaked = [a, b];
    return Float32Array.from(b.data32F);          // copy OUT before the finally block deletes b
  });
  assert.deepEqual([...copy], [0.5, 1, 1.5, 2]);
  assert.ok(leaked.every((m) => m.isDeleted()), 'all Mats deleted');

  // MatVector.get() returns a NEW handle that must be deleted too.
  withMats(cv, (track) => {
    const rgba = track(new cv.Mat(1, 1, cv.CV_8UC4, new cv.Scalar(10, 20, 30, 255)));
    const planes = new cv.MatVector();
    try {
      cv.split(rgba, planes);
      const r = track(planes.get(0));
      assert.equal(r.data[0], 10);
      assert.equal(planes.size(), 4);
    } finally { planes.delete(); }
  });

  // Even if the pipeline throws, the finally block still frees everything.
  let tracked;
  assert.throws(() => withMats(cv, (track) => {
    tracked = track(new cv.Mat(4, 4, cv.CV_8UC4));
    const dst = track(new cv.Mat());
    cv.bilateralFilter(tracked, dst, 5, 50, 50);   // RGBA is not allowed → throws
  }));
  assert.ok(tracked.isDeleted());
  console.log('01 OK: copy-out-then-delete, MatVector.get cleanup, cleanup on throw');
})();
