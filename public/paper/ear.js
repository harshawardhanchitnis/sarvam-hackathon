// Listens for laughing. Wraps laugh.js so the round needs only: is anybody laughing now, for how long, and tell me when it starts.
//   const ear = openEar(stream, { onLaugh });            // returns at once
//   ear.ready                                            // true only while the sound model itself is hearing something. Until then the page has its buttons
//   ear.silent                                           // the microphone is allowed, and sends nothing: a mute key, a privacy setting, the wrong earphone
//   ear.laughing, ear.seconds, ear.level                 // read them any time
//   ear.deaf(ms)                                         // ignore the microphone while the page makes a noise like a laugh
//   ear.learn(); ...he reads his greeting...; ear.learned()    // how much of his own voice gets in on this phone, so it is not taken for a laugh
//   ear.close()
// The model is about 10 MB. On a slow phone it can come in the middle of a round, and it is used from that moment on.
export const loading = { began: null, ms: null, tries: 0 }; // for report.js

let module = null,
  file = './laugh.js';
export const warm = () =>
  (module ||= load().catch(e => {
    module = null; // so that the next call tries again
    throw e;
  }));
// On a slow line his voice comes first. The model waits for this, but never longer than eight seconds
let first = Promise.resolve();
export const after = p => {
  first = Promise.race([p, new Promise(r => setTimeout(r, 8000))]);
};
async function load() {
  await first;
  loading.began ??= performance.now();
  loading.tries++;
  const m = await import(file).catch(e => {
    file = `./laugh.js?${loading.tries}`; // a browser remembers a file that failed, so ask for it by another name
    throw e;
  });
  await m.preload();
  loading.ms = Math.round(performance.now() - loading.began);
  return m;
}
const pause = ms => new Promise(r => setTimeout(r, ms));

export function openEar(stream, { onLaugh } = {}) {
  let held = null, // laugh.js, from the moment it is started
    model = false,
    fed = -Infinity, // when the last sound came in
    began = 0, // when the first one did
    alive = -Infinity, // and the last that was more than pure nothing. The quietest room is a hundred times louder
    laughing = false,
    leak = null;
  const ear = {
    get ready() {
      const t = performance.now();
      return model && t - fed < 2000 && t - alive < 2000; // a phone call can stop the sound in the middle of a round
    },
    get silent() {
      const t = performance.now();
      return model && t - fed < 2000 && t - Math.max(alive, began) >= 2000;
    },
    get laughing() {
      return laughing && ear.ready;
    },
    seconds: 0,
    level: 0,
    score: 0,
    bar: 0.01,
    laughs: 0,
    closed: false,
    learn() {
      leak = 0;
    },
    learned() {
      if (leak == null) return;
      if (model) {
        ear.leak = leak;
        ear.bar = held.raise?.(leak * 1.6) ?? ear.bar;
      }
      leak = null;
    },
    deaf(ms, from = 0) {
      const t = performance.now();
      held?.mute(t + from, t + from + ms);
    },
    close() {
      ear.closed = true;
      model = false;
      held?.stop();
      stream.getTracks().forEach(t => t.stop());
    },
  };
  const heard = {
    onLaugh() {
      if (!model || ear.closed) return;
      ear.laughs++;
      if (leak == null) onLaugh?.();
    },
    onLevel(s) {
      fed = performance.now();
      began ||= fed;
      if (s.level > 1e-5) alive = fed;
      ear.level = s.level;
      laughing = s.laughing;
      ear.seconds = s.seconds;
      ear.score = s.score;
      if (leak != null) leak = Math.max(leak, s.score || 0);
    },
  };
  // laugh.js can also guess from loudness alone, but that misses real laughing. So it is started only when the model is there, however long that takes.
  (async () => {
    for (let wait = 1500; !ear.closed; wait = Math.min(wait * 2, 20000)) {
      try {
        const m = await warm();
        if (ear.closed) return;
        held = m;
        const how = await m.start(stream, heard);
        if (ear.closed || !how) return; // closed, or the next round has the microphone
        if (how.mode === 'model') return void (model = true);
        m.stop();
      } catch {
        /* the page has its buttons, and this tries again */
      }
      held = null;
      await pause(wait);
    }
  })();
  return ear;
}
