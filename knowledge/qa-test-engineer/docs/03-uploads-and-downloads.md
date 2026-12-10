# Playwright: file upload and download

**Sources (retrieved 2026-12-10)**
- Playwright Docs, *Actions → Upload files*: https://playwright.dev/docs/input#upload-files
- Playwright Docs, *Downloads*: https://playwright.dev/docs/downloads

## Upload facts
- `locator.setInputFiles()` "expects first argument to point to an input element with the type `"file"`". It takes
  paths, arrays, or an in-memory file: `{ name, mimeType, buffer }`. An empty array clears the selection.
- For dynamically created inputs, wait for `page.waitForEvent('filechooser')` and then call `fileChooser.setFiles()`.

## Download facts
- "For every attachment downloaded by the page, `page.on('download')` event is emitted." Files go to a temp folder,
  and the `Download` object gives the URL, `suggestedFilename()` and the payload.
- Pattern: "Start waiting for download before clicking. Note no await." Then `const download = await downloadPromise`.
- "Downloaded files are deleted when the browser context that produced them is closed." Read or `saveAs()` before
  closing.

## Project checks
- Upload: a valid PNG (in-memory buffer), a corrupt file, and an unsupported type each produce the right UI state.
- Download: the suggested file name matches `pixelart-<w>x<h>-<k>c-<yyyymmdd>.png`, the bytes start with the PNG
  signature `89 50 4E 47 0D 0A 1A 0A`, and the decoded image has at most K colors.
Tested: `examples/app.spec.mjs`.
