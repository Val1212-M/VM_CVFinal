// Example 3: sprite ImageData → PNG Blob (native or scaled with hard edges) → download with an object URL.
export async function spriteToPng(imageData, scale = 1) {
  const src = new OffscreenCanvas(imageData.width, imageData.height);
  src.getContext('2d').putImageData(imageData, 0, 0);
  if (scale === 1) return src.convertToBlob({ type: 'image/png' });   // context exists, so this resolves
  const out = new OffscreenCanvas(imageData.width * scale, imageData.height * scale);
  const ctx = out.getContext('2d');
  ctx.imageSmoothingEnabled = false;                                  // nearest neighbour: no blurred edges
  ctx.drawImage(src, 0, 0, out.width, out.height);
  return out.convertToBlob({ type: 'image/png' });
}

export function spriteFileName({ width, height, colors, date = new Date() }) {
  const d = date.toISOString().slice(0, 10).replaceAll('-', '');
  return `pixelart-${width}x${height}-${colors}c-${d}.png`;           // only [a-z0-9-.]: safe everywhere
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);                      // after the click has started the download
}
