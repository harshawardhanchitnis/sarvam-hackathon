// The floor with everything on it. The page and the film both draw through this.
//
//   const stage = openStage(canvas);             // null without WebGL 2
//   stage.show(plan);                            // the line, its dots, its colours
//   stage.draw(t, { cam: { x, y, span, tilt, roll, px, py }, dawn, ... });
//
// `span` is how many floor units fit across the picture. `dawn` goes from 0, one lamp in the dark, to 1, morning sun.
import { openPowder, linear, NEVER } from './powder.js';
import { openWords } from './words.js';
import { clamp, climbs, closings, COLOURS, DEEP, ease } from './plan.js';

const mix = (a, b, u) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * u) : a + (b - a) * u;
const FLOOR = { floorA: linear('#1b120d'), floorB: linear('#4d392b'), gold: linear('#ffb516'), stoneA: linear('#2b2724'), stoneB: linear('#6b625a') };
const LIGHT = [                                                        // lamp only, first light, morning
  { floor: .95, sky: [.030, .034, .062], lampCol: [2.75, 1.86, 1.10], sun: [.80, -.52, .20], sunCol: [0, 0, 0], dapple: 0, shadow: .82, vignette: .95, sheen: .45 },
  { floor: 1.12, sky: [.105, .102, .165], lampCol: [1.75, 1.13, .64], sun: [.80, -.50, .19], sunCol: [.92, .43, .23], dapple: .35, shadow: .74, vignette: .8, sheen: .6 },
  { floor: 1.18, sky: [.125, .122, .165], lampCol: [0, 0, 0], sun: [.78, -.52, .27], sunCol: [2.45, 1.66, .98], dapple: .72, shadow: .80, vignette: .85, sheen: 1.1 },
];
export function lightAt(dawn, x, y, span, { swing = 0 } = {}) {
  const u = clamp(dawn) * 2, a = LIGHT[Math.min(1, Math.floor(u))], b = LIGHT[Math.min(2, Math.floor(u) + 1)], q = ease(u - Math.min(1, Math.floor(u))), look = { ...FLOOR };
  for (const k in a) look[k] = mix(a[k], b[k], q);
  const reach = Math.min(span, 15), turn = -2.35 + swing; look.lamp = [x + Math.cos(turn) * .72 * reach, y + Math.sin(turn) * .72 * reach, .42 * reach]; look.pool = [x, y, span > 9 ? .62 * reach + (span - 9) * .75 : .62 * reach]; look.floorA = FLOOR.floorA.map(v => v * look.floor); look.floorB = FLOOR.floorB.map(v => v * look.floor); return look;
}

export function openStage(canvas, { tile, px, glyphs, grain, slots, small = false } = {}) {
  const paint = openPowder(canvas, { tile: tile || (small ? 1024 : 2048), glyphs: glyphs || 2048, grain }); if (!paint) return null; const stage = makeStage(paint, { px: px || (small ? 54 : 80), slots });
  stage.ground = new Promise(ok => { const i = new Image(); i.onload = () => { paint.setGround(i); ok(true); }; i.onerror = () => ok(false); i.src = new URL('ground.webp', import.meta.url).href; }); { const i = new Image(); i.onload = () => paint.setLamp(i); i.src = new URL('lamp.webp', import.meta.url).href; } return stage;
}
export function makeStage(paint, { px, slots }) {
  const words = openWords(paint, null, { px, slots });
  let plan = null, queue = [], dots = null, last = -1e9;
  const stage = {
    paint, words, get plan() { return plan; },
    // dotted: when each dot is put down, as (distance from the middle) => seconds
    show(p, { dotted = r => -9 + r * 0, keep = false } = {}) {
      if (p.shape !== plan?.shape) { paint.setShape(p.shape); words.setShape(p.shape); dots = new Float32Array(p.shape.dots.length * 4); }
      plan = p; p.shape.dots.forEach(([x, y, r], i) => dots.set([x, y, dotted(r, i), i ? .078 : -.18], i * 4));
      if (!keep) { p.write(paint.ink); paint.inked(0, p.shape.n); paint.climb(climbs(p.shape, paint.ink)); stage.fill(); } p.parts.forEach(q => paint.setVoice(q.i, q.colour)); stage.requeue();
    },
    // Each loop fills with colour once its words have fallen. A voice's words wear the colour of the loop it closes.
    fill() {
      const mine = new Map(); for (const l of closings(plan.shape, paint.ink)) { if (l.at >= NEVER) { paint.fill(l.id, NEVER, DEEP[l.dye]); continue; } mine.has(l.by) ? mine.get(l.by).push(l) : mine.set(l.by, [l]); }
      for (const p of plan.parts) { const l = (mine.get(p.i) || []).sort((a, b) => a.at - b.at), drop = p.words.length ? Math.min(...p.words.map(w => w.go)) : p.end; if (!p.voice.colour) p.colour = COLOURS[l.length ? [...l].sort((a, b) => b.area - a.area)[0].dye : p.i % COLOURS.length]; l.forEach((q, k) => paint.fill(q.id, Math.max(q.at, drop) + .15 + k * .22, DEEP[q.dye])); }
    },
    requeue() { queue = plan.parts.flatMap(q => q.words.map(w => ({ ...w, voice: q.i, put: false }))); last = -1e9; },
    ready(p = plan) { return words.ready(p.parts.flatMap(q => q.words.map(w => w.text)).join('')); },
    dots: () => dots,
    // Where to stand so that the whole line sits inside a box of the picture. The box is given in parts of its width and height.
    whole(shape, { top = 0, bottom = 1, left = .04, right = .96, tilt = 0 } = {}) {
      const half = shape.half + .35, span = Math.max(2 * half / (right - left), 2 * half / ((bottom - top) * paint.height / paint.width));
      return { x: 0, y: 0, span, tilt, roll: 0, px: left + right - 1, py: 1 - (top + bottom) };
    },
    // Beside the figure, up and to the left, as near as the lamp can stand without touching the line.
    beside(shape, { x = -1, y = -1, room = 1.5 } = {}) { const l = Math.hypot(x, y); for (let r = shape.radius * .5; ; r += .1) { const p = { x: x / l * r, y: y / l * r }; if (shape.nearest(p.x, p.y).away > room && Math.hypot(p.x, p.y) > shape.radius * .62) return p; } },
    // The flour jumps as something runs along the line: from `at`, starting at time `from`, once round in `seconds`.
    hop(at, from, seconds, { grains = 5000, high = .7, voice = null } = {}) {
      const { shape } = plan, put = new Float32Array(grains * 12); let seed = 41; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, start = Math.round(at / shape.step);
      for (let k = 0; k < grains; k++) { const u = r(), i = ((start + Math.floor(u * shape.n)) % shape.n + shape.n) % shape.n, w = paint.ink[i * 4 + 1], x = shape.points[i * 4] + (r() - .5) * 2 * w, y = shape.points[i * 4 + 1] + (r() - .5) * 2 * w; put.set([x, y, x + (r() - .5) * .35, y + (r() - .5) * .35, high * (.12 + .88 * r() ** 2.4), .010 + .016 * r() ** 2, r(), 0, from + u * seconds + (r() - .4) * .16, .42 + .5 * r(), 1, voice ?? paint.ink[i * 4 + 2]], k * 12); }
      words.loose(put);
    },
    // A broom crosses the floor from one side to the other. Gives the `sweep` for draw(), and sends the flour flying.
    broom(from, seconds = .9, { dir = [.94, .34], grains = 5200 } = {}) {
      const { shape } = plan, half = shape.radius + 2.4, speed = 2 * half / seconds, put = []; let seed = 77; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, inkOf = i => paint.ink.subarray(i * 4, i * 4 + 4);
      for (let k = 0; k < grains; k++) { const i = Math.floor(r() * shape.n), ink = inkOf(i); if (ink[0] > from) continue; const w = ink[1], x = shape.points[i * 4] + (r() - .5) * 2 * w, y = shape.points[i * 4 + 1] + (r() - .5) * 2 * w, at = from + (x * dir[0] + y * dir[1] + half) / speed + (r() - .3) * .10, far = 1.2 + r() ** 2 * 6; put.push(x, y, x + dir[0] * far + (r() - .5) * 1.5, y + dir[1] * far + (r() - .5) * 1.5, .10 + r() * .55, .012 + .022 * r() ** 2, r(), 0, at, .45 + r() * .5, 1, ink[2]); }
      words.loose(new Float32Array(put));
      return t => t < from ? null : [dir[0], dir[1], -half - .8 + clamp((t - from) / seconds, 0, 1.2) * (2 * half + 1.6), 1.1];
    },
    draw(t, { cam, dawn = 0, look = null, lampAt = null, pulse = null, white = 1, chalk, step = null, diya = null, sweep = null, motes = 70, live = null, stream = true, bowl = null, foot = null, into = null } = {}) {
      if (t < last - .001) for (const w of queue) w.put = false; last = t;
      for (const w of queue) if (!w.put && t > w.come - .7 && t < w.go + 1.4) { w.put = true; words.put({ ...w, right: [Math.cos(cam.roll || 0), Math.sin(cam.roll || 0)] }); } else if (t >= w.go + 1.4) w.put = true;
      const { step: every } = plan.shape, strands = [], going = live && !live.ended ? live : null, falling = [];
      for (const p of plan.parts) if (p.start <= t + .4) strands.push({ first: p.first, dir: p.dir, count: p.count, voice: p.i }); for (const l of live ? [...(live.before || []), live] : []) if (l.drawn) strands.push({ first: l.first, dir: l.dir, count: l.drawn, voice: l.voice });
      const air = { each: 26, fall: .34, high: .85 };
      if (stream && going) falling.push({ ...air, first: going.first + going.dir * Math.max(0, going.drawn - 44), dir: going.dir, count: Math.min(44, going.drawn) });
      else if (stream) for (const p of plan.parts) if (p.start <= t + .45 && t < p.end + .4) { const k = Math.max(0, Math.floor(p.far(t) / every) - 3); falling.push({ ...air, first: p.first + p.dir * k, dir: p.dir, count: Math.min(p.count - k, 50) }); }
      const spot = plan.shape.at(going ? going.hand : plan.hand(t)), L = look || lightAt(dawn, ...(lampAt || [spot.x, spot.y]), cam.span);
      paint.draw({ time: t, cam, look: L, strands, dots, pulse: pulse && [(pulse[0] / every % plan.shape.n + plan.shape.n) % plan.shape.n, pulse[1] / every, pulse[2], 0], white, chalk, step, diya, sweep, motes, pour: falling, bowl, foot, into, flying: t < words.until });
    },
  };
  return stage;
}
export { NEVER, clamp, ease };
