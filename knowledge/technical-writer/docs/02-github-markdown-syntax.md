# GitHub Flavored Markdown we rely on

**Source:** GitHub Docs, *Basic writing and formatting syntax*:
https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax
(retrieved 2026-12-10)

## Section links (anchors)
Rules GitHub uses to make a heading's anchor:
- Letters are converted to lower case.
- Spaces become hyphens (`-`). "Any other whitespace or punctuation characters are removed."
- Leading and trailing whitespace is removed, and markup is removed (`_italics_` → `italics`).
- A duplicate anchor gets `-1`, `-2`, … appended.
So `## Camera won't start` → `#camera-wont-start`. `examples/check-links.mjs` implements these rules.

## Relative links and images
- Paths are relative to the current file. A leading `/` means relative to the repository root, and `./` and `../` work.
- Images: `![alt text](path)`. "Alt text is a short text equivalent of the information in the image." For images in the
  repo, "use relative links instead of absolute links".

## Alerts
- Five types: `> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, `> [!CAUTION]`.
- "Use alerts only when they are crucial for user success and limit them to one or two per article", never consecutive,
  and never nested.
- We use `[!NOTE]` for the privacy promise and `[!WARNING]` for "clearing site data deletes your gallery".
