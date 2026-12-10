---
name: browser-security-privacy
description: "Security and privacy requirements for a browser-only image app: Content-Security-Policy for OpenCV.js (strict page policy, worker policy with unsafe-eval for Embind), camera Permissions-Policy, no data leaving the device, safe file handling and DOM output. Use when writing headers, handling user files or camera, or reviewing code."
---

# Security and privacy

**Privacy promise:** photos never leave the device. No uploads, analytics, third-party fonts/CDNs or
trackers. Say so in the UI and the README.

## CSP: split by response (verified in Chromium with the real OpenCV.js build, 2026-12-10)
Dedicated workers are governed by the CSP delivered **with the worker script's own response**, so the page stays
strict and only the worker gets what Embind needs.

Page (`/`, `/index.html`):
```
Content-Security-Policy: default-src 'self'; script-src 'self'; worker-src 'self';
  img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self'; connect-src 'self';
  object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; upgrade-insecure-requests
```
Worker script (`/src/worker/*`):
```
Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval';
  connect-src 'self'; object-src 'none'; base-uri 'none'
```
- Evidence: under `'wasm-unsafe-eval'` alone the OpenCV.js worker fails with `EvalError` (Embind uses `new Function`).
  With the split, OpenCV boots and page `eval` is still blocked. Re-check after every OpenCV.js upgrade.
- Put CSP on disjoint Netlify paths only (never `/*`), and check each live response shows exactly one CSP.
- Playwright's `page.evaluate` bypasses CSP: test eval from page scripts.
- Tested code: `knowledge/security-privacy-reviewer/examples/security-checks.cjs`.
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
