# 05: Why the app can hang, and how a user fixes it in Chrome DevTools

A browser-only OpenCV.js + IndexedDB app has a handful of characteristic failure modes. For each one: the symptom, the cause, how the app should prevent it, and how a user (or grader) fixes it in Chrome.

---

## 1. Failure modes

### A. Stuck on "Loading OpenCV…"
| Cause | Prevention in code |
|---|---|
| The 8–10 MB `opencv.js` is slow or failed to download (network, 404 from a wrong path, a truncated deploy). | Show progress/state. 30 s boot timeout in `CvClient` (doc 02) → message + "Retry". Self-host with the correct path (doc 04). |
| The app waited for `<script onload>` instead of real readiness, or set `Module.onRuntimeInitialized` **after** the script loaded. | Use the `getCv()` helper (Promise check + `cv.Mat` check + `onRuntimeInitialized`) from doc 01. |
| `.wasm` served with the wrong MIME type (split builds only), so streaming compile is rejected. | `Content-Type: application/wasm` in `_headers` (doc 04), or use the single-file build. |
| An old cached `app.js` / `cv-worker.js` after a deploy points at a file that no longer exists. | Never mark un-hashed app files `immutable`. Version the OpenCV filename instead (doc 04). |

### B. The page freezes ("Page Unresponsive") when clicking Generate
| Cause | Prevention |
|---|---|
| `cv.kmeans` (or `bilateralFilter`) runs on the **main thread**. | Run all OpenCV work in a Web Worker (doc 02). |
| **k-means on a photo that is too large.** Cost ≈ N pixels × K × iterations × attempts. A 12 MP photo × 16 colors × 10 attempts is billions of distance computations. | **Shrink first** with `INTER_AREA` to the sprite size (≤ 128 px wide), *then* run k-means on ≤ 16 k pixels (doc 01). Also downscale the input to ≤ 1024 px before `matFromImageData`. |
| Too many attempts or iterations. The tutorial example uses 10 attempts with random centers. | `KMEANS_PP_CENTERS`, attempts = 3, maxCount ≈ 20, eps = 1.0. |
| `bilateralFilter` with a big `d` on a big image ("Large filters (d > 5) are very slow"). | `d = 5`, applied only on a small or medium image. |

### C. Worker is "stuck": spinner forever, no error
| Cause | Prevention |
|---|---|
| The worker threw while OpenCV was initializing, or an OpenCV C++ exception (a number/pointer) was not caught, so no reply was ever sent. | `try/catch` in `onmessage`, translate with `cv.exceptionFromPtr`, always post `{type:'error'}`. Listen to `worker.onerror`/`messageerror`. |
| Wasm abort (out of memory) kills the runtime. Later messages are never answered. | **Watchdog timeout per job → `worker.terminate()` + respawn** (doc 02). Respawning frees the whole Wasm heap. |
| Requests piled up from rapid clicking. | One job at a time, or "latest wins". Disable the button while busy. Provide a Cancel button (= terminate + respawn). |

### D. Memory grows until the tab crashes ("Aw, Snap!" / `Aborted(OOM)`)
| Cause | Prevention |
|---|---|
| `cv.Mat`s not `.delete()`d. The JS GC can't free the Wasm heap (doc 02 §2). | `try/finally` Mat tracker. Delete MatVector items and clones too. |
| Full-resolution originals kept as huge Mats, ImageData or object URLs. | Downscale early. `URL.revokeObjectURL` for gallery images. Store downscaled originals (doc 03). |
| Holding `mat.data` views across calls after heap growth (detached buffers, odd errors). | Copy out immediately with `new Uint8ClampedArray(mat.data)`. |

### E. Gallery never loads / app stuck at startup after an update (blocked DB upgrade)
| Cause | Prevention |
|---|---|
| A new deploy bumped `DB_VERSION`, but another tab still has the old connection open. `indexedDB.open` fires `blocked` and `upgradeneeded`/`success` never arrive. MDN: "all other open databases must explicitly acknowledge the request… (an `onblocked` event is fired until they are closed or reloaded)". | Every connection sets `db.onversionchange = () => db.close()`. `onblocked` shows "Close other tabs of this app". Handle `VersionError` (old code opening a newer DB). |
| An exception inside `onupgradeneeded` (for example creating a store that already exists) aborts the upgrade, and the app retries forever. | Migrations guarded by `event.oldVersion`. Surface `req.onerror`. |

### F. Saving fails or the gallery silently loses items
| Cause | Prevention |
|---|---|
| `TransactionInactiveError`: awaited `toBlob`/`convertToBlob`/a worker reply **inside** a transaction, so it auto-committed. | Create all Blobs first, then open the transaction (doc 03 §4). |
| `QuotaExceededError` (disk nearly full, Incognito quotas). | try/catch, a storage meter (`navigator.storage.estimate()`), and a "delete old sprites" action. |
| Data evicted: best-effort storage under disk pressure (LRU), Incognito session ended, or Safari's 7-day no-interaction rule. | `navigator.storage.persist()`. Tell users that the gallery is per browser, per origin. |
| Different origin: deploy preview vs production vs custom domain. | Document it. Each origin has its own IndexedDB. |

---

## 2. Fixing it in Chrome DevTools (user steps)

Open DevTools with **F12** or **Ctrl+Shift+I** (macOS: **Cmd+Option+I**).

### 2.1 Look at, or delete, the IndexedDB data (official steps: "View and change IndexedDB data")
1. Click the **Application** tab to open the **Application** panel. Expand **IndexedDB** to see the databases. Each entry reads like `pixelart-db - https://<site>.netlify.app` (database name + origin). Under it are the object stores (`sprites`, `settings`, `history`) and their indexes.
2. Click the **database** to see its **origin and version number**. This is useful to confirm whether an upgrade happened.
3. Click an **object store** to see its key-value pairs. **Total entries** shows the count, and **Key generator value** shows the next auto-increment key (for `history`). Click a cell in the **Value** column to expand it (Blobs show as Blob objects).
4. Click an **index** (for example `createdAt`) to view the store sorted by that index.
5. **Refresh:** values "do not update in real-time". Click **Refresh** on the store, or **Refresh database** on the database view.
6. **Editing** is not possible in the panel. Use a **Snippet** or the Console to run JS against IndexedDB if needed.
7. **Delete one entry:** select the row (highlighted blue), then press `Delete` or click **Delete Selected**. Use this for a corrupt sprite that breaks the gallery.
8. **Delete everything in a store:** click **Clear object store** (for example to reset `settings` to defaults).
9. **Delete the whole database:** view the database, then click **Delete database**. The app recreates it at the current version on the next load. **This is the fix for a broken or blocked upgrade** (close other tabs of the app first).

### 2.2 Clear site data (the "factory reset")
From the same official page, *Delete all IndexedDB storage*: open the **Clear storage** pane (labelled **Storage** under Application in current Chrome), make sure **IndexedDB** is checked, and click **Clear site data**. Leave the other boxes checked (cache storage, service workers, local storage) to also drop stale cached app files and any service worker. Chrome 88+ also exposes **Clear site data** from the Command Menu (Ctrl/Cmd+Shift+P → type "Clear site data").

The same **Storage** pane shows **usage by type** (how much space IndexedDB is using). Since Chrome 88, **Simulate custom storage quota** lets developers test the `QuotaExceededError` path by setting a tiny quota.

> Warning to users: Clear site data / Delete database permanently erases the gallery. Download any sprites you want to keep first.

### 2.3 A stuck worker or a frozen page
- **Console:** use the context dropdown (top left of the Console, "top") to choose the worker (`cv-worker.js`) and see its logs and errors. Uncaught OpenCV errors often appear as bare numbers (exception pointers).
- **Sources → Threads** pane: shows the worker thread. You can **pause** it to see where it is spinning (for example inside `kmeans`).
- **Performance** panel: record a Generate click. A long yellow "Task" on the Main track means work is on the main thread and needs to move to the worker.
- **Chrome Task Manager** (Shift+Esc, or ⋮ → More tools → Task manager): shows the tab's memory footprint. Steadily growing memory after each Generate means a Mat leak.
- **Recovery without code:** reload the tab (this kills the worker and its Wasm heap). If a reload doesn't help, use **Clear site data**, then reload.

### 2.4 Stale files after a deploy
- **Network** panel: tick **Disable cache** (it applies while DevTools is open) and reload. Check that `opencv-4.13.0.js` is 200 with the expected size, that `.wasm` (if any) has `content-type: application/wasm`, and that app files aren't served from an old cache.
- Hard reload: right-click the reload button (with DevTools open) → **Empty Cache and Hard Reload**.
- If a service worker is added later: **Application → Service workers → Unregister / Update on reload**.

---

## 3. Quick triage table (for a help screen)

| User sees | Most likely cause | Fix |
|---|---|---|
| "Loading OpenCV…" forever | download, path or MIME issue; old cached files | Network tab check → Hard reload → Clear site data |
| Page freezes on Generate | k-means on a huge image on the main thread | (dev) worker + shrink first; (user) wait, reload, try a smaller photo or fewer colors |
| Spinner never ends | worker crashed or OOM | Cancel/auto-timeout respawns the worker; reload |
| Tab crashes after many sprites | Mat leak or huge originals | reload; (dev) fix deletes, downscale |
| Gallery empty after update, "close other tabs" banner | blocked DB upgrade | close other tabs; else Application → IndexedDB → Delete database |
| "Storage full" error | quota | delete old sprites; Application → Storage shows usage |
| Gallery gone | Incognito, eviction, cleared data, different URL | use the same URL in a normal window; download favourites |

---

## Sources
- Chrome DevTools, View and change IndexedDB data: https://developer.chrome.com/docs/devtools/storage/indexeddb
- What's New in DevTools (Chrome 88): Simulate custom storage quota; Clear site data from the Command Menu: https://developer.chrome.com/blog/new-in-devtools-88
- MDN, Using IndexedDB (blocked/versionchange, transaction lifetime, shutdown): https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB
- MDN, Storage quotas and eviction criteria: https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
- MDN, Using Web Workers (terminate, onerror): https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers
- OpenCV.js Smoothing Images (bilateral filter cost): https://docs.opencv.org/4.13.0/dd/d6a/tutorial_js_filtering.html
- cv::kmeans: https://docs.opencv.org/4.13.0/d5/d38/group__core__cluster.html
