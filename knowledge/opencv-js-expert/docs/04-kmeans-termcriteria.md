# cv.kmeans and TermCriteria (color quantization)

**Sources**
- OpenCV 4.13.0, `cv::kmeans` (Clustering): https://docs.opencv.org/4.13.0/d5/d38/group__core__cluster.html
- OpenCV 4.13.0, `cv::TermCriteria`: https://docs.opencv.org/4.13.0/d9/d5d/classcv_1_1TermCriteria.html
- OpenCV 4.13.0, *K-Means Clustering in OpenCV* (color quantization tutorial): https://docs.opencv.org/4.13.0/d1/d5c/tutorial_py_kmeans_opencv.html
- OpenCV.js binding source (verified for the JS shape): `modules/js/src/helpers.js`, `core_bindings.cpp` on the 4.x branch

Retrieved 2026-12-10.

## Signature
`compactness = cv.kmeans(data, K, bestLabels, criteria, attempts, flags, centers)`

| Param | Reference meaning | Our use |
|---|---|---|
| `data` | "Data for clustering. An array of N-Dimensional points with float coordinates is needed." | N×3 `CV_32F` (one RGB pixel per row) |
| `K` | "Number of clusters to split the set by." | palette size 8/12/16; must be ≤ N |
| `bestLabels` | "Input/output integer array that stores the cluster indices for every sample." | `new cv.Mat()`, read `labels.data32S` |
| `criteria` | "The algorithm termination criteria, that is, the maximum number of iterations and/or the desired accuracy. The accuracy is specified as criteria.epsilon. As soon as each of the cluster centers moves by less than criteria.epsilon on some iteration, the algorithm stops." | `(MAX_ITER + EPS, 20, 1.0)` |
| `attempts` | "Flag to specify the number of times the algorithm is executed using different initial labellings. The algorithm returns the labels that yield the best compactness." | 3 |
| `flags` | see `KmeansFlags` | `KMEANS_PP_CENTERS` |
| `centers` | "Output matrix of the cluster centers, one row per each cluster center." | K×3 `CV_32F`, read `centers.data32F` |
| return | compactness Σ‖samplesᵢ − centers_labelsᵢ‖² | log it; lower = tighter |

## KmeansFlags
- `KMEANS_RANDOM_CENTERS = 0`: "Select random initial centers in each attempt."
- `KMEANS_USE_INITIAL_LABELS = 1`
- `KMEANS_PP_CENTERS = 2`: "Use kmeans++ center initialization by Arthur and Vassilvitskii."

## TermCriteria
- C++ `TermCriteria::Type`: `COUNT = 1` (= `MAX_ITER`), `EPS = 2`. Combine them with `+` or `|`.
- Fields: `type`, `maxCount`, `epsilon`.
- In OpenCV.js, `cv.TermCriteria` is a **plain value object**. `helpers.js` defines
  `new cv.TermCriteria(type, maxCount, epsilon)`. Constant names vary between builds, so read them defensively:
  ```js
  const T_ITER = cv.TermCriteria_MAX_ITER ?? cv.TermCriteria_COUNT ?? cv.TERM_CRITERIA_MAX_ITER ?? 1;
  const T_EPS  = cv.TermCriteria_EPS ?? cv.TERM_CRITERIA_EPS ?? 2;
  ```

## The color-quantization tutorial
- Reshapes the image to `(-1, 3)`, converts it to `float32`, then uses
  `criteria = (TERM_CRITERIA_EPS + TERM_CRITERIA_MAX_ITER, 10, 1.0)`, `K = 8`, `attempts = 10`, `KMEANS_RANDOM_CENTERS`.
  Then `center[label.flatten()]` rebuilds the image.
- **OpenCV.js has no `Mat.reshape`**, so pack the N×3 samples with a JS loop (see `examples/02-pixelate-pipeline.mjs`).
- Interactive choice for our app: `KMEANS_PP_CENTERS`, 3 attempts, 20 iterations, eps 1.0. It is stable and fast on ≤16k samples.
