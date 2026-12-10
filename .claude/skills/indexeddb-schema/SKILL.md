---
name: indexeddb-schema
description: "The IndexedDB contract for the Pixel-Art Maker: database name/version, object stores (sprites, settings, history), indexes, the sprite record shape with image Blobs and palette, and migration rules. Use when reading or writing app data or changing the schema."
---

# IndexedDB schema (contract: `db-schema`, v1)

Owner: indexeddb-expert. Consumers: web-app-engineer, qa-test-engineer, security-privacy-reviewer.

Database `pixelart-db`, version **1**.

| Store | Key | Indexes | Purpose |
|---|---|---|---|
| `sprites` | keyPath `id` (UUID via `crypto.randomUUID()`) | `createdAt` | the gallery |
| `settings` | out-of-line key `'user'` | — | last-used settings |
| `history` | keyPath `id`, autoIncrement | `at`, `spriteId` | create/delete/download/error log |

## Sprite record
```js
{
  id, createdAt, name, source: 'upload'|'webcam',
  original: Blob,      // downscaled JPEG/WebP ≤ 1024 px (never the raw camera file)
  sprite: Blob,        // PNG, native w×h (the real asset)
  thumb?: Blob,        // optional small PNG for the grid
  width, height, scale,
  palette: [{ hex, r, g, b, count }],
  settings: { spriteWidth, paletteSize, smoothing, kmeans: { attempts, maxIter, eps, init: 'pp' } },
  stats: { compactness, ms },
  appVersion
}
```
The preview is **not stored**. It is regenerated from `sprite` with nearest-neighbour scaling
(`imageSmoothingEnabled = false`).

## db.js API (ES module)
`openDB()`, `saveSprite(record)`, `listSprites({ limit, before })`, `getSprite(id)`,
`deleteSprite(id)`, `clearSprites()`, `getSettings()`, `putSettings(s)`, `addHistory(e)`,
`storageReport()` → `{ usageMB, quotaMB, persisted }`.

## Migration rules
- Stores and indexes are created **only** in `onupgradeneeded`, switching on `event.oldVersion`.
- Changing a keyPath means: delete the store and recreate it, migrating the data inside the same upgrade transaction.
- Bump `DB_VERSION` only with a Handoff marked `contracts_touched: db-schema`.

---
_Preloaded by: `orchestrator`, `indexeddb-expert`, `web-app-engineer`, `qa-test-engineer`, `security-privacy-reviewer`._
