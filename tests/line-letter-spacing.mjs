import assert from 'node:assert/strict';

// Two letters of one word touch if their feet are squeezed together, or if the word bends round until its ends meet. Worked out here from the line itself.
function letters(shape, d, w, right) {
  if (w.leaf) return { near: 1, ends: 9 };                             // it stands straight, beside the line
  const n = Math.max(2, Math.round(w.wide / w.em / .55)), m = shape.at(d), way = w.way ?? (m.tx * right[0] + m.ty * right[1] >= 0 ? 1 : -1), along = k => Array.from({ length: k + 1 }, (_, i) => shape.at(d + way * (i / k - .5) * w.wide)), spots = along(n), unit = (x, y) => { const l = Math.hypot(x, y); return [x / l, y / l]; }, mean = unit(...along(18).reduce(([x, y], q) => [x + q.tx * way, y + q.ty * way], [0, 0])), lean = w.lean ?? .5;          // as words.js does it
  const feet = spots.map(q => { const [x, y] = unit(q.tx * way * lean + mean[0] * (1 - lean), q.ty * way * lean + mean[1] * (1 - lean)); return [q.x - y * .62 * w.em, q.y + x * .62 * w.em]; }), step = w.wide / n; let near = 9, ends = 9;
  for (let i = 0; i <= n; i++) for (let j = i + 1; j <= n; j++) { const far = Math.hypot(feet[i][0] - feet[j][0], feet[i][1] - feet[j][1]); if (j === i + 1) near = Math.min(near, far / step); else if ((j - i) * step > 1.2 * w.em) ends = Math.min(ends, far / w.em); } return { near, ends };
}

export const check = (shape, d, w, right, where) => { const { near, ends } = letters(shape, d, w, right); assert.ok(near > .5, `${w.text}, ${where}: letters at ${near.toFixed(2)} of their distance`); assert.ok(ends > .3, `${w.text}, ${where}: its ends meet`); };
