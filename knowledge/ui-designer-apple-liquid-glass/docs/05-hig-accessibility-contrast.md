# Apple HIG: Accessibility (visual rules for Sable)

**Source:** Apple HIG, *Accessibility*: https://developer.apple.com/design/human-interface-guidelines/accessibility
(retrieved 2026-12-10; the page's change log notes it was expanded and refined in March 2025).

## Contrast minimums (HIG table, which follows WCAG)
| Text size | Weight | Minimum contrast |
|---|---|---|
| up to 17 pt | all | **4.5:1** |
| 18 pt | all | 3:1 |
| all | bold | 3:1 |
- "If your app doesn't provide this minimum contrast by default, ensure it at least provides a higher contrast color
  scheme when the system setting **Increase Contrast** is turned on." Check both light and dark.
- "**Convey information with more than color alone**" (red-green and blue-orange are hard pairs). Add shapes, icons or text.
- "Use recommended defaults for custom type sizes."
- Control sizes: iOS/iPadOS default 44×44 pt (minimum 28×28); macOS 28×28 (minimum 20×20).
- "Be cautious with fast-moving and blinking animations … people … can turn on the **Reduce Motion** setting."
- Describe the interface for VoiceOver.

## Rules for glass in this app
1. Text on glass is measured against the **worst-case backdrop** (pure white and pure black content behind it), not the
   average. `examples/03-contrast-check.mjs` composites the glass tint over both and checks ≥ 4.5:1.
2. When `prefers-reduced-transparency: reduce` or `prefers-contrast: more` applies, glass becomes opaque.
3. The selected segment is shown by fill **and** a checkmark or bold weight, not by color alone.
