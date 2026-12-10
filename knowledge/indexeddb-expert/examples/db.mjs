// Minimal db layer in the shape of the project's src/db/db.js (contract: indexeddb-schema skill).
export const DB_NAME = 'pixelart-db';

const MIGRATIONS = [
  null,
  (db) => {                                                     // v1
    const sprites = db.createObjectStore('sprites', { keyPath: 'id' });
    sprites.createIndex('createdAt', 'createdAt');
    db.createObjectStore('settings', { keyPath: 'key' });
    const history = db.createObjectStore('history', { autoIncrement: true });
    history.createIndex('at', 'at');
  },
];

export function openDb(name = DB_NAME, version = MIGRATIONS.length - 1, migrations = MIGRATIONS, { onBlocked } = {}) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, version);
    req.onupgradeneeded = (e) => {                              // run every step the user has not had yet
      for (let v = e.oldVersion + 1; v <= e.newVersion; v++) migrations[v](req.result, req.transaction);
    };
    req.onblocked = (e) => onBlocked?.(e);
    req.onerror = () => reject(req.error);                      // e.g. VersionError when opening an older version
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close();                    // let a newer tab upgrade
      resolve(db);
    };
  });
}

const done = (tx) => new Promise((res, rej) => { tx.oncomplete = () => res(); tx.onabort = tx.onerror = () => rej(tx.error); });

// Blobs must already exist: nothing non-IndexedDB is awaited while the transaction is open.
export function saveSprite(db, record) {
  const tx = db.transaction(['sprites', 'history'], 'readwrite');
  tx.objectStore('sprites').put(record);
  tx.objectStore('history').add({ at: record.createdAt, action: 'save', id: record.id });
  return done(tx);
}

export function listSprites(db) {                               // newest first via the createdAt index
  return new Promise((resolve, reject) => {
    const out = [], req = db.transaction('sprites').objectStore('sprites').index('createdAt').openCursor(null, 'prev');
    req.onsuccess = () => { const c = req.result; if (c) { out.push(c.value); c.continue(); } else resolve(out); };
    req.onerror = () => reject(req.error);
  });
}

export function deleteSprite(db, id) {
  const tx = db.transaction(['sprites', 'history'], 'readwrite');
  tx.objectStore('sprites').delete(id);
  tx.objectStore('history').add({ at: Date.now(), action: 'delete', id });
  return done(tx);
}
