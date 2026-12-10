# Transactions: lifetime, auto-commit, failures

**Sources**
- MDN, *IDBTransaction*: https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction
- MDN, *Using IndexedDB* (Adding, retrieving and removing data): https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB

Retrieved 2026-12-10.

## Key facts
- "All reading and writing of data is done within transactions." Modes: `readonly`, `readwrite` (`versionchange` only
  during an upgrade).
- "Transactions are started when the transaction is created, not when the first request is placed." Two `readwrite`
  transactions on the same store run in **creation order**.
- **Lifetime (the rule our app depends on):** "A transaction alternates between active and inactive states between event
  loop tasks. It's active in the task when it was created, and in each task of the requests' success or error event
  handlers. It's inactive in all other tasks, in which case **placing requests will fail**. If no new requests are placed
  when the transaction is active, and there are no other outstanding requests, the transaction will **automatically commit**."
  A request on an inactive transaction throws `TransactionInactiveError`.
- **Failure reasons** (all except a crash fire `abort`): bad requests (for example `add()` of an existing key, a unique
  index violation; can be prevented with `preventDefault()` on the request error), explicit `abort()`, an uncaught
  exception in a request handler, an I/O error, **quota exceeded**, a user agent crash.
- Firefox 40+ fires `complete` after the OS has been told to write, possibly before the data reaches disk. Use
  `durability: "strict"` only for data that can't be recomputed.

## Project rules (`indexeddb-resilience` skill)
- **Never `await` anything that isn't an IndexedDB request while a transaction is open.** `canvas.toBlob`,
  `convertToBlob`, `fetch` and worker replies all hand control back to the event loop, so the transaction auto-commits,
  and the next `put` throws `TransactionInactiveError`.
- Build all Blobs **first**, then open one `readwrite` transaction over `['sprites','history']`, put everything
  synchronously, and resolve on `tx.oncomplete` (not on the request's `onsuccess`).
- Reject on `tx.onabort` / `tx.onerror` and surface `tx.error.name` (for example `QuotaExceededError`).
- `examples/02-transaction-lifetime.mjs` reproduces the bug and the fix. **Observed in Chromium:** if you got the
  store before the `await`, `put()` throws `TransactionInactiveError`. If you call `tx.objectStore()` after the `await`,
  the transaction has already auto-committed and Chrome throws **`InvalidStateError`** ("The transaction has finished").
  Treat both names as the same bug.
