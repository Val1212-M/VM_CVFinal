// PNG export and download (owner: Milo). PNG is lossless, so the file has exactly the palette colors.
export function imageDataToPng(imageData) {
  const c = new OffscreenCanvas(imageData.width, imageData.height);
  c.getContext('2d').putImageData(imageData, 0, 0);
  return c.convertToBlob({ type: 'image/png' });
}

/** Nearest-neighbour upscale of a PNG Blob (for the ×N download). */
export async function upscalePng(blob, factor) {
  const bmp = await createImageBitmap(blob);
  const c = new OffscreenCanvas(bmp.width * factor, bmp.height * factor);
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c.convertToBlob({ type: 'image/png' });
}

export function fileName({ w, h, k, factor = 1, date = new Date() }) {
  const d = date.toISOString().slice(0, 10).replace(/-/g, '');
  const s = `pixelart-${w}x${h}-${k}c${factor > 1 ? `-x${factor}` : ''}-${d}`;
  return s.toLowerCase().replace(/[^a-z0-9-]/g, '') + '.png';
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.hidden = true;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
