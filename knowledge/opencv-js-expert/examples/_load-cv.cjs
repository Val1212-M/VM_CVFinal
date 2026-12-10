// Shared loader for running these examples in Node (the app itself loads OpenCV in a Web Worker with importScripts).
// OpenCV.js 4.13.0 is not published on npm; 4.12.0 (same JS API) is used for the runs:
//   npm i @techstark/opencv-js@4.12.0-release.1
// Same readiness logic as knowledge/opencv-js-expert/docs/01-loading-opencv-js.md.
// GOTCHA (found while running these examples): the Emscripten Module object has its own `then` method.
// Returning or resolving it from an async function makes the Promise adopt it, which never settles.
// So the helper resolves to a wrapper object { cv } instead of the module itself.
module.exports = async function getCv() {
  let m = require('@techstark/opencv-js');
  if (m instanceof Promise) m = await m;
  if (!m.Mat) await new Promise((res) => { m.onRuntimeInitialized = () => res(); });
  return { cv: m };
};
