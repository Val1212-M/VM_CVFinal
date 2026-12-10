# 03: Storing sprites, settings and history in IndexedDB

How to persist the gallery (original photo and pixel art as image Blobs, palette colors, the settings used), user settings and history, using database versions, transactions, and storage limits correctly.

---

## 1. Why IndexedDB (not localStorage)

From MDN *Storage quotas and eviction criteria*:
- **Web Storage** (`localStorage`/`sessionStorage`) is string-only and limited: "Browsers can store up to 5 MiB of local storage, and 5 MiB of session storage per origin", and it throws `QuotaExceededError` beyond that. Base64 images would blow through this after a few sprites.
- **IndexedDB** is "a Web API for storing large data structures in the browser and indexing them for high-performance searching". It stores structured-clonable values, **including `Blob`/`File` objects natively**, so a PNG Blob goes in and comes back as a Blob, with no base64.
- IndexedDB follows the **same-origin** principle: "it ties the store to the origin of the site that creates it… so it cannot be accessed by any other origin" (MDN *Using IndexedDB*, Security). The Netlify URL (`https://<site>.netlify.app`) is the origin. **A custom domain or a deploy-preview URL is a different origin with an empty gallery.**

---

## 2. Proposed schema (`pixelart-db`, version 1)

| Object store | keyPath / key | Indexes | Value |
|---|---|---|---|
| `sprites` | `id` (string UUID from `crypto.randomUUID()`) | `createdAt`, `favorite` (optional) | The sprite record below |
| `settings` | out-of-line key (e.g. `'user'`) | none | `{ spriteWidth, paletteSize, smoothing, scale, theme, lastSource }` |
| `history` | `id` autoIncrement | `at`, `spriteId` | `{ at, action: 'create'\|'delete'\|'download'\|'error', spriteId?, detail? }` |

Sprite record:
```js
{
  id: 'b3c1…',                       // keyPath
  createdAt: 1765400000000,          // Date.now(), indexed for gallery ordering
  name: 'cat-64x48-12c',
  source: 'upload' | 'webcam',
  original: Blob,                    // downscaled original (JPEG/WebP ≤ 1024 px), NOT the 12 MP file
  sprite: Blob,                      // PNG at native sprite size (e.g. 64×48), the real asset
  preview: Blob,                     // optional PNG at scale (e.g. 512×384); can be regenerated, so optional
  thumb: Blob,                       // optional small image for fast gallery grid
  width: 64, height: 48, scale: 8,
  palette: [{ hex: '#1a2b3c', r: 26, g: 43, b: 60, count: 812 }, …],   // 8 / 12 / 16 entries
  settings: { spriteWidth: 64, paletteSize: 12, smoothing: 'median', kmeans: { attempts: 3, maxIter: 20, eps: 1.0, init: 'pp' } },
  stats: { compactness: 1234.5, ms: 87 },
  appVersion: '1.0.0'
}
```

**Size tips:** store the original **downscaled** (for example a 1024 px JPEG at quality 0.85, about 100–300 KB) rather than the raw camera file (3–10 MB). The sprite PNG at native size is tiny (a few KB). The large preview can be regenerated from the sprite with nearest-neighbour scaling, so storing it is optional. Display Blobs with `URL.createObjectURL(blob)` and **`URL.revokeObjectURL(url)`** when the card is removed, to avoid memory leaks.

---

## 3. Opening and versioning the database

From MDN *Using IndexedDB*:
- `indexedDB.open(name, version)`. When you "create a new database or increase the version number of an existing database… the `onupgradeneeded` event will be triggered". **Object stores and indexes can only be created or deleted inside `upgradeneeded`.**
- "The database will already have the object stores from the previous version… You only need to create any new object stores, or delete object stores from the previous version that are no longer needed. If you need to change an existing object store (e.g., to change the keyPath), then you must delete the old object store and create it again… (Note that this will delete the information in the object store!)"
- "Trying to create an object store with a name that already exists… will throw an error." So guard with `db.objectStoreNames.contains(...)` or switch on `event.oldVersion`.
- "If the `onupgradeneeded` event exits successfully, the `onsuccess` handler of the open database request will then be triggered."

**Key generation options (MDN table):** keyPath + no generator → objects must carry the key property (our `sprites` with UUID `id`). autoIncrement → keys generated for you (our `history`). Indexes "let you look up the values stored in an object store using the value of a property", and the `unique` flag enforces uniqueness.

```js
// db.js
const DB_NAME = 'pixelart-db';
const DB_VERSION = 1;

export function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (e) => {
      const db = req.result;
      const old = e.oldVersion;            // 0 on first install
      if (old < 1) {
        const sprites = db.createObjectStore('sprites', { keyPath: 'id' });
        sprites.createIndex('createdAt', 'createdAt');
        db.createObjectStore('settings');                       // out-of-line keys
        const hist = db.createObjectStore('history', { keyPath: 'id', autoIncrement: true });
        hist.createIndex('at', 'at');
        hist.createIndex('spriteId', 'spriteId');
      }
      // if (old < 2) { req.transaction.objectStore('sprites').createIndex('favorite', 'favorite'); }
    };

    req.onblocked = () => {
      // Another tab holds an older connection and hasn't closed it.
      showBanner('Please close other tabs of Pixel-Art Maker to finish updating.');
    };

    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {           // a newer tab wants to upgrade
        db.close();
        showBanner('A new version is available. Please reload this tab.');
      };
      db.onclose = () => showBanner('Database closed unexpectedly. Reload to continue.');
      resolve(db);
    };
    req.onerror = () => reject(req.error);   // e.g. VersionError if code is older than the DB
  });
}
```

### Multi-tab upgrades: the "blocked" trap
MDN, *Version changes while a web app is open in another tab*: "When you call `open()` with a greater version than the actual version of the database, all other open databases must explicitly acknowledge the request before you can start making changes to the database (an `onblocked` event is fired until they are closed or reloaded)." Every connection should therefore set `db.onversionchange = () => db.close()`. "If you don't do this then the upgrade won't happen until the user closes the tab." Also: "listen for `VersionError` errors to handle the situation where already opened apps may initiate code leading to a new attempt to open the database, but using an outdated version." This situation is a top cause of an app "stuck on loading" (doc 05).

---

## 4. Transactions done right

From MDN *Using IndexedDB*:
- `db.transaction(['sprites'], 'readwrite')`. If you omit the mode "you get a read-only transaction". Don't pass an empty store list.
- **Lifetime:** "Transactions are tied very closely to the event loop. If you make a transaction and return to the event loop without using it then the transaction will become inactive… As long as there are pending requests the transaction remains active." Errors like `TRANSACTION_INACTIVE_ERR` (`TransactionInactiveError`) mean you did something async in between.
- **Events:** `error`, `abort`, `complete`. "The default behavior of an error is to abort the transaction in which it occurred… the entire transaction is rolled back." Treat `complete` as the commit point, not the request's `success`.
- **Atomicity across shutdown:** "always leave your database in a consistent state at the end of every transaction… combine the clear and the write into a single transaction." "Never tie database transactions to unload events": they will be aborted.

**The #1 bug in this app:** awaiting a non-IndexedDB promise (for example `canvas.toBlob`, `convertToBlob`, `fetch`, or a worker reply) **inside** an open transaction. The transaction auto-commits while you wait, and the next `put` throws `TransactionInactiveError`. **Always create all Blobs first, then open the transaction and put everything synchronously.**

```js
const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const txDone = (tx) => new Promise((res, rej) => { tx.oncomplete = res; tx.onabort = tx.onerror = () => rej(tx.error); });

export async function saveSprite(db, record) {          // record already contains Blobs
  const tx = db.transaction(['sprites', 'history'], 'readwrite');
  tx.objectStore('sprites').put(record);
  tx.objectStore('history').add({ at: Date.now(), action: 'create', spriteId: record.id });
  await txDone(tx);                                       // committed (or throws, e.g. QuotaExceededError)
}

export async function listSprites(db) {                  // newest first via the createdAt index
  const tx = db.transaction('sprites');
  const idx = tx.objectStore('sprites').index('createdAt');
  const out = [];
  await new Promise((res, rej) => {
    const cur = idx.openCursor(null, 'prev');
    cur.onsuccess = () => { const c = cur.result; if (c) { out.push(c.value); c.continue(); } else res(); };
    cur.onerror = () => rej(cur.error);
  });
  return out;
}

export async function deleteSprite(db, id) {
  const tx = db.transaction(['sprites', 'history'], 'readwrite');
  tx.objectStore('sprites').delete(id);
  tx.objectStore('history').add({ at: Date.now(), action: 'delete', spriteId: id });
  await txDone(tx);
}

export const getSettings = async (db) => (await reqP(db.transaction('settings').objectStore('settings').get('user'))) ?? DEFAULTS;
export async function putSettings(db, s) { const tx = db.transaction('settings', 'readwrite'); tx.objectStore('settings').put(s, 'user'); await txDone(tx); }
```

For large galleries, page with a cursor (or `getAll(query, count)`) and lazy-load Blobs. Gallery cards can use a lightweight "meta" read (it is acceptable for v1 to read whole records, but keep originals downscaled).

**Optional helper library:** MDN's *Using IndexedDB* page lists wrapper libraries. A tiny promise wrapper such as `idb` removes the boilerplate, but it does not change the transaction-lifetime rule above.

---

## 5. Storage limits, persistence and eviction

From MDN *Storage quotas and eviction criteria*:
- **Best-effort vs persistent:** data is best-effort by default; it "persists as long as the origin is below its quota, the device has enough storage space, and the user doesn't choose to delete the data". Persistent data "is only evicted… if the user chooses to". Request it with **`navigator.storage.persist()`**. Chromium browsers "automatically approve or deny the request based on the user's history of interaction with the site and do not show any prompts"; Firefox shows a prompt.
- **Quotas:**
  - **Chrome/Chromium:** "an origin can store up to 60% of the total disk size in both persistent and best-effort modes." Chrome's overall browser maximum is 80% of total disk.
  - **Firefox:** best-effort = the smaller of 10% of disk or 10 GiB (group limit). Persistent = up to 50% of disk, capped at 8 TiB.
  - **Safari (macOS 14 / iOS 17+):** browser apps ≈ 60% of disk per origin; embedded WebViews ≈ 15%. Safari also **proactively evicts script-created data for origins with no user interaction in the last 7 days** (when cross-site tracking prevention is on).
  - **Private/Incognito:** different quotas, and data is usually deleted when the session ends. "My gallery vanished" is expected there.
- **Check usage:** `navigator.storage.estimate()` → `{ usage, quota }` (estimates, possibly padded). Show it in a settings or "Storage" panel.
- **When full:** writes "fail with a `QuotaExceededError` exception". Wrap writes in try/catch, tell the user, and offer to delete old sprites. "Freeing up space by deleting data before storing new data is also recommended."
- **Eviction under storage pressure:** browsers use LRU per origin, and "this eviction mechanism only applies to origins that are not persistent".

```js
async function storageReport() {
  const { usage = 0, quota = 0 } = await navigator.storage?.estimate?.() ?? {};
  const persisted = await navigator.storage?.persisted?.();
  return { usageMB: (usage / 1e6).toFixed(1), quotaMB: (quota / 1e6).toFixed(0), persisted };
}
// After the first successful save (a user gesture context helps):
navigator.storage?.persist?.().then(granted => console.log('persistent storage:', granted));
```

---

## 6. Robustness checklist
- [ ] All stores and indexes are created only in `onupgradeneeded`, and migrations are keyed on `event.oldVersion`.
- [ ] `onblocked` shows "close other tabs". `onversionchange` closes the connection. `VersionError` is handled.
- [ ] Blobs are created **before** the transaction. The transaction's `complete` is awaited. `abort`/`error` are surfaced.
- [ ] `QuotaExceededError` is caught. A storage meter (`estimate()`) and a "Delete all sprites" action exist.
- [ ] Object URLs are revoked. The gallery is paged for large counts.
- [ ] Settings are restored on load (sprite width 32/64/128, palette 8/12/16, smoothing).
- [ ] Private-mode and Safari 7-day eviction are documented for users. `persist()` is requested.
- [ ] Debug data is visible in Chrome DevTools → Application → IndexedDB (doc 05).

---

## Sources
- MDN IndexedDB API: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API
- MDN Using IndexedDB: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB
- MDN Storage quotas and eviction criteria: https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
- MDN StorageManager.persist(): https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist
- MDN StorageManager.estimate(): https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/estimate
- Chrome DevTools, View and change IndexedDB data: https://developer.chrome.com/docs/devtools/storage/indexeddb
