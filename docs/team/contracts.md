# Shared contracts, version 2 (orchestrator: Maren, 2026-12-11)

These are the frozen Wave 0 contracts for the bead-pattern release. Every change is **additive**: no v1 field is removed
or renamed, so v1 consumers keep working. The owning skill files in `.claude/skills/` still describe v1. Updating them
belongs to `meta-agent` and needs the user's approval, because `.claude/**` is team configuration (see D15 in
`decisions.md`). Until then, this file is the source of truth for v2.

## `pipeline-output` v2 (owner: opencv-js-expert, `src/cv/pixelate.js`)
Settings domain:
- `spriteWidth` ∈ {**29**, 32, **58**, 64, 128}. 29 = one small pegboard, 58 = 2×2 small boards.
- `paletteSize` ∈ {8, 12, 16}. `smoothing` ∈ {none, median, bilateral}. Unchanged.
- new `mergeTiny: boolean` (default `false`): fold regions of 1–2 beads into the neighbouring color they touch most.
- new `pattern: boolean` (default `true`): also render the printable pattern image.
- new `seed?: integer` (optional): calls `cv.setRNGSeed(seed)` before k-means so the evaluation is reproducible.

Output (v1 fields unchanged, new fields in **bold**):
```js
{
  w, h, scale, sprite, preview, compactness, ms,
  palette: [{ hex, r, g, b, count, regions, tiny }],   // count = beads of that color (cv.calcHist on the label map)
                                                       // regions = separate regions (cv.findContours, RETR_CCOMP)
                                                       // tiny = regions of 1–2 beads
  settings: { spriteWidth, paletteSize, smoothing, mergeTiny, kmeans: {...} },
  pipelineVersion: 2,
  regions: { total, tiny, merged, tinyMax: 2 },
  tinyRegions: [{ hex, x, y, w, h, beads }],           // bead coordinates of the remaining tiny regions (max 500)
  pattern: ImageData | null,                           // sprite at `cell` px per bead + grid + region outlines
  cell: Number                                         // pattern pixels per bead
}
```
Invariants added: `Σ palette.count === w*h`; `Σ palette.regions === regions.total`; with `mergeTiny` on,
`regions.tiny` is 0 unless a tiny region has no neighbour.

## `worker-protocol` v2 (owner: webassembly-expert)
- `pixelate` settings accept the new fields above (passed through untouched).
- `result` carries every pipeline-output v2 field and transfers `pattern.data.buffer` too (when present).
- No new message types. `ready`, `fatal`, `progress`, `error`, `ping`/`pong` unchanged. New progress stage: `regions`.
- Client: boot timeout raised from 30 s to 90 s so a first visit on a slow phone network can finish downloading the
  10.5 MiB engine before the watchdog fires.

## `db-schema` v2 (owner: indexeddb-expert)
- `DB_VERSION` 1 → **2**. Migration in `onupgradeneeded`, `case 1:` inside the same upgrade transaction:
  - create index `width` on `sprites` (filter by board size);
  - walk every v1 sprite with a cursor and backfill `shoppingList` from its palette
    (`{ hex, r, g, b, beads: count, regions: null, tiny: null }`), `regions: null`, `schemaVersion: 2`.
- New optional sprite fields: `shoppingList`, `regions`, `pattern` (PNG Blob of the printable pattern), `cell`,
  `schemaVersion`. `settings.mergeTiny`.

## `design-tokens` v1.1 (owner: Sable)
Additive: `--color-tiny` (tiny-region highlight in the UI, AA on surface), `--color-grid` (table rules).

## `headers`
Unchanged. New static assets under `/assets/eval/` are covered by the existing `/*` rule.
