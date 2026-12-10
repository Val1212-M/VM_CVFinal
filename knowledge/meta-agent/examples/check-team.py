#!/usr/bin/env python3
"""Example: audit a Claude Code agent team for the silent failures the docs describe, plus this team's rules.
Run: python3 -I check-team.py <repo-root> [--no-team-rules]
Exit 1 with a list of problems, or print a summary and exit 0."""
import os, re, sys, yaml

AGENT_FIELDS = {"name", "description", "tools", "disallowedTools", "model", "permissionMode", "maxTurns",
                "autoCompactWindow", "skills", "mcpServers", "hooks", "memory", "background", "omitClaudeMd", "effort",
                "isolation", "color", "initialPrompt", "experimental"}
COLORS = {"red", "blue", "green", "yellow", "purple", "orange", "pink", "cyan"}
SKILL_FIELDS = {"name", "description", "when_to_use", "argument-hint", "arguments", "disable-model-invocation",
                "user-invocable", "allowed-tools", "disallowed-tools", "model", "effort", "context", "agent", "hooks",
                "paths", "shell", "background", "metadata", "license", "compatibility"}

def frontmatter(path, problems):
    text = open(path, encoding="utf-8").read()
    if not text.startswith("---\n"):
        problems.append(f"{path}: opening --- is not the first line (file is treated as having no frontmatter)"); return None, text
    end = text.find("\n---", 4)
    try:
        fm = yaml.safe_load(text[4:end]) or {}
    except yaml.YAMLError as e:
        problems.append(f"{path}: YAML does not parse ({str(e).splitlines()[0]})"); return None, text
    return fm, text[end + 4:]

def audit(root, team_rules=True):
    P = []
    skills_dir, agents_dir = f"{root}/.claude/skills", f"{root}/.claude/agents"
    skills = {}
    for d in sorted(os.listdir(skills_dir)) if os.path.isdir(skills_dir) else []:
        f = f"{skills_dir}/{d}/SKILL.md"
        if not os.path.isfile(f): P.append(f"{skills_dir}/{d}: no SKILL.md"); continue
        fm, _ = frontmatter(f, P)
        if fm is None: continue
        for k in set(fm) - SKILL_FIELDS: P.append(f"{f}: unknown field '{k}' (ignored silently)")
        if fm.get("name", d) != d: P.append(f"{f}: name '{fm.get('name')}' differs from folder '{d}'")
        desc = str(fm.get("description", "")) + str(fm.get("when_to_use", ""))
        if not fm.get("description"): P.append(f"{f}: no description")
        if len(desc) > 1536: P.append(f"{f}: description + when_to_use is {len(desc)} chars (> 1536, truncated)")
        if fm.get("disable-model-invocation"): P.append(f"{f}: disable-model-invocation means agents can't preload it")
        skills[d] = fm
    agents, used = {}, set()
    for fn in sorted(os.listdir(agents_dir)):
        if not fn.endswith(".md"): continue
        f = f"{agents_dir}/{fn}"; fm, body = frontmatter(f, P)
        if fm is None: continue
        name = fm.get("name")
        if not name: P.append(f"{f}: no name (treated as documentation)"); continue
        if name.startswith("-") or ":" in name or len(name) > 256: P.append(f"{f}: invalid name '{name}' (skipped)")
        if not fm.get("description"): P.append(f"{f}: no description (skipped)")
        for k in set(fm) - AGENT_FIELDS: P.append(f"{f}: unknown field '{k}' (ignored silently)")
        if fm.get("color") and fm["color"] not in COLORS: P.append(f"{f}: color '{fm['color']}' not supported")
        if fn != f"{name}.md": P.append(f"{f}: file name differs from name '{name}'")
        sk = fm.get("skills") or []
        if len(sk) > 32: P.append(f"{f}: {len(sk)} skills; only the first 32 are preloaded")
        for s in sk:
            if s not in skills: P.append(f"{f}: preloads missing skill '{s}'")
        used |= set(sk)
        tools = fm.get("tools", "")
        tools = [t.strip() for t in (tools if isinstance(tools, list) else str(tools).split(","))]
        agents[name] = dict(tools=tools, skills=sk, body=body, model=fm.get("model", "inherit"))
    if team_rules:
        for name, a in agents.items():
            has_agent = any(t == "Agent" or t.startswith("Agent(") for t in a["tools"])
            if has_agent != (name == "orchestrator"):
                P.append(f"{name}: only the orchestrator may have the Agent tool (experts never call each other)")
            if "team-handoff-protocol" not in a["skills"]: P.append(f"{name}: does not preload team-handoff-protocol")
            if "## Before you answer" not in a["body"]: P.append(f"{name}: no 'Before you answer' section")
            if "## Who you are" not in a["body"]: P.append(f"{name}: no 'Who you are' (name and personality) section")
            if a["model"] not in ("opus", "sonnet", "haiku"): P.append(f"{name}: model '{a['model']}' is not opus, sonnet or haiku")
            for sub in ("docs", "examples"):
                d = f"{root}/knowledge/{name}/{sub}"
                if not os.path.isdir(d) or not [x for x in os.listdir(d) if not x.startswith(".")]:
                    P.append(f"{name}: knowledge/{name}/{sub}/ missing or empty"); continue
                if sub == "docs":
                    for x in os.listdir(d):
                        if x.endswith(".md") and not re.search(r"https?://", open(f"{d}/{x}", encoding="utf-8").read()):
                            P.append(f"{name}: knowledge doc {x} has no source link")
        for s in set(skills) - used: P.append(f"skill '{s}' is not preloaded by any agent")
        roster = f"{root}/docs/expert-roster.md"
        rtext = open(roster, encoding="utf-8").read() if os.path.isfile(roster) else ""
        for name in agents:
            if f"`{name}`" not in rtext: P.append(f"docs/expert-roster.md does not mention `{name}`")
        brains = f"{root}/docs/agent-brains.md"
        btext = open(brains, encoding="utf-8").read() if os.path.isfile(brains) else ""
        for name, a in agents.items():
            row = next((l for l in btext.splitlines() if l.startswith(f"| [`{name}`]")), None)
            if not row: P.append(f"docs/agent-brains.md has no row for `{name}`")
            elif f"`{a['model']}`" not in row: P.append(f"docs/agent-brains.md model for `{name}` differs from its file ({a['model']})")
        cm = f"{root}/CLAUDE.md"
        if os.path.isfile(cm) and len(open(cm, encoding="utf-8").read().splitlines()) > 200:
            P.append("CLAUDE.md is over 200 lines (docs: target under 200)")
    return P, agents, skills

if __name__ == "__main__":
    root = sys.argv[1] if len(sys.argv) > 1 else "."
    problems, agents, skills = audit(root, "--no-team-rules" not in sys.argv)
    if problems:
        print(f"{len(problems)} problem(s):"); [print("  -", p) for p in problems]; sys.exit(1)
    print(f"team OK: {len(agents)} agents, {len(skills)} skills, all frontmatter valid"
          + ("" if "--no-team-rules" in sys.argv else "; team rules hold"))
