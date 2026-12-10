# Input handling, DOM safety and the privacy claim: review checklist

**Sources (MDN, retrieved 2026-12-10)**
- `<input type="file">`: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/file
- `Content-Security-Policy` (XSS defense): https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy
- `script-src` (inline handlers blocked): https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src
- *Storage quotas and eviction criteria* (data stays per origin): https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
- `createImageBitmap()` (decode via the browser): https://developer.mozilla.org/en-US/docs/Web/API/Window/createImageBitmap

## Threats that exist in a browser-only image app
| Threat | Control | How to verify |
|---|---|---|
| XSS through a sprite name, file name or IndexedDB value rendered into the DOM | `textContent` only, never `innerHTML` with data; CSP without `'unsafe-inline'` | grep for `innerHTML`/`insertAdjacentHTML`; `examples/security-checks.cjs` (xss test) |
| Malicious or huge image files | decode only through `createImageBitmap` / `<img>` (browser sandbox); size cap 25 MB; downscale to ≤ 1024 px before OpenCV | QA fixture with a corrupt and an oversized file |
| `accept` treated as validation | check `file.type` and catch decode errors (`accept` is only a hint; `value` is a fake path) | code review |
| Data leaving the device | no `fetch` to other origins; `connect-src 'self'`; no analytics; no third-party fonts or CDNs | CSP + `examples/security-checks.cjs` |
| Camera left on | `track.stop()` on close, capture and `pagehide` | QA fake-camera test checks `readyState === 'ended'` |
| Stored data readable by other sites | IndexedDB is per origin (MDN); nothing to do except never weaken the origin (no iframes from other origins) | — |

## Privacy statement the app may truthfully make (only after the checks pass)
"Your photos are processed on your device and stored only in this browser. Nothing is uploaded."
Add "Clearing your browser data, or not visiting for 7 days in Safari, may delete your gallery" (MDN eviction facts).
