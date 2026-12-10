# CLAUDE.md: project memory

**Source:** Claude Code Docs, *How Claude remembers your project*: https://code.claude.com/docs/en/memory (retrieved 2026-12-10)

## Facts
- CLAUDE.md files are loaded into every session. They are context, "not enforced configuration. To block an action
  regardless of what Claude decides, use a PreToolUse hook instead."
- "The more specific and concise your instructions, the more consistently Claude follows them." "Target under 200 lines
  per CLAUDE.md file."
- Imports: `@path/to/import`. Relative paths resolve from the importing file, with "a maximum depth of four hops".
  Imports don't reduce context cost. A path inside backticks is **not** imported, so write `` `docs/README.md` `` to
  mention a file without loading it.
- Path-scoped rules in `.claude/rules/` load only when Claude works with matching files.

## For this team
- Keep `CLAUDE.md` under 200 lines. It points to the roster, the skills and the knowledge folders without importing them.
- Hard guarantees (for example "no secrets") belong in tools, hooks or CI, not only in CLAUDE.md.
