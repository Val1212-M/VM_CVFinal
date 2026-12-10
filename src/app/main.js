// App boot and wiring (owner: Milo, web-app-engineer).
// Consumes: worker-protocol v1 (CvClient), db-schema v1 (db.js), pipeline-output v1, design-tokens v1, docs/design/ux-flow.md.
import { CvClient } from '../worker/cv-client.js';
import * as db from '../db/db.js';
import { byTest, $, COPY, segmented, drawPixelated, drawSmooth, renderPalette, confirmDialog, initConfirm } from './ui.js';
import { loadFile, fromBitmap, PhotoError } from './photo.js';
import { startCamera, stopCamera, captureFrame } from './camera.js';
import { imageDataToPng, upscalePng, fileName, downloadBlob } from './download.js';
import { renderGallery } from './gallery.js';

const APP_VERSION = '1.0.0';
const DEFAULTS = { spriteWidth: 64, paletteSize: 12, smoothing: 'median' };

const state = {
  settings: { ...DEFAULTS },
  photo: null,          // { imageData, bitmap, blob, name, source }
  current: null,        // { record-like: w, h, scale, palette, spriteBlob, k }
  busy: false,
  engine: 'loading',
  dbOk: true,
};

const el = {
  engine: byTest('engine'), engineText: byTest('engine-text'), engineRetry: byTest('engine-retry'),
  file: byTest('file-input'), drop: byTest('dropzone'),
  camOpen: byTest('camera-open'), cam: byTest('camera'), camVideo: $('.camera-video'),
  camCapture: byTest('camera-capture'), camClose: byTest('camera-close'),
  photo: byTest('photo'), photoThumb: byTest('photo-thumb'), photoName: byTest('photo-name'), photoSize: byTest('photo-size'),
  generate: byTest('generate'), generateLabel: $('[data-testid="generate"] .btn-label'), cancel: byTest('cancel'),
  status: byTest('status'), error: byTest('error'),
  result: byTest('result'), compare: byTest('compare'), before: byTest('before-canvas'), after: byTest('after-canvas'),
  sliderRow: byTest('slider-row'), slider: byTest('compare-slider'), meta: byTest('result-meta'), palette: byTest('palette'),
  download: byTest('download'), downloadBig: byTest('download-big'),
  gallery: byTest('gallery'), galleryEmpty: byTest('gallery-empty'), storage: byTest('storage'), reset: byTest('reset'),
};

// ---------- status ----------
function setStatus(text) { el.status.textContent = text; }
function showError(text) { el.error.textContent = text; el.error.hidden = !text; }
function clearError() { showError(''); }

function refreshControls() {
  el.generate.disabled = !state.photo || state.engine !== 'ready' || state.busy;
  el.generate.classList.toggle('is-busy', state.busy);
  el.generateLabel.textContent = state.busy ? COPY.working : (state.current ? 'Make Again' : 'Make Pixel Art');
  el.cancel.hidden = !state.busy;
  document.body.dataset.busy = String(state.busy);
}

// ---------- engine (Web Worker + OpenCV.js) ----------
const cv = new CvClient('/src/worker/cv-worker.js');
cv.addEventListener('state', (e) => {
  const { state: s, version } = e.detail;
  state.engine = s;
  el.engine.dataset.state = s;
  el.engineRetry.hidden = s !== 'fatal';
  if (s === 'loading') el.engineText.textContent = COPY.engineLoading;
  if (s === 'ready') { el.engineText.textContent = COPY.engineReady; el.engine.title = `OpenCV.js ${version}`; }
  if (s === 'fatal') { el.engineText.textContent = COPY.engineFailed; showError(COPY.errEngine); }
  refreshControls();
});
el.engineRetry.addEventListener('click', () => { clearError(); cv.retry().catch(() => {}); });

// ---------- settings ----------
const controls = {};
for (const group of document.querySelectorAll('.segmented[data-setting]')) {
  const key = group.dataset.setting;
  controls[key] = segmented(group, (v) => {
    state.settings[key] = key === 'smoothing' ? v : Number(v);
    if (state.dbOk) db.putSettings(state.settings).catch(() => {});
  });
}
function applySettings(s) {
  for (const k of Object.keys(DEFAULTS)) {
    const v = s?.[k];
    const ok = { spriteWidth: [32, 64, 128], paletteSize: [8, 12, 16], smoothing: ['none', 'median', 'bilateral'] }[k].includes(v);
    state.settings[k] = ok ? v : DEFAULTS[k];
    controls[k].set(state.settings[k]);
  }
}
applySettings(DEFAULTS);

// view toggle (side by side / slider)
const view = segmented($('[data-view]'), (v) => setView(v));
function setView(v) {
  el.compare.dataset.mode = v;
  el.sliderRow.hidden = v !== 'slider';
  view.set(v);
}
setView('side');
el.slider.addEventListener('input', () => el.compare.style.setProperty('--split', `${el.slider.value}%`));
el.compare.style.setProperty('--split', '50%');

// ---------- photo input ----------
async function usePhoto(photoPromise) {
  clearError();
  try {
    const photo = await photoPromise;
    state.photo?.bitmap?.close?.();
    state.photo = photo;
    el.photo.hidden = false;
    if (el.photoThumb.src) URL.revokeObjectURL(el.photoThumb.src);
    el.photoThumb.src = URL.createObjectURL(photo.blob);
    el.photoName.textContent = photo.name;
    el.photoSize.textContent = `${photo.imageData.width} × ${photo.imageData.height} px`;
    setStatus(state.engine === 'ready' ? COPY.photoReady : `${COPY.photoReady} ${COPY.engineLoading}`);
  } catch (err) {
    showError(err instanceof PhotoError ? err.message : "This photo couldn't be opened. It may be damaged.");
    setStatus(COPY.start);
  }
  refreshControls();
}

el.file.addEventListener('change', () => {
  const f = el.file.files?.[0];
  if (f) usePhoto(loadFile(f));
  el.file.value = '';
});
for (const ev of ['dragenter', 'dragover']) el.drop.addEventListener(ev, (e) => { e.preventDefault(); el.drop.classList.add('is-over'); });
for (const ev of ['dragleave', 'drop']) el.drop.addEventListener(ev, () => el.drop.classList.remove('is-over'));
el.drop.addEventListener('drop', (e) => {
  e.preventDefault();
  const f = e.dataTransfer?.files?.[0];
  if (f) usePhoto(loadFile(f));
});

// ---------- camera ----------
el.camOpen.addEventListener('click', async () => {
  clearError();
  el.cam.hidden = false;
  try {
    await startCamera(el.camVideo);
    el.camCapture.focus();
  } catch (err) {
    el.cam.hidden = true;
    stopCamera(el.camVideo);
    showError(err.name === 'NotAllowedError' || err.name === 'SecurityError' ? COPY.errCameraDenied
      : err.name === 'NotFoundError' || err.name === 'OverconstrainedError' ? COPY.errCameraMissing : COPY.errCamera);
  }
});
el.camClose.addEventListener('click', () => { stopCamera(el.camVideo); el.cam.hidden = true; el.camOpen.focus(); });
el.camCapture.addEventListener('click', async () => {
  try {
    const frame = await captureFrame(el.camVideo);
    stopCamera(el.camVideo); el.cam.hidden = true;
    await usePhoto(fromBitmap(frame, 'Webcam photo', 'webcam'));
  } catch (err) { showError(COPY.errCamera); }
});

// ---------- generate ----------
async function generate() {
  if (!state.photo || state.busy || state.engine !== 'ready') return;
  clearError();
  state.busy = true; refreshControls();
  setStatus(COPY.working);
  const { imageData } = state.photo;
  const copy = new ImageData(new Uint8ClampedArray(imageData.data), imageData.width, imageData.height); // buffer is transferred
  const settings = { ...state.settings, scale: Math.max(1, Math.floor(512 / state.settings.spriteWidth)) };
  try {
    const r = await cv.pixelate(copy, settings);
    const spriteBlob = await imageDataToPng(r.sprite);
    const k = r.palette.length;
    state.current = { w: r.w, h: r.h, scale: r.scale, palette: r.palette, spriteBlob, k, name: state.photo.name };
    showResult({ preview: r.preview, w: r.w, h: r.h, scale: r.scale, palette: r.palette, ms: r.ms, beforeBitmap: state.photo.bitmap });
    setStatus(COPY.done(r.w, r.h, k));
    if (state.dbOk) {
      try {
        await db.saveSprite({
          id: crypto.randomUUID(), createdAt: Date.now(),
          name: `${state.photo.name} · ${r.w}px`, source: state.photo.source,
          original: state.photo.blob, sprite: spriteBlob,
          width: r.w, height: r.h, scale: r.scale, palette: r.palette,
          settings: r.settings || { spriteWidth: settings.spriteWidth, paletteSize: settings.paletteSize, smoothing: settings.smoothing },
          stats: { compactness: r.compactness, ms: r.ms }, appVersion: APP_VERSION,
        });
        setStatus(`${COPY.done(r.w, r.h, k)} ${COPY.saved}`);
        await refreshGallery();
      } catch (err) {
        showError(db.isQuotaError(err) ? COPY.errQuota : `${COPY.errDbUnavailable}`);
      }
    }
  } catch (err) {
    if (err.code === 'cancelled') setStatus(COPY.cancelled);
    else if (err.code === 'timeout') { showError(COPY.errTimeout); setStatus(COPY.photoReady); }
    else { showError(err.code === 'engine' ? COPY.errEngine : COPY.errJob); setStatus(COPY.photoReady); console.error(err); }
    if (state.dbOk) db.addHistory({ action: 'error', code: err.code || 'unknown' }).catch(() => {});
  } finally {
    state.busy = false; refreshControls();
  }
}
el.generate.addEventListener('click', generate);
el.cancel.addEventListener('click', () => { cv.cancel(); });

function showResult({ preview, w, h, scale, palette, ms, beforeBitmap }) {
  el.result.hidden = false;
  drawPixelated(el.after, preview, w, h, scale);
  if (beforeBitmap) drawSmooth(el.before, beforeBitmap, w * scale, h * scale);
  el.meta.textContent = `${w} × ${h} px · ${palette.length} colors${ms !== undefined ? ` · ${ms} ms` : ''}`;
  renderPalette(el.palette, palette);
}

// ---------- downloads ----------
el.download.addEventListener('click', () => {
  const c = state.current; if (!c) return;
  downloadBlob(c.spriteBlob, fileName({ w: c.w, h: c.h, k: c.k }));
  if (state.dbOk) db.addHistory({ action: 'download', size: 'native' }).catch(() => {});
});
el.downloadBig.addEventListener('click', async () => {
  const c = state.current; if (!c) return;
  downloadBlob(await upscalePng(c.spriteBlob, 8), fileName({ w: c.w, h: c.h, k: c.k, factor: 8 }));
});

// ---------- gallery ----------
async function openRecord(s) {
  const spriteBmp = await createImageBitmap(s.sprite);
  const beforeBmp = s.original ? await createImageBitmap(s.original) : null;
  state.current = { w: s.width, h: s.height, scale: s.scale, palette: s.palette, spriteBlob: s.sprite, k: s.palette.length, name: s.name };
  showResult({ preview: spriteBmp, w: s.width, h: s.height, scale: s.scale, palette: s.palette, ms: s.stats?.ms, beforeBitmap: beforeBmp });
  spriteBmp.close(); beforeBmp?.close();
  setStatus(`Opened ${s.name}.`);
  refreshControls();
  el.result.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
}

async function refreshGallery() {
  if (!state.dbOk) return;
  const sprites = await db.listSprites();
  renderGallery(el.gallery, el.galleryEmpty, sprites, {
    onOpen: (s) => openRecord(s).catch(() => showError(COPY.errJob)),
    onDownload: (s) => downloadBlob(s.sprite, fileName({ w: s.width, h: s.height, k: s.palette.length, date: new Date(s.createdAt) })),
    onDelete: async (s) => {
      const ok = await confirmDialog({ title: 'Delete this sprite?', body: "This can't be undone.", okLabel: 'Delete' });
      if (!ok) return;
      await db.deleteSprite(s.id);
      setStatus(`Deleted ${s.name}.`);
      await refreshGallery();
    },
  });
  db.storageReport().then((r) => {
    const q = r.quotaMB >= 1024 ? `${Math.round(r.quotaMB / 1024)} GB` : `${r.quotaMB} MB`;
    el.storage.textContent = r.quotaMB ? `${r.usageMB} MB used of ${q} available` : '';
  }).catch(() => {});
}

// ---------- reset ----------
el.reset.addEventListener('click', async () => {
  const ok = await confirmDialog({ title: 'Reset app data?', body: 'This deletes all sprites and settings on this device.', okLabel: 'Reset' });
  if (!ok) return;
  try {
    const { blocked } = await db.resetAppData();
    if (blocked) { showError(COPY.errBlocked); return; }
    location.reload();
  } catch { showError("App data couldn't be reset. Use your browser's Clear site data instead."); }
});

// ---------- DB events ----------
db.onDbEvent('blocked', () => showError(COPY.errBlocked));
db.onDbEvent('versionchange', () => { state.dbOk = false; showError(COPY.versionChanged); });

// ---------- boot ----------
initConfirm();
refreshControls();
(async () => {
  try {
    await db.openDB();
    applySettings(await db.getSettings());
    await refreshGallery();
    db.requestPersistence();
  } catch (err) {
    state.dbOk = false;
    showError(COPY.errDbUnavailable);
    console.warn('IndexedDB unavailable', err);
  }
})();

// Test/diagnostic hook (no data leaves the page): lets QA read the worker heap for the leak test.
window.__pixelArt = { cv, state, db };
