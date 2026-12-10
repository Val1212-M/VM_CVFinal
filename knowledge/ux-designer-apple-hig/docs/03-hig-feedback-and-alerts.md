# Apple HIG: Feedback and Alerts (save, delete, errors)

**Sources**
- Apple HIG, *Feedback*: https://developer.apple.com/design/human-interface-guidelines/feedback
- Apple HIG, *Alerts*: https://developer.apple.com/design/human-interface-guidelines/alerts
- MDN, *ARIA live regions*: https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions

Retrieved 2026-12-10.

## Feedback (HIG)
- Feedback communicates "the current status of something", "the success or failure of an important task", "a warning
  about an action that can have negative consequences", "an opportunity to correct a mistake".
- "Match the significance of the information to the way it's delivered": status is passive, data loss interrupts.
- "**Make sure all feedback is accessible**": combine color, text, sound and haptics.
- "Consider **integrating status feedback** into your interface", near the items it describes.
- "Warn people when they initiate a task that can cause data loss that's **unexpected and irreversible**." Don't warn
  when data loss is the expected result.
- "Show people when a command can't be carried out and help them understand why."

## Alerts (HIG)
- "Use alerts sparingly." "Avoid using an alert merely to provide information."
- "**Avoid displaying alerts for common, undoable actions**, even when they're destructive."
- "**Avoid showing an alert when your app starts.**"
- Content: a title, optional informative text, and up to three buttons. "Be direct, and use a neutral, approachable
  tone … avoid being oblique or accusatory."
- "Write a title that clearly and succinctly describes the situation." Add informative text only if it adds value.

## Live regions (MDN), the web equivalent of passive status feedback
- "Normally, only `aria-live="polite"` is used" (announced when the user is idle). `assertive` is for "time-sensitive/critical"
  messages only.
- "**Establish the live region before updating its content.** Start with an empty live region."
- `role="alert"` is announced even when injected with its content. Reserve it for errors.

## Applying it
| Event | Feedback |
|---|---|
| Sprite saved | Gallery card animates in, plus a polite live region: "Saved to Gallery." No alert. |
| Delete one sprite (common, undoable) | Delete immediately, then a toast "Sprite deleted" with **Undo** (8 s). No alert. |
| "Delete All" (uncommon, irreversible) | Alert: title "Delete all 23 sprites?" · text "This can't be undone." · buttons "Cancel" / "Delete All" (destructive style). |
| Quota exceeded | Inline banner near Save: "Storage is full. Delete some sprites to save new ones." + "Manage Gallery". |
| Camera denied | Inline in the camera panel, with how to re-enable it and an "Upload a photo instead" button. |
| Startup | Never an alert. A first-visit hint lives inside the empty state. |
