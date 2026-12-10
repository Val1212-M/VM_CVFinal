// Runs examples 01–03 in Chromium (fake camera) and asserts the behaviour.  Run: NODE_PATH=$(npm root -g) node run-in-chromium.cjs
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const { chromium } = require('playwright');
const types = { '.html': 'text/html', '.mjs': 'text/javascript' };
const server = http.createServer((req, res) => {
  const f = path.join(__dirname, path.normalize(new URL(req.url, 'http://x').pathname));
  if (!f.startsWith(__dirname) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
}).listen(0, async () => {
  const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const ctx = await browser.newContext({ acceptDownloads: true, permissions: ['camera'] });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror:', e.message));
  await page.goto(`http://localhost:${server.address().port}/harness.html`);
  await page.waitForFunction(() => window.__ready);
  const out = {};

  // --- 01: load photos ---
  out.loadPhoto = await page.evaluate(async () => {
    const make = async (w, h, type) => { const c = new OffscreenCanvas(w, h); const x = c.getContext('2d');
      x.fillStyle = '#c33'; x.fillRect(0, 0, w, h); return new File([await c.convertToBlob({ type })], 'p', { type }); };
    const tryLoad = (f) => photo.loadPhoto(f).then((d) => [d.width, d.height, d.data.length], (e) => e.code);
    return {
      bigJpeg: await tryLoad(await make(3000, 2000, 'image/jpeg')),     // downscaled to the 1024 long side
      smallPng: await tryLoad(await make(300, 200, 'image/png')),       // never upscaled
      corrupt: await tryLoad(new File([new Uint8Array([1, 2, 3, 4])], 'bad.png', { type: 'image/png' })),
      heic: await tryLoad(new File([new Uint8Array(10)], 'x.heic', { type: 'image/heic' })),
      tooBig: await tryLoad(new File([new Uint8Array(26 * 1024 * 1024)], 'big.png', { type: 'image/png' })),
    };
  });
  // through a real <input type=file>
  const pngB64 = await page.evaluate(async () => { const c = new OffscreenCanvas(640, 480); c.getContext('2d').fillRect(0, 0, 9, 9);
    const b = new Uint8Array(await (await c.convertToBlob()).arrayBuffer()); let s = ''; b.forEach((x) => s += String.fromCharCode(x)); return btoa(s); });
  await page.setInputFiles('#file', { name: 'cat.png', mimeType: 'image/png', buffer: Buffer.from(pngB64, 'base64') });
  out.fileInput = await page.waitForFunction(() => window.__picked).then((h) => h.jsonValue());

  // --- 02: webcam ---
  out.webcam = await page.evaluate(async () => {
    const v = document.getElementById('video');
    const s = await cam.startPreview(v); const live = s.getVideoTracks()[0].readyState;
    const d = cam.grabFrame(v); const nonBlack = d.data.some((x, i) => i % 4 !== 3 && x > 0);
    cam.stopPreview(v, s);
    return { live, w: d.width, h: d.height, nonBlack, after: s.getVideoTracks()[0].readyState, srcCleared: v.srcObject === null,
             msgDenied: cam.cameraMessage({ name: 'NotAllowedError' }) };
  });

  // --- 03: export + download ---
  out.export = await page.evaluate(async () => {
    const pal = [[255, 0, 0], [0, 128, 255], [20, 200, 60]];
    const d = new ImageData(4, 3); for (let i = 0; i < 12; i++) d.data.set([...pal[i % 3], 255], i * 4);
    const blob = await png.spriteToPng(d, 8);
    const back = await createImageBitmap(blob); const c = new OffscreenCanvas(back.width, back.height);
    const x = c.getContext('2d'); x.drawImage(back, 0, 0); const px = x.getImageData(0, 0, c.width, c.height).data;
    const colors = new Set(); for (let i = 0; i < px.length; i += 4) colors.add(px.slice(i, i + 3).join(','));
    let noBlock = null; try { await new OffscreenCanvas(2, 2).convertToBlob(); } catch (e) { noBlock = e.message; }
    return { type: blob.type, size: [back.width, back.height], colors: [...colors].sort(), noContext: noBlock,
             name: png.spriteFileName({ width: 64, height: 48, colors: 12, date: new Date('2026-12-10T12:00:00Z') }) };
  });
  const [download] = await Promise.all([page.waitForEvent('download'), page.evaluate(async () => {
    const d = new ImageData(2, 2); d.data.fill(255); png.downloadBlob(await png.spriteToPng(d), 'pixelart-2x2-1c-20261210.png'); })]);
  const bytes = fs.readFileSync(await download.path());
  out.download = { name: download.suggestedFilename(), pngSignature: bytes.subarray(0, 8).toString('hex') };

  console.log(JSON.stringify(out, null, 1));
  assert.deepEqual(out.loadPhoto.bigJpeg, [1024, 683, 1024 * 683 * 4]);
  assert.deepEqual(out.loadPhoto.smallPng, [300, 200, 240000]);
  assert.deepEqual([out.loadPhoto.corrupt, out.loadPhoto.heic, out.loadPhoto.tooBig], ['decode', 'type', 'size']);
  assert.deepEqual(out.fileInput, { w: 640, h: 480 });
  assert.equal(out.webcam.live, 'live'); assert.ok(out.webcam.w > 0 && out.webcam.nonBlack);
  assert.equal(out.webcam.after, 'ended'); assert.ok(out.webcam.srcCleared);
  assert.equal(out.export.type, 'image/png'); assert.deepEqual(out.export.size, [32, 24]);
  assert.deepEqual(out.export.colors, ['0,128,255', '20,200,60', '255,0,0']);   // lossless + hard edges: exactly 3 colors
  assert.match(out.export.noContext, /no rendering context/);
  assert.equal(out.export.name, 'pixelart-64x48-12c-20261210.png');
  assert.equal(out.download.name, 'pixelart-2x2-1c-20261210.png');
  assert.equal(out.download.pngSignature, '89504e470d0a1a0a');
  console.log('ALL OK'); await browser.close(); server.close();
});
