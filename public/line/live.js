// A stretch drawn while someone speaks, from loudness alone. Nothing here waits for the network.
//
//   const live = openLive(stage, { from, dir, room, voice });
//   live.hear(level, now);          // once a frame, level from 0 to 1
//   live.stop(now);
//   live.say(words, now, {...});    // later, when the words are known: they rise out of the stretch, hang, and fall back in
import { NEVER } from './powder.js';
import { hang } from './hang.js';
import { clamp, climbs, heap, points, speed } from './plan.js';
import { measure } from './words.js';
const LANDS = .30, PACE = 5.2, HOP = .02;                              // seconds in the air; floor units a second at full voice

export function openLive(stage, { from, dir = 1, room, colour = '#fbf1df', voice = 200, before = [] }) {
  const { paint } = stage, { shape } = stage.plan, { step, n } = shape, all = points(shape, from, dir, room), track = [];     // track: [time, distance, loudness]
  let d = 0, last = null, drawn = 0, ended = false; paint.setVoice(voice, colour);
  // Everything already on the floor is older, so where this stretch crosses it, this one climbs over.
  const soon = paint.ink.slice(0, n * 4); for (let k = 0; k < all.count; k++) soon[all.index(k) * 4] = NEVER - 1 - all.count + k; paint.climb(climbs(shape, soon));
  const inked = (a, b) => { if (b <= a) return; const i = all.index(a), j = all.index(b - 1), lo = Math.min(i, j), hi = Math.max(i, j); if (hi - lo > b - a + 2) paint.inked(0, n); else paint.inked(lo, hi + 1); };
  const live = {
    voice, from, dir, before, first: all.first, get length() { return d; }, get end() { return from + dir * d; }, get hand() { return from + dir * d; }, get drawn() { return drawn; }, get ended() { return ended; },
    hear(level, now) {
      if (ended) return; if (last === null) { last = now; track.push([now, 0, level]); return; }
      const dt = clamp(now - last, 0, .1), was = d; d += Math.max(0, speed(level) - .02) * PACE * clamp((room - d) / 5) * dt; track.push([now, d, level]); const old = drawn;
      while (drawn < all.count && all.into(drawn) <= d) { const q = all.into(drawn), u = d > was ? clamp((q - was) / (d - was)) : 1; paint.ink.set([last + (now - last) * u + LANDS, heap(level) * Math.min(1, .5 + q * .9), voice, NEVER], all.index(drawn) * 4); drawn++; }
      inked(old, drawn); last = now;
    },
    // On a slow phone the hand falls behind the voice. When the recording is in, it draws what it missed, all at once.
    catchUp(loud, now) {
      const should = Math.min(room - .1, loud.reduce((s, l) => s + Math.max(0, speed(l) - .02) * PACE * HOP, 0)); if (should < d * 1.25 || should - d < .6) return; const was = d, old = drawn; d = should; track.push([now, d, .5]);
      while (drawn < all.count && all.into(drawn) <= d) { const q = all.into(drawn), u = (q - was) / (d - was); paint.ink.set([now + .08 + u * .55, heap(loud[Math.min(loud.length - 1, Math.floor(q / d * loud.length))]) * Math.min(1, .5 + q * .9, .5 + (d - q) * .9), voice, NEVER], all.index(drawn) * 4); drawn++; } inked(old, drawn);
    },
    // The hand lifts: whatever is still in the air lands thinner and thinner.
    stop(now) { if (ended) return; ended = true; const tail = Math.max(0, drawn - Math.ceil(.55 / step)); for (let k = tail; k < drawn; k++) { const i = all.index(k) * 4; if (paint.ink[i] > now - .1) paint.ink[i + 1] *= .45 + .55 * (drawn - k) * step / .55; } inked(tail, drawn); },
    far(t) { if (!track.length || t <= track[0][0]) return 0; for (let i = 1; i < track.length; i++) if (track[i][0] >= t) { const a = track[i - 1], b = track[i]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0] || 1); } return d; },
    loud(t) { let best = track[0]; for (const q of track) { if (q[0] > t) break; best = q; } return best?.[2] ?? .5; },
    // zero: the moment on the stage's clock when the recording began, since word times count from there.
    async say(words, now, { zero, colour: dye, stay = 3.2, right = [1, 0], big = .74 } = {}) {
      if (!words.length || d < .4) return []; await stage.words.ready(words.map(w => w.text).join('')); if (dye) paint.setVoice(voice, dye);
      const wide = words.reduce((s, w) => s + measure(w.text, .5, 0) + .34, 0), em = Math.min(big, .92 * d / wide), soft = t => live.loud(zero + t);
      const hung = hang(words, { em, length: d, measure, soft, far: t => live.far(zero + t + LANDS * .3), line: { shape, from, dir, right } }).map((w, i) => ({ at: w.at, wide: w.wide, w: stage.words.put({ ...w, d: from + dir * w.at, voice, right, come: now + .1 + i * .13, go: now + stay + i * .10, from: 'line', rush: 1.6 }) }));
      // Where a word falls back in, it leaves its colour.
      live.dye = () => { for (let k = 0; k < drawn; k++) { const q = all.into(k); let t = now + stay + .5, best = 1e9; for (const { at, wide: W, w } of hung) { const e = Math.max(0, Math.abs(at - q) - W / 2); if (e < best) { best = e; t = w.go + .3 + e * .22; } } paint.ink[all.index(k) * 4 + 3] = t; } inked(0, drawn); }; live.dye();
      return hung;
    },
    release(hung, at) { for (const { w } of hung) if (w.go > at) stage.words.release(w, at); live.dye?.(); },
    // Takes the stretch away again: it thins out and is gone, or, with `now`, at once. A new stretch may already be running over the same ground.
    clear(now = false) {
      if (live.loops) stage.empty(live.loops); const n = drawn, was = Array.from({ length: n }, (_, k) => paint.ink[all.index(k) * 4]); drawn = 0; let left = now ? 1 : 26;
      const thin = () => { left--; let some = false; for (let k = 0; k < n; k++) { const i = all.index(k) * 4; if (paint.ink[i] !== was[k]) continue; some = true; if (left > 0) paint.ink[i + 1] *= .84; else paint.ink.set([NEVER, 0, 0, NEVER], i); } if (!some) return; inked(0, n); if (left > 0) setTimeout(thin, 16); }; thin();
    },
  };
  return live;
}
