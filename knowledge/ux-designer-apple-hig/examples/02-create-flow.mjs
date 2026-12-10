// Example 2: the create flow as a tiny state machine with tests. Lets UX rules be checked, not just described.
import assert from 'node:assert/strict';

export function createFlow() {
  const s = { view: 'empty', engineReady: false, photo: null, settings: { spriteWidth: 64, k: 12 }, sprite: null,
              error: null, announce: [] };
  const say = (m) => s.announce.push(m);
  const api = {
    state: s,
    canGenerate: () => s.engineReady && !!s.photo && s.view !== 'processing',
    engineReady() { s.engineReady = true; say('Pixel engine ready.'); },
    engineFailed() { s.view = s.photo ? 'error' : s.view; s.error = "The pixel engine didn't load. Check your connection and try again."; },
    openCamera() { s.view = 'cameraAsking'; },                        // permission only when the feature is used
    cameraGranted() { s.view = 'cameraLive'; },
    cameraDenied() { s.view = 'empty'; s.error = "Camera access is off. You can turn it on in your browser's site settings, or upload a photo instead."; },
    usePhoto(p) { s.photo = p; s.error = null; s.view = 'photoReady'; say('Photo ready.'); },
    generate() {
      if (!api.canGenerate()) return false;
      s.view = 'processing'; say('Making pixel art.'); return true;
    },
    cancel() { if (s.view === 'processing') s.view = s.sprite ? 'result' : 'photoReady'; },
    finished(sprite) {
      s.sprite = sprite; s.view = 'result';
      say(`Pixel art ready, ${sprite.w} by ${sprite.h}, ${sprite.colors} colors.`);
    },
    failed(kind) {
      s.view = 'error';
      s.error = kind === 'timeout' ? 'That took too long, so it was stopped. Try a smaller sprite or fewer colors.'
                                   : "Something went wrong making the sprite. Try again, or choose another photo.";
    },
    changeSetting(key, value) {                                        // segments re-run in result state
      const allowed = { spriteWidth: [32, 64, 128], k: [8, 12, 16] };
      if (!allowed[key].includes(value)) throw new Error(`invalid ${key}`);
      s.settings[key] = value;
      return s.view === 'result' ? api.generate() : false;
    },
  };
  return api;
}

// ---- tests (run: node 02-create-flow.mjs)
const f = createFlow();
assert.equal(f.canGenerate(), false, 'no photo, no engine');
f.usePhoto({ name: 'cat.jpg' });
assert.equal(f.canGenerate(), false, 'engine still loading: the button stays disabled, the rest of the UI works');
f.engineReady(); assert.equal(f.canGenerate(), true);
assert.equal(f.generate(), true); assert.equal(f.state.view, 'processing');
assert.equal(f.generate(), false, 'no double submit while processing');
f.cancel(); assert.equal(f.state.view, 'photoReady', 'cancel keeps photo and settings');
assert.deepEqual(f.state.settings, { spriteWidth: 64, k: 12 });
f.generate(); f.finished({ w: 64, h: 48, colors: 12 });
assert.equal(f.state.view, 'result'); assert.match(f.state.announce.at(-1), /^Pixel art ready, 64 by 48, 12 colors\.$/);
assert.equal(f.changeSetting('k', 8), true, 'changing a segment re-runs in result state');
assert.equal(f.state.sprite.colors, 12, 'previous sprite stays visible while re-running');
f.cancel(); assert.equal(f.state.view, 'result', 'cancel during re-run returns to the existing result');
assert.throws(() => f.changeSetting('k', 10), /invalid/, 'only 8/12/16 exist');
f.generate(); f.failed('timeout'); assert.match(f.state.error, /smaller sprite or fewer colors/);
const g = createFlow(); assert.equal(g.state.view, 'empty');
g.openCamera(); assert.equal(g.state.view, 'cameraAsking'); g.cameraDenied();
assert.equal(g.state.view, 'empty'); assert.match(g.state.error, /upload a photo instead/, 'denial offers a way forward');
for (const m of [...f.state.announce, f.state.error, g.state.error]) assert.doesNotMatch(m, /\b(loading|k-means|OpenCV|WebAssembly|IndexedDB)\b/i);
console.log('02 OK: create flow rules hold;', f.state.announce.length, 'announcements, no jargon');
