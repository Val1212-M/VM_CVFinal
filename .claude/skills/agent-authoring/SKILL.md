---
name: agent-authoring
description: "How to write and maintain this team's Claude Code project subagents (.claude/agents/*.md) and skills (.claude/skills/NAME/SKILL.md): required frontmatter, the skills preload field, tool scoping that enforces orchestrator-only delegation, and consistency checks against docs/expert-roster.md. Use when adding, changing or auditing agents or skills."
---

# Authoring agents and skills (per the Claude Code docs)

## Subagents: `.claude/agents/<name>.md`
- YAML frontmatter, then a Markdown system prompt. Only `name` and `description` are required.
- Fields used here: `name`, `description` (when to delegate), `tools`, `model` (`inherit`), `color`,
  `skills` (a list of skill names whose **full content is preloaded** at startup; at most 32 are used).
- **Delegation rule:** only the orchestrator lists `Agent` in `tools`. Experts omit it, so they cannot
  spawn other agents and must hand work back through the orchestrator. (`Agent(type, …)` allowlists only apply
  when an agent runs as the main thread via `claude --agent`. Nested subagents go up to 3 levels deep by default.)
- Unknown frontmatter fields are silently ignored. Spell them exactly (`disallowedTools`, `maxTurns`).
- Project agents in `.claude/agents/` are picked up within seconds, with no restart needed.

## Skills: `.claude/skills/<skill-name>/SKILL.md`
- Frontmatter: `name` (defaults to the directory name), `description` (key use case first; description +
  `when_to_use` is truncated at 1,536 characters in the listing). Avoid `<`/`>` in names.
- **Don't set `disable-model-invocation: true`** on skills that agents preload (they can't be preloaded).
- Keep `SKILL.md` focused. Put long references in sibling files and link them.

## Team consistency checks (run after any change)
1. Every agent in `docs/expert-roster.md` has a file in `.claude/agents/`, and the reverse.
2. Every skill in the roster has `.claude/skills/<name>/SKILL.md`, and every `skills:` entry exists.
3. The roster's skill-sharing table matches the agents' `skills:` lists.
4. Only `orchestrator` has the `Agent` tool.
5. `CLAUDE.md` describes the current team.

---
_Preloaded by: `meta-agent`._
