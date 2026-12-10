# IndexedDB expert: worked examples

Run in real Chromium with `run-in-chromium.cjs`. It loads `harness.html?phase=1`, then **navigates again** (a refresh)
to `?phase=2` in the same browser profile, so persistence across reload is actually tested.

| # | File | Shows |
|---|---|---|
| — | `db.mjs` | The db layer shape: `openDb` with stepwise migrations (`oldVersion+1 … newVersion`), `onversionchange → close()`, `onblocked` hook, `saveSprite` (one readwrite transaction over sprites and history, resolves on `complete`), `listSprites` (createdAt index, `'prev'` cursor), `deleteSprite`. |
| 1 | `01-db-open-and-migrate.mjs` | v1 schema; **PNG Blobs stored and read back as Blobs** after a reload (decoded to 64×48); newest-first order; delete; a **v2 migration** adds an index through the upgrade transaction and keeps the data; opening an older version gives `VersionError`. |
| 2 | `02-transaction-lifetime.mjs` | Awaiting `convertToBlob` inside a transaction fails (`TransactionInactiveError`, or `InvalidStateError` if the tx already finished); the fix is Blobs first; one failing `add()` (`ConstraintError`) **aborts the whole transaction**, so the other `put` is not written. |
| 3 | `03-blocked-versionchange.mjs` | An old connection that ignores `versionchange` makes the new open fire **`blocked`** until it closes. A connection that closes on `versionchange` lets the upgrade run at once. |

## Run
```bash
npm i playwright
node run-in-chromium.cjs
```

## Recorded result (2026-12-10, Chromium headless)
```
p1: saved 2, version 1, stores [history, settings, sprites]
p2: order [b, a], isBlob true, type image/png, size [64,48], afterDelete [b],
    v2 {version 2, indexes [createdAt, spriteWidth], kept 1}, openOlder VersionError
ex2: wrongA TransactionInactiveError, wrongB InvalidStateError, right true, abort ConstraintError, zWritten false
ex3: ignoring [blocked, upgradeneeded], polite [upgradeneeded], oldTabNotified true
ALL OK
```
Found while running: `OffscreenCanvas.convertToBlob()` throws "The OffscreenCanvas has no rendering context" unless
`getContext('2d')` was called first.
