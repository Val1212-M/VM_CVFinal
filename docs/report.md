# Final report: Bead Pattern Maker (release 2) and Pixel-Art Maker (release 1)

## Release 2 (2026-12-11): Bead Pattern Maker
**User and problem.** Anya sells fuse-bead keychains and spends about an hour per design charting a photo onto graph
paper and counting beads. The app now produces a printable pattern and a bead shopping list in seconds.

**What changed** (contracts v2, all additive: `docs/team/contracts.md`):
- Pipeline: board widths 29/58 added; `cv.calcHist` bead counts; `cv.findContours` (`RETR_CCOMP`) region counts,
  `boundingRect` + `countNonZero` tiny-region measurement, optional merge; similar-color merge (ΔE < 3); printable
  pattern drawn with `line`, `drawContours`, `rectangle`.
- Worker v2 passes every field through and transfers the pattern; boot timeout 30 s → 90 s.
- IndexedDB v2 with a migration (index `width`, shopping list backfilled from v1 palettes).
- UI: new title and intro, board widths, merge switch, shopping list, Pattern view, print stylesheet, CSV, phone camera
  through `<input accept="image/*" capture>`.
- Evaluation: 25 generated images with known answers, real pipeline in Chromium (`docs/evaluation.md`).

**Verification:** `npm test` → 26/26 pass (9 unit, 11 release-1 e2e, 6 release-2 e2e). `npm run eval` → 25 images × 3
configurations. Numbers: README and `docs/evaluation.md`. Paper material: `docs/paper-notes.md`.

---

## Release 1 goal
A browser-only Pixel-Art Maker, deployable to Netlify as a static site: photo or webcam in, sprite (32/64/128 px,
8/12/16 colors) out, palette swatches, PNG download, and a gallery that survives a refresh. No servers, no API keys,
no third-party runtime calls.

## Architecture
| Layer | Implementation |
|---|---|
| UI | `index.html` + vanilla ES modules in `src/app/` (no build step), Apple-inspired Liquid Glass styling in `styles/` |
| Computer vision | `src/cv/pixelate.js`: `cvtColor` → `resize INTER_AREA` → optional `medianBlur`/`bilateralFilter` → N×3 float samples → `kmeans` (k-means++, 3 attempts) → paint → `resize INTER_NEAREST` |
| WebAssembly | OpenCV.js 4.13.0 (single-file build, Wasm embedded), loaded once in a classic Web Worker (`src/worker/cv-worker.js`); `src/worker/cv-client.js` queues jobs, transfers pixel buffers, caps input at 1024 px, 30 s boot (90 s since release 2) / 20 s job watchdog, cancel = terminate + respawn |
| Storage | `src/db/db.js`: IndexedDB `pixelart-db` v1 (`sprites`, `settings`, `history`), Blobs for original and sprite, blocked-upgrade and quota handling, Reset app data |
| Hosting | `netlify.toml`: publish `.`, no build; CSP split between page (strict) and worker (`'unsafe-eval'` for Embind), immutable vendor caching, `application/wasm` rule |

## Verification (local, Chromium)
`npm test` → **11/11 pass**, three consecutive runs. Highlights:
- Exact sprite width and aspect ratio for 32/64/128 with ≤ K unique colors for K = 8/12/16, every sprite color in the
  palette, every preview block single-colored (scales ×16/×8/×4).
- Wasm heap 134,217,728 bytes after generation 1 and after generation 20 (1024×768 input, 128 px, 16 colors, bilateral).
- Animation frames kept painting during a job; cancel and watchdog respawn verified.
- Gallery persists across reload; record shape matches `db-schema` v1; blocked delete surfaces the "open in another
  tab" message; QuotaExceededError shows the "Storage is full" message.
- Headers served from `netlify.toml` by `tests/serve-netlify.py`: one CSP per response, no eval on pages, eval only on the
  worker script; page `eval` blocked; OpenCV boots under the worker policy.
- Screenshots: `tests/screenshots/01…10` (light, dark, mobile, error, pages).

## Team and handoffs
See `docs/team/plan.md` (waves) and `docs/team/decisions.md` (decisions, handoff log, peer reviews).

## Limitations and next steps
- `vendor/opencv-4.13.0.js` is 10.5 MiB, slightly above Netlify's 10 MB recommendation; verify on the first deploy, or
  move to a custom whitelist build.
- Live Netlify verification (curl header checks, live smoke test) needs the owner's Netlify account.
- Possible features: Lab color space, dithering, palette lock, sprite rename.
