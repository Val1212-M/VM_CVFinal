# Subagent files (.claude/agents/*.md)

**Source:** Claude Code Docs, *Create custom subagents*: https://code.claude.com/docs/en/sub-agents (retrieved 2026-12-10)

## Frontmatter reference (fields this team uses)
- YAML between `---` markers, then the system prompt in Markdown. "Only `name` and `description` are required."
- Field names are exact and camelCase for multi-word fields (`disallowedTools`, `maxTurns`): "Claude Code ignores a field
  it doesn't recognize without reporting an error." A typo fails silently, so check it with a script.
- `name`: unique, at most 256 characters, no `:` (reserved for plugins). "The filename doesn't have to match", but ours
  always do.
- `description`: "When Claude should delegate to this subagent". Keep them brief: there is a startup warning when the
  combined descriptions pass 15,000 tokens.
- `tools`: comma-separated string or YAML list; "Inherits every tool available to subagents if omitted." If nothing
  resolves, the subagent fails to launch. **Only the orchestrator lists `Agent`.**
- `model`: `sonnet`, `opus`, `haiku`, `fable`, a full model ID, or `inherit` (ours: `inherit`).
- `skills`: "The full content of each listed skill is injected into the subagent's context at startup, up to the first
  32 distinct names." It doesn't restrict access, and skills with `disable-model-invocation: true` can't be preloaded.
- Also available: `disallowedTools`, `permissionMode`, `maxTurns`, `color`.

## Discovery
- "Project subagents are discovered by walking up from the current working directory, so every `.claude/agents/`
  between there and the repository root is scanned." The closest definition wins on a name clash.

## Nesting
- A subagent can spawn subagents up to three layers deep by default. Omitting `Agent` from `tools` keeps a subagent
  from spawning: this is how "experts never call each other" is enforced.

## Files Claude Code skips (silently, unless you run `--debug`)
- No `name` (treated as documentation). An opening `---` that isn't the first line.
- A `name` that starts with `-`, contains `:`, or is longer than 256 characters.
- A `name` but no `description`. YAML that doesn't parse.
- `claude plugin validate .claude/agents` finds frontmatter that doesn't parse. Our `examples/check-team.py` checks
  all of the above plus the team's own rules.
- `color` accepts `red`, `blue`, `green`, `yellow`, `purple`, `orange`, `pink` or `cyan`.
