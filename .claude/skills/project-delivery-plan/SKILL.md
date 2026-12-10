---
name: project-delivery-plan
description: "Phases, parallel waves, milestones and the Definition of Done for building and shipping the Pixel-Art Maker. Use when planning work, deciding what can run in parallel, or checking whether the project is ready to deploy."
---

# Delivery plan and Definition of Done

## Waves (run every task in a wave in parallel; waves are sequential)

| Wave | Goal | Parallel tasks (agent → output) |
|---|---|---|
| 0 Design & contracts | Freeze interfaces so builders don't collide | ux-designer-apple-hig → flows, screen states, copy (`docs/design/ux-*.md`) · ui-designer-apple-liquid-glass → `styles/tokens.css` + visual spec · webassembly-expert → confirm `web-worker-protocol`, pin `vendor/opencv-4.13.0.js` · indexeddb-expert → confirm `indexeddb-schema` · netlify-deploy-engineer → `netlify.toml` / `_headers` draft · security-privacy-reviewer → CSP + privacy requirements |
| 1 Build | Implement against frozen contracts | opencv-js-expert → `src/cv/pixelate.js` · webassembly-expert → `cv-worker.js` + `cv-client.js` · indexeddb-expert → `src/db/db.js` · web-app-engineer → shell, upload/webcam, settings, gallery UI with mocks · ui designer → `styles/app.css` · qa-test-engineer → harness, fixtures, pipeline unit tests |
| 2 Integrate | Wire it together, test end to end | web-app-engineer integrates the worker and DB · qa-test-engineer runs e2e and leak/timeout tests · Sable + Wren review screenshots · security-privacy-reviewer reviews the code and headers |
| 3 Ship | Deploy and document | netlify-deploy-engineer → deploy checklist and post-deploy verification · technical-writer → README, user guide, final report · qa-test-engineer → smoke test against the live URL |

Contract changes after Wave 0 go back through the orchestrator, which re-runs the affected consumers.

## Definition of Done (whole app)
- [ ] Upload (JPEG/PNG/WebP) and webcam capture both produce sprites.
- [ ] Sprite width 32/64/128 and palette 8/12/16 work. The output has ≤ K unique colors and the exact sprite dimensions.
- [ ] Preview is blocky (nearest-neighbour, integer scale). The palette shows as swatches with hex values.
- [ ] PNG download works (native size; optional upscaled).
- [ ] Gallery persists across reloads (IndexedDB). Delete works. Settings are restored.
- [ ] All OpenCV work runs in a Web Worker. The UI stays responsive. Timeout/cancel respawns the worker.
- [ ] No Mat leaks (20 consecutive generations without memory growth or crash).
- [ ] Handles: blocked DB upgrade, QuotaExceededError, camera denied, OpenCV load failure.
- [ ] Keyboard and screen-reader accessible. Contrast AA over glass. Reduced motion/transparency respected.
- [ ] Deployed on Netlify as a static site with the documented headers. No server, no API keys, no third-party calls.
- [ ] README, user guide (including DevTools troubleshooting) and final report are written.

---
_Preloaded by: `orchestrator`, `meta-agent`, `qa-test-engineer`._
