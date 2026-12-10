# Opening a database, versions and onupgradeneeded

**Sources**
- MDN, *Using IndexedDB*: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB
- MDN, *IDBFactory.open()*: https://developer.mozilla.org/en-US/docs/Web/API/IDBFactory/open

Retrieved 2026-12-10.

## Basic pattern (MDN)
1. Open a database. 2. Create an object store. 3. Start a transaction and make a request. 4. Wait for the operation to
complete by listening to the right kind of DOM event. 5. Do something with the results (on the request object).

## open(name, version?)
- "Returns an `IDBOpenDBRequest` object **immediately**, and performs the open operation asynchronously." On success,
  `request.result` is the `IDBDatabase`.
- "May trigger `upgradeneeded`, `blocked` or `versionchange` events."
- No version + existing DB → opens without changing the version. No version + no DB → created with **version 1**.
- `TypeError` "if the value of version is not a number greater than zero".
- Available in Web Workers.

## Versions
- "The version of the database determines the database schema — the object stores in the database and their structure."
- New DB, or a higher version → `onupgradeneeded` fires. **Create or delete object stores only in that handler.**
- Warning: "Version numbers are integers … values of 2.1 and 2.4 are both rounded to 2. Attempting to upgrade between
  numbers that round to the same integer will not fire an onupgradeneeded event."
- Opening with a **lower** version than the one on disk fails with `VersionError` ("VER_ERR … must always be handled
  by the error handler").
- During an upgrade, stores from the previous version already exist: "You only need to create any new object stores,
  or delete object stores from the previous version that are no longer needed." To change a keyPath you must delete and
  recreate the store, **which deletes its data**.
- Creating a store whose name exists, or deleting one that doesn't, throws.
- "If the onupgradeneeded event exits successfully, the onsuccess handler of the open database request will then be triggered."

## Errors
- Error events bubble: request → transaction → database. One generic `db.onerror` can catch them all.
- In private browsing, "IndexedDB storage … only lasts in-memory until the incognito session is closed".

## Keys (MDN table)
| keyPath | autoIncrement | Behaviour |
|---|---|---|
| no | no | any value; supply a key argument every time |
| yes | no | objects only; must have the keyPath property |
| no | yes | any value; key generated |
| yes | yes | objects only; generated key written into the keyPath property unless already present |

## Project mapping (`indexeddb-schema` skill)
`indexedDB.open('pixelart-db', 1)`. The upgrade creates `sprites` (keyPath `id`, index `createdAt`), `settings`
(keyPath `key`) and `history` (autoIncrement, index `at`). Migrations use `if (event.oldVersion < N)` steps, so a user can
jump several versions in one upgrade (see `examples/01-db-open-and-migrate.mjs`).
