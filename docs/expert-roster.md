# Expert roster: Pixel-Art Maker team

The team that designs, builds, tests and deploys the **Pixel-Art Maker**: a browser-only app where OpenCV.js (compiled to WebAssembly, running in a Web Worker) turns a photo into retro pixel art and IndexedDB keeps the sprite gallery. It is deployed to Netlify as a static site, with no servers and no API keys.

Roles are limited to what a static, browser-only app needs: there are no backend, database-server, DevOps/cloud or ML-training roles. Each role is a Claude Code project subagent in `.claude/agents/<name>.md`. Each skill is a project skill in `.claude/skills/<skill>/SKILL.md`, preloaded into agents through their `skills:` field.

**Delegation model:** only the orchestrator can spawn agents (only it has the `Agent` tool). Experts work in parallel when the orchestrator dispatches them, and they hand work to each other **only through the orchestrator**, using the Handoff Report defined in the `team-handoff-protocol` skill.

**Totals:** 12 agents · 23 skills.

## 1. Roles

| # | Agent (file name) | Role | Job (one line) |
|---|---|---|---|
| 1 | `orchestrator` | Orchestrator (team lead): Maren | Runs the team: turns goals into a wave plan, dispatches experts in parallel, routes every handoff between them, guards shared contracts, and decides when the app is ready to ship. |
| 2 | `meta-agent` | Meta agent (team architect): Theo | Designs and maintains the team itself: writes and audits the subagent and skill files, keeps the roster, CLAUDE.md and skill wiring consistent, and proposes new roles or skills when gaps appear. |
| 3 | `opencv-js-expert` | OpenCV.js expert: Iris | Owns the computer-vision core: implements and tunes the shrink → k-means palette → nearest-neighbour pipeline in OpenCV.js, worker-safe and leak-free. |
| 4 | `webassembly-expert` | WebAssembly expert: Otto | Owns the runtime: self-hosts and loads OpenCV.js (Wasm), runs it in a Web Worker with a safe message protocol, watchdog and respawn, and keeps load time, speed and memory within budget. |
| 5 | `indexeddb-expert` | IndexedDB expert: Hazel | Owns persistence: designs the versioned IndexedDB schema and implements db.js so sprites (original + pixel-art Blobs, palette, settings), user settings and history survive refreshes, upgrades and storage pressure. |
| 6 | `ui-designer-apple-liquid-glass` | UI designer: Sable (Apple-style Liquid Glass) | Sable designs the look: an Apple-inspired Liquid Glass visual language (translucent controls over color-accurate canvases), design tokens, component styles, icons and light/dark themes. |
| 7 | `ux-designer-apple-hig` | UX designer: Wren (Apple HIG) | Wren designs how it works: HIG-inspired flows, information hierarchy, every screen state, plain-language copy and accessible interactions, from first photo to downloaded sprite and gallery. |
| 8 | `web-app-engineer` | Web app (front-end) engineer: Milo | Builds the app shell and integrates everything: the static HTML/ES-module UI, upload and webcam input, settings, result view, PNG download and gallery, wired to the worker client and db.js. |
| 9 | `qa-test-engineer` | QA and test engineer: Quinn | Proves it works: builds the Playwright test suite and fixtures, verifies pipeline invariants, worker resilience, memory, persistence, downloads, webcam and accessibility, and gates every wave against the Definition of Done. |
| 10 | `netlify-deploy-engineer` | Netlify deploy engineer: Dash | Ships it: owns netlify.toml and _headers (caching, MIME, security headers), checks the opencv.js file-size limit, prepares the Git-connected static deploy, and verifies the live site. |
| 11 | `security-privacy-reviewer` | Security and privacy reviewer: Vera | Keeps it safe and private: defines the CSP (including what WebAssembly needs), camera and input-handling rules, and reviews code and headers so photos never leave the device. |
| 12 | `technical-writer` | Technical writer: Paige | Explains it: writes the README, the user guide (including DevTools troubleshooting) and the course final report, and keeps the research docs index current. |

Required by the brief: `orchestrator`, `opencv-js-expert`, `webassembly-expert`, `indexeddb-expert`, plus `meta-agent`, `ui-designer-apple-liquid-glass` (persona **Sable**) and `ux-designer-apple-hig` (persona **Wren**). The other five (`web-app-engineer`, `qa-test-engineer`, `netlify-deploy-engineer`, `security-privacy-reviewer`, `technical-writer`) cover integration, verification, static hosting, the CSP needed for WebAssembly plus camera privacy, and the course deliverables.

## 2. Each role and its skills

### Leadership

#### `orchestrator`: Orchestrator (team lead): Maren
*Runs the team: turns goals into a wave plan, dispatches experts in parallel, routes every handoff between them, guards shared contracts, and decides when the app is ready to ship.*

- **Tools:** Agent, Read, Write, Edit, Glob, Grep, Bash
- **Skills:** `team-handoff-protocol`, `project-delivery-plan`, `static-web-app-architecture`, `pixel-art-pipeline`, `web-worker-protocol`, `indexeddb-schema`, `design-tokens-css`, `netlify-static-deploy`

#### `meta-agent`: Meta agent (team architect): Theo
*Designs and maintains the team itself: writes and audits the subagent and skill files, keeps the roster, CLAUDE.md and skill wiring consistent, and proposes new roles or skills when gaps appear.*

- **Tools:** Read, Write, Edit, Glob, Grep, Bash
- **Skills:** `team-handoff-protocol`, `agent-authoring`, `project-delivery-plan`, `static-web-app-architecture`, `project-docs-writing`

### Core experts

#### `opencv-js-expert`: OpenCV.js expert: Iris
*Owns the computer-vision core: implements and tunes the shrink → k-means palette → nearest-neighbour pipeline in OpenCV.js, worker-safe and leak-free.*

- **Tools:** Read, Write, Edit, Glob, Grep, Bash
- **Skills:** `team-handoff-protocol`, `pixel-art-pipeline`, `opencv-js-api`, `cv-mat-memory`, `opencv-js-loading`, `web-worker-protocol`, `webassembly-performance`, `webcam-capture`, `png-export-download`, `static-web-app-architecture`

#### `webassembly-expert`: WebAssembly expert: Otto
*Owns the runtime: self-hosts and loads OpenCV.js (Wasm), runs it in a Web Worker with a safe message protocol, watchdog and respawn, and keeps load time, speed and memory within budget.*

- **Tools:** Read, Write, Edit, Glob, Grep, Bash
- **Skills:** `team-handoff-protocol`, `opencv-js-loading`, `web-worker-protocol`, `webassembly-performance`, `cv-mat-memory`, `pixel-art-pipeline`, `opencv-js-api`, `netlify-static-deploy`, `browser-security-privacy`, `chrome-devtools-debugging`, `static-web-app-architecture`

#### `indexeddb-expert`: IndexedDB expert: Hazel
*Owns persistence: designs the versioned IndexedDB schema and implements db.js so sprites (original + pixel-art Blobs, palette, settings), user settings and history survive refreshes, upgrades and storage pressure.*

- **Tools:** Read, Write, Edit, Glob, Grep, Bash
- **Skills:** `team-handoff-protocol`, `indexeddb-schema`, `indexeddb-resilience`, `png-export-download`, `chrome-devtools-debugging`, `browser-security-privacy`, `static-web-app-architecture`

### Design

#### `ui-designer-apple-liquid-glass`: UI designer: Sable (Apple-style Liquid Glass)
*Sable designs the look: an Apple-inspired Liquid Glass visual language (translucent controls over color-accurate canvases), design tokens, component styles, icons and light/dark themes.*

- **Tools:** Read, Write, Edit, Glob, Grep, Bash
- **Skills:** `team-handoff-protocol`, `apple-liquid-glass-visual`, `design-tokens-css`, `apple-hig-ux`, `accessibility-wcag`

#### `ux-designer-apple-hig`: UX designer: Wren (Apple HIG)
*Wren designs how it works: HIG-inspired flows, information hierarchy, every screen state, plain-language copy and accessible interactions, from first photo to downloaded sprite and gallery.*

- **Tools:** Read, Write, Edit, Glob, Grep
- **Skills:** `team-handoff-protocol`, `apple-hig-ux`, `accessibility-wcag`, `design-tokens-css`, `apple-liquid-glass-visual`, `webcam-capture`, `pixel-art-pipeline`

### Build, quality and ship

#### `web-app-engineer`: Web app (front-end) engineer: Milo
*Builds the app shell and integrates everything: the static HTML/ES-module UI, upload and webcam input, settings, result view, PNG download and gallery, wired to the worker client and db.js.*

- **Tools:** Read, Write, Edit, Glob, Grep, Bash
- **Skills:** `team-handoff-protocol`, `static-web-app-architecture`, `web-worker-protocol`, `indexeddb-schema`, `indexeddb-resilience`, `design-tokens-css`, `apple-hig-ux`, `accessibility-wcag`, `webcam-capture`, `png-export-download`, `opencv-js-loading`, `browser-security-privacy`, `browser-testing-playwright`, `chrome-devtools-debugging`

#### `qa-test-engineer`: QA and test engineer: Quinn
*Proves it works: builds the Playwright test suite and fixtures, verifies pipeline invariants, worker resilience, memory, persistence, downloads, webcam and accessibility, and gates every wave against the Definition of Done.*

- **Tools:** Read, Write, Edit, Glob, Grep, Bash
- **Skills:** `team-handoff-protocol`, `browser-testing-playwright`, `pixel-art-pipeline`, `opencv-js-api`, `cv-mat-memory`, `web-worker-protocol`, `webassembly-performance`, `indexeddb-schema`, `indexeddb-resilience`, `accessibility-wcag`, `png-export-download`, `chrome-devtools-debugging`, `project-delivery-plan`

#### `netlify-deploy-engineer`: Netlify deploy engineer: Dash
*Ships it: owns netlify.toml and _headers (caching, MIME, security headers), checks the opencv.js file-size limit, prepares the Git-connected static deploy, and verifies the live site.*

- **Tools:** Read, Write, Edit, Glob, Grep, Bash
- **Skills:** `team-handoff-protocol`, `netlify-static-deploy`, `static-web-app-architecture`, `opencv-js-loading`, `browser-security-privacy`, `webassembly-performance`, `browser-testing-playwright`, `chrome-devtools-debugging`

#### `security-privacy-reviewer`: Security and privacy reviewer: Vera
*Keeps it safe and private: defines the CSP (including what WebAssembly needs), camera and input-handling rules, and reviews code and headers so photos never leave the device.*

- **Tools:** Read, Write, Edit, Glob, Grep, Bash
- **Skills:** `team-handoff-protocol`, `browser-security-privacy`, `netlify-static-deploy`, `static-web-app-architecture`, `webcam-capture`, `indexeddb-schema`

#### `technical-writer`: Technical writer: Paige
*Explains it: writes the README, the user guide (including DevTools troubleshooting) and the course final report, and keeps the research docs index current.*

- **Tools:** Read, Write, Edit, Glob, Grep
- **Skills:** `team-handoff-protocol`, `project-docs-writing`, `chrome-devtools-debugging`, `static-web-app-architecture`, `pixel-art-pipeline`, `netlify-static-deploy`, `apple-hig-ux`

## 3. Skills and the agents that share them

| Skill | What it gives the agent | Shared by | # |
|---|---|---|---|
| `team-handoff-protocol` | How every agent on the Pixel-Art Maker team hands work back to the orchestrator: the Handoff Report format, file ownership map, and shared-contract rules. | `orchestrator`, `meta-agent`, `opencv-js-expert`, `webassembly-expert`, `indexeddb-expert`, `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig`, `web-app-engineer`, `qa-test-engineer`, `netlify-deploy-engineer`, `security-privacy-reviewer`, `technical-writer` | 12 |
| `static-web-app-architecture` | The architecture rules for the Pixel-Art Maker: a static, browser-only app with no build step, no server and no API keys, plus the folder layout, module boundaries and local dev server. | `orchestrator`, `meta-agent`, `opencv-js-expert`, `webassembly-expert`, `indexeddb-expert`, `web-app-engineer`, `netlify-deploy-engineer`, `security-privacy-reviewer`, `technical-writer` | 9 |
| `chrome-devtools-debugging` | How to diagnose and fix Pixel-Art Maker problems in Chrome DevTools: the Application panel's IndexedDB view (view, refresh, delete entry, clear store, delete database), Storage and Clear site data and quota simulation, worker console, Sources threads, Performance, Network cache and MIME checks. | `webassembly-expert`, `indexeddb-expert`, `web-app-engineer`, `qa-test-engineer`, `netlify-deploy-engineer`, `technical-writer` | 6 |
| `pixel-art-pipeline` | The Pixel-Art Maker algorithm and its output contract: shrink with INTER_AREA, optional median/bilateral smoothing, k-means palette quantization, nearest-neighbour upscale, palette extraction. | `orchestrator`, `opencv-js-expert`, `webassembly-expert`, `ux-designer-apple-hig`, `qa-test-engineer`, `technical-writer` | 6 |
| `browser-security-privacy` | Security and privacy requirements for a browser-only image app: Content-Security-Policy for OpenCV.js (strict page policy, worker policy with unsafe-eval for Embind), camera Permissions-Policy, no data leaving the device, safe file handling and DOM output. | `webassembly-expert`, `indexeddb-expert`, `web-app-engineer`, `netlify-deploy-engineer`, `security-privacy-reviewer` | 5 |
| `indexeddb-schema` | The IndexedDB contract for the Pixel-Art Maker: database name/version, object stores (sprites, settings, history), indexes, the sprite record shape with image Blobs and palette, and migration rules. | `orchestrator`, `indexeddb-expert`, `web-app-engineer`, `qa-test-engineer`, `security-privacy-reviewer` | 5 |
| `netlify-static-deploy` | Deploying the Pixel-Art Maker to Netlify as a static site: publish directory, _headers and netlify.toml syntax, caching rules (immutable versioned vendor file, revalidated app shell), application/wasm, file-size guidance, atomic deploys, post-deploy checks. | `orchestrator`, `webassembly-expert`, `netlify-deploy-engineer`, `security-privacy-reviewer`, `technical-writer` | 5 |
| `web-worker-protocol` | The message contract between the main thread (cv-client.js) and the OpenCV worker (cv-worker.js): message types, transferables, job ids, timeouts, cancel and respawn. | `orchestrator`, `opencv-js-expert`, `webassembly-expert`, `web-app-engineer`, `qa-test-engineer` | 5 |
| `accessibility-wcag` | Accessibility requirements (WCAG 2.2 AA) for the Pixel-Art Maker: contrast over glass, keyboard and focus, labels and roles for segmented controls and swatches, live regions for processing status, alt text for sprites, reduced motion and transparency. | `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig`, `web-app-engineer`, `qa-test-engineer` | 4 |
| `apple-hig-ux` | Wren's UX rules for the Pixel-Art Maker, based on Apple Human Interface Guidelines principles: hierarchy and clarity, the core create flow, progressive disclosure, segmented controls for sprite and palette size, feedback for every state, plain-language errors, safe destructive actions, empty states. | `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig`, `web-app-engineer`, `technical-writer` | 4 |
| `design-tokens-css` | The design-token contract between Sable (UI), Wren (UX) and the web-app engineer: CSS custom properties in styles/tokens.css for color, glass material, radius, spacing, type, shadow and motion, with light/dark and accessibility overrides. | `orchestrator`, `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig`, `web-app-engineer` | 4 |
| `opencv-js-loading` | How to self-host, load and detect readiness of OpenCV.js 4.13 (promise-typed cv, onRuntimeInitialized, importScripts in a classic worker, boot timeout, version pinning). | `opencv-js-expert`, `webassembly-expert`, `web-app-engineer`, `netlify-deploy-engineer` | 4 |
| `png-export-download` | Exporting and downloading sprites as PNG in the browser: ImageData to PNG Blob (canvas.toBlob / OffscreenCanvas.convertToBlob), native vs upscaled export, download links with object URLs, file naming, optional palette export. | `opencv-js-expert`, `indexeddb-expert`, `web-app-engineer`, `qa-test-engineer` | 4 |
| `webassembly-performance` | WebAssembly performance and footprint guidance for OpenCV.js in this app: build variants (single-file, split .wasm, SIMD, threads), heap growth and OOM, performance budgets and how to measure them. | `opencv-js-expert`, `webassembly-expert`, `qa-test-engineer`, `netlify-deploy-engineer` | 4 |
| `webcam-capture` | Capturing a single photo from the webcam in the browser for the Pixel-Art Maker: getUserMedia constraints, secure context, permission and error states, mirrored preview, frame grab to ImageData, stopping tracks, upload fallback. | `opencv-js-expert`, `ux-designer-apple-hig`, `web-app-engineer`, `security-privacy-reviewer` | 4 |
| `browser-testing-playwright` | How the team tests the Pixel-Art Maker in a real browser with Playwright: local static server, fixtures, pipeline invariant checks, worker timeout and leak tests, IndexedDB persistence across reload, download events, fake webcam, accessibility checks. | `web-app-engineer`, `qa-test-engineer`, `netlify-deploy-engineer` | 3 |
| `cv-mat-memory` | Memory-safety rules for OpenCV.js: why every cv.Mat/MatVector must be deleted, the try/finally tracker pattern, copying results out of the WASM heap, detached views, and worker respawn as the reset. | `opencv-js-expert`, `webassembly-expert`, `qa-test-engineer` | 3 |
| `indexeddb-resilience` | Making IndexedDB reliable in the Pixel-Art Maker: transaction lifetime (no awaits inside), blocked and versionchange handling across tabs, QuotaExceededError, navigator.storage.persist/estimate, eviction, object URL cleanup. | `indexeddb-expert`, `web-app-engineer`, `qa-test-engineer` | 3 |
| `opencv-js-api` | Exact OpenCV.js 4.13 API facts and gotchas for the pixel-art pipeline: matFromImageData, cvtColor, resize flags, medianBlur/bilateralFilter constraints, kmeans/TermCriteria in JS, data views, missing Mat.reshape, imread/imshow DOM dependency. | `opencv-js-expert`, `webassembly-expert`, `qa-test-engineer` | 3 |
| `project-delivery-plan` | Phases, parallel waves, milestones and the Definition of Done for building and shipping the Pixel-Art Maker. | `orchestrator`, `meta-agent`, `qa-test-engineer` | 3 |
| `apple-liquid-glass-visual` | Sable's visual language for the Pixel-Art Maker: an Apple-inspired Liquid Glass look on the web (translucent layered materials with backdrop-filter, specular edges, continuous corners, system type, vibrancy, light/dark), color-accurate canvases, and fallbacks for reduced transparency and contrast. | `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig` | 2 |
| `project-docs-writing` | How the team writes project documentation for the Pixel-Art Maker final project: README, user guide with troubleshooting, final report structure, cited sources, tone and formatting. | `meta-agent`, `technical-writer` | 2 |
| `agent-authoring` | How to write and maintain this team's Claude Code project subagents (.claude/agents/*.md) and skills (.claude/skills/NAME/SKILL.md): required frontmatter, the skills preload field, tool scoping that enforces orchestrator-only delegation, and consistency checks against docs/expert-roster.md. | `meta-agent` | 1 |

## 4. Skill × agent matrix

Key: **ORC** = `orchestrator` · **META** = `meta-agent` · **CV** = `opencv-js-expert` · **WASM** = `webassembly-expert` · **IDB** = `indexeddb-expert` · **UI** = `ui-designer-apple-liquid-glass` · **UX** = `ux-designer-apple-hig` · **WEB** = `web-app-engineer` · **QA** = `qa-test-engineer` · **NET** = `netlify-deploy-engineer` · **SEC** = `security-privacy-reviewer` · **DOC** = `technical-writer`

| Skill | ORC | META | CV | WASM | IDB | UI | UX | WEB | QA | NET | SEC | DOC |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| `team-handoff-protocol` | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● |
| `static-web-app-architecture` | ● | ● | ● | ● | ● |  |  | ● |  | ● | ● | ● |
| `chrome-devtools-debugging` |  |  |  | ● | ● |  |  | ● | ● | ● |  | ● |
| `pixel-art-pipeline` | ● |  | ● | ● |  |  | ● |  | ● |  |  | ● |
| `browser-security-privacy` |  |  |  | ● | ● |  |  | ● |  | ● | ● |  |
| `indexeddb-schema` | ● |  |  |  | ● |  |  | ● | ● |  | ● |  |
| `netlify-static-deploy` | ● |  |  | ● |  |  |  |  |  | ● | ● | ● |
| `web-worker-protocol` | ● |  | ● | ● |  |  |  | ● | ● |  |  |  |
| `accessibility-wcag` |  |  |  |  |  | ● | ● | ● | ● |  |  |  |
| `apple-hig-ux` |  |  |  |  |  | ● | ● | ● |  |  |  | ● |
| `design-tokens-css` | ● |  |  |  |  | ● | ● | ● |  |  |  |  |
| `opencv-js-loading` |  |  | ● | ● |  |  |  | ● |  | ● |  |  |
| `png-export-download` |  |  | ● |  | ● |  |  | ● | ● |  |  |  |
| `webassembly-performance` |  |  | ● | ● |  |  |  |  | ● | ● |  |  |
| `webcam-capture` |  |  | ● |  |  |  | ● | ● |  |  | ● |  |
| `browser-testing-playwright` |  |  |  |  |  |  |  | ● | ● | ● |  |  |
| `cv-mat-memory` |  |  | ● | ● |  |  |  |  | ● |  |  |  |
| `indexeddb-resilience` |  |  |  |  | ● |  |  | ● | ● |  |  |  |
| `opencv-js-api` |  |  | ● | ● |  |  |  |  | ● |  |  |  |
| `project-delivery-plan` | ● | ● |  |  |  |  |  |  | ● |  |  |  |
| `apple-liquid-glass-visual` |  |  |  |  |  | ● | ● |  |  |  |  |  |
| `project-docs-writing` |  | ● |  |  |  |  |  |  |  |  |  | ● |
| `agent-authoring` |  | ● |  |  |  |  |  |  |  |  |  |  |

## 5. Shared contracts (owner → consumers)

| Contract | Defined in skill | Owner | Consumers |
|---|---|---|---|
| Worker message protocol | `web-worker-protocol` | `webassembly-expert` | `web-app-engineer`, `opencv-js-expert`, `qa-test-engineer` |
| Pipeline output object | `pixel-art-pipeline` | `opencv-js-expert` | `webassembly-expert`, `web-app-engineer`, `qa-test-engineer` |
| IndexedDB schema | `indexeddb-schema` | `indexeddb-expert` | `web-app-engineer`, `qa-test-engineer`, `security-privacy-reviewer` |
| Design tokens | `design-tokens-css` | `ui-designer-apple-liquid-glass` | `web-app-engineer`, `ux-designer-apple-hig` |
| HTTP headers / CSP | `netlify-static-deploy`, `browser-security-privacy` | `netlify-deploy-engineer` (CSP content from `security-privacy-reviewer`) | `webassembly-expert`, `qa-test-engineer` |

A contract change is reported with `contracts_touched:` in a Handoff Report. The orchestrator then updates the owner first and re-briefs the consumers in parallel.

## 6. How the team runs

1. **Wave 0, design and contracts (parallel):** Wren (flows, states, copy), Sable (tokens), WebAssembly expert (worker protocol, pinned OpenCV.js), IndexedDB expert (schema), Netlify engineer (headers draft), security reviewer (CSP).
2. **Wave 1, build (parallel):** OpenCV.js expert (`pixelate.js`), WebAssembly expert (worker + client), IndexedDB expert (`db.js`), web-app engineer (UI with mocks), Sable (`app.css`), QA (harness + pipeline tests).
3. **Wave 2, integrate:** web-app engineer wires the real modules. QA runs e2e, leak and timeout tests. Sable and Wren review screenshots. The security reviewer signs off.
4. **Wave 3, ship:** Netlify engineer deploy checklist, technical writer docs and report, QA live smoke test.

## 7. Knowledge folders

Every agent has `knowledge/<agent>/docs/` (reference notes from official documentation, each with its source link) and `knowledge/<agent>/examples/` (small worked examples that were run, with recorded results). Each agent file has a **Before you answer** section: read every file there first and prefer it over memory. The agent owns its folder; `meta-agent` keeps the structure consistent.

| Agent | Docs | Examples |
|---|---:|---:|
| [`orchestrator`](../knowledge/orchestrator/) | 2 | 5 |
| [`meta-agent`](../knowledge/meta-agent/) | 3 | 4 |
| [`opencv-js-expert`](../knowledge/opencv-js-expert/) | 5 | 5 |
| [`webassembly-expert`](../knowledge/webassembly-expert/) | 5 | 5 |
| [`indexeddb-expert`](../knowledge/indexeddb-expert/) | 6 | 7 |
| [`ui-designer-apple-liquid-glass`](../knowledge/ui-designer-apple-liquid-glass/) | 5 | 7 |
| [`ux-designer-apple-hig`](../knowledge/ux-designer-apple-hig/) | 6 | 5 |
| [`web-app-engineer`](../knowledge/web-app-engineer/) | 4 | 6 |
| [`qa-test-engineer`](../knowledge/qa-test-engineer/) | 4 | 4 |
| [`netlify-deploy-engineer`](../knowledge/netlify-deploy-engineer/) | 3 | 4 |
| [`security-privacy-reviewer`](../knowledge/security-privacy-reviewer/) | 3 | 2 |
| [`technical-writer`](../knowledge/technical-writer/) | 3 | 6 |

See `CLAUDE.md` for how to start the team, and `docs/README.md` for the research pack every agent reads.

## 8. Names, models and personalities

Every agent has a first name, a personality and a model chosen for its job. See `docs/agent-brains.md`.
