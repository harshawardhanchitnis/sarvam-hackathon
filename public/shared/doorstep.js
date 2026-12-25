// The sounds of a doorstep before sunrise, and the song that everybody's guesses make together.
//
//   const door = openDoorstep(ctx, desk(ctx));  // inside a tap. desk: one limiter for the page, so send the voices through it too
//   door.load();                             // about 700 KB, in the background
//   door.dawn(true)                          // the morning: a drone, sparrows, a temple bell far away. false: it fades
//   door.pour(level)                         // flour running from a hand, 0 to 1. Call it every frame, 0 when nothing is poured
//   door.land(pan)  door.broom()  door.bowl(true | false)  door.bell()
//   door.sing(melody(buffer, words, i), when)     // plucked strings under a voice: a deep note, then a tune that follows the voice
//   door.join()                              // the line closes: the string climbs home and the bell rings
//   door.still(true)                         // absolute silence, at once. Use it before the visitor's microphone opens, or it records us
//   door.levels.sing = 0.8                   // every loudness is in LEVELS, below
import { openClips } from './clips.js';

// Bowli, a raga for the hour before sunrise: sa, komal re, ga, pa, komal dha. Sa is D.
export const SA = 146.832, RAGA = [0, 1, 4, 7, 8];
export const pitch = step => SA * 2 ** ((RAGA[((step % 5) + 5) % 5] + 12 * Math.floor(step / 5)) / 12);
// How loud everything is. Measured against a voice at -15 LUFS: strings 10 dB under it, the morning 20, a landing word 18.
export const LEVELS = { dawn: 0.55, under: 0.55, sing: 0.95, root: 0.5, pour: 0.5, land: 0.85, broom: 0.6, bowl: 0.6, bell: 0.7, loop: 0.35, join: 0.3 };
const middle = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

// How high a voice is between two moments, in hertz, or null where there is no tone in it (a whisper, an s, silence).
export function voiced(x, rate, from, to) {
  const cut = Math.max(1, Math.floor(rate / 8000)), r = rate / cut, n = Math.round(0.04 * r), lo = Math.floor(r / 420), hi = Math.ceil(r / 72), got = [];
  for (let t = from; t + 0.04 + hi / r <= to + 0.02 && got.length < 24; t += 0.022) {
    const at = Math.round(t * rate), s = new Float32Array(n + hi); if (at < 0 || at + (n + hi) * cut > x.length) continue;
    for (let i = 0; i < s.length; i++) { let v = 0; for (let k = 0; k < cut; k++) v += x[at + i * cut + k]; s[i] = v / cut; }
    let e0 = 0; for (let i = 0; i < n; i++) e0 += s[i] * s[i]; if (e0 / n < 2e-6) continue;
    const c = new Float32Array(hi + 1); let top = 0; for (let l = lo; l <= hi; l++) { let a = 0, e = 0; for (let i = 0; i < n; i++) { a += s[i] * s[i + l]; e += s[i + l] * s[i + l]; } c[l] = a / Math.sqrt(e0 * e + 1e-12); top = Math.max(top, c[l]); }
    if (top < 0.55) continue; for (let l = lo + 1; l < hi; l++) if (c[l] > top * 0.88 && c[l] >= c[l - 1] && c[l] >= c[l + 1]) { got.push(r / l); break; }          // the first good peak, or it hears an octave too low
  }
  const m = got.length > 1 ? middle(got) : 0; return m && got.filter(f => Math.abs(12 * Math.log2(f / m)) < 2).length >= got.length * 0.5 ? m : null;          // no clear tone, no guess
}
// The tune under a voice: one note for a short word, up to three for a long one. The voice decides where it goes up and down, and how far
// compared with its own calmest and most excited moments; the raga decides which notes there are. Gives [{ word, at, step, loud }].
// turn: which voice this is, so that the song climbs from guess to guess and always comes to rest on a note that can end a line.
const CLIMB = [0, 1, 2, 2, 3, 4, 5, 3], REST = [0, 2, 3], REACH = 3.4, PART = 0.62;
const rests = step => REST.includes(((step % 5) + 5) % 5);
export function melody(buf, words, turn = 0) {
  const x = buf.getChannelData(0), bits = words.flatMap((w, word) => { const n = Math.max(1, Math.min(3, Math.round((w.end - w.start) / PART))), d = (w.end - w.start) / n; return Array.from({ length: n }, (_, k) => ({ word, at: w.start + k * d, loud: k ? 0.6 : word ? 0.85 : 1, hz: voiced(x, buf.sampleRate, w.start + k * d, w.start + (k + 1) * d) })); }).filter((b, i, all) => b.hz || !i || all[i - 1].word !== b.word);
  const known = bits.filter(b => b.hz).map(b => b.hz), own = known.length ? middle(known) : 0, home = CLIMB[turn % CLIMB.length]; for (const b of bits) { while (b.hz > own * 1.68) b.hz /= 2; while (b.hz && b.hz < own / 1.68) b.hz *= 2; b.up = b.hz ? 12 * Math.log2(b.hz / own) : null; }          // nobody jumps that far in one breath: it was heard an octave off
  const far = Math.max(0, ...bits.map(b => Math.abs(b.up ?? 0))), stretch = Math.max(0.5, Math.min(1.7, REACH / Math.max(far, 0.1))); let last = home, was = 0;
  bits.forEach((b, i) => {
    let step = b.up == null ? last : home + Math.round(b.up * stretch); if (i && step === last && b.up != null && Math.abs(b.up - was) > 0.3) step += Math.sign(b.up - was);          // it moved, so the tune moves
    if (i) step = Math.max(last - 4, Math.min(last + 4, step)); step = Math.max(-3, Math.min(9, step));
    if (i === bits.length - 1 && !rests(step)) { const way = b.up != null && b.up < was ? -1 : 1; for (const d of [way, -way, 2 * way, -2 * way]) if (rests(step + d) && step + d >= -3 && step + d <= 9) { step += d; break; } }
    b.step = last = step; if (b.up != null) was = b.up;
  });
  return bits.map(({ word, at, step, loud }) => ({ word, at, step, loud }));
}

export function openDoorstep(ctx, out, base = new URL('../line/sound/', import.meta.url).href) {
  const vol = ctx.createGain(), bed = ctx.createGain(), dip = ctx.createGain(), flour = ctx.createGain(), L = { ...LEVELS }; vol.connect(out); bed.gain.value = 0; flour.gain.value = 0; bed.connect(dip).connect(vol); flour.connect(vol);
  const clips = openClips(ctx, vol, base); let morning = null, stream = null, wanted = false, lands = 0, loops = 0;
  const later = () => { if (wanted && !morning && clips.has('dawn')) morning = clips.play('dawn', { to: bed, loop: [0.15, 44.15], from: 0.15 }); if (!stream && clips.has('pour')) stream = clips.play('pour', { to: flour, loop: [0.15, 5.15], from: 0.15 }); };
  const string = (step, when, gain = L.loop, pan = 0) => { const f = pitch(step), high = f > SA * 1.5; return clips.play(high ? 'string-high' : 'string-low', { when, gain, pan, rate: f / (high ? SA * 2 : SA) }); };
  return {
    out: vol, levels: L, string,
    load: async () => { const a = clips.load(['pour', 'bowl-down', 'bowl-up', 'land1', 'land2', 'land3', 'land4', 'broom', 'string-low', 'string-high']).then(ok => { later(); return ok; }), b = clips.load(['dawn', 'bell']).then(ok => { later(); return ok; }); return (await a) && (await b); },
    dawn(on) { wanted = on; later(); bed.gain.setTargetAtTime(on ? L.dawn : 0, ctx.currentTime, on ? 1.6 : 0.5); },
    pour(level) { const v = Math.max(0, Math.min(1, level)); flour.gain.setTargetAtTime(v < 0.02 ? 0 : L.pour * (0.2 + v ** 0.7), ctx.currentTime, v < 0.02 ? 0.05 : 0.025); stream?.src.playbackRate.setTargetAtTime(0.9 + 0.22 * v, ctx.currentTime, 0.05); },
    land: (pan = 0, when) => clips.play(`land${1 + (lands++ % 4)}`, { gain: L.land, pan, when, rate: 0.94 + 0.12 * Math.random() }),
    loop: (pan = 0, when) => string([0, 2, 3, 5, 7][loops++ % 5], when, L.loop, pan),
    broom() { loops = 0; return clips.play('broom', { gain: L.broom }); }, bowl: down => clips.play(down ? 'bowl-down' : 'bowl-up', { gain: L.bowl }), bell: when => clips.play('bell', { gain: L.bell, when }),
    sing(tune, when = ctx.currentTime) {
      if (!tune.length) return []; const from = when + tune[0].at, end = when + tune.at(-1).at + 0.9;          // the morning steps back while somebody speaks
      dip.gain.setTargetAtTime(L.under, Math.max(ctx.currentTime, from - 0.25), 0.12); dip.gain.setTargetAtTime(1, Math.max(ctx.currentTime, end), 0.5);
      return [string(-5, from, L.sing * L.root), ...tune.map((n, i) => string(n.step, when + n.at, L.sing * n.loud, i % 2 ? 0.35 : -0.35))];
    },
    join(when = ctx.currentTime + 0.05) { [0, 2, 3, 5, 7, 8, 10].forEach((s, i) => string(s, when + i * 0.16, L.join * (1 + i * 0.15), (i % 2 ? 1 : -1) * 0.3)); const last = when + 1.12; clips.play('bell', { when: last, gain: L.bell * 1.15 }); string(-5, last, L.join * 2); string(0, last, L.join * 2); string(5, last, L.join * 1.7); return last; },
    still(on) { vol.gain.cancelScheduledValues(ctx.currentTime); vol.gain.setTargetAtTime(on ? 0 : 1, ctx.currentTime, on ? 0.012 : 0.25); },
  };
}
