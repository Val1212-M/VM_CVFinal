# Final report (excerpt)

## 3. Method: color quantization with k-means

The sprite's palette comes from k-means clustering in RGB space. Each pixel of the shrunken image is a 3-D sample, and
k-means finds *K* centers that minimize the sum of squared distances from every sample to its nearest center
([Clustering (OpenCV)](https://docs.opencv.org/4.13.0/d5/d38/group__core__cluster.html)). Every pixel is then replaced by
its center, so the sprite uses at most *K* colors.

We call `cv.kmeans` with `KMEANS_PP_CENTERS` (k-means++ seeding), three attempts, and a stop rule of 20 iterations or a
center shift below 1.0 ([TermCriteria class reference (OpenCV)](https://docs.opencv.org/4.13.0/d9/d5d/classcv_1_1TermCriteria.html)).
We run k-means on the **shrunken** image (at most 128 × 96 = 12,288 samples) rather than the full photo, which keeps
it fast in the browser:

| Sprite width | Colors (K) | Time in a Web Worker |
|---|---|---|
| 32 px | 8 | 14 ms |
| 64 px | 12 | 13 ms |
| 128 px | 16 | 81 ms |

*Measured 2026-12-10 in Node.js with the OpenCV.js 4.12 npm build; see the OpenCV.js expert's
`examples/02-pixelate-pipeline.cjs`.*

Shrinking uses area averaging, which the OpenCV documentation calls "a preferred method for image decimation, as it gives moiré-free results"
([Geometric Image Transformations (OpenCV)](https://docs.opencv.org/4.13.0/da/d54/group__imgproc__transform.html)).

### 3.1 Limitations
- k-means depends on its random start. k-means++ seeding and three attempts make the palette stable, but not identical,
  between runs.
- RGB distance is not perceptual distance. A Lab color space would match human perception better and is future work.
