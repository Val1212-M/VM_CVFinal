// Fixture logic: decode → shrink (nearest) → quantize to 4 grey levels → save to IndexedDB → gallery.
const $ = (s) => document.querySelector(s);
const status = $('[data-testid=status]'), gallery = $('[data-testid=gallery]'), dl = $('#download');
let width = 64, last = null;

const dbp = new Promise((res, rej) => { const r = indexedDB.open('fixture-db', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('sprites', { keyPath: 'id' }).createIndex('createdAt', 'createdAt');
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

async function renderGallery() {
  const db = await dbp; const rows = await new Promise((res) => {
    const out = []; db.transaction('sprites').objectStore('sprites').index('createdAt').openCursor(null, 'prev').onsuccess = (e) => {
      const c = e.target.result; if (c) { out.push(c.value); c.continue(); } else res(out); }; });
  gallery.replaceChildren(...rows.map((r) => { const li = document.createElement('li'); li.textContent = r.name; return li; }));
}

document.querySelectorAll('[role=radio]').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('[role=radio]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
  width = Number(b.dataset.w); }));

$('input[type=file]').addEventListener('change', async (e) => {
  const file = e.target.files[0]; dl.disabled = true; status.textContent = 'Making your pixel art…';
  let bmp; try { bmp = await createImageBitmap(file); } catch { status.textContent = "This photo couldn't be opened. It may be damaged."; return; }
  const h = Math.max(1, Math.round(bmp.height * width / bmp.width));
  const c = new OffscreenCanvas(width, h), x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(bmp, 0, 0, width, h);
  const d = x.getImageData(0, 0, width, h);
  for (let i = 0; i < d.data.length; i += 4) { const g = Math.round((d.data[i] + d.data[i + 1] + d.data[i + 2]) / 3 / 85) * 85; d.data.set([g, g, g], i); }
  x.putImageData(d, 0, 0);
  const blob = await c.convertToBlob({ type: 'image/png' });
  const name = `pixelart-${width}x${h}-4c-20261210.png`;
  last = { blob, name };
  const db = await dbp; const tx = db.transaction('sprites', 'readwrite');           // no awaits inside the transaction
  tx.objectStore('sprites').put({ id: crypto.randomUUID(), name, createdAt: Date.now(), png: blob });
  tx.oncomplete = async () => { await renderGallery(); status.textContent = 'Your pixel art is ready.'; dl.disabled = false; };
});

dl.addEventListener('click', () => { const u = URL.createObjectURL(last.blob);
  const a = Object.assign(document.createElement('a'), { href: u, download: last.name }); a.click(); setTimeout(() => URL.revokeObjectURL(u), 0); });

renderGallery();
