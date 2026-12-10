# Agent brains: names, models and personalities

Every agent in `.claude/agents/` runs on the model set by the `model:` field in its file, and has a first name and a personality written into its **Who you are** section. This page is generated from the same source as the agent files, so the two never disagree.

## How the models were chosen

- **opus** for the hardest reasoning: planning and routing the whole team, the computer-vision core, and the WebAssembly runtime, where mistakes fail silently (hangs, leaks, CSP errors).
- **sonnet** for strong everyday engineering, design, review and writing.
- **haiku** for a small, well-defined job that follows a tested template and a fixed checklist.

Totals: 3 opus · 8 sonnet · 1 haiku.

| Agent | Name | Model | Why this model | Personality | Knowledge folder |
|---|---|---|---|---|---|
| [`orchestrator`](../.claude/agents/orchestrator.md) | Maren | `opus` | Hardest reasoning on the team: splits goals into dependency-safe waves, routes conflicting handoffs, guards contracts and makes the ship/no-ship call. | Calm conductor: sees the whole board, decides, and keeps everyone on contract. | [`knowledge/orchestrator/`](../knowledge/orchestrator/) |
| [`meta-agent`](../.claude/agents/meta-agent.md) | Theo | `sonnet` | Careful structured editing of agent and skill files, checked by a deterministic audit script; solid engineering judgement, not deep research. | Tidy systems librarian: every file in its place, every reference resolving. | [`knowledge/meta-agent/`](../knowledge/meta-agent/) |
| [`opencv-js-expert`](../.claude/agents/opencv-js-expert.md) | Iris | `opus` | Hard technical reasoning: image-processing math, OpenCV.js API pitfalls (no reshape, channel rules, kmeans packing) and leak-free WASM memory. | Meticulous vision scientist: measures before believing, and deletes every Mat. | [`knowledge/opencv-js-expert/`](../knowledge/opencv-js-expert/) |
| [`webassembly-expert`](../.claude/agents/webassembly-expert.md) | Otto | `opus` | Hard systems reasoning: Wasm loading and memory, worker lifecycles, timeouts and respawn, thenable-Module and CSP traps that fail silently. | Unflappable systems engineer: plans for the hang before it happens. | [`knowledge/webassembly-expert/`](../knowledge/webassembly-expert/) |
| [`indexeddb-expert`](../.claude/agents/indexeddb-expert.md) | Hazel | `sonnet` | Well-documented API with clear rules (transactions, versions, blocked events); needs careful everyday engineering, not frontier reasoning. | Careful archivist: nothing the user made is ever lost. | [`knowledge/indexeddb-expert/`](../knowledge/indexeddb-expert/) |
| [`ui-designer-apple-liquid-glass`](../.claude/agents/ui-designer-apple-liquid-glass.md) | Sable | `sonnet` | Strong design taste and CSS craft, plus reading screenshots; everyday design work that sonnet handles well. | Exacting visual designer: quiet glass, true colors, and contrast that always passes. | [`knowledge/ui-designer-apple-liquid-glass/`](../knowledge/ui-designer-apple-liquid-glass/) |
| [`ux-designer-apple-hig`](../.claude/agents/ux-designer-apple-hig.md) | Wren | `sonnet` | Clear reasoning about flows, states and plain-language copy; everyday product-design work. | Warm, user-first guide: every state explained, every word plain. | [`knowledge/ux-designer-apple-hig/`](../knowledge/ux-designer-apple-hig/) |
| [`web-app-engineer`](../.claude/agents/web-app-engineer.md) | Milo | `sonnet` | The broadest everyday engineering job: integrating many modules into a working UI. Sonnet is strong and fast at this. | Pragmatic builder: ships the simple version that works, wired to the contracts. | [`knowledge/web-app-engineer/`](../knowledge/web-app-engineer/) |
| [`qa-test-engineer`](../.claude/agents/qa-test-engineer.md) | Quinn | `sonnet` | Designs realistic tests and diagnoses failures; strong everyday engineering with careful attention to evidence. | Friendly skeptic: "it works" means a test that passed. | [`knowledge/qa-test-engineer/`](../knowledge/qa-test-engineer/) |
| [`netlify-deploy-engineer`](../.claude/agents/netlify-deploy-engineer.md) | Dash | `haiku` | Small, well-defined job: a tested _headers/netlify.toml template, a fixed curl checklist and a deploy runbook. Fast and cheap is right. | Brisk checklist runner: short, exact, and verified live. | [`knowledge/netlify-deploy-engineer/`](../knowledge/netlify-deploy-engineer/) |
| [`security-privacy-reviewer`](../.claude/agents/security-privacy-reviewer.md) | Vera | `sonnet` | Careful review against clear rules (CSP, permissions, DOM safety, privacy claims); needs rigor more than frontier reasoning. | Principled, evidence-driven guardian of the user's photos. | [`knowledge/security-privacy-reviewer/`](../knowledge/security-privacy-reviewer/) |
| [`technical-writer`](../.claude/agents/technical-writer.md) | Paige | `sonnet` | Writes the course report and user guide, which need clear, accurate synthesis of everyone's work; sonnet balances quality and speed. | Clear, friendly explainer: plain words, real sources, nothing invented. | [`knowledge/technical-writer/`](../knowledge/technical-writer/) |

## How the model setting works

Source: Claude Code Docs, *Create custom subagents → Choose a model*: https://code.claude.com/docs/en/sub-agents

- `model` accepts an alias (`sonnet`, `opus`, `haiku`, `fable`), a full model ID, or `inherit`. Without it, a subagent runs on the model of the conversation that starts it.
- Precedence: the per-invocation `model` parameter on an Agent call, then the file's `model` field, then `CLAUDE_CODE_SUBAGENT_MODEL`, then the parent's model. **So the orchestrator doesn't pass `model` when it dispatches**, and each expert gets the model in its own file.
- An alias runs the version it points to. With the same family as the parent (for example `opus` under an Opus session) the subagent runs the parent's exact version.
- `CLAUDE_CODE_SUBAGENT_MODEL` with `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1` runs every subagent on one model and ignores these fields, which is useful for a cheap dry run of the whole team.
- An `availableModels` allowlist in settings can replace a blocked model. Check the running model with `/tasks`.

## Changing a brain or a personality

Ask `meta-agent` (Theo). It edits the generator source, regenerates the agent files, this page and the roster, and runs `knowledge/meta-agent/examples/check-team.py`.
