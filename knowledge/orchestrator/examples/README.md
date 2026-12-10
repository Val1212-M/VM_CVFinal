# Orchestrator: worked examples

| File | Shows |
|---|---|
| `wave-1-dispatch.md` | A wave plan: five independent tasks with disjoint files dispatched in one message, plus a full self-contained brief |
| `handoffs-sample.md` | Three Handoff Reports as experts return them (one contract change, one ownership slip, one blocked) |
| `route-handoffs.mjs` | Parses reports, checks `files_changed` against the **live** ownership map in `.claude/skills/team-handoff-protocol/SKILL.md`, adds contract re-briefs, merges requests per expert, and prints the next parallel batch |
| `route-handoffs.test.mjs` | Proves the router |

## Run
```bash
node route-handoffs.test.mjs
node route-handoffs.mjs handoffs-sample.md
```
## Recorded result (2026-12-10, Node 22)
```
route-handoffs OK: ownership from the live skill, 1 violation, 1 blocked, 4 parallel briefs (7 items merged)
Problems:
  ! indexeddb-expert edited src/app/gallery.js, owned by web-app-engineer
Blocked (re-dispatch once their needs are answered): opencv-js-expert
Next wave: 4 briefs in ONE message (parallel Agent calls):
  → web-app-engineer (4 items)  → qa-test-engineer (1)  → security-privacy-reviewer (1)  → webassembly-expert (1)
```
## What good routing looks like
- One brief per expert, even when three reports ask it for things. Never send the same expert two parallel tasks that
  touch the same files.
- An ownership slip is not silently accepted: the owner reviews it.
- A blocked expert is re-dispatched only after the expert it waits on has answered (here: webassembly-expert first).
