---
name: apple-hig-ux
description: "Wren's UX rules for the Pixel-Art Maker, based on Apple Human Interface Guidelines principles: hierarchy and clarity, the core create flow, progressive disclosure, segmented controls for sprite and palette size, feedback for every state, plain-language errors, safe destructive actions, empty states. Use when designing flows, states, copy or reviewing UI behaviour."
---

# HIG-inspired UX for the Pixel-Art Maker

Principles (after Apple's HIG): **hierarchy** (the sprite is the hero), **harmony** (consistent controls),
**consistency** (familiar platform patterns), plus clarity and deference: the UI recedes, the art leads.

## Core flow (≤ 3 decisions)
1. **Source:** "Choose Photo" (primary) or "Use Camera" (secondary). Drag-and-drop and paste also work.
2. **Settings:** two segmented controls: *Sprite size* 32 · 64 · 128, *Colors* 8 · 12 · 16. The defaults (64, 12)
   are preselected. Smoothing lives under "More options" (progressive disclosure).
3. **Generate:** results appear in place (no navigation). Changing a setting regenerates automatically (debounced),
   with an "Auto-update" switch for slow devices.
4. **Result:** large preview + palette swatches (hex on hover/focus, tap to copy) + **Download PNG** (primary) +
   "Saved to Gallery" confirmation (auto-save, undoable).

## States every screen must design
| State | Treatment |
|---|---|
| First visit / empty gallery | friendly illustration + one clear action |
| Loading engine (first load, 8–10 MB) | non-blocking progress; source picker usable; Generate disabled with reason |
| Processing | inline progress on the preview, Cancel available; no full-screen blockers |
| Success | preview, palette, download; subtle haptic-like motion |
| Error | what happened + what to do, in plain words (no codes); keep the user's photo |
| Camera denied / unavailable | explain + offer upload |
| Storage full / blocked upgrade | specific banners from `indexeddb-resilience` with a fix |

## Rules
- Hit targets ≥ 44×44 px. Primary action bottom-right on desktop and thumb-reachable on mobile.
- Destructive actions (delete sprite, delete all) need confirmation or undo. Deleting all requires typed confirmation or a two-step action.
- Copy voice: short, friendly, active ("Choose a photo to start").
- Never lose work silently: results are auto-saved; failures are explained.
- A help sheet links to the troubleshooting steps (doc 05) in simple language.
- Responsive: single column on phones (preview first), two panes on desktop (controls | preview).

Deliverables: `docs/design/ux-flows.md`, `docs/design/ux-states.md`, `docs/design/ux-copy.md`.

---
_Preloaded by: `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig`, `web-app-engineer`, `technical-writer`._
