# Implementing glass on the web: backdrop-filter, preference media queries, pixelated images

**Sources (MDN, retrieved 2026-12-10)**
- `backdrop-filter`: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/backdrop-filter
- `prefers-reduced-transparency`: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-transparency
- `prefers-color-scheme`: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-color-scheme
- `prefers-reduced-motion`: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion
- `prefers-contrast`: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-contrast
- `image-rendering`: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/image-rendering

## backdrop-filter
- "Lets you apply graphical effects such as blurring or color shifting to the **area behind an element**. … to see the
  effect the element or its background needs to be **transparent or partially transparent**."
- Values: `none`, `url(...)`, or filter functions (`blur()`, `saturate()`, `brightness()`, `contrast()` …), which can be
  chained: `backdrop-filter: blur(20px) saturate(180%);`.
- Always pair it with a semi-transparent `background-color`, and use `@supports` to fall back to an opaque surface.

## Preference media queries
| Query | Values | Our response |
|---|---|---|
| `prefers-reduced-transparency` | `no-preference`, `reduce` (macOS: Accessibility › Display › Reduce transparency; iOS: Reduce Transparency; Windows: Transparency effects). **Experimental**: check support. | Glass becomes an opaque `--surface`, no blur |
| `prefers-color-scheme` | `light`, `dark` | swap semantic tokens |
| `prefers-reduced-motion` | `no-preference`, `reduce` | no scale or "morph" animations; crossfades of 150 ms max |
| `prefers-contrast` | `no-preference`, `more`, `less`, `custom` (matches `forced-colors: active` palettes) | thicker borders, opaque surfaces, `--label` at full strength |

MDN on reduced motion: animations "such as scaling or panning large objects can be vestibular motion triggers".

## image-rendering (sprite preview)
- "Sets an image scaling algorithm." Values: `auto`, `smooth`, `crisp-edges`, **`pixelated`**.
- Sprite previews use `image-rendering: pixelated` so a 64-px sprite drawn at 512 px keeps hard pixel edges without a
  second OpenCV resize. The canvas also sets `ctx.imageSmoothingEnabled = false`.
