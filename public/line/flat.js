// The same line drawn plainly, for a browser without WebGL 2. The words then show only in the caption.
import { makeStage } from './stage.js';
export function openFlat(canvas) {
  const g = canvas.getContext('2d'); let shape = null, W = 1, H = 1; const colours = new Map(), lights = new Map();
  const self = {
    glyphSize: 64, ink: new Float32Array(4), get width() { return W; }, get height() { return H; }, resize(w, h) { W = canvas.width = Math.round(w); H = canvas.height = Math.round(h); },
    setShape(s) { shape = s; self.ink = new Float32Array(s.n * 4).fill(1e6); }, inked() {}, climb() {}, glyph() {}, room() {}, putWord() {}, putGrains() {}, setVoice(i, c, l = 1) { colours.set(i, c); lights.set(i, l); }, light(i, l) { lights.set(i, l); },
    lens(cam) { return { D: cam.span * 2.1, sx: 2 / cam.span, sy: 2 / cam.span * W / H, px: cam.px || 0, py: cam.py || 0 }; },
    toScreen(cam, x, y) { const l = self.lens(cam); return [((x - cam.x) * l.sx + l.px + 1) * W / 2, (1 - l.py + (y - cam.y) * l.sy) * H / 2, 1]; },
    toFloor(cam, X, Y) { const l = self.lens(cam); return [cam.x + (X / W * 2 - 1 - l.px) / l.sx, cam.y + (Y / H * 2 - 1 + l.py) / l.sy]; },
    draw({ time, cam, dots, white = 0 }) {
      const u = W / cam.span, bg = g.createRadialGradient(W / 2, H * .42, 0, W / 2, H * .42, Math.max(W, H) * .75); bg.addColorStop(0, '#7a2616'); bg.addColorStop(1, '#260b06'); g.fillStyle = bg; g.fillRect(0, 0, W, H); g.lineCap = 'round';
      for (let i = 0; i < dots.length; i += 4) if (dots[i + 2] <= time) { const [x, y] = self.toScreen(cam, dots[i], dots[i + 1]); g.fillStyle = dots[i + 3] < 0 ? '#ffb516' : '#fbf1df'; g.beginPath(); g.arc(x, y, Math.abs(dots[i + 3]) * u, 0, 7); g.fill(); }
      const P = shape.points; for (let i = 0; i < shape.n; i += 3) { const k = i * 4, j = (i + 3) % shape.n * 4; if (self.ink[k] > time || self.ink[k + 1] < .001) continue; const v = Math.round(self.ink[k + 2]), a = self.toScreen(cam, P[k], P[k + 1]), b = self.toScreen(cam, P[j], P[j + 1]);
        g.globalAlpha = Math.min(1, lights.get(v) ?? 1); g.strokeStyle = self.ink[k + 3] < time && !white ? colours.get(v) || '#fbf1df' : '#fbf1df'; g.lineWidth = self.ink[k + 1] * 2 * u; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } g.globalAlpha = 1;
    },
  };
  return makeStage(self, { px: 20 });
}
