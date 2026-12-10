# Apple HIG: Materials and Liquid Glass

**Sources**
- Apple HIG, *Materials*: https://developer.apple.com/design/human-interface-guidelines/materials
- Apple Developer, *Adopting Liquid Glass*: https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass
- Apple HIG, *Color* (Liquid Glass color section): https://developer.apple.com/design/human-interface-guidelines/color

Retrieved 2026-12-10. Apple's guidance targets native platforms. This app is a **web** app that is *inspired by* the
look; we never copy Apple assets, icons or SF font files.

## What a material is
- "A material is a visual effect that creates a sense of depth, layering, and hierarchy between foreground and
  background elements." It lets "color to pass through from background to foreground".
- Two kinds: **Liquid Glass** (a dynamic material for controls and navigation) and **standard materials** (for
  differentiation inside the content layer).

## Liquid Glass rules (HIG)
- It "forms a distinct functional layer for controls and navigation elements … that floats above the content layer".
- **"Don't use Liquid Glass in the content layer."** Use standard materials for content-layer elements such as app
  backgrounds. (Exception: transient interactive elements in the content layer, such as a slider knob while dragging.)
- **"Use Liquid Glass effects sparingly."** "Overusing this material in multiple custom controls can provide a subpar
  user experience by distracting from that content. Limit these effects to the most important functional elements."
- Two variants:
  - **Regular**: "blurs and adjusts the luminosity of background content to maintain legibility". Use it for
    components with a lot of text (alerts, sidebars, popovers). Most system components use it.
  - **Clear**: "highly translucent … for components that float above media backgrounds — such as photos and videos".
    If the content underneath is bright, "consider adding a dark dimming layer of **35% opacity**".
- Adopting Liquid Glass: "Reduce your use of custom backgrounds in controls and navigation elements"; "Test your
  interface with a variety of display and accessibility settings … accessibility settings that **reduce transparency or
  motion** … can remove or modify" the effect.
- Controls "adopt rounder forms" (the hardware's shape informs control curvature); slider and toggle knobs turn into glass while dragged.

## Liquid Glass color (HIG Color)
- "By default, Liquid Glass has **no inherent color**, and instead takes on colors from the content directly behind it."
- "Apply color sparingly … reserve it for elements that truly benefit from emphasis, such as status indicators or
  primary actions. To emphasize primary actions, **apply color to the background rather than to symbols or text**."
- Small bars adapt between light and dark depending on what's underneath; symbols and text go monochrome.
- With colorful backgrounds, "prefer a monochromatic appearance for toolbars".

## Standard materials
- Choose by "semantic meaning and recommended usage", not by the color they appear to add.
- "Thicker materials, which are more opaque, can provide better contrast for text"; "thinner materials … help people
  retain their context".
- iOS has four: ultra-thin, thin, regular (default), thick. Use vibrant label colors on them; avoid the lowest-contrast
  (quaternary) labels on thin materials.

## Applying it to the Pixel-Art Maker (web)
| Layer | Treatment |
|---|---|
| Top bar, bottom control dock (sprite size, palette size, Generate) | `--glass-regular` (the only "Liquid Glass" surfaces) |
| Floating zoom/download pill **over the sprite preview** | `--glass-clear` + 35% dim layer when the art is bright |
| Gallery cards, settings sheet body, page background | standard (opaque or thick) material, **no** glass |
| Sprite canvas itself | never behind glass at rest; color-accurate, no filter |

The primary action (Generate) gets an accent-tinted glass **background** with a white label.
