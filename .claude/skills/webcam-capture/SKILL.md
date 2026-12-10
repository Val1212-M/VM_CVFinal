---
name: webcam-capture
description: "Capturing a single photo from the webcam in the browser for the Pixel-Art Maker: getUserMedia constraints, secure context, permission and error states, mirrored preview, frame grab to ImageData, stopping tracks, upload fallback. Use when building or designing the camera feature."
---

# Webcam capture

1. Only after a user click: `navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })`.
2. `video.srcObject = stream; await video.play();` The preview may be mirrored with CSS (`transform: scaleX(-1)`).
   **The captured frame is not mirrored** unless the user toggles it (say which in the UI).
3. Capture: draw the video to a canvas scaled to ≤ 1024 px on the long side, then `getImageData` → send to the worker
   like an upload. Optionally a 3-2-1 countdown.
4. Stop: `stream.getTracks().forEach(t => t.stop())` when the panel closes, after capture, and on `pagehide`.
5. Errors → friendly states:
   - `NotAllowedError`: "Camera access was blocked. You can allow it in the address bar, or upload a photo."
   - `NotFoundError`: "No camera found." → upload.
   - `NotReadableError`: "The camera is in use by another app."
   - Insecure context: getUserMedia is undefined → hide the camera button (Netlify is HTTPS; localhost is OK).
6. `Permissions-Policy: camera=(self)` is set by deploy. Never record audio.
7. OpenCV's `cv.VideoCapture` exists, but it is unnecessary for single-frame capture.

---
_Preloaded by: `opencv-js-expert`, `ux-designer-apple-hig`, `web-app-engineer`, `security-privacy-reviewer`._
