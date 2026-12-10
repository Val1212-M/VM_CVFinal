# Delivery plan: Pixel-Art Maker (orchestrator: Maren)

Goal: build the browser-only Pixel-Art Maker and make it deploy-ready for Netlify (static, no servers, no keys).

## Execution note
In this run the orchestrator was itself launched as a nested subagent at the depth limit, so the `Agent` tool was
withheld (see `knowledge/orchestrator/docs/01-subagents-delegation-and-parallelism.md`: "At the depth limit the `Agent`
tool is withheld and the subagent does its delegated work itself"). The orchestrator therefore executed every expert
lane itself, one lane at a time, following each expert's skills, knowledge folder and file ownership, and recorded each
lane's Handoff Report and each peer review in `docs/team/decisions.md`.

## Waves
| Wave | Lane (owner) | Output | Depends on |
|---|---|---|---|
| 0 | ux-designer-apple-hig (Wren) | `docs/design/ux-flow.md` (states, controls, copy) | — |
| 0 | ui-designer-apple-liquid-glass (Sable) | `styles/tokens.css` | — |
| 0 | webassembly-expert (Otto) | `vendor/opencv-4.13.0.js` pinned, `web-worker-protocol` v1 confirmed | — |
| 0 | indexeddb-expert (Hazel) | `indexeddb-schema` v1 confirmed | — |
| 0 | security-privacy-reviewer (Vera) | `docs/security.md` CSP + privacy rules | — |
| 0 | netlify-deploy-engineer (Dash) | `netlify.toml`, `_headers` (CSP from Vera) | Vera |
| 1 | opencv-js-expert (Iris) | `src/cv/pixelate.js` (pipeline-output) | — |
| 1 | webassembly-expert (Otto) | `src/worker/cv-worker.js`, `src/worker/cv-client.js` | Iris contract |
| 1 | indexeddb-expert (Hazel) | `src/db/db.js` (+ reset, blocked upgrade) | schema |
| 1 | ui designer (Sable) | `styles/app.css` | Wren flow, tokens |
| 1 | web-app-engineer (Milo) | `index.html`, `how-it-works.html`, `resources.html`, `src/app/**` | Wren, Sable tokens, contracts |
| 1 | qa-test-engineer (Quinn) | `tests/fixtures/*.png` (generated), `tests/**` | contracts |
| 2 | qa-test-engineer | e2e in Chromium, leak test, screenshots | Wave 1 |
| 2 | peer reviews | Sable + Wren (screenshots), Vera (code + headers), Otto (reviews Iris), Iris (reviews Otto worker), Hazel (reviews Milo DB use) | Wave 1 |
| 3 | netlify-deploy-engineer | headers check served locally | Wave 2 |
| 3 | technical-writer (Paige) | `README.md`, `docs/user-guide.md`, `docs/report.md` | Wave 2 |
