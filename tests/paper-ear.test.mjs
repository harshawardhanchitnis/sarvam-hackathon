// When a string of scores counts as a laugh. The scores are made up here; the real ones were measured on real laughs in a noisy room.
import test from 'node:test';
import assert from 'node:assert/strict';
const { Ear } = await import('../public/paper/laugh.js');
const fires = scores => {
  let laughs = 0;
  const ear = new Ear(16000, () => null, { onLaugh: () => laughs++ });
  scores.forEach((laugh, i) => ear.decide({ laugh, cry: 0, cough: 0, speech: 0.5, t: i * 125, rms: 0.1 }));
  return laughs;
};
const room = (level, n = 60) => Array.from({ length: n }, (_, i) => level * (0.6 + 0.4 * (i % 2)));
test('three clear windows in a row are a laugh, two are not', () => {
  assert.equal(fires([...room(0), 0.02, 0.02, 0, 0, 0]), 0);
  assert.equal(fires([...room(0.005), 0.02, 0.02, 0.02]), 1);
  assert.equal(fires([0.02, 0.02, 0.02]), 1); // even right at the start
});
test('in a room full of talk a laugh may score lower, when it stands out from that room', () => {
  assert.equal(fires([...room(0.001), 0.007, 0.002, 0.007, 0.007]), 1);
  assert.equal(fires([...room(0.004), 0.007, 0.007, 0.007, 0.007]), 0); // this room always sounds a little like that
  assert.equal(fires([0.007, 0.007, 0.007, 0.007]), 0); // and before it knows the room it waits for a clear one
});
