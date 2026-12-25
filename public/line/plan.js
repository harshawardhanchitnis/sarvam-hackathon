// Decides which stretch of the line belongs to whom, and how each voice moves the hand that draws it.
//
//   const plan = makePlan(shape, voices, { measure });       // was: an earlier plan of the same voices, to keep everything where it is and only change the times
//   plan.write(ink)                 // fills the painter's ink: when each point is drawn, how wide, and in whose colour
//   plan.hand(t)                    // where on the line the hand is at time t
//   plan.parts[i]                   // { voice, from, dir, length, start, end, roll, words: [{ text, d, come, go, loud, slow }] }
//
// A voice is { words: [{ text, start, end }], seconds, loud: [0..1 every 20 ms] }, in seconds from its own beginning.
import { NEVER } from './powder.js';
import { arrange } from './arrange.js';
import { apart, disorder, hang, lap, spread } from './hang.js';
export { hang, spread };
const HOP = .02, READ = 1.55, FALL = .55;                              // a word can be read for this long at least, its landing included; and how long it takes to fall
export const COLOURS = ['#ff4f95', '#ffc02e', '#8fa6ff', '#a2da52'], DEEP = ['#b01350', '#d98c0c', '#2a3ea6', '#2f7d36'];   // rani pink, turmeric, neel, leaf: bright for words, deep for the ground
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ease = u => { u = clamp(u); return u * u * (3 - 2 * u); };

// How much line a voice needs, in letter widths.
export const needs = (voice, measure) => Math.max(3, voice.words.reduce((s, w) => s + measure(w.text, .5, 0) + .42, .55));
// How fast the hand moves and how much it lets go, at this loudness. A pause in the voice is a pause in the hand.
export const speed = loud => loud < .06 ? .03 : .22 + .95 * loud ** .8;
export const heap = loud => .050 + .052 * loud ** 1.1;

// The points of the line inside a stretch, in the order the hand reaches them. Together the stretches use every point once.
export function points(shape, from, dir, length) {
  const { step, n } = shape, first = dir > 0 ? Math.ceil(from / step - 1e-6) : Math.ceil(from / step - 1e-6) - 1, last = dir > 0 ? Math.ceil((from + length) / step - 1e-6) - 1 : Math.ceil((from - length) / step - 1e-6), count = Math.max(0, (last - first) * dir + 1);
  return { first, count, index: k => ((first + dir * k) % n + n) % n, into: k => Math.max(0, ((first + dir * k) * step - from) * dir) };
}
// Where the line crosses itself, whichever stroke comes later climbs over the other. Gives the climb for every point.
export function climbs(shape, ink) {
  const { n, crossings } = shape, out = new Float32Array(n); for (const [i, j] of crossings) { const a = ink[i * 4], b = ink[j * 4]; if (a >= NEVER || b >= NEVER) continue; const top = b > a ? j : i; for (let k = -9; k <= 9; k++) { const q = (top + k + n) % n; out[q] = Math.max(out[q], Math.exp(-((k / 3.4) ** 2))); } } return out;
}

// The loops with a dot in them, and their colour. It goes by the ring they are in, so the finished figure is even.
export const loops = shape => shape.loops ||= (most => shape.faces.filter(f => f.dots).map(f => ({ ...f, dye: (most - f.ring) % COLOURS.length })))(Math.max(0, ...shape.faces.map(f => f.ring)));
// When each of them has flour all round, and whose hand closed it.
export function closings(shape, ink) {
  return loops(shape).map(f => { let at = -NEVER, by = 0; for (const i of f.points) if (ink[i * 4] > at) { at = ink[i * 4]; by = ink[i * 4 + 2]; } return { ...f, at, by }; });
}

export function makePlan(shape, voices, { starts = null, begin = 0, rate = 1, gap = .35, measure, close = false, most = 1.12, hold = 1.5, big = .70, fill = .93, plain = false, many = 1, level = () => false, weight = () => 1, was = null } = {}) {
  const want = voices.map(v => needs(v, measure)), sum = want.reduce((a, b) => a + b, 0) || 1, wrap = d => ((d % shape.length) + shape.length) % shape.length;
  const per = close ? shape.length / sum : Math.min(most, shape.length * fill / sum), em = Math.min(big, per * .88);         // floor units for each letter width
  let choices = null; const old = was?.shape === shape && was.parts.length === voices.length && was.per === per ? was : null, found = old ? old.places : arrange(shape, voices.map((v, i) => { const W = v.words.map(w => measure(w.text, .5, 0) + .42), all = W.reduce((a, b) => a + b, 0) || 1; let c = 0; return { length: want[i] * per, level: level(i), weight: weight(i), back: /[\u0600-\u06ff]/.test(v.words[0]?.text || ''), words: W.map(w => { c += w; return { at: (c - w / 2) / all, wide: w }; }) }; }), { many }), places = many > 1 && !old ? (choices = found)[0] : found;
  const parts = []; let clock = begin;
  voices.forEach((voice, i) => {
    const { from, dir, roll } = places[i], length = want[i] * per, start = starts ? starts[i] : clock, r = typeof rate === 'function' ? rate(i) : rate, seconds = Math.max(.3, voice.seconds) / r, n = Math.max(2, Math.ceil(voice.seconds / HOP)), sofar = new Float32Array(n + 1);
    const loudAt = t => { const k = t / HOP, a = Math.floor(k), l = voice.loud; if (!l?.length) return .5; const x = l[clamp(a, 0, l.length - 1)], y = l[clamp(a + 1, 0, l.length - 1)]; return x + (y - x) * (k - a); };
    for (let k = 0; k < n; k++) sofar[k + 1] = sofar[k] + speed(loudAt(k * HOP)); const all = sofar[n] || 1;
    const soft = t => { let s = 0, w = 0; for (let k = -4; k <= 4; k++) { const q = 1 - Math.abs(k) / 5; s += q * loudAt(clamp(t + k * HOP, 0, voice.seconds)); w += q; } return s / w; };
    const part = {
      i, voice, from, dir, roll, length, start, end: start + seconds, colour: voice.colour || COLOURS[i % COLOURS.length], soft, ...points(shape, from, dir, length),
      far(t) { const u = clamp((t - start) * r / HOP, 0, n), a = Math.min(n - 1, Math.floor(u)); return length * (sofar[a] + (sofar[a + 1] - sofar[a]) * (u - a)) / all; },     // distance into the stretch at time t
      when(d) { const x = clamp(d / length) * all; let lo = 0, hi = n; while (lo < hi) { const m = (lo + hi) >> 1; sofar[m] < x ? lo = m + 1 : hi = m; } const a = Math.max(1, lo); return start + (a - 1 + clamp((x - sofar[a - 1]) / (sofar[a] - sofar[a - 1] || 1))) * HOP / r; },
      on: d => from + dir * d, words: [],
    };
    const stay = typeof hold === 'function' ? hold(i) : hold;
    const hung = (right, steep) => hang(voice.words, { em, length, measure, soft, far: t => part.far(start + t / r), line: { shape, from, dir, right, steep } });
    // Its words for a picture that is turned by so much. Level, for somebody who sees the whole drawing at once, they may follow the line up to 49 degrees.
    part.seen = old?.parts[i].seen || new Map(); part.level = (turn = 0) => { const k = turn.toFixed(2); if (!part.seen.has(k)) part.seen.set(k, hung([Math.cos(turn), Math.sin(turn)], turn ? .80 : .66).map(w => ({ ...w, d: part.on(w.at) }))); return part.seen.get(k); };
    if (!plain) part.hung = old?.parts[i].hung || hung([Math.cos(roll), Math.sin(roll)]);
    part.time = w => { const come = Math.max(start + w.start / r, part.when(w.at - (w.leaf ? .3 * w.em : w.wide * .35))) + .05; return { ...w, d: part.on(w.at), come, go: Math.max(come + stay, start + seconds + stay * .35) }; };
    parts.push(part); clock = start + seconds + (typeof gap === 'function' ? gap(i) : gap);
  });
  const wait = i => typeof hold === 'function' ? hold(i) : hold, there = (p, q) => Math.abs(p.i - q.i) < 2 || p.start < q.end + wait(q.i) && q.start < p.end + wait(p.i);
  if (!plain) { if (!old?.parts[0]?.hung) apart(parts.map(p => p.hung), (i, j) => there(parts[i], parts[j])); for (const p of parts) p.words = p.hung.map(p.time); }
  // Nobody's words hang across somebody else's. The earlier ones fall in time for the later ones; if they have only just come, the later ones wait a moment.
  parts.forEach((p, j) => { for (const w of p.words) for (const q of parts.slice(0, j)) if (there(q, p) || q.end + 4 > w.come) for (const v of q.words) if (v.go + FALL > w.come && lap(v, w) > .1) { v.go = Math.max(v.come + READ, Math.min(v.go, w.come - FALL)); w.come = Math.max(w.come, v.go + FALL); w.go = Math.max(w.go, w.come + READ); } });
  const drawn = want.reduce((a, b) => a + b, 0) * per * (voices.length ? 1 : 0), plan = {
    shape, parts, em, per, drawn, places, choices, ends: { a: places.a ?? 0, b: places.b ?? 0 }, whole: drawn >= shape.length - shape.step * 2, end: parts.length ? parts.at(-1).end : begin,
    at: d => parts.find(p => wrap((d - p.from) * p.dir) < p.length) || null,
    now(t) { let k = -1; while (k + 1 < parts.length && parts[k + 1].start <= t) k++; return k; },
    hand(t) { const k = plan.now(t); return k < 0 ? parts[0]?.from ?? 0 : parts[k].on(parts[k].far(t)); },
    write(ink) {
      const { n } = shape; for (let i = 0; i < n; i++) { ink[i * 4] = ink[i * 4 + 3] = NEVER; ink[i * 4 + 1] = 0; ink[i * 4 + 2] = 0; }
      for (const p of parts) for (let k = 0; k < p.count; k++) {
        const d = p.into(k), left = p.length - d, t = p.when(d);
        const lift = Math.min(1, .80 + d * .5, .80 + left * .5) * (plan.whole ? 1 : .08 + .92 * ease(Math.min(wrap(plan.ends.a - p.on(d)), wrap(p.on(d) - plan.ends.b)) / 1.3));          // the hand comes down and lifts off; where the line stops for now, it runs out to a point
        ink.set([t, heap(p.soft((t - p.start) * (p.voice.seconds / Math.max(1e-3, p.end - p.start)))) * lift, p.i, NEVER], p.index(k) * 4);
      }
      return ink;
    },
  };
  return plan;
}
// The same with more patience, for films: hangs the words of the voices that matter most (see `weight`) in many good arrangements, and keeps the best.
export function bestPlan(shape, voices, options, tries = 40) {
  const { weight = () => 1 } = options, first = makePlan(shape, voices, { ...options, plain: true, many: Math.max(2, tries) }), as = places => ({ shape, per: first.per, places, parts: voices.map(() => ({})) }); let best = null;
  for (const places of first.choices) { let bad = places.cost * .02; for (const p of makePlan(shape, voices, { ...options, plain: true, was: as(places) }).parts) if (weight(p.i) > 1) p.level(p.roll || 1e-3).forEach((w, i, W) => { bad += (i ? disorder(W[i - 1], w) : 0) + (w.leaf ? .22 + .05 * w.cross : 0) + (1 - w.em / w.full); }); if (!best || bad < best.bad) best = { bad, places }; }
  return makePlan(shape, voices, { ...options, was: as(best.places) });
}
// A smooth path for the camera, looking both back and ahead of the hand: x, y, and how far to turn.
// What goes on around a moment, evened out. `of` gives a list of numbers for any moment, which may jump only where somebody begins:
// each stretch between two beginnings is added up on its own, so what comes out never jumps and never stutters.
export function around(plan, t, wide, of) {
  const cuts = [t - wide, ...plan.parts.map(p => p.start).filter(s => s > t - wide && s < t + wide).sort((a, b) => a - b), t + wide], sum = []; let all = 0;
  for (let i = 1; i < cuts.length; i++) for (let j = 0; j < 8; j++) { const a = cuts[i - 1], b = cuts[i], u = a + (b - a) * (j + .5) / 8, q = (b - a) * (1 + Math.cos(Math.PI * (u - t) / wide)); of(u).forEach((v, k) => { sum[k] = (sum[k] || 0) + v * q; }); all += q; }
  return sum.map(v => v / all);
}
export const follow = (plan, t, wide = .55) => [...around(plan, t, wide, u => { const p = plan.shape.at(plan.hand(u)); return [p.x, p.y]; }), ...around(plan, t, wide * 1.3, u => [plan.parts[Math.max(0, plan.now(u))]?.roll || 0])];
