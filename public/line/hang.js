// Where words go on a stretch of the line, and how their letters stand there.
//
// A word hangs from the line where it was said. But on the inside of a bend letters are pressed together at their feet,
// where the hand travels backwards a sentence reads backwards, and a line can loop over itself. So every word may slide
// along its own stretch to a better place, stand a little straighter, or, if nothing else helps, be written smaller.
// Only where the line bends sharply, a word stands out from it like a leaf from a stem, nearly level, so that nobody has to
// turn their head. The order never changes, and as far as the line lets them, words follow one another to the right or downwards.
//
//   hang(words, { em, length, measure, soft, far, line: { shape, from, dir, right, steep } })  ->  [{ ...word, at, wide, em, lean, way, leaf }]
//        steep: how far from level a word may still follow the line, as a cosine. 0.80, or 37 degrees, if nothing is said
//   apart([words, words, ...], meet)   voices one after another: each keeps clear of those before and after it, because words hang on for a while. meet(i, j) says whose words are there together
//   spread(plan)                  every word of every voice at the same time
//   reads(line, at, wide, em)     how well a word would read there: 1 as on a straight line, 0 with its letters on top of each other
const BENT = .62, RISE = .20;                                          // a word follows a bend of up to 52 degrees; a leaf rises by about 11
const RTL = /[\u0600-\u06ff]/, LEANS = [.25, .45, .65, .85], SIZES = [1, .92, .84, .76, .68], DEEP = .64, N = 12, CELL = .2, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const X = new Float64Array(N + 1), Y = new Float64Array(N + 1), U = new Float64Array(N + 1), V = new Float64Array(N + 1), P = new Float64Array(N + 1), Q = new Float64Array(N + 1);

// The letters lean with the line, by a part of how far it bends. Tries four such parts and keeps the best one in `reads.lean`.
// `reads.level` is which way the hand travels there: 1 the way the script is read, -1 against it.
export function reads({ shape, from, dir, right, steep = .80 }, at, wide, em) {
  const { points, n, step } = shape, mid = (Math.round((from + dir * at) / step) % n + n) % n * 4, go = points[mid + 2] * right[0] + points[mid + 3] * right[1], way = go >= 0 ? 1 : -1; reads.level = go * dir; reads.way = way; let ax = 0, ay = 0, best = -9;
  for (let i = 0; i <= N; i++) { const u = (((from + dir * at + way * (i / N - .5) * wide) / step) % n + n) % n, f = Math.floor(u), q = u - f, k = f % n * 4, j = (f + 1) % n * 4, get = c => points[k + c] + (points[j + c] - points[k + c]) * q; X[i] = get(0); Y[i] = get(1); ax += U[i] = get(2) * way; ay += V[i] = get(3) * way; }
  const al = Math.hypot(ax, ay) || 1, ds = wide / N, deep = DEEP * em; ax /= al; ay /= al;
  for (const lean of LEANS) {
    for (let i = 0; i <= N; i++) { const x = U[i] * lean + ax * (1 - lean), y = V[i] * lean + ay * (1 - lean), l = Math.hypot(x, y) || 1; P[i] = x / l; Q[i] = y / l; }
    let least = 9; for (let i = 0; i < N; i++) { const mx = P[i] + P[i + 1], my = Q[i] + Q[i + 1], l = (Math.hypot(mx, my) || 1) * ds, dx = X[i + 1] - X[i], dy = Y[i + 1] - Y[i]; least = Math.min(least, (dx * mx + dy * my) / l, ((dx - (Q[i + 1] - Q[i]) * deep) * mx + (dy + (P[i + 1] - P[i]) * deep) * my) / l); }
    if (U[0] * U[N] + V[0] * V[N] < -.2) for (let i = 0; i < N; i++) for (let j = i + 1; j <= N; j++) if ((j - i) * ds > 1.1 * em) least = Math.min(least, Math.hypot(X[j] - Q[j] * deep - X[i] + Q[i] * deep, Y[j] + P[j] * deep - Y[i] - P[i] * deep) / (.5 * em) * .6);          // bent round so far that its first and last letters meet
    if (least > best) { best = least; reads.lean = lean; }
  }
  reads.steep = Math.abs(ax * right[0] + ay * right[1]) < steep || U[0] * U[N] + V[0] * V[N] < BENT; return Math.min(1, best);
}
// Held by its lower end, on the side where the line runs away from it, or, turned, on the other side. x and y are the middle of its top, `right` the way it reads.
export function leaf({ shape, from, dir, right }, at, wide, em, turned = false) {
  const p = shape.at(from + dir * at), down = [-right[1], right[0]], along = p.tx * right[0] + p.ty * right[1], fall = (p.tx * down[0] + p.ty * down[1]) * (along < 0 ? -1 : 1) >= 0 !== turned ? 1 : -1, c = Math.cos(RISE), s = Math.sin(RISE) * fall, h = [right[0] * c + down[0] * s, right[1] * c + down[1] * s], far = fall * (wide / 2 + .05 * em);
  return { x: p.x - h[0] * far, y: p.y - h[1] * far, right: h };
}
const strain = r => r > .86 ? 0 : .86 - r + (r < .7 ? (.7 - r) * 6 : 0), against = level => level > .3 ? 0 : level > 0 ? .10 : .42, LEAF = .9;          // what a leaf costs: clearly more than a slightly bent word

// How much two words lie on one another; 0 is not at all. Two rows of discs stand for the letters below the line and the marks above it.
export function lap(a, b) {
  let s = 0; for (const p of body(a)) for (const q of body(b)) { const x = p[0] - q[0], y = p[1] - q[1], near = p[2] + q[2]; if (x * x + y * y < near * near) s += 1 - Math.hypot(x, y) / near; } return s;
}
// The same for a word and something round that stands on the ground.
export function over(w, x, y, r) { let s = 0; for (const p of body(w)) { const far = Math.hypot(p[0] - x, p[1] - y), near = p[2] + r; if (far < near) s += 1 - far / near; } return s; }
function body(w) {
  const { shape, from, dir, right } = w.line, was = w.body; if (was && was.at === w.at && was.em === w.em) return was;
  if (w.leaf) { const { x, y, right: h } = w.leaf, n = Math.max(1, Math.round(w.wide / w.em / .45)), out = []; for (let k = 0; k <= n; k++) { const e = ((k + .5) / (n + 1) - .5) * w.wide; for (const [down, r] of [[.56, .44], [-.14, .30]]) out.push([x + h[0] * e - h[1] * w.em * down, y + h[1] * e + h[0] * w.em * down, r * w.em]); } out.at = w.at; out.em = w.em; return w.body = out; }
  const spot = x => shape.at(from + dir * x), m = spot(w.at), way = w.way || (m.tx * right[0] + m.ty * right[1] >= 0 ? 1 : -1), n = Math.max(1, Math.round(w.wide / w.em / .45)), out = [];
  for (let k = 0; k <= n; k++) { const p = spot(w.at + ((k + .5) / (n + 1) - .5) * w.wide); for (const [down, r] of [[.56, .44], [-.14, .30]]) out.push([p.x - p.ty * way * w.em * down, p.y + p.tx * way * w.em * down, r * w.em]); } out.at = w.at; out.em = w.em; return w.body = out;
}

// How much line runs through the letters of a leaf, in letter heights.
function through({ line: { shape }, leaf: { x, y, right: h }, wide, em }) {
  const G = shape.grid ||= (() => { const m = new Map(), { points, n } = shape; for (let i = 0; i < n; i += 2) { const k = Math.floor(points[i * 4] * 2) + ',' + Math.floor(points[i * 4 + 1] * 2); m.has(k) ? m.get(k).push(i) : m.set(k, [i]); } return m; })(), { points, step } = shape, half = wide / 2 - .12 * em, seen = new Set(); let s = 0;
  for (let e = -half; ; e = Math.min(half, e + .45)) { for (const down of [.15, .55, .85]) { const px = x + h[0] * e - h[1] * em * down, py = y + h[1] * e + h[0] * em * down, k = Math.floor(px * 2) + ',' + Math.floor(py * 2); if (seen.has(k)) continue; seen.add(k); for (const i of G.get(k) || []) { const dx = points[i * 4] - x, dy = points[i * 4 + 1] - y, u = dx * h[0] + dy * h[1], v = dy * h[0] - dx * h[1]; if (Math.abs(u) < half && v > .08 * em && v < .82 * em) s++; } } if (e >= half) break; }
  return s * 2 * step / em;
}
// Whether b follows a the way people read: to its right on the same row, or below it.
export function disorder(a, b) {
  const { right: r } = a.line, mid = w => { const h = w.leaf?.right || [w.tx, w.ty]; return [w.x - h[1] * .35 * w.em, w.y + h[0] * .35 * w.em]; }, [ax, ay] = mid(a), [bx, by] = mid(b), dx = ((bx - ax) * r[0] + (by - ay) * r[1]) * (a.back ? -1 : 1), dy = (by - ay) * r[0] - (bx - ax) * r[1], half = (a.wide + b.wide) / 2;
  return dy > .65 * a.em ? 0 : dx > .55 * half ? dy > -.9 * a.em ? 0 : .3 : 1;
}

// Weighs every place on the stretch for every word at five sizes, and picks the best arrangement of them all together.
// Neighbours would rather be the same size.
function settle(W, { length, gap, line }) {
  const cells = Math.floor((length - .1) / CELL) + 1, rows = []; if (cells < 2) return false;
  for (let k = 0; k < W.length; k++) {
    const w = W[k], row = SIZES.map((size, s) => {
      const half = w.wide * size / 2, cost = new Float64Array(cells).fill(1e9), was = new Int16Array(cells).fill(-1), low = new Float64Array(cells).fill(1e9), lowAt = new Int32Array(cells);
      for (let g = Math.ceil(half / CELL); g < cells; g++) {
        const at = .05 + g * CELL; if (at + half > length - .05) break; let before = 0;
        if (k) { before = 1e9; for (let z = 0; z < SIZES.length; z++) { const r = rows[k - 1][z], last = Math.min(cells - 1, Math.floor((at - half - gap * size - r.half - .05) / CELL + 1e-9)); const c = last >= 0 ? r.low[last] + Math.abs(size - SIZES[z]) * 1.6 : 1e9; if (c < before) { before = c; was[g] = z * 1000 + r.lowAt[last]; } } if (before >= 1e9) continue; }
        const r = reads(line, at, w.wide * size, w.em * size), poor = reads.steep ? 9 : strain(r); cost[g] = before + Math.min(poor, LEAF) + against(reads.level) + Math.abs(at - w.at) / w.em * .05 + (1 - size) * 1.3;
      }
      let best = 1e9, bestAt = 0; for (let g = 0; g < cells; g++) { if (cost[g] < best) { best = cost[g]; bestAt = g; } low[g] = best; lowAt[g] = bestAt; }
      return { half, was, low, lowAt };
    }); rows.push(row);
  }
  let z = -1, g = 0, best = 1e9; rows.at(-1).forEach((r, s) => { if (r.low[cells - 1] < best) { best = r.low[cells - 1]; z = s; g = r.lowAt[cells - 1]; } }); if (z < 0) return false;
  for (let k = W.length - 1; k >= 0; k--) { const w = W[k], from = rows[k][z].was[g]; w.at = .05 + g * CELL; w.em *= SIZES[z]; w.wide *= SIZES[z]; if (k) { z = Math.floor(from / 1000); g = from % 1000; } } return true;
}
// How much of the line a word takes up, to either side of its middle. A leaf holds on with one end only.
const foot = w => w.leaf ? .62 * w.em : w.wide / 2 + .07 * w.em;
// Slides words by small steps until as few as possible lie on one another, without giving up a gentle place for it. With `about`, only the
// words it gives for a word count, instead of all of them.
function untangle(all, rounds, length, about = () => all) {
  const mind = w => { w.body = null; w.r = reads(w.line, w.at, w.wide, w.em); w.lean = reads.lean; w.level = reads.level; w.way = reads.way; w.leaf = reads.steep || strain(w.r) > LEAF ? leaf(w.line, w.at, w.wide, w.em, w.turned) : null; w.cross = 0; if (w.leaf) { w.r = .80; w.cross = through(w); } const p = w.leaf || w.line.shape.at(w.line.from + w.line.dir * w.at); w.x = p.x; w.y = p.y; if (!w.leaf) { w.tx = p.tx * w.way; w.ty = p.ty * w.way; } };
  const clash = w => { let s = 0; for (const o of about(w)) { if (o === w) continue; const r = (w.wide + o.wide) / 2 + 1.1 * (w.em + o.em); if ((w.x - o.x) ** 2 + (w.y - o.y) ** 2 < r * r) s += lap(w, o); } for (const [x, y, r] of w.line.shape.keep) if ((w.x - x) ** 2 + (w.y - y) ** 2 < (w.wide / 2 + 1.2 * w.em + r) ** 2) s += over(w, x, y, r); return s; }, cost = w => 4 * clash(w) + (w.leaf ? LEAF + .16 * w.cross : 1.4 * strain(w.r)) + against(w.level) + Math.abs(w.at - w.said) / w.em * .05 + out(w) + (w.before ? disorder(w.before, w) : 0) + (w.after ? disorder(w, w.after) : 0);
  const out = w => { if (!w.leaf) return 0; const { half } = w.line.shape, room = w.margin ?? .3, [hx, hy] = w.leaf.right, far = Math.max(Math.abs(w.x) + Math.abs(hx) * w.wide / 2, Math.abs(w.y) + Math.abs(hy) * w.wide / 2) - half - room; return far > 0 ? .4 + far * 2.5 : 0; };          // nobody should have to look for a word outside the drawing
  const fits = w => (w.before ? w.at - w.before.at >= foot(w.before) + foot(w) : w.at >= foot(w) + .03) && (w.after ? w.after.at - w.at >= foot(w) + foot(w.after) : w.at <= length(w) - foot(w) - .03);
  for (const w of all) mind(w);
  for (let round = 0; round < rounds; round++) for (const w of all) {
    const c0 = clash(w), off = out(w), mess = c0 > .1 || off || w.leaf || (w.before && disorder(w.before, w)) || (w.after && disorder(w, w.after)); if (!round || mess || w.r < .8) {
      const lo = w.before ? w.before.at + w.em : .3 * w.em, hi = w.after ? w.after.at - w.em : length(w) - .3 * w.em, pick = [cost(w), w.at, !!w.turned], steps = hi > lo ? Math.min(30, Math.ceil((hi - lo) / .1)) : -1, was = w.at;
      for (const turned of mess ? [false, true] : [!!w.turned]) for (let k = -1; k <= steps; k++) { w.turned = turned; w.at = k < 0 ? was : lo + (hi - lo) * k / steps; mind(w); if (k >= 0 && !fits(w)) continue; const c = cost(w); if (c < pick[0] - 1e-6) { pick[0] = c; pick[1] = w.at; pick[2] = turned; } } w.at = pick[1]; w.turned = pick[2]; mind(w);
    }
    if (round >= 2 && (clash(w) > .8 || w.r < .66 || out(w) > .6) && w.em > w.full * .66) { w.em *= .92; w.wide *= .92; mind(w); }
  }
  for (const w of all) while ((w.r < .64 || out(w) > 2.5) && w.em > w.full * .52) { w.em *= .95; w.wide *= .95; mind(w); }          // nowhere gentle to go: write it smaller
}

// Loud words are heavier, slow ones wider. far(t) is how far along the stretch the hand was at that moment of the voice.
export function hang(words, { em, length, measure, soft, far, line = null }) {
  const gap = .34 * em, W = words.map(w => { const sec = w.end - w.start, slow = clamp((sec / Math.max(2, [...w.text].length) - .085) / .10), loud = clamp(soft((w.start + w.end) / 2) * 1.15); return { ...w, slow, loud, lean: .5, wide: measure(w.text, loud, slow) * em }; });
  const fit = Math.min(1, (length - .1) / (W.reduce((s, x) => s + x.wide + gap, 0) || 1)); let edge = .05;
  for (const w of W) { w.wide *= fit; w.em = em * fit; w.at = Math.max(far((w.start + w.end) / 2), edge + w.wide / 2); edge = w.at + w.wide / 2 + gap * fit; }
  edge = length - .05; for (const w of [...W].reverse()) { w.at = Math.min(w.at, edge - w.wide / 2); edge = w.at - w.wide / 2 - gap * fit; }
  if (!line || !W.length) return W;
  W.forEach((w, i) => { w.said = w.at; w.full = w.em; w.line = line; w.before = W[i - 1]; w.after = W[i + 1]; w.back = RTL.test(w.text); }); settle(W, { length, gap: gap * fit, line }); for (const w of W) w.room = length; untangle(W, 5, w => w.room); return W;
}
export function apart(turns, meet = (i, j) => Math.abs(i - j) <= 2) { turns.forEach((W, i) => { const about = turns.filter((_, j) => meet(i, j)).flat(); for (const w of W) w.about = about; }); untangle(turns.flat(), 4, w => w.room, w => w.about); for (const w of turns.flat()) delete w.about; }
// margin: how far a word may stand out past the drawing
export function spread(plan, { right = [1, 0], margin = 1.2, steep = .66 } = {}) {
  const all = plan.parts.flatMap(p => { const line = { shape: plan.shape, from: p.from, dir: p.dir, right, steep }, W = (p.words.length ? p.words : p.level()).map(w => ({ text: w.text, loud: w.loud, slow: w.slow, em: w.full || w.em, wide: w.wide * (w.full || w.em) / w.em, at: (w.d - p.from) * p.dir, voice: p.i, line, part: p, margin })); W.forEach((w, i) => { w.said = w.at; w.full = w.em; w.before = W[i - 1]; w.after = W[i + 1]; w.back = RTL.test(w.text); }); W.reduce((s, w) => s + w.wide * SIZES.at(-1), 0) < p.length && settle(W, { length: p.length, gap: .2 * (W[0]?.em || 0), line }); return W; });
  untangle(all, 8, w => w.part.length); return all.map(w => ({ text: w.text, voice: w.voice, d: w.part.on(w.at), em: w.em, wide: w.wide, loud: w.loud, slow: w.slow, lean: w.lean, way: w.way, leaf: w.leaf, reads: w.r }));
}
