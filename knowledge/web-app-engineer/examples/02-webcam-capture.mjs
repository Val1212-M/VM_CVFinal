// Example 2: take ONE photo from the webcam. Ask only after a click, show a live preview (mirrored with CSS only),
// grab an un-mirrored frame, and always stop the tracks so the camera light turns off.
const MESSAGES = {
  NotAllowedError: 'Camera access is off. Allow it in your browser settings, or upload a photo instead.',
  NotFoundError: 'No camera found. Upload a photo instead.',
  NotReadableError: 'The camera is in use by another app.',
  OverconstrainedError: "This camera can't provide a usable picture. Upload a photo instead.",
};
export const cameraMessage = (err) => MESSAGES[err?.name] ?? "The camera couldn't start. Upload a photo instead.";

export async function startPreview(video) {
  if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no getUserMedia'), { name: 'NotFoundError' });
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  video.srcObject = stream; video.muted = true; video.playsInline = true;
  await video.play();
  return stream;
}

export function grabFrame(video) {
  const c = new OffscreenCanvas(video.videoWidth, video.videoHeight);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(video, 0, 0);                                  // not mirrored: the sprite matches the real scene
  return ctx.getImageData(0, 0, c.width, c.height);
}

export function stopPreview(video, stream) {
  stream?.getTracks().forEach((t) => t.stop());
  video.srcObject = null;
}
