---
name: png-export-download
description: "Exporting and downloading sprites as PNG in the browser: ImageData to PNG Blob (canvas.toBlob / OffscreenCanvas.convertToBlob), native vs upscaled export, download links with object URLs, file naming, optional palette export. Use when implementing download, saving Blobs to IndexedDB, or testing exports."
---

# PNG export and download

## ImageData → PNG Blob
- Main thread: `canvas.width = w; canvas.height = h; ctx.putImageData(img, 0, 0); canvas.toBlob(cb, 'image/png')`.
- Worker: `const oc = new OffscreenCanvas(w, h); oc.getContext('2d').putImageData(img, 0, 0); await oc.convertToBlob({ type: 'image/png' })`.
- PNG is lossless, so the palette colors are preserved exactly. **Never export pixel art as JPEG.**

## Upscaled export without blur
Draw the native sprite to a bigger canvas with `ctx.imageSmoothingEnabled = false; ctx.drawImage(src, 0, 0, w*s, h*s)`,
or use the worker's INTER_NEAREST preview. Offer 1× (native) and an integer scale (e.g. 8×).

## Download
```js
const url = URL.createObjectURL(blob);
const a = Object.assign(document.createElement('a'), { href: url, download: name });
document.body.append(a); a.click(); a.remove();
setTimeout(() => URL.revokeObjectURL(url), 0);
```
Name: `pixelart-<w>x<h>-<k>c-<yyyymmdd-hhmm>.png`, sanitized to `[a-z0-9-.]`.

## Saving
Create the Blobs **before** opening the IndexedDB transaction (see `indexeddb-resilience`).

## Optional extras
Palette export as `.hex` (one hex per line) or a GIMP `.gpl` file, and copy-hex-to-clipboard on a swatch.

---
_Preloaded by: `opencv-js-expert`, `indexeddb-expert`, `web-app-engineer`, `qa-test-engineer`._
