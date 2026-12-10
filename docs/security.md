# Security and privacy requirements (owner: Vera, security-privacy-reviewer)

Sources: MDN CSP https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy ·
MDN script-src (`'wasm-unsafe-eval'`) https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src ·
MDN Permissions-Policy https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Permissions-Policy

## Privacy promise
Photos never leave the device. No uploads, analytics, fonts, CDNs or other third-party requests. The only network
requests are same-origin static files (HTML, CSS, JS, `vendor/opencv-4.13.0.js`).

## CSP (split by response; CSP on disjoint paths only)
**Pages** (`/`, `/*.html`, `/how-it-works`, `/resources`):
```
default-src 'self'; script-src 'self'; worker-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:;
style-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none';
frame-ancestors 'none'; upgrade-insecure-requests
```
**Worker script** (`/src/worker/*`): a dedicated worker uses the CSP of its own script response.
```
default-src 'self'; script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval'; connect-src 'self'; object-src 'none'; base-uri 'none'
```
`'unsafe-eval'` is accepted only for the worker: OpenCV.js Embind builds functions with `new Function`, and
`'wasm-unsafe-eval'` alone fails with `EvalError` (verified, `knowledge/security-privacy-reviewer/examples/`). The worker
has no DOM and only receives pixels and plain settings objects. The `upgrade-insecure-requests` directive is a no-op on
`http://localhost`.

## Other headers (all paths)
`X-Content-Type-Options: nosniff` · `Referrer-Policy: no-referrer` ·
`Permissions-Policy: camera=(self), microphone=(), geolocation=(), payment=(), usb=()` ·
`X-Frame-Options: DENY` · `Cross-Origin-Opener-Policy: same-origin`.

## Code rules (checked in review)
- No inline `<script>`/`<style>`/`style=""`/`on*=` attributes. Dynamic colors via `element.style.setProperty` /
  `element.style.backgroundColor` from code (CSSOM is not blocked by `style-src`).
- User strings (file names, sprite names) go to the DOM only via `textContent`; never `innerHTML`.
- Accept PNG, JPEG, WebP, GIF only; reject > 25 MB; decode with `createImageBitmap`; cap 1024 px long side before the worker.
- Downloads: names sanitized to `[a-z0-9-]`.
- Camera: requested only after a click; tracks stopped on Capture/Close/page hide; `NotAllowedError`/`NotFoundError` handled.
- Storage: IndexedDB is unencrypted, same-origin. The app offers "Reset app data" (deletes the database).
