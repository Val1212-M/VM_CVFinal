---
name: web-worker-protocol
description: "The message contract between the main thread (cv-client.js) and the OpenCV worker (cv-worker.js): message types, transferables, job ids, timeouts, cancel and respawn. Use when implementing either side, the UI that calls it, or tests for it."
---

# Worker protocol (contract: `worker-protocol`, v1)

Owner: webassembly-expert. Consumers: web-app-engineer, opencv-js-expert, qa-test-engineer.

## main → worker
| type | payload | transfer |
|---|---|---|
| `pixelate` | `{ id, imageData, settings: { spriteWidth, paletteSize, smoothing, scale } }` | `[imageData.data.buffer]` |
| `ping` | `{ id }` | — |

## worker → main
| type | payload |
|---|---|
| `ready` | `{ version }` (OpenCV build line), sent once after `getCv()` resolves |
| `fatal` | `{ error }` (OpenCV failed to load; the client shows retry) |
| `progress` | `{ id, stage: 'resize'|'smooth'|'kmeans'|'paint'|'upscale' }` (optional) |
| `result` | `{ id, w, h, scale, sprite: ImageData, preview: ImageData, palette, compactness, ms }`, transferring `sprite.data.buffer` and `preview.data.buffer` |
| `error` | `{ id, error, code? }` (readable message; C++ errors translated via `cv.exceptionFromPtr`) |
| `pong` | `{ id }` |

## Client (`cv-client.js`) API
```js
const cv = new CvClient('/src/worker/cv-worker.js');
await cv.ready;                                   // rejects after 30 s or on fatal
const r = await cv.pixelate(imageData, settings); // rejects on error or 20 s timeout
cv.cancel();                                      // terminate + respawn
```
Behaviour:
- **One job at a time.** A new request while busy either waits or replaces the old one ("latest wins"). The UI disables Generate while busy.
- **Watchdog:** on job timeout or `worker.onerror`, call `terminate()`, respawn, reject pending jobs with a readable message.
- The worker wraps `onmessage` in try/catch and **always** answers each `id`.
- Never post DOM objects. Use only ImageData, ArrayBuffers and plain objects.

Changing this contract requires a Handoff with `contracts_touched: worker-protocol`.

---
_Preloaded by: `orchestrator`, `opencv-js-expert`, `webassembly-expert`, `web-app-engineer`, `qa-test-engineer`._
