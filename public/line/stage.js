// The floor with everything on it. The page and the film both draw through this.
//
//   const stage = openStage(canvas);             // null without WebGL 2
//   stage.show(plan);                            // the line, its dots, its colours
//   stage.draw(t, { cam: { x, y, span, tilt, roll, px, py }, dawn, ... });
//
// `span` is how many floor units fit across the picture. `dawn` goes from 0, one lamp in the dark, to 1, the first sun.
import { openPowder, linear, NEVER } from './powder.js';
import { openWords } from './words.js';
import { clamp, climbs, closings, COLOURS, DEEP, ease, loops } from './plan.js';

const CLASH = [[1, .1, .5, .3], [.45, 1, .35, .5], [.35, .05, 1, .3], [.4, .3, .6, 1]], BARE = [.12, .05, .22, .1];          // how badly a word in each colour shows over each colour of loop, and over bare ground
const FLOUR = 220, DYE = 221;                                          // colour slots for loose flour and loose pigment
const mix = (a, b, u) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * u) : a + (b - a) * u;
const FLOOR = { floorA: linear('#1d1410'), floorB: linear('#54402f'), gold: linear('#ffb516'), stoneA: linear('#26272b'), stoneB: linear('#5d5b5a') };
const LIGHT = [                                                        // night with one lamp, the blue hour, the sky catching fire, the first sun
  { floor: .85, sky: [.050, .088, .215], glow: [.004, .010, .030], lampCol: [.42, .27, .14], sun: [.62, -.70, .22], sunCol: [0, 0, 0], dapple: .30, shadow: .84, vignette: 1.0, sheen: .8, diya: [15., 7.0, 2.3] },
  { floor: 1.05, sky: [.140, .200, .380], glow: [.120, .100, .160], lampCol: [.34, .21, .11], sun: [.62, -.70, .20], sunCol: [.34, .22, .28], dapple: .60, shadow: .72, vignette: .85, sheen: 1.0, diya: [12., 5.6, 1.9] },
  { floor: 1.45, sky: [.230, .205, .270], glow: [.720, .340, .200], lampCol: [.16, .10, .05], sun: [.66, -.68, .19], sunCol: [2.20, .88, .42], dapple: .74, shadow: .76, vignette: .75, sheen: 1.2, diya: [8.5, 3.9, 1.3] },
  { floor: 2.2, sky: [.185, .200, .275], glow: [.200, .140, .090], lampCol: [0, 0, 0], sun: [.70, -.62, .34], sunCol: [6.00, 4.15, 2.40], dapple: .90, shadow: .86, vignette: .45, sheen: 1.1, diya: [4.5, 2.1, .7] },
];
export function lightAt(dawn, x, y, span, { swing = 0 } = {}) {
  const u = clamp(dawn) * (LIGHT.length - 1), i = Math.min(LIGHT.length - 2, Math.floor(u)), a = LIGHT[i], b = LIGHT[i + 1], q = u - i, look = { ...FLOOR };
  for (const k in a) look[k] = mix(a[k], b[k], q);
  const reach = Math.min(span, 15), turn = -2.35 + swing; look.lamp = [x + Math.cos(turn) * .72 * reach, y + Math.sin(turn) * .72 * reach, .42 * reach]; look.pool = [x, y, span > 9 ? .62 * reach + (span - 9) * .75 : .62 * reach]; look.floorA = FLOOR.floorA.map(v => v * look.floor); look.floorB = FLOOR.floorB.map(v => v * look.floor); return look;
}

// A sparrow's shadow on its way over the ground, `u` seconds after it set out from one side: a few strokes, a glide, a few strokes.
export function sparrow(u, { from = [-17, -9], to = [17, 5], seconds = 1.7 } = {}) {
  if (u < 0 || u > seconds) return null; const k = u / seconds, dx = to[0] - from[0], dy = to[1] - from[1], sway = 1.1 * Math.sin(k * 5), glides = ease((k - .34) / .08) * (1 - ease((k - .60) / .08)), wing = (.62 + .38 * Math.cos(u * 2 * Math.PI * 9)) * (1 - glides) + .86 * glides;
  return [from[0] + dx * k - dy / 34 * sway, from[1] + dy * k + dx / 34 * sway, Math.atan2(dy, dx) + .16 * Math.cos(k * 5), Math.max(.18, wing)];
}
// A broom takes three strokes to cross the floor. `stroke`: how far across it is at part u of its time. `broomAt`: when it gets to each spot.
export const stroke = u => u > 0 && u < 1 ? u - .042 * Math.sin(6 * Math.PI * u) : u;
export function broomAt(shape, from, seconds, [a, b]) {
  const half = shape.radius + 2.4; return (x, y) => { const p = (x * a + y * b + half) / (2 * half); let lo = p - .05, hi = p + .05; for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; stroke(m) < p ? lo = m : hi = m; } return from + (p > 0 && p < 1 ? lo : p) * seconds; };
}
// quick: begins with a small copy of the ground, and stage.sharpen() fetches the real one later.
export function openStage(canvas, { quick = false, px, glyphs, grain, slots, small = false } = {}) {
  const paint = openPowder(canvas, { fine: !small, glyphs: glyphs || 2048, grain }); if (!paint) return null; const stage = makeStage(paint, { px: px || (small ? 54 : 80), slots });
  const load = (name, then) => new Promise(ok => { const i = new Image(); i.onload = () => { then(i); ok(true); }; i.onerror = () => ok(false); i.src = new URL(name, import.meta.url).href; }); const large = i => { if (i.width === 1536) return i; const c = document.createElement('canvas'); c.width = 1536; c.height = 1024; c.getContext('2d').drawImage(i, 0, 0, 1536, 1024); return c; }, full = () => load('ground.webp', i => paint.setGround(i)); let sharp = !quick; stage.ground = quick ? load('ground-small.webp', i => { if (!sharp) paint.setGround(large(i)); }) : full(); stage.sharpen = () => { if (!sharp) { sharp = true; full(); } }; stage.lamp = load('lamp.webp', i => paint.setLamp(i)); return stage;
}
export function makeStage(paint, { px, slots }) {
  const words = openWords(paint, null, { px, slots });
  let plan = null, queue = [], dots = null, last = -1e9; paint.setVoice(FLOUR, '#fbf1df'); DEEP.forEach((c, i) => paint.setVoice(DYE + i, c));
  const stage = {
    // blooms: when each loop fills, [{ t, x }], for whoever wants to give it a sound
    paint, words, ground: Promise.resolve(true), blooms: [], get plan() { return plan; },
    // dotted: when each dot is put down, as (distance from the middle) => seconds
    // mute: the line is drawn, but nobody's words show
    // now: only the times have changed since the last plan, and what has already happened by now stays as it is
    show(p, { dotted = r => -9 + r * 0, keep = false, mute = false, now = -NEVER } = {}) {
      if (p.shape !== plan?.shape) { paint.setShape(p.shape); words.setShape(p.shape); dots = new Float32Array(p.shape.dots.length * 4); }
      plan = p; p.shape.dots.forEach(([x, y, r], i) => dots.set([x, y, dotted(r, i), i ? .078 : -.18], i * 4));
      if (!keep) { p.write(paint.ink); paint.inked(0, p.shape.n); paint.climb(climbs(p.shape, paint.ink)); stage.fill(mute, now); } p.parts.forEach(q => paint.setVoice(q.i, q.colour)); stage.requeue(mute);
    },
    // Each loop fills with colour once its words have fallen. A voice's words wear the colour of a loop it closes, but never the last voice's.
    fill(mute = false, now = -NEVER) {
      stage.blooms = []; const mine = new Map(); for (const l of closings(plan.shape, paint.ink)) { if (paint.filled(l.id) <= now) continue; if (l.at >= NEVER) { paint.fill(l.id, NEVER, DEEP[l.dye]); continue; } mine.has(l.by) ? mine.get(l.by).push(l) : mine.set(l.by, [l]); }
      const fill = (l, t) => { paint.fill(l.id, t, DEEP[l.dye]); stage.blooms.push({ t, x: l.x }); }; let had = -1; for (const p of plan.parts) { const l = (mine.get(p.i) || []).sort((a, b) => a.at - b.at), drop = p.words.length && !mute ? Math.min(...p.words.map(w => w.go)) : p.end; if (!p.voice.colour) { const dyes = [...l].sort((a, b) => b.area - a.area).map(q => q.dye); had = dyes.find(d => d !== had) ?? (had + 1 + p.i % 2) % COLOURS.length; p.colour = COLOURS[had]; } l.forEach((q, k) => fill(q, Math.max(q.at, drop, now) + .15 + k * .22)); } stage.blooms.sort((a, b) => a.t - b.t);
    },
    // Gives a voice the colour that shows best over the loops its words will hang across, now that some of them are full.
    tint(voice, words, t) {
      const bad = [0, 0, 0, 0], full = loops(plan.shape).filter(l => paint.filled(l.id) < t); for (const w of words) { const [hx, hy] = w.leaf?.right || [1, 0]; for (let k = -2; k <= 2; k++) { const x = w.x + (hx * k / 5 * w.wide - hy * .3 * w.em), y = w.y + (hy * k / 5 * w.wide + hx * .3 * w.em), l = full.find(l => (l.x - x) ** 2 + (l.y - y) ** 2 < l.area * .32); bad.forEach((_, c) => { bad[c] += w.wide * (l ? CLASH[l.dye][c] : BARE[c]); }); } }
      paint.setVoice(voice, COLOURS[bad.indexOf(Math.min(...bad))]);
    },
    // Loops that a stretch drawn since then has closed. They fill from `at` on, one after another. Gives them back, so that they can be emptied again.
    close(at, every = .30) { const fresh = closings(plan.shape, paint.ink).filter(l => l.at < NEVER && paint.filled(l.id) >= NEVER).sort((a, b) => a.at - b.at); fresh.forEach((l, k) => { paint.fill(l.id, at + k * every, DEEP[l.dye]); stage.blooms.push({ t: at + k * every, x: l.x }); }); return fresh; },
    // Bare ground again, with nothing but the dots and the chalk.
    wipe() { for (let i = 0; i < plan.shape.n; i++) paint.ink.set([NEVER, 0, 0, NEVER], i * 4); paint.inked(0, plan.shape.n); for (const f of plan.shape.faces) paint.fill(f.id, NEVER); },
    empty(loops, at) { for (const l of loops) paint.empty(l.id, at); },
    requeue(mute = false) { queue = mute ? [] : plan.parts.flatMap(q => q.words.map(w => ({ ...w, voice: q.i, put: false }))); last = -1e9; },
    ready(p = plan) { return words.ready(p.parts.flatMap(q => q.words.map(w => w.text)).join('')); },
    dots: () => dots,
    // Where to stand so that the whole line sits inside a box of the picture. The box is given in parts of its width and height.
    whole(shape, { top = 0, bottom = 1, left = .04, right = .96, tilt = 0 } = {}) {
      const half = shape.half + .35, span = Math.max(2 * half / (right - left), 2 * half / ((bottom - top) * paint.height / paint.width));
      return { x: 0, y: 0, span, tilt, roll: 0, px: left + right - 1, py: 1 - (top + bottom) };
    },
    // The flour jumps as something runs along the line: from `at`, starting at time `from`, once round in `seconds`.
    hop(at, from, seconds, { grains = 5000, high = .7, voice = null } = {}) {
      const { shape } = plan, put = new Float32Array(grains * 12); let seed = 41; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, start = Math.round(at / shape.step);
      for (let k = 0; k < grains; k++) { const u = r(), i = ((start + Math.floor(u * shape.n)) % shape.n + shape.n) % shape.n, w = paint.ink[i * 4 + 1], x = shape.points[i * 4] + (r() - .5) * 2 * w, y = shape.points[i * 4 + 1] + (r() - .5) * 2 * w; put.set([x, y, x + (r() - .5) * .35, y + (r() - .5) * .35, high * (.12 + .88 * r() ** 2.4), .010 + .016 * r() ** 2, r(), 0, from + u * seconds + (r() - .4) * .16, .42 + .5 * r(), 1, voice ?? FLOUR], k * 12); }
      words.loose(put);
    },
    // A broom crosses the floor from one side to the other. Gives the `sweep` for draw(), and sends the flour flying.
    broom(from, seconds = .9, { dir = [.94, .34], grains = 5200 } = {}) {
      const { shape } = plan, half = shape.radius + 2.4, reaches = broomAt(shape, from, seconds, dir), put = []; let seed = 77; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, inkOf = i => paint.ink.subarray(i * 4, i * 4 + 4);
      const full = closings(shape, paint.ink).filter(l => paint.filled(l.id) < from); for (let k = 0; k < grains; k++) { const l = full.length && k % 3 === 0 ? full[Math.floor(r() * full.length)] : null, i = Math.floor(r() * shape.n), ink = inkOf(i); if (!l && ink[0] > from) continue; const w = l ? Math.sqrt(l.area) * .42 : ink[1], x = (l ? l.x : shape.points[i * 4]) + (r() - .5) * 2 * w, y = (l ? l.y : shape.points[i * 4 + 1]) + (r() - .5) * 2 * w, at = reaches(x, y) + (r() - .3) * .10, far = 1.6 + r() ** 1.8 * 10; put.push(x, y, x + dir[0] * far + (r() - .5) * 1.5, y + dir[1] * far + (r() - .5) * 1.5, .10 + r() * .55, .012 + .022 * r() ** 2, r(), 0, at, .30 + r() * .5, 2, l ? DYE + l.dye : FLOUR); }
      words.loose(new Float32Array(put));
      return t => t < from ? null : [dir[0], dir[1], -half - .8 + clamp(stroke((t - from) / seconds), 0, 1.2) * (2 * half + 1.6), 1.1];
    },
    draw(t, { cam, dawn = 0, look = null, lampAt = null, pulse = null, chalk, ledge = null, diya = null, own = null, bird = null, sweep = null, motes = 70, live = null, stream = true, bowls = [], foot = null, into = null, growing = null } = {}) {          // growing: whether any line is being drawn now. Whoever says it lets the painter save work on what stands still
      if (t < last - .001) for (const w of queue) w.put = false; last = t;
      for (const w of queue) if (!w.put && t > w.come - .7 && t < w.go + 1.4) { w.put = true; words.put({ ...w, right: [Math.cos(cam.roll || 0), Math.sin(cam.roll || 0)] }); } else if (t >= w.go + 1.4) w.put = true;
      const { step } = plan.shape, strands = [], going = live && !live.ended ? live : null, falling = [];
      for (const p of plan.parts) if (p.start <= t + .4) strands.push({ first: p.first, dir: p.dir, count: p.count, voice: p.i }); for (const l of live ? [...(live.before || []), live] : []) if (l.drawn) strands.push({ first: l.first, dir: l.dir, count: l.drawn, voice: l.voice });
      const air = { each: 26, fall: .34, high: .85 };
      if (stream && going) falling.push({ ...air, first: going.first + going.dir * Math.max(0, going.drawn - 44), dir: going.dir, count: Math.min(44, going.drawn) });
      else if (stream) for (const p of plan.parts) if (p.start <= t + .45 && t < p.end + .4) { const k = Math.max(0, Math.floor(p.far(t) / step) - 3); falling.push({ ...air, first: p.first + p.dir * k, dir: p.dir, count: Math.min(p.count - k, 50) }); }
      const spot = plan.shape.at(going ? going.hand : plan.hand(t)), L = look || lightAt(dawn, ...(lampAt || [spot.x, spot.y]), cam.span);
      paint.draw({ time: t, cam, look: L, strands, dots, pulse: pulse && [(pulse[0] / step % plan.shape.n + plan.shape.n) % plan.shape.n, pulse[1] / step, pulse[2], 0], chalk, ledge, diya, own, bird, sweep, motes, pour: falling, bowls, foot, into, growing, flying: t < words.until });
    },
  };
  return stage;
}
export { NEVER, clamp, ease };
