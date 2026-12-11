# User guide: Bead Pattern Maker

## Make a bead pattern
1. Open the app (on a laptop or a phone). The pill in the top bar says **Preparing the pixel engine…** while OpenCV.js
   loads in the background (about 11 MB the first time, cached afterwards; on a slow phone connection this can take
   up to a minute). You can already choose a photo.
2. Choose a photo: **Upload Photo**, drag a photo onto the drop area, or **Take Photo**. On a laptop this opens the
   webcam inside the page (the browser asks once; the camera turns off as soon as you press Capture or Close). On a
   phone or tablet it opens the phone's own camera app.
3. Pick the **Board width (beads)**: **29** for one small square pegboard, **58** for 2 × 2 boards, or 32, 64, 128.
4. Pick the number of **Colors** (8, 12 or 16) and **Smoothing**: **Off** for drawings, clip art and line art (keeps
   one-bead details), **Median** for photos (removes stray specks), **Bilateral** for photos with sharp edges.
5. Optional: **Merge tiny spots (1–2 beads) into a neighbour** removes the fiddly single beads.
6. Press **Make Pattern**. The page stays responsive; press **Cancel** to stop. Changed a setting? Press **Make Again**.
7. Look at the result: **Side by side**, **Slider**, or **Pattern** (one square per bead, bold line every 10 beads, a
   heavy line where pegboards meet, dark outlines around each color region, pink boxes around tiny spots).
   **Show full size** zooms the pattern.
8. The **Bead shopping list** shows every color with its hex code, the number of beads, the number of separate regions,
   and how many of them are tiny. The total line adds up to the whole board.
9. Save it: **Print Pattern** (prints only the pattern and the list), **Download Pattern** (PNG), **Download List (CSV)**
   (opens in any spreadsheet), **Download PNG** (one pixel per bead) or **Download ×8**.

Each pattern is saved to the **Gallery** automatically. Open one to see its pattern and list again, download it, or
delete it. Patterns made before this version show "–" for regions; make them again to count regions.

## Tips from the evaluation (docs/evaluation.md)
- Clean drawings with smoothing Off came out exactly right in all 18 flat test images. The Median filter erases
  one- and two-bead details, so use it for photos only.
- Uneven light splits one background into several shades. Photograph designs in even light.
- Lines thinner than one bead come out pale or disappear. Draw lines at least one bead wide, or use a larger board.

## Your data
- Everything stays on this device, in this browser, for this website only. Nothing is uploaded.
- The gallery keeps the pattern PNG, the one-pixel-per-bead PNG, a reduced copy of the photo (at most 1024 px, without
  the photo's EXIF or location data), the shopping list, the region counts, your settings, the date and a name.
- **Reset app data** (at the bottom) deletes every sprite and setting. Your browser's *Clear site data* does the same.

## Troubleshooting
| Symptom | What to do |
|---|---|
| "Pixel engine failed to load" | Press **Retry**. Check your connection. In DevTools → Network, `vendor/opencv-4.13.0.js` should be status 200 and about 11 MB. A CSP error in the Console means the headers were changed: the worker script needs its own policy (see README). |
| "That took too long, so it was stopped" | The 20-second watchdog restarted the worker. Try a smaller board width. |
| The gallery is empty after a refresh | Private/incognito windows keep data only until the window closes. Each address (for example a deploy preview vs. the main site) has its own gallery. |
| "Bead Pattern Maker is open in another tab" | Close the other tabs of the app, then try again. |
| Take Photo on a phone shows no camera | Your browser may ask for camera access for the browser app itself (phone settings). Upload Photo works with the photo library. |
| "Storage is full" | Delete some sprites. DevTools → Application → Storage shows usage and quota. |
| "Camera access is off" | Allow the camera in the site settings (the icon left of the address bar), or upload a photo instead. The webcam needs HTTPS or `localhost`. |
| Something is stuck | Press **Reset app data**, or DevTools → Application → Storage → **Clear site data**. |

### DevTools checks (Chrome)
- **Application → IndexedDB → pixelart-db**: stores `sprites`, `settings`, `history`. You can inspect or delete records.
- **Sources → Threads**: a `cv-worker.js` thread runs OpenCV; the main thread never loads `cv`.
- **Performance**: record a generation; the main thread should show no long task while the worker computes.
- **Memory**: the worker's Wasm heap stays flat across many generations (every `cv.Mat` is deleted).
- **Network**: on reload, `opencv-4.13.0.js` comes from the cache (`immutable`); app files revalidate.
