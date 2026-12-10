# Example: Wave 1 dispatch (one message, five parallel Agent calls)

Wave 0 froze the contracts: `web-worker-protocol` v1, `indexeddb-schema` v1, `design-tokens-css` v1,
`pixel-art-pipeline` output v1. These five tasks touch disjoint files, so they run **in parallel**.

| # | subagent_type | Owns (may edit) | Reads | Done when |
|---|---|---|---|---|
| 1 | opencv-js-expert | `src/cv/pixelate.js` | `pixel-art-pipeline`, `cv-mat-memory`, `knowledge/opencv-js-expert/examples/02-pixelate-pipeline.cjs` | 32/64/128 × 8/12/16 give exact sizes and ≤ K colors; no Mat leak over 20 runs |
| 2 | webassembly-expert | `src/worker/**`, `vendor/**` | `web-worker-protocol`, `opencv-js-loading`, `knowledge/webassembly-expert/examples/` | boot < 30 s or a `fatal` message; job watchdog 20 s; respawn after timeout |
| 3 | indexeddb-expert | `src/db/**` | `indexeddb-schema`, `indexeddb-resilience`, `knowledge/indexeddb-expert/examples/db.mjs` | save, list newest first, delete; blocked/versionchange handled; no awaits in transactions |
| 4 | ui-designer-apple-liquid-glass | `styles/**`, `assets/icons/**` | `design-tokens-css`, `docs/design/ux-*.md` | light and dark; `prefers-reduced-transparency` and `prefers-contrast` fallbacks; contrast ≥ 4.5:1 |
| 5 | qa-test-engineer | `tests/**`, `playwright.config.*` | `browser-testing-playwright`, `knowledge/qa-test-engineer/examples/` | specs for the create flow and persistence, failing until Wave 2 integration |

Not in this wave: web-app-engineer (needs 1–4), Netlify (needs the CSP from security), writer (needs the built app).

## Brief template (task 3 shown in full)
```text
You are the indexeddb-expert. Goal: implement src/db/db.js for the Pixel-Art Maker.
Edit only: src/db/**.
Contract: indexeddb-schema v1 (do not change it; if you must, set contracts_touched: db-schema and list consumers in needs:).
Start from: knowledge/indexeddb-expert/examples/db.mjs (tested). Read your knowledge folder first.
Acceptance:
  - saveSprite/listSprites/deleteSprite/getSettings/putSettings exported as ES module functions
  - listSprites returns newest first via the createdAt index
  - onversionchange closes the connection; onblocked surfaces a message for the UI
  - no await inside any transaction
Verify: a runnable command (fake-indexeddb in Node or Playwright) and its output.
End with a Handoff Report (team-handoff-protocol).
```
