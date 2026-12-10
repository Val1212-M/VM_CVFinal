# Sable (UI designer): worked examples

| # | File | Shows |
|---|---|---|
| 1 | `01-tokens.css` | Semantic tokens in light and dark; regular and clear glass tints, blur, specular edge, 35% dim layer; opaque fallbacks for no `backdrop-filter`, `prefers-reduced-transparency`, `prefers-contrast: more`; reduced motion. |
| 2 | `02-glass-dock.html` | The control dock: glass **only** on the functional layer; segmented controls made from native radio inputs (keyboard arrows work, visible focus ring, 44 px targets, selected = fill **and** bold); primary button tinted on the **background**. |
| 3 | `03-contrast-check.mjs` | WCAG contrast for every text/background token pair in light and dark, including text on glass composited over worst-case white **and** black content. |
| — | `run-dock-in-chromium.cjs` | Renders example 2 and asserts: blur applied, targets ≥ 44 px, dark tokens switch, the selected segment is readable in dark, `contrast: more` makes the glass opaque, the arrow key moves the selection. Saves `dock-light.png` and `dock-dark.png`. |

## Run
```bash
node 03-contrast-check.mjs
npm i playwright && node run-dock-in-chromium.cjs
```

## Recorded result (2026-12-10)
```
PASS light label on regular glass over rgb(0,0,0)       8.54:1
PASS dark  label on regular glass over rgb(255,255,255) 6.17:1   (worst case; all 10 pairs ≥ 4.5:1)
Chromium: backdrop-filter blur(24px) saturate(1.8); min target 44px; contrast:more → backdrop none, bg #fff;
ArrowRight → [128, 12]; dark selected segment rgb(28,28,30) on rgb(245,245,247)        ALL OK
```
Lesson from the run: the first dark screenshot caught the 150 ms color transition halfway and showed white text on a
light pill. Visual reviews must wait for transitions to finish (or emulate `prefers-reduced-motion`).
