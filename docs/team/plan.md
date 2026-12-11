# Delivery plan (orchestrator: Maren)

## Release 2 (2026-12-11): Bead Pattern Maker for Anya

Goal: reframe the Pixel-Art Maker as a fuse-bead / cross-stitch pattern maker for Anya (a hobbyist who sells bead
keychains and hand-charts each design for about an hour), add a bead shopping list (histogram), region counting and
tiny-region merging (contours), a ground-truth evaluation that runs the real pipeline, phone support, and paper notes.
Keep everything that already works. Contracts: `docs/team/contracts.md` (v2, all additive).

### Execution note
The `Agent` tool was not available to the orchestrator in this session either (nested at the spawn-depth limit), so
Maren executed every expert lane herself, in wave order, keeping to each lane's file ownership, and ran each peer
review as a separate checklist pass against the reviewer's skill. Every hand-off and review is logged in
`decisions.md`. Nothing below was run in parallel by separate agents.

### Waves
| Wave | Lane (owner) | Output | Depends on |
|---|---|---|---|
| 0 | orchestrator | `docs/team/contracts.md` v2 (pipeline-output, worker-protocol, db-schema, tokens) | — |
| 0 | ux-designer-apple-hig (Wren) | `docs/design/ux-flow.md` v2: board sizes, shopping list, pattern view, tiny regions, phone camera | contracts |
| 0 | security-privacy-reviewer (Vera) | `docs/security.md`: capture input, faces, print, eval assets | contracts |
| 1 | opencv-js-expert (Iris) | `src/cv/pixelate.js` v2: calcHist shopping list, findContours regions, merge, pattern | contracts |
| 1 | webassembly-expert (Otto) | `cv-worker.js` pass-through + pattern transfer, `cv-client.js` boot timeout | contracts |
| 1 | indexeddb-expert (Hazel) | `src/db/db.js` v2 + migration | contracts |
| 1 | ui designer (Sable) | `styles/tokens.css` v1.1, `styles/app.css` (list, pattern, print) | Wren |
| 1 | qa-test-engineer (Quinn) | `tests/eval/` generator (≥ 20 images + truth), eval runner, unit tests | contracts |
| 1 | web-app-engineer (Milo) | `index.html`, `src/app/**`: board sizes, merge toggle, shopping list, pattern, print, phone capture | all above |
| 2 | qa-test-engineer | old + new e2e, mobile viewport, migration test, eval run → `docs/evaluation.md` | Wave 1 |
| 2 | peer reviews | Otto ↔ Iris, Hazel → Milo DB use, Sable + Wren → screenshots, Vera → camera/input/privacy | Wave 1 |
| 3 | technical-writer (Paige) | README, How it works (+ eval table, two failures), Resources, user guide, report, `docs/paper-notes.md` | Wave 2 numbers |
| 3 | netlify-deploy-engineer (Dash) | header check (local Netlify emulation); no push (parent session deploys) | Wave 2 |

---

## Release 1 (2026-12-10): Pixel-Art Maker
Built in four waves (design and contracts, build, integrate and test, ship). Same execution note applied. Full log in
`decisions.md` (D1–D8, H1–H12).
