# Pixel-Art Maker

Turn any photo into a pixel-art sprite in your browser. Pick a width and a palette size, then download a PNG.

![Pixel-Art Maker showing a photo of a cat next to its 64-pixel, 12-color sprite and the palette swatches](docs/images/screenshot.png)

> [!NOTE]
> Your photos never leave your device. Everything runs in your browser, and sprites are saved only in this browser's storage.

**Live demo:** https://YOUR-SITE.netlify.app

## What it does
1. Shrinks your photo with area averaging (OpenCV `INTER_AREA`).
2. Reduces it to 8, 12, or 16 colors with k-means clustering.
3. Scales it back up with hard pixel edges (`INTER_NEAREST`).
4. Saves every sprite to a gallery that survives a refresh (IndexedDB).

For the details, see [How the pipeline works](docs/01-opencv-js-pipeline.md).

## Run it locally
You need Python 3 (or any static file server). WebAssembly and workers don't run from `file://`.

```bash
python3 -m http.server 8080
```

Then open http://localhost:8080 in Chrome, Edge, Firefox, or Safari.

## Get help
If something doesn't work, see [Troubleshooting](docs/user-guide.md#troubleshooting).

## Credits and license
- [OpenCV.js](https://docs.opencv.org/4.13.0/d5/d10/tutorial_js_root.html) (Apache License 2.0) does the image processing.
- Built for a computer vision final project. Maintained by the project team.
