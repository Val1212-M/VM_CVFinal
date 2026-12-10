# Exporting PNGs and downloading them

**Sources (MDN, retrieved 2026-12-10)**
- `HTMLCanvasElement.toBlob()`: https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob
- `OffscreenCanvas.convertToBlob()`: https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas/convertToBlob
- `URL.createObjectURL()`: https://developer.mozilla.org/en-US/docs/Web/API/URL/createObjectURL_static
- `HTMLAnchorElement.download`: https://developer.mozilla.org/en-US/docs/Web/API/HTMLAnchorElement/download

## Encoding
- `canvas.toBlob(callback, type?, quality?)`: "If the file format is not specified, or if the given format is not
  supported, then the data will be exported as **image/png**. Browsers are required to support image/png." The callback
  may receive `null` "if the image cannot be created for any reason". Throws `SecurityError` if the canvas is not
  origin-clean (we only draw same-origin data, so it is always clean).
- `offscreen.convertToBlob({ type, quality })` returns a `Promise<Blob>`; available in workers. Rejects with
  `IndexSizeError` (zero-size canvas), `EncodingError`, `SecurityError`, or `InvalidStateError`.
  **Observed in Chromium (our runs):** calling it before `getContext()` rejects with "The OffscreenCanvas has no
  rendering context". Always get a 2D context and draw first.
- PNG is lossless: the exported sprite has **exactly** the palette colors (verified in `examples/03-export-download.mjs`).
  `quality` is ignored for PNG.

## Downloading
- `URL.createObjectURL(blob)` "creates a string containing a blob URL". "To release an object URL, call
  `revokeObjectURL()`."
- `a.download = 'name.png'` means "the linked resource is intended to be downloaded rather than displayed … The value
  … represents the proposed name of the file."
```js
const url = URL.createObjectURL(blob);
const a = Object.assign(document.createElement('a'), { href: url, download: `pixel-art-${w}x${h}-${k}c.png` });
document.body.append(a); a.click(); a.remove();
setTimeout(() => URL.revokeObjectURL(url), 0);   // after the click has started the download
```
## Two export sizes
- **Native** (e.g. 64×48): the real sprite, tiny file, for game engines.
- **Scaled** (×8 with nearest-neighbour): for sharing. Draw with `imageSmoothingEnabled = false` or use the worker's
  `INTER_NEAREST` preview.
