# Apple HIG: Accessibility for interactions (with WCAG/ARIA web mapping)

**Sources**
- Apple HIG, *Accessibility*: https://developer.apple.com/design/human-interface-guidelines/accessibility
- MDN, *ARIA live regions*: https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions
- MDN, *ARIA radiogroup role*: https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/radiogroup_role
- MDN, `prefers-reduced-motion`: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion

Retrieved 2026-12-10.

## HIG
- "**Offer sufficiently sized controls**": iOS default 44×44 pt (minimum 28×28).
- "**Convey information with more than color alone.**"
- "Describe your app's interface and content for VoiceOver."
- "Support mobility-related assistive technologies" (Full Keyboard Access, Switch Control …).
- "Be cautious with fast-moving and blinking animations" and honor Reduce Motion.

## Web mapping for every interactive element
| Element | Semantics | Keyboard | Announced |
|---|---|---|---|
| Upload | `<input type=file accept="image/*">` inside a labelled drop zone | Enter/Space opens the picker | "Upload Photo, button" |
| Sprite Width / Colors | `fieldset` + `legend` + radio inputs | Tab enters, arrows change | "Sprite Width, 64, radio, 2 of 3" |
| Generate | `<button>` | Enter/Space | status via polite live region: "Making pixel art…", then "Pixel art ready, 64 by 48, 12 colors." |
| Palette swatch | `<li>` with visible hex text; `aria-label="Color 3 of 12, #3A7BD5, 18 percent"` | not focusable unless copyable | — |
| Sprite preview | `<img alt="Pixel-art sprite, 64 by 48 pixels, 12 colors">` | — | — |
| Gallery card | `<article>` with a heading; actions are real buttons | Tab through actions; Delete shows the Undo toast | "Sprite deleted. Undo, button" |
| Errors | `role="alert"` region near the control | focus stays put | read immediately |

- Live regions exist in the HTML from page load (empty), per MDN.
- With Reduce Motion, card insert and remove animations become fades or nothing.
