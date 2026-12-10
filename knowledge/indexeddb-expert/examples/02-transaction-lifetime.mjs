// Example 2: awaiting a non-IndexedDB promise inside a transaction → TransactionInactiveError. The fix: Blobs first.
import { openDb } from './db.mjs';
// convertToBlob() throws "The OffscreenCanvas has no rendering context" unless getContext() was called first.
const toBlob = () => { const c = new OffscreenCanvas(8, 8); c.getContext('2d'); return c.convertToBlob({ type: 'image/png' }); };

export async function run() {
  const db = await openDb('lifetime-demo', 1, [null, (d) => d.createObjectStore('sprites', { keyPath: 'id' })]);
  const out = {};
  // WRONG (a): store grabbed first, then an await (back to the event loop) → put() throws TransactionInactiveError.
  try {
    const store = db.transaction('sprites', 'readwrite').objectStore('sprites');
    const blob = await toBlob();
    store.put({ id: 'x', blob });
    out.wrongA = 'no error';
  } catch (e) { out.wrongA = e.name; }
  // WRONG (b): transaction created, await, then objectStore() → the transaction already auto-committed
  // (no pending requests), so Chrome throws InvalidStateError ("The transaction has finished").
  try {
    const tx = db.transaction('sprites', 'readwrite');
    const blob = await toBlob();
    tx.objectStore('sprites').put({ id: 'x', blob });
    out.wrongB = 'no error';
  } catch (e) { out.wrongB = e.name; }
  // RIGHT: make every Blob first, then open the transaction and put synchronously; wait for complete.
  const blob = await toBlob();
  const tx = db.transaction('sprites', 'readwrite');
  tx.objectStore('sprites').put({ id: 'y', blob });
  await new Promise((res, rej) => { tx.oncomplete = res; tx.onabort = () => rej(tx.error); });
  out.right = await new Promise((r) => { const g = db.transaction('sprites').objectStore('sprites').get('y'); g.onsuccess = () => r(g.result.blob instanceof Blob); });
  // A failing request aborts the whole transaction: add() of an existing key → ConstraintError, nothing written.
  const tx2 = db.transaction('sprites', 'readwrite');
  tx2.objectStore('sprites').put({ id: 'z' });
  tx2.objectStore('sprites').add({ id: 'y' });
  out.abort = await new Promise((r) => { tx2.onabort = () => r(tx2.error.name); tx2.oncomplete = () => r('committed'); });
  out.zWritten = await new Promise((r) => { const g = db.transaction('sprites').objectStore('sprites').get('z'); g.onsuccess = () => r(g.result !== undefined); });
  db.close();
  return out;
}
