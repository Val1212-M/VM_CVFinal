---
name: indexeddb-resilience
description: "Making IndexedDB reliable in the Pixel-Art Maker: transaction lifetime (no awaits inside), blocked and versionchange handling across tabs, QuotaExceededError, navigator.storage.persist/estimate, eviction, object URL cleanup. Use when implementing db.js, gallery features, or debugging lost or unsaved sprites."
---

# IndexedDB resilience

Research: `docs/03-indexeddb-storage.md`.

1. **Transaction lifetime.** MDN: a transaction becomes inactive when you return to the event loop
   without a pending request. **Create every Blob (toBlob/convertToBlob) before opening the
   transaction**, then `put` synchronously and await `tx.oncomplete`. Awaiting anything else inside → `TransactionInactiveError`.
2. **Commit point = `complete`.** Errors abort and roll back the whole transaction. Surface `abort`/`error`.
3. **Atomic multi-store writes:** save the sprite and its history entry in one `readwrite` transaction over both stores.
4. **Multi-tab upgrades:** set `db.onversionchange = () => { db.close(); banner('Reload to update') }`;
   `request.onblocked` → banner "Close other Pixel-Art Maker tabs"; handle `VersionError`.
5. **Unexpected close:** `db.onclose` → banner and reconnect on the next action.
6. **Quota:** catch `QuotaExceededError` on every write, show "Storage is full: delete some sprites",
   and show a storage meter from `navigator.storage.estimate()`.
7. **Persistence:** call `navigator.storage.persist()` after the first successful save. Chromium decides silently; Firefox prompts.
8. **Eviction facts:** best-effort data can be evicted under storage pressure (LRU by origin);
   Incognito data disappears; Safari can evict script data after 7 days without interaction; each origin
   (prod / deploy preview / custom domain) has its own database.
9. **Memory:** `URL.createObjectURL(blob)` for display, and `URL.revokeObjectURL` when the card unmounts.
10. **Large galleries:** page with a cursor on the `createdAt` index (`'prev'` = newest first).

Chromium quota: up to 60% of total disk per origin. Firefox best-effort: min(10% of disk, 10 GiB).

---
_Preloaded by: `indexeddb-expert`, `web-app-engineer`, `qa-test-engineer`._
