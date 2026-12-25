// Runs in the page before anything else. Time stands still until the film asks for the next frame, so a slow computer still makes a smooth film,
// and every sound lands on the exact picture it belongs to.
(() => {
  const { seconds, seed, epoch } = window.__film,
    real = { setTimeout: setTimeout.bind(window), fetch: fetch.bind(window), Date },
    RATE = 48000;
  let t = 0,
    id = 0,
    waiting = 0;
  const slow = (window.__slow = new Set());
  let frames = [],
    audio = null;
  const timers = new Map(),
    seen = new WeakMap(),
    soon = () =>
      new Promise(r => {
        const c = new MessageChannel();
        c.port1.onmessage = r;
        c.port2.postMessage(0);
      });
  let s = seed;
  Math.random = () => {
    s = (s + 0x6d2b79f5) | 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  performance.now = () => t;
  window.Date = class extends real.Date {
    constructor(...a) {
      a.length ? super(...a) : super(epoch + t);
    }
    static now() {
      return epoch + t;
    }
  };
  window.setTimeout = (f, ms, ...a) => {
    timers.set(++id, { at: t + Math.max(1, +ms || 0), n: id, f: () => f(...a) });
    return id;
  };
  window.setInterval = (f, ms, ...a) => {
    const me = ++id,
      again = () =>
        timers.set(me, {
          at: t + Math.max(4, +ms || 0),
          n: ++id,
          f: () => {
            again();
            f(...a);
          },
        });
    again();
    return me;
  };
  window.clearTimeout = window.clearInterval = i => timers.delete(i);
  window.requestAnimationFrame = f => {
    frames.push({ f, i: ++id });
    return id;
  };
  window.cancelAnimationFrame = i => {
    frames = frames.filter(x => x.i !== i);
  };
  window.requestIdleCallback = f => window.setTimeout(() => f({ didTimeout: false, timeRemaining: () => 10 }), 1);
  const wait = (p, what) => {
    waiting++;
    slow.add(what);
    const less = () => {
      waiting--;
      slow.delete(what);
    };
    p.then(less, less);
    return p;
  };
  window.fetch = (...a) =>
    wait(
      (async () => {
        const r = await real.fetch(...a),
          b = await r.arrayBuffer();
        return new Response([204, 304].includes(r.status) ? null : b, { status: r.status, statusText: r.statusText, headers: r.headers });
      })(),
      String(a[0]?.url || a[0]),
    );

  // between two shots nothing has to be painted on the screen. What is painted into a picture for later still is
  for (const G of [window.WebGL2RenderingContext, window.WebGLRenderingContext])
    if (G) {
      const P = G.prototype,
        bind = P.bindFramebuffer;
      P.bindFramebuffer = function (a, f) {
        if (a !== 0x8ca8) this.off = !!f;
        return bind.call(this, a, f);
      };
      for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
        const draw = P[k];
        if (draw)
          P[k] = function (...a) {
            if (window.__blind && !this.off) return;
            return draw.apply(this, a);
          };
      }
    }

  // one sound context for the whole film, rendered up to each picture and no further
  class Film extends OfflineAudioContext {
    constructor() {
      if (audio) return audio;
      super(2, Math.ceil(seconds * RATE), RATE);
      audio = this;
      this.born = t;
      Object.defineProperties(this, {
        currentTime: { get: () => (t - this.born) / 1000 },
        state: { get: () => 'running' },
        outputLatency: { value: 0 },
        baseLatency: { value: 0 },
      });
    }
    resume() {
      return Promise.resolve();
    }
    suspend() {
      return Promise.resolve();
    }
    close() {
      return Promise.resolve();
    }
    decodeAudioData(b, ...a) {
      return wait(super.decodeAudioData(b, ...a), 'sound of ' + b.byteLength);
    }
    createMediaStreamSource() {
      return this.createGain();
    }
    createMediaStreamDestination() {
      const g = this.createGain();
      g.stream = new MediaStream();
      return g;
    }
    async to(ms) {
      const at = (ms - this.born) / 1000;
      if (at >= seconds - 0.01 || at <= 0) return;
      const there = OfflineAudioContext.prototype.suspend.call(this, at);
      if (this.done) OfflineAudioContext.prototype.resume.call(this);
      else this.done = this.startRendering();
      await there;
    }
  }
  window.AudioContext = window.webkitAudioContext = Film;
  for (const N of [AudioBufferSourceNode, OscillatorNode, ConstantSourceNode]) {
    const start = N.prototype.start;
    N.prototype.start = function (when = 0, ...a) {
      return start.call(this, Math.max(when, this.context.currentTime), ...a);
    };
  }

  const settle = async () => {
    for (let i = 0; i < 4; i++) await soon();
    for (let n = 0; (waiting || document.fonts.status === 'loading') && n < 1500; n++) {
      await new Promise(r => real.setTimeout(r, 4));
      if (!waiting) for (let i = 0; i < 4; i++) await soon();
    }
  };
  const moving = () => {
    for (const a of document.getAnimations()) {
      if (!seen.has(a)) {
        seen.set(a, t);
        a.pause();
      }
      const at = t - seen.get(a),
        end = a.effect.getComputedTiming().endTime;
      if (at >= end) {
        try {
          a.finish();
        } catch {
          a.cancel();
        }
      } else a.currentTime = at;
    }
  };
  window.__where = () =>
    `${t.toFixed(1)} ms, ${timers.size} timers, next ${[...timers.values()]
      .map(x => x.at.toFixed(0) + ' ' + String(x.src || ''))
      .sort()
      .slice(
        0,
        3,
      )}, sound ${audio && Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime').get.call(audio).toFixed(3)}, ${window.__at}, ${[...slow].join(' ')}`;
  window.__step = async to => {
    window.__at = 'timers';
    for (;;) {
      let next = null;
      for (const x of timers.values()) if (x.at <= to && (!next || x.at < next.at || (x.at === next.at && x.n < next.n))) next = x;
      if (!next) break;
      for (const [k, v] of timers) if (v === next) timers.delete(k);
      t = Math.max(t, next.at);
      try {
        next.f();
      } catch (e) {
        console.error(e);
      }
      await settle();
    }
    window.__at = 'frames';
    t = to;
    const now = frames;
    frames = [];
    for (const { f } of now)
      try {
        f(t);
      } catch (e) {
        console.error(e);
      }
    await settle();
    moving();
    window.__at = 'sound';
    if (audio) await audio.to(t);
    return t;
  };
  window.__sound = async () => {
    if (!audio) return null;
    for (let i = 0; i < 2; i++) await soon();
    OfflineAudioContext.prototype.resume.call(audio).catch(() => {});
    const b = await audio.done,
      n = b.length,
      out = new Int16Array(n * 2),
      l = b.getChannelData(0),
      r = b.getChannelData(b.numberOfChannels - 1);
    for (let i = 0; i < n; i++) {
      out[i * 2] = Math.max(-1, Math.min(1, l[i])) * 32767;
      out[i * 2 + 1] = Math.max(-1, Math.min(1, r[i])) * 32767;
    }
    const u = new Uint8Array(out.buffer),
      parts = [];
    for (let i = 0; i < u.length; i += 0x60000) {
      let q = '';
      const part = u.subarray(i, i + 0x60000);
      for (let j = 0; j < part.length; j += 8192) q += String.fromCharCode.apply(null, part.subarray(j, j + 8192));
      parts.push(btoa(q));
    }
    return { born: audio.born, parts };
  };
})();
