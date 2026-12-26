import test from 'node:test';
import assert from 'node:assert/strict';
import { makeShape } from '../public/line/shape.js';
import { makePlan } from '../public/line/plan.js';
import { spread } from '../public/line/hang.js';
import { practice } from '../public/line/practice.js';
import { real } from './line-width.mjs';
import { check } from './line-letter-spacing.mjs';

test('no two letters of a word run into each other, in any of the 11 languages, on any size of line', () => {
  assert.equal(new Set(practice(25).map(v => v.lang)).size, 11);
  for (const n of [8, 12, 16, 20, 24, 36, 60]) { const s = makeShape(n), p = makePlan(s, practice(n), { measure: real, close: true }); for (const q of p.parts) for (const w of q.words) check(s, w.d, w, [Math.cos(q.roll), Math.sin(q.roll)], n + ' voices'); for (const w of spread(p)) check(s, w.d, w, [1, 0], n + ' voices, all at once'); }
});
