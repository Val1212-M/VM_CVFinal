# Multiple tabs: blocked and versionchange

**Sources**
- MDN, *IDBOpenDBRequest: blocked event*: https://developer.mozilla.org/en-US/docs/Web/API/IDBOpenDBRequest/blocked_event
- MDN, *IDBDatabase: versionchange event*: https://developer.mozilla.org/en-US/docs/Web/API/IDBDatabase/versionchange_event

Retrieved 2026-12-10.

## blocked (fires on the open request of the NEW version)
- "Executed when an open connection to a database is blocking a versionchange transaction on the same database."
- Not cancelable, does not bubble. Event type `IDBVersionChangeEvent` (`oldVersion`, `newVersion`).
- MDN example: open `toDoList` v4, then on success open v5 → the v5 request fires `blocked` because the v4 connection is
  still open.

## versionchange (fires on every OLD open connection)
- "Fired when a database structure change (upgradeneeded event send on an IDBOpenDBRequest or
  IDBFactory.deleteDatabase) was requested elsewhere (most probably in another window/tab on the same computer)."

## The correct pair of handlers
```js
db.onversionchange = () => { db.close(); showBanner('A newer version of the app is open. Reload this tab.'); };
openRequest.onblocked = () => showBanner('Close other tabs of Pixel-Art Maker to finish updating.');
```
The old tab closes its connection on `versionchange`, so the upgrade in the new tab continues and the upgrade then
succeeds. Without `close()`, the new tab waits forever. `examples/03-blocked-versionchange.mjs` shows both cases.
