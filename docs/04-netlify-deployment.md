# 04: Deploying on Netlify as a static site (opencv.js + WebAssembly)

The app **must** be deployed on Netlify as a static site. No server code is needed: OpenCV runs in the browser and data lives in IndexedDB. This doc covers serving `opencv.js` (and an optional separate `.wasm`): file size, MIME types, caching headers, and project layout.

---

## 1. Suggested static layout

```
/ (publish directory, e.g. repo root or /public)
├── index.html
├── app.js              # UI, gallery, IndexedDB (doc 03)
├── cv-worker.js        # classic worker: importScripts('/vendor/opencv-4.13.0.js') (doc 02)
├── pixelate.js         # pipeline (doc 01), loaded by the worker
├── styles.css
├── vendor/
│   ├── opencv-4.13.0.js        # pinned, versioned filename
│   └── opencv_js.wasm          # ONLY if you use a --disable_single_file build
├── _headers            # or put the same rules in netlify.toml
└── netlify.toml        # optional: publish dir + headers
```

- **Self-host `opencv.js` on the same origin.** Don't hot-link `docs.opencv.org/.../opencv.js` in production: that is a documentation server (no uptime guarantee for apps), and the worker's `importScripts` plus caching are simplest same-origin. The OpenCV docs say you can get `opencv.js` from the `opencv-{VERSION}-docs.zip` release asset or download it from `https://docs.opencv.org/{VERSION}/opencv.js`. **Pin one version (4.13.0) and commit it.**
- **Put the version in the filename** (`opencv-4.13.0.js`). Then it can be cached "forever" safely, because a new version gets a new URL.

---

## 2. File size

- The default OpenCV.js build is a **single file**: "everything is bundled into one JavaScript file by base64 encoding the WebAssembly code" (Build OpenCV.js). Expect roughly **8–11 MB uncompressed** for the prebuilt 4.x file (base64 adds about 33% over the raw Wasm). **Measure the exact file you commit** (`ls -lh vendor/`) and record it in the README.
- **Netlify size guidance:** a Netlify support answer (Netlify Support Forums, "What is the maximum allowed object size?", May 2025) says "the recommended size for uploading to deploys is no more than 10MB" per file, and links Netlify's troubleshooting doc on large files. This is a recommendation, not a documented hard cap. **If the pinned `opencv.js` is over 10 MB**, the options are:
  1. Use a build with `--disable_single_file`: per the OpenCV docs this "will reduce total size by writing the WebAssembly code to a dedicated `.wasm` file which the generated JavaScript file will automatically load". You get two files, each smaller, and the Wasm is not base64-inflated.
  2. Build a **custom, smaller OpenCV.js** that whitelists only what we use (core: `kmeans`, `split`/`merge`; imgproc: `cvtColor`, `resize`, `medianBlur`, `bilateralFilter`, `GaussianBlur`) by editing `platforms/js/opencv_js.config.py` before running `build_js.py` (Docker build: `emscripten/emsdk` image). This is the most effective size reduction, but it is a build-pipeline task.
  3. Keep the stock file and verify that the deploy succeeds and the asset is served fully (check the Network tab: status 200, full size).
- **Transfer size:** Netlify negotiates compression itself. `Content-Encoding` and `Content-Length` are on Netlify's list of headers it **ignores** if you try to set them. Base64 JS compresses reasonably well, so over the wire it is much smaller than on disk. Confirm in DevTools → Network (the "Size" vs "Content" columns, or the response `content-encoding` header).

---

## 3. MIME types

- **`.js` must be served as JavaScript** (`text/javascript`). Netlify does this by default for `.js`.
- **`.wasm` should be `application/wasm`.** Streaming compilation (`WebAssembly.instantiateStreaming` / `compileStreaming`, used by Emscripten glue when available) requires the response to have `Content-Type: application/wasm`. Otherwise the browser rejects streaming and the glue either falls back to slower ArrayBuffer instantiation or fails. To be explicit and safe, **set it yourself** (Content-Type is not on Netlify's ignored-header list):

```
# _headers
/vendor/*.wasm
  Content-Type: application/wasm
```

With the single-file build there is no `.wasm` request at all, which avoids this class of problem entirely.

---

## 4. Caching headers

### Netlify's defaults (Caching overview)
If you set nothing, static assets get:
```
Netlify-CDN-Cache-Control: public, s-maxage=31536000, must-revalidate
Cache-Control: public, max-age=0, must-revalidate
```
- The **CDN** keeps static files fresh "for up to one year" and they are "automatically invalidated whenever a deploy changes the content" ("To support atomic deploys, all new deploys invalidate the cache").
- The **browser** gets `max-age=0, must-revalidate`, so it revalidates every load. With ETags this is a cheap `304 Not Modified`, but it is still a network round trip before the 8–10 MB engine can start, and it fails offline.

### Recommended rules for this app

```
# _headers  (in the publish directory)

# Versioned OpenCV build: never changes at this URL → cache 1 year, immutable
/vendor/*
  Cache-Control: public, max-age=31536000, immutable

/vendor/*.wasm
  Content-Type: application/wasm

# App shell: always revalidate so new deploys show up immediately (Netlify default, stated explicitly)
/*.html
  Cache-Control: public, max-age=0, must-revalidate
/*.js
  Cache-Control: public, max-age=0, must-revalidate
/*.css
  Cache-Control: public, max-age=0, must-revalidate

# Basic hardening (optional)
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(self)
```

Equivalent `netlify.toml` (Netlify config syntax uses `[[headers]]` tables with `for` and `[headers.values]`):

```toml
[build]
  publish = "."          # or "public"
  # no build command needed for a plain static site

[[headers]]
  for = "/vendor/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"

[[headers]]
  for = "/vendor/*.wasm"
  [headers.values]
    Content-Type = "application/wasm"
```

Rules from the Netlify headers doc:
- Configure headers via a plain-text **`_headers` file in the publish directory**, or `[[headers]]` in **`netlify.toml`**. Lines starting with `#` are comments, and header names are case-insensitive.
- Paths support **wildcards `*`** (anywhere in a segment) and `:placeholders` (start of a segment only). They can't be mixed in one segment.
- Multi-value headers: repeat the field in `_headers`, or use a multiline string in TOML. Netlify joins them with commas.
- Headers in these files are **global for all deploy contexts**. Per-branch headers need the copy-a-file-in-the-build-command workaround.
- Custom headers only apply to files Netlify serves from its own storage (not proxied or function responses). That doesn't matter here: everything is static.
- Ignored headers include `Content-Encoding`, `Content-Length`, `Accept-Ranges`, `Age`, `Date`, `Server`, `Transfer-Encoding` and `Location` (use redirects for that).

**Do NOT mark `app.js`, `cv-worker.js` or `index.html` as `immutable`** unless their filenames are content-hashed. Otherwise users get stuck on an old version after a deploy (one of the hang scenarios in doc 05).

### Content-Security-Policy (verified 2026-12-10)
OpenCV.js needs `'unsafe-eval'` (Embind builds functions with `new Function`). `'wasm-unsafe-eval'` alone fails with
`EvalError`. A dedicated worker takes its CSP from its **own** script response, so keep the page strict and add
`'unsafe-eval'` only on `/src/worker/*`. Because repeated header names are concatenated and overlapping path rules are
not documented, put CSP on **disjoint** paths (`/`, `/index.html`, `/src/worker/*`, never `/*`) and check each live
response shows exactly one CSP with `curl -sI`. Tested files: `knowledge/netlify-deploy-engineer/examples/_headers`
and `check-headers.cjs`, `knowledge/security-privacy-reviewer/examples/security-checks.cjs`.

### Optional: COOP/COEP (only for a threaded OpenCV build)
```
/*
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
```
These make the page `crossOriginIsolated`, which `SharedArrayBuffer`/Wasm threads require. **Not needed** for the standard single-thread build, and COEP can break third-party embeds, so leave them off unless a threads build is adopted.

### Optional: offline
A small service worker that precaches `/vendor/opencv-4.13.0.js` plus the app shell lets the app start offline and skip even the 304 check. Nice-to-have; if added, version the cache name and handle updates carefully.

---

## 5. Deploying

Any of Netlify's standard static-deploy paths works (no build step):
1. **Git-connected site (recommended):** link the GitHub repo in the Netlify UI. Build command: *(empty)*. Publish directory: `.` (or `public`). Every push to `main` deploys atomically, and the CDN cache is invalidated per deploy.
2. **Netlify CLI:** `netlify deploy --dir=. --prod`
3. **Drag-and-drop (Netlify Drop):** drop the folder in the Netlify UI. Fine for a demo, but the Git-connected route is better for a team.

**Post-deploy checks (Chrome DevTools → Network, "Disable cache" off):**
- `opencv-4.13.0.js`: 200 the first time, then served from disk/memory cache (no request) on reload, thanks to `immutable`. Response headers show your `cache-control`. Size is correct (not truncated).
- `.wasm` (if any): `content-type: application/wasm`.
- `index.html` / `app.js`: revalidated (`304`) on reload.
- HTTPS is on (Netlify default), which `getUserMedia` (webcam) requires.
- IndexedDB is per origin: the production URL, a custom domain and each deploy-preview URL each have **separate galleries**.

---

## Sources
- Netlify, Custom headers: https://docs.netlify.com/manage/routing/headers/
- Netlify, Caching overview (defaults, atomic-deploy invalidation): https://docs.netlify.com/build/caching/caching-overview/
- Netlify, file-based configuration (`netlify.toml`): https://docs.netlify.com/build/configure-builds/file-based-configuration/
- Netlify Support Forums, max object size (≤ 10 MB recommendation): https://answers.netlify.com/t/what-is-the-maximum-allowed-object-size/145182
- Build OpenCV.js (single file vs `--disable_single_file`, `--threads`): https://docs.opencv.org/4.13.0/d4/da1/tutorial_js_setup.html
- Using OpenCV.js (where to get opencv.js): https://docs.opencv.org/4.13.0/d0/d84/tutorial_js_usage.html
- OpenCV.js export whitelist (for a custom smaller build): https://github.com/opencv/opencv/blob/4.x/platforms/js/opencv_js.config.py
- MDN, WebAssembly (loading and running, `instantiateStreaming`): https://developer.mozilla.org/en-US/docs/WebAssembly
