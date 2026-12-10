# Style: Google developer documentation style guide

**Sources (retrieved 2026-12-10)**
- *Highlights*: https://developers.google.com/style/highlights
- *Cross-references and linking*: https://developers.google.com/style/cross-references

## Highlights we apply
- "Be conversational and friendly without being frivolous." "Don't pre-announce anything."
- "Use second person: 'you' rather than 'we.'" "Use active voice." "Put conditions before instructions, not after."
- "Use sentence case for document titles and section headings." Numbered lists for sequences, bulleted lists for most
  others. Serial commas. Code in code font. **UI elements in bold.** Unambiguous dates (2026-12-10 or 10 December 2026).
- "Provide alt text."

## Link text
- "Write link text that makes sense without the surrounding text. Don't use phrases such as *this document*, *this
  article*, or *click here*."
- Use either the exact page title or a descriptive phrase.
- "In general, don't use a URL as link text."
- Include the long form and the abbreviation together in the link text: "[Content Security Policy (CSP)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP)".

## For this project
- Steps: "If the camera doesn't start, choose **Upload Photo** instead." (condition first, UI in bold).
- Citations in the report: link text = the source's page title, plus the site: "[Image Processing → Smoothing Images
  (OpenCV)](https://docs.opencv.org/4.13.0/dd/d6a/tutorial_js_filtering.html)".
- `examples/check-links.mjs` flags "click here", "this page", "here" and bare URLs used as link text.
