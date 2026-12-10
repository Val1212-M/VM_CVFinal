// Example 3: WCAG 2.x contrast check of the token pairs, in light AND dark, with glass composited over the
// worst-case backdrops (pure white and pure black content scrolling underneath). HIG: ≥ 4.5:1 for text up to 17 pt.
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('./01-tokens.css', import.meta.url), 'utf8');
const block = (re) => Object.fromEntries([...(css.match(re)?.[1] ?? '').matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const light = block(/:root\s*\{([\s\S]*?)\n\}/);
const dark = { ...light, ...block(/prefers-color-scheme: dark\)\s*\{\s*:root\s*\{([\s\S]*?)\}/) };

function parse(c) {                                          // #rgb(a) hex or rgb(r g b / a)
  if (c.startsWith('#')) { const h = c.slice(1); const n = (i) => parseInt(h.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1]; }
  const m = c.match(/rgb\((\d+)\s+(\d+)\s+(\d+)(?:\s*\/\s*([\d.]+))?\)/); return [+m[1], +m[2], +m[3], m[4] ? +m[4] : 1];
}
const over = ([r, g, b, a], [R, G, B]) => [r * a + R * (1 - a), g * a + G * (1 - a), b * a + B * (1 - a), 1];
const lum = (c) => { const [r, g, b] = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

let failures = 0;
for (const [mode, t] of [['light', light], ['dark', dark]]) {
  const surface = parse(t['--surface']);
  const checks = [
    ['label on surface', over(parse(t['--label']), surface), surface],
    ['secondary label on surface', over(parse(t['--label-secondary']), surface), surface],
    ['on-accent on accent (Generate)', parse(t['--on-accent']), parse(t['--accent'])],
  ];
  for (const backdrop of [[255, 255, 255], [0, 0, 0]]) {      // glass over worst-case content
    const glass = over(parse(t['--glass-regular-tint']), backdrop);
    checks.push([`label on regular glass over rgb(${backdrop})`, over(parse(t['--label']), glass), glass]);
  }
  for (const [name, fg, bg] of checks) {
    const r = ratio(fg, bg); const ok = r >= 4.5; if (!ok) failures++;
    console.log(`${ok ? 'PASS' : 'FAIL'} ${mode.padEnd(5)} ${name.padEnd(42)} ${r.toFixed(2)}:1`);
  }
}
if (failures) { console.error(`${failures} pair(s) below 4.5:1`); process.exit(1); }
console.log('ALL OK');
