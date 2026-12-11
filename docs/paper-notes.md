# Paper notes: Bead Pattern Maker

Working notes for the course paper. Every number below comes from `node tests/eval/run-eval.mjs` (run 2026-12-11,
OpenCV.js 4.13.0, k-means seed 20261211, results in `docs/evaluation.md` and `tests/eval/results.json`) or from
`npm test`. With the fixed seed, the script reproduces these numbers exactly.

## 1. Problem and user
**Anya** is a hobbyist who sells fuse-bead (Perler/Hama) keychains at craft fairs. For each new design she charts a
photo onto graph paper square by square, then counts the beads of each color. That takes about an hour per design, and
miscounting means running out of a color mid-board. Cross-stitchers have the same task: one bead = one stitch.

**Goal:** from a photo, in seconds and on her own device, produce (1) a printable pattern sized to her pegboards
(29 beads = one small square board, 58 = 2 × 2 boards; 32/64/128 also offered), (2) a shopping list of beads per
color, and (3) warnings about details that are hard to build (regions of 1–2 beads).

**Constraints (fixed):** static website, everything runs in the browser, no server, no API keys, no third-party
requests. OpenCV.js (WebAssembly) in a Web Worker; IndexedDB for the gallery.

## 2. Pipeline, step by step (`src/cv/pixelate.js`)
1. **Input**: the main thread decodes the photo (`createImageBitmap`), caps it at 1024 px on the long side and
   transfers the RGBA buffer to the worker. `cv.matFromImageData` → `cvtColor(RGBA2RGB)`.
2. **Resize to the board**: `cv.resize(..., INTER_AREA)` to `w` beads wide, `h = round(H·w/W)`. One pixel = one bead.
3. **Filtering (course group A)**: optional `cv.medianBlur(3)` or `cv.bilateralFilter(5, 60, 60)` on the small image.
4. **Color segmentation (A)**: pixels packed into an N×3 float Mat; `cv.kmeans(K ∈ {8,12,16}, KMEANS_PP_CENTERS,
   3 attempts, 20 iterations / ε 1.0)`. Centers are rounded to 8-bit; centers closer than **ΔE76 3** are merged
   (pixel-weighted mean). The result is a label map: one color index per bead.
5. **Contours, counting, shape measurement (group B)**: per color, a binary mask → `cv.findContours(RETR_CCOMP,
   CHAIN_APPROX_SIMPLE)`. Top-level contours (parent = −1) are the outer borders of connected components, including
   components inside holes of other components, so their number is the region count (8-connected, like Suzuki & Abe's
   border following). `cv.boundingRect` + `cv.countNonZero` on the ROI measure small regions exactly (inside a box of at
   most 2 × 2, every same-color pixel belongs to the region). Regions of ≤ 2 beads are **tiny**. With *Merge tiny
   spots*, each tiny region takes the label of the neighbour with the most 8-neighbour contacts (tie: nearest color),
   and the regions are counted again (up to 3 passes).
6. **Histogram (A)**: `cv.calcHist` on the label map with one bin per color gives the beads per color. That is the
   shopping list, and its counts add up to `w·h`.
7. **Outputs**: sprite (one pixel per bead), preview (`INTER_NEAREST`, integer scale), and the printable pattern:
   nearest-neighbour upscale to `cell` px per bead, `cv.line` grid (bold every 10, seam every 29), region outlines with
   `cv.drawContours` on the upscaled masks (nearest upscaling keeps the topology), `cv.rectangle` around tiny regions.
8. **Memory**: every `cv.Mat`/`cv.MatVector` is tracked and deleted in `finally`; typed-array views of the Wasm heap
   are re-read after any call that can allocate. Tested: Wasm heap flat across 20 in-browser generations
   (134,217,728 bytes before and after) and across 30 Node runs with all features on.

## 3. Why each technique, and the alternatives we did not choose
| Choice | Why | Alternatives considered |
|---|---|---|
| **Shrink first, then quantize** | k-means on ≤ 128×128 samples instead of ~1 M pixels; area averaging already removes most high-frequency noise | quantize at full size then shrink (slow, and resizing re-introduces mixed colors) |
| **INTER_AREA** | OpenCV recommends it for decimation; each bead is the mean of its block | INTER_LINEAR/CUBIC alias at large factors; nearest picks one random pixel per bead |
| **k-means (k-means++)** | finds the K colors that minimise squared error for *this* image; k-means++ seeding is more stable than random | median cut / octree (fixed splits, no direct OpenCV.js call); a fixed bead-brand palette (needs brand data we cannot ship or verify; listed as future work) |
| **ΔE < 3 center merge** | added after the evaluation: K is a maximum, and splitting one real color into invisible shades doubles the shopping list | asking users for fewer colors (8 is the minimum offered); a larger threshold would start merging real shades |
| **Median filter (default) / bilateral** | median removes isolated specks (would become stray beads) and keeps edges; bilateral smooths within similar colors | Gaussian blur (blurs edges, creates mixed colors that k-means turns into extra colors); morphological opening on the label map (future work) |
| **calcHist on labels** | an exact count per color in one OpenCV call, the histogram *is* the shopping list | counting in JavaScript (same numbers; calcHist keeps the counting in the CV library and in the course technique) |
| **findContours (RETR_CCOMP)** | counts regions, gives bounding boxes for tiny-spot measurement, and the same contours draw the outlines | `connectedComponentsWithStats` (equally valid for counting, but gives no outlines to draw); RETR_EXTERNAL (misses a region inside another region's hole, e.g. a dot inside a ring) |
| **8-connectivity** | what findContours traces; corner-touching beads fuse together when ironed | 4-connectivity would count diagonal steps as separate regions |
| **Worker + classic script** | OpenCV never blocks the page; `importScripts` needs a classic worker | running on the main thread (UI freezes, and the page CSP would need `unsafe-eval`) |

## 4. Evaluation
**Test set:** 25 images generated by `tests/eval/make-eval-set.mjs` (18 flat shapes and simple characters, 7 hard
cases: two lighting gradients, sub-bead lines, one-bead lines, Gaussian noise σ = 28, 6% salt-and-pepper, an off-grid
10.37 px/bead scale), board widths 29, 32, 58, 64, 128. Ground truth (palette, beads per color, 8-connected regions per
color) comes from the bead grid the image is drawn from, counted by an independent JavaScript flood fill.

**Method:** the real app path in headless Chromium (`toCappedImageData` → `CvClient` → worker → OpenCV.js Wasm →
`pixelate.js`), smallest palette size that fits the true colors, tiny merge off. True colors are matched to recovered
colors with the Hungarian algorithm on CIE76 ΔE.

**Results** (mean per image; "beads off" = share of all beads counted for the wrong color):

| Set | Smoothing | Palette ΔE | Beads off | Region error per color | Images with every region right |
|---|---|---|---|---|---|
| flat (18) | Median (default) | 6.19 | 2.3% | 0.27 | 10/18 |
| flat (18) | Off | 0.00 | 0.0% | 0.00 | 18/18 |
| hard (7) | Median (default) | 12.49 | 22.4% | 2.29 | 2/7 |
| hard (7) | Off | 7.96 | 24.5% | 0.42 | 2/7 |
| all (25) | Median (default) | 7.95 | 7.9% | 0.70 | 12/25 |
| all (25) | Off | 2.23 | 6.9% | 0.09 | 20/25 |

Worker time is about 4–5 ms per image at these sizes (`ms` in the result).

**Reading the numbers.**
- On clean designs with smoothing off, the pipeline is exact: every color, every bead count and every region count.
- The median filter costs accuracy on clean art: it erased three true colors entirely (the heart's one-bead outline,
  24 beads; the 2 × 2 sparkles, 20 beads; five single red beads) and clipped square corners.
- On noisy photos the median filter is what makes the region count right: noise-gaussian 4/4 regions with median vs 52
  with smoothing off, and salt-and-pepper 3 vs 238. Hence the in-app advice: *Off for drawings and line art, Median for
  photos*. The default stays Median because the app's input is photos.
- **Similar-color merge ablation** (same seed, median): on the hard set it reduced beads off from **39.5% → 22.4%**,
  region error per color from **6.46 → 2.29**, and extra colors from 22 → 13. The flat set is unchanged (6.19 ΔE,
  2.3%), because the closest pair of real colors in the set is ΔE 16.6.

## 5. Two failure cases (images: `assets/eval/`, also on the How it works page)
1. **Lighting gradient** (`gradient-lighting`, 32 beads): one beige background with a 110-level brightness ramp.
   k-means (8 clusters for 4 real colors) spends the spare clusters on slices of the ramp. The slices are more than
   ΔE 3 apart, so the merge rightly keeps them. The background comes back as **5 bands**: the matched shade covers 182 of
   781 background beads, 4 extra colors take the other 611, and the pattern has **11 regions instead of 4**. Smoothing
   off does not help (59.2% beads off). Cause: the pipeline cannot tell lighting from real shading. Remedy: even
   light, or future work such as lighting normalisation or a user-locked palette.
2. **Lines thinner than a bead on a small board** (`thin-lines`, 29 beads): each line covers 2 of the 10 pixels of its
   bead. INTER_AREA makes every line bead about 20% ink and 80% paper. With the median filter the black lines
   **disappear** (44 beads → 0) and the red line survives only as 3 pale-pink spots (ΔE 75.6 from red). With smoothing
   off, all 6 regions are in the right place, but in blended colors (palette ΔE 49.2). Cause: a bead holds one color,
   and the shrink step averages. Remedy: draw lines at least one bead wide, use smoothing off, and choose line beads by
   hand.

## 6. Limits
- Palette is chosen per image (k-means), not snapped to a real bead brand's color list, so the shopping list gives hex
  colors, not product codes.
- k-means is randomized; without a seed, two runs can differ slightly (the evaluation fixes the seed with
  `cv.setRNGSeed`).
- ΔE76 in Lab is a rough perceptual metric (CIEDE2000 is better for small differences).
- The test set is synthetic. It has known answers by construction, but it is not a sample of real photos. Real photos
  add blur, JPEG artefacts and texture that are only partly modelled by the noise and gradient cases.
- Region counts use 8-connectivity; a crafter who thinks in 4-connectivity would count diagonal chains differently.
- The engine is a 10.5 MiB download on the first visit (cached afterwards).

## 7. Responsible use and privacy
- **No photo leaves the device.** No server, no upload, no analytics, no third-party requests (strict CSP, tested).
  The gallery lives in the browser's IndexedDB for this site only and can be wiped with *Reset app data*.
- The stored original is a re-encoded, downscaled copy, which drops EXIF metadata such as GPS location.
- The camera is only used after a tap, and the in-page stream is stopped on Capture/Close/tab hide. On phones the
  system camera app is used.
- **Faces:** a 29–58-bead pattern of a face can still be recognisable. Ask before turning someone's photo into a
  keychain you sell, and be careful with photos of children. The app does no face detection or recognition.
- Copyright: patterns made from characters or logos may be protected; that is the crafter's responsibility.

## 8. Tools used
OpenCV.js 4.13.0 (official release build, self-hosted), WebAssembly, Web Workers, IndexedDB, vanilla ES modules (no
build step), Playwright (Chromium) with Node's built-in test runner, Python's `http.server` with a small script that
applies the Netlify headers locally, Netlify (static hosting). An AI coding assistant team (an orchestrator plus
specialist roles, see `docs/team/`) wrote and tested the code under human direction.

## 9. Real things that had to be fixed during the build
1. **Duplicate bead colors found by the evaluation.** The first evaluation run (no similar-color merge) showed 39.5%
   beads off on the hard set. Looking at the recovered palettes showed why: on the noise images k-means returned extra
   clusters only **ΔE 0.6–2.5** from a true color, for example two whites `#eeeeeb` and `#edede9` next to the true
   `#f5f5f0`. The shopping list would have asked for "two" colors that look identical. The closest pair of truly
   different colors in the set is ΔE 16.6, so we added a merge of centers closer than ΔE 3
   (`mergeSimilarColors`). Measured effect: 39.5% → 22.4% beads off and 6.46 → 2.29 region error per color on the hard
   set, with the flat set unchanged.
2. **First visit on a slow phone connection.** The release-1 client gave OpenCV 30 s to load. A new test throttles a
   fresh, private-window-like browser context to 2.4 Mbit/s: the engine became ready after **38.4 s** (local server
   without compression), so the old watchdog would have reported "engine failed" on the first try. The boot timeout is
   now 90 s, and the page stays usable (a photo can be chosen) while the engine loads.
3. Smaller ones: a misleading sentence in the first generated failure explanation ("1 region instead of 1") was
   rewritten to describe the bands; two unit-test expectations for tiny regions were wrong (the test, not the
   pipeline); "1 regions" was fixed to "1 region" after the UX review.
