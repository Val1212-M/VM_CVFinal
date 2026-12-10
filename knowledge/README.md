# Agent knowledge

Each agent in `.claude/agents/` has its own folder here. Every agent file has a **Before you answer** section that tells it
to read every file in its folder first and prefer it over memory.

- `docs/`: reference notes taken from the official documentation, each with its source link and retrieval date.
- `examples/`: two or three small, correct worked examples. Every runnable example was run, and its `README.md` records
  the command and the result.

| Agent | Main sources | Examples prove |
|---|---|---|
| [opencv-js-expert](opencv-js-expert/) | docs.opencv.org 4.13 | Mat tracking and `delete()`, the full pixelate pipeline (32/64/128 × 8/12/16), median/bilateral rules, kmeans |
| [webassembly-expert](webassembly-expert/) | webassembly.org, MDN | worker and client with timeout and respawn, transfer, `instantiateStreaming` and the `application/wasm` MIME type, `Memory.grow` detaching views |
| [indexeddb-expert](indexeddb-expert/) | MDN, Chrome DevTools | open and migrate, transaction lifetime (no awaits), blocked and versionchange across tabs |
| [ui-designer-apple-liquid-glass](ui-designer-apple-liquid-glass/) | Apple HIG, MDN | design tokens, a glass control in light and dark, WCAG contrast check |
| [ux-designer-apple-hig](ux-designer-apple-hig/) | Apple HIG | create-flow state machine, copy deck lint |
| [web-app-engineer](web-app-engineer/) | MDN | photo loading and validation, webcam capture, lossless PNG export and download |
| [qa-test-engineer](qa-test-engineer/) | playwright.dev, webrtc.org | Playwright `webServer`, upload, download, persistence after reload, fake camera, dark project |
| [netlify-deploy-engineer](netlify-deploy-engineer/) | docs.netlify.com, MDN | `_headers` with disjoint CSP paths, served and booted in Chromium |
| [security-privacy-reviewer](security-privacy-reviewer/) | MDN | OpenCV.js CSP (needs `'unsafe-eval'` in the worker only), XSS, camera Permissions-Policy, no foreign requests |
| [technical-writer](technical-writer/) | GitHub Docs, Google style guide | README, troubleshooting, report section, Markdown link and anchor lint |
| [orchestrator](orchestrator/) | code.claude.com | wave dispatch plan, Handoff Report router with live ownership checks |
| [meta-agent](meta-agent/) | code.claude.com | well-formed agent and skill, team audit script |

## Findings from running the examples (already reflected in the docs and skills)
1. **The Emscripten `Module` is a thenable.** Resolving a promise with it (or `Promise.resolve(self.cv)`) hangs forever.
   Resolve `{ cv }` instead.
2. **OpenCV.js needs `'unsafe-eval'`.** `'wasm-unsafe-eval'` alone fails with `EvalError` (Embind uses `new Function`). A
   worker takes its CSP from its own script response, so only the worker policy gets it, and the page stays strict.
3. **`OffscreenCanvas.convertToBlob()` rejects without a rendering context.** Call `getContext('2d')` first.
4. **Awaiting inside an IndexedDB transaction** gives `TransactionInactiveError` (store taken before the await) or
   `InvalidStateError` (`tx.objectStore()` after the auto-commit).
5. **Playwright's `page.evaluate` bypasses CSP.** Test eval from a page script.
