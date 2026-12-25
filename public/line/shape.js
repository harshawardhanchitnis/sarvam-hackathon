// One closed kolam line, chosen for a number of voices and smoothed the way a practised hand would draw it.
//
//   const shape = makeShape(voices);     // voices: how many people the line has to hold
//   shape.at(d)                          // { x, y, tx, ty } at distance d along the line
//   shape.points, shape.n, shape.step    // x, y, tx, ty for n points, `step` apart, the last joining the first
//   shape.dots                           // [x, y, ring]: the dots the line goes around. The middle one comes first
//
// Distances are in half-gaps: two neighbouring dots are 2 apart.
import './kolam.js';
const { field, single, curve } = globalThis.Kolam;

// Picked by eye from the few in thousands on which people's words read best. Each is one closed line, and looks the
// same after a quarter turn.
//          voices it suits, dots, seed, walls, bridges
const LOOKS = [[8, 13, 942568, .3, .05], [15, 21, 320373937, .3, .18], [24, 29, 489720730, .1, .18], [42, 37, 222653861, .1, .05], [1e9, 45, 83234023, .3, .1]];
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
  const look = LOOKS.find(l => dots ? l[1] === dots : voices <= l[0]) || LOOKS.at(-1); if (!made.has(look[1])) made.set(look[1], shapeFrom(single(field(look[1]), look[2], look[3], look[4], 4000), look[1])); return made.get(look[1]);
}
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
  return shape;
}
