---
name: netlify-static-deploy
description: "Deploying the Pixel-Art Maker to Netlify as a static site: publish directory, _headers and netlify.toml syntax, caching rules (immutable versioned vendor file, revalidated app shell), application/wasm, file-size guidance, atomic deploys, post-deploy checks. Use when touching deploy config, headers, caching or the vendor file."
---

# Netlify static deploy

Research: `docs/04-netlify-deployment.md`.

- Static only: no build command, publish directory = repo root (`.`). Git-connected deploys from `main` are atomic,
  and each new deploy invalidates the CDN cache.
- Netlify defaults for static files: `Cache-Control: public, max-age=0, must-revalidate`, and the CDN caches up to a year until the next deploy.
- Headers are set in `_headers` (publish dir) or `[[headers]]` in `netlify.toml`. `*` wildcards are allowed. These headers
  are global for all deploy contexts. Netlify ignores attempts to set `Content-Encoding`, `Content-Length`, `Date`, `Server`, etc.

## Contract (`headers`)
```
/vendor/*
  Cache-Control: public, max-age=31536000, immutable
/vendor/*.wasm
  Content-Type: application/wasm
/*.html
  Cache-Control: public, max-age=0, must-revalidate
/src/*
  Cache-Control: public, max-age=0, must-revalidate
/styles/*
  Cache-Control: public, max-age=0, must-revalidate
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(self), microphone=(), geolocation=()
/
  Content-Security-Policy: <page policy from browser-security-privacy>
/index.html
  Content-Security-Policy: <page policy from browser-security-privacy>
/src/worker/*
  Content-Security-Policy: <worker policy from browser-security-privacy>
```
- **CSP only on disjoint paths, never on `/*`.** Netlify concatenates repeated header names into one header (two
  policies), and its docs don't say how overlapping path rules merge. Verify each live response has exactly one CSP
  (`curl -sI`). Worked, tested example: `knowledge/netlify-deploy-engineer/examples/_headers`.
- Never mark un-hashed app files `immutable`.
- COOP/COEP only if a threaded OpenCV build is adopted (it isn't).

## File size
Netlify support guidance: keep each deploy file ≤ 10 MB. Measure `vendor/opencv-4.13.0.js`. If it is larger, use a
`--disable_single_file` build or a custom whitelist build.

## Post-deploy checks
HTTPS on; vendor file 200 then cached on reload; correct `cache-control`; app shell revalidates (304);
CSP produces no console violations; webcam prompt works; the gallery persists. Remember each origin (prod, deploy
preview, custom domain) has its own IndexedDB.

Deploying needs the user's Netlify account (connect the GitHub repo in the Netlify UI). Agents never handle
Netlify tokens.

---
_Preloaded by: `orchestrator`, `webassembly-expert`, `netlify-deploy-engineer`, `security-privacy-reviewer`, `technical-writer`._
