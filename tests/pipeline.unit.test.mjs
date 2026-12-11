// Pipeline unit tests (owner: Quinn, qa-test-engineer). Run: node --test tests/pipeline.unit.test.mjs
// Loads the vendored OpenCV.js 4.13.0 (the same Wasm build the worker uses) in Node and calls src/cv/pixelate.js
// directly, the way cv-worker.js does after importScripts. No browser, no mocks of OpenCV.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { hungarian, score } from './eval/run-eval.mjs';
import { truthOf } from './eval/make-eval-set.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let cv, pixelate;

globalThis.self = globalThis;
globalThis.ImageData ??= class ImageData {
  constructor(d, w, h) { if (typeof d === 'number') { h = w; w = d; d = new Uint8ClampedArray(w * h * 4); } this.data = d; this.width = w; this.height = h; }
};

before(async () => {
  // opencv.js is a UMD/CommonJS script; package.json says "type": "module", so wrap it as CommonJS by hand.
  const src = fs.readFileSync(path.join(ROOT, 'vendor', 'opencv-4.13.0.js'), 'utf8');
  const fn = vm.runInThisContext(`(function (module, exports, require, __dirname, __filename) {${src}\n})`);
  const mod = { exports: {} };
  fn(mod, mod.exports, require, path.join(ROOT, 'vendor'), 'opencv-4.13.0.js');
  cv = mod.exports;
  if (cv instanceof Promise) cv = await cv;
  else if (!cv.Mat) await new Promise((r) => { cv.onRuntimeInitialized = r; });
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'src', 'cv', 'pixelate.js'), 'utf8'));
  pixelate = globalThis.pixelate;
});

/** Build an RGBA image from a bead grid (labels) and palette, f pixels per bead. */
function image(grid, palette, f = 1) {
  const h = grid.length, w = grid[0].length, d = new Uint8ClampedArray(w * f * h * f * 4);
  for (let y = 0; y < h * f; y++) for (let x = 0; x < w * f; x++) {
    const c = palette[grid[(y / f) | 0][(x / f) | 0]], i = (y * w * f + x) * 4;
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
  }
  return new ImageData(d, w * f, h * f);
}
const blank = (w, h, v = 0) => Array.from({ length: h }, () => new Array(w).fill(v));
const WHITE = [245, 245, 240], RED = [214, 40, 40], BLUE = [40, 80, 200], GREEN = [40, 160, 70];
const byHex = (pal, rgb) => pal.find((p) => p.r === rgb[0] && p.g === rgb[1] && p.b === rgb[2]);

test('settings: board widths 29 and 58 are accepted, others are rejected', () => {
  for (const w of [29, 32, 58, 64, 128]) assert.equal(pixelate.normalizeSettings({ spriteWidth: w }).spriteWidth, w);
  assert.throws(() => pixelate.normalizeSettings({ spriteWidth: 30 }), RangeError);
  assert.equal(pixelate.normalizeSettings({}).mergeTiny, false);
  assert.equal(pixelate.normalizeSettings({}).mergeSimilar, true);
});

test('shopping list (calcHist): bead counts per color are exact and add up to the board', () => {
  const g = blank(29, 29, 0);
  for (let y = 2; y < 12; y++) for (let x = 2; x < 12; x++) g[y][x] = 1;     // 100 red
  for (let y = 15; y < 23; y++) for (let x = 15; x < 23; x++) g[y][x] = 2;   // 64 blue
  const r = pixelate(cv, image(g, [WHITE, RED, BLUE], 10), { spriteWidth: 29, paletteSize: 8, smoothing: 'none', seed: 1 });
  assert.equal(r.w, 29); assert.equal(r.h, 29);
  assert.equal(r.palette.length, 3);
  assert.equal(byHex(r.palette, RED).count, 100);
  assert.equal(byHex(r.palette, BLUE).count, 64);
  assert.equal(byHex(r.palette, WHITE).count, 29 * 29 - 164);
  assert.equal(r.palette.reduce((a, p) => a + p.count, 0), 29 * 29);
  assert.equal(new Set(r.palette.map((p) => p.hex)).size, r.palette.length, 'unique colors');
  assert.ok(r.palette.every((p, i) => i === 0 || r.palette[i - 1].count >= p.count), 'sorted by count');
  assert.equal(r.pipelineVersion, 2);
});

test('contours: regions per color, nested regions (RETR_CCOMP) and tiny spots', () => {
  const g = blank(32, 32, 0);
  // red ring with a blue disc inside it, and a red dot inside the blue disc: red = 2 regions (ring + dot)
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const d = Math.hypot(x - 15.5, y - 15.5);
    if (d <= 12 && d >= 8) g[y][x] = 1; else if (d < 8) g[y][x] = 2;
    if (d < 1.5) g[y][x] = 1;
  }
  g[1][30] = 2;                    // a single blue bead: tiny
  g[30][1] = 1; g[30][2] = 1;      // a 2-bead red spot: tiny
  const truth = truthOf({ w: 32, h: 32, a: Uint8Array.from(g.flat()) }, [WHITE, RED, BLUE]);
  const r = pixelate(cv, image(g, [WHITE, RED, BLUE], 8), { spriteWidth: 32, paletteSize: 8, smoothing: 'none', seed: 2 });
  for (const t of truth) assert.equal(r.palette.find((p) => p.hex === t.hex).regions, t.regions, `regions of ${t.hex}`);
  assert.equal(byHex(r.palette, RED).regions, 3);
  assert.equal(byHex(r.palette, BLUE).regions, 2);
  assert.equal(r.regions.total, r.palette.reduce((a, p) => a + p.regions, 0));
  // the centre red dot has 9 beads (not tiny); the single blue bead and the 2-bead red spot are tiny
  assert.equal(r.regions.tiny, 2, JSON.stringify(r.tinyRegions));
  assert.ok(r.tinyRegions.some((t) => t.x === 30 && t.y === 1 && t.beads === 1));
  assert.ok(r.tinyRegions.some((t) => t.x === 1 && t.y === 30 && t.beads === 2));
});

test('merge tiny spots: tiny regions take the neighbour color, counts stay consistent', () => {
  const g = blank(29, 29, 0);
  for (let y = 5; y < 20; y++) for (let x = 5; x < 20; x++) g[y][x] = 1;
  g[10][10] = 2;                   // one green bead inside red -> becomes red
  g[25][25] = 1;                   // one red bead on white -> becomes white
  const img = image(g, [WHITE, RED, GREEN], 10);
  const off = pixelate(cv, img, { spriteWidth: 29, paletteSize: 8, smoothing: 'none', seed: 3 });
  assert.equal(off.regions.tiny, 2);  // the green bead inside red, and the lone red bead on white
  const on = pixelate(cv, img, { spriteWidth: 29, paletteSize: 8, smoothing: 'none', seed: 3, mergeTiny: true });
  assert.equal(on.regions.tiny, 0);
  assert.ok(on.regions.merged >= 2);
  assert.equal(byHex(on.palette, GREEN), undefined, 'green merged away');
  assert.equal(byHex(on.palette, RED).count, 15 * 15);
  assert.equal(byHex(on.palette, RED).regions, 1);
  assert.equal(on.palette.reduce((a, p) => a + p.count, 0), 29 * 29);
  assert.equal(on.settings.mergeTiny, true);
});

test('similar-color merge: two shades closer than ΔE 3 become one bead color', () => {
  const g = blank(32, 32, 0);
  for (let y = 0; y < 32; y++) for (let x = 16; x < 32; x++) g[y][x] = (x + y) % 2 ? 1 : 2;    // two near-identical reds
  const near = [214, 40, 40], near2 = [216, 42, 41];
  assert.ok(pixelate.deltaE(near, near2) < 3);
  const img = image(g, [WHITE, near, near2], 4);
  const raw = pixelate(cv, img, { spriteWidth: 32, paletteSize: 8, smoothing: 'none', seed: 4, mergeSimilar: false });
  const fixed = pixelate(cv, img, { spriteWidth: 32, paletteSize: 8, smoothing: 'none', seed: 4 });
  assert.equal(raw.palette.length, 3);
  assert.equal(fixed.palette.length, 2);
  assert.ok(fixed.similarMerged >= 1);
  assert.equal(fixed.palette.reduce((a, p) => a + p.count, 0), 32 * 32);
  const red = fixed.palette.find((p) => p.hex !== '#f5f5f0');
  assert.equal(red.count, 16 * 32);
  assert.ok(pixelate.deltaE([red.r, red.g, red.b], near) < 3);
});

test('pattern: size is board x cell, grid drawn, sprite unchanged by outlines', () => {
  const g = blank(58, 29, 0);
  for (let y = 5; y < 20; y++) for (let x = 5; x < 50; x++) g[y][x] = 1;
  const r = pixelate(cv, image(g, [WHITE, BLUE], 6), { spriteWidth: 58, paletteSize: 8, smoothing: 'none', seed: 5 });
  assert.ok(r.cell >= 4);
  assert.equal(r.pattern.width, 58 * r.cell); assert.equal(r.pattern.height, 29 * r.cell);
  assert.equal(r.sprite.width, 58);
  const px = (x, y) => Array.from(r.pattern.data.subarray((y * r.pattern.width + x) * 4, (y * r.pattern.width + x) * 4 + 3));
  // centre of a white bead stays white; the seam between the two 29-bead boards is black
  const c = Math.floor(r.cell / 2);
  assert.deepEqual(px(c + r.cell, c + r.cell), WHITE);
  assert.deepEqual(px(29 * r.cell, 2 * r.cell + c), [0, 0, 0]);
  const none = pixelate(cv, image(g, [WHITE, BLUE], 6), { spriteWidth: 58, paletteSize: 8, smoothing: 'none', pattern: false });
  assert.equal(none.pattern, null);
});

test('memory: 30 runs (all features on) do not grow the Wasm heap after warm-up', () => {
  const g = blank(64, 64, 0);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) g[y][x] = ((x >> 3) + (y >> 3)) % 4;
  const img = image(g, [WHITE, RED, BLUE, GREEN], 8);
  const run = () => pixelate(cv, img, { spriteWidth: 128, paletteSize: 16, smoothing: 'bilateral', mergeTiny: true });
  for (let i = 0; i < 3; i++) run();
  const h0 = cv.HEAPU8.buffer.byteLength;
  for (let i = 0; i < 30; i++) run();
  assert.equal(cv.HEAPU8.buffer.byteLength, h0);
});

test('evaluation scoring: Hungarian matching is optimal and score() handles missing and extra colors', () => {
  assert.deepEqual(hungarian([[4, 1, 3], [2, 0, 5], [3, 2, 2]]), [1, 0, 2]);
  assert.deepEqual(hungarian([[1, 9], [9, 1]]), [0, 1]);
  const truth = [{ hex: '#ff0000', r: 255, g: 0, b: 0, beads: 10, regions: 1 }, { hex: '#0000ff', r: 0, g: 0, b: 255, beads: 5, regions: 2 }];
  const exact = score(truth, [{ hex: '#0000ff', r: 0, g: 0, b: 255, count: 5, regions: 2 }, { hex: '#ff0000', r: 255, g: 0, b: 0, count: 10, regions: 1 }]);
  assert.equal(exact.paletteDE, 0); assert.equal(exact.beadErrPct, 0); assert.equal(exact.regionErr, 0);
  const lost = score(truth, [{ hex: '#ff0000', r: 255, g: 0, b: 0, count: 15, regions: 1 }]);
  assert.equal(lost.missingColors, 1); assert.equal(lost.beadErrPct, 100 * 10 / 15);
  const extra = score(truth, [...exact.perColor.map((c) => ({ hex: c.hex, r: parseInt(c.hex.slice(1, 3), 16), g: parseInt(c.hex.slice(3, 5), 16), b: parseInt(c.hex.slice(5), 16), count: c.beads, regions: c.regions })),
    { hex: '#00ff00', r: 0, g: 255, b: 0, count: 3, regions: 1 }]);
  assert.equal(extra.extraColors, 1); assert.equal(extra.extraBeads, 3); assert.equal(extra.paletteDE, 0);
});

test('evaluation set: at least 20 images, truth consistent with the generated files', () => {
  const truth = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'eval', 'truth.json'), 'utf8'));
  assert.ok(truth.length >= 20, `${truth.length} images`);
  assert.ok(new Set(truth.map((t) => t.board)).size >= 4, 'several board sizes');
  assert.ok(truth.filter((t) => t.kind === 'hard').length >= 5);
  for (const t of truth) {
    assert.ok(fs.existsSync(path.join(ROOT, 'tests', 'eval', 'images', t.file)), t.file);
    assert.equal(t.colors.reduce((a, c) => a + c.beads, 0), t.totalBeads, t.name);
    assert.ok(t.colors.length <= t.paletteSize);
  }
});
