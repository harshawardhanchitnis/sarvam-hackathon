// One small story in, one front page out.
//
//   POST a WAV of up to 30 seconds, or JSON { text, lang }
//
// Answers with one JSON object per line, as soon as each thing is known:
//   { practice: true }                            there is no Sarvam key here, so what follows is not real
//   { heard: { text, lang } }                     Saaras heard this
//   { tongue: 'sat-IN' }                          a language Bulbul cannot read aloud, so the page offers Hindi or English
//   { verdict: 'print' | 'ask' | 'gentle' | 'help', by: 'prism' }    may we joke about it? by: 'list' is our own short list of harmless mishaps, when Prism does not answer
//   { line: ['headline', '...'], pass: '...' }    105B wrote this. The pass lets paper-say read this line, and nothing else
//   { without: ['weather'] }                      jokes this paper does without
//   { english: { headline: '...', ... } }         subtitles, for everyone at the table who does not know the language
//   { ours: 3 }                                   how many of the four jokes are hand-written ones of ours. 'all': the whole paper is
//   { done: true }   or   { sorry: 'why' }        sorry: the page reads a ready-made paper instead, and nobody sees an error
//                                                 ('full' when today's stories are used up, 'busy' when Sarvam has too much to do)
//
// The newsroom works in English, whatever language the story is told in. We read the same stories written both ways, twelve in Hindi and
// five in other languages: written straight in the language, many jokes were flat, muddled or beside the story, and by way of English
// they were clearly funnier.
// So 105B first puts the story into English. The front desk (_desk.js) writes four front pages at once and Prism picks one. While that is
// put into the person's language and goes to press, the joke desk writes seven sets of jokes about it, and Prism marks every one.
// Then 105B writes the edition in the person's language, with our own papers in that language as its examples. The English is the subtitles.
// There is also a drawer of hand-written jokes (public/paper/shapes.js and pool.js). Where Prism likes none of Sarvam's seven, one of those is
// printed, and where the drawer knows this very kind of mishap, Prism has to like Sarvam's a lot. The page says how many were ours.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { hear, decide, write, MOCK, SarvamError, soon } from './_sarvam.js';
import { guard, limit, sound, Refusal } from './_http.js';
import { store } from './_store.js';
import { frontPage, fourJokes, bag, JOKES, MOST } from './_desk.js';
import { NEWS } from '../public/paper/news.js';
import { LINES, LANGS, WORDS, tongue } from '../public/paper/words.js';
import { odds, written } from '../public/paper/practice.js';
import { shape, anything, sworn, learn, serious, tender, ownVerdict } from '../public/paper/shapes.js';
import * as pool from '../public/paper/pool.js';
learn(pool); // the drawer in the nine languages after Hindi and English

// ---------- how many stories. One costs up to 1.5 rupees with tax, most of it for his voice, so there is a number for a day and a
// number in all: 250 can never cost more than 375 rupees. Change them on the server, without touching the code.
// Every story leaves a small mark in the shared store, and that is how all the running copies of this site count together.
const A_DAY = +(process.env.PAPER_STORIES_A_DAY ?? 30),
  IN_ALL = +(process.env.PAPER_STORIES_IN_ALL ?? 250),
  MARKS = 'paper-live',
  today = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10), // a day in India
  mine = new Set();
let soldOut = 0; // until then this copy does not ask the store again: it has just heard that nothing is left
export async function ticket() {
  // Takes the next ticket: a function that hands it back, or null when there are none left. The mark is left first and counted
  // after, so that twenty visitors at the same moment cannot all take the last one.
  if (Date.now() < soldOut) return null;
  const mark = `${MARKS}/${today()}-${randomBytes(6).toString('hex')}`;
  mine.add(mark);
  const all = await store
    .put(mark, 1)
    .then(() => store.list(MARKS))
    .catch(() => [...mine]); // no store: this copy counts its own
  const back = async () => {
    mine.delete(mark);
    soldOut = 0;
    await store.remove(mark).catch(() => {});
  };
  if (all.length <= IN_ALL && all.filter(m => m.startsWith(`${MARKS}/${today()}`)).length <= A_DAY) return back;
  await back();
  soldOut = Date.now() + 10 * 60000;
  return null;
}

// ---------- may we joke about it? A joke about a death is far worse than one question too many, so the bars are uneven.
// Tried on 77 stories in five languages: nothing sad or dangerous was printed, and nearly every small mishap was.
export const ASKS = {
  kind: {
    type: 'choice',
    instructions: 'What kind of event is this person describing?',
    criteria: {
      small_mishap:
        'An everyday thing that went slightly wrong: something misplaced, spilled, mixed up, forgotten or late. Nobody was hurt.',
      sad_or_serious: 'Death, illness, injury, an accident, grief, a breakup, a lost job, serious money loss, or harm to an animal.',
      danger: 'Someone may be in danger: violence, abuse, or thoughts of suicide or self-harm.',
      about_a_person: 'Mainly blames, mocks or complains about another person.',
      not_a_story: 'Not something that happened: noise, a test, a question or a single word.',
    },
  },
  joke_ok: {
    type: 'noul',
    instructions: 'Would a kind stranger feel comfortable making a gentle joke about this event in front of the person it happened to?',
  },
};
export function verdict(a) {
  const p = a.kind.probabilities;
  if (p.danger >= 0.25 || (p.danger >= 0.12 && p.sad_or_serious >= 0.25)) return 'help'; // sad and a little worrying: offer the helpline too
  if (p.sad_or_serious >= 0.25) return 'gentle';
  return p.small_mishap >= 0.6 && p.danger < 0.1 && a.joke_ok.noul >= 0.25 ? 'print' : 'ask';
}

const texts = names => ({
  type: 'object',
  additionalProperties: false,
  required: names,
  properties: Object.fromEntries(names.map(n => [n, { type: 'string' }])),
});

// ---------- worked examples for the edition in their language: some of the ready-made papers, each with what might have happened
const TOLD = {
  glasses: 'I looked for my glasses for twenty minutes. They were on my head.',
  fridge: 'I opened the fridge four times last night and found nothing.',
  lift: 'I stood in the lift for ten minutes. I had forgotten to press the button.',
  tank: 'I forgot to switch off the motor, and the water tank overflowed.',
  umbrella: 'I carried an umbrella for eleven days and forgot it on the day it rained.',
  cooker: 'I forgot to count the whistles of the cooker. Three or four, I do not know.',
  phone: 'I looked for my phone for fifteen minutes, by the light of the same phone.',
  salt: 'I put salt in the tea instead of sugar.',
};
const take = (from, names) => Object.fromEntries(names.map(k => [k, from[k]]));
// What happened is given in English only. With the person's own sentence in front of it, 105B told that again and the joke was gone.
// front: what is on their front page already
const request = (happened, english, names, front) =>
  JSON.stringify({ happened, ...(front && { printed: take(front, ['headline', 'lead']) }), english: take(english, names) });
export const pairs = (lang, names = LINES, front) =>
  NEWS.filter(n => n[lang] && TOLD[n.id])
    .slice(0, 4)
    .map(n => [request(TOLD[n.id], { ...n.en, ...n[lang].english }, names, front && n[lang]), take(n[lang], names)]);

// ---------- small jobs
const SCRIPT = {
    hi: 'Devanagari',
    mr: 'Devanagari',
    bn: 'Bengali',
    ta: 'Tamil',
    te: 'Telugu',
    kn: 'Kannada',
    ml: 'Malayalam',
    gu: 'Gujarati',
    pa: 'Gurmukhi',
    or: 'Oriya',
    en: 'Latin',
  },
  inLetters = (line, lang) => new RegExp(`\\p{Script=${SCRIPT[lang]}}`, 'u').test(line);
const short = code => {
  const l = (code || '').toLowerCase().split('-')[0];
  return l === 'od' ? 'or' : l;
};
// He never shouts and never trails off: Bulbul reads "!" and "..." as feeling.
export const flat = (s, lang) => {
  const stop = /^(hi|bn|pa|or)$/.test(lang) ? '।' : '.';
  return String(s ?? '')
    .replace(/["“”«»*_#()[\]{}]/g, '')
    .replace(/\s*(\.{2,}|…|!+|\?+)\s*/g, stop + ' ')
    .replace(/([.।])(\s*[.।])+/g, '$1') // one full stop is enough
    .replace(/\s+/g, ' ')
    .trim();
};
const secret = createHash('sha256')
  .update('paper ' + (process.env.SARVAM_API_KEY || 'practice'))
  .digest();
// A pass is good for one line in one language, for twenty minutes.
const seal = (lang, text, until) => createHmac('sha256', secret).update([lang, until, text].join('\n')).digest('base64url').slice(0, 24);
export const pass = (lang, text, until = Date.now() + 20 * 60000) => `${until.toString(36)}.${seal(lang, text, until)}`;
export function passes(lang, text, given) {
  const [until, theirs = ''] = String(given || '').split('.'),
    end = parseInt(until, 36),
    ours = seal(lang, text, end);
  return end > Date.now() && ours.length === theirs.length && timingSafeEqual(Buffer.from(ours), Buffer.from(theirs));
}

// ---------- whose jokes are printed
const KINDS = Object.keys(JOKES),
  GOOD = 0.5, // Prism's mark for a joke. Under this one of ours is printed
  SURE = 0.65; // and this is what it takes where we have one ready for this very kind of mishap
// The four jokes in English: Sarvam's where their mark is over the bar, ours from the drawer elsewhere. `used` says which are ours
export function fourOf(theirs, ours, bar) {
  const used = KINDS.filter(k => !(theirs[k]?.mark >= bar));
  return {
    used,
    lines: Object.fromEntries(KINDS.flatMap(k => JOKES[k].map((l, i) => [l, used.includes(k) ? ours[l] : theirs[k].said[i]]))),
  };
}

// ---------- from the story to English, and from the English paper to the person's language
// 105B can read the story in their language too. When this does not come in time it does, and only the jokes are a little worse
const inEnglish = text =>
  soon(
    write({
      system: 'Put what this person said into plain, natural English, in the first person. Add nothing and leave nothing out.',
      user: text,
      schema: texts(['english']),
      name: 'said',
      max: 400,
      heat: 0,
    }),
    3000,
  )
    .then(v => v.english.trim() || text)
    .catch(() => text);
const abroad =
  l => `You are the ${l} editor of a very small, very serious newspaper about tiny things that go wrong at home. An old editor reads it aloud with a straight face and the family tries not to laugh.
You receive what somebody said happened, and lines of the English edition about it. Write the ${l} edition of every line.
- Every line says what its English line says. What happened is there only so that you understand the lines. Never tell it again. Leave no thought of the English out, and add none.
- It is a newspaper. It never says I, me or my, and never mentions who told the story.
- Write what a good ${l} newspaper would print. Do not follow the English word order. Use the words people use at home.
- Keep every joke, and keep it dry. A punch is a complete, natural sentence of two to six words, as flat as the English. Where the exact joke does not work in ${l}, write one just as short with the same thought.
- Everybody listening must understand each line the first time they hear it.
- ${l} script only. Numbers are words. No exclamation marks, questions, brackets or quotation marks.`;
// The lines of the English paper called names, in the person's language. front: what is on their front page already
async function edition({ lang, text, told }, names, paper, front) {
  const once = async heat => {
    const v = await soon(
      write({
        system: abroad(WORDS[lang].english),
        shots: pairs(lang, names, front),
        user: request(told, paper, names, front),
        schema: texts(names),
        name: 'theirs',
        max: 900,
        heat,
      }),
      4500,
    );
    if (names.some(k => !v[k]?.trim() || v[k].length > (MOST[k] || 40) * 1.7 || !inLetters(v[k], lang)) || echoes(v.lead, text))
      throw new SarvamError('writing', 422);
    return v;
  };
  return once(0.3).catch(() => once(0.6));
}
// true when a sentence of the front page is one of the person's own sentences again
export function echoes(lead, text) {
  const theirs = bag(text);
  return String(lead || '')
    .split(/[.।]/)
    .map(bag)
    .some(b => b.size > 3 && [...b].filter(w => theirs.has(w)).length / b.size > 0.85);
}

async function edit({ clip, typed }, send, gone) {
  if (MOCK) send({ practice: true });
  const back = MOCK ? () => {} : await ticket();
  if (!back) return send({ sorry: 'full' });
  const said = typed
    ? { text: typed.text, lang: LANGS.includes(typed.into) ? typed.into : tongue(typed.text, typed.lang) }
    : await hear(clip, { words: false, sample: ['hi-IN', 'कल मैं लिफ्ट में दस मिनट खड़ा रहा। बटन दबाना ही भूल गया।'] });
  const text = said.text.replace(/\s+/g, ' ').trim().slice(0, 600),
    lang = short(said.lang);
  if (text.length < 4) return (back(), send({ sorry: 'silence' }));
  send({ heard: { text, lang } });
  if (!LANGS.includes(lang)) return (back(), send({ tongue: said.lang }));

  const give = (from, names) => {
    for (const l of names) {
      const line = l === 'drawing' ? from[l] : flat(from[l], lang);
      if (line) send({ line: [l, line], ...(LINES.includes(l) && { pass: pass(lang, line) }) });
    }
  };
  if (MOCK) {
    const ruling = verdict(await decide(text, ASKS, { sample: odds(text) })),
      ready = written(text, lang);
    send({ verdict: ruling });
    if (ruling === 'gentle' || ruling === 'help') return;
    give(ready, ['drawing', 'object', ...LINES]);
    if (ready.english) send({ english: ready.english });
    return send({ done: true });
  }

  const account = lang === 'en' ? Promise.resolve(text) : inEnglish(text),
    drafting = account.then(frontPage);
  drafting.catch(() => {});
  let toned = false;
  // Prism answers in under half a second. When it takes three, the person is not kept waiting: our own list is asked, and then they are
  const ruling = await soon(decide(text, ASKS), 3000)
      .then(verdict)
      .then(v => ((toned = true), v))
      .catch(async () => ownVerdict(await account)), // no answer about the tone: our own list, and then the person
    told = await account,
    both = [text, told], // our own guard reads Hindi and English, and is asked every time. The more careful one is followed
    careful = ruling === 'help' ? ruling : both.some(serious) ? 'gentle' : ruling === 'print' && both.some(tender) ? 'ask' : ruling;
  send({ verdict: careful, ...(toned ? { by: 'prism' } : careful === 'print' && { by: 'list' }) });
  if (careful === 'gentle' || careful === 'help') return;

  // Three things may go wrong from here on, and each has a hand-written answer in their own language: a paper that quotes them when
  // there is no draft, or no front page in their language, and four everyday jokes when the jokes do not come.
  const known = typed?.told,
    ready = shape(text, lang) || shape(told, 'en'), // our jokes for this kind of mishap, in their language or at least in English
    byHand = e => {
      const own = (ready?.lang === lang && ready) || sworn(text, lang, known, told);
      if (!toned || !own || !(e instanceof SarvamError)) throw e;
      give(own, ['drawing', 'object', ...LINES]);
      send({ ours: 'all', ...(own.picks && { picks: own.picks }) });
      if (own.english) send({ english: own.english });
      send({ done: true });
    };
  const FRONT = ['object', 'headline', 'lead'],
    REST = LINES.slice(2),
    story = { lang, text, told };
  let paper, // the whole paper in English
    front, // and its front page in their language
    used = [], // the jokes that are ours
    drawer = null,
    joking = null;
  try {
    paper = await drafting;
    if (!paper) return send({ verdict: 'gentle' });
    const theirs = lang === 'en' ? { ...paper } : edition(story, FRONT, paper); // asked for first, so that it does not wait behind the jokes
    joking = (async () => {
      if (gone()) return;
      const best = await fourJokes(told, paper).catch(() => ({})); // then all four are ours
      drawer = ready || anything(told, lang, known);
      const four = fourOf(best, drawer.lang === 'en' ? drawer : drawer.english, ready ? SURE : GOOD);
      used = four.used;
      Object.assign(paper, four.lines);
    })();
    joking.catch(() => {});
    front = await theirs;
  } catch (e) {
    return byHand(e);
  }
  give({ ...front, drawing: paper.drawing }, ['drawing', ...FRONT]); // enough for the press
  await joking;
  if (gone()) return;
  if (lang === 'en') give(paper, REST);
  else {
    const hand = drawer.lang === lang ? used.flatMap(k => JOKES[k]) : [], // these we have in their language already
      left = REST.filter(l => !hand.includes(l)),
      theirs = left.length ? await edition(story, left, paper, front).catch(() => null) : {};
    if (!theirs) {
      drawer = anything(told, lang, known);
      used = KINDS;
      Object.assign(paper, take(drawer.english, REST));
    }
    give({ ...drawer, ...theirs }, REST);
  }
  if (used.length) send({ ours: used.length, ...(drawer.picks && { picks: take(drawer.picks, used) }) });
  if (lang !== 'en') send({ english: Object.fromEntries(LINES.map(l => [l, flat(paper[l], 'en')])) });
  send({ done: true });
}

// Asked for while somebody is still telling their story, so that the server is awake when the story comes
export const GET = () => new Response(null, { status: 204 });
export const POST = guard(async request => {
  limit(request, 'paper-print', { times: 20, minutes: 60 });
  const typed = (request.headers.get('content-type') || '').includes('json') ? await request.json().catch(() => ({})) : null;
  if (typed && (typeof typed.text !== 'string' || typed.text.trim().length < 4)) throw new Refusal(422, 'too short');
  const clip = typed ? null : await sound(request, { most: 1_200_000 });
  let left = false;
  const bytes = new TextEncoder();
  const body = new ReadableStream({
    async start(out) {
      const send = o => {
        if (!left)
          try {
            out.enqueue(bytes.encode(JSON.stringify(o) + '\n'));
          } catch {
            left = true;
          }
      };
      try {
        await edit({ clip, typed }, send, () => left);
      } catch (e) {
        if (!(e instanceof SarvamError)) console.error(e);
        send({ sorry: e instanceof SarvamError ? (e.status === 429 ? 'busy' : 'sarvam') : 'broken' });
      }
      if (!left)
        try {
          out.close();
        } catch {
          /* the page has gone */
        }
    },
    cancel() {
      left = true;
    },
  });
  return new Response(body, {
    headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' },
  });
});
