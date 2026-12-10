# CLAUDE.md: Pixel-Art Maker (Computer Vision final project)

## The project
A **browser-only** Pixel-Art Maker. The user uploads a photo or takes one with the webcam, then picks a sprite width
(32 / 64 / 128 px) and a palette size (8 / 12 / 16 colors). The app shrinks the image (`cv.resize`, `INTER_AREA`), reduces it
to a small palette with **k-means** (`cv.kmeans`, `KMEANS_PP_CENTERS`), and scales it back up with hard pixel edges
(`INTER_NEAREST`). It shows the palette as swatches, downloads the sprite as a PNG, and keeps every sprite in a gallery that
survives a refresh.

**Fixed decision. Do not reopen it:**
- Everything runs in the browser, deployed to **Netlify as a static site**.
- **No servers, no serverless functions, no API keys, no third-party runtime calls.**
- **OpenCV.js** (compiled to **WebAssembly**) does the computer vision, inside a **Web Worker**.
- **IndexedDB** stores sprites (original + pixel-art Blobs, palette, settings), user settings and history.

Research pack (read before working): `docs/README.md` → `docs/01-opencv-js-pipeline.md`,
`02-wasm-memory-workers.md`, `03-indexeddb-storage.md`, `04-netlify-deployment.md`,
`05-troubleshooting-hangs-devtools.md`. Team design: `docs/expert-roster.md`.

## The team (project subagents in `.claude/agents/`)

| Agent | Name · model | Role |
|---|---|---|
| `orchestrator` | **Maren** · opus | **Team lead.** Plans waves, runs experts in parallel, routes every handoff, guards contracts, gates shipping |
| `meta-agent` | **Theo** · sonnet | Maintains the team itself: agents, skills, roster, this file |
| `opencv-js-expert` | **Iris** · opus | CV pipeline: `src/cv/pixelate.js` |
| `webassembly-expert` | **Otto** · opus | OpenCV.js loading, Web Worker + client, Wasm performance and memory, `vendor/` |
| `indexeddb-expert` | **Hazel** · sonnet | `src/db/**`: schema, transactions, quota and persistence |
| `ui-designer-apple-liquid-glass` | **Sable** · sonnet | Apple-inspired Liquid Glass visual design, `styles/**`, tokens, icons |
| `ux-designer-apple-hig` | **Wren** · sonnet | Apple-HIG-inspired flows, states, copy, accessible interactions (`docs/design/`) |
| `web-app-engineer` | **Milo** · sonnet | `index.html`, `src/app/**`: UI and integration |
| `qa-test-engineer` | **Quinn** · sonnet | Playwright tests, fixtures, Definition-of-Done gate, screenshots |
| `netlify-deploy-engineer` | **Dash** · haiku | `netlify.toml`, `_headers`, deploy and live verification |
| `security-privacy-reviewer` | **Vera** · sonnet | CSP (WebAssembly), camera and input rules, privacy sign-off |
| `technical-writer` | **Paige** · sonnet | README, user guide, final report |

Each agent preloads its knowledge from **project skills** in `.claude/skills/<skill>/SKILL.md` through its `skills:`
frontmatter (23 skills; the sharing table is in `docs/expert-roster.md`). Every agent preloads `team-handoff-protocol`.

**Knowledge folders:** every agent also has `knowledge/<agent>/docs/` (notes from official documentation, each with its source link) and `knowledge/<agent>/examples/` (small worked examples that were run, with recorded results). Each agent file has a **Before you answer** section: read every file in that folder first and prefer it over memory. Index and key findings: `knowledge/README.md`.

**Brains and personalities:** each agent has a first name, a personality (its **Who you are** section) and a `model:` chosen for its job: opus for the orchestrator, OpenCV.js and WebAssembly experts, sonnet for everyday engineering, design, review and writing, haiku for the Netlify checklist job. Table: `docs/agent-brains.md`. The orchestrator never passes a `model` on Agent calls, because that would override the file.

## How the team works

1. **The orchestrator runs the experts in parallel.** It splits a goal into waves (`project-delivery-plan`):
   Wave 0 design and contracts → Wave 1 build → Wave 2 integrate and test → Wave 3 ship. All independent tasks in a wave
   are dispatched at the same time (several Agent calls in one message), each with a self-contained brief.
2. **Agents hand work to each other through the orchestrator, never directly.** Only `orchestrator` has the `Agent`
   tool; experts can't spawn or call one another. An expert finishes by returning a **Handoff Report**
   (`team-handoff-protocol`): status, files changed, contracts touched, and `needs:` requests addressed to other
   agents. The orchestrator reads it and dispatches those requests to the named experts, in parallel when they are
   independent.
3. **Shared contracts keep parallel work from colliding.** They are versioned in skills, and each has one owner:
   `web-worker-protocol` (WebAssembly expert), `pixel-art-pipeline` output (OpenCV.js expert), `indexeddb-schema`
   (IndexedDB expert), `design-tokens-css` (Sable), headers and CSP (Netlify engineer, with CSP content from the security
   reviewer). A change is flagged with `contracts_touched:` and the orchestrator re-briefs the consumers.
4. **File ownership:** each path has one owner (map in `team-handoff-protocol`). Agents edit only their own files
   and request other changes through the orchestrator.
5. **Done means verified:** QA gates each wave against the Definition of Done, and Sable, Wren and the security
   reviewer sign off before deploy.

### Starting the team
- In a session: *"Use the orchestrator agent to …"* (for example "build Wave 0"), or @-mention `orchestrator`.
- Or run the orchestrator as the main agent: `claude --agent orchestrator`.
- Nested subagents are allowed up to three levels by default, so the orchestrator can launch experts even when it is itself
  running as a subagent.
- Changes to the team (new role, new skill) go to `meta-agent`, which keeps `docs/expert-roster.md`, `.claude/` and
  this file consistent.

## Conventions
- Layout and rules: `static-web-app-architecture` (vanilla ES modules, classic worker for OpenCV, no build step).
- Run locally: `python3 -m http.server 8080` → http://localhost:8080 (Wasm and workers need http, not file://).
- Every `cv.Mat` is deleted (`cv-mat-memory`). OpenCV never runs on the main thread.
- CSP: strict page policy; only the worker script's policy adds `'unsafe-eval'` (OpenCV.js Embind needs it; verified).
- No awaits inside IndexedDB transactions (`indexeddb-resilience`).
- Cite official docs (OpenCV, MDN, Chrome DevTools, Netlify, webassembly.org) for technical claims.
- Never commit secrets. None are needed.
