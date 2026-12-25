// Cameras for films. They are worked out once, picture by picture, and softened, so that they never jerk.
import { clamp } from '../../../public/line/plan.js';
const mix = (a, b, u) => a + (b - a) * u;

// Starts and stops without a bump.
export const glide = u => { u = clamp(u); return u * u * u * (u * (u * 6 - 15) + 10); };
// Evens out a list of numbers over `r` pictures to each side. `ahead` looks that many pictures into the future.
export const soft = (list, r, ahead = 0) => list.map((_, i) => { let s = 0, n = 0; for (let k = -r; k <= r; k++) { const w = 1 + Math.cos(Math.PI * k / (r + 1)); s += w * list[clamp(i + k + ahead, 0, list.length - 1)]; n += w; } return s / n; });
export function frames(from, to) {
  const many = Math.max(2, Math.round((to - from) * 30));
  return { times: Array.from({ length: many }, (_, i) => from + i / 30), read: t => { const q = clamp((t - from) * 30, 0, many - 1.001), i = Math.floor(q); return l => mix(l[i], l[i + 1], q - i); } };
}
// Moves a camera just enough to keep the words of whoever is talking inside a box of the picture: [left, top, right, bottom], in parts of 1080.
// `who` says which stretch of line has to show at a moment: [part, how much of it]. `u` is the size of the picture against 1080.
export function clear(base, { paint, shape, u, from, to, who, box: [left, top, right, bottom] }) {
  const { times, read } = frames(from, to), middle = paint.height / u / 2, was = times.map(t => ({ py: 0, px: 0, roll: 0, tilt: 0, ...base(t) })); let grow = times.map(() => 1), over = times.map(() => 0), under = times.map(() => 0);
  const moved = (b, k, x, y) => { const c = Math.cos(b.roll || 0), s = Math.sin(b.roll || 0); return { ...b, span: b.span * k, x: b.x + x * c - y * s, y: b.y + x * s + y * c }; };
  for (let pass = 0; pass < 6; pass++) {
    const G = [...grow], X = [...over], Y = [...under];
    times.forEach((t, i) => {
      const [p, far] = who(t) || []; if (!p) return; const cam = moved(was[i], grow[i], over[i], under[i]), hang = .62 * 1080 / cam.span; let l = 1e9, r = -1e9, a = 1e9, b = -1e9;
      for (let d = 0; ; d = Math.min(far, d + .4)) { const q = shape.at(p.on(d)), [x, y] = paint.toScreen(cam, q.x, q.y).map(v => v / u); l = Math.min(l, x - hang); r = Math.max(r, x + hang); a = Math.min(a, y - hang); b = Math.max(b, y + hang); if (d >= far) break; }
      for (const w of p.words || []) if (w.come < t + .4 && w.go > t && w.x !== undefined) { const [hx, hy] = w.leaf?.right || [Math.cos(p.roll), Math.sin(p.roll)]; for (const e of [-.5, .5]) for (const h of [-.2, .75]) { const [x, y] = paint.toScreen(cam, w.x + hx * e * w.wide - hy * h * w.em, w.y + hy * e * w.wide + hx * h * w.em).map(v => v / u); l = Math.min(l, x - 14); r = Math.max(r, x + 14); a = Math.min(a, y); b = Math.max(b, y); } }
      const k = Math.max(1, (r - l) / (right - left), (b - a) / (bottom - top)), cx = 540 + 540 * cam.px, cy = middle - middle * cam.py; [l, r] = [l, r].map(v => cx + (v - cx) / k); [a, b] = [a, b].map(v => cy + (v - cy) / k);
      const dx = l < left ? l - left : r > right ? r - right : 0, dy = b > bottom ? b - bottom : a < top ? a - top : 0, one = cam.span * k / 1080; G[i] = grow[i] * k; X[i] = over[i] + dx * one; Y[i] = under[i] + dy * one / Math.cos(cam.tilt);
    });
    grow = soft(G, 15); over = soft(X, 15); under = soft(Y, 15);
  }
  return t => { const at = read(t); return moved(base(t), at(grow), at(over), at(under)); };
}
