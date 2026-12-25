// Finds each voice its place on the line, so that its words can be read in order.
//
// A line has two ends, and it stays one unbroken line whichever of them grows. So every voice is given the end where
// the hand will travel the way its script is read: rightwards for most, leftwards for Urdu. When the two ends meet,
// the line is closed.
//
//   arrange(shape, [{ length, words: [{ at, wide }], back, weight }])  ->  [{ from, dir, roll }]
// `weight`: how much it matters that this one reads well, 1 if nothing is said.
//
// `at` is the middle of a word as a part of the stretch, 0 to 1. `roll` is how far to turn the camera to level the words;
// it stays 0 for a voice marked `level`, when the camera won't turn for it.
const TURN = .62;                                                      // the most the camera may turn, in radians
export function arrange(shape, wants, { starts = 120, beam = 26, near = null, many = 1 } = {}) {          // many: gives that many good arrangements, the best first
  const { n, step, points, length: all } = shape, wrap = d => ((d % all) + all) % all, index = d => Math.floor(wrap(d) / step) % n * 4;
  // How badly these words would read here. Best is a hand that goes the way the script is read; then one that comes down, so that
  // the words stand one below the other; then one that climbs. Worst is one that goes backwards.
  function judge(from, dir, want) {
    let x = 0, y = 0; const s = want.back ? -1 : 1, seen = [];
    for (const w of want.words) { const i = index(from + dir * w.at * want.length), a = points[i + 2] * dir, b = points[i + 3] * dir; seen.push([a, b, w.wide]); x += a * s * w.wide; y += b * s * w.wide; }
    const roll = want.level ? 0 : Math.max(-TURN, Math.min(TURN, Math.atan2(y, x))), c = Math.cos(roll), q = Math.sin(roll); if (!seen.length) return [0, roll]; let cost = Math.abs(roll) * .10;
    for (const [a, b, wide] of seen) { const level = (a * c + b * q) * s, fall = b * c - a * q; cost += wide * ((1 - level) * .32 + Math.max(0, -fall) * .45 + (level < -.1 ? .3 + (-.1 - level) * 1.5 : 0)) / want.total; }
    return [cost, roll];
  }
  for (const w of wants) w.total = w.words.reduce((s, x) => s + x.wide, 0) || 1;
  const good = [];
  for (let k = 0; k < starts; k++) {
    const s0 = k * all / starts; let states = [{ a: s0, b: s0, at: near ?? s0, cost: 0, pick: null, was: null }];
    for (const want of wants) {
      const next = [];
      for (const s of states) for (const dir of [1, -1]) {
        const from = dir > 0 ? s.a : s.b, [cost, roll] = judge(from, dir, want), i = index(from), j = index(s.at), jump = Math.hypot(points[i] - points[j], points[i + 1] - points[j + 1]);
        next.push({ a: dir > 0 ? s.a + want.length : s.a, b: dir > 0 ? s.b : s.b - want.length, at: from + dir * want.length, cost: s.cost + cost * (want.weight || 1) + jump * .012, pick: { from, dir, roll }, was: s });
      }
      next.sort((x, y) => x.cost - y.cost); states = next.slice(0, beam);
    }
    good.push(...states.slice(0, many > 1 ? 3 : 1));
  }
  const trace = best => { const out = []; for (let s = best; s?.pick; s = s.was) out.push({ ...s.pick, from: wrap(s.pick.from) }); return Object.assign(out.reverse(), { a: best.a, b: best.b, cost: best.cost }); }; good.sort((x, y) => x.cost - y.cost);
  return many > 1 ? good.slice(0, many).map(trace) : trace(good[0]);
}
// The better end for one more voice, when nobody knows yet what will be said.
export function nextEnd(shape, a, b, length = 8) {
  const words = [.12, .37, .62, .87].map(at => ({ at })), judge = (from, dir) => { let s = 0; for (const w of words) s += shape.at(from + dir * w.at * length).tx * dir; return s; };
  return judge(a, 1) >= judge(b, -1) ? { from: a, dir: 1 } : { from: b, dir: -1 };
}
