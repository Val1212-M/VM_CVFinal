#!/usr/bin/env python3
"""Proves check-team.py: the sample passes the format checks, and a broken copy reports each planted problem."""
import os, shutil, subprocess, sys, tempfile
sys.dont_write_bytecode = True   # keep __pycache__ out of the knowledge folder
here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)
import importlib.util
spec = importlib.util.spec_from_file_location("ct", os.path.join(here, "check-team.py")); ct = importlib.util.module_from_spec(spec); spec.loader.exec_module(ct)

sample = os.path.join(here, "sample-team")
# The sample skill set is incomplete on purpose (team-handoff-protocol lives in the real repo), so check format only
# after copying the real handoff skill in.
tmp = tempfile.mkdtemp(); root = os.path.join(tmp, "t"); shutil.copytree(sample, root)
shutil.copytree(os.path.join(here, "../../../.claude/skills/team-handoff-protocol"), os.path.join(root, ".claude/skills/team-handoff-protocol"))
p, agents, skills = ct.audit(root, team_rules=False)
assert p == [], p
assert list(agents) == ["performance-profiler"] and set(skills) == {"perf-budget", "team-handoff-protocol"}

# Plant one problem of each kind.
a = os.path.join(root, ".claude/agents")
open(f"{a}/typo.md", "w").write("---\nname: typo\ndescription: x\ndisalowedTools: Bash\ncolor: magenta\nskills:\n  - nope\n---\nbody\n")
open(f"{a}/bad-yaml.md", "w").write("---\nname: bad\ndescription: \"unclosed\n---\n")
open(f"{a}/late.md", "w").write("\n---\nname: late\n---\n")
open(f"{a}/nodesc.md", "w").write("---\nname: nodesc\n---\n")
os.makedirs(os.path.join(root, ".claude/skills/long")); open(os.path.join(root, ".claude/skills/long/SKILL.md"), "w").write(
    "---\nname: other\ndescription: " + "x" * 1600 + "\n---\n")
p, _, _ = ct.audit(root, team_rules=False)
expect = ["YAML does not parse", "opening --- is not the first line", "no description (skipped)",
          "unknown field 'disalowedTools'", "color 'magenta' not supported", "preloads missing skill 'nope'",
          "differs from folder 'long'", "(> 1536, truncated)"]
for e in expect: assert any(e in x for x in p), (e, p)
shutil.rmtree(tmp)

# Team rules on the real repo (run after the generator).
out = subprocess.run([sys.executable, "-I", os.path.join(here, "check-team.py"), os.path.join(here, "../../..")], capture_output=True, text=True)
print("real repo:", out.stdout.strip() or out.stderr.strip())
assert out.returncode == 0
print(f"check-team OK: sample passes, {len(expect)} planted problems all caught, real repo passes")
