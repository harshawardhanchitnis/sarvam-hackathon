// A small wedding band for the laughing minute, all on one clock: 144 beats a minute, so a minute is exactly 36 bars of four.
//
//   const band = openBand(ctx, out);         // inside a tap
//   band.load();                             // about 1.3 MB. Call it while he reads
//   band.burst();                            // somebody laughed: the band falls in through the door, then waits, going round
//   const at = band.minute({ mic: true });   // the audio time of beat 1 of the minute, before it begins. null: not loaded, use your own clock
//   band.minute({ mic: true, from: 104 }) // begins at beat 105, for a rehearsal or the film. It still returns where beat 1 would have been
//   band.beat(at, 8)                         // the audio time of beat 9 (counted from 0)
//   band.finale();                           // when the microphone is off: the whole tune. Call it in the last second of the minute to join on exactly, or earlier to cut in
//   band.hush(seconds)                       // everything stops
//   band.levels.burst = 1.5                  // every loudness is in LEVELS, below
//
// While people laugh, the band plays only under 120 Hz and over 9 kHz, where the laugh detector does not listen: louder than that, it
// hid the laughing. Without a microphone nobody has to be heard, so the rest of the band ('minute-more') plays too.
import { lead, openClips } from './clips.js';

export const BEAT = 60 / 144, BAR = 4 * BEAT;
// Where the groups of the minute begin and how long they are, in beats: clap, sky, phone, belly. He calls on the first two beats of each.
export const GROUPS = [[0, 8], [8, 8], [16, 8], [24, 8], [32, 12], [44, 12], [56, 12], [68, 12], [80, 12], [92, 12], [104, 40]];
// How loud everything is. Measured through one desk() for the page: he reads at about -14 LUFS and calls "ho ho" 5 dB over the band; the
// burst is the loudest moment of all; the band is 11 dB under him while he speaks. voice, hoho and the room are for the page to use.
export const LEVELS = { voice: 0.7, hoho: 1.35, burst: 2.1, vamp: 0.75, minute: 0.62, more: 0.54, finale: 1.4, quiet: 0.5, tick: 0.35, tickAlone: 0.8, swell: 0.45, slip: 0.7 };
// The first moment on the grid (start + n * step) that is still at least `ahead` away.
export const nextOn = (start, step, now, ahead = 0.12) => start + Math.max(0, Math.ceil((now + ahead - start) / step - 1e-9)) * step;

export function openBand(ctx, out, base = new URL('../paper/music/', import.meta.url).href) {
  const desk = ctx.createDynamicsCompressor(), vol = ctx.createGain(); desk.threshold.value = -9; desk.ratio.value = 4; desk.attack.value = 0.004; desk.release.value = 0.16; vol.connect(desk).connect(out);
  const clips = openClips(ctx, vol, base); let on = [], loop = null, began = null; const L = { ...LEVELS };
  // Safari leaves a little silence before every mp3, the same for all of them. The burst begins with a hit, so it shows how much.
  const late = () => lead(clips.get('burst') || clips.get('minute'), 0);
  const start = (name, when, { skip = 0, loop, gain = L[name] } = {}) => { const by = late(), s = clips.play(name, { when, gain, from: by + skip, loop: loop && loop.map(t => t + by) }); if (s) on.push(s); return s; };
  const quit = (at, fade) => { for (const s of on) s.stop(at, fade); on = []; };
  return {
    out: vol, levels: L, beat: (at, n) => at + n * BEAT,
    load: ({ mic = true } = {}) => clips.load(['burst', 'vamp', 'minute', 'finale', ...(mic ? [] : ['minute-more'])]),
    get ready() { return clips.has('burst', 'vamp', 'minute'); },
    level: (v, secs = 0.2) => vol.gain.setTargetAtTime(v, ctx.currentTime, secs / 3),
    burst(when = ctx.currentTime + 0.02) {
      if (!clips.has('burst', 'vamp')) return null;
      quit(when, 0.03); start('burst', when); const v = start('vamp', when + 2 * BAR, { loop: [2 * BAR, 4 * BAR], skip: 2 * BAR }); loop = { at: when, v }; return when;
    },
    minute({ mic = true, ahead = 0.12, from = 0 } = {}) {
      if (!clips.has('minute')) return null;
      const at = loop ? Math.max(nextOn(loop.at, BAR, ctx.currentTime, ahead), loop.at + 2 * BAR) : ctx.currentTime + ahead;
      if (loop) { loop.v?.stop(at - 0.01, 0.03); on = on.filter(s => s !== loop.v); loop = null; }
      const skip = from * BEAT; start('minute', at, { skip }); if (!mic) start('minute-more', at, { skip, gain: L.more }); began = at - skip; return began;
    },
    finale() {
      if (!clips.has('finale')) { quit(ctx.currentTime, 0.6); return null; }
      const end = began == null ? null : began + 144 * BEAT, now = ctx.currentTime, at = end != null && now > end - 1 ? Math.max(end, now + 0.01) : began != null ? nextOn(began, BEAT, now, 0.05) : now + 0.05;
      quit(at, 0.05); start('finale', at); began = null; loop = null; return at;
    },
    hush(secs = 0.5) { quit(ctx.currentTime, secs); loop = null; began = null; },
  };
}
