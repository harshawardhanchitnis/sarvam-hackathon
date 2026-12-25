// Small drawing helpers for a 2D canvas.
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  mix = (a, b, k) => a + (b - a) * k;
export const oval = (g, x, y, a, b, fill, turn = 0) => {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, Math.max(0.01, a), Math.max(0.01, b), turn, 0, 7);
  g.fill();
};
// A path written out as fixed text is read once and kept. One with moving numbers in it is new every time, so it is not.
const known = new Map(),
  path = d => {
    let p = known.get(d);
    if (!p) {
      p = new Path2D(d);
      if (known.size < 600) known.set(d, p);
    }
    return p;
  };
export const shape = (g, d, fill) => {
  g.fillStyle = fill;
  g.fill(path(d));
};
export const line = (g, d, width, colour) => {
  g.strokeStyle = colour;
  g.lineWidth = width;
  g.lineCap = g.lineJoin = 'round';
  g.stroke(path(d));
};
export const stroke = (g, width, colour, ...at) => {
  g.strokeStyle = colour;
  g.lineWidth = width;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(at[0], at[1]);
  for (let i = 2; i < at.length; i += 2) g.lineTo(at[i], at[i + 1]);
  g.stroke();
};
// Something that never moves, drawn once at this size and then only copied.
const still = new Map();
export function backdrop(g, name, w, h, draw) {
  const key = name + w + 'x' + h;
  let c = still.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'));
    still.set(key, c);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(c, 0, 0);
}
export const box = (g, x, y, w, h, r, fill) => {
  g.fillStyle = fill;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};
