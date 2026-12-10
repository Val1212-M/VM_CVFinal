// Proves check-links.mjs: anchors follow GitHub's rules, good docs pass, a bad doc fails with the expected problems.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { anchorsOf, check } from './check-links.mjs';

assert.deepEqual([...anchorsOf("## Camera won't start\n## FAQ\n## FAQ\n## `cv.kmeans` _options_\n```\n# not a heading\n```")],
  ['camera-wont-start', 'faq', 'faq-1', 'cvkmeans-options']);

const here = path.dirname(new URL(import.meta.url).pathname);
assert.deepEqual(check(path.join(here, 'user-guide-troubleshooting.md')), []);
assert.deepEqual(check(path.join(here, 'report-section.md')), []);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'links-'));
fs.writeFileSync(path.join(tmp, 'a.md'), '# A\n## Real section\n');
fs.writeFileSync(path.join(tmp, 'bad.md'),
  '[click here](a.md) · [Guide](a.md#nope) · [Guide](a.md#real-section) · ![](x.png) · [https://x.dev](https://x.dev) · [Gone](gone.md)\n');
assert.deepEqual(check(path.join(tmp, 'bad.md')), [
  'vague link text "click here"', 'missing anchor: a.md#nope', 'image without alt text: x.png', 'missing file: x.png',
  'URL used as link text: https://x.dev', 'missing file: gone.md']);
fs.rmSync(tmp, { recursive: true });

// The README template links to files that exist only in the real repo: check it from the repo root.
const repo = path.resolve(here, '../../..');
const tpl = path.join(repo, 'README.check.tmp.md'); fs.copyFileSync(path.join(here, 'README.template.md'), tpl);
const readmeProblems = check(tpl); fs.rmSync(tpl);
console.log('README template from repo root:', readmeProblems.length ? readmeProblems : 'no problems');
console.log('check-links OK: anchors, good docs pass, bad doc reports 6 problems');
