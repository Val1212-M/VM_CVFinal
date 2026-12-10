---
name: browser-testing-playwright
description: "How the team tests the Pixel-Art Maker in a real browser with Playwright: local static server, fixtures, pipeline invariant checks, worker timeout and leak tests, IndexedDB persistence across reload, download events, fake webcam, accessibility checks. Use when writing or running tests or verifying a change."
---

# Browser testing with Playwright

Environment note: Chromium and Playwright are preinstalled in the cloud container (`require('playwright')`
works). Do not run `playwright install`. Pass `--trace off` unless debugging.

## Setup
- Serve the site: `python3 -m http.server 8080` (or Playwright `webServer` config).
- Fixtures in `tests/fixtures/`: `photo-landscape.jpg` (≈ 1600×1200), `photo-portrait.jpg`,
  `flat-4-colors.png` (known palette), `tiny-3x3.png` (K > N edge case), `huge-6000x4000.jpg` (cap test), `not-an-image.txt`.

## Must-have specs
1. **Pipeline invariants** (in a page that loads the worker): for each of 32/64/128 × 8/12/16, check
   `sprite.width === spriteWidth`, unique colors ≤ K, every color ∈ palette, Σ count = w·h, and every preview block is a single color.
2. **Known palette:** `flat-4-colors.png` with K=8 → ≤ 4 non-empty palette entries, each close to a source color.
3. **Responsiveness:** during Generate on `huge-6000x4000.jpg`, the main thread stays responsive (e.g. a `requestAnimationFrame` counter keeps ticking).
4. **Timeout/cancel:** stub a slow job (test hook) → client rejects with a readable message and the worker respawns, so the next job succeeds.
5. **Leak/OOM:** 20 consecutive 128 px / K=16 generations → no `error`/`fatal`, the page stays alive.
6. **Persistence:** generate → reload → the sprite is still in the gallery. Delete → reload → gone. Settings restored.
7. **Blocked upgrade:** open two pages, bump the version in a test build → the banner appears.
8. **Quota:** mock `put` to throw `QuotaExceededError` → friendly message.
9. **Download:** `page.waitForEvent('download')`, file name pattern, PNG signature, dimensions.
10. **Webcam:** launch Chromium with `--use-fake-ui-for-media-stream --use-fake-device-for-media-stream` → capture works; deny path shows the upload fallback.
11. **Accessibility:** keyboard-only flow; axe-core (dev dependency) has no serious violations.
12. **Smoke on the live URL** after deploy (opencv loads, one sprite, headers present).

Screenshots for designers: deviceScaleFactor 2 for images people will see.
Report: test names, pass/fail, and failing output in the Handoff `verify:` field.

---
_Preloaded by: `web-app-engineer`, `qa-test-engineer`, `netlify-deploy-engineer`._
