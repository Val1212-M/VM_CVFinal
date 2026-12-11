# Decisions and handoff log (orchestrator: Maren)

## Decisions
| # | Decision | Why | Owner |
|---|---|---|---|
| D1 | Pin OpenCV.js **4.13.0** from the official `opencv-4.13.0-docs.zip` GitHub release asset (`js/bin/opencv.js`), committed as `vendor/opencv-4.13.0.js` (10,964,323 bytes, sha256 `63366510248adf3a7eddf3e793dd825404efb7df3749f4d6f8557c7fa4ca8aa0`). | `docs.opencv.org` was not reachable from the build environment (proxy 403); the release asset is the other source named in `opencv-js-loading`. | webassembly-expert |
| D2 | Keep the stock single-file build (10.46 MiB) even though it is above Netlify's 10 MB *recommendation* (support forum guidance, not a hard cap). | Option 3 in `docs/04-netlify-deployment.md` §2; a custom or `--disable_single_file` build needs an Emscripten toolchain. Verify after the first deploy (200, full size, compressed transfer). | netlify-deploy-engineer |
| D3 | All headers live in `netlify.toml` (no `_headers`), CSP only on disjoint paths (`/`, `/*.html`, `/how-it-works`, `/resources`, `/src/worker/*`). | The user asked for headers in `netlify.toml`; one source of truth avoids drift. | netlify-deploy-engineer + security-privacy-reviewer |
| D4 | `pipeline-output` gains two **additive** fields: `settings` (incl. kmeans parameters, for the DB record) and, in the worker reply, `heapBytes`; palette entries whose rounded colors collide are merged. | Lets the DB record `settings.kmeans` per `db-schema`, and lets QA measure the Wasm heap. No field removed or renamed, so consumers are unaffected. | opencv-js-expert, webassembly-expert |
| D5 | The client queues jobs (one at a time) and uses a generation counter so Cancel also voids a job that has not reached the worker yet. | Found by QA in Wave 2 (race: cancel before post ran the job on the respawned worker). | webassembly-expert |
| D6 | Changing a segment does not auto re-run; the button becomes "Make Again". Every generated sprite is auto-saved. | Wren's original "re-run on change" plus auto-save would flood the gallery. | ux-designer-apple-hig |
| D7 | New token `--color-segment-on` (additive). | Sable's dark-mode review: the selected segment was indistinguishable. | ui-designer-apple-liquid-glass |
| D8 | Tests use `node:test` + the `playwright` library against `tests/serve-netlify.py`, which applies `netlify.toml` headers locally. | `@playwright/test` is not installed and nothing may be downloaded; the custom server makes CSP/caching testable locally. | qa-test-engineer |

## Execution note
The `Agent` tool was not available to the orchestrator in this run (nested at the spawn-depth limit), so Maren executed
each expert lane herself, in wave order, using each expert's skills, knowledge folder and file ownership, and ran each
peer review as a separate checklist pass against that reviewer's skill. The log below records each lane's handoff as it
would be routed.

## Handoff log (who -> whom, artifact)
| # | From | To | Artifact / contract |
|---|---|---|---|
| H1 | ux-designer-apple-hig | ui designer, web-app-engineer, technical-writer | `docs/design/ux-flow.md` (states, copy deck, controls) |
| H2 | ui-designer-apple-liquid-glass | web-app-engineer | `styles/tokens.css` (design-tokens v1), then `styles/app.css` |
| H3 | security-privacy-reviewer | netlify-deploy-engineer | `docs/security.md` page and worker CSP strings |
| H4 | netlify-deploy-engineer | qa-test-engineer, security-privacy-reviewer | `netlify.toml` headers |
| H5 | opencv-js-expert | webassembly-expert | `src/cv/pixelate.js` (`self.pixelate`, pipeline-output v1 + D4) |
| H6 | webassembly-expert | web-app-engineer | `cv-client.js` API (`CvClient`, `toCappedImageData`, state events), worker-protocol v1 |
| H7 | indexeddb-expert | web-app-engineer | `src/db/db.js` API (db-schema v1, `resetAppData`, `onDbEvent('blocked')`, `isQuotaError`) |
| H8 | web-app-engineer | qa-test-engineer | `data-testid` hooks, `window.__pixelArt` diagnostic hook |
| H9 | qa-test-engineer | webassembly-expert | failing evidence: cancel race (test 9) -> fixed (D5) |
| H10 | qa-test-engineer | ui designer, ux designer | screenshots `tests/screenshots/*.png` for review |
| H11 | ui designer / ux designer | web-app-engineer / ui designer | review fixes: dark segment (D7), gallery button wrap, storage label in GB |
| H12 | all builders | technical-writer | verified commands and results for README, user guide, report |

## Peer reviews
| Reviewer | Reviewed | Outcome |
|---|---|---|
| webassembly-expert | `src/cv/pixelate.js` | Pass: every Mat tracked and deleted in `finally`; outputs copied out of the heap before delete; views re-read after `kmeans`; no DOM use. |
| opencv-js-expert | `src/worker/cv-worker.js` | Pass: worker creates no Mats of its own; module boxed as `{ cv }` (thenable gotcha); C++ exceptions translated with `exceptionFromPtr`. |
| indexeddb-expert | DB use in `src/app/main.js` | Pass: Blobs built before `saveSprite` (no awaits in transactions); quota and blocked paths handled; settings restored. |
| security-privacy-reviewer | code + `netlify.toml` | Pass: no `innerHTML`/eval/inline handlers/inline styles; no network APIs in `src/`; one CSP per response; worker-only `'unsafe-eval'`. Note: publish dir `.` also serves `docs/`, `tests/`, `knowledge/`, `.claude/` (no secrets; acceptable). |
| ui-designer-apple-liquid-glass | screenshots light/dark/mobile | Changes requested -> fixed: dark selected segment (D7), gallery buttons wrapping. AA contrast verified for all text pairs (lowest 4.85:1). |
| ux-designer-apple-hig | screenshots + flows | Changes requested -> fixed: storage label "10240.7 MB" -> "10 GB available"; segment re-run rule revised (D6). |
| qa-test-engineer | whole app vs Definition of Done | 11/11 tests pass, 3 consecutive runs. |

---

# Release 2 (2026-12-11): Bead Pattern Maker for Anya

## Execution note
As in release 1, the `Agent` tool was not available to the orchestrator in this session, so Maren executed each
expert lane herself in wave order, kept to each lane's file ownership, and ran every peer review as a separate
checklist pass against the reviewer's skill. Nothing was dispatched to separate agents; the "from → to" entries
below are the routed hand-offs between lanes.

## Decisions
| # | Date | Decision | Why | Owner | Contracts |
|---|---|---|---|---|---|
| D9 | 2026-12-11 | All v2 contract changes are additive and documented in `docs/team/contracts.md` | keep every v1 consumer and test working | orchestrator | all |
| D10 | 2026-12-11 | Board widths 29 and 58 added; default stays 64 | 29 = one small pegboard, 58 = 2 × 2 (brief); keeping the default keeps release-1 tests and stored settings valid | opencv-js-expert | pipeline-output v2 |
| D11 | 2026-12-11 | Regions = top-level contours of `findContours(RETR_CCOMP)` per color mask (8-connected); tiny = ≤ 2 beads measured with `boundingRect` + `countNonZero` | RETR_EXTERNAL misses regions inside holes; the same contours draw the outlines | opencv-js-expert | pipeline-output v2 |
| D12 | 2026-12-11 | Bead counts via `cv.calcHist` on the label map (one bin per color) | the histogram technique does the shopping list | opencv-js-expert | pipeline-output v2 |
| D13 | 2026-12-11 | Merge k-means centers closer than ΔE76 3 (on by default, `mergeSimilar:false` for the ablation) | first eval run: noise split true colors into shades ΔE 0.6–2.5 apart, 39.5% beads off on the hard set; after the fix 22.4% | opencv-js-expert (from QA evidence) | pipeline-output v2 |
| D14 | 2026-12-11 | Client boot timeout 30 s → 90 s | throttled fresh-context test (2.4 Mbit/s): engine ready after 38.4 s | webassembly-expert (from QA evidence) | worker-protocol v2 |
| D15 | 2026-12-11 | `.claude/skills/*` (contract skills) and `CLAUDE.md` are **not** edited in this run; `docs/team/contracts.md` is the v2 source of truth until meta-agent updates the skills with the user's approval | `.claude/**` is team configuration; agent messages cannot authorise changing it | orchestrator | — |
| D16 | 2026-12-11 | IndexedDB v2: `case 1` migration creates index `width` and backfills `shoppingList` with a cursor inside the upgrade transaction | proper versioned migration, no awaits in the transaction | indexeddb-expert | db-schema v2 |
| D17 | 2026-12-11 | Phones (coarse pointer) and browsers without `getUserMedia` use `<input type=file accept="image/*" capture="environment">` for Take Photo; upload accepts `image/*` | system camera UI is the reliable path on phones (brief, HIG) | web-app-engineer + ux-designer-apple-hig | — |
| D18 | 2026-12-11 | Smoothing default stays Median; caption "Off for drawings and line art · Median for photos" | eval: Off is exact on 18/18 flat images, but Median is needed on noise (4 vs 52 and 3 vs 238 regions) | ux-designer-apple-hig | — |
| D19 | 2026-12-11 | Evaluation numbers are written only by `tests/eval/run-eval.mjs` (docs/evaluation.md, How it works block, README block between markers), seed 20261211 | numbers must come from the run, never typed | qa-test-engineer | — |
| D20 | 2026-12-11 | Release-1 e2e tests changed only where copy or the DB version changed intentionally ("Pattern ready", "beads", `version 2`) | keep old coverage; renamed product | qa-test-engineer | — |
| D21 | 2026-12-11 | Design tokens v1.1: `--color-tiny`, `--color-grid` added | tiny-spot emphasis and table rules in light and dark | ui-designer-apple-liquid-glass | design-tokens v1.1 |

## Hand-off log
| # | Date | Wave | From → To | What | Contracts touched | Review outcome |
|---|---|---|---|---|---|---|
| H13 | 2026-12-11 | 0 | orchestrator → all builders | `docs/team/contracts.md` v2 frozen | pipeline-output, worker-protocol, db-schema, design-tokens | n/a (contract) |
| H14 | 2026-12-11 | 0 | ux-designer-apple-hig → web-app-engineer, ui designer, technical-writer | `docs/design/ux-flow.md` release-2 section: layout, copy deck, accessibility | none | used as spec |
| H15 | 2026-12-11 | 1 | opencv-js-expert → webassembly-expert | `pixelate.js` v2 output (palette regions/tiny, regions, tinyRegions, pattern, cell, similarMerged) | pipeline-output v2 | Otto review: pass (see below) |
| H16 | 2026-12-11 | 1 | webassembly-expert → web-app-engineer | worker passes all fields, transfers pattern buffer; `bootMs` 90 s | worker-protocol v2 | Iris review: pass |
| H17 | 2026-12-11 | 1 | indexeddb-expert → web-app-engineer, qa-test-engineer | `db.js` v2, `shoppingListFromPalette`, migration | db-schema v2 | Quinn migration test: pass |
| H18 | 2026-12-11 | 1 | ui designer → web-app-engineer | tokens v1.1, switch, shopping list, pattern pane, print CSS, eval table styles | design-tokens v1.1 | Wren review: pass |
| H19 | 2026-12-11 | 1 | web-app-engineer → qa-test-engineer | new `data-testid`s: capture-input, merge-tiny, pattern-pane/-canvas/-zoom, bead-total, tiny-note, download-pattern, print-pattern, download-list, intro | none | tests written against them |
| H20 | 2026-12-11 | 2 | qa-test-engineer → opencv-js-expert | eval evidence: noise splits true colors into shades ΔE 0.6–2.5 apart (39.5% beads off, hard set) | pipeline-output v2 (additive `mergeSimilar`, `similarMerged`) | fixed (D13); re-run 22.4% |
| H21 | 2026-12-11 | 2 | qa-test-engineer → webassembly-expert | throttled first visit: engine ready at 38.4 s, past the 30 s boot timeout | worker-protocol v2 (timeout only) | fixed (D14); test passes |
| H22 | 2026-12-11 | 2 | qa-test-engineer → ux-designer-apple-hig | eval evidence: median erases 1–2-bead details (3 colors lost on flat), needed on noise | none | smoothing caption added (D18) |
| H23 | 2026-12-11 | 2 | qa-test-engineer → ui designer, ux designer | screenshots 11–14 (desktop list, pattern view, phone, How it works) | none | Sable pass; Wren: "1 regions" → fixed |
| H24 | 2026-12-11 | 2 | ux-designer-apple-hig → web-app-engineer | pluralise "region"/"color" in list and total | none | fixed in `ui.js`, re-tested |
| H25 | 2026-12-11 | 2 | security-privacy-reviewer → netlify-deploy-engineer | no header change needed; review in `docs/security.md` | headers: none | pass |
| H26 | 2026-12-11 | 3 | netlify-deploy-engineer → orchestrator | local header check on `/how-it-works.html`, `/assets/eval/*.png`, worker script: one CSP each, nosniff | none | pass (no push; parent deploys) |
| H27 | 2026-12-11 | 3 | qa-test-engineer → technical-writer | eval numbers (generated), test counts 26/26 | none | README, How it works, user guide, report, paper notes written |

## Peer reviews (release 2)
| Reviewer | Reviewed | Outcome |
|---|---|---|
| webassembly-expert (Otto) | `src/cv/pixelate.js` v2 | Pass. One issue was caught when the code was first written, before any test ran: `hier.data32S` was cached across `contours.get()`/`boundingRect()` allocations; it is now re-read each iteration. Every Mat/MatVector deleted (`findRegions` and `renderPattern` delete locals in `finally`; tracked Mats in the main `finally`); label map kept in a JS-owned `Uint8Array`. Heap flat in 20 browser and 30 Node runs. |
| opencv-js-expert (Iris) | `src/worker/cv-worker.js` v2 | Pass: the envelope (`type`, `id`) cannot be overwritten by pipeline fields; pattern buffer transferred only when present; no Mats in the worker. |
| indexeddb-expert (Hazel) | DB use in `src/app/main.js` | Pass: pattern and sprite PNG Blobs are built before `saveSprite`; `shoppingListFromPalette` is used for new records; `mergeTiny` setting validated before `putSettings`. |
| ui-designer-apple-liquid-glass (Sable) | screenshots 11–14, print emulation | Pass: tokens only, AA text on swatch cards, 5-segment control fits 390 px with 44 px targets, pattern scrolls in its own box, print shows only the pattern and list. Note: in full-page phone screenshots the sticky glass bar appears mid-page (capture artefact, not a layout bug). |
| ux-designer-apple-hig (Wren) | flows, copy, screenshots | Changes requested → fixed: "1 regions"/"1 colors" pluralisation. Accepted: no auto re-run when Merge changes (D6 kept), the tiny-spot note says what to do next. |
| security-privacy-reviewer (Vera) | capture input, input types, CSV, print, How it works assets, headers | Pass (table in `docs/security.md`); faces and consent are documented. |
| qa-test-engineer (Quinn) | whole app against the Definition of Done + release-2 brief | `npm test` 26/26 pass (9 unit + 11 release-1 e2e + 6 release-2 e2e); `npm run eval` 25 images × 3 configs. |
