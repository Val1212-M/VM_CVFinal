# Skill files (.claude/skills/<name>/SKILL.md)

**Source:** Claude Code Docs, *Extend Claude with skills*: https://code.claude.com/docs/en/skills (retrieved 2026-12-10)

## Facts
- "Every skill needs a `SKILL.md` file with two parts: YAML frontmatter between `---` markers that tells Claude when to use
  the skill, and markdown content with the instructions."
- "The directory name, or the frontmatter `name` when you set one, becomes the command you type." We always set `name`
  equal to the directory name.
- `description` is recommended: "Put the key use case first: the combined `description` and `when_to_use` text is
  truncated at 1,536 characters in the skill listing."
- Frontmatter field names are lower-case with hyphens (except `when_to_use`).
- "Claude Code reads the frontmatter only when the opening `---` is the file's first line." "If the YAML between the
  markers doesn't parse, the skill still loads with no fields set." So **a YAML error fails silently**: validate it.
- Supporting files: keep `SKILL.md` "focused on the essentials" and reference larger files from it so Claude loads them
  "only when needed".
- `disable-model-invocation: true` stops Claude from invoking a skill itself, and such a skill can't be preloaded by a
  subagent. None of our skills set it.
- Skills follow the Agent Skills open standard (agentskills.io), and Claude Code adds extensions.
