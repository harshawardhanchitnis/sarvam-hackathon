// One closed kolam line, chosen for a number of voices and smoothed the way a practised hand would draw it.
//
//   const shape = makeShape(voices);     // voices: how many people the line has to hold
//   shape.at(d)                          // { x, y, tx, ty } at distance d along the line
//   shape.points, shape.n, shape.step    // x, y, tx, ty for n points, `step` apart, the last joining the first
//   shape.dots                           // [x, y, ring]: the dots the line goes around. The middle one comes first
//   shape.lamp                           // { x, y, size, turn, spots }: where the lamp stands, up and to the left of the line
//   shape.keep                           // [x, y, radius]: the first dot, the lamp and its flame. No word may hang across them
//
// Distances are in half-gaps: two neighbouring dots are 2 apart.
import './kolam.js';
const { field, region, single, curve } = globalThis.Kolam;

// Each is one closed line, the same left and right and the same above and below, and as near to eight-fold as one line
// can be. Picked from many thousands: the most even ones first, then those on which people's words read best.
//          voices it suits, dots, seed, how the dots lie
const LOOKS = [[8, 13, 48514, () => region('diamond', 2)], [13, 21, 11491469, () => field(21)], [19, 25, 1394744, () => region('diamond', 3)], [32, 37, 33371666, () => field(37)], [46, 41, 23029452, () => region('diamond', 4)], [1e9, 61, 235892172, () => region('diamond', 5)]];
const STEP = .05;

function evenly(P, step) {                                             // the same closed curve, in equal steps
  const Q = P.concat([P[0]]), L = [0];
  for (let i = 1; i < Q.length; i++) L[i] = L[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]);
  const all = L.at(-1), n = Math.round(all / step), out = [];
  for (let i = 0, j = 1; i < n; i++) {
    const d = i * all / n; while (L[j] < d) j++;
    const q = (d - L[j - 1]) / (L[j] - L[j - 1] || 1); out.push([Q[j - 1][0] + (Q[j][0] - Q[j - 1][0]) * q, Q[j - 1][1] + (Q[j][1] - Q[j - 1][1]) * q]);
  }
  return out;
}
// A closed smoothing spline: bends shorter than `wave` are evened out, the rest stays where it was.
function fair(P, step, wave) {
  const reach = Math.ceil(wave * 1.6 / step), w = [], n = P.length; let sum = 0;
  for (let i = -reach; i <= reach; i++) { const x = Math.abs(i * step) * 2 * Math.PI / wave / Math.SQRT2, v = Math.exp(-x) * (Math.cos(x) + Math.sin(x)); w.push(v); sum += v; }
  return P.map((_, i) => { let x = 0, y = 0; for (let j = -reach; j <= reach; j++) { const p = P[(i + j + n * 9) % n]; x += p[0] * w[j + reach]; y += p[1] * w[j + reach]; } return [x / sum, y / sum]; });
}

const made = new Map();
export function makeShape(voices = 24, { dots } = {}) {
  const look = LOOKS.find(l => dots ? l[1] === dots : voices <= l[0]) || LOOKS.at(-1); if (!made.has(look[1])) made.set(look[1], shapeFrom(single(look[3](), look[2], .25, .12, 4000, 'd2'), look[1])); return made.get(look[1]);
}
export const SIZES = LOOKS.map(l => l[1]);
// The smallest line, big enough for `voices`, for which `fits` says yes.
export function fitShape(voices, fits) { let s; for (const [most, dots] of LOOKS) if (voices <= most) { s = makeShape(voices, { dots }); if (fits(s)) break; } return s; }
export function shapeFrom(f, size) {
  let P = evenly(fair(evenly(curve(f.E, f.line, 16), STEP), STEP, 1.9), STEP);
  // Begin, and so end, beside the middle dot, and set off to the right: that is how most of the words will read.
  const n = P.length; let near = 0; P.forEach((p, i) => { if (Math.hypot(...p) < Math.hypot(...P[near]) - 1e-6) near = i; });
  if (P[(near + 6) % n][0] < P[near][0]) { P.reverse(); near = n - 1 - near; }
  P = P.slice(near).concat(P.slice(0, near));
  const points = new Float32Array(n * 4); let radius = 0;
  P.forEach(([x, y], i) => {
    const a = P[(i + n - 1) % n], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); points.set([x, y, (b[0] - a[0]) / l, (b[1] - a[1]) / l], i * 4); radius = Math.max(radius, Math.hypot(x, y));
  });
  // The pairs of points where the line crosses itself.
  const near2 = new Map(), key = (x, y) => Math.floor(x * 5) + ',' + Math.floor(y * 5), crossings = [];
  P.forEach(([x, y], i) => { const k = key(x, y); near2.has(k) ? near2.get(k).push(i) : near2.set(k, [i]); });
  for (let i = 0; i < n; i++) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const j of near2.get(key(P[i][0] + a * .2, P[i][1] + b * .2)) || []) {
    if (j - i < 12 || j - i > n - 12) continue; const [ax, ay] = P[i], [bx, by] = P[(i + 1) % n], [cx, cy] = P[j], [dx, dy] = P[(j + 1) % n], den = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx); if (Math.abs(den) < 1e-9) continue;
    const u = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / den, v = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / den; if (u >= 0 && u < 1 && v >= 0 && v < 1) crossings.push([i, j]);
  }
  const step = P.reduce((s, p, i) => s + Math.hypot(P[(i + 1) % n][0] - p[0], P[(i + 1) % n][1] - p[1]), 0) / n, length = n * step;
  const shape = {
    n, step, length, points, crossings, radius, size,
    half: Math.max(...P.map(p => Math.max(Math.abs(p[0]), Math.abs(p[1])))),
    dots: [...f.c].map(q => q.split(',').map(v => 2 * v)).map(([x, y]) => [x, y, Math.hypot(x, y)]).sort((a, b) => a[2] - b[2] || Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0])),
    at(d) {
      const u = ((d / step) % n + n) % n, i = Math.floor(u), j = (i + 1) % n, q = u - i, g = k => points[i * 4 + k] + (points[j * 4 + k] - points[i * 4 + k]) * q;
      return { x: g(0), y: g(1), tx: g(2), ty: g(3) };
    },
    nearest(x, y) { let best = 0, d = 1e9; for (let i = 0; i < n; i++) { const e = (points[i * 4] - x) ** 2 + (points[i * 4 + 1] - y) ** 2; if (e < d) { d = e; best = i; } } return { d: best * step, away: Math.sqrt(d) }; },
  };
  shape.lamp = lampBy(shape); shape.keep = [[0, 0, .2], ...shape.lamp.spots];
  shape.faces = facesOf(shape); return shape;
}

// The lamp stands as near as it can without touching the line. `spots` are the clay and the flame, as circles on the ground.
function lampBy({ radius, nearest }) {
  let r = radius * .62; while (nearest(-r * Math.SQRT1_2, -r * Math.SQRT1_2).away <= 1.7) r += .1;
  const x = -r * Math.SQRT1_2, size = Math.max(2.8, Math.min(4.4, radius * .44)), turn = -.35, c = Math.cos(turn), s = Math.sin(turn); return { x, y: x, size, turn, spots: [[x, x, .21 * size], [x + (.05 * c - .26 * s) * size, x + (.05 * s + .26 * c) * size, .12 * size]] };
}

// The loops the line makes: every patch of ground that ends up with flour all round it. The largest walk round the outside is left out.
//   [{ id, points: [index into the line], x, y, area, dots, ring }]      id starts at 1; `ring` counts from the middle outwards
function facesOf({ n, points, crossings, dots, step }) {
  const visits = crossings.flatMap(([i, j], c) => [[i, c], [j, c]]).sort((a, b) => a[0] - b[0]), m = visits.length, P = i => [points[(i % n) * 4], points[(i % n) * 4 + 1]], T = i => [points[(i % n) * 4 + 2], points[(i % n) * 4 + 3]];
  const inside = (poly, x, y) => { let q = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, ay] = P(poly[i]), [bx, by] = P(poly[j]); if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) q = !q; } return q; };
  const walks = []; if (!m) walks.push(Array.from({ length: n }, (_, i) => i)); else {
    // half an edge: arc k (from visit k to the next), walked forwards or backwards. At a crossing, turn as sharply left as you can.
    const out = new Map(), to = (k, back) => visits[back ? k : (k + 1) % m][1], turn = (i, back) => { const [x, y] = T(i); return Math.atan2(back ? -y : y, back ? -x : x); };
    for (let k = 0; k < m; k++) for (const back of [false, true]) { const v = visits[back ? (k + 1) % m : k]; (out.get(v[1]) || out.set(v[1], []).get(v[1])).push({ k, back, a: turn(v[0], back) }); } for (const l of out.values()) l.sort((a, b) => a.a - b.a);
    const seen = new Set(); for (let k = 0; k < m; k++) for (const back of [false, true]) { let at = { k, back }; if (seen.has(k * 2 + back)) continue; const walk = [];
      while (!seen.has(at.k * 2 + at.back)) { seen.add(at.k * 2 + at.back); const a = visits[at.k][0], b = visits[(at.k + 1) % m][0], long = ((b - a) + n) % n, arc = Array.from({ length: long }, (_, i) => (a + 1 + i) % n); if (at.back) arc.reverse(); walk.push(...arc);
        const l = out.get(to(at.k, at.back)), i = l.findIndex(h => h.k === at.k && h.back !== at.back); at = l[(i + l.length - 1) % l.length]; } walks.push(walk); }
  }
  const faces = walks.map(walk => { let area = 0, x = 0, y = 0; for (let i = 0; i < walk.length; i++) { const [ax, ay] = P(walk[i]), [bx, by] = P(walk[(i + 1) % walk.length]), c = ax * by - bx * ay; area += c / 2; x += (ax + bx) * c; y += (ay + by) * c; } return { points: walk, area: Math.abs(area), x: x / (6 * area), y: y / (6 * area) }; }).sort((a, b) => b.area - a.area);
  if (m) faces.shift(); for (const f of faces) { const mine = dots.filter(([x, y]) => inside(f.points, x, y)); f.dots = mine.length; f.ring = mine.length ? Math.min(...mine.map(([x, y]) => (Math.abs(x) + Math.abs(y)) / 2)) : -1; }
  return faces.map((f, i) => ({ id: i + 1, ...f }));
}
