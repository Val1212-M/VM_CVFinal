/* Main-thread client for the OpenCV worker (owner: Otto, webassembly-expert). Contract: worker-protocol v2 (additive).
 * - loads opencv.js once per worker (the worker is kept alive across jobs)
 * - one job at a time (requests are queued), boot timeout, per-job watchdog, cancel = terminate + respawn
 * - caps the input at MAX_SIDE on the long side before anything reaches OpenCV
 * MDN Worker.terminate(): https://developer.mozilla.org/en-US/docs/Web/API/Worker/terminate
 * MDN Transferable objects: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects
 */
export const MAX_SIDE = 1024;

/** Draw any image source into an ImageData capped at MAX_SIDE (long side). Never upscales. */
export function toCappedImageData(source, maxSide = MAX_SIDE) {
  const sw = source.videoWidth || source.naturalWidth || source.width;
  const sh = source.videoHeight || source.naturalHeight || source.height;
  if (!sw || !sh) throw new Error('Image has no size');
  const k = Math.min(1, maxSide / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (source instanceof ImageData) {
    if (k === 1) return new ImageData(new Uint8ClampedArray(source.data), sw, sh);
    const tmp = new OffscreenCanvas(sw, sh); tmp.getContext('2d').putImageData(source, 0, 0);
    ctx.drawImage(tmp, 0, 0, w, h);
  } else {
    ctx.drawImage(source, 0, 0, w, h);
  }
  return ctx.getImageData(0, 0, w, h);
}

export class CvClient extends EventTarget {
  constructor(url = '/src/worker/cv-worker.js', { bootMs = 90000, jobMs = 20000 } = {}) {
    super();
    Object.assign(this, { url, bootMs, jobMs, nextId: 1, pending: new Map(), restarts: 0, version: null, state: 'loading', gen: 0, lastRestart: null });
    this.queue = Promise.resolve();
    this.spawn();
  }

  setState(state, detail = {}) {
    this.state = state;
    this.dispatchEvent(new CustomEvent('state', { detail: { state, ...detail } }));
  }

  spawn() {
    this.worker = new Worker(this.url);                    // classic worker (importScripts)
    this.setState('loading');
    let bootTimer;
    this.ready = new Promise((resolve, reject) => {
      bootTimer = setTimeout(() => reject(new Error('OpenCV took too long to load')), this.bootMs);
      this._bootResolve = (v) => { clearTimeout(bootTimer); resolve(v); };
      this._bootReject = (e) => { clearTimeout(bootTimer); reject(e); };
    });
    this.ready.then((v) => { this.version = v; this.setState('ready', { version: v }); },
                    (e) => this.setState('fatal', { error: e.message }));
    this.ready.catch(() => {});                            // avoid unhandled rejection noise; callers still see it

    this.worker.onmessage = (e) => {
      const m = e.data || {};
      if (m.type === 'ready') { this._bootResolve(m.version); return; }
      if (m.type === 'fatal') { this._bootReject(new Error(m.error)); return; }
      const job = this.pending.get(m.id);
      if (!job) return;
      if (m.type === 'progress') { job.onProgress?.(m.stage); return; }
      clearTimeout(job.timer);
      this.pending.delete(m.id);
      if (m.type === 'result' || m.type === 'pong') job.resolve(m);
      else { const err = new Error(m.error || 'Worker error'); err.code = m.code; job.reject(err); }
    };
    this.worker.onerror = (e) => {
      e.preventDefault?.();
      const msg = e.message || 'Worker crashed';
      if (this.state === 'loading') this._bootReject(new Error(msg));
      else this.restart(msg, 'crash');
    };
  }

  /** Terminate and respawn: rejects every pending job with a readable message. */
  restart(reason = 'Restarted', code = 'restart') {
    try { this.worker.terminate(); } catch { /* already gone */ }
    this.restarts++;
    this.gen++;                                            // jobs queued before this point are void
    this.lastRestart = { reason, code };
    for (const job of this.pending.values()) {
      clearTimeout(job.timer);
      const err = new Error(reason); err.code = code; job.reject(err);
    }
    this.pending.clear();
    this._bootReject?.(new Error(reason));
    this.spawn();
  }

  /** Cancel the running job (terminate + respawn). OpenCV reloads in the new worker. */
  cancel() { this.restart('Cancelled', 'cancelled'); }

  /** Retry after a fatal load error. */
  retry() { this.restart('Retrying', 'retry'); return this.ready; }

  get busy() { return this.pending.size > 0; }

  _send(type, payload, transfer, onProgress, gen = this.gen) {
    return this.ready.then(() => new Promise((resolve, reject) => {
      if (gen !== this.gen) {                              // cancelled/restarted before it reached the worker
        const err = new Error(this.lastRestart?.reason || 'Cancelled'); err.code = this.lastRestart?.code || 'cancelled';
        reject(err); return;
      }
      const id = this.nextId++;
      const timer = setTimeout(() => this.restart('Job timed out', 'timeout'), this.jobMs);
      this.pending.set(id, { resolve, reject, timer, onProgress });
      this.worker.postMessage({ type, id, ...payload }, transfer);
    }));
  }

  /** Run the pipeline. Jobs run one at a time (queued). The ImageData buffer is transferred (caller loses it). */
  pixelate(imageData, settings, { onProgress } = {}) {
    if (Math.max(imageData.width, imageData.height) > MAX_SIDE) imageData = toCappedImageData(imageData);
    const gen = this.gen;
    const run = () => this._send('pixelate', { imageData, settings }, [imageData.data.buffer], onProgress, gen);
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => {});
    return p;
  }

  /** Health check; resolves { heapBytes } (Wasm heap size, used by the leak test). */
  ping() { return this._send('ping', {}, []); }
}
