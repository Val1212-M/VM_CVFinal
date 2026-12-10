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
