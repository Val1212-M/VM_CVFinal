// Example 1: open + v1 schema, Blobs in and out, newest-first index, survives a reload, then a v2 migration.
import { openDb, saveSprite, listSprites, deleteSprite } from './db.mjs';

const pngBlob = (w, h, color) => { const c = new OffscreenCanvas(w, h), x = c.getContext('2d');
  x.fillStyle = color; x.fillRect(0, 0, w, h); return c.convertToBlob({ type: 'image/png' }); };

export async function phase1() {                                 // before reload
  await new Promise((r) => { const d = indexedDB.deleteDatabase('pixelart-db'); d.onsuccess = d.onerror = r; });
  const sprite1 = await pngBlob(32, 24, '#ff0000'), sprite2 = await pngBlob(64, 48, '#00ff00');  // Blobs FIRST
  const db = await openDb();
  await saveSprite(db, { id: 'a', createdAt: 1000, settings: { spriteWidth: 32, k: 8 }, palette: [{ hex: '#ff0000', count: 768 }], sprite: sprite1 });
  await saveSprite(db, { id: 'b', createdAt: 2000, settings: { spriteWidth: 64, k: 12 }, palette: [{ hex: '#00ff00', count: 3072 }], sprite: sprite2 });
  db.close();
  return { saved: 2, version: db.version, stores: [...db.objectStoreNames] };
}

export async function phase2() {                                 // after page reload
  const db = await openDb();
  const list = await listSprites(db);
  const first = list[0];
  const bmp = await createImageBitmap(first.sprite);
  const result = { order: list.map((s) => s.id), isBlob: first.sprite instanceof Blob, type: first.sprite.type,
                   size: [bmp.width, bmp.height] };
  await deleteSprite(db, 'a');
  result.afterDelete = (await listSprites(db)).map((s) => s.id);
  db.close();

  // v2 migration: add an index to an existing store using the upgrade transaction (data is kept).
  const migrations = [null, () => { throw new Error('v1 must not rerun'); },
                      (db2, tx) => tx.objectStore('sprites').createIndex('spriteWidth', 'settings.spriteWidth')];
  const db2 = await openDb('pixelart-db', 2, migrations);
  result.v2 = { version: db2.version, indexes: [...db2.transaction('sprites').objectStore('sprites').indexNames].sort(),
                kept: (await listSprites(db2)).length };
  db2.close();
  try { await openDb('pixelart-db', 1); } catch (e) { result.openOlder = e.name; }   // VersionError
  return result;
}
