---
name: project-docs-writing
description: "How the team writes project documentation for the Pixel-Art Maker final project: README, user guide with troubleshooting, final report structure, cited sources, tone and formatting. Use when writing or updating any Markdown in docs/ or the README."
---

# Project documentation

## Documents
- `README.md`: what it is, live Netlify URL, features, how it works (pipeline diagram), privacy note,
  run locally (`python3 -m http.server 8080`), project structure, credits and licenses (OpenCV Apache-2.0).
- `docs/user-guide.md`: create a sprite, settings explained (sprite size, colors, smoothing), gallery,
  download, camera tips, and **troubleshooting** with Chrome DevTools steps (from doc 05) in plain language.
- `docs/report.md` (course final): problem, CV method (INTER_AREA decimation, k-means color quantization
  with k-means++, nearest-neighbour upscaling, optional median/bilateral), why WebAssembly and a Worker,
  storage design, results (example grid at 32/64/128 × 8/12/16, timings), limitations and future work, references.
- Research pack: `docs/01…05` and `docs/README.md` (keep the index current).

## Style
- Plain, active voice, short sentences. Headings that answer questions.
- Every factual claim about an API links to its official source (OpenCV, MDN, Chrome, Netlify, webassembly.org).
- Code blocks are runnable and match the repository. Commands go in their own `bash` blocks.
- Screenshots: deviceScaleFactor 2, stored in `docs/img/`, with alt text.
- No personal data in docs or examples.

---
_Preloaded by: `meta-agent`, `technical-writer`._
