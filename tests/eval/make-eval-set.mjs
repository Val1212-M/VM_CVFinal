// Evaluation set generator (owner: Quinn, qa-test-engineer). Run: node tests/eval/make-eval-set.mjs
//
// Every image is designed on a bead grid first (one cell = one bead, one palette index per cell), so the right answers
// are known by construction: the palette, the number of beads of each color, and the number of separate regions of
// each color. Regions are counted here with an independent JavaScript flood fill using 8-connectivity, which is the
// connectivity cv.findContours uses for the foreground (OpenCV docs: "Contours: Getting Started";
// Suzuki & Abe 1985). The grid is then rendered at f pixels per bead into a PNG. "Hard" cases add something
// a real photo has and the grid does not: a lighting gradient, lines thinner than a bead, noise, or an off-grid scale.
// No randomness without a fixed seed: the set is identical on every run.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(DIR, 'images');

// ---------- tiny PNG encoder (RGB, 8 bit, filter 0) ----------
const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
export function encodePng(w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; rgb.copy ? rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3) : raw.set(rgb.subarray(y * w * 3, (y + 1) * w * 3), y * (w * 3 + 1) + 1); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ---------- seeded RNG (mulberry32) ----------
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = (r) => { const u = Math.max(1e-9, r()), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

// ---------- bead grid helpers ----------
const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
const P = {   // bead-like colors, far apart so the right answer is unambiguous
  white: [245, 245, 240], black: [25, 25, 30], red: [214, 40, 40], blue: [40, 80, 200], yellow: [250, 210, 40],
  green: [40, 160, 70], orange: [240, 130, 30], purple: [130, 60, 170], pink: [245, 140, 180], brown: [120, 70, 40],
  sky: [120, 190, 240], tan: [225, 190, 140], grey: [140, 140, 145], teal: [30, 150, 150], lime: [170, 220, 60],
  navy: [25, 35, 90], beige: [240, 225, 190], maroon: [110, 20, 40],
};
class Grid {
  constructor(w, h, bg) { this.w = w; this.h = h; this.a = new Uint8Array(w * h).fill(bg); }
  set(x, y, c) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.a[y * this.w + x] = c; }
  get(x, y) { return this.a[y * this.w + x]; }
  rect(x0, y0, w, h, c) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) this.set(x, y, c); return this; }
  disc(cx, cy, r, c) { for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) this.set(x, y, c); return this; }
  ring(cx, cy, r0, r1, c) { for (let y = Math.floor(cy - r1); y <= cy + r1; y++) for (let x = Math.floor(cx - r1); x <= cx + r1; x++) { const d = (x - cx) ** 2 + (y - cy) ** 2; if (d <= r1 * r1 && d >= r0 * r0) this.set(x, y, c); } return this; }
  hline(x0, x1, y, c) { for (let x = x0; x <= x1; x++) this.set(x, y, c); return this; }
  vline(x, y0, y1, c) { for (let y = y0; y <= y1; y++) this.set(x, y, c); return this; }
  art(x0, y0, rows, map) { rows.forEach((row, y) => [...row].forEach((ch, x) => { if (map[ch] !== undefined) this.set(x0 + x, y0 + y, map[ch]); })); return this; }
}

/** Ground truth from the grid: beads and 8-connected regions per palette index. */
export function truthOf(grid, palette) {
  const { w, h, a } = grid;
  const seen = new Uint8Array(w * h);
  const beads = new Array(palette.length).fill(0), regions = new Array(palette.length).fill(0);
  for (let i = 0; i < a.length; i++) beads[a[i]]++;
  for (let i = 0; i < a.length; i++) {
    if (seen[i]) continue;
    const c = a[i]; regions[c]++;
    const stack = [i]; seen[i] = 1;
    while (stack.length) {
      const j = stack.pop(), x = j % w, y = (j / w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if ((dx || dy) && nx >= 0 && ny >= 0 && nx < w && ny < h) { const k = ny * w + nx; if (!seen[k] && a[k] === c) { seen[k] = 1; stack.push(k); } }
      }
    }
  }
  return palette.map((c, i) => ({ hex: hex(c), r: c[0], g: c[1], b: c[2], beads: beads[i], regions: regions[i] })).filter((c) => c.beads > 0);
}

/** Render the grid at f px per bead. `fx(x, y, rgb)` may change each output pixel (gradient, noise). */
function render(grid, palette, f, fx) {
  const W = Math.round(grid.w * f), H = Math.round(grid.h * f);
  const rgb = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const bx = Math.min(grid.w - 1, Math.floor(x / f)), by = Math.min(grid.h - 1, Math.floor(y / f));
    let c = palette[grid.get(bx, by)];
    if (fx) c = fx(x, y, c, bx, by, W, H);
    const i = (y * W + x) * 3;
    rgb[i] = clamp(c[0]); rgb[i + 1] = clamp(c[1]); rgb[i + 2] = clamp(c[2]);
  }
  return { W, H, rgb };
}
const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));

// ---------- the cases ----------
const cases = [];
function add(name, board, f, palette, grid, { kind = 'flat', note = '', fx = null, truthPalette = palette } = {}) {
  cases.push({ name, board, f, palette, grid, kind, note, fx, truthPalette });
}
const pal = (...names) => names.map((n) => P[n]);

// flat-color shapes
{ const p = pal('red', 'white', 'blue'); const g = new Grid(29, 29, 1); g.rect(0, 0, 10, 29, 0).rect(19, 0, 10, 29, 2);
  add('flag-3-stripes', 29, 10, p, g, { note: 'three vertical stripes' }); }
{ const p = pal('white', 'red', 'blue', 'yellow', 'green'); const g = new Grid(32, 32, 0);
  g.rect(3, 3, 10, 10, 1).rect(19, 3, 10, 10, 2).rect(3, 19, 10, 10, 3).rect(19, 19, 10, 10, 4);
  add('four-squares', 32, 8, p, g, { note: 'four squares on white' }); }
{ const p = pal('sky', 'yellow', 'pink', 'green'); const g = new Grid(58, 58, 0);
  g.disc(15, 15, 9, 1).disc(42, 20, 11, 2).disc(28, 43, 10, 3);
  add('three-discs', 58, 8, p, g, { note: 'three discs' }); }
{ const p = pal('black', 'white'); const g = new Grid(29, 29, 1);
  for (let y = 0; y < 29; y++) for (let x = 0; x < 29; x++) if ((((x / 4) | 0) + ((y / 4) | 0)) % 2 === 0) g.set(x, y, 0);
  add('checkerboard', 29, 10, p, g, { note: 'blocks touch at corners, so each color is one 8-connected region' }); }
{ const p = pal('white', 'red', 'maroon'); const g = new Grid(29, 29, 0);
  g.art(4, 5, ['  XX   XX  ', ' XXXX XXXX ', 'XXXXXXXXXXX', 'XXXXXXXXXXX', 'XXXXXXXXXXX', ' XXXXXXXXX ', '  XXXXXXX  ', '   XXXXX   ', '    XXX    ', '     X     '].map((r) => r), { X: 1 });
  g.art(4, 5, ['  OO   OO  ', ' O  O O  O ', 'O    O    O', 'O         O', 'O         O', ' O       O ', '  O     O  ', '   O   O   ', '    O O    ', '     O     '], { O: 2 });
  add('heart-outline', 29, 12, p, g, { note: 'red heart with a dark outline (keychain style)' }); }
{ const p = pal('white', 'yellow', 'black'); const g = new Grid(32, 32, 0);
  g.disc(15.5, 15.5, 13, 1).rect(10, 10, 3, 4, 2).rect(19, 10, 3, 4, 2).hline(10, 21, 22, 2).set(9, 21, 2); g.set(22, 21, 2);
  add('smiley', 32, 8, p, g, { note: 'face with two eyes and a mouth' }); }
{ const p = pal('white', 'red', 'beige', 'black', 'tan'); const g = new Grid(32, 32, 0);
  g.art(4, 3, [
    '        KKKKKKKK        ', '      KKRRRRRRRRKK      ', '     KRRWWRRRRWWRRK     ', '    KRRRWWRRRRWWRRRK    ',
    '   KRRRRRRRRRRRRRRRRK   ', '   KRRWWRRRRRRRRWWRRK   ', '  KRRRWWRRRRRRRRWWRRRK  ', '  KRRRRRRRWWWWRRRRRRRK  ',
    '  KRRRRRRRWWWWRRRRRRRK  ', '  KKKKKKKKKKKKKKKKKKKK  ', '      KTTTTTTTTTTK      ', '      KTTKTTTTKTTK      ',
    '      KTTKTTTTKTTK      ', '      KTTTTTTTTTTK      ', '      KTTTTTTTTTTK      ', '       KKKKKKKKKK       '], { K: 3, R: 1, W: 2, T: 4 });
  add('mushroom-character', 32, 8, p, g, { note: 'simple game character: cap, five spots, stem, outline' }); }
{ const p = pal('sky', 'white', 'navy'); const g = new Grid(32, 32, 0);
  g.art(6, 4, [
    '      WWWWWWWW      ', '    WWWWWWWWWWWW    ', '   WWWWWWWWWWWWWW   ', '  WWWNNWWWWWWNNWWW  ', '  WWNNNNWWWWNNNNWW  ',
    '  WWNNNNWWWWNNNNWW  ', '  WWWNNWWWWWWNNWWW  ', '  WWWWWWWWWWWWWWWW  ', '  WWWWWWWWWWWWWWWW  ', '  WWWWWWWWWWWWWWWW  ',
    '  WWWWWWWWWWWWWWWW  ', '  WWWWWWWWWWWWWWWW  ', '  WWWWWWWWWWWWWWWW  ', '  WW  WWWW  WWWW WW ', '  W    WW    WW   W '], { W: 1, N: 2 });
  add('ghost-character', 32, 8, p, g, { note: 'ghost with two eyes; wavy hem cuts the sky into pockets' }); }
{ const p = pal('navy', 'yellow', 'white'); const g = new Grid(58, 58, 0);
  for (let y = 0; y < 58; y++) for (let x = 0; x < 58; x++) { const dx = x - 29, dy = y - 29, ang = Math.atan2(dy, dx), r = Math.hypot(dx, dy);
    const R = 12 + 10 * Math.max(0, Math.cos(5 * (ang + Math.PI / 2))) ** 1; if (r <= R) g.set(x, y, 1); }
  [[6, 6], [50, 8], [8, 50], [48, 49], [30, 4]].forEach(([x, y]) => g.rect(x, y, 2, 2, 2));
  add('star-and-sparkles', 58, 8, p, g, { note: 'star with five 2x2 sparkles (each one is a tiny region)' }); }
{ const p = pal('red', 'orange', 'yellow', 'green', 'blue', 'navy', 'purple'); const g = new Grid(64, 42, 0);
  for (let i = 0; i < 7; i++) g.rect(0, i * 6, 64, 6, i);
  add('rainbow-bands', 64, 8, p, g, { note: 'seven horizontal bands' }); }
{ const p = pal('white', 'red', 'blue', 'green'); const g = new Grid(64, 64, 0);
  for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) g.disc(5 + i * 10.6, 5 + j * 10.6, 2.6, 1 + ((i + j) % 3));
  add('polka-dots', 64, 8, p, g, { note: '36 dots in three colors' }); }
{ const p = pal('beige', 'navy', 'red'); const g = new Grid(58, 29, 0);
  g.rect(6, 5, 4, 19, 1).rect(20, 5, 4, 19, 1).rect(10, 13, 10, 4, 1).rect(30, 5, 4, 19, 1).rect(30, 5, 0, 0, 1);
  g.rect(40, 5, 12, 4, 2).rect(44, 9, 4, 11, 2).rect(40, 20, 12, 4, 2);
  add('letters-HI', 58, 8, p, g, { note: 'letters H, l and I' }); }
{ const p = pal('sky', 'green', 'brown', 'red'); const g = new Grid(29, 29, 0);
  for (let y = 3; y < 20; y++) { const half = Math.floor((y - 3) * 0.6); g.hline(14 - half, 14 + half, y, 1); }
  g.rect(12, 20, 5, 7, 2); [[11, 10], [17, 13], [13, 16], [9, 17], [19, 17]].forEach(([x, y]) => g.rect(x, y, 2, 1, 3));
  add('tree-with-apples', 29, 12, p, g, { note: 'tree with five 2-bead apples (tiny regions)' }); }
{ const p = pal('sky', 'white', 'red', 'brown', 'yellow', 'green', 'grey', 'navy'); const g = new Grid(64, 48, 0);
  g.rect(0, 40, 64, 8, 5).rect(14, 20, 36, 20, 1).rect(40, 10, 5, 10, 6);
  for (let y = 8; y < 20; y++) g.hline(32 - (y - 8) * 1.6 - 2 | 0, 32 + (y - 8) * 1.6 + 2 | 0, y, 2);
  g.rect(28, 28, 8, 12, 3).rect(18, 25, 6, 6, 4).rect(40, 25, 6, 6, 4).disc(55, 7, 4, 4).rect(2, 3, 10, 3, 1).rect(4, 2, 6, 1, 1);
  g.rect(18, 25, 6, 1, 7).rect(40, 25, 6, 1, 7);
  add('house-scene', 64, 8, p, g, { note: 'eight colors: sky, walls, roof, door, windows, grass, chimney, sun, cloud' }); }
{ const names = ['red', 'orange', 'yellow', 'lime', 'green', 'teal', 'sky', 'blue', 'navy', 'purple', 'pink', 'brown'];
  const p = pal(...names); const g = new Grid(64, 48, 0);
  names.forEach((_, i) => g.rect((i % 4) * 16, ((i / 4) | 0) * 16, 16, 16, i));
  add('twelve-blocks', 64, 8, p, g, { note: 'twelve color blocks (needs the 12-color setting)' }); }
{ const names = ['red', 'orange', 'yellow', 'lime', 'green', 'teal', 'sky', 'blue', 'navy', 'purple', 'pink', 'brown', 'white', 'black', 'grey', 'maroon'];
  const p = pal(...names); const g = new Grid(128, 64, 0);
  names.forEach((_, i) => g.rect((i % 8) * 16, ((i / 8) | 0) * 32, 16, 32, i));
  add('sixteen-blocks', 128, 8, p, g, { note: 'sixteen color blocks on the largest board' }); }
{ const p = pal('white', 'purple', 'orange'); const g = new Grid(58, 58, 0);
  g.ring(29, 29, 14, 22, 1).disc(29, 29, 8, 2).disc(29, 29, 3, 1);
  add('ring-with-center', 58, 8, p, g, { note: 'purple ring and a purple dot inside an orange disc (nested regions)' }); }
{ const p = pal('white', 'blue', 'red'); const g = new Grid(32, 32, 0);
  g.rect(4, 4, 24, 24, 1); [[8, 8], [20, 9], [14, 15], [9, 21], [22, 22]].forEach(([x, y]) => g.set(x, y, 2));
  add('single-bead-dots', 32, 8, p, g, { note: 'five single red beads inside a blue square' }); }

// hard cases
{ const p = pal('beige', 'red', 'blue', 'green'); const g = new Grid(32, 32, 0);
  g.rect(4, 6, 9, 9, 1).rect(19, 6, 9, 9, 2).disc(16, 23, 5, 3);
  add('gradient-lighting', 32, 8, p, g, { kind: 'hard', note: 'shapes on a background lit from the top: one background color, brightness ramps by 110 levels',
    fx: (x, y, c, bx, by, W, H) => (g.get(bx, by) === 0 ? c.map((v) => v + 55 - 110 * y / (H - 1)) : c) }); }
{ const p = pal('sky', 'yellow', 'green'); const g = new Grid(58, 40, 0);
  g.disc(44, 11, 6, 1).rect(0, 30, 58, 10, 2);
  add('gradient-sky', 58, 8, p, g, { kind: 'hard', note: 'sun over grass under a sky that fades from deep blue to pale',
    fx: (x, y, c, bx, by, W, H) => (g.get(bx, by) === 0 ? [c[0] - 70 + 140 * y / (H * 0.75), c[1] - 50 + 100 * y / (H * 0.75), c[2]] : c) }); }
{ const p = pal('white', 'black', 'red'); const g = new Grid(29, 29, 0);
  g.vline(6, 3, 25, 1).vline(14, 3, 25, 1).hline(3, 25, 14, 2).vline(22, 3, 25, 2);
  // thin lines: one bead wide on the grid, but only 2 px of the 10 px bead are painted (a fine pen stroke)
  add('thin-lines', 29, 10, p, g, { kind: 'hard', note: 'pen-thin lines: the line covers 2 of the 10 pixels of its bead column',
    fx: (x, y, c, bx, by) => { const v = g.get(bx, by); if (v === 0) return c; const vertical = !(v === 2 && by === 14 && bx !== 22);
      const off = vertical ? x - bx * 10 : y - by * 10; return off >= 4 && off < 6 ? c : P.white; } }); }
{ const p = pal('white', 'black', 'red'); const g = new Grid(64, 64, 0);
  for (let i = 0; i < 6; i++) g.vline(5 + i * 10, 4, 59, 1); for (let j = 0; j < 3; j++) g.hline(2, 61, 15 + j * 17, 2);
  add('one-bead-lines', 64, 8, p, g, { kind: 'hard', note: 'grid of lines exactly one bead wide (the median filter treats them as noise)' }); }
{ const p = pal('white', 'red', 'blue', 'yellow'); const g = new Grid(32, 32, 0); const r = rng(7);
  g.rect(3, 3, 12, 12, 1).rect(17, 3, 12, 12, 2).rect(9, 18, 14, 11, 3);
  add('noise-gaussian', 32, 8, p, g, { kind: 'hard', note: 'Gaussian sensor noise, sigma 28 per channel', fx: (x, y, c) => c.map((v) => v + 28 * gauss(r)) }); }
{ const p = pal('green', 'white', 'purple'); const g = new Grid(58, 58, 0); const r = rng(11);
  g.disc(20, 22, 12, 1).rect(34, 30, 18, 20, 2);
  add('noise-salt-pepper', 58, 6, p, g, { kind: 'hard', note: '6% of pixels replaced by pure black or white specks',
    fx: (x, y, c) => { const t = r(); return t < 0.03 ? [0, 0, 0] : t < 0.06 ? [255, 255, 255] : c; } }); }
{ const p = pal('white', 'red', 'navy', 'yellow'); const g = new Grid(29, 29, 0);
  g.rect(3, 3, 10, 10, 1).rect(16, 4, 10, 9, 2).disc(14, 21, 5, 3);
  add('off-grid-scale', 29, 10.37, p, g, { kind: 'hard', note: 'bead edges do not line up with the resize grid (10.37 px per bead), so edge beads mix two colors' }); }

// ---------- write ----------
export function build() {
  fs.mkdirSync(OUT, { recursive: true });
  const truth = [];
  for (const c of cases) {
    const { W, H, rgb } = render(c.grid, c.palette, c.f, c.fx);
    if (Math.max(W, H) > 1024) throw new Error(`${c.name}: ${W}x${H} exceeds the 1024 px input cap`);
    const file = `${c.name}.png`;
    fs.writeFileSync(path.join(OUT, file), encodePng(W, H, rgb));
    const colors = truthOf(c.grid, c.truthPalette);
    const paletteSize = [8, 12, 16].find((k) => k >= colors.length);
    truth.push({ name: c.name, file, kind: c.kind, note: c.note, board: c.board, beadsHigh: c.grid.h, pxPerBead: c.f,
      width: W, height: H, paletteSize, totalBeads: c.grid.w * c.grid.h, colors });
  }
  fs.writeFileSync(path.join(DIR, 'truth.json'), JSON.stringify(truth, null, 1) + '\n');
  return truth;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const t = build();
  console.log(`wrote ${t.length} images to ${path.relative(process.cwd(), OUT)} (${t.filter((c) => c.kind === 'flat').length} flat, ${t.filter((c) => c.kind === 'hard').length} hard) + truth.json`);
  for (const c of t) console.log(`  ${c.name.padEnd(20)} ${String(c.board).padStart(3)}x${String(c.beadsHigh).padEnd(3)} ${c.colors.length} colors, ${c.colors.reduce((a, x) => a + x.regions, 0)} regions`);
}
