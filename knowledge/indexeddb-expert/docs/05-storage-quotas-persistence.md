# Storage quotas, persistence and eviction

**Source:** MDN, *Storage quotas and eviction criteria*: https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
(retrieved 2026-12-10). Related: MDN `StorageManager.estimate()`: https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/estimate and
`StorageManager.persist()`: https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist

## Facts
- Quotas and eviction apply **per origin** (scheme + host + port).
- **Best-effort** (default): "persists as long as the origin is below its quota, the device has enough storage space,
  and the user doesn't choose to delete the data". **Persistent**: evicted only if the user chooses to.
- Opt in with `navigator.storage.persist()`. Firefox shows a permission prompt; "Safari and most Chromium-based browsers
  … automatically approve or deny the request based on the user's history of interaction with the site".
- "Research from the Chrome team shows that data is very rarely deleted by the browser" for regularly visited sites.
- Private browsing: different quotas, and data is usually deleted when the session ends.
- Web Storage (localStorage) is limited to about 5 MiB per origin. That is why sprites go to IndexedDB, not localStorage.
- **Firefox:** best-effort max = the smaller of 10% of the disk or 10 GiB (group limit). Persistent: up to 50% of the
  disk (capped at 8 TiB).
- **Chromium (Chrome, Edge):** an origin can store up to **60% of the total disk size**.
- **Safari (17+):** about 60% for browser apps (about 15% for embedded web views). Safari also proactively deletes
  script-written data of origins with **no user interaction in the last 7 days** when tracking prevention is on.
- Under storage pressure, browsers evict best-effort origins **least-recently-used first**.
- Exceeding the quota → `QuotaExceededError` (a transaction failure reason on the IDBTransaction page).
- MDN notes browsers also store WebAssembly code caches per origin.

## Project rules
- Show "Storage used X of Y" from `navigator.storage.estimate()` (`usage`, `quota`).
- Call `navigator.storage.persist()` after the user saves their first sprite (a user gesture makes approval more likely).
- On `QuotaExceededError`: keep the sprite on screen, explain, and offer "Delete old sprites". Never fail silently.
- Store a **downscaled** original (≤1024 px JPEG), not the camera file.
- Tell users (user guide) that Safari may delete the gallery after 7 days without a visit, and that private mode doesn't keep it.
