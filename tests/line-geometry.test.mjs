import test from 'node:test';
import assert from 'node:assert/strict';
import { makeShape } from '../public/line/shape.js';
import { makePlan, needs } from '../public/line/plan.js';
import { hang } from '../public/line/hang.js';
import { practice } from '../public/line/practice.js';
import { real } from './line-width.mjs';
import { check } from './line-letter-spacing.mjs';

const measure = t => [...t].length * .5;

test('any number of voices closes the line exactly, and no words touch', () => {
  for (const n of [1, 5, 12, 16, 20, 24, 25, 31, 60]) {
    const s = makeShape(n), v = practice(n), p = makePlan(s, v, { measure, close: true }); assert.ok(p.whole, n + ' voices'); assert.ok(Math.abs(p.drawn - s.length) < 1e-3);
    p.parts.forEach(q => q.words.forEach((w, k) => { if (k) assert.ok(w.at > q.words[k - 1].at, 'in order'); assert.ok(w.go > w.come); }));
    const used = new Set(); for (const q of p.parts) { let was = -1; for (let k = 0; k < q.count; k++) { const i = q.index(k); assert.ok(!used.has(i), 'no point twice'); used.add(i); assert.ok(q.into(k) > was); was = q.into(k); } } assert.equal(used.size, s.n, 'every point once');
    // Each new stretch touches what is already there, so the line is in one piece from the first voice to the last.
    let a = p.parts[0].from, b = a; for (const q of p.parts) { const end = q.dir > 0 ? a : b, gap = Math.abs(((q.from - end) / s.length + 1.5) % 1 - .5) * s.length; assert.ok(gap < 1e-3, 'joined on'); if (q.dir > 0) a += q.length; else b -= q.length; }
    const ink = p.write(new Float32Array(s.n * 4)); for (const q of p.parts) for (let k = 1; k < q.count; k++) assert.ok(ink[q.index(k) * 4] >= ink[q.index(k - 1) * 4] - 1e-4, 'drawn in order');
  }
});

test('visitor letters stay apart around the line in both directions', () => {
  for (const n of [8, 24]) { const shape = makeShape(n); for (const v of practice(25)) for (let k = 0; k < 6; k++) { const length = needs(v, real) * .74 + 1.2, line = { shape, from: shape.length * k / 6, dir: k % 2 ? 1 : -1, right: [1, 0] }; for (const w of hang(v.words, { em: Math.min(.74, .92 * length / v.words.reduce((x, y) => x + real(y.text) + .34, 0)), length, measure: real, soft: () => .5, far: t => length * t / v.seconds, line })) check(shape, line.from + line.dir * w.at, w, line.right, 'a visitor'); } }
});
