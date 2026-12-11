// Photo loading and validation (owner: Milo). MDN createImageBitmap honours EXIF orientation by default.
import { toCappedImageData, MAX_SIDE } from '../worker/cv-client.js';

export const MAX_BYTES = 25 * 1024 * 1024;
// Any image type the browser can decode (phones may hand over HEIC/AVIF from the photo library or camera);
// createImageBitmap is the real check. An empty type (unknown extension) is also left to the decoder.
const isImageType = (t) => t === '' || /^image\//.test(t);

export class PhotoError extends Error {
  constructor(message, code) { super(message); this.name = 'PhotoError'; this.code = code; }
}

/** Downscaled JPEG of the capped photo (the gallery never stores the raw file). */
async function originalBlob(imageData) {
  const c = new OffscreenCanvas(imageData.width, imageData.height);
  c.getContext('2d').putImageData(imageData, 0, 0);            // context first, or convertToBlob rejects
  return c.convertToBlob({ type: 'image/jpeg', quality: 0.85 });
}

function baseName(name) {
  const n = String(name || '').replace(/\.[a-z0-9]+$/i, '').replace(/[\u0000-\u001f]/g, '').trim();
  return (n || 'Photo').slice(0, 60);
}

/** File -> { imageData (capped), bitmap, blob, name, source } */
export async function loadFile(file, sourceKind = 'upload') {
  if (!isImageType(file.type))
    throw new PhotoError("This file type isn't supported. Try a JPEG, PNG or WebP photo.", 'type');
  if (file.size > MAX_BYTES) throw new PhotoError('This photo is larger than 25 MB. Try a smaller one.', 'size');
  let bmp;
  try { bmp = await createImageBitmap(file); }
  catch { throw new PhotoError("This photo couldn't be opened. It may be damaged.", 'decode'); }
  return fromBitmap(bmp, sourceKind === 'webcam' ? 'Camera photo' : baseName(file.name), sourceKind);
}

/** Any drawable (ImageBitmap, video frame) -> photo object capped at MAX_SIDE. */
export async function fromBitmap(source, name, sourceKind) {
  const imageData = toCappedImageData(source, MAX_SIDE);
  source.close?.();
  const bitmap = await createImageBitmap(imageData);
  const blob = await originalBlob(imageData);
  return { imageData, bitmap, blob, name, source: sourceKind };
}
