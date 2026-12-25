// Every sound the paper makes. The voice is Sarvam's Bulbul: recorded for the ready-made papers, live for yours.
// Paper, press, flaps and practice coughs are made here from noise, so there is nothing to download for them. The room, the clock,
// what slips past his moustache and the band are recordings (music/), played by ../shared/clips.js and band.js.
//
//   const sound = openSound();                       // inside a tap: phones allow sound only then
//   sound.hum('rustle' | 'thud' | 'flap' | 'stamp' | 'pop', { gain: LOUD.land })
//   const line = await sound.fetch(url or Request)   // the whole line, ready to play at once. null if there is none
//   await sound.play(line)                           // resolves when it has been heard;  line.duration is known at once
//   sound.call(line, when, beat)                     // "ho ho", each on its own beat
//   sound.room(true); sound.tick(alone); sound.slip(); sound.swell(seconds)
//   sound.band                                       // see ../shared/band.js. null where there is no sound at all
//   sound.off = true                                 // for people who play without sound
//   sound.level()                                    // how loud the voice is right now, 0 to 1
//   sound.shape()                                    // what the mouth is doing: [round as in "oh", narrow as in "ss"], 0 to 1 each
import { loudness } from '../shared/mic.js';
import { openBand, LEVELS } from '../shared/band.js';
import { openClips, desk } from '../shared/clips.js';

// How loud everything is, all in one place. LEVELS, in band.js, were measured together through one limiter: the voice, the call, the
// room, the clock and the band. The rest is what this page makes itself, and it stays under his voice.
export const LOUD = {
  ...LEVELS,
  hoho: LEVELS.hoho * 0.87, // a little over one decibel less: over the band it touched the ceiling
  rustle: 0.42,
  unfold: 0.25, // the lower half drops open
  land: 0.28, // the paper hits the table
  arrive: 0.21, // or slides onto it
  letter: 0.24, // a line stamped on whole
  desk: 0.18, // a story passes one more desk
  flap: 0.11,
  pop: 0.5,
  cough: 0.52,
  snort: 0.35,
  haha: 0.3,
  hohoMade: 0.56, // when there is no recording of it
  stamp: 0.5,
  press: 0.95,
  chunk: 0.42, // one stroke of it
  cut: 0.46, // and the knife that sets the sheet free
  clatter: 0.3, // the headline's lead letters coming down
  tok: 0.26, // one of the club lands on the page
  shutter: 0.4, // the group picture
};

const NOTHING = {
  silent: true,
  off: true,
  ctx: {},
  band: null,
  hum: () => 0,
  press() {},
  room() {},
  tick() {},
  slip() {},
  swell() {},
  call() {},
  fetch: async () => null,
  play: async () => true,
  level: () => 0,
  shape: () => [0, 0],
  hush() {},
};
export function openSound({ off = false } = {}) {
  if (!(window.AudioContext || window.webkitAudioContext)) return { ...NOTHING };
  const ctx = new (window.AudioContext || window.webkitAudioContext)(),
    out = ctx.createGain(), // the button that turns the sound off
    MUSIC = new URL('music/', import.meta.url).href,
    band = openBand(ctx, out, MUSIC),
    clips = openClips(ctx, out, MUSIC),
    SLIPS = ['slip1', 'slip2', 'slip3', 'slip4'];
  out.connect(desk(ctx));
  out.gain.value = off ? 0 : 1;
  ctx.resume?.();
  clips.load(['tick', 'tock', 'swell', ...SLIPS]);
  const made = new Map();
  let env = [], // the line he is reading, every 20 ms: how loud, how round, how narrow
    src = null,
    from = 0,
    turn = 0;
  const render = (secs, fn) => {
    const n = Math.ceil(secs * ctx.sampleRate),
      b = ctx.createBuffer(1, n, ctx.sampleRate),
      x = b.getChannelData(0);
    fn(x, ctx.sampleRate);
    return b;
  };
  const noise = () => Math.random() * 2 - 1;

  // A resonance: what a throat, a sheet of paper or a wooden type case does to a rough noise.
  const tuned = (rate, hz, width) => {
    const r = Math.exp((-Math.PI * width) / rate),
      c = 2 * r * Math.cos((2 * Math.PI * hz) / rate),
      g = (1 - r * r) * 0.9;
    let a = 0,
      b = 0;
    return v => {
      const y = g * v + c * a - r * r * b;
      b = a;
      a = y;
      return y;
    };
  };
  // One layer of a sound, exactly as loud as it is asked to be at its loudest. And something heavy that lands: a note that falls and dies away
  const layer = (x, r, peak, fn) => {
      const y = new Float32Array(x.length);
      let top = 1e-9;
      for (let i = 0; i < y.length; i++) top = Math.max(top, Math.abs((y[i] = fn(i / r))));
      for (let i = 0; i < y.length; i++) x[i] += (y[i] * peak) / top;
    },
    thump = (r, low, more, falls, dies) => {
      let p = 0;
      return t => {
        p += (2 * Math.PI * (low + more * Math.exp(-t * falls))) / r;
        return Math.sin(p) * Math.exp(-t * dies);
      };
    };
  // The end of a sound that goes round is folded into its beginning, so that nobody hears the seam
  const LAP = 0.08,
    seamless = (x, n) => {
      const from = x.length - n;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * (Math.PI / 2);
        x[i] = x[i] * Math.sin(a) + x[from + i] * Math.cos(a);
      }
    };
  const MAKE = {
    rustle: () =>
      render(0.55, (x, r) => {
        const f = tuned(r, 3400, 2600),
          h = tuned(r, 6200, 3000);
        let e = 0;
        for (let i = 0; i < x.length; i++) {
          if (Math.random() < 90 / r) e = 0.4 + Math.random() * 0.6;
          e *= 1 - 22 / r;
          const v = noise() * e,
            u = i / x.length;
          x[i] = (f(v) + h(v) * 0.7) * Math.sin(Math.PI * u) * 0.9;
        }
      }),
    thud: () =>
      render(0.35, (x, r) => {
        const f = tuned(r, 420, 380);
        let p = 0;
        for (let i = 0; i < x.length; i++) {
          const t = i / r;
          p += (2 * Math.PI * (52 + 95 * Math.exp(-t * 34))) / r;
          x[i] = Math.sin(p) * Math.exp(-t * 15) * 0.75 + f(noise()) * Math.exp(-t * 46) * 0.8;
        }
      }),
    flap: () =>
      render(0.05, (x, r) => {
        const f = tuned(r, 1900, 900);
        for (let i = 0; i < x.length; i++) x[i] = f(noise()) * Math.exp((-i / r) * 150) * 0.8;
      }),
    stamp: () =>
      render(0.22, (x, r) => {
        const f = tuned(r, 900, 700);
        let p = 0;
        for (let i = 0; i < x.length; i++) {
          const t = i / r;
          p += (2 * Math.PI * (70 + 120 * Math.exp(-t * 60))) / r;
          x[i] = (Math.sin(p) * Math.exp(-t * 26) + f(noise()) * Math.exp(-t * 90)) * 0.7;
        }
      }),
    pop: () =>
      render(0.9, (x, r) => {
        const f = tuned(r, 2400, 2400);
        let p = 0;
        for (let i = 0; i < x.length; i++) {
          const t = i / r;
          p += (2 * Math.PI * (60 + 210 * Math.exp(-t * 24))) / r;
          x[i] =
            Math.sin(p) * Math.exp(-t * 9) * 0.85 +
            f(noise()) * (Math.exp(-t * 30) + 0.1 * Math.exp(-t * 5) * (Math.random() < 0.02 ? 6 : 0.4)) * 0.8;
        }
      }),
    press: () =>
      render(1.6, (x, r) => {
        // the machine under the strokes: a motor, the teeth of its gears, and paper running through
        const motor = tuned(r, 92, 60),
          gear = tuned(r, 1280, 360),
          sheet = tuned(r, 4100, 3000);
        let e = 0,
          tooth = -1;
        layer(x, r, 0.34, () => motor(noise()));
        layer(x, r, 0.4, t => {
          if (Math.floor(t * 25) !== tooth) {
            tooth = Math.floor(t * 25);
            e = (tooth % 5 ? 0.55 : 1) * (0.75 + 0.25 * Math.random());
          }
          e *= 1 - 190 / r;
          return gear(noise() * e);
        });
        layer(x, r, 0.11, () => sheet(noise()));
        seamless(x, Math.round(r * LAP));
      }),
    chunk: () =>
      render(0.44, (x, r) => {
        // the type meets the paper, the iron answers, and a ratchet takes the next tooth
        const ratchet = tuned(r, 2350, 260),
          sheet = tuned(r, 3700, 2600);
        layer(x, r, 0.7, thump(r, 47, 88, 44, 17));
        for (const [hz, width, loud] of [
          [213, 22, 0.3],
          [439, 28, 0.26],
          [977, 40, 0.2],
          [1690, 55, 0.13],
        ]) {
          const iron = tuned(r, hz, width);
          layer(x, r, loud, t => iron(noise() * Math.exp(-t * 480)));
        }
        layer(x, r, 0.13, t => sheet(noise()) * Math.min(1, t * 60) * Math.exp(-t * 13));
        layer(x, r, 0.2, t => ratchet(t > 0.2 ? noise() * Math.exp(-(t - 0.2) * 420) : 0));
      }),
    cut: () =>
      render(0.5, (x, r) => {
        // a long blade comes down through the sheet and meets the wood
        const AT = 0.085,
          thin = tuned(r, 5300, 2600),
          mid = tuned(r, 2200, 900),
          wood = tuned(r, 236, 80),
          drop = thump(r, 52, 120, 52, 22),
          blade = t => (t < AT ? (t / AT) ** 2 : Math.exp(-(t - AT) * 75));
        layer(x, r, 0.34, t => thin(noise() * blade(t)));
        layer(x, r, 0.3, t => mid(noise() * blade(t)));
        layer(x, r, 0.75, t => (t > AT ? drop(t - AT) : 0));
        layer(x, r, 0.4, t => wood(t > AT ? noise() * Math.exp(-(t - AT) * 300) : 0));
      }),
    clatter: () =>
      render(1.9, (x, r) => {
        // lead type on a wooden table: small, hard, and thinning out
        for (let k = 0; k < 34; k++) {
          const at = Math.floor((0.42 + 1.2 * Math.random() ** 1.5) * r),
            hard = 0.25 + Math.random() * 0.75,
            ring = tuned(r, 1900 + Math.random() * 3200, 160),
            wood = tuned(r, 320 + Math.random() * 260, 240);
          for (let i = 0; i < r * 0.06 && at + i < x.length; i++) {
            const v = noise() * Math.exp((-i / r) * 420);
            x[at + i] += (ring(v) * 0.5 + wood(v) * 1.2) * hard * 0.8;
          }
        }
      }),
    tok: () =>
      render(0.16, (x, r) => {
        const a = tuned(r, 880, 70),
          b = tuned(r, 2370, 160);
        for (let i = 0; i < x.length; i++) {
          const v = noise() * Math.exp((-i / r) * 700);
          x[i] = (a(v) * 2.4 + b(v) * 0.7) * 1.3;
        }
      }),
    shutter: () =>
      render(0.24, (x, r) => {
        const a = tuned(r, 2600, 1500),
          b = tuned(r, 5200, 2400),
          c = tuned(r, 700, 500);
        for (let i = 0; i < x.length; i++) {
          const t = i / r,
            e = Math.exp(-t * 210) + (t > 0.075 ? Math.exp(-(t - 0.075) * 150) * 0.85 : 0),
            v = noise() * e;
          x[i] = a(v) * 0.9 + b(v) * 0.6 + c(v) * 0.7;
        }
      }),
    cough: () =>
      render(0.62, (x, r) => {
        const a = tuned(r, 780, 420),
          b = tuned(r, 1500, 700),
          c = tuned(r, 3100, 1400);
        for (let i = 0; i < x.length; i++) {
          const t = i / r,
            e = Math.min(1, t * 160) * Math.exp(-t * 17) + (t > 0.27 ? Math.min(1, (t - 0.27) * 130) * Math.exp(-(t - 0.27) * 13) * 0.75 : 0),
            v = noise() * e;
          x[i] = (a(v) * 1.1 + b(v) * 0.8 + c(v) * 0.35) * 1.1;
        }
      }),
    hoho: () =>
      render(0.95, (x, r) =>
        sing(
          x,
          r,
          [
            [0.02, 0.3, 118, 'o'],
            [0.46, 0.36, 108, 'o'],
          ],
          0.8,
        ),
      ),
    haha: () =>
      render(1.7, (x, r) => {
        for (const [f0, late, loud] of [
          [122, 0, 0.42],
          [228, 0.05, 0.3],
          [176, 0.11, 0.3],
          [262, 0.02, 0.22],
          [104, 0.08, 0.32],
        ])
          sing(
            x,
            r,
            [0, 1, 2, 3, 4, 5].map(i => [late + i * 0.235 * (1 + (f0 % 7) * 0.012), 0.19, f0 * (1.14 - i * 0.035), 'a']),
            loud,
          );
      }),
  };
  function sing(x, r, notes, loud) {
    // a simple throat: a buzz, a little breath, three resonances
    const VOWEL = {
      o: [
        [480, 90],
        [840, 110],
        [2500, 200],
      ],
      a: [
        [760, 110],
        [1240, 130],
        [2600, 220],
      ],
    };
    for (const [at, secs, f0, vowel] of notes) {
      const fs = VOWEL[vowel].map(([hz, w], i) => [tuned(r, hz * (f0 > 200 ? 1.14 : 1), w), [1, 0.7, 0.35][i]]);
      let p = 0;
      const n = Math.floor(secs * r),
        a = Math.floor(at * r);
      for (let i = 0; i < n + r * 0.05 && a + i < x.length; i++) {
        const t = i / r,
          e = i < n ? Math.min(1, t * 26) * Math.min(1, ((n - i) / r) * 14) : 0,
          h = Math.exp(-t * 30) * 0.5;
        p = (p + (f0 * (1 - (0.16 * t) / secs)) / r) % 1;
        const buzz = (p < 0.55 ? Math.sin((Math.PI * p) / 0.55) ** 2 : 0) - 0.27,
          v = buzz * e + noise() * (h + 0.03) * (i < n ? 0.5 : 0);
        let y = 0;
        for (const [f, g] of fs) y += f(v) * g;
        x[a + i] += y * loud * 1.5;
      }
    }
  }
  const get = name => {
    if (!made.has(name)) made.set(name, MAKE[name]());
    return made.get(name);
  };

  const SHUT = [0, 0, 0],
    at = () => {
      const t = ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0) - from;
      return (src && t >= 0 && env[Math.floor(t * 50)]) || SHUT;
    };
  // A call of two: the recording is cut where it is quietest between them, so that each "ho" can wait for its own beat
  const halves = new Map();
  const cut = buffer => {
    if (halves.has(buffer)) return halves.get(buffer);
    const x = buffer.getChannelData(0),
      hop = Math.round(buffer.sampleRate / 100),
      e = [];
    for (let i = 0; i + hop <= x.length; i += hop) {
      let sum = 0;
      for (let j = i; j < i + hop; j++) sum += x[j] * x[j];
      e.push(Math.sqrt(sum / hop));
    }
    const top = Math.max(...e);
    let from = e.findIndex(v => v > top * 0.3),
      to = e.length - 1,
      low = -1;
    while (to > from && e[to] < top * 0.08) to--;
    for (let i = from + 8; i < to - 8; i++) if (low < 0 || e[i] < e[low]) low = i;
    const next = low < 0 ? 0 : Math.max(...e.slice(low, to + 1));
    let second = low;
    while (second >= 0 && second < to && e[second] < next * 0.3) second++;
    const two = low >= 0 && e[low] < Math.min(top, next) * 0.6;
    const parts = two
      ? [
          { from: from / 100, secs: (low - from) / 100, gain: 1 },
          { from: second / 100, secs: (to - second) / 100 + 0.06, gain: Math.min(1.7, top / next) },
        ]
      : [{ from: from / 100, secs: (to - from) / 100 + 0.06, gain: 1 }];
    halves.set(buffer, parts);
    return parts;
  };
  let loop = null,
    air = null, // the quiet room
    tock = false,
    last = -1;
  const sound = {
    ctx,
    band,
    get off() {
      return off;
    },
    set off(v) {
      off = v;
      out.gain.setTargetAtTime(v ? 0 : 1, ctx.currentTime, 0.03);
    },
    // a room with a ceiling fan, under everything until somebody laughs
    async room(on) {
      if (!on) {
        air?.stop?.(ctx.currentTime, 0.06);
        air = null;
        return;
      }
      if (air) return;
      const mine = (air = {});
      await clips.load(['quiet']);
      if (air !== mine) return;
      air = clips.play('quiet', { gain: LOUD.quiet, from: 0.15, loop: [0.15, 24.15] });
      if (!air) return;
      air.vol.gain.setValueAtTime(0, ctx.currentTime);
      air.vol.gain.linearRampToValueAtTime(LOUD.quiet, ctx.currentTime + 1.5);
    },
    tick(alone) {
      clips.play((tock = !tock) ? 'tick' : 'tock', { gain: alone ? LOUD.tickAlone : LOUD.tick });
    },
    slip(k = 1) {
      // what escapes past his moustache, never the same one twice
      last = (last + 1 + Math.floor(Math.random() * (SLIPS.length - 1))) % SLIPS.length;
      clips.play(SLIPS[last], { gain: LOUD.slip * k, rate: 0.95 + Math.random() * 0.1 });
    },
    swell(secs = 2.4) {
      // the page is about to burst. It ends when the seconds are over
      const b = clips.get('swell');
      if (b) clips.play('swell', { gain: LOUD.swell, from: Math.max(0, b.duration - secs) });
    },
    call(buffer, when, beat) {
      cut(buffer).forEach((q, i) => {
        const s = ctx.createBufferSource(),
          g = ctx.createGain(),
          at = Math.max(ctx.currentTime, when + i * beat),
          end = at + Math.min(q.secs, beat * 1.5);
        s.buffer = buffer;
        g.gain.setValueAtTime(LOUD.hoho * q.gain, at);
        g.gain.setValueAtTime(LOUD.hoho * q.gain, end - 0.05);
        g.gain.linearRampToValueAtTime(0, end);
        s.connect(g).connect(out);
        s.start(at, q.from, end - at + 0.02);
      });
    },
    hum(name, { gain = LOUD[name], rate = 1, late = 0 } = {}) {
      try {
        const s = ctx.createBufferSource(),
          g = ctx.createGain();
        s.buffer = get(name);
        s.playbackRate.value = rate;
        g.gain.value = gain;
        s.connect(g).connect(out);
        s.start(ctx.currentTime + late);
        return s.buffer.duration / rate;
      } catch {
        return 0;
      }
    },
    made: name => get(name),
    press(speed) {
      // 0 stops it; otherwise how fast the rollers turn
      if (!speed) {
        if (loop) {
          loop.g.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
          const s = loop.s;
          setTimeout(() => {
            try {
              s.stop();
            } catch {
              /* already */
            }
          }, 700);
          loop = null;
        }
        return;
      }
      if (!loop) {
        const s = ctx.createBufferSource(),
          g = ctx.createGain();
        s.buffer = get('press');
        s.loop = true;
        s.loopEnd = s.buffer.duration - LAP;
        g.gain.value = 0;
        s.connect(g).connect(out);
        s.start();
        loop = { s, g };
      }
      loop.s.playbackRate.setTargetAtTime(0.35 + speed * 0.95, ctx.currentTime, 0.12);
      loop.g.gain.setTargetAtTime((0.06 + speed * 0.2) * LOUD.press, ctx.currentTime, 0.12);
    },
    async fetch(what) {
      const r = await fetch(what).catch(() => null);
      if (!r?.ok) return null;
      const type = r.headers.get('content-type') || '',
        bytes = await r.arrayBuffer().catch(() => null);
      if (!bytes || bytes.byteLength < 400 || /html|json/.test(type)) return null;
      return /octet|l16|pcm/.test(type) ? raw(bytes) : ctx.decodeAudioData(bytes).catch(() => null);
    },
    async play(buffer, { gain = LOUD.voice, late = 0.02 } = {}) {
      sound.hush();
      const mine = turn,
        x = buffer.getChannelData(0),
        hop = Math.round(buffer.sampleRate / 50);
      env = [];
      for (let i = 0; i < x.length; i += hop) {
        let e = 0,
          turns = 0;
        const end = Math.min(i + hop, x.length);
        for (let j = i; j < end; j++) {
          e += x[j] * x[j];
          if (j && x[j] >= 0 !== x[j - 1] >= 0) turns++;
        }
        const hz = turns * 25; // how often the wave crosses zero: low for "oh" and "oo", higher for "ah", far higher for "ss"
        env.push([loudness(Math.sqrt(e / (end - i))), Math.max(0, Math.min(1, (900 - hz) / 500)), Math.max(0, Math.min(1, (hz - 2200) / 1600))]);
      }
      src = ctx.createBufferSource();
      const g = ctx.createGain();
      g.gain.value = gain;
      src.buffer = buffer;
      src.connect(g).connect(out);
      from = ctx.currentTime + late;
      src.start(from);
      await new Promise(r => setTimeout(r, (late + buffer.duration) * 1000));
      while (mine === turn && ctx.state === 'running' && ctx.currentTime < from + buffer.duration) await new Promise(r => setTimeout(r, 30));
      return mine === turn;
    },
    level: () => at()[0],
    shape: () => at().slice(1),
    hush() {
      turn++;
      try {
        src?.stop();
      } catch {
        /* it had not begun */
      }
      src = null;
      env = [];
    },
  };
  function raw(bytes) {
    const v = new DataView(bytes),
      head = bytes.byteLength > 44 && v.getUint32(0) === 0x52494646 ? 44 : 0,
      n = (bytes.byteLength - head) >> 1,
      b = ctx.createBuffer(1, Math.max(1, n), 24000),
      x = b.getChannelData(0);
    for (let i = 0; i < n; i++) x[i] = v.getInt16(head + i * 2, true) / 32768;
    return b;
  }
  return sound;
}

// The device's own voice, used only while there is no recording: gives { seconds, done } or null.
export function deviceVoice(text, lang, { rate = 0.9, pitch = 0.75 } = {}) {
  const v = window.speechSynthesis,
    all = v?.getVoices().filter(q => q.lang.toLowerCase().startsWith(lang)) || [];
  if (!all.length) return null;
  const u = new SpeechSynthesisUtterance(text);
  u.voice =
    all.find(
      q =>
        /IN/.test(q.lang) &&
        /male|rishi|prabhat|madhur|hemant|kumar|pradeep|mohan|manohar|valluvar|midhun|niranjan|bashkar/i.test(q.name) &&
        !/female/i.test(q.name),
    ) ||
    all.find(q => /IN/.test(q.lang)) ||
    all[0];
  u.lang = u.voice.lang;
  u.rate = rate;
  u.pitch = pitch;
  const seconds = text.length / 12.5 / rate + 0.35;
  const done = new Promise(r => {
    const t = setTimeout(r, seconds * 2300 + 2500);
    u.onend = u.onerror = () => {
      clearTimeout(t);
      r();
    };
  });
  v.cancel();
  v.speak(u);
  return { seconds, done };
}
