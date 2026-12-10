# Integration rules: ES modules, workers, object URLs, live regions

**Sources (MDN, retrieved 2026-12-10)**
- *Using Web Workers*: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers
- *Transferable objects*: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects
- *ARIA live regions*: https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions
- `URL.createObjectURL()`: https://developer.mozilla.org/en-US/docs/Web/API/URL/createObjectURL_static
- `image-rendering`: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/image-rendering

## Facts that shape `src/app/**`
- The page uses `<script type="module" src="src/app/main.js">`. The OpenCV worker is **classic** because it uses
  `importScripts` (MDN: module workers can't). Create it with `new Worker('src/worker/cv-worker.js')`, without `{type:'module'}`.
- Messages are structured-cloned. Pass `[imageData.data.buffer]` as the transfer list to avoid copying megabytes.
  After transfer the sender's buffer is empty (`byteLength` 0).
- Every `createObjectURL` needs a matching `revokeObjectURL` (gallery thumbnails: revoke when the card is removed or re-rendered).
- Live regions must exist and be empty at load. Update them with text later. Use `polite` for status and `role="alert"` for errors.
- Sprite preview: `<canvas>` or `<img>` with CSS `image-rendering: pixelated`; set `ctx.imageSmoothingEnabled = false`
  when drawing scaled.

## Wiring (who owns what)
`main.js` (this agent) → `cv-client.js` (WebAssembly expert) → `cv-worker.js` → `pixelate.js` (OpenCV.js expert).
`main.js` → `db.js` (IndexedDB expert). Styles come from `styles/` (Sable); flows and copy from `docs/design/` (Wren).
Ask for changes to those files through the orchestrator.
