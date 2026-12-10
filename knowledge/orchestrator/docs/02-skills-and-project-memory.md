# What each expert already knows: skills, CLAUDE.md, knowledge folders

**Sources (retrieved 2026-12-10)**
- Claude Code Docs, *Create custom subagents → Preload skills into subagents*: https://code.claude.com/docs/en/sub-agents
- Claude Code Docs, *Extend Claude with skills*: https://code.claude.com/docs/en/skills
- Claude Code Docs, *How Claude remembers your project*: https://code.claude.com/docs/en/memory

## Facts
- `skills:` in a subagent's frontmatter: "The full content of each listed skill is injected into the subagent's context at
  startup, up to the first 32 distinct names." It controls preloading, not access: subagents "can still discover and
  invoke project, user, and plugin skills through the Skill tool".
- CLAUDE.md is context, not enforced configuration: "To block an action regardless of what Claude decides, use a
  PreToolUse hook instead. The more specific and concise your instructions, the more consistently Claude follows them."
  Target "under 200 lines per CLAUDE.md file".
- Skills keep `SKILL.md` "focused on the essentials" and load supporting files "only when needed".

## What this means for briefs
- Don't paste skill content into a brief: the expert already has its preloaded skills. Name the skill and the version
  of the contract instead ("follow `web-worker-protocol` v1").
- Every expert's file has a **Before you answer** section: it reads `knowledge/<agent>/docs` and `examples` first. Point
  to a specific example when it fits ("use `knowledge/indexeddb-expert/examples/db.mjs` as the starting point").
