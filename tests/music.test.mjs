import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { BAR, BEAT, GROUPS, nextOn } from '../public/shared/band.js';
import { lead } from '../public/shared/clips.js';
import { RAGA, SA, melody, pitch, voiced } from '../public/shared/doorstep.js';
import { CLIPS, CRACKS } from '../public/paper/recorded.js';
import { LANGS } from '../public/paper/words.js';

const R = 44100, sound = x => ({ sampleRate: R, getChannelData: () => x });
const voice = tones => { const x = new Float32Array(R * tones.length * 0.5 + R); tones.forEach((f, w) => { if (f) for (let i = 0; i < 0.4 * R; i++) { const t = i / R; for (let h = 1; h < 9; h++) x[Math.round(w * 0.5 * R) + i] += (0.2 / h) * Math.sin(2 * Math.PI * f * h * t); } }); return x; };

test('the laughing minute is exactly a minute, and its groups follow each other', () => {
  assert.ok(Math.abs(144 * BEAT - 60) < 1e-9); let at = 0; for (const [from, beats] of GROUPS) { assert.equal(from, at); at += beats; } assert.equal(at, 144);
});
test('the next bar is never in the past, and never too close to be played', () => {
  for (const now of [0, 0.01, 1.6, 1.66, 1.67, 7.2]) { const t = nextOn(0.5, BAR, now, 0.12); assert.ok(t >= now + 0.12 - 1e-6 && t < now + 0.12 + BAR + 0.5); assert.ok(Math.abs((t - 0.5) / BAR - Math.round((t - 0.5) / BAR)) < 1e-6); }
});
test('silence that a decoder adds is skipped, and music that begins at once is not', () => {
  const x = new Float32Array(R); for (let i = 0; i < 4000; i++) x[1105 + i] = 0.8; assert.ok(Math.abs(lead(sound(x), 0) - 1105 / R) < 1e-3); assert.equal(lead(sound(x.subarray(1105)), 0), 0); assert.equal(lead(sound(new Float32Array(R)), 0), 0);
});
test('it hears how high a voice is, and hears nothing in silence', () => {
  for (const f of [92, 130, 185, 240, 330]) { const got = voiced(voice([f]), R, 0, 0.4); assert.ok(Math.abs(12 * Math.log2(got / f)) < 0.4, `${f} heard as ${got}`); } assert.equal(voiced(new Float32Array(R), R, 0, 0.4), null);
});
test('a voice that rises makes a tune that rises, always inside the raga, and it ends on a note of rest', () => {
  const tones = [130, 146, 165, 0, 196], words = tones.map((_, i) => ({ start: i * 0.5, end: i * 0.5 + 0.4 }));
  for (let turn = 0; turn < 9; turn++) { const m = melody(sound(voice(tones)), words, turn); assert.deepEqual(m.map(n => n.word), [0, 1, 2, 3, 4]); assert.ok(m[2].step > m[1].step && m[1].step > m[0].step && m[4].step > m[2].step); assert.ok([0, 2, 3].includes(((m.at(-1).step % 5) + 5) % 5)); for (const n of m) { const semis = Math.round(12 * Math.log2(pitch(n.step) / SA)); assert.ok(RAGA.includes(((semis % 12) + 12) % 12)); } }
  assert.equal(melody(sound(new Float32Array(R)), [{ start: 0, end: 0.4 }]).length, 1);          // a whisper still gets a note
});
test('a calm voice and an excited one both make a tune worth hearing, and a long word gets more than one note', () => {
  const span = m => Math.max(...m.map(n => n.step)) - Math.min(...m.map(n => n.step)), words = [0, 1, 2, 3].map(i => ({ start: i * 0.5, end: i * 0.5 + 0.4 }));
  const calm = melody(sound(voice([118, 124, 115, 121])), words), wild = melody(sound(voice([130, 200, 105, 165])), words); assert.ok(span(calm) >= 2 && span(calm) <= 6, `calm ${span(calm)}`); assert.ok(span(wild) >= 4 && span(wild) <= 9, `wild ${span(wild)}`);
  const long = melody(sound(voice([140, 170])), [{ start: 0, end: 1 }]); assert.equal(long.length, 2); assert.ok(long.every(n => n.word === 0) && long[1].at > 0.4 && long[1].step > long[0].step);
});
test('every sound the players ask for is there', () => {
  for (const n of ['burst', 'vamp', 'minute', 'minute-more', 'finale', 'tick', 'tock', 'swell', 'slip1', 'slip2', 'slip3', 'slip4', 'quiet']) assert.ok(existsSync(new URL(`../public/paper/music/${n}.mp3`, import.meta.url)), n);
  for (const n of ['dawn', 'pour', 'bowl-down', 'bowl-up', 'land1', 'land2', 'land3', 'land4', 'broom', 'string-low', 'string-high', 'bell']) assert.ok(existsSync(new URL(`../public/line/sound/${n}.mp3`, import.meta.url)), n);
});
test('the list of what the Editor recorded is exactly what is there, and he can cough and laugh in every language', () => {
  const at = new URL('../public/paper/clips/', import.meta.url);
  for (const l of LANGS) { assert.deepEqual([...CLIPS[l]].sort(), readdirSync(new URL(l + '/', at)).map(f => f.replace('.mp3', '')).sort(), l); assert.ok(CLIPS[l].includes('cough') && CLIPS[l].includes('laugh'), l); }
  for (const l in CRACKS) assert.ok(CLIPS[l].includes('breaks') && CRACKS[l] > 1 && CRACKS[l] < 4, l);
});
