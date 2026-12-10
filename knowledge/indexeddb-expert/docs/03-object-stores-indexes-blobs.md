# Object stores, indexes and Blobs

**Sources**
- MDN, *Using IndexedDB* (Structuring the database): https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB
- MDN, *IDBObjectStore.createIndex()*: https://developer.mozilla.org/en-US/docs/Web/API/IDBObjectStore/createIndex
- MDN, *Storage quotas and eviction criteria* (IndexedDB stores large structured data): https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
- MDN, *The structured clone algorithm* (supported types include Blob and File): https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Structured_clone_algorithm

Retrieved 2026-12-10.

## Object stores
- "IndexedDB uses object stores rather than tables, and a single database can contain any number of object stores.
  Whenever a value is stored in an object store, it is associated with a key."
- Created with `db.createObjectStore(name, { keyPath, autoIncrement })`, only during `onupgradeneeded`.

## Indexes: createIndex(indexName, keyPath, options?)
- "An index lets you look up the values stored in an object store using the value of a property of the stored object,
  rather than the object's key." Only on stores that hold objects.
- "IndexedDB uses the **structured clone algorithm** to serialize stored objects."
- **"This method must be called only from a VersionChange transaction mode callback."** Otherwise `InvalidStateError`.
- Options: `unique` (default false), `multiEntry` (one index entry per array element; default false), `locale`.
- Exceptions: `ConstraintError` (an index with that name already exists; names are case-sensitive),
  `InvalidAccessError` (array keyPath with `multiEntry: true`), `SyntaxError` (invalid keyPath).

## Blobs
- Values are stored with the structured clone algorithm, which supports `Blob` and `File`. **A PNG Blob is stored as a
  Blob and read back as a Blob**: no base64, no data URLs (proven in `examples/01-db-open-and-migrate.mjs`, run in
  Chromium).
- Display with `URL.createObjectURL(blob)` and call `URL.revokeObjectURL(url)` when the card leaves the DOM.

## Project record (contract in `indexeddb-schema`)
```js
{ id: crypto.randomUUID(), createdAt: Date.now(), name,
  settings: { spriteWidth, k, smoothing }, width, height,
  palette: [{ hex, count }],
  original: Blob /* downscaled JPEG */, sprite: Blob /* PNG native size */ }
```
Index `createdAt` → gallery sorted newest first with a cursor in `'prev'` direction.
