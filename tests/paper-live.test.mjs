// The newspaper with Sarvam connected, except that "Sarvam" here is a small server in this file. Nothing leaves the computer.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const calls = [];
const asked = []; // the names of what 105B was asked to write
let story = 'The kettle boiled and I forgot it.', // what a story in another language says in English
  lost = null, // (name, lines) => true, when that answer is not to come
  refuse = null, // set to a path to make it answer 429
  hang = null; // and this one never to answer
const page = {
    print: true,
    drawing: 'kettle',
    object: 'kettle',
    headline: 'Kettle boils alone',
    lead: 'A kettle boiled yesterday. Nobody had asked it to.',
  },
  four = {
    witness: { asked: 'The toaster was asked for a statement.', answer: 'Toast is my department.' },
    experts: { did: 'Experts weighed the steam.', found: 'Nine grams, mostly regret.' },
    weather: 'Steam over the kitchen, clearing by lunch.',
    correction: { wrote: 'We called it an incident.', truth: 'Somebody wanted tea.' },
  };
let sets = [four]; // the sets of jokes that come back, one after the other and round again. Prism does not like the dull ones
const sarvam = http.createServer(async (q, r) => {
  let body = '';
  for await (const b of q) body += b;
  calls.push(q.url);
  if (hang && q.url.startsWith(hang)) return;
  if (refuse && q.url.startsWith(refuse)) return r.writeHead(429).end('{}');
  const json = o => r.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(o));
  if (q.url === '/speech-to-text') return json({ transcript: 'The kettle boiled and I forgot it', language_code: 'en-IN' });
  if (q.url === '/v2/systemone') {
    const { questions, state } = JSON.parse(body),
      sad = /funeral/.test(state),
      item = ask => state.match(new RegExp(`^Item ${ask.match(/item (\d+)/)?.[1]}: .*`, 'm'))?.[0] || '';
    return json({
      answers: Object.fromEntries(
        Object.entries(questions).map(([k, v]) => [
          k,
          v.type === 'choice'
            ? { probabilities: { small_mishap: sad ? 0.1 : 0.9, sad_or_serious: sad ? 0.9 : 0.02, danger: 0, about_a_person: 0, not_a_story: 0 } }
            : { noul: /mock|contradict|plain fact|confusing/.test(v.instructions) || /dull/.test(item(v.instructions)) ? 0.05 : 0.9 },
        ]),
      ),
    });
  }
  if (q.url === '/v2/chat/completions') {
    const { name, schema } = JSON.parse(body).response_format.json_schema,
      lines = schema.required;
    asked.push(name);
    if (lost && lost(name, lines)) return r.writeHead(500).end('{}');
    const said = {
      said: { english: story },
      front: page,
      jokes: sets[asked.filter(n => n === 'jokes').length % sets.length],
      theirs: Object.fromEntries(lines.map(l => [l, `கெண்டி ${l === 'object' ? '' : 'தனியாகக் கொதித்தது.'}`.trim()])),
    }[name];
    return json({ choices: [{ message: { content: JSON.stringify(said) } }] });
  }
  if (q.url === '/text-to-speech/stream') return r.writeHead(200).end(Buffer.alloc(4800));
  r.writeHead(404).end();
});
await new Promise(ok => sarvam.listen(0, '127.0.0.1', ok));
const data = await mkdtemp(path.join(os.tmpdir(), 'paper-'));
Object.assign(process.env, {
  SARVAM_BASE_URL: `http://127.0.0.1:${sarvam.address().port}`,
  SARVAM_API_KEY: 'not-a-key',
  SARVAM_MOCK: '',
  DATA_DIR: data,
  PAPER_STORIES_A_DAY: '3',
  PAPER_STORIES_IN_ALL: '5',
});
test.after(() => (sarvam.close(), rm(data, { recursive: true, force: true })));

const { POST: print, ticket, pass, passes } = await import('../api/paper-print.js'),
  { POST: say, GET: stock } = await import('../api/paper-say.js'),
  { LINES } = await import('../public/paper/words.js'),
  { POOL } = await import('../public/paper/shapes.js'),
  { MORE } = await import('../public/paper/pool.js');
const tell = async text => {
    const r = await print(
      new Request('http://x/api/paper-print', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, lang: 'en' }),
      }),
    );
    return (await r.text()).trim().split('\n').map(l => JSON.parse(l)); // prettier-ignore
  },
  read = o => say(new Request('http://x/api/paper-say', { method: 'POST', body: JSON.stringify(o) })),
  marks = () => readdir(path.join(data, 'paper-live')).catch(() => []),
  spoken = () => calls.filter(u => u.startsWith('/text-to-speech')).length;

// a day of its own for one test, with the marks of the others put back afterwards
const fresh = async t => {
  const kept = await marks(),
    clear = async () => {
      for (const f of await marks()) await rm(path.join(data, 'paper-live', f));
    };
  await clear();
  t.after(async () => {
    refuse = null;
    await clear();
    for (const f of kept) await writeFile(path.join(data, 'paper-live', f), '1');
  });
};

test('a story becomes a paper, takes one ticket, and nothing is spoken until the page asks for it', async () => {
  const said = await tell('The kettle boiled and I forgot it'),
    lines = said.filter(o => o.line).map(o => o.line[0]);
  assert.deepEqual(lines.slice(0, 4), ['drawing', 'object', 'headline', 'lead']);
  assert.equal(lines.length, 11);
  assert.ok(said.at(-1).done);
  assert.equal((await marks()).length, 1);
  assert.deepEqual(asked, [...Array(4).fill('front'), ...Array(7).fill('jokes')]);
  assert.equal(spoken(), 0);

  const { line, pass: p } = said.find(o => o.line?.[0] === 'headline'),
    ask = { text: line[1], lang: 'en', line: 'headline', pass: p };
  assert.equal((await read(ask)).status, 200);
  assert.equal((await read({ ...ask, text: 'Read this instead' })).status, 403);
  assert.equal((await read({ ...ask, lang: 'hi' })).status, 403);
  assert.equal((await read(ask)).status, 200); // the network dropped it: once more
  assert.equal((await read(ask)).status, 403);
  assert.equal(spoken(), 2);
});
test('of all the jokes the best of each kind is printed, one that Prism does not like is ours, and no ending comes twice', async t => {
  await fresh(t);
  const joke = (answer, found, truth) => ({
    witness: { asked: 'The spoon was asked.', answer },
    experts: { did: 'Experts came.', found },
    weather: 'A dull day.',
    correction: { wrote: 'A correction. We called it a rest.', truth },
  });
  sets = [
    joke('A dull spoon.', 'Eleven dull drops.', 'It was a holiday.'),
    joke('It was a holiday.', 'It knows a song.', 'The cup is moving out.'),
    joke('It wants a hat.', 'A dull drop.', 'A dull truth.'),
  ];
  const said = await tell('The kettle boiled and I forgot it');
  sets = [four];
  const line = l => said.find(o => o.line?.[0] === l).line[1],
    { ours, picks } = said.find(o => o.ours);
  assert.equal(line('expert_punch'), 'It knows a song.');
  assert.equal(line('correction_setup'), 'A correction. We called it a rest.'); // and not "A correction. A correction."
  assert.notEqual(line('statement_punch'), line('correction_punch'));
  for (const l of ['statement_punch', 'correction_punch']) assert.match(line(l), /holiday|hat|moving out/);
  assert.equal(ours, 1);
  assert.equal(line('weather'), POOL.en.weather[picks.weather]);
  assert.ok(said.at(-1).done);
});
test('a pass runs out, and cannot be made longer', () => {
  assert.ok(passes('en', 'It was tea.', pass('en', 'It was tea.')));
  const old = pass('en', 'It was tea.', Date.now() - 1);
  assert.ok(!passes('en', 'It was tea.', old));
  assert.ok(!passes('en', 'It was tea.', (Date.now() + 6e5).toString(36) + '.' + old.split('.')[1]));
  for (const bad of ['', null, 'x', '.', 'zzzz.', {}]) assert.ok(!passes('en', 'It was tea.', bad));
});
test('a sad story is not printed', async () => {
  const said = await tell('We were late for a funeral');
  assert.deepEqual(said.at(-1), { verdict: 'gentle', by: 'prism' });
  assert.ok(!said.some(o => o.line));
});
test('when Sarvam has too much to do even to say whether a joke is all right, the page is told so', async () => {
  refuse = '/v2';
  assert.deepEqual((await tell('The kettle boiled again')).at(-1), { sorry: 'busy' });
  refuse = null;
});
test('a story in Tamil: the paper is written in English first, then in Tamil, and the English is the subtitles', async t => {
  await fresh(t);
  asked.length = 0;
  const said = await tell('கெண்டி கொதித்தது, நான் மறந்துவிட்டேன்'),
    lines = said.filter(o => o.line).map(o => o.line);
  assert.equal(said[0].heard.lang, 'ta');
  assert.deepEqual(
    lines.map(l => l[0]),
    ['drawing', 'object', ...LINES],
  );
  for (const [name, line] of lines.slice(1)) assert.match(line, /கெண்டி/, name);
  assert.ok(said.filter(o => LINES.includes(o.line?.[0])).every(o => passes('ta', o.line[1], o.pass)));
  assert.equal(said.find(o => o.english).english.expert_punch, four.experts.found);
  assert.deepEqual(asked.slice(0, 5), ['said', 'front', 'front', 'front', 'front']);
  assert.deepEqual(asked.slice(5).sort(), [...Array(7).fill('jokes'), 'theirs', 'theirs']); // the front page goes out while the jokes are written
  assert.ok(!said.some(o => o.ours) && said.at(-1).done);
});
test('the jokes do not come in Tamil: four everyday ones of ours, in Tamil, and the page says so', async t => {
  await fresh(t);
  lost = (name, lines) => name === 'theirs' && !lines.includes('headline');
  const said = await tell('கெண்டி கொதித்தது, நான் மறந்துவிட்டேன்'),
    line = l => said.find(o => o.line?.[0] === l).line[1];
  lost = null;
  assert.match(line('headline'), /கெண்டி/);
  const { ours, picks } = said.find(o => o.ours);
  assert.equal(ours, 4);
  assert.equal(line('correction_punch'), MORE.ta.correction[picks.correction][1]);
  assert.equal(said.find(o => o.english).english.correction_punch, POOL.en.correction[picks.correction][1]);
  assert.ok(said.at(-1).done);
});
test('no front page in Tamil, or no draft at all: he quotes them, in Tamil', async t => {
  await fresh(t);
  for (const which of [name => name === 'theirs', () => true]) {
    lost = which;
    const said = await tell('கெண்டி கொதித்தது, நான் மறந்துவிட்டேன்');
    lost = null;
    assert.equal(said.find(o => o.ours).ours, 'all');
    assert.match(said.find(o => o.line?.[0] === 'lead').line[1], /^கெண்டி கொதித்தது, நான் மறந்துவிட்டேன்\. \p{Script=Tamil}/u);
    assert.ok(said.at(-1).done);
  }
});
test('a sad story in Tamil that only its English gives away is not printed', async t => {
  await fresh(t);
  story = 'We were late for my uncle’s funeral.';
  const said = await tell('கெண்டி கொதித்தது, நான் மறந்துவிட்டேன்');
  story = 'The kettle boiled and I forgot it.';
  assert.deepEqual(said.at(-1), { verdict: 'gentle', by: 'prism' });
});
test('a mishap we have jokes for: Sarvam writes the news, and the page is told which jokes are ours', async t => {
  await fresh(t);
  const before = calls.length,
    said = await tell('I put salt in the tea instead of sugar'),
    line = l => said.find(o => o.line?.[0] === l).line[1];
  assert.equal(line('headline'), page.headline); // Prism likes everything here, so all of it stays Sarvam's
  assert.ok(!said.some(o => o.ours));
  assert.equal(calls.slice(before).filter(u => u.includes('chat')).length, 11);
  refuse = '/v2/chat';
  const quoted = await tell('The kettle boiled again today'); // he quotes the person instead
  assert.equal(quoted.find(o => o.ours).ours, 'all');
  assert.match(quoted.find(o => o.line?.[0] === 'lead').line[1], /The kettle boiled again today/);
  const alone = await tell('I put salt in the tea instead of sugar');
  refuse = null;
  assert.equal(alone.find(o => o.ours).ours, 'all');
  assert.match(alone.find(o => o.line?.[0] === 'expert_punch').line[1], /Both are white/);
  assert.ok(alone.at(-1).done);
});
test('Sarvam says a story is fine, and our own guard is not sure: he asks first', async t => {
  await fresh(t);
  assert.ok((await tell('Our dog is lost since Monday')).some(o => o.verdict === 'ask'));
});
test('Prism does not answer: after three seconds our own list decides, and the paper goes on', async t => {
  await fresh(t);
  hang = '/v2/systemone';
  const began = Date.now(),
    said = tell('I put salt in the tea instead of sugar');
  setTimeout(() => (hang = null), 3300);
  const ruling = (await said).find(o => o.verdict);
  assert.equal(ruling.verdict, 'print');
  assert.equal(ruling.by, 'list');
  assert.ok(Date.now() - began < 15000);
});
test('after the last story of the day nothing more is asked of Sarvam', async () => {
  assert.equal((await marks()).length, 3);
  const before = calls.length;
  assert.deepEqual(await tell('The kettle boiled a third time'), [{ sorry: 'full' }]);
  assert.equal(calls.length, before);
  assert.equal((await marks()).length, 3); // whoever is sent away leaves no mark
  for (const f of await marks()) await rm(path.join(data, 'paper-live', f));
  assert.equal(await ticket(), null); // and for ten minutes this copy does not even ask
});
test('many visitors at the same moment cannot take more than what is left', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 11 * 60000 });
  const got = await Promise.all(Array.from({ length: 12 }, () => ticket()));
  assert.ok(got.filter(Boolean).length <= 3);
  await Promise.all(got.map(back => back?.()));
  assert.equal((await marks()).length, 0);
  t.mock.timers.tick(11 * 60000);
  assert.ok(await ticket()); // all handed back, so there is room again
});
test('the number in all holds on another day too', async () => {
  for (const f of await marks()) await rm(path.join(data, 'paper-live', f));
  for (let i = 0; i < 5; i++) await writeFile(path.join(data, 'paper-live', `2026-01-0${i + 1}-a`), '1');
  assert.equal(await ticket(), null);
});
test('without a store each copy counts its own', async () => {
  await rm(path.join(data, 'paper-live'), { recursive: true });
  await writeFile(path.join(data, 'paper-live'), 'in the way');
  const got = [];
  for (let i = 0; i < 6; i++) got.push(await ticket());
  assert.ok(got.filter(Boolean).length <= 3 && got.at(-1) === null);
});
test('a ready-made line has one address, so the network makes it once', async () => {
  const get = q => stock(new Request('http://x/api/paper-say' + q)).then(r => r.status),
    before = spoken();
  assert.equal(await get('?stock=greeting&lang=ta'), 200);
  assert.equal(await get('?paper=tank&lang=ta&line=lead'), 200);
  assert.equal(spoken(), before + 2);
  for (const q of [
    '?stock=greeting&lang=ta&x=1',
    '?lang=ta&stock=greeting',
    '?paper=tank&lang=ta&line=lead&',
    '?paper=tank&line=lead&lang=ta',
    '?stock=greeting&lang=xx',
  ])
    assert.equal(await get(q), 404, q);
  assert.equal(spoken(), before + 2);
});
