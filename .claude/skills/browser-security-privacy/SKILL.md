---
name: browser-security-privacy
description: "Security and privacy requirements for a browser-only image app: Content-Security-Policy for OpenCV.js WebAssembly (wasm-unsafe-eval), worker CSP, camera Permissions-Policy, no data leaving the device, safe file handling and DOM output. Use when writing headers, handling user files or camera, or reviewing code."
---

# Security and privacy

**Privacy promise:** photos never leave the device. No uploads, analytics, third-party fonts/CDNs or
trackers. Say so in the UI and the README.

## CSP (start strict, loosen only on evidence)
```
Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self';
  img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self'; connect-src 'self';
  object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'
```
- `'wasm-unsafe-eval'` is needed to compile WebAssembly under CSP.
- Embind-based builds may also generate JS with `new Function`. If the worker console shows a CSP
  `unsafe-eval` violation when OpenCV loads, add `'unsafe-eval'` **and document why** in `docs/security.md`.
- Dedicated workers are governed by the CSP delivered **with the worker script's own response**. Make sure
  `/src/worker/*` responses carry it (the `/*` rule covers that on Netlify).
- No inline scripts or styles (keeps `style-src 'self'`). Set dynamic swatch colors through `element.style.setProperty`,
  which CSP does not block, not through `style=""` attributes in HTML strings.

## Inputs and outputs
- Accept `image/png, image/jpeg, image/webp` (and others `createImageBitmap` can decode). Reject anything else and
  files over 25 MB with a friendly message. Decode with `createImageBitmap` (no `innerHTML`).
- Never put user-controlled strings (file names, sprite names) into `innerHTML`. Use `textContent`.
- Download names: sanitize to `[a-z0-9-]`, for example `pixelart-64x48-12c-20261210.png`.

## Camera
- `Permissions-Policy: camera=(self)`. Request the camera only after a user click. Stop tracks when done. Handle
  `NotAllowedError`/`NotFoundError` with an upload fallback. HTTPS (Netlify) or localhost is required.

## Storage
- IndexedDB is same-origin and unencrypted at rest. Offer "Delete all sprites", and explain that
  "Clear site data" removes everything.

---
_Preloaded by: `webassembly-expert`, `indexeddb-expert`, `web-app-engineer`, `netlify-deploy-engineer`, `security-privacy-reviewer`._
