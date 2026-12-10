---
name: team-handoff-protocol
description: "How every agent on the Pixel-Art Maker team hands work back to the orchestrator: the Handoff Report format, file ownership map, and shared-contract rules. Use at the end of every task and before touching a file another agent owns."
---

# Team handoff protocol

Every agent on this team works **only through the orchestrator**. Experts do not spawn or message
each other. When you need something from another expert, you say so in your Handoff Report and
the orchestrator routes it (often in parallel with other work).

## End every task with a Handoff Report

```markdown
## Handoff
- agent: <your-name>
- status: done | blocked | needs-review
- summary: <2–4 lines: what you did and why>
- files_changed: <paths, or "none">
- contracts_touched: none | worker-protocol | db-schema | design-tokens | pipeline-output | headers
- needs:
  - to: <agent-name>   what: <concrete request>   why: <what it unblocks>
- risks: <open questions, assumptions, known gaps>
- verify: <exact commands or steps that prove the work (tests, URLs, DevTools checks)>
```

Rules:
1. **Stay in your lane.** Edit only files you own (table below). If another owner's file must
   change, put the exact change under `needs:` instead of editing it.
2. **Shared contracts are versioned agreements.** These live in skills: `web-worker-protocol`,
   `indexeddb-schema`, `design-tokens-css`, the output object in `pixel-art-pipeline`, and the
   headers in `netlify-static-deploy`. Never change one silently: set `contracts_touched` and list
   every consumer under `needs:`.
3. **Say "blocked" early.** Return `status: blocked` with the missing input rather than guessing.
4. **Prove it.** `verify:` must be runnable by someone else (a command, a test name, a URL plus DevTools steps).
5. **No secrets, no servers.** This is a static, browser-only app. Never add API keys, backends,
   analytics or third-party network calls.

## File ownership map

| Path | Owner | Main consumers |
|---|---|---|
| `index.html`, `src/app/**` | web-app-engineer | everyone |
| `src/cv/pixelate.js` | opencv-js-expert | webassembly-expert, qa-test-engineer |
| `src/worker/cv-worker.js`, `src/worker/cv-client.js`, `vendor/**` | webassembly-expert | web-app-engineer |
| `src/db/**` | indexeddb-expert | web-app-engineer |
| `styles/tokens.css`, `styles/app.css`, `assets/icons/**` | ui-designer-apple-liquid-glass (Sable) | web-app-engineer |
| `docs/design/ux-*.md` (flows, states, copy) | ux-designer-apple-hig (Wren) | web-app-engineer, ui designer, technical-writer |
| `tests/**`, `playwright.config.*`, `tests/fixtures/**` | qa-test-engineer | everyone |
| `netlify.toml`, `_headers` | netlify-deploy-engineer | security-privacy-reviewer |
| `docs/security.md` | security-privacy-reviewer | netlify-deploy-engineer |
| `README.md`, `docs/user-guide.md`, `docs/report.md` | technical-writer | — |
| `.claude/**`, `docs/expert-roster.md` | meta-agent | orchestrator |
| `docs/team/plan.md`, `docs/team/decisions.md` | orchestrator | everyone |
| `CLAUDE.md` | meta-agent (with orchestrator) | everyone |
| `knowledge/<agent>/**` (notes and worked examples) | that agent (structure: meta-agent) | that agent |

Research context for all agents is in `docs/01…05-*.md`. Read the relevant one before starting.

---
_Preloaded by: `orchestrator`, `meta-agent`, `opencv-js-expert`, `webassembly-expert`, `indexeddb-expert`, `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig`, `web-app-engineer`, `qa-test-engineer`, `netlify-deploy-engineer`, `security-privacy-reviewer`, `technical-writer`._
