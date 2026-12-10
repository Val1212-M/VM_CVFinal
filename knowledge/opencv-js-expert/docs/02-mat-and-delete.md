# cv.Mat: construction, pixel access, copying and delete()

**Source:** OpenCV 4.13.0, *Basic Operations on Images*: https://docs.opencv.org/4.13.0/de/d06/tutorial_js_basic_ops.html
(retrieved 2026-12-10). Class reference: https://docs.opencv.org/4.13.0/d3/d63/classcv_1_1Mat.html

## Properties
`src.cols`, `src.rows`, `src.size().width/height`, `src.depth()`, `src.channels()`, `src.type()`.

## Constructors (verbatim from the tutorial)
```js
let mat = new cv.Mat();                                  // 1. default
let mat = new cv.Mat(size, type);                        // 2. by size and type
let mat = new cv.Mat(rows, cols, type);                  // 3. by rows, cols, type
let mat = new cv.Mat(rows, cols, type, new cv.Scalar()); // 4. with init value
cv.Mat.zeros(rows, cols, type); cv.Mat.ones(rows, cols, type); cv.Mat.eye(rows, cols, type);
cv.matFromArray(rows, cols, type, array);   // e.g. cv.matFromArray(2, 2, cv.CV_8UC1, [1, 2, 3, 4])
cv.matFromImageData(imgData);               // from ctx.getImageData(...) → CV_8UC4
```
> Tutorial note: **"Don't forget to delete cv.Mat when you don't want to use it any more."**

## MatVector
```js
let matVec = new cv.MatVector(); matVec.push_back(mat); let cnt = matVec.get(0);
mat.delete(); matVec.delete(); cnt.delete();
```
> "Don't forget to delete cv.Mat, cv.MatVector and cnt (**the Mat you get from MatVector**) when you don't want to use
> them any more." So `get()` returns a new handle that also needs deleting.

## Copying and converting
- `let dst = src.clone();` and `src.copyTo(dst, mask);`
- `src.convertTo(dst, rtype, alpha = 1, beta = 0)`: `rtype` sets the **depth only**; the channel count stays the same as the input.

## Pixel access: typed-array views
| Property | C++ | JS typed array | Mat depth |
|---|---|---|---|
| `data` | uchar | Uint8Array | CV_8U |
| `data8S` | char | Int8Array | CV_8S |
| `data16U` | ushort | Uint16Array | CV_16U |
| `data16S` | short | Int16Array | CV_16S |
| `data32S` | int | Int32Array | CV_32S |
| `data32F` | float | Float32Array | CV_32F |
| `data64F` | double | Float64Array | CV_64F |

- Index: `src.data[row * src.cols * src.channels() + col * src.channels() + c]`.
- > "Data manipulation is **only valid for continuous Mat**. You should use `isContinuous()` to check first."
- `ucharAt(row, col*ch + c)` etc.: "only for single channel access and the value can't be modified".
- `ucharPtr(i, j)` returns a typed array for the pixel at row i, col j.

## Split and merge
```js
let rgbaPlanes = new cv.MatVector(); cv.split(src, rgbaPlanes); let R = rgbaPlanes.get(0);
cv.merge(rgbaPlanes, src); src.delete(); rgbaPlanes.delete(); R.delete();
```

## Why delete() matters (project rule `cv-mat-memory`)
A `cv.Mat` is a JS handle to C++ memory in the Wasm heap. The JS garbage collector does not free that memory. Without
`delete()`, every Generate click leaks the full image size until the worker runs out of memory. Use a tracker and
`try/finally` (see `examples/01-mat-tracker-and-delete.js`). The typed-array views point into the Wasm heap: copy them
out (`new Uint8ClampedArray(mat.data)`) **before** `delete()`, and re-read them after any call that may allocate.
