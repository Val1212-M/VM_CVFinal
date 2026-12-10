# Permissions-Policy (camera) and other response headers

**Sources (MDN, retrieved 2026-12-10)**
- `Permissions-Policy: camera`: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Permissions-Policy/camera
- `X-Content-Type-Options`: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Content-Type-Options
- `getUserMedia()`: https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia

## Permissions-Policy: camera (marked experimental on MDN)
- "Controls whether the current document is allowed to use video input devices." If blocked,
  `getUserMedia()` "will return a Promise that rejects with a `NotAllowedError`".
- Syntax `Permissions-Policy: camera=<allowlist>`. **Default allowlist: `self`.**
- Ours: `Permissions-Policy: camera=(self), microphone=(), geolocation=(), payment=(), usb=()`. Camera for our
  own origin only (and no iframes); everything we don't use is turned off.

## X-Content-Type-Options: nosniff
- "The MIME types advertised in the Content-Type headers should be respected and not changed."
- **Request blocking**: for script or style destinations, "the browser blocks the response if the MIME type doesn't
  match". So `opencv.js` and worker scripts **must** be served as `text/javascript` (Netlify does this for `.js`).
- For other types, sniffing is disabled and the declared type is used as is.

## Other headers for this app
| Header | Value | Why |
|---|---|---|
| `Referrer-Policy` | `no-referrer` | the app links nowhere that needs it |
| `Cross-Origin-Opener-Policy` | `same-origin` | isolates the window. **COEP is NOT set** unless we switch to a threaded OpenCV build |
| `X-Frame-Options` | `DENY` | legacy duplicate of `frame-ancestors 'none'` |

## getUserMedia security facts
- Secure context only; the promise may never settle. The camera indicator stays on until **all tracks are stopped**:
  review that `track.stop()` runs on close, on navigation (`pagehide`) and after capture.
