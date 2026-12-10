# Apple HIG: Progress indicators and Loading (OpenCV boot, processing)

**Sources**
- Apple HIG, *Progress indicators*: https://developer.apple.com/design/human-interface-guidelines/progress-indicators
- Apple HIG, *Loading*: https://developer.apple.com/design/human-interface-guidelines/loading

Retrieved 2026-12-10.

## Progress indicators (HIG)
- They "let people know that your app isn't stalled". They are transient.
- **Determinate** (known duration) vs **indeterminate** (activity indicator / spinner).
- "When possible, use a determinate progress indicator." Be accurate: don't show "90 percent completion in five
  seconds and the last 10 percent in 5 minutes".
- "Keep progress indicators moving … If a process stalls for some reason, provide feedback that helps people understand
  the problem and what they can do about it."
- "Don't switch from the circular style to the bar style."
- "Display a description that provides additional context … **Avoid vague terms like loading** or authenticating."
- "Display a progress indicator in a consistent location."
- "When it's feasible, **let people halt processing** … include a Cancel button."

## Loading (HIG)
- "The best content-loading experience finishes before people become aware of it."
- "**Show something as soon as possible.**" Use placeholders instead of a blank screen.
- "Let people do other things in your app or game while they wait for content to load."
- If it is unavoidably long, give people something useful to look at (tips).

## Applying it
| Situation | Pattern | Copy |
|---|---|---|
| OpenCV.js (≈10 MB) downloading and compiling at first visit | The page renders immediately. The upload area and gallery work. Generate is disabled, with an inline determinate bar while bytes download (fetch progress), then an indeterminate bar while compiling. | "Preparing the pixel engine… 6.2 of 9.8 MB" → "Almost ready…" |
| Boot timeout (30 s) | Replace the bar with an inline error and a Retry button | "The pixel engine didn't load. Check your connection and try again." |
| Processing a photo (usually < 1 s) | Spinner on the Generate button after 300 ms (none for fast runs), Cancel available | "Making pixel art…" |
| Watchdog fired (20 s) | Worker restarted; message with a suggestion | "That took too long, so it was stopped. Try a smaller sprite or fewer colors." |
The gallery loads from IndexedDB while OpenCV boots (the HIG says to let people do other things).
