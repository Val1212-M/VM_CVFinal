# Netlify caching defaults and atomic deploys

**Source:** Netlify Docs, *Caching overview*: https://docs.netlify.com/build/caching/caching-overview/ (retrieved 2026-12-10)

## Facts
- Static assets are cached on Netlify's edge and "**automatically invalidated** whenever a deploy changes the content …
  we treat static asset responses as fresh for up to one year and ignore any attempts to set cache control headers with a
  shorter max-age" (for the CDN).
- Defaults for static assets when you set nothing:
  ```
  Netlify-CDN-Cache-Control: public, s-maxage=31536000, must-revalidate
  Cache-Control: public, max-age=0, must-revalidate
  ```
  So **browsers revalidate every time** by default (cheap 304s), while the CDN keeps the file until the next deploy.
- `Netlify-CDN-Cache-Control` targets only Netlify's CDN; `Cache-Control` also reaches browsers.
- Atomic deploys: "all new deploys invalidate the cache for the given deploy context by default."

## Policy for this app
| Path | Cache-Control | Why |
|---|---|---|
| `/vendor/opencv-4.13.0.js` (version in the file name) | `public, max-age=31536000, immutable` | ≈10 MB; a new OpenCV version means a **new file name**, so the browser never re-downloads it |
| `/index.html`, `/src/**`, `/styles/**` | default (`max-age=0, must-revalidate`) | the app shell updates on the next visit after a deploy |
- Never mark an unversioned file `immutable`: users would keep the old copy for a year.
