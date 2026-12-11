# UX flow, states and copy (owner: Wren, ux-designer-apple-hig)

Basis: Apple HIG *Loading* (show content as soon as possible), *Progress indicators* (say what is happening, allow
Cancel), *Feedback* and *Alerts* (passive inline status; alerts only for destructive actions), *Segmented controls*
(few segments, short labels), *Privacy* (ask for the camera only when the user asks for it). Sources:
https://developer.apple.com/design/human-interface-guidelines/loading ·
https://developer.apple.com/design/human-interface-guidelines/progress-indicators ·
https://developer.apple.com/design/human-interface-guidelines/segmented-controls ·
https://developer.apple.com/design/human-interface-guidelines/alerts

## Layout (one page, top to bottom)
1. **Header bar** (glass): app title "Pixel-Art Maker", links "How it works" and "Resources".
2. **Engine status pill** in the header: `Preparing the pixel engine…` → `Engine ready` (or error + Retry).
3. **Create card**
   - Source row: **Upload Photo** (primary when no photo) · **Take Photo** (secondary) · drop zone "Drop a photo here".
   - Camera panel (only after Take Photo): live preview, "Your photo stays on this device.", **Capture**, **Close**.
   - Settings: segmented control **Sprite width** 32 / 64 / 128 (default 64) · segmented control **Colors** 8 / 12 / 16
     (default 12) · segmented control **Smoothing** Off / Median / Bilateral (default Median).
   - Primary button **Make Pixel Art** (disabled until a photo is loaded and the engine is ready) and **Cancel** while working.
   - Status line (`role=status`, polite live region) and an error line (`role=alert`).
4. **Result card** (hidden until the first result)
   - **Before / After**: two panes side by side (stacked on narrow screens): "Before" shows the photo, "After" the
     pixel art scaled with hard edges. A **Compare** slider overlays them (range input, keyboard accessible).
   - Size label: "64 × 48 px · 12 colors · 85 ms".
   - **Palette**: swatches in count order, each with its hex code as text (not color alone), as a list.
   - Actions: **Download PNG** (primary, native size) · **Download ×8** (secondary, upscaled) · the sprite is saved
     to the gallery automatically (status says "Saved to gallery.").
5. **Gallery card**: grid of saved sprites (name, size, date). Each item: open (loads it into the result card),
   download, delete (confirm). Empty state: "Your sprites will appear here."
6. **Footer**: privacy line "Photos never leave your device." · **Reset app data** button (destructive, confirm).

## States
| State | What the user sees | Primary action | Announced |
|---|---|---|---|
| `engineLoading` | Pill "Preparing the pixel engine…"; everything except Make Pixel Art works | — | "Preparing the pixel engine." |
| `engineError` | Pill "Pixel engine failed to load" + **Retry** | Retry | alert: "The pixel engine couldn't load. Check your connection and try again." |
| `empty` | Drop zone + Upload Photo / Take Photo | Upload Photo | — |
| `cameraLive` | Preview + Capture / Close | Capture | — |
| `photoReady` | Before pane shows the photo; Make Pixel Art enabled once the engine is ready | Make Pixel Art | "Photo ready." |
| `working` | Button shows "Making pixel art…", Cancel visible, previous result stays visible | Cancel | "Making pixel art." |
| `done` | Result card, palette, downloads | Download PNG | "Pixel art ready, 64 by 48, 12 colors." |
| `error` | Inline alert near the button with cause and next step; Try Again | Try Again | alert |

Rules (revised after the Wave 2 review): changing a segment does **not** re-run generation automatically, because every
generated sprite is saved to the gallery and auto re-runs would flood it. After the first result the primary button reads
**Make Again**, and the previous result stays visible until it is replaced. Cancel returns to `photoReady` with the settings kept.
The result card has a **View** control: Side by side (default) or Slider (the After image is revealed over the Before image). Never show an alert at startup. Destructive actions (Delete, Reset app data)
use a confirm dialog with the destructive button labelled by its action.

## Copy deck
| Key | Text |
|---|---|
| status.start | Choose a photo to start. |
| status.engineLoading | Preparing the pixel engine… |
| status.engineReady | Engine ready |
| status.photoReady | Photo ready. |
| status.working | Making pixel art… |
| status.done | Pixel art ready, {w} by {h}, {k} colors. |
| status.saved | Saved to gallery. |
| status.cancelled | Cancelled. Your settings are kept. |
| err.type | This file type isn't supported. Try a JPEG, PNG or WebP photo. |
| err.size | This photo is larger than 25 MB. Try a smaller one. |
| err.decode | This photo couldn't be opened. It may be damaged. |
| err.engine | The pixel engine couldn't load. Check your connection and try again. |
| err.job | Something went wrong while making pixel art. Try again. |
| err.timeout | That took too long, so it was stopped. Try a smaller sprite width. |
| err.cameraDenied | Camera access is off. Allow it in your browser settings, or upload a photo instead. |
| err.cameraMissing | No camera was found. Upload a photo instead. |
| err.quota | Storage is full. Delete some sprites from the gallery and try again. |
| err.blocked | Pixel-Art Maker is open in another tab. Close the other tab to finish updating. |
| confirm.delete | Delete this sprite? This can't be undone. [Delete] [Cancel] |
| confirm.reset | Reset app data? This deletes all sprites and settings on this device. [Reset] [Cancel] |
| gallery.empty | Your sprites will appear here. |
| privacy | Photos never leave your device. |

## Accessibility
- Segmented controls are `role=radiogroup` with `role=radio` buttons and arrow-key navigation; labels are the numbers.
- Every control reachable by Tab, visible focus ring (`--color-focus`), targets ≥ 44 × 44 px.
- Status in a polite live region; errors `role=alert`. Swatches show the hex as text.
- Respect `prefers-reduced-motion` and `prefers-reduced-transparency`.


---

# Release 2 (2026-12-11): Bead Pattern Maker for Anya (owner: Wren)

**Who:** Anya, a hobbyist who sells fuse-bead (Perler) keychains at craft fairs. Today she spends about an hour per
design charting a photo onto graph paper and counting beads by color. **Job to be done:** "Give me a pattern I can
print and lay next to my pegboard, and tell me how many beads of each color to buy or pull from my stash."
The same flow fits cross-stitch: one bead = one stitch.

## Changes to the layout
1. **Header and title:** "Bead Pattern Maker". Intro states Anya's problem in one sentence, then the promise
   (a printable pattern and a bead shopping list in seconds, on her own device).
2. **Source row:** Upload Photo (any image type the browser can open) · Take Photo. On a phone or tablet
   (coarse pointer) or a browser without `getUserMedia`, **Take Photo opens the system camera** through
   `<input type="file" accept="image/*" capture="environment">` instead of the in-page preview. HIG *Camera and
   photos*: prefer the system UI when it does the job.
3. **Board width (beads):** segmented 29 · 32 · 58 · 64 · 128 (default 64, unchanged). Caption below:
   "29 = one small pegboard · 58 = 2 × 2 boards".
4. **Merge tiny spots** switch (`role=switch`, off by default): "Merge tiny spots (1–2 beads) into a neighbour".
   Same rule as D6: changing it does not re-run; the button reads **Make Again**.
5. **Primary button:** **Make Pattern** (then **Make Again**).
6. **Result card** "Your bead pattern". View control: **Side by side · Slider · Pattern**. Pattern shows the printable
   chart: one square per bead, bold line every 10 beads, a heavy seam where 29-bead pegboards meet, dark outlines
   around every separate color region, and **pink boxes around tiny spots**.
7. **Bead shopping list** (replaces the bare palette, same list element): one row per color, in count order:
   swatch · hex (text, never color alone) · "N beads" · "R regions · T tiny". Total line below:
   "841 beads · 6 colors · 23 regions".
8. **Tiny-spot note** (polite status text under the list), see copy.
9. **Actions:** Download PNG · Download ×8 · **Download Pattern** · **Print Pattern** · **Download List (CSV)**.
   Print shows only the pattern and the shopping list (print stylesheet).
10. Gallery items open with their saved pattern and list. Sprites saved before this release show "–" for regions.

## Copy deck additions and changes
| Key | Text |
|---|---|
| title | Bead Pattern Maker |
| intro | Charting a photo onto graph paper and counting beads by hand takes about an hour per design. Upload a photo, pick a board size and a number of colors, and get a printable bead pattern and a shopping list in seconds. |
| setting.width | Board width (beads) |
| setting.widthCaption | 29 = one small pegboard · 58 = 2 × 2 boards |
| setting.merge | Merge tiny spots (1–2 beads) into a neighbour |
| button.make | Make Pattern |
| status.working | Making your pattern… |
| status.done | Pattern ready, {w} by {h} beads, {k} colors. |
| list.title | Bead shopping list |
| list.row | {n} beads · {r} regions · {t} tiny |
| list.total | {beads} beads · {k} colors · {regions} regions |
| note.tiny | {n} tiny spots (1–2 beads) are boxed in pink on the pattern. They are fiddly to place. Turn on Merge tiny spots and press Make Again to fold them into a neighbouring color. |
| note.merged | {m} tiny spots were merged into a neighbouring color. |
| note.none | No tiny spots: every color region is at least 3 beads. |
| pattern.caption | One square per bead. Bold lines every 10 beads. Dark outlines show separate color regions; pink boxes mark tiny spots. |
| privacy.camera | Your photo stays on this device. |
| setting.smoothCaption | Off for drawings and line art · Median for photos (removes stray specks, but also 1–2 bead details) |

The smoothing caption was added after Wave 2: the evaluation showed the median filter erases 1–2-bead details in clean
drawings (3 true colors lost across 18 flat images) while it is needed for noisy photos.

## Accessibility additions
- The switch is a native checkbox with `role="switch"`; label text is the full sentence.
- Pattern canvas has an `aria-label`; the same information is in the text list (counts, regions, tiny).
- Phone: every control ≥ 44 × 44 px; no horizontal page scroll at 390 px; the pattern scrolls inside its own box.
