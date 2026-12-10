# Optional smoothing: medianBlur and bilateralFilter

**Source:** OpenCV 4.13.0, *Smoothing Images* (JS): https://docs.opencv.org/4.13.0/dd/d6a/tutorial_js_filtering.html
(retrieved 2026-12-10). Reference: https://docs.opencv.org/4.13.0/d4/d86/group__imgproc__filter.html

## cv.medianBlur(src, dst, ksize)
- "Takes median of all the pixels under kernel area and central element is replaced with this median value. This is
  **highly effective against salt-and-pepper noise** … in median blurring, central element is **always replaced by some
  pixel value in the image**."
- `src`: "input 1, 3, or 4 channel image; when ksize is 3 or 5, the image depth should be cv.CV_8U, cv.CV_16U, or
  cv.CV_32F, for larger aperture sizes, it can only be cv.CV_8U."
- `dst`: same size and type as `src`.
- `ksize`: "aperture linear size; it **must be odd and greater than 1**, for example: 3, 5, 7 …"
- Note: "The median filter uses `cv.BORDER_REPLICATE` internally to cope with border pixels."

## cv.bilateralFilter(src, dst, d, sigmaColor, sigmaSpace, borderType = cv.BORDER_DEFAULT)
- "Highly effective in noise removal while **keeping edges sharp**. But the operation is **slower** compared to other filters."
- `src`: "source 8-bit or floating-point, **1-channel or 3-channel** image." **RGBA input is rejected**, so convert
  RGBA→RGB first.
- `d`: "diameter of each pixel neighborhood … If it is non-positive, it is computed from sigmaSpace."
- `sigmaColor`: larger means "farther colors within the pixel neighborhood will be mixed together, resulting in larger
  areas of semi-equal color".
- `sigmaSpace`: larger means farther pixels influence each other "as long as their colors are close enough".
- Note: "you can set the 2 sigma values to be the same. If they are small (< 10), the filter will not have much effect,
  whereas if they are large (> 150) … making the image look 'cartoonish'. **Large filters (d > 5) are very slow**, so it
  is recommended to use d=5 for real-time applications."

## Other blurs on the same page
`cv.blur`, `cv.boxFilter`, and `cv.GaussianBlur(src, dst, ksize, sigmaX, sigmaY = 0)`. These blur edges, so they are
usually worse for pixel art.

## Our settings
- `smoothing: 'none' | 'median' | 'bilateral'` is saved with each sprite.
- median: `ksize = 3` on the small sprite (CV_8UC3).
- bilateral: `d = 5, sigmaColor = sigmaSpace = 60`, on the CV_8UC3 image only.
