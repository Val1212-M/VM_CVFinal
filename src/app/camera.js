// Webcam capture (owner: Milo). getUserMedia only after a click; tracks always stopped.
// MDN: https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia
let stream = null;

export async function startCamera(video) {
  if (!navigator.mediaDevices?.getUserMedia) {
    const e = new Error('No camera API'); e.name = 'NotFoundError'; throw e;
  }
  stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  video.srcObject = stream;
  await video.play();
}

export function stopCamera(video) {
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  if (video) video.srcObject = null;
}

/** Grab the current frame as an ImageBitmap. */
export async function captureFrame(video) {
  if (!video.videoWidth) throw new Error('Camera is not ready yet');
  return createImageBitmap(video);
}

document.addEventListener('visibilitychange', () => { if (document.hidden && stream) stopCamera(document.querySelector('.camera-video')); });
