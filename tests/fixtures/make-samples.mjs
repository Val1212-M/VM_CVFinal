// Generates the two sample photos used by the tests and the README (owner: Quinn, qa-test-engineer).
// Pure Node (zlib only): writes real RGB PNGs. Run: node tests/fixtures/make-samples.mjs
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

function png(w, h, rgb) {
  const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = (b) => { let c = ~0; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length); b.write(t, 4); d.copy(b, 8);
    b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w); ihdr.writeUInt32BE(h, 4); ihdr.set([8, 2, 0, 0, 0], 8);
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); }
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const noise = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };

function landscape(W = 960, H = 640) {
  const buf = Buffer.alloc(W * H * 3);
  const ridge = (x, f, a, o) => o + a * (Math.sin(x * f) * 0.6 + Math.sin(x * f * 2.3 + 1.7) * 0.3 + Math.sin(x * f * 5.1 + 0.4) * 0.1);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let c;
    const t = y / H;
    c = mix([255, 140, 90], [70, 120, 220], Math.min(1, Math.max(0, 1 - t * 1.9)));      // sunset sky
    const sd = Math.hypot(x - W * 0.7, y - H * 0.33);
    if (sd < 70) c = mix([255, 236, 120], [255, 200, 80], sd / 70);                        // sun
    else if (sd < 120) c = mix(c, [255, 220, 140], (1 - (sd - 70) / 50) * 0.5);           // glow
    if (y > ridge(x, 0.006, 70, H * 0.42)) c = mix([120, 90, 170], [90, 70, 140], (y - H * 0.4) / (H * 0.3));   // far mountains
    if (y > ridge(x + 300, 0.011, 45, H * 0.55)) c = mix([60, 140, 90], [40, 110, 70], noise(x, y) * 0.4);      // hills
    if (y > H * 0.72) {                                                                     // lake with reflection
      const ry = H * 0.72 - (y - H * 0.72);
      const sky = mix([255, 140, 90], [70, 120, 220], Math.min(1, Math.max(0, 1 - (ry / H) * 1.9)));
      const back = y < H * 0.78 ? (x / W < 0.5 ? [50, 120, 80] : [100, 80, 160]) : sky;
      c = mix(mix(sky, back, 0.35), [30, 90, 150], 0.5 + 0.04 * Math.sin(y * 0.25 + Math.sin(x * 0.01) * 3));
    }
    if (y > H * 0.9) c = mix([200, 170, 110], [170, 140, 90], noise(x * 2, y));             // sand
    const n = (noise(x, y) - 0.5) * 18;
    const i = (y * W + x) * 3;
    buf[i] = Math.max(0, Math.min(255, c[0] + n)); buf[i + 1] = Math.max(0, Math.min(255, c[1] + n)); buf[i + 2] = Math.max(0, Math.min(255, c[2] + n));
  }
  return png(W, H, buf);
}

function character(W = 640, H = 640) {
  const buf = Buffer.alloc(W * H * 3);
  const inEllipse = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  const inRect = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let c = mix([120, 220, 255], [255, 170, 220], (x + y) / (W + H));                      // pastel background
    if (inEllipse(x, y, 320, 600, 260, 40)) c = [90, 110, 140];                             // shadow
    if (inRect(x, y, 230, 430, 290, 590) || inRect(x, y, 350, 430, 410, 590)) c = [40, 60, 120];  // legs
    if (inEllipse(x, y, 320, 400, 150, 130)) c = [250, 120, 40];                            // body (orange)
    if (inEllipse(x, y, 320, 420, 80, 70)) c = [255, 220, 150];                             // belly
    if (inEllipse(x, y, 320, 210, 140, 120)) c = [250, 120, 40];                            // head
    if (inEllipse(x, y, 215, 110, 35, 55) || inEllipse(x, y, 425, 110, 35, 55)) c = [250, 120, 40];  // ears
    if (inEllipse(x, y, 215, 115, 18, 32) || inEllipse(x, y, 425, 115, 18, 32)) c = [255, 160, 180]; // inner ears
    if (inEllipse(x, y, 270, 200, 30, 36) || inEllipse(x, y, 370, 200, 30, 36)) c = [255, 255, 255]; // eyes
    if (inEllipse(x, y, 275, 207, 15, 19) || inEllipse(x, y, 375, 207, 15, 19)) c = [30, 30, 40];    // pupils
    if (inEllipse(x, y, 320, 255, 18, 12)) c = [200, 40, 80];                               // nose
    if (inEllipse(x, y, 240, 260, 20, 12) || inEllipse(x, y, 400, 260, 20, 12)) c = mix(c, [255, 120, 140], 0.6); // cheeks
    if (inEllipse(x, y, 160, 380, 40, 70) || inEllipse(x, y, 480, 380, 40, 70)) c = [230, 100, 30];  // arms
    if (inRect(x, y, 520, 250, 535, 420)) c = [120, 80, 40];                                // wand stick
    if (inEllipse(x, y, 528, 235, 34, 34)) c = [255, 230, 60];                              // star-ish ball
    const n = (noise(x, y) - 0.5) * 10;
    const i = (y * W + x) * 3;
    buf[i] = Math.max(0, Math.min(255, c[0] + n)); buf[i + 1] = Math.max(0, Math.min(255, c[1] + n)); buf[i + 2] = Math.max(0, Math.min(255, c[2] + n));
  }
  return png(W, H, buf);
}

fs.writeFileSync(path.join(here, 'landscape.png'), landscape());
fs.writeFileSync(path.join(here, 'character.png'), character());
console.log('wrote', ['landscape.png', 'character.png'].map((f) => `${f} ${fs.statSync(path.join(here, f)).size} B`).join(', '));
