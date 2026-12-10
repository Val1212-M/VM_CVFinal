# Webcam capture with getUserMedia

**Source:** MDN, `MediaDevices.getUserMedia()`: https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia
(retrieved 2026-12-10). Policy: MDN `Permissions-Policy: camera`: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Permissions-Policy/camera

## Facts
- **Secure context only** (HTTPS; `localhost` counts for development).
- "Prompts the user for permission to use a media input which produces a `MediaStream`."
- Rejects with `NotAllowedError` (denied, or blocked by policy) or `NotFoundError` (no matching device). Other
  errors: `NotReadableError` (hardware or OS problem), `OverconstrainedError`, `AbortError`, `InvalidStateError`
  (document not fully active), `SecurityError`.
- "It's possible for the returned promise to **neither resolve nor reject**, as the user is not required to make a
  choice at all and may ignore the request."
- `constraints` = `{ video, audio }`. Each is a boolean or a `MediaTrackConstraints` object. Both default to `false`.
- With a Permissions-Policy that blocks `camera`, "getUserMedia() calls will return a Promise that rejects with a
  NotAllowedError". The default allowlist is `self`.

## Our capture recipe
```js
const stream = await navigator.mediaDevices.getUserMedia({
  video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
video.srcObject = stream; await video.play();
// capture one frame (CSS mirrors the preview only; the captured frame is NOT mirrored)
const c = new OffscreenCanvas(video.videoWidth, video.videoHeight);
c.getContext('2d').drawImage(video, 0, 0);
const imageData = c.getContext('2d').getImageData(0, 0, c.width, c.height);
stream.getTracks().forEach((t) => t.stop());   // release the camera (the indicator light turns off)
```
- Ask only when the user presses "Take Photo" (Wren's flow). Show the "Allow camera access" hint while the promise is pending.
- Map errors: `NotAllowedError` → "Camera access is off…"; `NotFoundError` → "No camera found. Upload a photo instead.";
  `NotReadableError` → "The camera is in use by another app."
- Tested in `examples/02-webcam-capture.mjs` with Chromium's fake camera.
