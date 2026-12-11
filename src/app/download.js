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

/** Bead shopping list as CSV (opens in any spreadsheet). Values are numbers and hex codes only: no user text. */
export function shoppingListCsv(palette, { w, h } = {}) {
  const rows = [['color', 'hex', 'beads', 'regions', 'tiny_regions']];
  palette.forEach((p, i) => rows.push([i + 1, p.hex, p.count, Number.isInteger(p.regions) ? p.regions : '', Number.isInteger(p.tiny) ? p.tiny : '']));
  rows.push(['total', '', palette.reduce((a, p) => a + p.count, 0), '', '']);
  if (w && h) rows.push(['board', `${w}x${h}`, '', '', '']);
  return new Blob([rows.map((r) => r.join(',')).join('\r\n') + '\r\n'], { type: 'text/csv' });
}

export function patternFileName({ w, h, k, date = new Date() }, ext = 'png') {
  const d = date.toISOString().slice(0, 10).replace(/-/g, '');
  return `bead-${ext === 'csv' ? 'list' : 'pattern'}-${w}x${h}-${k}c-${d}`.replace(/[^a-z0-9-]/g, '') + '.' + ext;
}
