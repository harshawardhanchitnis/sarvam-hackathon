// The same line drawn plainly, for a browser without WebGL 2. The words then show only in the caption.
import { makeStage } from './stage.js';
export function openFlat(canvas) {
  const g = canvas.getContext('2d'), TILE = 24; let shape = null, W = 1, H = 1; const lights = new Map(), fills = new Map(), paper = {};
  // The same ground and granite as elsewhere, coloured in once from their picture (R tone, G height).
  const pic = new Image(); pic.onload = () => { for (const [k, x, y, n, m, a, b, soft] of [['ground', 0, 0, 1024, 640, [27, 18, 14], [114, 78, 54], 90], ['stone', 1024, 512, 512, 300, [36, 36, 41], [92, 89, 88], 420]]) {
    const c = document.createElement('canvas'), q = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = m; q.drawImage(pic, x, y, n, n, 0, 0, m, m); const d = q.getImageData(0, 0, m, m), p = d.data, high = Uint8Array.from({ length: m * m }, (_, i) => p[i * 4 + 1]);
    for (let i = 0; i < m * m; i++) { const lit = (high[i] - high[(i + m * m - m - 1) % (m * m)]) / soft, v = Math.max(0, Math.min(1, p[i * 4] / 255 * .8 + .06 + lit)); for (let z = 0; z < 3; z++) p[i * 4 + z] = a[z] + (b[z] - a[z]) * v; } q.putImageData(d, 0, 0); paper[k] = g.createPattern(c, 'repeat'); paper[k].wide = m; } }; pic.src = new URL('ground.webp', import.meta.url).href;
  const self = {
    glyphSize: 64, ink: new Float32Array(4), get width() { return W; }, get height() { return H; }, resize(w, h) { W = canvas.width = Math.round(w); H = canvas.height = Math.round(h); },
    setShape(s) { shape = s; self.ink = new Float32Array(s.n * 4).fill(1e6); fills.clear(); }, inked() {}, climb() {}, glyph() {}, room() {}, putWord() {}, putGrains() {}, setVoice(i, c, l = 1) { lights.set(i, l); }, light(i, l) { lights.set(i, l); },
    fill(id, at, hex) { fills.set(id, { at, hex: hex || fills.get(id)?.hex }); }, empty: id => fills.delete(id), filled: id => fills.get(id)?.at ?? 1e6,
    lens(cam) { return { D: cam.span * 2.1, sx: 2 / cam.span, sy: 2 / cam.span * W / H, px: cam.px || 0, py: cam.py || 0 }; },
    toScreen(cam, x, y) { const l = self.lens(cam); return [((x - cam.x) * l.sx + l.px + 1) * W / 2, (1 - l.py + (y - cam.y) * l.sy) * H / 2, 1]; },
    toFloor(cam, X, Y) { const l = self.lens(cam); return [cam.x + (X / W * 2 - 1 - l.px) / l.sx, cam.y + (Y / H * 2 - 1 + l.py) / l.sy]; },
    draw({ time, cam, dots, ledge }) {
      const u = W / cam.span, bg = g.createRadialGradient(W * .2, H * .2, 0, W * .5, H * .4, Math.max(W, H) * .8), P = shape.points, spot = i => self.toScreen(cam, P[i * 4], P[i * 4 + 1]), at = (list, wide, colour, close) => { g.beginPath(); list.forEach(i => g.lineTo(...spot(i))); if (close) { g.closePath(); g.fillStyle = colour; g.fill(); } else { g.lineWidth = wide; g.strokeStyle = colour; g.stroke(); } };
      if (paper.ground) { const [x, y] = self.toScreen(cam, 0, 0), k = u * TILE / paper.ground.wide; paper.ground.setTransform(new DOMMatrix([k, 0, 0, k, x, y])); g.fillStyle = paper.ground; g.fillRect(0, 0, W, H); bg.addColorStop(0, '#ffb05a30'); bg.addColorStop(.55, '#0a0a1266'); bg.addColorStop(1, '#07070ccc'); } else { bg.addColorStop(0, '#4a3524'); bg.addColorStop(1, '#17120f'); } g.fillStyle = bg; g.fillRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round';
      for (const f of shape.faces) { const q = fills.get(f.id); if (q?.hex && q.at < time) at(f.points.filter((_, k) => k % 3 === 0), 0, q.hex, true); }
      at(Array.from({ length: Math.ceil(shape.n / 4) + 1 }, (_, k) => k * 4 % shape.n), Math.max(1, u * .03), '#cdbfa833');
      for (let i = 0; i < dots.length; i += 4) if (dots[i + 2] <= time) { const [x, y] = self.toScreen(cam, dots[i], dots[i + 1]); g.fillStyle = dots[i + 3] < 0 ? '#ffb516' : '#fbf1df'; g.beginPath(); g.arc(x, y, Math.abs(dots[i + 3]) * u, 0, 7); g.fill(); }
      for (let i = 0; i < shape.n; i += 3) { const k = i * 4; if (self.ink[k] > time || self.ink[k + 1] < .001) continue; g.globalAlpha = Math.min(1, lights.get(Math.round(self.ink[k + 2])) ?? 1); at([i, (i + 3) % shape.n], self.ink[k + 1] * 2 * u, '#fbf1df'); } g.globalAlpha = 1;
      if (ledge) { const down = ledge.way[1], e = down ? ledge.at : -ledge.at, s = 2.2 / ledge.unit, dark = down ? g.createLinearGradient(0, e - s, 0, e) : g.createLinearGradient(e + s, 0, e, 0); dark.addColorStop(0, '#0000'); dark.addColorStop(1, '#000c'); g.fillStyle = dark; g.fillRect(0, 0, W, H); if (paper.stone) paper.stone.setTransform(new DOMMatrix().scale(6.7 / ledge.unit / paper.stone.wide)); g.fillStyle = paper.stone || '#2b2a2c'; down ? g.fillRect(0, e, W, H) : g.fillRect(0, 0, e, H); g.fillStyle = '#d8c9b855'; down ? g.fillRect(0, e, W, 2) : g.fillRect(e - 2, 0, 2, H); }
    },
  };
  return makeStage(self, { px: 20 });
}
