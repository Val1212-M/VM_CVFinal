# QA test engineer: worked examples

| File | Shows |
|---|---|
| `playwright.config.mjs` | `webServer` starts `python3 -m http.server`, `baseURL`, fake-camera launch flags, a `dark` + reduced-motion project used only for `@visual` tests |
| `app.spec.mjs` | User-level tests with web-first assertions (no sleeps): upload from an in-memory PNG (built in Node), status text, `aria-checked` on the segmented control, **download event** (file name pattern and PNG signature), **IndexedDB persistence across reload** (`toHaveCount` plus `expect.poll`), damaged-file message, fake camera track lifecycle, dark screenshot |
| `fixture/` | A tiny stand-in page with the real app's user-visible contract, so the spec runs before the app exists. Point `webServer` at the repo root once `index.html` is built |

## Run
```bash
npm i -D @playwright/test@1.63.0      # match the installed browser build
CI=1 npx playwright test -c playwright.config.mjs --reporter=list --trace off
```
## Recorded result (2026-12-10, Playwright 1.63.0, Chromium)
```
✓ [chromium] upload → ready → download a valid PNG
✓ [chromium] the gallery survives a reload (IndexedDB)
✓ [chromium] a damaged file shows a friendly message and keeps Download disabled
✓ [chromium] fake camera gives a live track @camera
✓ [chromium] dark screenshot for design review @visual
✓ [dark]     dark screenshot for design review @visual
6 passed (1.9s)
```
## Notes
- `python3 -m http.server` logs requests to stderr, and `webServer.stderr` defaults to `"pipe"`, so `[WebServer]` lines
  appear in the output. Set `stderr: 'ignore'` for quiet runs.
- Each test gets a fresh browser context, so IndexedDB starts empty per test. Persistence must be tested with
  `page.reload()` inside one test.
