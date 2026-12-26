// Sarvam's names stand only where Sarvam did the work. Every way it can be missing, through the real server code, to what the page says.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { execFile } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const { credits } = await import('../public/paper/credit.js'),
  { shape, sworn, ownVerdict } = await import('../public/paper/shapes.js');

const PAPER = {
  front: { print: true, drawing: 'other', object: 'kettle', headline: 'Kettle boils alone', lead: 'A kettle boiled yesterday.' },
  jokes: {
    witness: { asked: 'The toaster was asked.', answer: 'Toast is my department.' },
    experts: { did: 'Experts weighed the steam.', found: 'Nine grams.' },
    weather: 'Steam, clearing by lunch.',
    correction: { wrote: 'We called it an incident.', truth: 'Somebody wanted tea.' },
  },
};
let broken = [],
  asked = 0;
const sarvam = http.createServer(async (q, r) => {
  let body = '';
  for await (const b of q) body += b;
  asked++;
  const json = o => r.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(o));
  if (broken.some(b => q.url.includes(b))) return r.writeHead(400).end('{}');
  if (q.url.includes('systemone'))
    return json({ answers: Object.fromEntries(Object.entries(JSON.parse(body).questions).map(([k, v]) => [k, v.type === 'choice' ? { probabilities: { small_mishap: 0.95, sad_or_serious: 0.01, danger: 0 } } : { noul: /mock|contradict|plain fact|confusing/.test(v.instructions) ? 0.05 : 0.9 }])) }); // prettier-ignore
  if (q.url.includes('chat'))
    return json({ choices: [{ message: { content: JSON.stringify(PAPER[JSON.parse(body).response_format.json_schema.name]) } }] });
  r.writeHead(404).end();
});
await new Promise(ok => sarvam.listen(0, '127.0.0.1', ok));
test.after(() => sarvam.close());
// the live site, in a process of its own, because the key is read once
const site = (told, env = {}) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'credit-')),
    code = `const {POST}=await import(${JSON.stringify(new URL('../api/paper-print.js', import.meta.url).href)});
      const r=await POST(new Request('http://x/api/paper-print',{method:'POST',headers:{'Content-Type':'application/json'},body:${JSON.stringify(JSON.stringify({ text: told, lang: 'en' }))}}));console.log(await r.text());process.exit()`;
  return new Promise((ok, no) =>
    execFile(
      process.execPath,
      ['--input-type=module', '-e', code],
      {
        env: {
          PATH: process.env.PATH,
          VERCEL_ENV: 'production',
          DATA_DIR: dir,
          SARVAM_BASE_URL: `http://127.0.0.1:${sarvam.address().port}`,
          ...env,
        },
      },
      (e, out) => (rmSync(dir, { recursive: true, force: true }), e ? no(e) : ok(out.trim().split('\n').map(l => JSON.parse(l)))), // prettier-ignore
    ),
  );
};
// what the page does with it: tell.js in a few lines
const page = (events, told) => {
  const by = credits({ typed: true });
  events.forEach(by.take);
  if (!by.did.cleared && events.at(-1).sorry && ownVerdict(told) === 'print') by.take({ verdict: 'print', by: 'list' });
  if (!by.did.cleared) by.permit();
  if (events.at(-1).sorry) by.hand();
  return { by, said: by.line(), paper: events.at(-1).sorry && (shape(told, 'en') || sworn(told, 'en')) };
};
const KEY = { SARVAM_API_KEY: 'not-a-key' },
  SALT = 'Salt went into the tea',
  MOP = 'Mummy threw away my lucky T-shirt thinking it was a mop';

test('no key: nothing is signed with a name of Sarvam’s, and their own story is told', async () => {
  asked = 0;
  for (const told of [SALT, 'The neighbour’s doorbell plays my ringtone']) {
    const events = await site(told),
      { by, said, paper } = page(events, told);
    assert.ok(!events.some(e => e.by === 'prism' || e.done), told);
    assert.ok(!/Prism|105B|Bulbul|Saaras/.test(said + by.stamp('cleared') + by.stamp('written')), said);
    assert.equal(said, `Cleared by ${told === SALT ? 'our own list of harmless mishaps' : 'you'}, written by hand, not by Sarvam.`);
    assert.equal(by.stamp('voiced'), null);
    assert.ok(paper.lead);
  }
  assert.match(sworn('The neighbour’s doorbell plays my ringtone', 'en').lead, /doorbell plays my ringtone/);
  assert.equal(asked, 0);
});
test('no key and a sad story: declined kindly without asking', async () => {
  assert.equal((await site('My uncle is in hospital since Monday')).at(-1).verdict, 'gentle');
});
test('everything answers: all of it is Sarvam’s', async () => {
  broken = [];
  const { by, said } = page(await site('The kettle boiled over twice', KEY));
  assert.equal(said, 'Cleared by Prism, written by Sarvam 105B.');
  by.voice();
  assert.equal(by.line(), 'Cleared by Prism, written by Sarvam 105B, read by Bulbul.');
  assert.deepEqual(['cleared', 'written', 'voiced', 'heard'].map(by.stamp), ['Prism', '105B', 'Bulbul', null]);
});
test('the writer fails: Prism cleared it, and it is written by hand', async () => {
  broken = ['chat'];
  const events = await site(SALT, KEY),
    { by, said } = page(events, SALT);
  assert.equal(events.find(e => e.ours).ours, 'all');
  assert.equal(said, 'Cleared by Prism, written by hand, not by Sarvam.');
  assert.equal(by.stamp('written'), 'By hand');
});
test('the check fails: the person is asked, and Prism is not named', async () => {
  broken = ['systemone'];
  const events = await site('The kettle boiled over twice', KEY),
    { said } = page(events, 'The kettle boiled over twice');
  assert.equal(events.find(e => e.verdict).verdict, 'ask');
  assert.ok(!said.includes('Prism'), said);
  assert.match(said, /^Cleared by you, written by Sarvam 105B/);
});
test('both fail: as if there were no key', async () => {
  broken = ['systemone', 'chat'];
  assert.equal(page(await site(SALT, KEY), SALT).said, 'Cleared by our own list of harmless mishaps, written by hand, not by Sarvam.');
});
test('the day’s stories are used up: Sarvam is not asked, and not named', async () => {
  broken = [];
  asked = 0;
  const events = await site(MOP, { ...KEY, PAPER_STORIES_A_DAY: '0' });
  assert.deepEqual(events, [{ sorry: 'full' }]);
  assert.equal(page(events, MOP).said, 'Cleared by you, written by hand, not by Sarvam.');
  assert.equal(asked, 0);
});
test('some jokes by hand, his voice lost halfway, and a story that was spoken', () => {
  const by = credits();
  [{ heard: { text: 'x' } }, { verdict: 'print', by: 'prism' }, { ours: 1 }, { done: true }].forEach(by.take);
  assert.equal(by.line(), 'Heard by Saaras, cleared by Prism, written by Sarvam 105B. One of the jokes was written by hand.');
  by.voice(); // one line was heard before it was lost: that much is true
  assert.match(by.line(), /read by Bulbul\. One of the jokes/);
});
