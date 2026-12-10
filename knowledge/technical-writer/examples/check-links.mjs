// Example: a Markdown lint for our docs. It checks that relative links point to real files, that #anchors exist
// (GitHub's anchor rules), that images have alt text, and that link text is descriptive.
// Run: node check-links.mjs <file.md>…   (exit code 1 on problems)
import fs from 'node:fs'; import path from 'node:path';

// GitHub: lower-case; spaces → '-'; other punctuation removed; markup removed; duplicates get -1, -2 …
export function anchorsOf(md) {
  const seen = new Map(), out = new Set();
  for (const line of md.replace(/```[\s\S]*?```/g, '').split('\n')) {
    const m = /^#{1,6}\s+(.*?)\s*#*\s*$/.exec(line); if (!m) continue;
    let a = m[1].replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '').trim().toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s/g, '-');
    const n = seen.get(a) ?? 0; seen.set(a, n + 1); out.add(n ? `${a}-${n}` : a);
  }
  return out;
}
const VAGUE = /^(click here|here|this|this page|this document|this article|link|more)$/i;

export function check(file, known = {}) {
  const md = fs.readFileSync(file, 'utf8'), problems = [];
  const body = md.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');   // skip code blocks and code spans
  for (const [, bang, text, href] of body.matchAll(/(!?)\[([^\]]*)\]\(([^)\s]+)\)/g)) {
    if (bang && !text.trim()) problems.push(`image without alt text: ${href}`);
    if (!bang && VAGUE.test(text.trim())) problems.push(`vague link text "${text}"`);
    if (!bang && /^https?:\/\//.test(text.trim())) problems.push(`URL used as link text: ${text}`);
    if (/^[a-z]+:/i.test(href)) continue;                                  // external: not checked offline
    const [p, frag] = href.split('#');
    const target = p ? path.resolve(path.dirname(file), p) : file;
    if (p && !fs.existsSync(target) && !known[p]) { problems.push(`missing file: ${p}`); continue; }
    if (frag && target.endsWith('.md') && fs.existsSync(target) && !anchorsOf(fs.readFileSync(target, 'utf8')).has(frag))
      problems.push(`missing anchor: ${href}`);
  }
  return problems;
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  let bad = 0;
  for (const f of process.argv.slice(2)) { const p = check(f); bad += p.length; console.log(p.length ? `✗ ${f}\n  - ${p.join('\n  - ')}` : `✓ ${f}`); }
  process.exit(bad ? 1 : 0);
}
