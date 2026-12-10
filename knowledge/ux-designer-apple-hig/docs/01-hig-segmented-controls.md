# Apple HIG: Segmented controls (sprite width 32/64/128, palette 8/12/16)

**Source:** Apple HIG, *Segmented controls*: https://developer.apple.com/design/human-interface-guidelines/segmented-controls
(retrieved 2026-12-10). Web semantics: MDN *ARIA radiogroup role*: https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/radiogroup_role

## HIG rules
- "A linear set of two or more segments, each of which functions as a button." Segments are usually **equal width**.
- "Offers a single choice from among a set of options" (in macOS it can also be multiple choice).
- "Use a segmented control to provide **closely related choices that affect an object, state, or view**."
- "Keep control types consistent": don't mix action segments with selection segments.
- "**Limit the number of segments** … no more than about five to seven segments in a wide interface and no more than
  about five segments on iPhone."
- "Prefer using either text or images — not a mix of both." Use content of similar size in each segment.
- "**Use nouns or noun phrases** for segment labels … title-style capitalization. A segmented control that displays text
  labels doesn't need introductory text."

## Web semantics (MDN radiogroup)
- "It is recommended to create radio groups by using **same-named HTML input radio buttons**." Custom ARIA radios
  "can and should act like native HTML radio input buttons".
- A group should have an accessible name (visible label via `aria-labelledby`, or `aria-label`). With native inputs:
  `<fieldset><legend>Sprite width</legend>…`.
- Only one radio is checked; once one is checked, you generally can't return to none checked. That fits us: always have a default.
- Keyboard (native radios): Tab enters the group at the checked radio; arrow keys move **and select**.

## Our two controls
| Control | Segments | Default | Label (group name) | Helper text (optional, below) |
|---|---|---|---|---|
| Sprite width | 32 · 64 · 128 | 64 | "Sprite Width" | "Pixels across. Smaller = chunkier." |
| Palette | 8 · 12 · 16 | 12 | "Colors" | "Number of colors in the sprite." |
- 3 segments each: within the HIG limit, equal width, numbers only (no mixing with icons).
- Changing a segment **after** a sprite exists re-runs the generation automatically (debounced 250 ms), so the change
  shows its effect directly. A "Generate" press is needed only for the first run.
