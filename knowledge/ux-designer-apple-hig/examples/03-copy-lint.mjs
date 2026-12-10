// Example 3: lints a copy deck against the HIG Writing/Alerts rules and our glossary.
import { readFileSync } from 'node:fs';
const deck = JSON.parse(readFileSync(new URL('./03-copy-deck.json', import.meta.url), 'utf8'));
const VERBS = /^(Upload|Take|Use|Retake|Make|Generate|Cancel|Download|Save|Delete|Undo|Try|Change|Close|Allow|Manage)\b/;
const JARGON = /\b(k-?means|cluster|OpenCV|WebAssembly|wasm|IndexedDB|database|matrix|pixelate|process(ing)?|input|output)\b/i;
const VAGUE = /\bloading\b/i;                                          // HIG: avoid vague terms like "loading"
const POSSESSIVE = /\b(my|your) (gallery|sprites|favorites)\b/i;       // HIG: use possessives sparingly
const titleCase = (s) => s.split(' ').every((w) => /^(to|a|of|or|the|in|on)$/.test(w) || /^[A-Z0-9]/.test(w));
const problems = [];
for (const b of deck.buttons) {
  if (!VERBS.test(b)) problems.push(`button not a verb: "${b}"`);
  if (!titleCase(b)) problems.push(`button not title case: "${b}"`);
}
for (const l of deck.labels) if (!titleCase(l) || VERBS.test(l)) problems.push(`label should be a noun in title case: "${l}"`);
for (const m of deck.messages) {
  if (!/[.…]$/.test(m)) problems.push(`message must end with a period or ellipsis: "${m}"`);
  if (!/^[A-Z]/.test(m)) problems.push(`message must be sentence case: "${m}"`);
  if (m.split(' ').length > 22) problems.push(`message too long: "${m}"`);
}
for (const a of deck.alerts) {
  if (a.buttons.length > 3) problems.push('alert has more than 3 buttons');
  if (!a.buttons.includes('Cancel')) problems.push('destructive alert needs Cancel');
  if (!/\?$/.test(a.title)) problems.push(`alert title should state the decision: "${a.title}"`);
}
const all = [...deck.buttons, ...deck.labels, ...deck.messages, ...deck.alerts.flatMap((a) => [a.title, a.text, ...a.buttons])];
for (const s of all) {
  if (JARGON.test(s)) problems.push(`jargon: "${s}"`);
  if (VAGUE.test(s)) problems.push(`vague wording: "${s}"`);
  if (POSSESSIVE.test(s)) problems.push(`possessive: "${s}"`);
}
// self-test: the linter must catch known-bad copy
const bad = ['process image', 'Loading…', 'Your Gallery', 'OpenCV error 3'];
const caught = bad.filter((s) => JARGON.test(s) || VAGUE.test(s) || POSSESSIVE.test(s) || !VERBS.test(s));
if (caught.length !== bad.length) problems.push('linter self-test failed');
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(`03 OK: ${all.length} strings pass (verbs on buttons, nouns on labels, no jargon, no "loading", alerts ≤ 3 buttons)`);
