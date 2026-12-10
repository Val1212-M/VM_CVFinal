# netlify.toml, publish directory, deploy and verification

**Sources**
- Netlify Docs, *Custom headers* (publish directory, TOML headers): https://docs.netlify.com/manage/routing/headers/
- Netlify Docs, *Caching overview* (atomic deploys): https://docs.netlify.com/build/caching/caching-overview/
- Netlify Docs, *File-based configuration* (linked from the headers page): https://docs.netlify.com/build/configure-builds/file-based-configuration
- MDN, *instantiateStreaming* (application/wasm requirement): https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/instantiateStreaming_static
- MDN, *X-Content-Type-Options*: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Content-Type-Options

Retrieved 2026-12-10.

## Facts used
- The **publish directory** is "the folder containing the finished files Netlify deploys after running your build
  command". Our app has no build step: publish the repo root (or a `site/` folder). Use `command = ""` or omit it.
- `_headers` must sit **in the publish directory** to be picked up.
- Every deploy is atomic and invalidates the CDN cache for its deploy context.
- `.wasm` must be served as `application/wasm` for streaming compilation (MDN). The single-file OpenCV.js build has no
  `.wasm` request, but the rule costs nothing.
- `nosniff` blocks scripts whose `Content-Type` isn't a JavaScript MIME type, so `.js` must be `text/javascript`.

## Deploy options that need no secrets in the repo
1. Connect the GitHub repo in the Netlify UI (build command empty, publish directory `.`). Every push to `main` deploys.
2. Drag and drop the folder in the Netlify UI.
Never commit a Netlify token. CLI deploys use the developer's own logged-in session, never a token in files.

## Post-deploy verification (run every time)
```bash
curl -sI https://SITE.netlify.app/ | grep -i -E 'content-security-policy|permissions-policy|x-content-type'
curl -sI https://SITE.netlify.app/src/worker/cv-worker.js | grep -i content-security-policy
curl -sI https://SITE.netlify.app/vendor/opencv-4.13.0.js | grep -i -E 'cache-control|content-type'
```
Expect exactly **one** CSP header per response, the strict one on `/`, the worker one on the worker script, and
`immutable` on the vendor file. Then open the site, generate a sprite, refresh, and confirm the gallery is still there.
