// The same line drawn plainly, for a browser without WebGL 2. The words then show only in the caption.
import { makeStage } from './stage.js';
export function openFlat(canvas) {
  const g = canvas.getContext('2d'); let shape = null, W = 1, H = 1; const lights = new Map(), fills = new Map();
  const self = {
    glyphSize: 64, ink: new Float32Array(4), get width() { return W; }, get height() { return H; }, resize(w, h) { W = canvas.width = Math.round(w); H = canvas.height = Math.round(h); },
    setShape(s) { shape = s; self.ink = new Float32Array(s.n * 4).fill(1e6); fills.clear(); }, inked() {}, climb() {}, glyph() {}, room() {}, putWord() {}, putGrains() {}, setVoice(i, c, l = 1) { lights.set(i, l); }, light(i, l) { lights.set(i, l); },
    fill(id, at, hex) { fills.set(id, { at, hex: hex || fills.get(id)?.hex }); }, empty: id => fills.delete(id), filled: id => fills.get(id)?.at ?? 1e6,
    lens(cam) { return { D: cam.span * 2.1, sx: 2 / cam.span, sy: 2 / cam.span * W / H, px: cam.px || 0, py: cam.py || 0 }; },
    toScreen(cam, x, y) { const l = self.lens(cam); return [((x - cam.x) * l.sx + l.px + 1) * W / 2, (1 - l.py + (y - cam.y) * l.sy) * H / 2, 1]; },
    toFloor(cam, X, Y) { const l = self.lens(cam); return [cam.x + (X / W * 2 - 1 - l.px) / l.sx, cam.y + (Y / H * 2 - 1 + l.py) / l.sy]; },
    draw({ time, cam, dots, ledge }) {
      const u = W / cam.span, bg = g.createRadialGradient(W * .2, H * .2, 0, W * .5, H * .4, Math.max(W, H) * .8), P = shape.points, spot = i => self.toScreen(cam, P[i * 4], P[i * 4 + 1]), at = (list, wide, colour, close) => { g.beginPath(); list.forEach(i => g.lineTo(...spot(i))); if (close) { g.closePath(); g.fillStyle = colour; g.fill(); } else { g.lineWidth = wide; g.strokeStyle = colour; g.stroke(); } };
      bg.addColorStop(0, '#4a3524'); bg.addColorStop(1, '#17120f'); g.fillStyle = bg; g.fillRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round';
      for (const f of shape.faces) { const q = fills.get(f.id); if (q?.hex && q.at < time) at(f.points.filter((_, k) => k % 3 === 0), 0, q.hex, true); }
      at(Array.from({ length: Math.ceil(shape.n / 4) + 1 }, (_, k) => k * 4 % shape.n), Math.max(1, u * .03), '#cdbfa833');
      for (let i = 0; i < dots.length; i += 4) if (dots[i + 2] <= time) { const [x, y] = self.toScreen(cam, dots[i], dots[i + 1]); g.fillStyle = dots[i + 3] < 0 ? '#ffb516' : '#fbf1df'; g.beginPath(); g.arc(x, y, Math.abs(dots[i + 3]) * u, 0, 7); g.fill(); }
      for (let i = 0; i < shape.n; i += 3) { const k = i * 4; if (self.ink[k] > time || self.ink[k + 1] < .001) continue; g.globalAlpha = Math.min(1, lights.get(Math.round(self.ink[k + 2])) ?? 1); at([i, (i + 3) % shape.n], self.ink[k + 1] * 2 * u, '#fbf1df'); } g.globalAlpha = 1;
      if (ledge) { g.fillStyle = '#2b2a2c'; if (ledge.way[1]) g.fillRect(0, ledge.at, W, H); else g.fillRect(0, 0, -ledge.at, H); }
    },
  };
  return makeStage(self, { px: 20 });
}
