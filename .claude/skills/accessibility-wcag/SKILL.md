---
name: accessibility-wcag
description: "Accessibility requirements (WCAG 2.2 AA) for the Pixel-Art Maker: contrast over glass, keyboard and focus, labels and roles for segmented controls and swatches, live regions for processing status, alt text for sprites, reduced motion and transparency. Use when designing, building or testing UI."
---

# Accessibility (WCAG 2.2 AA)

- **Contrast:** text ≥ 4.5:1 (large text ≥ 3:1), UI components and focus indicators ≥ 3:1, measured on the
  worst-case background behind glass.
- **Keyboard:** everything is operable by keyboard in a logical order. Segmented controls use a
  `role="radiogroup"` with arrow keys. Swatches are buttons. The gallery grid uses roving tabindex or plain tab order.
- **Focus:** always visible (`:focus-visible`), not hidden by glass layers.
- **Labels:** every control has an accessible name. The file input has a visible label. The camera button explains the permission.
- **Status:** `aria-live="polite"` region announces "Loading image engine…", "Generating…", "Done: 64 by 48
  sprite, 12 colors", and errors (`role="alert"` for failures).
- **Images:** the sprite has alt text such as "Pixel-art sprite, 64 by 48, 12 colors". Swatches announce the hex value and
  share ("#1A2B3C, 18 percent"). Never rely on color alone.
- **Motion and transparency:** honor `prefers-reduced-motion`, `prefers-reduced-transparency`, `prefers-contrast`.
- **Zoom:** usable at 200% zoom and 320 px width with no horizontal scroll (the preview may scroll inside its frame).
- **Testing:** keyboard-only pass, screen reader smoke (VoiceOver/NVDA), and axe-core with no serious or critical issues.

---
_Preloaded by: `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig`, `web-app-engineer`, `qa-test-engineer`._
