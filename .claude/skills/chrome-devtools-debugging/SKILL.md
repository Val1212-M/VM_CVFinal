---
name: chrome-devtools-debugging
description: "How to diagnose and fix Pixel-Art Maker problems in Chrome DevTools: the Application panel's IndexedDB view (view, refresh, delete entry, clear store, delete database), Storage and Clear site data and quota simulation, worker console, Sources threads, Performance, Network cache and MIME checks. Use when debugging hangs, storage issues, or writing troubleshooting help."
---

# Chrome DevTools playbook

Open with F12 / Ctrl+Shift+I (Cmd+Option+I on macOS). Full guide: `docs/05-troubleshooting-hangs-devtools.md`.

## IndexedDB (official steps)
1. **Application** panel → expand **IndexedDB** → `pixelart-db - <origin>`.
2. Click the database to see its **version**. Click a store for entries (**Total entries**, **Key generator value**).
3. Values don't update live: click **Refresh** (store) or **Refresh database**.
4. Not editable in the panel: use the Console or a Snippet.
5. Delete one row: select it → `Delete` / **Delete Selected**.
6. **Clear object store**: empties a store (for example to reset settings).
7. **Delete database**: the fix for a broken or blocked upgrade (close other tabs first).

## Clear site data
Application → **Storage** (Clear storage) → keep **IndexedDB** checked → **Clear site data**. Also in the
Command Menu (Ctrl/Cmd+Shift+P → "Clear site data"). The Storage pane shows usage and, since Chrome 88,
**Simulate custom storage quota** to test `QuotaExceededError`.

## Hangs
- Console context dropdown → choose `cv-worker.js` to see worker logs. Bare numbers in errors = OpenCV exception pointers.
- **Sources → Threads**: pause the worker to see where it spins.
- **Performance**: record Generate. Long main-thread tasks mean work is on the wrong thread.
- **Task Manager** (Shift+Esc): memory growing after each Generate means a Mat leak.
- **Network**: check `opencv-4.13.0.js` is 200 with the full size and the expected `cache-control`; `.wasm` should have `content-type: application/wasm`. Use "Disable cache" + reload, or **Empty Cache and Hard Reload**.

## Triage
| Symptom | Likely cause | Fix |
|---|---|---|
| Loading forever | download/path/MIME, stale files | Network check → hard reload → Clear site data |
| Freeze on Generate | k-means on a big image on the main thread | worker + shrink first |
| Endless spinner | worker crash/OOM | timeout respawn; reload |
| "Close other tabs" | blocked upgrade | close tabs; else Delete database |
| Storage full | quota | delete sprites; check the Storage pane |

---
_Preloaded by: `webassembly-expert`, `indexeddb-expert`, `web-app-engineer`, `qa-test-engineer`, `netlify-deploy-engineer`, `technical-writer`._
