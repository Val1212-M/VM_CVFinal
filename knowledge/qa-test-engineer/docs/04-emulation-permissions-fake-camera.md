# Playwright: emulation, permissions and a fake camera

**Sources (retrieved 2026-12-10)**
- Playwright Docs, *Emulation*: https://playwright.dev/docs/emulation
- WebRTC project, *Testing WebRTC applications* (Chrome flags): https://webrtc.org/getting-started/testing

## Emulation facts
- `colorScheme`: `'light'`, `'dark'`, `'no-preference'`. Change it per page with `page.emulateMedia({ colorScheme })`.
- "The `reducedMotion`, `forcedColors` and `contrast` options emulate the `prefers-reduced-motion`, `forced-colors` and
  `prefers-contrast` media features." Values: `'reduce'`/`'no-preference'`, `'active'`/`'none'`, `'more'`/`'no-preference'`.
- `viewport`, `deviceScaleFactor`, and the `devices[...]` registry (`devices['iPhone 13']`). Define `viewport` *after*
  spreading a device.
- `offline: true` affects navigations, `fetch()`, XHR and WebSockets: useful to prove the app works offline once loaded.
- Permissions: `permissions: [...]` in the context, or `context.grantPermissions([...], { origin })`, and
  `context.clearPermissions()` to revoke all.

## Fake camera (Chromium)
- The WebRTC docs list `--use-fake-ui-for-media-stream` ("Provide fake media streams. Useful when running on CI servers")
  and `--use-file-for-fake-video-capture=<filename>`.
- Our runs also use `--use-fake-device-for-media-stream` (a synthetic camera device). With both flags and
  `permissions: ['camera']`, `getUserMedia` gives a live 1280×720 track in headless Chromium (observed in
  `knowledge/web-app-engineer/examples`).
- To test denial, launch without the fake UI flag and without the permission, or serve `Permissions-Policy: camera=()`
  (→ `NotAllowedError`, observed in `knowledge/security-privacy-reviewer/examples`).

## Project matrix
| Run | Settings |
|---|---|
| Default | Desktop Chrome, light |
| Dark | `colorScheme: 'dark'` (screenshots for Sable) |
| Accessibility | `reducedMotion: 'reduce'`, `contrast: 'more'`, keyboard-only flow |
| Phone | `devices['iPhone 13']` with Chromium (layout only) |
