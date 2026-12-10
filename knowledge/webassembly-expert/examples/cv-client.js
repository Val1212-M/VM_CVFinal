// Example 1b: main-thread client with job ids, a boot timeout, a per-job watchdog, and terminate + respawn.
// MDN: worker.terminate() "The worker thread is killed immediately."
export class CvClient {
  constructor(url, { bootMs = 30000, jobMs = 20000 } = {}) {
    Object.assign(this, { url, bootMs, jobMs, nextId: 1, pending: new Map(), restarts: 0 });
    this.spawn();
  }
  spawn() {
    this.worker = new Worker(this.url);                       // classic worker (importScripts)
    this.ready = new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('OpenCV boot timeout')), this.bootMs);
      this.worker.onmessage = (e) => {
        const m = e.data;
        if (m.type === 'ready') { clearTimeout(t); resolve(m.version); return; }
        if (m.type === 'fatal') { clearTimeout(t); reject(new Error(m.error)); return; }
        const job = this.pending.get(m.id); if (!job) return;
        clearTimeout(job.timer); this.pending.delete(m.id);
        m.type === 'result' ? job.resolve(m) : job.reject(new Error(m.error));
      };
      this.worker.onerror = (e) => { clearTimeout(t); reject(new Error(e.message)); };
    });
  }
  restart(reason) {
    this.worker.terminate(); this.restarts++;
    for (const job of this.pending.values()) { clearTimeout(job.timer); job.reject(new Error(reason)); }
    this.pending.clear(); this.spawn();
  }
  async run(msg, transfer = []) {
    await this.ready;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => this.restart('Job timed out'), this.jobMs);
      this.pending.set(id, { resolve, reject, timer });
      this.worker.postMessage({ ...msg, id }, transfer);
    });
  }
}
