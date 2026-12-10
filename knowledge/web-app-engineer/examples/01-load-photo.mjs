// Example 1: File → ImageData for the worker. Validates type and size, decodes with createImageBitmap
// (EXIF orientation honoured, browser-side downscale), and turns failures into friendly messages.
export const MAX_BYTES = 25 * 1024 * 1024;
export const MAX_SIDE = 1024;
const OK_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

export class PhotoError extends Error {
  constructor(userMessage, code) { super(userMessage); this.name = 'PhotoError'; this.code = code; }
}

export async function loadPhoto(file, maxSide = MAX_SIDE) {
  if (!OK_TYPES.includes(file.type))
    throw new PhotoError("This photo format isn't supported. Try a JPEG or PNG.", 'type');
  if (file.size > MAX_BYTES)
    throw new PhotoError('This photo is larger than 25 MB. Try a smaller one.', 'size');

  let probe;
  try { probe = await createImageBitmap(file); }               // imageOrientation defaults to 'from-image'
  catch { throw new PhotoError("This photo couldn't be opened. It may be damaged.", 'decode'); }

  const scale = Math.min(1, maxSide / Math.max(probe.width, probe.height));
  const w = Math.max(1, Math.round(probe.width * scale)), h = Math.max(1, Math.round(probe.height * scale));
  probe.close();                                               // free the full-size bitmap now
  const bmp = await createImageBitmap(file, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });

  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0); bmp.close();
  return ctx.getImageData(0, 0, w, h);                         // RGBA; post it with [imageData.data.buffer]
}
