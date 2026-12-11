// Rendering helpers (owner: Milo, web-app-engineer). No innerHTML with user data anywhere: textContent only.
export const $ = (sel, root = document) => root.querySelector(sel);
export const byTest = (id, root = document) => root.querySelector(`[data-testid="${id}"]`);

export const COPY = {
  start: 'Choose a photo to start.',
  engineLoading: 'Preparing the pixel engine…',
  engineReady: 'Engine ready',
  engineFailed: 'Pixel engine failed to load',
  photoReady: 'Photo ready.',
  working: 'Making your pattern…',
  done: (w, h, k) => `Pattern ready, ${w} by ${h} beads, ${k} colors.`,
  saved: 'Saved to gallery.',
  cancelled: 'Cancelled. Your settings are kept.',
  errEngine: "The pixel engine couldn't load. Check your connection and try again.",
  errJob: 'Something went wrong while making the pattern. Try again.',
  errTimeout: 'That took too long, so it was stopped. Try a smaller board width.',
  errCameraDenied: 'Camera access is off. Allow it in your browser settings, or upload a photo instead.',
  errCameraMissing: 'No camera was found. Upload a photo instead.',
  errCamera: "The camera couldn't start. Upload a photo instead.",
  errQuota: 'Storage is full. Delete some sprites from the gallery and try again.',
  errBlocked: 'Bead Pattern Maker is open in another tab. Close the other tab to finish updating.',
  errDbUnavailable: "The gallery isn't available in this browser mode. You can still make and download patterns.",
  versionChanged: 'Bead Pattern Maker was updated in another tab. Reload this page to keep using the gallery.',
  galleryEmpty: 'Your patterns will appear here.',
  listRow: (n, r, t) => `${n} beads · ${r === null || r === undefined ? '–' : r} regions · ${t === null || t === undefined ? '–' : t} tiny`,
  listTotal: (beads, k, regions) => `${beads} beads · ${k} ${k === 1 ? 'color' : 'colors'} · ${regions === null ? '–' : regions} ${regions === 1 ? 'region' : 'regions'}`,
  noteTiny: (n) => `${n} tiny ${n === 1 ? 'spot' : 'spots'} (1–2 beads) ${n === 1 ? 'is' : 'are'} boxed in pink on the pattern. They are fiddly to place. Turn on Merge tiny spots and press Make Again to fold them into a neighbouring color.`,
  noteMerged: (m) => `${m} tiny ${m === 1 ? 'spot was' : 'spots were'} merged into a neighbouring color.`,
  noteNone: 'No tiny spots: every color region is at least 3 beads.',
  noteUnknown: 'Saved before region counting existed. Make it again to count regions and tiny spots.',
};

/** Segmented control (role=radiogroup): click + arrow keys, roving tabindex. */
export function segmented(group, onChange) {
  const radios = [...group.querySelectorAll('[role="radio"]')];
  const set = (value, fire) => {
    for (const r of radios) {
      const on = r.dataset.value === String(value);
      r.setAttribute('aria-checked', String(on));
      r.tabIndex = on ? 0 : -1;
    }
    if (fire) onChange?.(value);
  };
  group.addEventListener('click', (e) => {
    const r = e.target.closest('[role="radio"]');
    if (r && !r.disabled) set(r.dataset.value, true);
  });
  group.addEventListener('keydown', (e) => {
    const i = radios.findIndex((r) => r.getAttribute('aria-checked') === 'true');
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    const next = radios[(i + step + radios.length) % radios.length];
    set(next.dataset.value, true); next.focus();
  });
  return { set: (v) => set(v, false), get: () => radios.find((r) => r.getAttribute('aria-checked') === 'true')?.dataset.value };
}

/** Draw ImageData (or a bitmap) into a canvas at an integer scale with hard edges. */
export function drawPixelated(canvas, source, w, h, scale) {
  canvas.width = w * scale; canvas.height = h * scale;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  if (source instanceof ImageData && source.width === canvas.width) { ctx.putImageData(source, 0, 0); return; }
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
}

/** Draw a photo smoothly into a canvas of the given size (the "before" pane). */
export function drawSmooth(canvas, bitmap, width, height) {
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, width, height);
}

/** Bead shopping list: one row per color (swatch, hex as text, beads, regions, tiny). Same list element as v1. */
export function renderPalette(list, palette) {
  list.replaceChildren();
  for (const p of palette) {
    const li = document.createElement('li');
    li.className = 'swatch';
    const chip = document.createElement('span');
    chip.className = 'swatch-chip';
    chip.style.backgroundColor = p.hex;                 // CSSOM, allowed under style-src 'self'
    chip.setAttribute('aria-hidden', 'true');
    const text = document.createElement('span');
    text.className = 'swatch-text';
    const label = document.createElement('span');
    label.className = 'swatch-hex';
    label.textContent = p.hex;
    const beads = document.createElement('span');
    beads.className = 'swatch-beads';
    beads.textContent = `${p.count} beads`;
    const regions = document.createElement('span');
    regions.className = 'swatch-regions';
    const r = Number.isInteger(p.regions) ? p.regions : null, t = Number.isInteger(p.tiny) ? p.tiny : null;
    regions.textContent = `${r === null ? '–' : r} ${r === 1 ? 'region' : 'regions'} · ${t === null ? '–' : t} tiny`;
    if (t) regions.classList.add('has-tiny');
    li.title = `${p.hex} · ${p.count} beads`;
    text.append(label, beads, regions);
    li.append(chip, text);
    list.append(li);
  }
}

let confirmResolve = null;
/** Accessible confirm built on <dialog>. Resolves true when the destructive action is chosen. */
export function confirmDialog({ title, body, okLabel }) {
  const dlg = byTest('confirm');
  byTest('confirm-title').textContent = title;
  byTest('confirm-body').textContent = body;
  byTest('confirm-ok').textContent = okLabel;
  return new Promise((resolve) => {
    confirmResolve = resolve;
    dlg.showModal();
    byTest('confirm-cancel').focus();
  });
}
export function initConfirm() {
  const dlg = byTest('confirm');
  const close = (v) => { dlg.close(); confirmResolve?.(v); confirmResolve = null; };
  byTest('confirm-ok').addEventListener('click', () => close(true));
  byTest('confirm-cancel').addEventListener('click', () => close(false));
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(false); });   // Esc
}

export function formatDate(ts) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ts));
}
