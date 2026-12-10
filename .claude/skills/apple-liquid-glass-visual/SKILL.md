---
name: apple-liquid-glass-visual
description: "Sable's visual language for the Pixel-Art Maker: an Apple-inspired Liquid Glass look on the web (translucent layered materials with backdrop-filter, specular edges, continuous corners, system type, vibrancy, light/dark), color-accurate canvases, and fallbacks for reduced transparency and contrast. Use when designing or styling any UI."
---

# Liquid-Glass-inspired visual design (web)

Inspired by Apple's Liquid Glass design language, implemented with standard CSS. **Original work only:**
no Apple logos, trademarks, SF Symbols or copied assets. Use our own icons in `assets/icons/`.

## Principles
1. **Glass is for the control layer, not the content.** Toolbars, the settings sheet, segmented
   controls, floating action buttons and the palette dock use glass. **The sprite canvas and gallery thumbnails sit on
   an opaque, neutral surface** (optional checkerboard) so colors are judged accurately.
2. **Depth through layers:** background (soft gradient or blurred photo) → content cards (opaque) →
   floating glass controls. At most 2 glass layers stacked.
3. **Material recipe**
```css
.glass {
  background: color-mix(in oklab, var(--glass-tint) 55%, transparent);
  backdrop-filter: blur(var(--glass-blur)) saturate(180%);
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(180%);
  border: 1px solid var(--glass-stroke);              /* specular rim */
  box-shadow: inset 0 1px 0 var(--glass-highlight), var(--shadow-float);
  border-radius: var(--radius-l);
}
```
4. **Shape:** generous, concentric radii (inner radius = outer radius − padding). Pill-shaped buttons and capsule segmented controls.
5. **Type:** `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, system-ui, sans-serif`. Clear hierarchy
   (Large Title / Title / Body / Caption). Tabular numerals for sizes (`font-variant-numeric: tabular-nums`).
6. **Color:** neutral UI so the user's palette is the hero. One accent color. Full light and dark themes via
   `prefers-color-scheme`.
7. **Motion:** short, springy, purposeful (200–350 ms). The palette swatches "pop" in staggered on result.
   Respect `prefers-reduced-motion`.
8. **Pixel rendering:** previews use `image-rendering: pixelated`. Never let CSS smooth the sprite.

## Accessibility fallbacks (mandatory)
- `@media (prefers-reduced-transparency: reduce)` → solid surfaces (`--glass-tint` at 100%).
- `@media (prefers-contrast: more)` → stronger strokes, opaque fills.
- Text on glass must still meet AA contrast. Add a scrim or raise tint opacity when needed.
- `@supports not (backdrop-filter: blur(1px))` → solid fallback.

## Deliverables
`styles/tokens.css` (see `design-tokens-css`), `styles/app.css`, an icon set, and annotated screenshots of
each state (empty, loading engine, processing, result, gallery, error) in light and dark.

---
_Preloaded by: `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig`._
