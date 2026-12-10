# Chrome DevTools: view and change IndexedDB data

**Source:** Chrome for Developers, *View and change IndexedDB data*: https://developer.chrome.com/docs/devtools/storage/indexeddb
(retrieved 2026-12-10; page last updated 2019-03-18). Related: *What's New in DevTools (Chrome 88)*, simulate a custom
storage quota: https://developer.chrome.com/blog/new-in-devtools-88

## View
1. Open the **Application** panel and expand **IndexedDB**. Each entry is `database - origin`; inside it are object
   stores, and inside those, indexes.
2. Click a database to see its **origin and version number**. This is the fastest way to confirm a migration ran.
3. Click an object store to see key-value pairs. **Total entries** = record count. **Key generator value** = next key
   (only with autoIncrement).
4. Click a Value cell to expand it. Click an index to sort the store by that index.

## Refresh
"IndexedDB values in the Application panel **do not update in real-time**." Click **Refresh** (store) or **Refresh
database**. A missing sprite after Save is often just a stale view.

## Edit
"IndexedDB keys and values are **not editable** from the Application panel." Use the Console or a **Snippet**
(DevTools has page context) to run IndexedDB code.

## Delete
- One entry: select the row, then press `Delete` or click **Delete Selected**.
- All entries in a store: **Clear object store**.
- The whole database: select it, then **Delete database**.
- Everything: open the **Clear storage** pane, keep **IndexedDB** checked, then click **Clear site data**.

## Debugging recipes for our app
- "Gallery empty after refresh": check that `pixelart-db` exists with version 1 and `sprites` has entries (Refresh!).
- "Upgrade stuck": another tab holds the old version (see `04-blocked-and-versionchange.md`). Close it, or use Delete database.
- "Quota errors": in Chrome 88+, the Storage pane can **simulate a custom storage quota** to reproduce `QuotaExceededError`.
