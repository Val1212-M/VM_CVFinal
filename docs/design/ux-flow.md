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
