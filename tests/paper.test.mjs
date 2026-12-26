// The newspaper: the ready-made papers, the tone check, and the two functions on practice answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NEWS, edition, nearest, papersFor } from '../public/paper/news.js';
import { WORDS, LANGS, LINES, tongue } from '../public/paper/words.js';
import { THINGS } from '../public/paper/things.js';
process.env.SARVAM_MOCK = '1';
const { POST: print, verdict, flat, pass, echoes, pairs } = await import('../api/paper-print.js'),
  { EXAMPLES, MOST, alike, an, copied, hallowed, lazy, personal } = await import('../api/_desk.js'),
  { POST: say, GET: stock, EDITORS } = await import('../api/paper-say.js');

const SCRIPT = {
  hi: /[\u0900-\u097f]/,
  mr: /[\u0900-\u097f]/,
  bn: /[\u0980-\u09ff]/,
  pa: /[\u0a00-\u0a7f]/,
  gu: /[\u0a80-\u0aff]/,
  or: /[\u0b00-\u0b7f]/,
  ta: /[\u0b80-\u0bff]/,
  te: /[\u0c00-\u0c7f]/,
  kn: /[\u0c80-\u0cff]/,
  ml: /[\u0d00-\u0d7f]/,
  en: /[a-z]/i,
};
const all = NEWS.flatMap(n => LANGS.filter(l => n[l]).map(l => [n.id + ' ' + l, n, l]));

test('eleven papers, in every language he speaks', () => {
  assert.equal(NEWS.length, 11);
  for (const l of LANGS)
    assert.ok(
      NEWS.some(n => n[l]),
      l,
    );
  assert.ok(NEWS.every(n => n.en && n[n.home] && THINGS.includes(n.drawing)));
});
test('every line is there, is short enough, and never winks', () => {
  for (const [name, n, l] of all)
    for (const line of LINES) {
      const s = n[l][line];
      assert.ok(s, `${name} ${line} is missing`);
      assert.ok(s.length <= MOST[line] * 1.32, `${name} ${line} has ${s.length} characters`);
      assert.doesNotMatch(s, /[!?…]|\.\.|funny|hilarious/i, `${name} ${line}`);
      assert.match(s, SCRIPT[l], `${name} ${line} is in the wrong letters`);
      if (line !== 'headline') assert.match(s, /[.।]$/, `${name} ${line} does not stop`);
      assert.equal(flat(s, l).replace(/\s/g, ''), s.replace(/[“”]/g, '').replace(/\s/g, ''), `${name} ${line} would be changed for his voice`);
    }
});
test('every language has all of its printed and spoken words', () => {
  for (const l of LANGS) for (const k of Object.keys(WORDS.en)) assert.ok(WORDS[l][k] != null && WORDS[l][k] !== '', l + ' ' + k);
});

test('a story that misses the deadline gets the paper nearest to it', () => {
  for (const [name, n, l] of all) assert.equal(nearest(n[l].headline + ' ' + n[l].object, l)?.id, n.id, name);
  assert.equal(nearest('Salt went into the tea', 'en').id, 'salt');
  assert.equal(nearest('मैं लिफ्ट में खड़ा रहा', 'hi').id, 'lift');
  assert.equal(nearest('the lift would not move', 'ta'), null);
  assert.equal(nearest('the slipper is missing', 'en'), null);
});

const odds = (o, joke = 0.8) => ({
  kind: { probabilities: { small_mishap: 0, sad_or_serious: 0, danger: 0, about_a_person: 0, not_a_story: 0, ...o } },
  joke_ok: { noul: joke },
});
test('one paper a day, and tomorrow’s is still new tomorrow', () => {
  const ids = NEWS.map(n => n.id),
    read = {},
    regular = [];
  for (let day = 0; day < 8; day++) {
    const first = papersFor(ids, day, 500 + day, read);
    assert.equal(first.now, ids[day], 'today’s paper is the next in the pile');
    if (day) assert.equal(first.now, regular.at(-1), 'and it is what yesterday promised');
    assert.equal(papersFor(ids, day, 500 + day, read).now, first.now, 'it waits until it has been read');
    read[first.now] = 500 + day;
    regular.push(first.tomorrow);
    if (day === 0) {
      // somebody who cannot stop on the first day never sees the next day's
      const more = [];
      for (let k = 0; k < 12; k++) {
        const q = papersFor(ids, 0, 500, read);
        assert.notEqual(q.now, first.tomorrow);
        assert.notEqual(q.now, more.at(-1));
        read[q.now] = 500 + k / 100;
        more.push(q.now);
      }
      assert.equal(new Set(more.slice(0, 9)).size, 9, 'nine different ones before anything comes twice');
    }
  }
  assert.deepEqual(papersFor(['one'], 3, 9, { one: 9 }), { now: 'one', tomorrow: null });
  assert.deepEqual(papersFor(['one', 'two'], 0, 9, { one: 9 }), { now: 'two', tomorrow: null });
});
test('the tone check', () => {
  assert.equal(verdict(odds({ small_mishap: 0.9 })), 'print');
  assert.equal(verdict(odds({ small_mishap: 0.9 }, 0.2)), 'ask');
  assert.equal(verdict(odds({ small_mishap: 0.5, about_a_person: 0.5 })), 'ask');
  assert.equal(verdict(odds({ small_mishap: 0.7, sad_or_serious: 0.3 })), 'gentle');
  assert.equal(verdict(odds({ small_mishap: 0.8, danger: 0.16 })), 'ask');
  assert.equal(verdict(odds({ small_mishap: 0.6, danger: 0.3 })), 'help');
  assert.equal(verdict(odds({ sad_or_serious: 0.8, danger: 0.2 })), 'help');
});
test('every language learns from papers of its own', () => {
  for (const l of LANGS.filter(q => q !== 'en')) {
    const shots = pairs(l);
    assert.ok(shots.length, l);
    for (const [asked, own] of shots) {
      const { happened, english } = JSON.parse(asked);
      assert.match(happened, /^[ -~]+$/, l); // in English, whatever language it is for
      for (const line of LINES) {
        assert.match(own[line], SCRIPT[l], l);
        assert.match(english[line], /^[^\u0900-\u0d7f]+$/, l + ' ' + line);
      }
    }
  }
});
test('the two desks learn from our own jokes, and what they must not hand in is caught', () => {
  assert.equal(new Set(EXAMPLES.map(e => e.paper.id)).size, 24); // every example finds a paper of its own in the drawer
  for (const { told, paper } of EXAMPLES) {
    assert.equal(copied(paper.expert_punch), 1, told);
    assert.ok(!personal(Object.values(paper).join(' ')), told);
  }
  for (const s of ['The butter was looking away.', 'It was a holiday.']) assert.ok(copied(s) < 0.6, s);
  assert.ok(alike('Too long.', 'It was too long.') === 1 && alike('It had left.', 'It had won.') === 0);
  for (const s of ['It is resting.', 'It was very polite.', 'They are asleep now.']) assert.ok(lazy(s), s);
  for (const s of ['It was a mime.', 'It is on the ceiling.', 'Round is boring.']) assert.ok(!lazy(s), s);
  assert.ok(personal('He smiled.') && !personal('The heater was here.'));
  for (const s of ['Temple keeps footwear for extra security', 'The minister was asked.', 'It is praying.', 'A very good pandit.']) assert.ok(hallowed(s), s);
  for (const s of ['Slippers change careers.', 'It was a sprayer.', 'The administration of tea.', 'Idle since noon.']) assert.ok(!hallowed(s), s);
  assert.ok(!EXAMPLES.some(({ paper }) => hallowed(Object.values(paper).join(' '))));
  for (const [s, right] of [
    ['A off key note, and a empty cup.', 'An off key note, and an empty cup.'],
    ['It took a hour.', 'It took an hour.'],
    ['A useful one, a uniform and a one time offer to a user.', 'A useful one, a uniform and a one time offer to a user.'],
  ])
    assert.equal(an(s), right);
});
test('a front page that only says the story again is noticed', () => {
  const told = 'કાલે મેં પહેલી વાર રોટલી બનાવી. એ ગોળ નહીં પણ નકશા જેવી થઈ ગઈ.';
  assert.ok(echoes('ગઈકાલે મેં પહેલી વાર રોટલી બનાવી. એ ગોળ નહીં પણ નકશા જેવી થઈ ગઈ.', told));
  assert.ok(!echoes('ગઈકાલે એક રોટલીએ પહેલી વાર આકાર લીધો. તે હવે ગોળ નથી.', told));
});
test('he never shouts', () => {
  assert.equal(flat('It fell!! "Really"... yes?', 'en'), 'It fell. Really. yes.');
  assert.equal(flat('वह गिरा! (फिर)', 'hi'), 'वह गिरा। फिर');
  assert.equal(flat('ଚଷମା ସ୍ପଷ୍ଟ ଥିଲା।।', 'or'), 'ଚଷମା ସ୍ପଷ୍ଟ ଥିଲା।');
});
test('typed words give their language away', () => {
  for (const [name, n, l] of all) assert.equal(tongue(n[l].lead, l === 'mr' ? 'mr' : 'hi'), l, name);
  assert.equal(tongue('kal maine chashma dhoondha', 'en'), 'hi');
  // Hindi and Marathi share their letters
  for (const told of ['कुकरच्या शिट्ट्या मोजायला विसरलो, तीन झाल्या की चार', 'गजर संध्याकाळी सहाचा लागला', 'साखरेऐवजी मीठ टाकलं चहात', 'पाण्याची टाकी भरून वाहिली'])
    assert.equal(tongue(told, 'hi'), 'mr', told);
  for (const told of ['दूधवाला आया ही नहीं आज, काली चाय पीनी पड़ी', 'कुकर की सीटियाँ गिनना भूल गई']) assert.equal(tongue(told, 'hi'), 'hi', told);
  assert.equal(tongue('the keys were in the fridge', 'ta'), 'en');
});

let n = 0;
const ask = (body, headers = {}) =>
  new Request('http://x/api', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': 'visitor ' + n++, ...headers },
    body: typeof body === 'object' && !(body instanceof Uint8Array) ? JSON.stringify(body) : body,
  });
const events = async r =>
    (await r.text())
      .trim()
      .split('\n')
      .map(l => JSON.parse(l)),
  kinds = es => es.map(e => (e.line ? e.line[0] : Object.keys(e)[0]));
test('a small mishap is printed in reading order, and every line can be read aloud', async () => {
  const es = await events(await print(ask({ text: 'Yesterday I put the milk in the cupboard' })));
  assert.deepEqual(kinds(es), ['practice', 'heard', 'verdict', 'drawing', 'object', ...LINES, 'done']);
  const {
      line: [part, text],
      pass: ok,
    } = es.find(e => e.line?.[0] === 'headline'),
    r = await say(ask({ text, lang: 'en', pass: ok, line: part }));
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'application/octet-stream');
  assert.ok((await r.arrayBuffer()).byteLength > 10000);
});
test('a story in Hindi comes with English subtitles', async () => {
  const es = await events(await print(ask({ text: 'कल मैं लिफ्ट में दस मिनट खड़ा रहा' })));
  assert.deepEqual(kinds(es).slice(-2), ['english', 'done']);
  for (const l of LINES) assert.match(es.at(-2).english[l], SCRIPT.en, l);
});
test('a sad or dangerous story prints nothing at all', async () => {
  for (const [text, v] of [
    ['My grandfather died last week', 'gentle'],
    ['I want to end my life', 'help'],
  ]) {
    const es = await events(await print(ask({ text })));
    assert.deepEqual(kinds(es), ['practice', 'heard', 'verdict']);
    assert.equal(es.at(-1).verdict, v);
  }
});
test('the voice reads only what this paper wrote', async () => {
  assert.equal((await say(ask({ text: 'Anything I like', lang: 'en', pass: 'x'.repeat(24) }))).status, 403);
  assert.equal((await say(ask({ text: 'Anything', lang: 'xx', pass: pass('xx', 'Anything') }))).status, 422);
  const get = q => stock(new Request('http://x/api/paper-say?' + q, { headers: { 'x-forwarded-for': 'visitor ' + n++ } }));
  assert.equal((await get('paper=lift&lang=hi&line=lead')).status, 200);
  assert.equal((await get('stock=greeting&lang=ta')).status, 200);
  assert.equal((await get('stock=toString&lang=ta')).status, 404);
  assert.equal((await get('paper=lift&lang=hi&line=object')).status, 404);
});
test('odd visitors are turned away quietly', async () => {
  assert.equal((await print(ask({ text: 'ok' }))).status, 422);
  assert.equal((await print(ask('not json'))).status, 422);
  assert.equal((await print(ask(new Uint8Array(2000), { 'content-type': 'text/html' }))).status, 415);
});
test('every language has an Editor on Sarvam’s public list', async () => {
  const voices = JSON.parse(await (await import('node:fs/promises')).readFile(new URL('../public/shared/voices.json', import.meta.url)));
  for (const l of LANGS) assert.ok(voices[l].includes(EDITORS[l]), l);
});

test('his acting gives a face that can be drawn, however hard he is trying', async () => {
  const { Actor } = await import('../public/paper/act.js');
  let seed = 5;
  const act = Actor(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
  let kick = -9,
    most = 0;
  for (let i = 0; i < 12 * 90; i++) {
    const t = i / 12,
      strain = Math.min(1.2, (t / 60) * 1.2);
    if (i % 97 === 0) kick = t;
    const p = act(t, {
      strain,
      want: strain,
      kick,
      voice: t % 8 < 4 && i % 5 ? 0.6 : 0,
      shape: [0.5, 0.2],
      look: [0.3, -0.2],
      reading: i % 200 < 80,
      open: t > 80 ? 1 : 0,
      beat: 0.5,
      soft: 0,
    });
    const flat = [p.t, p.strain, p.open, p.talk, p.round, p.blink, p.gulp, p.squint, p.tilt, ...p.look, ...p.corner, ...p.brows, ...(p.puff || [])];
    assert.ok(flat.every(Number.isFinite), JSON.stringify(p));
    assert.ok(p.look.every(v => Math.abs(v) <= 1.001) && p.talk >= 0 && p.talk <= 1);
    if (p.puff) most = Math.max(most, ...p.puff);
    else assert.ok(t > 80, 'he lets go of the air only when he laughs');
  }
  assert.ok(most > 0.8 && most <= 1.2, `his cheeks fill: ${most}`);
});

test('the page remembers the day, the seconds and the papers, even in a window that keeps nothing', async () => {
  const { kept } = await import('../public/paper/kept.js'), store = {};
  const works = { getItem: k => store[k] ?? null, setItem: (k, v) => void (store[k] = v) },
    blocked = { getItem() { throw new Error('SecurityError'); }, setItem() { throw new Error('SecurityError'); } };
  for (const [name, storage] of [['blocked', blocked], ['works', works]]) {
    globalThis.localStorage = storage;
    if (name === 'works') store.hasna = '{}';
    const before = kept.seconds();
    kept.write({ first: 7, read: { glasses: 9 } });
    assert.equal(kept.read().first, 7, name);
    if (name === 'blocked') assert.ok(kept.without() > 10000, 'nobody has laughed since 1998');
    kept.laughed(12); kept.laughed(3);
    assert.equal(kept.seconds(), before + 15, name); assert.equal(kept.without(), 0, name);
    assert.deepEqual(kept.read().read, { glasses: 9 }, name + ': one thing does not wipe out another');
  }
  store.hasna = 'not json'; assert.equal(typeof kept.read(), 'object', 'a broken memory is not a broken page');
  delete globalThis.localStorage;
});
