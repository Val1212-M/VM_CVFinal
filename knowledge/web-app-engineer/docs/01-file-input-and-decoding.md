# Getting a photo in: file input, decoding, downscaling

**Sources (MDN, retrieved 2026-12-10)**
- `<input type="file">`: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/file
- `createImageBitmap()`: https://developer.mozilla.org/en-US/docs/Web/API/Window/createImageBitmap
- `HTMLImageElement.decode()`: https://developer.mozilla.org/en-US/docs/Web/API/HTMLImageElement/decode

## File input
- `<input type="file">` lets the user "choose one or more files from their device storage"; they can then be
  "manipulated using JavaScript code and the File API" (no upload needed).
- `accept` is "a comma-separated list of unique file type specifiers". Use `accept="image/*"` (or
  `image/png, image/jpeg, image/webp`). It is a hint, not validation: check `file.type` yourself.
- `value` is always `C:\fakepath\name` "to prevent malicious software from guessing the user's file structure".
  Read `input.files[0]` instead.

## createImageBitmap(image, options)
- Accepts `HTMLImageElement`, `HTMLVideoElement`, `HTMLCanvasElement`, **`Blob`**, `ImageData`, `ImageBitmap`,
  `OffscreenCanvas`, `VideoFrame`; returns `Promise<ImageBitmap>`.
- Options we use:
  - `imageOrientation: 'from-image'` (default): honors **EXIF orientation**, so phone photos aren't sideways.
  - `resizeWidth` / `resizeHeight` + `resizeQuality: 'high'`: let the browser downscale big photos **before** they
    reach OpenCV (12 MP → ≤ 1024 px on the long side).
- Then draw it to a canvas and use `getImageData()` → `ImageData` (RGBA) for the worker.

## HTMLImageElement.decode()
- "Returns a Promise that resolves once the image is decoded and is safe to be appended to the DOM." Rejects with
  `EncodingError` for failed requests or corrupt data. Useful to show a gallery thumbnail without a flash.

## Project rules
- Accept: PNG, JPEG, WebP, GIF (first frame). HEIC is not decodable in most browsers: show "This photo format isn't
  supported. Try a JPEG or PNG." instead of failing silently.
- Check `file.size` (≤ 25 MB) and catch the decode rejection, so a corrupt file gets a friendly message.
- The input to the worker is always an `ImageData` ≤ 1024 px with its buffer **transferred**.
- Example: `examples/01-load-photo.mjs` (run in Chromium, including an EXIF-free JPEG, a PNG, and a corrupt file).
