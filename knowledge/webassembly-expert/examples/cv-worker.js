// Example 1a: classic Web Worker that loads OpenCV.js with importScripts and answers jobs.
// MDN: classic workers can call importScripts(); the DOM is not available in a worker.
/* global importScripts, cv */
importScripts('/vendor/opencv.js');

async function getCv() {
  let m = self.cv;
  if (m instanceof Promise) m = await m;
  if (!m.Mat) await new Promise((r) => { m.onRuntimeInitialized = () => r(); });
  return { cv: m };                              // never return the thenable Module itself
}
const ready = getCv();
ready.then(({ cv }) => self.postMessage({ type: 'ready', version: cv.getBuildInformation().match(/OpenCV (\d+\.\d+\.\d+)/)[1] }))
     .catch((e) => self.postMessage({ type: 'fatal', error: String(e) }));

self.onmessage = async (e) => {
  const { type, id, width, height, buffer, k } = e.data;
  if (type === 'hang') { for (;;) {} }           // simulates a runaway job, for the watchdog test
  if (type !== 'pixelate') return;
  const { cv } = await ready;
  const mats = []; const track = (m) => (mats.push(m), m);
  try {
    const src = track(cv.matFromImageData({ data: new Uint8ClampedArray(buffer), width, height }));
    const rgb = track(new cv.Mat()); cv.cvtColor(src, rgb, cv.COLOR_RGBA2RGB);
    const small = track(new cv.Mat()); cv.resize(rgb, small, new cv.Size(16, 16), 0, 0, cv.INTER_AREA);
    const N = 256, samples = track(new cv.Mat(N, 3, cv.CV_32F));
    { const s = samples.data32F, p = small.data; for (let i = 0; i < N * 3; i++) s[i] = p[i]; }
    const labels = track(new cv.Mat()), centers = track(new cv.Mat());
    cv.kmeans(samples, k, labels, new cv.TermCriteria(cv.TermCriteria_MAX_ITER + cv.TermCriteria_EPS, 20, 1), 3,
              cv.KMEANS_PP_CENTERS, centers);
    const out = new Float32Array(centers.data32F);           // copy out of the Wasm heap, then transfer the copy
    self.postMessage({ type: 'result', id, centers: out }, [out.buffer]);
  } catch (err) {
    const msg = typeof err === 'number' ? cv.exceptionFromPtr(err).msg : String(err?.message ?? err);
    self.postMessage({ type: 'error', id, error: msg });
  } finally { for (const m of mats) if (!m.isDeleted()) m.delete(); }
};
