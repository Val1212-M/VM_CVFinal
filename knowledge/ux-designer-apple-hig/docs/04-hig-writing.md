# Apple HIG: Writing (microcopy)

**Source:** Apple HIG, *Writing*: https://developer.apple.com/design/human-interface-guidelines/writing (retrieved 2026-12-10).

## HIG rules
- "Determine your app's voice", then "**match your tone to the context**" (serious for errors, light for success).
- "**Be clear.** … If you can use fewer words, do so. When in doubt, read your writing out loud."
- "**Write for everyone** … simple, plain language … avoiding jargon and gendered terminology."
- "Consider each screen's purpose … put the most important information first."
- "**Be action oriented** … When labeling buttons and links, it's almost always best to use a verb … avoid the
  temptation to be too cute or clever."
- "Build language patterns": consistency builds familiarity.
- "Adopt capitalization rules … apply them consistently" (title case is more formal, sentence case more casual).
- "Use possessive pronouns sparingly": "Favorites" over "Your Favorites".
- Describe gestures correctly per device ("click" vs "tap").

## Our voice and glossary
Voice: friendly, plain, crafty. Never mention "k-means", "OpenCV" or "WebAssembly" in the main UI (the About sheet may).

| Use | Not |
|---|---|
| Photo | image file, input |
| Sprite | output, result matrix |
| Colors | palette size, K, clusters |
| Sprite Width | resolution, dsize |
| Gallery | database, IndexedDB |
| Make Pixel Art (first run), Generate (button) | Process, Run |
| Download PNG | Export bitmap |

Buttons are verbs in title case ("Take Photo", "Download PNG", "Delete All"). Messages are sentences in sentence case
with a period. Errors say what happened plus what to do next. The checker in `examples/03-copy-lint.mjs` enforces
the glossary on a copy deck.
