# Apple HIG: Typography and Layout

**Sources**
- Apple HIG, *Typography*: https://developer.apple.com/design/human-interface-guidelines/typography
- Apple HIG, *Layout*: https://developer.apple.com/design/human-interface-guidelines/layout
- Apple HIG, *Accessibility* (control sizes): https://developer.apple.com/design/human-interface-guidelines/accessibility

Retrieved 2026-12-10.

## Typography
- "Use font sizes that most people can read easily … Follow the recommended default and minimum text sizes for each platform."
- "In general, **avoid light font weights** … prefer Regular, Medium, Semibold, or Bold … avoid Ultralight, Thin, and Light."
- Use size, weight and color to convey hierarchy, and keep the number of styles small.
- System families: San Francisco (SF Pro, SF Mono …) and New York. On the web we **reference the system font stack**
  (`-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif`) and never self-host Apple font files.
- Dynamic Type: "Keep text truncation to a minimum as font size increases." On the web, that means `rem` units and
  layouts that reflow at 200% zoom.

## Layout
- Visual hierarchy: "Align elements to make them easier to scan"; "**Group related items** … negative space, container
  shapes, or separator lines".
- Adaptability: the layout "adapts gracefully and consistently" when the window is resized or the device rotated.
- Respect safe areas, so system UI never covers content (web: `env(safe-area-inset-bottom)` and friends).
- Control sizes (Accessibility page): iOS default **44×44 pt**, minimum 28×28 pt; macOS default 28×28, minimum 20×20.
  **Our web rule: hit targets ≥ 44×44 CSS px** on touch, ≥ 28 px on pointer-only layouts.

## Applying it: type scale tokens
| Token | Size/weight | Use |
|---|---|---|
| `--font-large-title` | 34/700 | app title (hero only) |
| `--font-title` | 22/600 | section titles (Create, Gallery) |
| `--font-body` | 17/400 | body, labels |
| `--font-callout` | 16/500 | segmented-control labels, buttons |
| `--font-footnote` | 13/400 | swatch hex codes (`--font-mono`), storage meter |
