# Meta agent: worked examples

| File | Shows |
|---|---|
| `sample-team/.claude/agents/performance-profiler.md` | A well-formed new agent: exact field names, a delegation-ready `description`, no `Agent` tool, `team-handoff-protocol` preloaded, a "Before you answer" section, working rules |
| `sample-team/.claude/skills/perf-budget/SKILL.md` | A well-formed skill: `name` = folder, key use case first in `description`, short body with a table |
| `check-team.py` | Audits a team for the failures the Claude Code docs say are silent (bad YAML, `---` not on line 1, missing name or description, unknown fields, bad color, missing preloaded skill, >32 skills, >1,536-char descriptions) plus our team rules (only the orchestrator has `Agent`, everyone preloads `team-handoff-protocol`, every agent has "Before you answer" and a non-empty knowledge folder with source links, the roster names every agent, CLAUDE.md under 200 lines) |
| `check-team.test.py` | Proves the audit: the sample passes, 8 planted problems are all caught, and the real repository passes |

## Run
```bash
python3 -I check-team.test.py
python3 -I check-team.py ../../..        # audit the real team after every change
```
## Recorded result (2026-12-10, Python 3, PyYAML 6.0.3)
```
real repo: team OK: 12 agents, 23 skills, all frontmatter valid; team rules hold
check-team OK: sample passes, 8 planted problems all caught, real repo passes
```
## Adding a role (checklist)
1. Write the agent file and any new skill (copy the sample's shape).
2. Create `knowledge/<agent>/docs/` (official-doc notes with links) and `examples/` (run them and record results).
3. Update `docs/expert-roster.md`, the ownership map in `team-handoff-protocol`, the orchestrator's team table, and `CLAUDE.md`.
4. Run `check-team.py` until it says `team OK`.
