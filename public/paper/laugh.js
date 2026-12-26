// laugh.js: hears a person laugh, in a live microphone or in a clip. Plain ES module, no build step.
//
//   import { start, stop, mute, preload } from './laugh.js';
//   preload();                                              // on the landing screen: about 6 MB compressed
//   const stream = await navigator.mediaDevices.getUserMedia({ audio: MIC });
//   await start(stream, { onLaugh: e => burst(), onLevel: s => meter(s.level, s.seconds) });
//   mute(performance.now(), performance.now() + clipMs);    // while the page plays its own laugh
//
// start() also takes a File, Blob, URL or AudioBuffer and plays through it silently in real time;
// score(clip) does the same as fast as it can and returns every decision, for tests.
// Needs, beside this file: yamnet.tflite and mp/ (a copy of @mediapipe/tasks-audio). Serve over http(s).
// Not a newer version of it: from 1.2 on it asks for WebAssembly.Suspending, which Safari does not have, and is four times as large.

export const MIC = { echoCancellation: true, noiseSuppression: false, autoGainControl: false, channelCount: 1 };

export const RULE = {
  win: 0.975,
  hop: 0.125, // seconds. The model hears 0.975 s at a time; we ask eight times a second
  // Chosen on real laughs mixed into rooms full of talk, against coughs, sneezes and crying babies: half the recordings to choose, half to count
  laugh: 0.01, // laugh score needed,
  need: 3, // in so many overlapping windows in a row
  cry: 1.5, // and it must be this many times the score for crying,
  cough: 1, // and above coughing
  hush: 0.5, // seconds after a clear cough in which nothing counts: a fit of coughing sounds like laughing between the coughs
  // Talk hides a laugh and lowers its score. So half the score is enough when it stands this far above what the same room scored before
  above: 4, // times,
  votes: 3, // in so many of the last six windows
  before: 48, // windows the room is judged by: six seconds
  quiet: 0.0015, // below this loudness (about -56 dB) the window is not scored
  hold: 0.75, // seconds without laughter before a laugh counts as over
  lead: 0.25, // seconds added to each laugh for its start, which the model hears late
  tail: 350, // ms still ignored after our own laugh: speaker delay plus echo of the room
};

const GROUPS = {
  laugh: ['Laughter', 'Baby laughter', 'Giggle', 'Snicker', 'Belly laugh', 'Chuckle, chortle'],
  cry: ['Baby cry, infant cry', 'Crying, sobbing', 'Whimper', 'Wail, moan'],
  cough: ['Cough', 'Sneeze', 'Throat clearing'],
  speech: ['Speech', 'Conversation', 'Narration, monologue'],
};
const HERE = new URL('.', import.meta.url).href;

// ---------- the model, in a worker so that the picture never waits for it ----------
async function loadModel(base) {
  const { AudioClassifier, FilesetResolver } = await import(new URL('mp/1.1.1/audio_bundle.mjs', base).href);
  const files = await FilesetResolver.forAudioTasks(new URL('mp/1.1.1/wasm', base).href, true);
  const net = await AudioClassifier.createFromOptions(files, {
    baseOptions: { modelAssetPath: new URL('yamnet.tflite', base).href },
    maxResults: -1,
    scoreThreshold: 0,
  });
  const run = async (pcm, rate, raw) => {
    const by = {};
    for (const c of net.classify(pcm, rate)[0].classifications[0].categories) by[c.categoryName] = c.score;
    const s = {};
    for (const g in GROUPS) s[g] = Math.max(...GROUPS[g].map(n => by[n] || 0));
    if (raw) s.raw = by;
    return s;
  };
  run.end = () => net.close();
  return run;
}

function workerModel(base) {
  return new Promise((ok, no) => {
    const w = new Worker(import.meta.url.split('#')[0] + '#laugh-worker', { type: 'module' });
    const waiting = new Map();
    let id = 0;
    const run = (pcm, rate) =>
      new Promise(r => {
        waiting.set(++id, r);
        w.postMessage({ id, pcm, rate }, [pcm.buffer]);
      });
    run.end = () => w.terminate();
    w.onerror = e => {
      w.terminate();
      no(new Error(e.message || 'worker failed'));
    };
    w.onmessage = ({ data: d }) => {
      if (d.ready) ok(run);
      else if (d.error) {
        w.terminate();
        no(new Error(d.error));
      } else {
        waiting.get(d.id)?.(d.s);
        waiting.delete(d.id);
      }
    };
    w.postMessage({ base });
  });
}

if (typeof document === 'undefined' && globalThis.location?.hash === '#laugh-worker') {
  // the model's own chatter ("INFO: Created TensorFlow Lite XNNPACK delegate") is not an error
  for (const kind of ['error', 'warn', 'log', 'info']) {
    const say = console[kind];
    console[kind] = (...a) => /^(INFO|WARNING|[IW]\d{4})\b|XNNPACK|Graph (successfully|finished)/.test(String(a[0])) || say.apply(console, a);
  }
  let model;
  self.onmessage = async ({ data: d }) => {
    if (d.base) {
      model = loadModel(d.base);
      model.then(
        () => postMessage({ ready: 1 }),
        e => postMessage({ error: String(e) }),
      );
      return;
    }
    postMessage({ id: d.id, s: await (await model)(d.pcm, d.rate) });
  };
}

let model = null;
export function preload({ base = HERE } = {}) {
  model ??= workerModel(base).catch(e => {
    model = null; // so that the next call tries again
    throw e;
  });
  return model;
}

// ---------- backup without the model: regular bursts of loudness, 3.5 to 7.5 a second, with deep gaps ----------
function rhythm(db) {
  // db: loudness every 10 ms over the last 1.5 s
  const N = db.length,
    at = i => db[Math.max(0, Math.min(N - 1, i))],
    s = db.map((_, i) => (at(i - 1) + at(i) + at(i + 1)) / 3);
  const top = [...s].sort((a, b) => a - b)[Math.floor(N * 0.95)],
    q = [];
  if (top < -50) return false;
  const low = (a, b) => Math.min(...s.slice(a, b)),
    med = a => {
      const b = [...a].sort((x, y) => x - y),
        h = b.length >> 1;
      return b.length % 2 ? b[h] : (b[h - 1] + b[h]) / 2;
    };
  for (let k = 3; k < N - 3; k++) {
    if (s[k] <= top - 15 || s[k] < Math.max(...s.slice(Math.max(0, k - 5), k + 6))) continue;
    const p = q[q.length - 1];
    if (p !== undefined && Math.min(s[k], s[p]) - low(p, k) < 4) {
      if (s[k] > s[p]) q[q.length - 1] = k;
    } else q.push(k);
  }
  if (q.length < 5) return false;
  const gaps = [],
    dips = [];
  for (let i = 1; i < q.length; i++) {
    gaps.push((q[i] - q[i - 1]) / 100);
    dips.push(Math.min(s[q[i]], s[q[i - 1]]) - low(q[i - 1], q[i]));
  }
  const mean = gaps.reduce((a, b) => a + b) / gaps.length,
    sd = Math.sqrt(gaps.reduce((a, b) => a + (b - mean) ** 2, 0) / gaps.length),
    hz = 1 / med(gaps);
  if (med(dips) < 8 || sd / mean > 0.2 || hz < 3.5 || hz > 7.5) return false;
  const c = s.map((v, i) => {
    let m = 0;
    for (let j = -20; j <= 20; j++) m += s[Math.max(0, Math.min(N - 1, i + j))];
    return v - m / 41;
  });
  let z = 1e-9,
    best = 0;
  for (const v of c) z += v * v;
  for (let l = 13; l < 30; l++) {
    let r = 0;
    for (let i = l; i < N; i++) r += c[i] * c[i - l];
    best = Math.max(best, r / z);
  }
  return best >= 0.5;
}

// ---------- the ear: samples in, decisions out. The same code runs live and on a clip ----------
export class Ear {
  constructor(rate, classify, { onLaugh, onLevel, raw, ...rule } = {}) {
    Object.assign(this, { rate, classify, onLaugh, onLevel, raw, R: { ...RULE, ...rule } });
    this.n = Math.round(this.R.win * rate);
    this.step = Math.round(this.R.hop * rate);
    this.buf = new Float32Array(this.n * 2);
    this.len = 0;
    this.since = 0;
    this.busy = 0;
    this.db = [];
    this.acc = 0;
    this.cnt = 0; // loudness every 10 ms, for the backup
    this.spans = [];
    this.run = 0; // clear windows in a row
    this.votes = []; // which of the last windows stood out from the room
    this.past = []; // and what the room scored
    this.coughed = -Infinity;
    this.laughing = false;
    this.seconds = 0;
    this.log = [];
  }
  mute(from, to) {
    this.spans.push([from, to + this.R.tail]);
  }
  // block: samples; t: the time in ms at which its last sample was heard
  push(block, t) {
    if (this.len + block.length > this.buf.length) {
      this.buf.copyWithin(0, this.len - this.n, this.len);
      this.len = this.n;
    }
    this.buf.set(block, this.len);
    this.len += block.length;
    this.t = t;
    this.since += block.length;
    let e = 0;
    for (const v of block) e += v * v;
    this.level = Math.sqrt(e / block.length);
    this.onLevel?.({ level: this.level, laughing: this.laughing, seconds: this.seconds, score: this.last?.laugh || 0 });
    if (!this.classify) return this.beat(block, t);
    if (this.since >= this.step && this.len >= this.n) {
      this.since = Math.min(this.since - this.step, block.length);
      return this.ask(t);
    }
  }
  beat(block, t) {
    const each = Math.round(this.rate / 100);
    for (let i = 0; i < block.length; i++) {
      this.acc += block[i] * block[i];
      if (++this.cnt < each) continue;
      const at = t - ((block.length - 1 - i) / this.rate) * 1000,
        own = this.spans.some(([a, b]) => at >= a && at <= b);
      this.db.push(own ? -90 : 10 * Math.log10(this.acc / each + 1e-9));
      this.acc = this.cnt = 0;
      if (this.db.length > 150) this.db.shift();
      if (this.db.length === 150 && (this.beats = (this.beats || 0) + 1) % 12 === 0)
        this.decide({ laugh: rhythm(this.db) ? 1 : 0, cry: 0, cough: 0, speech: 0, t: at, rms: this.level }, 0.12, 2);
    }
  }
  async ask(t) {
    if (this.busy > 1) return; // a slow phone skips windows, it never queues them
    const q = this.buf.slice(this.len - this.n, this.len),
      t0 = t - this.R.win * 1000;
    let hidden = false;
    for (const [a, b] of this.spans) {
      // silence what we played ourselves
      const i = Math.max(0, Math.round(((a - t0) / 1000) * this.rate)),
        j = Math.min(this.n, Math.round(((b - t0) / 1000) * this.rate));
      if (j > i) {
        q.fill(0, i, j);
        hidden = true;
      }
    }
    this.spans = this.spans.filter(s => s[1] > t0 - 1000);
    let e = 0;
    for (const v of q) e += v * v;
    const rms = Math.sqrt(e / this.n);
    let s = { laugh: 0, cry: 0, cough: 0, speech: 0 };
    if (rms >= this.R.quiet) {
      this.busy++;
      try {
        s = await this.classify(q, this.rate, this.raw);
      } finally {
        this.busy--;
      }
    }
    this.decide({ ...s, t, rms, hidden });
  }
  decide(w, hop = this.R.hop, need = this.R.need) {
    const R = this.R;
    this.last = w;
    if (w.cough >= 0.02 && w.cough > w.laugh) this.coughed = w.t;
    const only = w.laugh > w.cry * R.cry && w.laugh > w.cough * R.cough && w.t - this.coughed >= R.hush * 1000,
      sure = only && w.laugh >= R.laugh,
      room = this.past.slice(0, -8), // not the last second, which may be the laugh itself
      usual = room.length >= 24 ? room.sort((a, b) => a - b)[Math.floor(room.length * 0.9)] : Infinity,
      likely = only && w.laugh >= R.laugh / 2 && w.laugh >= usual * R.above,
      yes = sure || likely;
    this.past = [...this.past, w.laugh].slice(-R.before - 8);
    this.votes = [...this.votes, likely].slice(-6);
    this.run = sure ? this.run + 1 : 0;
    if (yes && this.laughing) this.seconds += (w.t - this.lastYes) / 1000;
    if (yes) this.lastYes = w.t;
    if (!this.laughing && (this.run >= need || this.votes.filter(Boolean).length >= R.votes)) {
      this.laughing = true;
      this.seconds += (need - 1) * hop + R.lead;
      this.onLaugh?.({ at: w.t, score: w.laugh, seconds: this.seconds });
    } else if (this.laughing && w.t - this.lastYes >= R.hold * 1000) this.laughing = false;
    if (this.raw) this.log.push(w);
  }
}

// ---------- clips ----------
async function decode(clip, rate) {
  if (clip.getChannelData) return clip;
  const bytes = clip.arrayBuffer ? await clip.arrayBuffer() : await (await fetch(clip)).arrayBuffer();
  return new OfflineAudioContext(1, 1, rate).decodeAudioData(bytes);
}
function mono(a) {
  if (a.numberOfChannels === 1) return a.getChannelData(0);
  const out = new Float32Array(a.length);
  for (let c = 0; c < a.numberOfChannels; c++) {
    const x = a.getChannelData(c);
    for (let i = 0; i < x.length; i++) out[i] += x[i] / a.numberOfChannels;
  }
  return out;
}
// Score a whole clip as fast as possible. mutes: [[fromMs, toMs], ...] in clip time.
let direct = null;
export async function score(clip, { base = HERE, rate = 16000, mutes = [], ...opts } = {}) {
  const x = mono(await decode(clip, rate)),
    laughs = [];
  if (opts.model !== false) direct ??= loadModel(base);
  const ear = new Ear(rate, opts.model === false ? null : await direct, { raw: true, ...opts, onLaugh: e => laughs.push(e.at / 1000) });
  for (const [a, b] of mutes) ear.mute(a, b);
  for (let i = 0; i + 320 <= x.length; i += 320) await ear.push(x.subarray(i, i + 320), ((i + 320) / rate) * 1000);
  return { secs: x.length / rate, laughs, seconds: ear.seconds, windows: ear.log };
}

// ---------- live ----------
const TAP = `registerProcessor('laugh-tap', class extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(1024); this.n = 0; }
  process([[x]]) {
    if (x) for (let i = 0; i < x.length; i++) {
      this.b[this.n++] = x[i];
      if (this.n === 1024) { this.port.postMessage([this.b, currentTime + (i + 1) / sampleRate]); this.b = new Float32Array(1024); this.n = 0; }
    }
    return true;
  }
})`;
let now = null,
  spans = [];

// source: MediaStream, or a File, Blob, URL or AudioBuffer. Call it from a tap: phones need one to open audio.
export async function start(source, opts = {}) {
  stop();
  const me = (now = { ctx: new AudioContext() }),
    ctx = me.ctx;
  ctx.resume();
  let net = null;
  try {
    net = await Promise.race([preload(opts), new Promise((_, no) => setTimeout(no, opts.wait ?? 20000, new Error('model took too long')))]);
  } catch (e) {
    console.warn('laugh.js: listening for loudness rhythm only.', e);
  }
  if (now !== me) return; // stopped while loading
  await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' })));
  const node = source instanceof MediaStream ? ctx.createMediaStreamSource(source) : ctx.createBufferSource();
  if (!(source instanceof MediaStream)) {
    node.buffer = await decode(source, ctx.sampleRate);
    node.onended = () => opts.onEnd?.();
  }
  if (now !== me) return;
  const ear = (me.ear = new Ear(ctx.sampleRate, net, opts));
  for (const s of spans) ear.mute(...s);
  const tap = new AudioWorkletNode(ctx, 'laugh-tap', { channelCount: 1, channelCountMode: 'explicit' });
  let shift = Infinity; // audio clock to performance.now(), from the least delayed block
  tap.port.onmessage = ({ data: [b, t] }) => {
    shift = Math.min(shift, performance.now() - t * 1000);
    ear.push(b, t * 1000 + shift);
  };
  node.connect(tap).connect(ctx.destination); // the tap is silent; this only keeps it running
  node.start?.();
  return { mode: net ? 'model' : 'rhythm', rate: ctx.sampleRate, startedAt: performance.now() };
}

export function stop() {
  now?.ctx.close();
  now = null;
  spans = [];
}

// Ask for a higher laugh score from now on: some phones let enough of the page's own voice in to look a little like laughing.
export function raise(least) {
  if (now?.ear) now.ear.R.laugh = Math.max(RULE.laugh, Math.min(0.06, least));
  return now?.ear?.R.laugh;
}

// Ignore the microphone from..to (performance.now() milliseconds). Call it when your own laugh starts;
// early or a little late is fine, because the sound is silenced when a window is scored, not when it arrives.
export function mute(from = performance.now(), to = from) {
  spans.push([from, to]);
  now?.ear?.mute(from, to);
}
