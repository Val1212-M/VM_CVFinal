// Example 3: an old connection blocks an upgrade until it handles versionchange by closing.
export async function run() {
  const open = (v, upgrade) => new Promise((res, rej) => {
    const r = indexedDB.open('tabs-demo', v); const events = [];
    r.onupgradeneeded = () => { events.push('upgradeneeded'); upgrade?.(r.result); };
    r.onblocked = () => events.push('blocked');
    r.onsuccess = () => res({ db: r.result, events }); r.onerror = () => rej(r.error);
  });
  await new Promise((r) => { const d = indexedDB.deleteDatabase('tabs-demo'); d.onsuccess = d.onerror = r; });
  const out = {};
  // "Old tab" that ignores versionchange → the v2 request reports blocked and waits.
  const old = (await open(1, (d) => d.createObjectStore('s'))).db;
  const pending = open(2, (d) => d.createObjectStore('t'));
  await new Promise((r) => setTimeout(r, 200));
  old.close();                                                    // user finally closes the old tab
  const v2 = await pending; out.ignoring = v2.events; v2.db.close();
  // "Old tab" that closes itself on versionchange → no blocked event; upgrade proceeds at once.
  const polite = (await open(2)).db;
  let notified = false;
  polite.onversionchange = () => { notified = true; polite.close(); };
  const v3 = await open(3, (d) => d.createObjectStore('u')); out.polite = v3.events; out.oldTabNotified = notified;
  v3.db.close();
  return out;
}
