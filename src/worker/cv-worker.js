/* OpenCV worker (owner: Otto, webassembly-expert). Contract: worker-protocol v2 (docs/team/contracts.md),
 * additive over v1 (web-worker-protocol skill): settings pass through untouched, the result carries every
 * pipeline-output v2 field and also transfers the pattern buffer.
 * CLASSIC worker on purpose: importScripts() is unavailable in module workers, and opencv.js is a classic script.
 * MDN: https://developer.mozilla.org/en-US/docs/Web/API/WorkerGlobalScope/importScripts
 * The worker's CSP comes from this script's own response (netlify.toml: /src/worker/*), which allows the eval that
 * OpenCV.js Embind needs while the page policy stays strict.
 */
/* global importScripts, pixelate */
'use strict';

var MAX_SIDE = 1024;          // input cap (long side), mirrors cv-client.js; keeps resize + kmeans fast
var cvRef = null;             // boxed module: never resolve a promise with the thenable Emscripten Module

function post(msg, transfer) { self.postMessage(msg, transfer || []); }

function getCv() {
  return new Promise(function (resolve, reject) {
    var m = self.cv;
    if (!m) { reject(new Error('OpenCV.js did not define cv')); return; }
    function done(mod) { resolve({ cv: mod }); }                       // box it: Module has its own then()
    if (typeof m.then === 'function' && !(m.Mat)) {
      // Promise-typed builds: await, then box. Emscripten Module thenables resolve with the module itself.
      if (m instanceof Promise) { m.then(function (x) { done(x); }, reject); return; }
    }
    if (m.Mat) { done(m); return; }
    m.onRuntimeInitialized = function () { done(m); };
  });
}

var ready;
try {
  importScripts('/vendor/opencv-4.13.0.js', '/src/cv/pixelate.js');
  ready = getCv();
} catch (e) {
  ready = Promise.reject(e);
}

ready.then(function (box) {
  cvRef = box.cv;
  var info = '';
  try { info = (cvRef.getBuildInformation().match(/General configuration for OpenCV ([^\s=]+)/) || [])[1] || ''; } catch (e) { /* optional */ }
  post({ type: 'ready', version: info || '4.13.0' });
}, function (err) {
  post({ type: 'fatal', error: 'OpenCV failed to load: ' + String((err && err.message) || err) });
});

function heapBytes() {
  try { return cvRef && cvRef.HEAPU8 ? cvRef.HEAPU8.buffer.byteLength : 0; } catch (e) { return 0; }
}

function readableError(err) {
  if (typeof err === 'number' && cvRef && typeof cvRef.exceptionFromPtr === 'function') {
    try { return 'OpenCV error: ' + cvRef.exceptionFromPtr(err).msg; } catch (e) { /* fall through */ }
  }
  return String((err && err.message) || err);
}

self.onmessage = function (e) {
  var msg = e.data || {};
  var id = msg.id;
  if (msg.type === 'ping') {
    ready.then(function () { post({ type: 'pong', id: id, heapBytes: heapBytes() }); },
               function (err) { post({ type: 'error', id: id, error: readableError(err), code: 'engine' }); });
    return;
  }
  if (msg.type === 'hang') { for (;;) { /* test hook: simulates a runaway job for the watchdog */ } }
  if (msg.type !== 'pixelate') {
    post({ type: 'error', id: id, error: 'Unknown message type: ' + msg.type, code: 'protocol' });
    return;
  }
  ready.then(function () {
    try {
      var img = msg.imageData;
      if (!img || !img.width || !img.height || !img.data) throw new TypeError('No image data received');
      if (Math.max(img.width, img.height) > MAX_SIDE) {
        post({ type: 'error', id: id, error: 'Image is larger than ' + MAX_SIDE + ' px on its long side', code: 'too-large' });
        return;
      }
      var r = pixelate(cvRef, img, msg.settings, function (stage) { post({ type: 'progress', id: id, stage: stage }); });
      var out = { type: 'result', id: id, heapBytes: heapBytes() };
      for (var key in r) if (Object.prototype.hasOwnProperty.call(r, key)) out[key] = r[key];
      out.type = 'result'; out.id = id;                   // the pipeline can never overwrite the envelope
      var transfer = [r.sprite.data.buffer, r.preview.data.buffer];
      if (r.pattern) transfer.push(r.pattern.data.buffer);
      post(out, transfer);
    } catch (err) {
      post({ type: 'error', id: id, error: readableError(err), code: err instanceof RangeError ? 'settings' : 'cv' });
    }
  }, function (err) {
    post({ type: 'error', id: id, error: readableError(err), code: 'engine' });
  });
};
