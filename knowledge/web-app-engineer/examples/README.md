# Web-app engineer: worked examples

| File | Shows |
|---|---|
| `01-load-photo.mjs` | `File` → `ImageData` ≤ 1024 px: type and 25 MB checks, `createImageBitmap` decode (EXIF orientation by default) with browser-side downscale, friendly `PhotoError` messages |
| `02-webcam-capture.mjs` | One photo from the webcam: start after a click, CSS-mirrored preview, un-mirrored frame grab, tracks always stopped, error names → plain messages |
| `03-export-download.mjs` | Sprite → lossless PNG (native or ×N with `imageSmoothingEnabled = false`), safe file name, object-URL download, then revoke |
| `harness.html`, `run-in-chromium.cjs` | Loads the three modules in Chromium (fake camera, real `<input type=file>`, real download event) and asserts the results |

## Run
```bash
NODE_PATH=$(npm root -g) node run-in-chromium.cjs
```
## Recorded result (2026-12-10, Chromium via Playwright): `ALL OK`
- 3000×2000 JPEG → **1024×683**. 300×200 PNG stays 300×200 (never upscaled). A corrupt file → `decode`, HEIC → `type`, 26 MB → `size`.
- `<input type=file>` with a 640×480 PNG → `{ w: 640, h: 480 }`.
- Fake camera: track `live`, frame **1280×720** and not black. After stop: track `ended`, `srcObject` cleared.
- A 4×3 sprite exported ×8 → **32×24 PNG with exactly the 3 palette colors** (lossless, no smoothing).
- `convertToBlob` on a canvas without a context rejects: "The OffscreenCanvas has no rendering context."
- The download event's suggested name is `pixelart-2x2-1c-20261210.png`, and the file starts with the PNG signature `89504e470d0a1a0a`.
