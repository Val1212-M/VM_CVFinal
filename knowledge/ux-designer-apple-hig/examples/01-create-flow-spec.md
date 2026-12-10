# Example 1: Create-flow spec (what a good Wren deliverable looks like)

Basis: HIG Loading ("show something as soon as possible"), Progress indicators (determinate when possible, no vague
"loading", allow Cancel), Feedback/Alerts (passive status, alerts only for irreversible actions), Privacy (ask for the
camera only on use), Segmented controls (≤ 5 segments, noun labels). The executable version of this table is
`02-create-flow.mjs`.

| State | What the user sees | Primary action | Other actions | Announced (polite live region) |
|---|---|---|---|---|
| `empty` | Drop zone "Drop a photo here" · Upload Photo · Take Photo · gallery below | Upload Photo | Take Photo | — |
| `engineLoading` (overlays any state until ready) | Inline bar under Generate: "Preparing the pixel engine… 6.2 of 9.8 MB" | (Generate disabled) | everything else works | "Preparing the pixel engine." |
| `cameraAsking` | Panel: "Allow camera access in your browser to take a photo." | — | Upload a photo instead · Close | — |
| `cameraLive` | Mirrored preview · "Your photo stays on this device." | Take Photo | Close | — |
| `photoReady` | Photo thumbnail · Sprite Width 32/64/128 · Colors 8/12/16 | Make Pixel Art | Change Photo | "Photo ready." |
| `processing` | Spinner in the button after 300 ms: "Making pixel art…" | — | Cancel | "Making pixel art." |
| `result` | Sprite (pixelated), palette swatches with hex codes, size label | Download PNG | Save to Gallery · change segments (re-runs) | "Pixel art ready, 64 by 48, 12 colors." |
| `error` | Inline `role=alert` near Generate, plain cause + next step | Try Again | Change Photo | (alert) |

Rules that apply in every state:
- Never an alert at startup. Never block on the camera prompt (it may never resolve).
- Changing a segment in `result` re-runs the generation. The previous sprite stays visible until the new one replaces it (no flash of empty).
- Cancel returns to `photoReady` with the settings kept.
- Errors are recoverable: every error state offers a next step.
