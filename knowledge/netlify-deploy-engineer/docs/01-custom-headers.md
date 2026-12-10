# Netlify custom headers (`_headers` and `netlify.toml`)

**Source:** Netlify Docs, *Custom headers*: https://docs.netlify.com/manage/routing/headers/ (retrieved 2026-12-10)

## Two ways
- A plain-text **`_headers`** file in the **publish directory**, or `[[headers]]` tables in **`netlify.toml`**.

## `_headers` syntax
- A path line, then header lines **indented** below it. `#` lines are comments. Header names are case-insensitive.
```
/templates/index.html
  X-Frame-Options: DENY
/*
  X-Frame-Options: DENY
```
## `netlify.toml` syntax
```toml
[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "DENY"
```
## Paths
- Wildcards `*` "can be used at any place inside of a path segment". Placeholders `:name` only at the start of a
  segment. The two **cannot share a segment** (`/templates/:placeholder*` does not work).

## Multi-value headers
- In `_headers`, repeating the same field name under a path makes Netlify "concatenate the values of those headers into a
  single header" (RFC 7230), e.g. `cache-control: max-age=0,no-cache,no-store,must-revalidate`.
- In TOML, use a multiline string.
- ⚠️ **Consequence for CSP:** a concatenated `Content-Security-Policy` means *two* policies, and the browser enforces
  both (the strictest wins). The page does **not** document how rules for *different but overlapping* paths
  (`/*` and `/src/worker/*`) merge. So this project never puts CSP on overlapping paths (see
  `examples/_headers`). Verify the live response with `curl -sI` after every deploy.

## Limitations
- Custom headers apply only to files served from Netlify's backing store (not proxies or functions; we have neither).
- Headers are global for all deploy contexts (a workaround copies a context-specific file in the build command).
- **Ignored header names** (Netlify sets them itself): `Accept-Ranges`, `Age`, `Allow`, `Alt-Svc`, `Connection`,
  **`Content-Encoding`**, **`Content-Length`**, `Content-Range`, `Date`, `Location`, `Server`, `Set-Cookie`, `Trailer`,
  `Transfer-Encoding`, `Upgrade`. `Content-Type` is **not** on the list, so `application/wasm` can be set.
