// Evaluation runner (owner: Quinn, qa-test-engineer). Run: node tests/eval/run-eval.mjs   (or: npm run eval)
//
// Runs the REAL pipeline on every image of tests/eval/: Chromium (Playwright) opens the app served with the Netlify
// headers, and each image goes through the app's own path (toCappedImageData -> CvClient -> classic Web Worker ->
// OpenCV.js 4.13.0 Wasm -> src/cv/pixelate.js). Nothing is mocked. The numbers in docs/evaluation.md and on the
// How it works page are written by this script from that run, never by hand.
//
// Metrics, per image and per true color (true palette from tests/eval/truth.json):
//   palette error   true colors are matched one-to-one to recovered colors with the Hungarian algorithm on CIE76 ΔE
//                   (Lab, D65); we report the mean ΔE of the matched pairs, and the mean RGB distance (0-441)
//   bead error      |true beads - recovered beads| of each matched color (cv.calcHist output), mean per color and as %
//   region error    |true regions - recovered regions| of each matched color (cv.findContours output), mean per color
//   extra / missing recovered colors with no true partner (k-means is asked for 8, 12 or 16 colors) / true colors lost
// A missing true color counts its full bead and region count as error and its ΔE to the nearest recovered color.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { encodePng } from './make-eval-set.mjs';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch { ({ chromium } = require(path.join(process.env.NODE_PATH || '/opt/node22/lib/node_modules', 'playwright'))); }

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(DIR, '..', '..');
const PORT = Number(process.env.EVAL_PORT || 8131);
const BASE = `http://127.0.0.1:${PORT}`;
const SEED = 20261211;                       // fixed k-means seed (cv.setRNGSeed) so the run is reproducible
const CONFIGS = [
  { id: 'median', label: 'Median (app default)', smoothing: 'median' },
  { id: 'none', label: 'Smoothing off', smoothing: 'none' },
  // ablation: the app before the similar-color merge was added (the fix the evaluation itself led to)
  { id: 'median-raw', label: 'Median, no similar-color merge (before the fix)', smoothing: 'median', mergeSimilar: false },
];

// ---------- color math ----------
function lab([r, g, b]) {
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const R = lin(r), G = lin(g), B = lin(b);
  const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}
const dE = (a, b) => { const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
const dRGB = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Hungarian algorithm (Kuhn-Munkres, O(n^2 m)) for an n x m cost matrix with n <= m. Returns col index per row. */
export function hungarian(cost) {
  const n = cost.length, m = cost[0]?.length || 0;
  if (n === 0) return [];
  if (n > m) throw new Error('hungarian: need rows <= cols');
  const INF = 1e18, u = new Array(n + 1).fill(0), v = new Array(m + 1).fill(0), p = new Array(m + 1).fill(0), way = new Array(m + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i; let j0 = 0; const minv = new Array(m + 1).fill(INF), used = new Array(m + 1).fill(false);
    do {
      used[j0] = true; const i0 = p[j0]; let delta = INF, j1 = 0;
      for (let j = 1; j <= m; j++) if (!used[j]) {
        const cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
        if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
        if (minv[j] < delta) { delta = minv[j]; j1 = j; }
      }
      for (let j = 0; j <= m; j++) { if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta; }
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const ans = new Array(n).fill(-1);
  for (let j = 1; j <= m; j++) if (p[j]) ans[p[j] - 1] = j - 1;
  return ans;
}

/** Compare one recovered palette (pipeline output) with the truth. Exported for the unit test. */
export function score(truthColors, palette) {
  const T = truthColors.map((c) => [c.r, c.g, c.b]), R = palette.map((c) => [c.r, c.g, c.b]);
  const perColor = [];
  let match;                                                   // match[t] = index into palette, or -1
  if (T.length <= R.length) match = hungarian(T.map((t) => R.map((r) => dE(t, r))));
  else {
    const back = hungarian(R.map((r) => T.map((t) => dE(t, r))));
    match = new Array(T.length).fill(-1); back.forEach((t, r) => { match[t] = r; });
  }
  truthColors.forEach((tc, i) => {
    const j = match[i];
    if (j >= 0) {
      const rc = palette[j];
      perColor.push({ hex: tc.hex, got: rc.hex, dE: dE(T[i], R[j]), dRGB: dRGB(T[i], R[j]), beads: tc.beads, gotBeads: rc.count,
        beadErr: Math.abs(tc.beads - rc.count), regions: tc.regions, gotRegions: rc.regions, regionErr: Math.abs(tc.regions - rc.regions), missing: false });
    } else {
      const near = R.reduce((best, r) => Math.min(best, dE(T[i], r)), Infinity);
      const nearRgb = R.reduce((best, r) => Math.min(best, dRGB(T[i], r)), Infinity);
      perColor.push({ hex: tc.hex, got: null, dE: near, dRGB: nearRgb, beads: tc.beads, gotBeads: 0, beadErr: tc.beads,
        regions: tc.regions, gotRegions: 0, regionErr: tc.regions, missing: true });
    }
  });
  const used = new Set(match.filter((j) => j >= 0));
  const extra = palette.filter((_, j) => !used.has(j));
  const mean = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);
  const totalBeads = truthColors.reduce((s, c) => s + c.beads, 0);
  return {
    perColor,
    paletteDE: mean(perColor.map((c) => c.dE)),
    paletteRGB: mean(perColor.map((c) => c.dRGB)),
    beadErr: mean(perColor.map((c) => c.beadErr)),
    beadErrPct: 100 * perColor.reduce((s, c) => s + c.beadErr, 0) / totalBeads,
    regionErr: mean(perColor.map((c) => c.regionErr)),
    regionExact: perColor.filter((c) => c.regionErr === 0).length / perColor.length,
    beadExact: perColor.filter((c) => c.beadErr === 0).length / perColor.length,
    extraColors: extra.length, extraBeads: extra.reduce((s, c) => s + c.count, 0),
    missingColors: perColor.filter((c) => c.missing).length,
  };
}

// ---------- run ----------
async function run() {
  const truth = JSON.parse(fs.readFileSync(path.join(DIR, 'truth.json'), 'utf8'));
  const server = spawn('python3', [path.join(ROOT, 'tests', 'serve-netlify.py'), String(PORT)], { stdio: 'ignore' });
  let browser;
  try {
    for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE + '/')).ok) break; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 100)); }
    browser = await chromium.launch();
    const page = await (await browser.newContext()).newPage();
    await page.goto(BASE + '/');
    await page.waitForSelector('[data-testid="engine"][data-state="ready"]', { timeout: 90_000 });
    const version = await page.getAttribute('[data-testid="engine"]', 'title');
    const rows = [];
    for (const t of truth) {
      for (const cfg of CONFIGS) {
        const out = await page.evaluate(async ({ file, settings }) => {
          const { toCappedImageData } = await import('/src/worker/cv-client.js');
          const bmp = await createImageBitmap(await (await fetch('/tests/eval/images/' + file)).blob());
          const img = toCappedImageData(bmp); bmp.close();
          const t0 = performance.now();
          const r = await window.__pixelArt.cv.pixelate(img, settings);
          return { w: r.w, h: r.h, ms: r.ms, roundTripMs: Math.round(performance.now() - t0), palette: r.palette, regions: r.regions,
            sprite: Array.from(r.sprite.data) };
        }, { file: t.file, settings: { spriteWidth: t.board, paletteSize: t.paletteSize, smoothing: cfg.smoothing, mergeSimilar: cfg.mergeSimilar !== false, mergeTiny: false, pattern: false, seed: SEED } });
        if (out.w !== t.board || out.h !== t.beadsHigh) throw new Error(`${t.name}: got ${out.w}x${out.h}, expected ${t.board}x${t.beadsHigh}`);
        const s = score(t.colors, out.palette);
        rows.push({ name: t.name, kind: t.kind, note: t.note, config: cfg.id, board: t.board, beadsHigh: t.beadsHigh, paletteSize: t.paletteSize,
          trueColors: t.colors.length, gotColors: out.palette.length, trueRegions: t.colors.reduce((a, c) => a + c.regions, 0),
          gotRegions: out.regions.total, regionTotalErr: Math.abs(t.colors.reduce((a, c) => a + c.regions, 0) - out.regions.total), ms: out.ms, roundTripMs: out.roundTripMs, ...s, palette: out.palette.map(({ hex, count, regions }) => ({ hex, count, regions })), sprite: out.sprite });
        process.stdout.write('.');
      }
    }
    process.stdout.write('\n');
    return { rows, truth, version };
  } finally {
    await browser?.close();
    server.kill();
  }
}

// ---------- report ----------
const f1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
const f2 = (x) => (Math.round(x * 100) / 100).toFixed(2);
const pct = (x) => `${Math.round(x * 100)}%`;
function summarize(rows) {
  const mean = (k) => rows.reduce((s, r) => s + r[k], 0) / (rows.length || 1);
  const colors = rows.flatMap((r) => r.perColor);
  return { n: rows.length, paletteDE: mean('paletteDE'), paletteRGB: mean('paletteRGB'), beadErrPct: mean('beadErrPct'),
    beadErr: colors.reduce((s, c) => s + c.beadErr, 0) / colors.length, regionErr: colors.reduce((s, c) => s + c.regionErr, 0) / colors.length,
    regionExact: colors.filter((c) => c.regionErr === 0).length / colors.length, beadExact: colors.filter((c) => c.beadErr === 0).length / colors.length,
    imagesAllRegionsRight: rows.filter((r) => r.perColor.every((c) => c.regionErr === 0) && r.regionTotalErr === 0).length,
    regionTotalErr: mean('regionTotalErr'), colorsRight: rows.filter((r) => r.gotColors === r.trueColors && r.missingColors === 0).length,
    extraColors: rows.reduce((s, r) => s + r.extraColors, 0), missingColors: rows.reduce((s, r) => s + r.missingColors, 0), ms: mean('ms') };
}

function pickFailures(rows) {
  const def = rows.filter((r) => r.config === 'median');
  const bad = (r) => r.paletteDE + 5 * r.regionErr + r.beadErrPct;
  const worst = (pred) => def.filter(pred).sort((a, b) => bad(b) - bad(a))[0];
  // the worst gradient, and the sub-bead line case (a thin line lost at a small board size)
  return [worst((r) => r.name.startsWith('gradient')), def.find((r) => r.name === 'thin-lines')].filter(Boolean);
}

function explain(r, off) {
  const lost = r.perColor.filter((c) => c.missing);
  if (r.name.startsWith('gradient')) {
    const bg = [...r.perColor].sort((a, b) => b.beads - a.beads)[0];
    return `In the design the background is one color, but here it is lit unevenly, so its brightness ramps from top to ` +
      `bottom. k-means only sees color distances: it was given ${r.paletteSize} clusters for ${r.trueColors} real colors and ` +
      `spent the spare ones on slices of the ramp, which are clearly different shades (more than ΔE 3 apart), so the ` +
      `similar-color merge correctly keeps them. The background came back as ${r.extraColors + 1} bands: the shade matched ` +
      `to it covers only ${bg.gotBeads} of its ${bg.beads} beads and ${r.extraColors} extra colors took the other ${r.extraBeads}. ` +
      `The pattern has ${r.gotRegions} regions instead of ${r.trueRegions}, and the shopping list asks for ${r.extraColors + 1} ` +
      `background colors. Turning smoothing off does not help (${f1(off.beadErrPct)}% of beads off, ${off.gotRegions} regions). ` +
      `The median filter also clips the square corners (${r.perColor[1].beads} → ${r.perColor[1].gotBeads} beads). ` +
      `Fix it in the photo (even light): the app cannot tell a lighting ramp from real shading, and 8 is the smallest palette it offers.`;
  }
  const lineColors = r.perColor.filter((c) => c.beads < r.perColor[0].beads);
  return `Each line covers only 2 of the 10 pixels of its bead, so shrinking with INTER_AREA turns every line bead into ` +
    `a blend of about 20% ink and 80% paper. ${lost.length ? `With the median filter (the default) ${lost.map((c) => c.hex).join(', ')} disappeared ` +
    `completely and ` : ''}the red line came back as ${r.perColor.find((c) => c.hex === '#d62828').gotRegions} pale pink spots ` +
    `(${r.perColor.find((c) => c.hex === '#d62828').got || 'lost'}, ΔE ${f1(r.perColor.find((c) => c.hex === '#d62828').dE)} from the true red), ` +
    `because the median keeps only the beads where lines cross. With smoothing off every line survives in the right place ` +
    `(${off.gotRegions} of ${off.trueRegions} regions, ${f1(off.beadErrPct)}% of beads off), but in the blended colors ` +
    `(${off.perColor.filter((c) => lineColors.includes(r.perColor.find((x) => x.hex === c.hex))).map((c) => `${c.hex} → ${c.got}`).join(', ')}; ` +
    `palette error ΔE ${f2(off.paletteDE)}). A bead holds one color, so a line thinner than a bead cannot keep its color; ` +
    `draw lines at least one bead wide, turn smoothing off for line art, and pick the line beads by hand.`;
}

function upscale(sprite, w, h, f) {
  const rgb = Buffer.alloc(w * f * h * f * 3);
  for (let y = 0; y < h * f; y++) for (let x = 0; x < w * f; x++) {
    const i = (((y / f) | 0) * w + ((x / f) | 0)) * 4, o = (y * w * f + x) * 3;
    rgb[o] = sprite[i]; rgb[o + 1] = sprite[i + 1]; rgb[o + 2] = sprite[i + 2];
  }
  return encodePng(w * f, h * f, rgb);
}

function writeReports({ rows, truth, version }) {
  const date = new Date().toISOString().slice(0, 10);
  const S = {};
  for (const cfg of CONFIGS) for (const kind of ['flat', 'hard', 'all']) {
    S[`${cfg.id}:${kind}`] = summarize(rows.filter((r) => r.config === cfg.id && (kind === 'all' || r.kind === kind)));
  }
  const failures = pickFailures(rows);
  const assetsDir = path.join(ROOT, 'assets', 'eval');
  fs.mkdirSync(assetsDir, { recursive: true });
  for (const r of failures) {
    const t = truth.find((x) => x.name === r.name);
    fs.copyFileSync(path.join(DIR, 'images', t.file), path.join(assetsDir, `${r.name}-input.png`));
    fs.writeFileSync(path.join(assetsDir, `${r.name}-output.png`), upscale(r.sprite, r.board, r.beadsHigh, Math.max(1, Math.floor(t.pxPerBead))));
  }
  const slim = rows.map(({ sprite, ...r }) => r);
  fs.writeFileSync(path.join(DIR, 'results.json'), JSON.stringify({ date, seed: SEED, engine: version, configs: CONFIGS, summary: S, rows: slim }, null, 1) + '\n');

  // ---- docs/evaluation.md ----
  const L = [];
  L.push('# Evaluation: does the pattern match the design?', '');
  L.push(`_Generated by \`node tests/eval/run-eval.mjs\` on ${date} (${version}, k-means seed ${SEED}). Do not edit by hand: re-run the script._`, '');
  L.push('## Test set', '');
  L.push(`${truth.length} images generated by code (\`tests/eval/make-eval-set.mjs\`): ${truth.filter((t) => t.kind === 'flat').length} flat-color shapes and simple characters, and ` +
    `${truth.filter((t) => t.kind === 'hard').length} harder ones (lighting gradients, thin lines, noise, an off-grid scale). Each is drawn on a bead grid first, so the true ` +
    'palette, the beads per color and the 8-connected regions per color are known exactly (`tests/eval/truth.json`, counted with an independent ' +
    'JavaScript flood fill). Images are rendered at 6 to 12 px per bead, at board widths 29, 32, 58, 64 and 128.', '');
  L.push('## Method', '');
  L.push('Each image goes through the real app path in headless Chromium: `toCappedImageData` → `CvClient` → Web Worker → OpenCV.js 4.13.0 (Wasm) → ' +
    '`src/cv/pixelate.js`, with the board width of the design and the smallest palette size (8, 12 or 16) that can hold its true colors. ' +
    'Recovered colors are matched to true colors one-to-one with the Hungarian algorithm on CIE76 ΔE (Lab, D65). Merge tiny spots is off.', '');
  L.push('- **Palette error**: mean ΔE between each true color and its matched recovered color (ΔE ≈ 2.3 is a just-noticeable difference); RGB distance in brackets (0–441).');
  L.push('- **Bead error**: |true − recovered| beads per color (from `cv.calcHist`), as a mean per color and as a share of all beads.');
  L.push('- **Region error**: |true − recovered| regions per color (from `cv.findContours`), mean per color, and the share of colors with exactly the right count.');
  L.push('- **Extra / missing colors**: recovered colors with no true partner (k-means always hands out 8, 12 or 16 clusters) and true colors that were lost.', '');
  L.push('## Results', '');
  L.push('| Smoothing | Images | Palette ΔE (RGB) | Bead error per color | Beads off | Region error per color | Colors with exact regions | Images with all regions right | Extra colors | Missing colors | Worker ms |');
  L.push('|---|---|---|---|---|---|---|---|---|---|---|');
  for (const cfg of CONFIGS) for (const kind of ['flat', 'hard', 'all']) {
    const s = S[`${cfg.id}:${kind}`];
    L.push(`| ${cfg.label}, ${kind} | ${s.n} | ${f2(s.paletteDE)} (${f1(s.paletteRGB)}) | ${f1(s.beadErr)} | ${f1(s.beadErrPct)}% | ${f2(s.regionErr)} | ${pct(s.regionExact)} | ${s.imagesAllRegionsRight}/${s.n} | ${s.extraColors} | ${s.missingColors} | ${Math.round(s.ms)} |`);
  }
  L.push('', '## Per image (median smoothing, the app default)', '');
  L.push('| Image | Kind | Board | True colors | Palette ΔE | Beads off | True regions | Found regions | Region error per color | Extra colors |');
  L.push('|---|---|---|---|---|---|---|---|---|---|');
  for (const r of rows.filter((x) => x.config === 'median')) {
    L.push(`| ${r.name} | ${r.kind} | ${r.board}×${r.beadsHigh} | ${r.trueColors} | ${f2(r.paletteDE)} | ${f1(r.beadErrPct)}% | ${r.trueRegions} | ${r.gotRegions} | ${f2(r.regionErr)} | ${r.extraColors} |`);
  }
  L.push('', '## Per image (smoothing off)', '');
  L.push('| Image | Kind | Palette ΔE | Beads off | True regions | Found regions | Region error per color | Extra colors |');
  L.push('|---|---|---|---|---|---|---|---|');
  for (const r of rows.filter((x) => x.config === 'none')) {
    L.push(`| ${r.name} | ${r.kind} | ${f2(r.paletteDE)} | ${f1(r.beadErrPct)}% | ${r.trueRegions} | ${r.gotRegions} | ${f2(r.regionErr)} | ${r.extraColors} |`);
  }
  L.push('', '## Two cases where the app gets it wrong', '');
  for (const r of failures) {
    L.push(`### ${r.name} (${r.note})`, '');
    L.push(`Input: \`assets/eval/${r.name}-input.png\` · Output: \`assets/eval/${r.name}-output.png\``, '');
    L.push(`![${r.name} input](../assets/eval/${r.name}-input.png) ![${r.name} output](../assets/eval/${r.name}-output.png)`, '');
    const off = rows.find((x) => x.name === r.name && x.config === 'none');
    L.push(explain(r, off), '');
    L.push('| True color | Recovered | ΔE | Beads (true → found) | Regions (true → found) |', '|---|---|---|---|---|');
    for (const c of r.perColor) L.push(`| ${c.hex} | ${c.got || 'lost'} | ${f1(c.dE)} | ${c.beads} → ${c.gotBeads} | ${c.regions} → ${c.gotRegions} |`);
    L.push('');
  }
  L.push('## Reproduce', '', '```bash', 'node tests/eval/make-eval-set.mjs   # regenerates the images and truth.json (deterministic)',
    'node tests/eval/run-eval.mjs        # runs the real pipeline in Chromium, rewrites this file, results.json and the How it works table', '```', '');
  fs.writeFileSync(path.join(ROOT, 'docs', 'evaluation.md'), L.join('\n'));

  // ---- How it works page: small table + two failures, between markers ----
  const H = [];
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  H.push(`<p class="caption">Measured on ${date} by <code>tests/eval/run-eval.mjs</code>: ${truth.length} generated images with known answers, run through the real app pipeline in Chromium. Full tables: <a href="https://github.com/val1212-m/vm_cvfinal/blob/main/docs/evaluation.md" rel="noopener noreferrer">docs/evaluation.md</a>.</p>`);
  H.push('<div class="table-scroll"><table class="eval" data-testid="eval-table">');
  H.push('<thead><tr><th scope="col">Images (median smoothing)</th><th scope="col">Palette error (ΔE)</th><th scope="col">Beads off</th><th scope="col">Region error per color</th><th scope="col">Colors with exact region count</th></tr></thead><tbody>');
  for (const kind of ['flat', 'hard', 'all']) {
    const s = S[`median:${kind}`];
    H.push(`<tr><th scope="row">${kind === 'flat' ? 'Flat shapes and characters' : kind === 'hard' ? 'Hard (gradients, thin lines, noise, off-grid)' : 'All'} (${s.n})</th><td>${f2(s.paletteDE)}</td><td>${f1(s.beadErrPct)}%</td><td>${f2(s.regionErr)}</td><td>${pct(s.regionExact)}</td></tr>`);
  }
  H.push('</tbody></table></div>');
  H.push('<p class="caption">ΔE below about 2.3 is hard to see. “Beads off” is the share of all beads counted for the wrong color.</p>');
  for (const r of failures) {
    H.push(`<h3>Where it goes wrong: ${esc(r.name.replace(/-/g, ' '))}</h3>`);
    H.push('<div class="eval-pair">');
    H.push(`<figure><img src="/assets/eval/${r.name}-input.png" alt="Input: ${esc(r.note)}" class="pixelated" loading="lazy"><figcaption class="caption">Input</figcaption></figure>`);
    H.push(`<figure><img src="/assets/eval/${r.name}-output.png" alt="Output pattern colors for ${esc(r.name)}" class="pixelated" loading="lazy"><figcaption class="caption">Output (${r.board} beads, ${r.paletteSize} colors)</figcaption></figure>`);
    H.push('</div>');
    H.push(`<p>${esc(explain(r, rows.find((x) => x.name === r.name && x.config === 'none')))}</p>`);
  }
  const hiw = path.join(ROOT, 'how-it-works.html');
  const page = fs.readFileSync(hiw, 'utf8');
  const a = page.indexOf('<!-- EVAL:START -->'), b = page.indexOf('<!-- EVAL:END -->');
  if (a < 0 || b < 0) throw new Error('how-it-works.html has no EVAL markers');
  fs.writeFileSync(hiw, page.slice(0, a + '<!-- EVAL:START -->'.length) + '\n' + H.map((l) => '      ' + l).join('\n') + '\n      ' + page.slice(b));
  // ---- README: headline table between markers ----
  const readme = path.join(ROOT, 'README.md');
  const md = fs.readFileSync(readme, 'utf8');
  const ra = md.indexOf('<!-- EVAL:START -->'), rb = md.indexOf('<!-- EVAL:END -->');
  if (ra >= 0 && rb > ra) {
    const R = [`_${date}, ${version}, seed ${SEED}; written by the script._`, '',
      '| Images | Smoothing | Palette error (ΔE) | Beads off | Region error per color | Images with every region right |', '|---|---|---|---|---|---|'];
    for (const cfg of CONFIGS.filter((c) => c.id !== 'median-raw')) for (const kind of ['flat', 'hard', 'all']) {
      const x = S[`${cfg.id}:${kind}`];
      R.push(`| ${kind} (${x.n}) | ${cfg.label} | ${f2(x.paletteDE)} | ${f1(x.beadErrPct)}% | ${f2(x.regionErr)} | ${x.imagesAllRegionsRight}/${x.n} |`);
    }
    const raw = S['median-raw:hard'], fixd = S['median:hard'];
    R.push('', `The similar-color merge (ΔE < 3) was added because of this evaluation: on the hard set it cut beads off from ` +
      `${f1(raw.beadErrPct)}% to ${f1(fixd.beadErrPct)}% and region error per color from ${f2(raw.regionErr)} to ${f2(fixd.regionErr)}.`);
    fs.writeFileSync(readme, md.slice(0, ra + '<!-- EVAL:START -->'.length) + '\n' + R.join('\n') + '\n' + md.slice(rb));
  }
  return { S, failures };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const res = await run();
  const { S, failures } = writeReports(res);
  for (const k of Object.keys(S)) {
    const s = S[k];
    console.log(`${k.padEnd(12)} n=${String(s.n).padStart(2)} paletteΔE=${f2(s.paletteDE)} rgb=${f1(s.paletteRGB)} beadsOff=${f1(s.beadErrPct)}% beadErr/color=${f1(s.beadErr)} regionErr/color=${f2(s.regionErr)} exactRegions=${pct(s.regionExact)} allRegionsRight=${s.imagesAllRegionsRight} extra=${s.extraColors} missing=${s.missingColors} ms=${Math.round(s.ms)}`);
  }
  console.log('failures:', failures.map((r) => r.name).join(', '));
}
