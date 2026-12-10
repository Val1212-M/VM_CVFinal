// Example 2: user-level tests: upload → status → download (PNG bytes checked) → persists across reload.
import { test, expect } from '@playwright/test';
import zlib from 'node:zlib';

// A real PNG built in Node (no fixture files): 2x2, RGBA, red/blue.
function png(w, h, rgba) {
  const crc = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length); b.write(t, 4); d.copy(b, 8);
    b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w); ihdr.writeUInt32BE(h, 4); ihdr.set([8, 6, 0, 0, 0], 8);
  const raw = Buffer.concat(Array.from({ length: h }, (_, y) => Buffer.from([0, ...rgba.slice(y * w * 4, (y + 1) * w * 4)])));
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const PHOTO = { name: 'cat.png', mimeType: 'image/png', buffer: png(2, 2, [255, 0, 0, 255, 0, 0, 255, 255, 0, 0, 255, 255, 255, 0, 0, 255]) };

test.beforeEach(async ({ page }) => { await page.goto('/'); });

test('upload → ready → download a valid PNG', async ({ page }) => {
  await expect(page.getByTestId('status')).toHaveText('Choose a photo to start.');
  await page.getByRole('radio', { name: '32' }).click();
  await expect(page.getByRole('radio', { name: '32' })).toHaveAttribute('aria-checked', 'true');
  await page.getByLabel('Choose a photo').setInputFiles(PHOTO);
  await expect(page.getByTestId('status')).toHaveText('Your pixel art is ready.');   // web-first: waits, no sleep
  await expect(page.getByRole('button', { name: 'Download PNG' })).toBeEnabled();

  const downloadPromise = page.waitForEvent('download');                             // start waiting first
  await page.getByRole('button', { name: 'Download PNG' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^pixelart-32x32-4c-\d{8}\.png$/);
  const bytes = await (await download.createReadStream()).toArray().then(Buffer.concat);
  expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
});

test('the gallery survives a reload (IndexedDB)', async ({ page }) => {
  await page.getByLabel('Choose a photo').setInputFiles(PHOTO);
  await expect(page.getByTestId('gallery').getByRole('listitem')).toHaveCount(1);
  await page.reload();
  await expect(page.getByTestId('gallery').getByRole('listitem')).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => new Promise((res) => {                  // poll a value read in the page
    indexedDB.open('fixture-db').onsuccess = (e) => e.target.result.transaction('sprites').objectStore('sprites').count().onsuccess = (c) => res(c.target.result);
  }))).toBe(1);
});

test('a damaged file shows a friendly message and keeps Download disabled', async ({ page }) => {
  await page.getByLabel('Choose a photo').setInputFiles({ name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('nope') });
  await expect(page.getByTestId('status')).toHaveText("This photo couldn't be opened. It may be damaged.");
  await expect(page.getByRole('button', { name: 'Download PNG' })).toBeDisabled();
});

test('fake camera gives a live track @camera', async ({ page, context }) => {
  await context.grantPermissions(['camera']);
  const state = await page.evaluate(async () => { const s = await navigator.mediaDevices.getUserMedia({ video: true });
    const t = s.getVideoTracks()[0]; const r = [t.readyState, t.getSettings().width > 0]; t.stop(); return [...r, t.readyState]; });
  expect(state).toEqual(['live', true, 'ended']);
});

test('dark screenshot for design review @visual', async ({ page }, info) => {
  await page.getByLabel('Choose a photo').setInputFiles(PHOTO);
  await expect(page.getByTestId('status')).toHaveText('Your pixel art is ready.');
  await page.screenshot({ path: info.outputPath('dark.png') });
  expect(await page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches)).toBe(info.project.name === 'dark');
});
