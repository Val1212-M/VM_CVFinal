# Apple HIG: Privacy (camera permission, on-device processing)

**Source:** Apple HIG, *Privacy*: https://developer.apple.com/design/human-interface-guidelines/privacy (retrieved 2026-12-10).
Web API facts: MDN `getUserMedia()`: https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia

## HIG rules
- Permission is needed for "device capabilities like camera and microphone".
- "**Request permission only when your app clearly needs access** … wait to request permission until people actually use
  an app feature that requires it."
- "Write copy that clearly describes how your app uses the ability" (a purpose string: a brief, complete sentence).
- Pre-alert screens: "Ideally, the current context helps people understand why you're requesting their permission";
  a custom screen may precede the system prompt only if it is essential.

## Web facts that shape the flow (MDN getUserMedia)
- Only in **secure contexts** (HTTPS or localhost). Netlify serves HTTPS.
- Rejects with `NotAllowedError` (user or policy denied) or `NotFoundError` (no camera).
- "It's possible for the returned promise to **neither resolve nor reject**, as the user is not required to make a
  choice at all." So never block the UI waiting for it.

## Our camera flow
1. Default view offers **Upload Photo** (no permission needed). The camera is a secondary button, "Take Photo".
2. Pressing "Take Photo" opens the camera panel, with the line "Your photo stays on this device." Only then does it call `getUserMedia`.
3. While the prompt is open: "Allow camera access in your browser to take a photo." plus "Upload a photo instead".
4. Denied: "Camera access is off. You can turn it on in your browser's site settings, or upload a photo instead."
5. Capture → freeze frame → "Use Photo" / "Retake". Tracks stop as soon as the panel closes.
6. Privacy promise (About sheet + README): processing and storage happen **on this device**; nothing is uploaded.
