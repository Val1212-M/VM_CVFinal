/* IndexedDB layer (owner: Hazel, indexeddb-expert). Contract: db-schema v2 (docs/team/contracts.md),
 * v1 + index `width` + backfilled `shoppingList` (migration case 1, inside the upgrade transaction).
 * Rules (indexeddb-resilience): stores/indexes only in onupgradeneeded (switch on oldVersion); never await anything
 * non-IndexedDB inside a transaction (Blobs are built BEFORE saveSprite is called); resolve writes on `complete`.
 * MDN: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB
 *      https://developer.mozilla.org/en-US/docs/Web/API/IDBOpenDBRequest/blocked_event
 *      https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/estimate
 */
export const DB_NAME = 'pixelart-db';
export const DB_VERSION = 2;
export const SCHEMA_VERSION = 2;

let dbPromise = null;
const listeners = { blocked: new Set(), versionchange: new Set() };

/** Subscribe to 'blocked' (another tab holds an old version open) or 'versionchange' (we were asked to close). */
export function onDbEvent(type, fn) { listeners[type].add(fn); return () => listeners[type].delete(fn); }
const emit = (type, detail) => listeners[type].forEach((fn) => { try { fn(detail); } catch { /* listener bug */ } });

/** v1 palette -> v2 shopping list (beads per color). Regions are unknown for old records (null). */
export function shoppingListFromPalette(palette = []) {
  return palette.map((p) => ({ hex: p.hex, r: p.r, g: p.g, b: p.b, beads: p.count,
    regions: Number.isInteger(p.regions) ? p.regions : null, tiny: Number.isInteger(p.tiny) ? p.tiny : null }));
}

function upgrade(db, oldVersion, tx) {
  // Stepwise migrations: each case falls through to the next.
  switch (oldVersion) {
    case 0: {
      const sprites = db.createObjectStore('sprites', { keyPath: 'id' });
      sprites.createIndex('createdAt', 'createdAt');
      db.createObjectStore('settings');                                  // out-of-line key 'user'
      const history = db.createObjectStore('history', { keyPath: 'id', autoIncrement: true });
      history.createIndex('at', 'at');
      history.createIndex('spriteId', 'spriteId');
    }
    // falls through
    case 1: {
      // v2: board-size index + bead shopping list. Uses the upgrade transaction only (no awaits, no other I/O).
      const sprites = tx.objectStore('sprites');
      if (!sprites.indexNames.contains('width')) sprites.createIndex('width', 'width');
      if (oldVersion === 1) {
        sprites.openCursor().onsuccess = (e) => {
          const c = e.target.result;
          if (!c) return;
          const r = c.value;
          if (!r.shoppingList) c.update({ ...r, shoppingList: shoppingListFromPalette(r.palette), regions: r.regions ?? null, schemaVersion: 2 });
          c.continue();
        };
      }
    }
    // case 2: future v3 migration goes here
  }
}

export function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    let req;
    try { req = indexedDB.open(DB_NAME, DB_VERSION); } catch (e) { reject(e); return; }
    req.onupgradeneeded = (e) => upgrade(req.result, e.oldVersion, req.transaction);
    req.onblocked = (e) => emit('blocked', { oldVersion: e.oldVersion, newVersion: e.newVersion });
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {                       // a newer tab (or Reset) needs us to get out of the way
        db.close(); dbPromise = null; emit('versionchange', {});
      };
      db.onclose = () => { dbPromise = null; };          // closed abnormally (e.g. storage cleared)
      resolve(db);
    };
  });
  dbPromise.catch(() => { dbPromise = null; });
  return dbPromise;
}

const txDone = (tx) => new Promise((resolve, reject) => {
  tx.oncomplete = () => resolve();
  tx.onabort = () => reject(tx.error || new DOMException('Transaction aborted', 'AbortError'));
  tx.onerror = (e) => { e.preventDefault(); };        // let onabort carry the error
});
const reqP = (req) => new Promise((resolve, reject) => {
  req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
});

/** True for QuotaExceededError in any of its shapes. */
export function isQuotaError(err) {
  return !!err && (err.name === 'QuotaExceededError' || err.code === 22 || /quota/i.test(String(err.message)));
}

export async function saveSprite(record) {
  const db = await openDB();
  const rec = { ...record, id: record.id || crypto.randomUUID(), createdAt: record.createdAt || Date.now(), schemaVersion: SCHEMA_VERSION };
  if (!rec.shoppingList && Array.isArray(rec.palette)) rec.shoppingList = shoppingListFromPalette(rec.palette);
  const tx = db.transaction(['sprites', 'history'], 'readwrite');
  tx.objectStore('sprites').put(rec);
  tx.objectStore('history').add({ at: rec.createdAt, action: 'create', spriteId: rec.id });
  await txDone(tx);
  return rec;
}

export async function listSprites({ limit = Infinity, before = Infinity } = {}) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const out = [];
    const range = Number.isFinite(before) ? IDBKeyRange.upperBound(before, true) : null;
    const req = db.transaction('sprites').objectStore('sprites').index('createdAt').openCursor(range, 'prev');
    req.onsuccess = () => {
      const c = req.result;
      if (c && out.length < limit) { out.push(c.value); c.continue(); } else resolve(out);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function getSprite(id) {
  const db = await openDB();
  return reqP(db.transaction('sprites').objectStore('sprites').get(id));
}

export async function deleteSprite(id) {
  const db = await openDB();
  const tx = db.transaction(['sprites', 'history'], 'readwrite');
  tx.objectStore('sprites').delete(id);
  tx.objectStore('history').add({ at: Date.now(), action: 'delete', spriteId: id });
  await txDone(tx);
}

export async function clearSprites() {
  const db = await openDB();
  const tx = db.transaction(['sprites', 'history'], 'readwrite');
  tx.objectStore('sprites').clear();
  tx.objectStore('history').add({ at: Date.now(), action: 'clear' });
  await txDone(tx);
}

export async function getSettings() {
  const db = await openDB();
  return (await reqP(db.transaction('settings').objectStore('settings').get('user'))) || null;
}

export async function putSettings(s) {
  const db = await openDB();
  const tx = db.transaction('settings', 'readwrite');
  tx.objectStore('settings').put({ ...s, updatedAt: Date.now() }, 'user');
  await txDone(tx);
}

export async function addHistory(e) {
  const db = await openDB();
  const tx = db.transaction('history', 'readwrite');
  tx.objectStore('history').add({ at: Date.now(), ...e });
  await txDone(tx);
}

export async function countSprites() {
  const db = await openDB();
  return reqP(db.transaction('sprites').objectStore('sprites').count());
}

export async function storageReport() {
  const est = navigator.storage?.estimate ? await navigator.storage.estimate() : {};
  const persisted = navigator.storage?.persisted ? await navigator.storage.persisted() : false;
  const mb = (b) => Math.round(((b || 0) / 1048576) * 10) / 10;
  return { usageMB: mb(est.usage), quotaMB: mb(est.quota), persisted };
}

/** Ask the browser not to evict our data under storage pressure (best effort, may be denied). */
export async function requestPersistence() {
  try { return navigator.storage?.persist ? await navigator.storage.persist() : false; } catch { return false; }
}

/**
 * "Reset app data": close our connection and delete the whole database.
 * Resolves { blocked } — blocked=true means another tab still holds it open; deletion completes when that tab closes.
 */
export function resetAppData({ timeoutMs = 4000 } = {}) {
  return new Promise((resolve, reject) => {
    const close = dbPromise ? dbPromise.then((db) => db.close(), () => {}) : Promise.resolve();
    dbPromise = null;
    close.then(() => {
      let blocked = false;
      const req = indexedDB.deleteDatabase(DB_NAME);
      const t = setTimeout(() => resolve({ blocked: true }), timeoutMs);
      req.onblocked = () => { blocked = true; emit('blocked', { deleting: true }); };
      req.onsuccess = () => { clearTimeout(t); resolve({ blocked: false, wasBlocked: blocked }); };
      req.onerror = () => { clearTimeout(t); reject(req.error); };
    });
  });
}
