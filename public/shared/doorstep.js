// The sounds of a doorstep before sunrise, and the song that everybody's guesses make together.
//
//   const door = openDoorstep(ctx, out);     // inside a tap
//   door.load();                             // about 700 KB, in the background
//   door.dawn(true)                          // the morning: a drone, sparrows, a temple bell far away. false: it fades
//   door.pour(level)                         // flour running from a hand, 0 to 1. Call it every frame, 0 when nothing is poured
//   door.land(pan)  door.broom()  door.bowl(true | false)  door.bell()
//   door.sing(melody(buffer, words, i), when)     // a plucked string under a voice: one note a word, following its own melody
//   door.join()                              // the line closes: the string climbs home and the bell rings
//   door.still(true)                         // absolute silence, at once. Use it before the visitor's microphone opens, or it records us
import { openClips } from './clips.js';

// Bowli, a raga for the hour before sunrise: sa, komal re, ga, pa, komal dha. Sa is D.
export const SA = 146.832, RAGA = [0, 1, 4, 7, 8];
export const pitch = step => SA * 2 ** ((RAGA[((step % 5) + 5) % 5] + 12 * Math.floor(step / 5)) / 12);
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
  return got.length > 1 ? middle(got) : null;
}
// One note for every word. The voice decides where the tune goes up and down; the raga decides which notes there are.
// turn: which voice this is, so that the song climbs from guess to guess and always comes to rest on a note that can end a line.
const CLIMB = [0, 1, 2, 2, 3, 4, 5, 3], REST = [0, 2, 3];
export function melody(buf, words, turn = 0) {
  const x = buf.getChannelData(0), tones = words.map(w => voiced(x, buf.sampleRate, w.start, w.end)), known = tones.filter(Boolean); const home = CLIMB[turn % CLIMB.length], own = known.length ? middle(known) : 0; let last = home;
  return words.map((w, i) => {
    let step = tones[i] ? home + Math.max(-4, Math.min(4, Math.round((12 * Math.log2(tones[i] / own)) / 1.9))) : last; step = Math.max(-3, Math.min(9, Math.max(last - 3, Math.min(last + 3, step))));
    if (i === words.length - 1) for (const d of [0, 1, -1, 2, -2]) if (REST.includes((((step + d) % 5) + 5) % 5)) { step += d; break; }
    last = step; return { at: w.start, step, loud: i ? 0.8 : 1 };
  });
}

export function openDoorstep(ctx, out, base = new URL('../line/sound/', import.meta.url).href) {
  const vol = ctx.createGain(), bed = ctx.createGain(), flour = ctx.createGain(); vol.connect(out); bed.gain.value = 0; flour.gain.value = 0; bed.connect(vol); flour.connect(vol);
  const clips = openClips(ctx, vol, base), ends = [0.35, 0.35]; let morning = null, stream = null, wanted = false, lands = 0;
  const later = () => { if (wanted && !morning && clips.has('dawn')) { morning = clips.play('dawn', { to: bed, loop: [0.15, 44.15], from: 0.15 }); } if (!stream && clips.has('pour')) stream = clips.play('pour', { to: flour, loop: [0.15, 5.15], from: 0.15 }); };
  const string = (step, when, gain = 0.5, pan = 0) => { const f = pitch(step), high = f > SA * 1.5; return clips.play(high ? 'string-high' : 'string-low', { when, gain, pan, rate: f / (high ? SA * 2 : SA) }); };
  return {
    out: vol, string,
    load: async () => { const a = clips.load(['pour', 'bowl-down', 'bowl-up', 'land1', 'land2', 'land3', 'land4', 'broom', 'string-low', 'string-high']).then(ok => { later(); return ok; }), b = clips.load(['dawn', 'bell']).then(ok => { later(); return ok; }); return (await a) && (await b); },
    dawn(on, gain = 0.5) { wanted = on; later(); bed.gain.setTargetAtTime(on ? gain : 0, ctx.currentTime, on ? 1.6 : 0.5); },
    pour(level) { const v = Math.max(0, Math.min(1, level)); flour.gain.setTargetAtTime(v < 0.02 ? 0 : 0.12 + 0.5 * v ** 0.7, ctx.currentTime, v < 0.02 ? 0.05 : 0.025); stream?.src.playbackRate.setTargetAtTime(0.9 + 0.22 * v, ctx.currentTime, 0.05); },
    land: (pan = 0, gain = 0.5) => clips.play(`land${1 + (lands++ % 4)}`, { gain, pan, rate: 0.94 + 0.12 * Math.random() }),
    broom: (gain = 0.6) => clips.play('broom', { gain }), bowl: down => clips.play(down ? 'bowl-down' : 'bowl-up', { gain: 0.6 }), bell: (gain = 0.7, when) => clips.play('bell', { gain, when }),
    sing: (tune, when, gain = 0.32) => tune.map((n, i) => string(n.step, when + n.at, gain * n.loud, i % 2 ? ends[1] : -ends[0])),
    join(when = ctx.currentTime + 0.05) { [0, 2, 3, 5, 7, 8, 10].forEach((s, i) => string(s, when + i * 0.16, 0.3 + i * 0.045, (i % 2 ? 1 : -1) * 0.3)); clips.play('bell', { when: when + 1.12, gain: 0.8 }); string(0, when + 1.12, 0.6); string(5, when + 1.12, 0.5); return when + 1.12; },
    still(on) { vol.gain.cancelScheduledValues(ctx.currentTime); vol.gain.setTargetAtTime(on ? 0 : 1, ctx.currentTime, on ? 0.012 : 0.25); },
  };
}
