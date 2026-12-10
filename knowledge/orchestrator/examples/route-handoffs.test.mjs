import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
import { ownershipMap, ownerOf, parseReports, route } from './route-handoffs.mjs';
const here = path.dirname(new URL(import.meta.url).pathname);
const map = ownershipMap(fs.readFileSync(path.join(here, '../../../.claude/skills/team-handoff-protocol/SKILL.md'), 'utf8'));

assert.equal(ownerOf(map, 'src/db/db.js'), 'indexeddb-expert');
assert.equal(ownerOf(map, 'src/app/gallery.js'), 'web-app-engineer');
assert.equal(ownerOf(map, 'vendor/opencv-4.13.0.js'), 'webassembly-expert');
assert.equal(ownerOf(map, 'docs/design/ux-flows.md'), 'ux-designer-apple-hig');
assert.equal(ownerOf(map, 'styles/tokens.css'), 'ui-designer-apple-liquid-glass');

const reports = parseReports(fs.readFileSync(path.join(here, 'handoffs-sample.md'), 'utf8'));
assert.deepEqual(reports.map((r) => [r.agent, r.status, r.needs.length]),
  [['webassembly-expert', 'done', 2], ['indexeddb-expert', 'done', 1], ['opencv-js-expert', 'blocked', 1]]);

const plan = route(reports, map);
assert.deepEqual(plan.problems, ['indexeddb-expert edited src/app/gallery.js, owned by web-app-engineer']);
assert.deepEqual(plan.blocked, ['opencv-js-expert']);
const to = Object.fromEntries(plan.batch.map((b) => [b.to, b.items.length]));
assert.deepEqual(to, { 'web-app-engineer': 4, 'qa-test-engineer': 1, 'security-privacy-reviewer': 1, 'webassembly-expert': 1 });
console.log('route-handoffs OK: ownership from the live skill, 1 violation, 1 blocked, 4 parallel briefs (7 items merged)');
