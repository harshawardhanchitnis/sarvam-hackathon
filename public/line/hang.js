// Where words go on a stretch of the line, and how their letters stand there.
//
// A word hangs from the line where it was said. But on the inside of a bend letters are pressed together at their feet,
// where the hand travels backwards a sentence reads backwards, and a line can loop over itself. So every word may slide
// along its own stretch to a better place, stand a little straighter, or, if nothing else helps, be written smaller.
// The order never changes.
//
//   hang(words, { em, length, measure, soft, far, line: { shape, from, dir, right } })  ->  [{ ...word, at, wide, em, lean, way }]
//   spread(plan)                  every word of every voice at the same time
//   reads(line, at, wide, em)     how well a word would read there: 1 as on a straight line, 0 with its letters on top of each other
const LEANS = [.25, .45, .65, .85], SIZES = [1, .92, .84, .76, .68], DEEP = .64, N = 12, CELL = .2, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const X = new Float64Array(N + 1), Y = new Float64Array(N + 1), U = new Float64Array(N + 1), V = new Float64Array(N + 1), P = new Float64Array(N + 1), Q = new Float64Array(N + 1);

// The letters lean with the line, by a part of how far it bends. Tries four such parts and keeps the best one in `reads.lean`.
// `reads.level` is which way the hand travels there: 1 the way the script is read, -1 against it.
export function reads({ shape, from, dir, right }, at, wide, em) {
  const { points, n, step } = shape, mid = (Math.round((from + dir * at) / step) % n + n) % n * 4, go = points[mid + 2] * right[0] + points[mid + 3] * right[1], way = go >= 0 ? 1 : -1; reads.level = go * dir; reads.way = way; let ax = 0, ay = 0, best = -9;
  for (let i = 0; i <= N; i++) { const u = (((from + dir * at + way * (i / N - .5) * wide) / step) % n + n) % n, f = Math.floor(u), q = u - f, k = f % n * 4, j = (f + 1) % n * 4, get = c => points[k + c] + (points[j + c] - points[k + c]) * q; X[i] = get(0); Y[i] = get(1); ax += U[i] = get(2) * way; ay += V[i] = get(3) * way; }
  const al = Math.hypot(ax, ay) || 1, ds = wide / N, deep = DEEP * em; ax /= al; ay /= al;
  for (const lean of LEANS) {
    for (let i = 0; i <= N; i++) { const x = U[i] * lean + ax * (1 - lean), y = V[i] * lean + ay * (1 - lean), l = Math.hypot(x, y) || 1; P[i] = x / l; Q[i] = y / l; }
    let least = 9; for (let i = 0; i < N; i++) { const mx = P[i] + P[i + 1], my = Q[i] + Q[i + 1], l = (Math.hypot(mx, my) || 1) * ds, dx = X[i + 1] - X[i], dy = Y[i + 1] - Y[i]; least = Math.min(least, (dx * mx + dy * my) / l, ((dx - (Q[i + 1] - Q[i]) * deep) * mx + (dy + (P[i + 1] - P[i]) * deep) * my) / l); }
    if (U[0] * U[N] + V[0] * V[N] < -.2) for (let i = 0; i < N; i++) for (let j = i + 1; j <= N; j++) if ((j - i) * ds > 1.1 * em) least = Math.min(least, Math.hypot(X[j] - Q[j] * deep - X[i] + Q[i] * deep, Y[j] + P[j] * deep - Y[i] - P[i] * deep) / (.5 * em) * .6);          // bent round so far that its first and last letters meet
    if (least > best) { best = least; reads.lean = lean; }
  }
  return Math.min(1, best);
}
const strain = r => r > .86 ? 0 : .86 - r + (r < .7 ? (.7 - r) * 6 : 0), against = level => level > .3 ? 0 : level > 0 ? .10 : .42;

// How much two words lie on one another; 0 is not at all. Two rows of discs stand for the letters below the line and the marks above it.
export function lap(a, b) {
  let s = 0; for (const p of body(a)) for (const q of body(b)) { const x = p[0] - q[0], y = p[1] - q[1], near = p[2] + q[2]; if (x * x + y * y < near * near) s += 1 - Math.hypot(x, y) / near; } return s;
}
function body(w) {
  const { shape, from, dir, right } = w.line, was = w.body; if (was && was.at === w.at && was.em === w.em) return was; const spot = x => shape.at(from + dir * x), m = spot(w.at), way = w.way || (m.tx * right[0] + m.ty * right[1] >= 0 ? 1 : -1), n = Math.max(1, Math.round(w.wide / w.em / .45)), out = [];
  for (let k = 0; k <= n; k++) { const p = spot(w.at + ((k + .5) / (n + 1) - .5) * w.wide); for (const [down, r] of [[.56, .44], [-.14, .30]]) out.push([p.x - p.ty * way * w.em * down, p.y + p.tx * way * w.em * down, r * w.em]); } out.at = w.at; out.em = w.em; return w.body = out;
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
        cost[g] = before + strain(reads(line, at, w.wide * size, w.em * size)) + against(reads.level) + Math.abs(at - w.at) / w.em * .05 + (1 - size) * 1.3;
      }
      let best = 1e9, bestAt = 0; for (let g = 0; g < cells; g++) { if (cost[g] < best) { best = cost[g]; bestAt = g; } low[g] = best; lowAt[g] = bestAt; }
      return { half, was, low, lowAt };
    }); rows.push(row);
  }
  let z = -1, g = 0, best = 1e9; rows.at(-1).forEach((r, s) => { if (r.low[cells - 1] < best) { best = r.low[cells - 1]; z = s; g = r.lowAt[cells - 1]; } }); if (z < 0) return false;
  for (let k = W.length - 1; k >= 0; k--) { const w = W[k], from = rows[k][z].was[g]; w.at = .05 + g * CELL; w.em *= SIZES[z]; w.wide *= SIZES[z]; if (k) { z = Math.floor(from / 1000); g = from % 1000; } } return true;
}
// Slides words by small steps until as few as possible lie on one another, without giving up a gentle place for it.
function untangle(all, rounds, length) {
  const mind = w => { w.r = reads(w.line, w.at, w.wide, w.em); w.lean = reads.lean; w.level = reads.level; w.way = reads.way; const p = w.line.shape.at(w.line.from + w.line.dir * w.at); w.x = p.x; w.y = p.y; }, clash = w => { let s = 0; for (const o of all) { if (o === w) continue; const r = (w.wide + o.wide) / 2 + 1.1 * (w.em + o.em); if ((w.x - o.x) ** 2 + (w.y - o.y) ** 2 < r * r) s += lap(w, o); } return s; }, cost = w => 4 * clash(w) + 1.4 * strain(w.r) + against(w.level) + Math.abs(w.at - w.said) / w.em * .05;
  all.forEach(mind);
  for (let round = 0; round < rounds; round++) for (const w of all) {
    const c0 = clash(w); if (!round || c0 > .1 || w.r < .8) {
      const a = w.before, b = w.after, g = .14 * w.em, lo = (a ? a.at + a.wide / 2 + g : .03) + w.wide / 2, hi = (b ? b.at - b.wide / 2 - g : length(w) - .03) - w.wide / 2, pick = [cost(w), w.at], steps = hi > lo ? Math.min(24, Math.ceil((hi - lo) / .08)) : -1;
      for (let k = 0; k <= steps; k++) { w.at = lo + (hi - lo) * k / steps; mind(w); const c = cost(w); if (c < pick[0] - 1e-6) { pick[0] = c; pick[1] = w.at; } } w.at = pick[1]; mind(w);
    }
    if (round >= 2 && (clash(w) > .8 || w.r < .66) && w.em > w.full * .66) { w.em *= .92; w.wide *= .92; mind(w); }
  }
  for (const w of all) while (w.r < .64 && w.em > w.full * .52) { w.em *= .95; w.wide *= .95; mind(w); }          // nowhere gentle to go: write it smaller
}

// Loud words are heavier, slow ones wider. far(t) is how far along the stretch the hand was at that moment of the voice.
export function hang(words, { em, length, measure, soft, far, line = null }) {
  const gap = .34 * em, W = words.map(w => { const sec = w.end - w.start, slow = clamp((sec / Math.max(2, [...w.text].length) - .085) / .10), loud = clamp(soft((w.start + w.end) / 2) * 1.15); return { ...w, slow, loud, lean: .5, wide: measure(w.text, loud, slow) * em }; });
  const fit = Math.min(1, (length - .1) / (W.reduce((s, x) => s + x.wide + gap, 0) || 1)); let edge = .05;
  for (const w of W) { w.wide *= fit; w.em = em * fit; w.at = Math.max(far((w.start + w.end) / 2), edge + w.wide / 2); edge = w.at + w.wide / 2 + gap * fit; }
  edge = length - .05; for (const w of [...W].reverse()) { w.at = Math.min(w.at, edge - w.wide / 2); edge = w.at - w.wide / 2 - gap * fit; }
  if (!line || !W.length) return W;
  W.forEach((w, i) => { w.said = w.at; w.full = w.em; w.line = line; w.before = W[i - 1]; w.after = W[i + 1]; }); settle(W, { length, gap: gap * fit, line }); untangle(W, 5, () => length);
  return W.map(({ before, after, body: b, line: l, x, y, said, level, ...w }) => w);
}
export function spread(plan, right = [1, 0]) {
  const all = plan.parts.flatMap(p => { const line = { shape: plan.shape, from: p.from, dir: p.dir, right }, W = p.words.map(w => ({ text: w.text, loud: w.loud, slow: w.slow, em: w.full || w.em, wide: w.wide * (w.full || w.em) / w.em, at: (w.d - p.from) * p.dir, voice: p.i, line, part: p })); W.forEach((w, i) => { w.said = w.at; w.full = w.em; w.before = W[i - 1]; w.after = W[i + 1]; }); W.reduce((s, w) => s + w.wide * SIZES.at(-1), 0) < p.length && settle(W, { length: p.length, gap: .2 * (W[0]?.em || 0), line }); return W; });
  untangle(all, 8, w => w.part.length); return all.map(w => ({ text: w.text, voice: w.voice, d: w.part.on(w.at), em: w.em, wide: w.wide, loud: w.loud, slow: w.slow, lean: w.lean, way: w.way, reads: w.r }));
}
