---
name: design-tokens-css
description: "The design-token contract between Sable (UI), Wren (UX) and the web-app engineer: CSS custom properties in styles/tokens.css for color, glass material, radius, spacing, type, shadow and motion, with light/dark and accessibility overrides. Use when styling components or changing visual values."
---

# Design tokens (contract: `design-tokens`, v1)

Owner: ui-designer-apple-liquid-glass (Sable). Consumers: web-app-engineer (uses only tokens, no raw
values in components), ux-designer-apple-hig (reviews).

```css
:root {
  /* color */
  --color-bg: #f5f6f8;          --color-surface: #ffffff;     --color-canvas: #ffffff;
  --color-text: #111317;        --color-text-2: #5b616e;      --color-accent: #3a6df0;
  --color-danger: #d93b3b;      --color-success: #1f9d55;     --color-focus: #3a6df0;
  /* glass */
  --glass-tint: rgba(255,255,255,.62); --glass-blur: 24px;
  --glass-stroke: rgba(255,255,255,.55); --glass-highlight: rgba(255,255,255,.8);
  /* shape & space */
  --radius-s: 10px; --radius-m: 16px; --radius-l: 24px; --radius-pill: 999px;
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px; --space-6: 24px; --space-8: 32px;
  /* type */
  --font-ui: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, system-ui, sans-serif;
  --text-caption: 12px; --text-body: 15px; --text-title: 22px; --text-large: 34px;
  /* elevation & motion */
  --shadow-float: 0 8px 30px rgba(0,0,0,.12);
  --motion-fast: 180ms; --motion-base: 280ms; --ease-spring: cubic-bezier(.2,.8,.2,1.1);
}
@media (prefers-color-scheme: dark) { :root { --color-bg:#0e0f12; --color-surface:#17191e; --color-canvas:#1c1e23;
  --color-text:#f2f3f5; --color-text-2:#a4a9b4; --glass-tint: rgba(30,32,38,.55); --glass-stroke: rgba(255,255,255,.12);
  --glass-highlight: rgba(255,255,255,.18); } }
@media (prefers-reduced-transparency: reduce) { :root { --glass-tint: var(--color-surface); --glass-blur: 0px; } }
@media (prefers-reduced-motion: reduce) { :root { --motion-fast: 0ms; --motion-base: 0ms; } }
```
The values above are a starting point. Sable owns the final values. Renaming or removing a token needs a Handoff marked
`contracts_touched: design-tokens`.

---
_Preloaded by: `orchestrator`, `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig`, `web-app-engineer`._
