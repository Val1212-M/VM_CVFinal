# Apple HIG: Color and Dark Mode

**Sources**
- Apple HIG, *Color*: https://developer.apple.com/design/human-interface-guidelines/color
- Apple HIG, *Dark Mode*: https://developer.apple.com/design/human-interface-guidelines/dark-mode

Retrieved 2026-12-10.

## Color (HIG best practices)
- "**Avoid using the same color to mean different things.**" If the accent marks interactivity, don't use it for
  non-interactive text.
- "Make sure all your app's colors work well in **light, dark, and increased contrast** contexts."
- Test under different lighting conditions and on different devices (True Tone shifts the white point).
- Inclusive color: insufficient contrast makes text blend into the background, and some color-blind people can't
  tell certain pairs apart.

## Dark Mode (HIG)
- People "generally expect all apps and games to respect their preference".
- "**Avoid offering an app-specific appearance setting.**" Follow the system (`prefers-color-scheme`).
- Test with **Increase Contrast** and **Reduce Transparency** on, separately and together.
- Dark palette = "dimmer background colors and brighter foreground colors", and **not simple inversions**.
- "Embrace colors that adapt to the current appearance" (semantic colors).
- "At a minimum, make sure the contrast ratio between colors is **no lower than 4.5:1**. For custom foreground and
  background colors, strive for a contrast ratio of **7:1**, especially in small text."
- "**Soften the color of white backgrounds**" in images shown in Dark Mode, so they don't glow.

## Applying it
- Tokens in `styles/tokens.css` define every color twice (light and dark) as semantic names (`--label`,
  `--label-secondary`, `--bg`, `--surface`, `--accent`, `--separator`). Components never use raw hex values.
- **Sprite colors are never re-tinted** by the theme. Palette swatches show the exact k-means colors, with the hex code
  as text, because color alone must not carry meaning.
- Show the sprite on a neutral checkerboard or mid-gray stage in both modes, so dark sprites stay visible in Dark Mode.
- Contrast is checked by `examples/03-contrast-check.mjs` (WCAG formula).
