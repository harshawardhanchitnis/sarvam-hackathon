// The line's geometry, and the whole life of a guess, on practice answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
process.env.DATA_DIR = await mkdtemp(path.join(tmpdir(), 'line-')); process.env.SARVAM_MOCK = '1'; process.env.LINE_ANSWER = 'a paper boat'; process.env.LINE_OWNER_PASSWORD = 'correct horse battery';
const { makeShape, SIZES } = await import('../public/line/shape.js'), { follow, makePlan, needs } = await import('../public/line/plan.js'), { hang, lap, over, spread } = await import('../public/line/hang.js'), { practice } = await import('../public/line/practice.js');
const guess = await import('../api/line-guess.js'), speak = await import('../api/line-say.js'), voices = await import('../api/line-voices.js'), owner = await import('../api/line-owner.js');
const { wav, fakeSpeech } = await import('../api/_sample.js'), book = await import('../tools/line/book.mjs');
const measure = t => [...t].length * .5, at = (p, init) => new Request('http://x/api/' + p, init);
const clip = wav(fakeSpeech('is it a new game, maybe?', 1, 16000), 16000);
const send = async (query, body = clip, type = 'audio/wav', from = '1.1.1.1') => guess.POST(at('line-guess?' + query, { method: 'POST', headers: { 'content-type': type, 'x-forwarded-for': from }, body, duplex: 'half' }));
const lines = async r => (await r.text()).trim().split('\n').map(l => JSON.parse(l)), key = { 'x-owner': 'correct%20horse%20battery' };
const own = (body, headers = key) => owner.POST(at('line-owner', { method: 'POST', headers, body: JSON.stringify(body) }));

test('every size is one closed line', () => {
  assert.deepEqual(SIZES, [13, 21, 25, 37, 41, 61]); for (const dots of SIZES) {
    const s = makeShape(1, { dots }); assert.equal(s.size, dots); assert.equal(s.dots.length, dots);
    let far = 0; for (let i = 0; i < s.n; i++) { const a = s.at(i * s.step), b = s.at((i + 1) * s.step); far = Math.max(far, Math.hypot(a.x - b.x, a.y - b.y)); } assert.ok(far < s.step * 1.2, 'no jump anywhere, the last point included');
  }
});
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
// How wide a letter is in the page's own font, on average, in each script.
const WIDE = [[/[\u0900-\u097f]/, .46], [/[\u0980-\u09ff]/, .47], [/[\u0a00-\u0a7f]/, .47], [/[\u0a80-\u0aff]/, .47], [/[\u0b00-\u0b7f]/, .58], [/[\u0b80-\u0bff]/, .59], [/[\u0c00-\u0c7f]/, .45], [/[\u0c80-\u0cff]/, .58], [/[\u0d00-\u0d7f]/, .82], [/./, .48]], real = t => [...t].length * WIDE.find(([re]) => re.test(t))[1];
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
test('where a stretch loops over itself, its words slide clear of one another', () => {
  const shape = makeShape(24); let before = 0, after = 0; for (const v of practice(25)) for (let k = 0; k < 8; k++) {
    const length = needs(v, real) * .78 + 2, line = { shape, from: shape.length * k / 8, dir: k % 2 ? 1 : -1, right: [1, 0] }, how = { em: .74, length, measure: real, soft: () => .5, far: t => length * t / v.seconds }, a = hang(v.words, how).map(w => ({ ...w, line })), b = hang(v.words, { ...how, line }).map(w => ({ ...w, line }));
    const mess = W => W.reduce((sum, w, i) => sum + W.slice(0, i).reduce((x, q) => x + lap(w, q), 0), 0); before += mess(a) > .8; after += mess(b) > .8; b.forEach((w, i) => { assert.ok(w.leaf ? w.at > 0 && w.at < length : w.at - w.wide / 2 > -.01 && w.at + w.wide / 2 < length + .01); if (i) assert.ok(w.at > b[i - 1].at, 'in order'); }); }
  assert.ok(before > 8, 'the practice answers do run into this'); assert.equal(after, 0);
});
test('every word can hang at once, each on its own stretch, and hardly any on another', () => {
  for (const n of [8, 24]) { const s = makeShape(n), p = makePlan(s, practice(n), { measure, close: true }), all = spread(p); assert.equal(all.length, p.parts.reduce((sum, q) => sum + q.words.length, 0));
    p.parts.forEach(q => { let edge = 0; for (const w of all.filter(w => w.voice === q.i)) { const x = (w.d - q.from) * q.dir; assert.ok(x > edge, 'in order'); edge = x; } assert.ok(edge < q.length, 'on its own stretch'); });
    const line = { shape: s, from: 0, dir: 1, right: [1, 0] }, put = all.map(w => ({ ...w, at: w.d, line })); let on = 0; put.forEach((w, i) => put.slice(0, i).forEach(o => { on += lap(w, o) > .8; })); assert.ok(on <= n / 5, `${on} pairs`); }
});
test('most words of a guess follow one another to the right or downwards, as people read', () => {
  for (const n of [12, 24, 36]) { const s = makeShape(n), p = makePlan(s, practice(n), { measure: real, close: true }); let good = 0, all = 0; for (const q of p.parts) q.words.forEach((w, i) => { if (!i) return; const a = q.words[i - 1]; all++; if (w.x - a.x > .3 || w.y - a.y > .4) good++; }); assert.ok(good / all > .7, `${n} voices: ${Math.round(100 * good / all)}%`); }
});
test('every word can be read: nearly level, long enough, and never across somebody else’s or the lamp', () => {
  for (const n of [5, 12, 24, 40]) for (const close of [true, false]) {
    const s = makeShape(n), p = makePlan(s, practice(n), { measure: real, close, gap: .32, hold: 1.5 }), waits = [];
    p.parts.forEach((q, j) => { const right = [Math.cos(q.roll), Math.sin(q.roll)]; q.words.forEach((w, i) => {
      let x = 0, y = 0; for (let k = 0; k <= 12; k++) { const a = s.at(w.d + w.way * (k / 12 - .5) * w.wide); x += a.tx * w.way; y += a.ty * w.way; } const [a, b] = w.leaf ? w.leaf.right : [x / Math.hypot(x, y), y / Math.hypot(x, y)];
      assert.ok(a * right[0] + b * right[1] > Math.cos(40 / 57.3), `${w.text}: turned by ${Math.round(57.3 * Math.acos(a * right[0] + b * right[1]))} degrees`); assert.ok(w.go - w.come >= 1.5 - 1e-6, w.text + ' is gone too soon'); for (const [x, y, r] of s.lamp.spots) assert.ok(over(w, x, y, r) < .1, `${n} voices: ${w.text} hangs across the lamp`); waits.push(w.come - q.start - q.voice.words[i].start);
      for (const o of p.parts.slice(0, j)) for (const v of o.words) if (v.go + .5 > w.come) assert.ok(lap(v, w) <= .1, `${n} voices: ${v.text} and ${w.text} lie on one another`); }); });
    assert.ok(waits.filter(t => t > .6).length <= Math.max(2, waits.length * .05), 'hardly any word waits for another to go'); assert.ok(Math.max(...waits) < 1.6);
  }
});
test('the hand is where the ink says it is', () => { const s = makeShape(12), p = makePlan(s, practice(12), { measure }), q = p.parts[4]; for (const u of [.1, .4, .8]) { const t = q.start + u * (q.end - q.start); assert.ok(Math.abs(q.when(q.far(t)) - t) < .03); } });

test('the camera goes from one voice to the next without a jerk', () => {
  for (const n of [12, 24]) { const s = makeShape(n), p = makePlan(s, practice(n), { measure }), path = []; for (let t = p.parts[0].start; t < p.end; t += 1 / 60) path.push(follow(p, t, .6)); const jerk = Math.max(...path.slice(2).map((c, i) => Math.hypot(...c.map((v, k) => (v - 2 * path[i + 1][k] + path[i][k]) * [1, 1, 3][k])))); assert.ok(jerk < .1, `${n} voices: ${jerk.toFixed(2)}`); }
});

test('a guess: heard, answered, kept, then shown only after the owner says yes, then taken down', async () => {
  const r = await send('keep=1&adult=1'); assert.equal(r.status, 200); const got = await lines(r); assert.deepEqual(got.map(o => Object.keys(o)[0]), ['heard', 'verdict', 'kept']);
  assert.ok(got[0].heard.words.length); assert.equal(got[1].verdict.right, false); assert.ok(got[1].verdict.reply); const { id, key: mine } = got[2].kept; assert.equal((await book.read(id)).practice, true);          // without Sarvam it never counts as a real voice
  const list = async () => (await (await voices.GET(at('line-voices'))).json()).voices; assert.deepEqual(await list(), []); assert.equal((await voices.GET(at('line-voices?id=' + id))).status, 404);
  const waiting = await (await owner.GET(at('line-owner', { headers: key }))).json(); assert.equal(waiting.guesses[0].id, id); assert.equal(waiting.guesses[0].key, undefined); assert.equal((await owner.GET(at('line-owner?id=' + id, { headers: key }))).status, 200);
  assert.equal((await own({ id, do: 'show', name: 'Asha' })).status, 200); const [v] = await list(); assert.equal(v.id, id); assert.equal(v.name, 'Asha'); assert.equal(v.key, undefined); assert.equal(v.agreed, undefined);
  const s = await voices.GET(at('line-voices?id=' + id)); assert.equal(s.headers.get('content-type'), 'audio/wav'); assert.equal((await s.arrayBuffer()).byteLength, clip.length);
  assert.equal((await own({ id, do: 'words', text: 'one two' })).status, 200); assert.equal((await list())[0].words.length, 2);
  const down = k => voices.POST(at('line-voices', { method: 'POST', body: JSON.stringify({ id, key: k }) })); assert.equal((await down('not it')).status, 403); assert.equal((await down(mine)).status, 200); assert.deepEqual(await list(), []); assert.equal(await book.read(id), null);
});
test('nothing is kept unless the person agreed and is an adult, and guessing without keeping needs neither', async () => {
  const before = (await book.all()).length; assert.deepEqual((await lines(await send('keep=0&adult=0', clip, 'audio/wav', '2.2.2.2'))).map(o => Object.keys(o)[0]), ['heard', 'verdict']); assert.equal((await send('keep=1', clip, 'audio/wav', '2.2.2.2')).status, 403); assert.equal((await book.all()).length, before);
  await assert.rejects(book.keep({ sound: clip, type: 'audio/wav', agreed: { public: true } }), /nobody agreed/);
});
test('only sound, and only so much of it', async () => {
  assert.equal((await send('', 'hello', 'text/plain', '3.3.3.3')).status, 415); assert.equal((await send('', wav(new Int16Array(16000 * 31), 16000), 'audio/wav', '3.3.3.3')).status, 413);
  let last; for (let i = 0; i < 21; i++) last = await send('', clip, 'audio/wav', '4.4.4.4'); assert.equal(last.status, 429);
});
test('the voice only says what we wrote', async () => {
  const say = b => speak.POST(at('line-say', { method: 'POST', body: JSON.stringify(b) })); assert.equal((await say({ text: 'anything at all', lang: 'en-IN' })).status, 403); assert.equal((await say({ text: 'Hello there', lang: 'en-IN', pass: guess.pass('Hello there', 'hi-IN') })).status, 403);
  const ok = await say({ text: 'Hello there', lang: 'en-IN', pass: guess.pass('Hello there', 'en-IN') }); assert.equal(ok.status, 200); assert.ok((await ok.arrayBuffer()).byteLength > 5000); const again = () => say({ text: 'Hello there', lang: 'en-IN', pass: guess.pass('Hello there', 'en-IN') }).then(r => r.status); assert.deepEqual([await again(), await again(), await again()], [200, 200, 403]);          // a pass is not a free voice
  assert.ok(guess.passes(guess.pass('Hi', 'en-IN', 1), 'Hi', 'en-IN')); assert.ok(!guess.passes(guess.pass('Hi', 'en-IN', 2), 'Hi', 'en-IN')); assert.equal(guess.spoken('ur-IN'), 'hi-IN'); assert.equal(guess.spoken('fr-FR'), 'en-IN');
});
const COUNT = 'line-count.json', { store } = await import('../api/_store.js'), indiaDay = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
test('the whole site stops for the day before the credits do', async () => {
  const day = indiaDay(), was = await store.get(COUNT); assert.equal(was.day, day); assert.ok(was.guess > 0);
  await store.put(COUNT, { day, guess: guess.DAY }); assert.deepEqual(await lines(await send('keep=0', clip, 'audio/wav', '6.6.6.6')), [{ later: true }]);          // not even an error
  const got = await lines(await send('keep=1&adult=1', clip, 'audio/wav', '6.6.6.6')); assert.equal(got[0].later, true); const { id } = got[1].kept, g = await book.read(id); assert.equal(g.text, ''); assert.ok(g.loud);          // the voice is kept without its words
  assert.equal((await own({ id, do: 'show' })).status, 422); assert.equal((await own({ id, do: 'words', text: 'is it a boat' })).status, 200); const { words, state } = await book.read(id); assert.equal(words.length, 4); assert.equal(state, 'waiting'); words.forEach(([, a, b], i) => assert.ok(b > a && (!i || a >= words[i - 1][1]))); assert.equal((await own({ id, do: 'show' })).status, 200); await book.takeDown(id);
  await store.put(COUNT, { day: '2000-01-01', guess: guess.DAY }); assert.equal((await send('', clip, 'audio/wav', '6.6.6.6')).status, 200); assert.equal((await store.get(COUNT)).guess, 1);
  const { all } = await store.get(COUNT); await store.put(COUNT, { day: '2000-01-01', guess: 5, all: 450 }); assert.deepEqual(await lines(await send('keep=1&adult=1', clip, 'audio/wav', '6.6.6.7')), [{ later: true }]); await store.put(COUNT, { day, guess: 1, all });          // and for good, before the store is full
});
// The free plan of the live store: 10,000 reads and 2,000 writes a month, then shut for 30 days. Listing counts as a write, deleting is free.
const spent = async work => { const was = { ...store }, n = { reads: 0, writes: 0 }; for (const [name, kind] of [['get', 'reads'], ['put', 'writes'], ['list', 'writes']]) store[name] = (...a) => { n[kind]++; return was[name](...a); }; try { await work(); } finally { Object.assign(store, was); } return n; };
test('a visitor, a guess and the owner’s yes each cost the store next to nothing', async () => {
  let id; const guessed = await spent(async () => { id = (await lines(await send('keep=1&adult=1', clip, 'audio/wav', '7.7.7.7'))).at(-1).kept.id; }); assert.ok(guessed.writes <= 3, JSON.stringify(guessed));
  const asked = async since => (await owner.GET(at('line-owner' + (since ? '?since=' + encodeURIComponent(since) : ''), { headers: key }))).json(), { stamp } = await asked(); let same; const idle = await spent(async () => { same = await asked(stamp); }); assert.deepEqual(same.same, true); assert.deepEqual(idle, { reads: 1, writes: 0 });
  const yes = await spent(() => own({ id, do: 'show', text: 'is it a kite', name: 'Ravi' })); assert.deepEqual(yes, { reads: 3, writes: 2 }); const [v] = (await (await voices.GET(at('line-voices'))).json()).voices; assert.equal(v.text, 'is it a kite'); assert.equal(v.at, undefined);
  const list = await voices.GET(at('line-voices')), one = await voices.GET(at('line-voices?id=' + id)); for (const [r, tag] of [[list, 'line'], [one, 'voice-' + id]]) { assert.match(r.headers.get('cache-control'), /s-maxage=\d{3,}/, 'the network keeps it'); assert.equal(r.headers.get('vercel-cache-tag'), tag); }
  const next = (await lines(await send('keep=1&adult=1', clip, 'audio/wav', '7.7.7.7'))).at(-1).kept.id, have = async ids => (await owner.GET(at(`line-owner?since=${encodeURIComponent(stamp)}&have=${ids}`, { headers: key }))).json(); let fresh;
  const { reads } = await spent(async () => { fresh = await have(await book.ids().then(l => l.filter(i => i !== next))); }); assert.deepEqual(fresh.guesses.map(g => g.id), [next]); assert.ok(fresh.ids.includes(id)); assert.equal(fresh.guesses[0].key, undefined); assert.ok(reads <= 3, 'only the new one is read');
  await book.takeDown(id); assert.ok(!(await have([id, next])).ids.includes(id)); await book.takeDown(next);
});
test('voices stay in order, and the list mends itself', async () => {
  const add = async order => { const g = await book.keep({ sound: clip, type: 'audio/wav', lang: 'hi-IN', text: 'x', words: [], seconds: 1, loud: '', state: 'shown', order, agreed: { public: true, adult: true } }); return g.id; }, c = await add(3), a = await add(1), b = await add(2); assert.deepEqual((await book.shown()).map(v => v.id), [a, b, c]);
  await store.put('line-shown.json', []); assert.equal((await owner.GET(at('line-owner', { headers: key }))).status, 200); assert.deepEqual((await book.shown()).map(v => v.id), [a, b, c]); assert.equal(await book.mend(await book.all()), false); for (const id of [a, b, c]) await book.takeDown(id); assert.deepEqual(await book.shown(), []);
});
test('when the store does not answer, people can still guess, and the credits are still safe', async () => {
  const was = { ...store }; for (const k of Object.keys(was)) store[k] = async () => { throw new Error('shut'); };
  try { assert.deepEqual((await lines(await send('keep=0', clip, 'audio/wav', '8.8.8.8'))).map(o => Object.keys(o)[0]), ['heard', 'verdict']); let yes = 0; for (let i = 0; i < guess.DAY; i++) yes += await book.oneMore('guess', guess.DAY); assert.ok(yes < guess.DAY / 5); } finally { Object.assign(store, was); }
});
test('the owner’s door', async () => {
  assert.equal((await own({ id: 'x', do: 'show' }, { 'x-owner': 'wrong' })).status, 401); assert.equal((await owner.GET(at('line-owner'))).status, 401); assert.equal((await own({ id: 'gnothing1', do: 'show' })).status, 404); assert.equal((await own({ id: '../../etc', do: 'show' })).status, 404);
  const was = process.env.LINE_OWNER_PASSWORD; delete process.env.LINE_OWNER_PASSWORD; assert.equal((await owner.GET(at('line-owner', { headers: key }))).status, 503); process.env.LINE_OWNER_PASSWORD = was;
  let last; for (let i = 0; i < 12; i++) last = await own({}, { 'x-owner': 'guess' + i, 'x-forwarded-for': '9.9.9.9' }); assert.equal(last.status, 429);
});
test('a closed line takes no more guesses', async () => {
  assert.equal((await own({ do: 'close' })).status, 200); assert.equal((await (await voices.GET(at('line-voices'))).json()).closed, true); assert.equal((await send('', clip, 'audio/wav', '5.5.5.5')).status, 503); assert.equal((await own({ do: 'open' })).status, 200); assert.equal((await send('', clip, 'audio/wav', '5.5.5.5')).status, 200);
});
test('a fan in the room draws nothing, and a quiet room changes nothing', async () => {
  const { hush, openEar } = await import('../public/line/hush.js'), say = i => i % 60 < 40 ? .7 + .1 * Math.sin(i) : 0, fan = i => .38 + .04 * Math.sin(i * 7.3), noisy = Array.from({ length: 300 }, (_, i) => Math.max(say(i), fan(i))), clean = Array.from({ length: 300 }, (_, i) => say(i) || .02);
  const out = hush(noisy); noisy.forEach((_, i) => say(i) ? assert.ok(out[i] > .35, 'the voice stays') : assert.ok(out[i] < .06, 'the fan is gone')); assert.deepEqual(hush(clean), clean); assert.deepEqual(hush([]), []);
  const ear = openEar(); let voice = 0, still = 0; for (let i = 0; i < 900; i++) { const talking = i > 180 && i % 90 < 60, v = ear(talking ? .72 : fan(i), 1 / 60); if (i > 180) talking ? voice = Math.max(voice, v) : still = Math.max(still, v); } assert.ok(voice > .4 && still < .08, `${voice} ${still}`);
});
test('nothing on the page needs a phone newer than 2022', async () => {
  const { readdir, readFile } = await import('node:fs/promises'), dir = path.resolve(import.meta.dirname, '../public/line'), late = /\.(toReversed|toSorted|toSpliced|findLast|isSubsetOf|union|difference)\(|AbortSignal\.(timeout|any)|(Object|Map)\.groupBy|Promise\.withResolvers|Array\.fromAsync|URL\.canParse/;
  for (const f of (await readdir(dir)).filter(f => /\.(js|html)$/.test(f))) { const found = late.exec(await readFile(path.join(dir, f), 'utf8')); assert.ok(!found, `${f}: ${found?.[0]}`); }
});
test('the page finds its files at /line as well as at /line/', async () => {
  const { readFile } = await import('node:fs/promises'), html = await readFile(path.resolve(import.meta.dirname, '../public/line/index.html'), 'utf8'), base = html.indexOf('<base href="/line/">'); assert.ok(base > 0); assert.ok(base < html.search(/ (href|src)="(?!data:|\/line\/)/));
});
test('corrected words keep their times', () => { const was = [['a', .1, .3], ['b', .4, .9]]; assert.deepEqual(owner.fit(['x', 'y'], was), [['x', .1, .3], ['y', .4, .9]]); const three = owner.fit(['ab', 'c', 'd'], was); assert.equal(three.length, 3); assert.equal(three[0][1], .1); assert.ok(three.at(-1)[2] <= .9); });
