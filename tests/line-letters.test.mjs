import test from 'node:test';
import assert from 'node:assert/strict';
import { makeShape } from '../public/line/shape.js';
import { makePlan, needs } from '../public/line/plan.js';
import { hang, spread } from '../public/line/hang.js';
import { practice } from '../public/line/practice.js';
import { real } from './line-width.mjs';

// Two letters of one word touch if their feet are squeezed together, or if the word bends round until its ends meet. Worked out here from the line itself.
function letters(shape, d, w, right) {
  if (w.leaf) return { near: 1, ends: 9 };                             // it stands straight, beside the line
  const n = Math.max(2, Math.round(w.wide / w.em / .55)), m = shape.at(d), way = w.way ?? (m.tx * right[0] + m.ty * right[1] >= 0 ? 1 : -1), along = k => Array.from({ length: k + 1 }, (_, i) => shape.at(d + way * (i / k - .5) * w.wide)), spots = along(n), unit = (x, y) => { const l = Math.hypot(x, y); return [x / l, y / l]; }, mean = unit(...along(18).reduce(([x, y], q) => [x + q.tx * way, y + q.ty * way], [0, 0])), lean = w.lean ?? .5;          // as words.js does it
  const feet = spots.map(q => { const [x, y] = unit(q.tx * way * lean + mean[0] * (1 - lean), q.ty * way * lean + mean[1] * (1 - lean)); return [q.x - y * .62 * w.em, q.y + x * .62 * w.em]; }), step = w.wide / n; let near = 9, ends = 9;
  for (let i = 0; i <= n; i++) for (let j = i + 1; j <= n; j++) { const far = Math.hypot(feet[i][0] - feet[j][0], feet[i][1] - feet[j][1]); if (j === i + 1) near = Math.min(near, far / step); else if ((j - i) * step > 1.2 * w.em) ends = Math.min(ends, far / w.em); } return { near, ends };
}
test('no two letters of a word run into each other, in any of the 11 languages, on any size of line', () => {
  assert.equal(new Set(practice(25).map(v => v.lang)).size, 11); const check = (shape, d, w, right, where) => { const { near, ends } = letters(shape, d, w, right); assert.ok(near > .5, `${w.text}, ${where}: letters at ${near.toFixed(2)} of their distance`); assert.ok(ends > .3, `${w.text}, ${where}: its ends meet`); };
  for (const n of [8, 12, 16, 20, 24, 36, 60]) { const s = makeShape(n), p = makePlan(s, practice(n), { measure: real, close: true }); for (const q of p.parts) for (const w of q.words) check(s, w.d, w, [Math.cos(q.roll), Math.sin(q.roll)], n + ' voices'); for (const w of spread(p)) check(s, w.d, w, [1, 0], n + ' voices, all at once'); }
  for (const n of [8, 24]) { const shape = makeShape(n); for (const v of practice(25)) for (let k = 0; k < 6; k++) { const length = needs(v, real) * .74 + 1.2, line = { shape, from: shape.length * k / 6, dir: k % 2 ? 1 : -1, right: [1, 0] }; for (const w of hang(v.words, { em: Math.min(.74, .92 * length / v.words.reduce((x, y) => x + real(y.text) + .34, 0)), length, measure: real, soft: () => .5, far: t => length * t / v.seconds, line })) check(shape, line.from + line.dir * w.at, w, line.right, 'a visitor'); } }
});
