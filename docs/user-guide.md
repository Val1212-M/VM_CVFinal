# User guide

## Make a sprite
1. Open the app. The pill in the top bar says **Preparing the pixel engine…** while OpenCV.js loads in the background
   (about 11 MB the first time, cached afterwards). Everything else already works.
2. Choose a photo: **Upload Photo**, drag a photo onto the drop area, or **Take Photo** to use your webcam (the browser
   asks for permission the first time; the camera turns off as soon as you press Capture or Close).
3. Pick the **Sprite width** (32, 64 or 128 pixels), the number of **Colors** (8, 12 or 16) and **Smoothing**
   (Off, Median or Bilateral; Median removes specks, Bilateral keeps edges sharper).
4. Press **Make Pixel Art**. The page stays responsive while it works; press **Cancel** to stop.
5. Compare **Before** and **After** side by side, or switch the view to **Slider**.
6. The palette shows every color with its hex code.
7. **Download PNG** saves the real sprite (for example 64 × 43 px). **Download ×8** saves a big copy with sharp pixels.

Each sprite is saved to the **Gallery** automatically. Open one to see it again, download it, or delete it.
Changed your settings? Press **Make Again**.

## Your data
- Everything stays on this device, in this browser, for this website only. Nothing is uploaded.
- The gallery keeps the pixel-art PNG, a reduced copy of the photo (at most 1024 px), the palette, the size, the number of
  colors, the date and a name.
- **Reset app data** (at the bottom) deletes every sprite and setting. Your browser's *Clear site data* does the same.

## Troubleshooting
| Symptom | What to do |
|---|---|
| "Pixel engine failed to load" | Press **Retry**. Check your connection. In DevTools → Network, `vendor/opencv-4.13.0.js` should be status 200 and about 11 MB. A CSP error in the Console means the headers were changed: the worker script needs its own policy (see README). |
| "That took too long, so it was stopped" | The 20-second watchdog restarted the worker. Try a smaller sprite width. |
| The gallery is empty after a refresh | Private/incognito windows may not keep data. Each address (for example a deploy preview vs. the main site) has its own gallery. |
| "Pixel-Art Maker is open in another tab" | Close the other tabs of the app, then try again. |
| "Storage is full" | Delete some sprites. DevTools → Application → Storage shows usage and quota. |
| "Camera access is off" | Allow the camera in the site settings (the icon left of the address bar), or upload a photo instead. The webcam needs HTTPS or `localhost`. |
| Something is stuck | Press **Reset app data**, or DevTools → Application → Storage → **Clear site data**. |

### DevTools checks (Chrome)
- **Application → IndexedDB → pixelart-db**: stores `sprites`, `settings`, `history`. You can inspect or delete records.
- **Sources → Threads**: a `cv-worker.js` thread runs OpenCV; the main thread never loads `cv`.
- **Performance**: record a generation; the main thread should show no long task while the worker computes.
- **Memory**: the worker's Wasm heap stays flat across many generations (every `cv.Mat` is deleted).
- **Network**: on reload, `opencv-4.13.0.js` comes from the cache (`immutable`); app files revalidate.
