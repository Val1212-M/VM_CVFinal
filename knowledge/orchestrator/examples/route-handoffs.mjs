// Example: how the orchestrator routes Handoff Reports. It parses reports, checks file ownership against the map in
// .claude/skills/team-handoff-protocol/SKILL.md (read live, so it never drifts), adds contract re-briefs, and prints the
// next wave: one parallel batch with one merged brief per expert.
// Run: node route-handoffs.mjs handoffs-sample.md
import fs from 'node:fs'; import path from 'node:path';

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const CONSUMERS = {                       // who must be re-briefed when a contract changes
  'worker-protocol': ['web-app-engineer', 'qa-test-engineer'],
  'db-schema': ['web-app-engineer', 'qa-test-engineer'],
  'design-tokens': ['web-app-engineer', 'ux-designer-apple-hig'],
  'pipeline-output': ['webassembly-expert', 'web-app-engineer', 'qa-test-engineer'],
  headers: ['security-privacy-reviewer', 'qa-test-engineer'],
};

export function ownershipMap(skillText) {
  const rows = [];
  for (const line of skillText.split('\n')) {
    const cells = line.split('|').map((c) => c.trim());
    if (cells.length < 4 || !cells[1].includes('`')) continue;
    const owner = cells[2].replace(/\s*\(.*\)\s*/, '').split(/\s/)[0];
    for (const [, p] of cells[1].matchAll(/`([^`]+)`/g)) rows.push({ glob: p, owner });
  }
  return rows;
}
const globRe = (g) => new RegExp('^' + g.split('**').map((s) => s.split('*').map((t) => t.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')).join('.*') + '$');
export const ownerOf = (map, file) => map.find((r) => globRe(r.glob).test(file))?.owner ?? null;

export function parseReports(md) {
  return md.split(/^## Handoff\s*$/m).slice(1).map((block) => {
    const field = (k) => (new RegExp(`^- ${k}:\\s*(.*)$`, 'm').exec(block) || [])[1]?.trim() ?? '';
    const needs = [...block.matchAll(/^\s+- to:\s*(\S+)\s+what:\s*(.*?)\s+why:\s*(.*)$/gm)].map(([, to, what, why]) => ({ to, what, why }));
    const files = field('files_changed'); const contracts = field('contracts_touched');
    return { agent: field('agent'), status: field('status'), verify: field('verify'), needs,
      files: files === 'none' ? [] : files.split(',').map((s) => s.trim()).filter(Boolean),
      contracts: contracts === 'none' ? [] : contracts.split(',').map((s) => s.trim()) };
  });
}

export function route(reports, map) {
  const problems = [], briefs = new Map();
  const add = (to, item) => { if (!briefs.has(to)) briefs.set(to, []); briefs.get(to).push(item); };
  for (const r of reports) {
    for (const k of ['agent', 'status', 'verify']) if (!r[k]) problems.push(`${r.agent || '?'}: missing ${k}`);
    for (const f of r.files) {
      const owner = ownerOf(map, f);
      if (owner && owner !== r.agent) {
        problems.push(`${r.agent} edited ${f}, owned by ${owner}`);
        add(owner, { from: 'orchestrator', what: `review ${r.agent}'s change to ${f} (ownership); keep or redo it`, why: 'file ownership' });
      }
    }
    for (const c of r.contracts) for (const to of CONSUMERS[c] ?? []) if (to !== r.agent)
      add(to, { from: r.agent, what: `re-read the ${c} contract (changed by ${r.agent})`, why: 'contract changed' });
    for (const n of r.needs) add(n.to, { from: r.agent, what: n.what, why: n.why });
  }
  const blocked = reports.filter((r) => r.status === 'blocked').map((r) => r.agent);
  return { problems, blocked, batch: [...briefs].map(([to, items]) => ({ to, items })) };
}

if (process.argv[1]?.endsWith('route-handoffs.mjs')) {
  const map = ownershipMap(fs.readFileSync(path.join(REPO, '.claude/skills/team-handoff-protocol/SKILL.md'), 'utf8'));
  const plan = route(parseReports(fs.readFileSync(process.argv[2] ?? 'handoffs-sample.md', 'utf8')), map);
  console.log('Problems:'); plan.problems.forEach((p) => console.log('  !', p));
  console.log('Blocked (re-dispatch once their needs are answered):', plan.blocked.join(', ') || 'none');
  console.log(`Next wave: ${plan.batch.length} briefs in ONE message (parallel Agent calls):`);
  for (const b of plan.batch) { console.log(`  → ${b.to}`); b.items.forEach((i) => console.log(`      - ${i.what}   [from ${i.from}; ${i.why}]`)); }
}
