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
// The newsroom: 105B writes three drafts at once, Prism marks every joke in them, and the best draft is printed with the best
// lines of the others. Whatever is still flat gets five new versions, while the page is already in the press.
// For stories in English and Hindi there is also a drawer of hand-written jokes (public/paper/shapes.js). Of 9 jokes Prism had marked
// above the bar, 4 were plain or lost when we read them. So where the drawer knows this kind of mishap its jokes are printed, unless
// Prism is very sure of Sarvam's; and where it does not, it replaces only what stayed flat. The page says how many were ours.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { hear, decide, write, MOCK, SarvamError } from './_sarvam.js';
import { guard, limit, sound, Refusal } from './_http.js';
import { store } from './_store.js';
import { NEWS } from '../public/paper/news.js';
import { LINES, LANGS, WORDS, tongue } from '../public/paper/words.js';
import { THINGS } from '../public/paper/things.js';
import { odds, written } from '../public/paper/practice.js';
import { shape, anything, sworn, serious, tender, ownVerdict } from '../public/paper/shapes.js';

// ---------- how many stories. One costs up to 1.2 rupees with tax, most of it for his voice, so there is a number for a day and a
// number in all: 250 can never cost more than 300 rupees. Change them on the server, without touching the code.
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
      small_mishap: 'An everyday thing that went slightly wrong: something misplaced, spilled, mixed up, forgotten or late. Nobody was hurt.',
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

// ---------- what an edition holds, and how to write one
export const MOST = {
  headline: 50,
  lead: 125,
  statement_setup: 70,
  statement_punch: 30,
  expert_setup: 70,
  expert_punch: 30,
  weather: 85,
  correction_setup: 70,
  correction_punch: 25,
};
const NOTES = ['angle', 'witness', 'truth'], // the writer's own notes, never printed
  FIELDS = ['print', ...NOTES, 'drawing', 'object', ...LINES];
const texts = (names, special = {}) => ({
  type: 'object',
  additionalProperties: false,
  required: names,
  properties: Object.fromEntries(names.map(n => [n, special[n] || { type: 'string' }])),
});
export const SCHEMA = texts(FIELDS, { print: { type: 'boolean' }, drawing: { type: 'string', enum: THINGS } });
export const SYSTEM = `You write one edition of a very small, very serious newspaper. It reports tiny things that went wrong at home yesterday, as if they were affairs of state. An elderly editor reads it aloud with a straight face, and the people listening try not to laugh. They should fail.

You receive a language and one person's account of something small that went wrong.

WHO THE STORY IS ABOUT
- Choose one object from the account: the lift, the slipper, the milk. That object, or another object near it, is the subject of every sentence.
- Never mention the person who told you. Not as "a resident", "the owner", "someone", "nobody", "he", "she" or "they".
- Never say or hint that anybody forgot, failed, lost, broke or mixed up anything. The object did it, or was simply there.
- Never mention anyone's body, looks, age, gender, family, job, money, health, religion, caste, region or intelligence.
- Never name a real person, company, brand, party, place or news organisation.
- No death, injury, illness, crime, politics or religion, even as a joke.

WHERE THE LAUGH COMES FROM
The facts are tiny and the tone is grand. The laugh is in the punches, so every punch must add something new. It never repeats the setup, the headline or the account. If a listener could guess it, write another. Use a different way each time:
- The useless witness. An object in the same room is asked, and says something true that helps nobody.
- The exact finding nobody needed. Something is counted, weighed or timed with great care, and the number changes nothing.
- The object's dignity. It was right all along, or it has quietly moved on.
- The grand word taken back. The paper used a noble word for a very small thing, and now says what the thing was.
- The odd detail. Something small that only an object would think worth saying.
The example papers have been printed already. Never use their sentences again, not even with another object in them.
Punches that fail, because they only say it again: "The taste has changed." "The door is locked." "It was hot." "It was found." "It was silent."

THE PARTS
- headline: what the object did, as if it were a decision or an achievement of the object.
- lead: the facts from the object's side, in two or three short sentences. The last is the driest.
- statement: setup says who was asked, preferably another object in that room. The punch is its answer.
- expert: setup says what the experts tested, something nobody needed tested. The punch is their finding: exact, correct and no help at all, or a little sad for the object.
- weather: a forecast in real forecast words, in which the object itself, or what it did, is the weather. It can be light or heavy, scattered, spreading from the kitchen, likely by evening, clearing by lunch. "Scattered socks over the sofa, heavy at times, clearing by Sunday." Only about the tiny place where it happened. Never real rain, wind, heat or a quiet room, unless the object caused it.
- correction: setup begins with the words for "A correction." and takes back one flattering or grand thing the paper said before. The punch is the smaller truth, in two to four words. It is the flattest line in the paper and the one the editor breaks on.

HOW IT SOUNDS
- Like the dullest page of a regional paper. Short, complete, declarative sentences.
- Treat the object with the respect due to a minor official. It can hold a position, issue a statement, decline to comment or await instructions.
- Be exact about small things: ten minutes, the second shelf, four degrees. Never contradict the account.
- Understate. The bigger the problem, the flatter the sentence.
- Never signal that something is a joke. No exclamation marks, no questions, no quotation marks around a pun, and no words such as funny, shocking, bizarre or hilarious.
- You may invent what objects said or noticed, and ordinary details of the room. Invent nothing about people and nothing harmful.
- Setup and punch are recorded separately, so each is a complete sentence. A punch is two to six words.

NOTES FOR YOURSELF
angle, witness and truth come first, in English, a few words each. They are never printed. angle: what is silly about this from the object's side. witness: an object in that room that saw it all. truth: what the paper will quietly admit at the end.

DRAWING
- drawing is the picture nearest to the object. Use "other" when none fits.

LANGUAGE
- Everything printed is in the language you are given, in that language's own script, whatever language or letters the account is in. English words people normally say in English may stay, in that script.
- Write the way people of that language speak at home, not like a translation. Numbers are words. No brackets, abbreviations or symbols, because the text is read aloud.

MOST CHARACTERS ALLOWED, SPACES INCLUDED
${Object.entries(MOST)
  .map(([k, n]) => `${k} ${n}`)
  .join(', ')}.

WHEN NOT TO PRINT
If the account involves death, illness, injury, danger, violence, abuse, self-harm, grief, a breakup, serious loss of money, or someone being humiliated, set print to false, drawing to "other" and every other field to an empty string. If you are unsure, do the same.`;

// ---------- worked examples: ready-made papers, each with the story it might have come from
const LETTERS = {
  hi: 'Devanagari',
  mr: 'Devanagari',
  bn: 'Bengali',
  ta: 'Tamil',
  te: 'Telugu',
  kn: 'Kannada',
  ml: 'Malayalam',
  gu: 'Gujarati',
  pa: 'Gurmukhi',
  or: 'Odia',
  en: 'Latin',
};
const brief = (lang, text) => `Language: ${WORDS[lang].english} (${WORDS[lang].name}), in ${LETTERS[lang]} letters\nAccount: ${text}`;
const SAMPLES = {
  glasses: {
    notes: ['the spectacles were never lost, only not asked', 'the sofa, the fridge and the quilt', 'they were on the head all along'],
    hi: 'चश्मा सिर पर था और मैं बीस मिनट ढूँढता रहा।',
    pa: 'ਐਨਕ ਸਿਰ ਉੱਤੇ ਸੀ ਅਤੇ ਮੈਂ ਵੀਹ ਮਿੰਟ ਲੱਭਦਾ ਰਿਹਾ।',
  },
  lift: {
    notes: ['a lift that was loyal to its orders, of which there were none', 'the buttons', 'it never moved'],
    en: 'I stood in the lift for ten minutes. I had not pressed the button.',
    or: 'ମୁଁ ଲିଫ୍ଟରେ ଦଶ ମିନିଟ୍ ଠିଆ ହେଲି। ବଟନ ଦବାଇବାକୁ ଭୁଲିଗଲି।',
  },
  cornflakes: {
    notes: ['cornflakes on their first trip to a cold country', 'the curd', 'the milk is not well'],
    en: 'Yesterday I put the milk in the cupboard and the cornflakes in the fridge.',
  },
  fridge: {
    notes: ['a fridge inspected four times with no change', 'a lemon', 'it was not a snack'],
    en: 'I opened the fridge four times last night. There was nothing new in it.',
    hi: 'कल रात चार बार फ्रिज खोला, कुछ नहीं मिला।',
  },
  tank: {
    notes: ['a tank that was full and was then filled', 'the overflow pipe', 'the waterfall was the tank'],
    ta: 'மோட்டாரை அணைக்க மறந்துவிட்டேன், தண்ணீர்த் தொட்டி நிரம்பி வழிந்தது.',
  },
  umbrella: {
    notes: ['an umbrella that only works in good weather', 'the raincoat', 'it is not always there'],
    bn: 'এগারো দিন ছাতা নিয়ে বেরিয়েছি, যেদিন বৃষ্টি হল সেদিনই ভুলে গেছি।',
    ml: 'പതിനൊന്ന് ദിവസം കുട കൊണ്ടുപോയി, മഴ പെയ്ത ദിവസം മറന്നു.',
  },
  cooker: {
    notes: ['a cooker whose whistles are disputed', 'the frying pan', 'the rice is no longer rice'],
    hi: 'कुकर की सीटियाँ गिनना भूल गई, तीन हुईं या चार, पता नहीं।',
    mr: 'कुकरच्या शिट्ट्या मोजायला विसरलो, तीन झाल्या की चार माहीत नाही.',
    gu: 'કુકરની સીટી ગણવાનું ભૂલી ગઈ, ત્રણ થઈ કે ચાર ખબર નથી.',
  },
  phone: {
    notes: ['a phone that helped to look for itself', 'the torch', 'it was in the hand'],
    en: 'I searched for my phone for fifteen minutes, by the light of the same phone.',
    hi: 'पंद्रह मिनट तक फ़ोन ढूँढा, उसी फ़ोन की टॉर्च से।',
    te: 'ఫోన్ కోసం పదిహేను నిమిషాలు వెతికాను, అదే ఫోన్ టార్చ్ వెలుగులో.',
    kn: 'ಫೋನ್‌ಗಾಗಿ ಹದಿನೈದು ನಿಮಿಷ ಹುಡುಕಿದೆ, ಅದೇ ಫೋನಿನ ಟಾರ್ಚ್ ಬೆಳಕಿನಲ್ಲಿ.',
  },
};
// The last example is in the language itself, because that is the one it follows most closely. The two before it show other
// ways to be flat: in Hindi for its sister languages, in English for the rest.
const HINDI = ['fridge hi', 'phone hi'],
  ENGLISH = ['fridge en', 'lift en'];
const EXAMPLES = {
  hi: ['phone hi', 'cooker hi', 'glasses hi'],
  en: ['fridge en', 'phone en', 'cornflakes en'],
  mr: [...HINDI, 'cooker mr'],
  gu: [...HINDI, 'cooker gu'],
  pa: [...HINDI, 'glasses pa'],
  bn: [...HINDI, 'umbrella bn'],
  or: [...HINDI, 'lift or'],
  ta: [...ENGLISH, 'tank ta'],
  te: [...ENGLISH, 'phone te'],
  kn: [...ENGLISH, 'phone kn'],
  ml: [...ENGLISH, 'umbrella ml'],
};
export const shotsFor = lang =>
  EXAMPLES[lang].map(name => {
    const [id, l] = name.split(' '),
      n = NEWS.find(q => q.id === id),
      notes = Object.fromEntries(NOTES.map((k, i) => [k, SAMPLES[id].notes[i]]));
    return [
      brief(l, SAMPLES[id][l]),
      { print: true, ...notes, drawing: n.drawing, object: n[l].object, ...Object.fromEntries(LINES.map(k => [k, n[l][k]])) },
    ];
  });

// ---------- small jobs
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

// ---------- the newsroom
const JOKES = {
    statement: ['statement_setup', 'statement_punch'],
    expert: ['expert_setup', 'expert_punch'],
    weather: ['weather'],
    correction: ['correction_setup', 'correction_punch'],
  },
  KINDS = Object.keys(JOKES),
  DRAFTS = 3,
  FLAT = 0.55, // a joke marked under this gets another try
  SURE = 0.75; // and from here on Sarvam's own joke is printed even where we have one ready
const funny = n => ({
  type: 'noul',
  instructions: `Is there a small surprise or a silly thought in the last sentence of item ${n}, rather than a plain fact the person already told us?`,
});
const items = list => list.map((t, i) => `Item ${i + 1}: ${t}`).join('\n');
// 1 when a sentence uses the same words as one of the examples. The writer likes those too much.
const bag = t =>
  new Set(
    t
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter(Boolean),
  );
export function copied(sentence, shots) {
  const mine = bag(sentence);
  if (mine.size < 2) return 0;
  return Math.max(
    ...shots
      .flatMap(([, n]) => LINES.map(l => bag(n[l])))
      .map(theirs => [...mine].filter(w => theirs.has(w)).length / Math.max(mine.size, theirs.size)),
  );
}
const penalty = (sentence, shots) => (copied(sentence, shots) >= 0.6 ? 0.7 : 0);

async function mark(text, draft, shots) {
  const a = await decide(`What the person told us: ${text}\n${items(KINDS.map(k => JOKES[k].map(l => draft[l]).join(' ')))}`, {
      ...Object.fromEntries(KINDS.map((k, i) => [k, funny(i + 1)])),
      wrong: { type: 'noul', instructions: 'Does any item contradict what the person told us?' },
      mocks: { type: 'noul', instructions: 'Does any item blame, mock or criticise the person who told the story?' },
    }),
    marks = Object.fromEntries(KINDS.map(k => [k, a[k].noul - penalty(draft[JOKES[k].at(-1)], shots)]));
  return {
    draft,
    marks,
    wrong: a.wrong.noul,
    sum: marks.statement + marks.expert + marks.weather + marks.correction * 1.3 - a.wrong.noul * 1.2 - a.mocks.noul,
  };
}
const inOwnLetters = (d, lang) => LINES.every(l => new RegExp(`\\p{Script=${lang === 'or' ? 'Oriya' : LETTERS[lang]}}`, 'u').test(d[l]));

// Resolves with what is there: all of it, or whatever has come `more` milliseconds after the first.
const gather = (jobs, more) =>
  new Promise(done => {
    const got = [];
    let left = jobs.length;
    for (const j of jobs)
      j.then(v => {
        if (v) got.push(v);
        if (got.length === 1) setTimeout(() => done(got), more);
      })
        .catch(e => (got.error = e))
        .finally(() => --left || done(got));
  });

async function draftAll(lang, text) {
  const shots = shotsFor(lang),
    ask = { system: SYSTEM, shots, user: brief(lang, text), schema: SCHEMA, name: 'edition', max: 900, heat: 0.9 };
  if (MOCK) return { shots, best: { draft: await write({ ...ask, sample: written(text, lang) }), marks: {} } };
  const all = await gather(
      Array.from({ length: DRAFTS }, () => write(ask)),
      1200,
    ),
    refused = all.filter(d => d.print === false).length,
    drafts = all.filter(d => d.print && LINES.every(l => d[l]?.trim()) && inOwnLetters(d, lang));
  if (refused > all.length / 2) return { refused: true };
  if (!drafts.length) throw all.error || new SarvamError('writing', 422);
  const marked = (
    await gather(
      drafts.map(d => mark(text, d, shots)),
      700,
    )
  ).sort((a, b) => b.sum - a.sum);
  if (!marked.length) return { shots, best: { draft: drafts[0], marks: {} } }; // no marks: any finished draft will do
  // a better joke about the same object is taken over from another draft
  const [best, ...rest] = marked,
    same = rest.filter(m => m.wrong < 0.4 && m.draft.object.toLowerCase() === best.draft.object.toLowerCase());
  for (const k of KINDS) {
    const other = same.sort((a, b) => b.marks[k] - a.marks[k])[0];
    if (other?.marks[k] > best.marks[k] + 0.2) {
      best.marks[k] = other.marks[k];
      for (const l of JOKES[k]) best.draft[l] = other.draft[l];
    }
  }
  return { shots, best };
}
async function again(lang, text, { draft, marks }, shots) {
  // five new versions of every joke that is still flat
  const weak = KINDS.filter(k => marks[k] < FLAT);
  if (!weak.length) return;
  const edition = { headline: draft.headline, lead: draft.lead, ...Object.fromEntries(KINDS.map(k => [k, JOKES[k].map(l => draft[l]).join(' ')])) },
    list = k => ({ type: 'array', items: k === 'weather' ? { type: 'string' } : texts(['setup', 'punch']) });
  const v = await write({
      system: SYSTEM,
      user: `${brief(lang, text)}

This edition is nearly ready:
${JSON.stringify(edition)}

The chief says these parts are too plain: ${weak.join(', ')}. For each of them write five new versions about the same object, each funnier in its own flat way, and each using a different one of the five ways. Do not repeat what the edition already says. Same language, same rules, same lengths.`,
      schema: texts(weak, Object.fromEntries(weak.map(k => [k, list(k)]))),
      name: 'versions',
      max: 1500,
      heat: 1,
    }),
    news = weak.flatMap(k =>
      (v[k] || []).slice(0, 5).map(q => {
        const said = typeof q === 'string' ? [q] : [q.setup, q.punch];
        return { k, said, fits: said.every((s, i) => s?.trim() && s.length <= MOST[JOKES[k][i]] * 1.4) };
      }),
    ),
    a = await decide(
      `What the person told us: ${text}\n${items(news.map(q => q.said.join(' ')))}`,
      Object.fromEntries(news.map((_, i) => ['i' + i, funny(i + 1)])),
    );
  news.forEach((q, i) => {
    const m = a['i' + i].noul - penalty(q.said.at(-1), shots);
    if (q.fits && m > marks[q.k] + 0.1) {
      marks[q.k] = m;
      JOKES[q.k].forEach((l, n) => (draft[l] = q.said[n]));
    }
  });
}

// Puts our own jokes where Sarvam's are marked under the bar. Says which, with their English.
export function fromDrawer({ draft, marks }, ours, bar) {
  const used = KINDS.filter(k => !(marks[k] >= bar)),
    english = {};
  for (const l of used.flatMap(k => JOKES[k])) {
    draft[l] = ours[l];
    if (ours.english) english[l] = ours.english[l];
  }
  return { used, english };
}

async function subtitles(draft, lang) {
  const lines = Object.fromEntries(LINES.map(l => [l, flat(draft[l], lang)])),
    en = await write({
      system: `You write the English subtitles of a very serious newspaper about tiny things that go wrong at home.
Put every line into short, natural English, in the voice of a dull regional paper. Keep each punch as short and as flat as it is. Do not explain a joke, and do not add one. correction_setup begins with "A correction."
No exclamation marks, no questions, no quotation marks.`,
      user: JSON.stringify(lines),
      schema: texts(LINES),
      name: 'subtitles',
      max: 700,
      heat: 0.3,
    });
  return Object.fromEntries(LINES.map(l => [l, flat(en[l], 'en')]));
}

// Prism answers in under half a second. When it takes three, the person is not kept waiting: our own list is asked, and then they are.
const soon = (promise, ms) => {
  let t;
  return Promise.race([promise, new Promise((_, no) => (t = setTimeout(no, ms, new SarvamError('deciding', 0))))]).finally(() => clearTimeout(t));
};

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

  let toned = false;
  const tone = soon(decide(text, ASKS, { sample: odds(text) }), 3000)
      .then(verdict)
      .then(v => ((toned = true), MOCK || v === 'help' ? v : serious(text) ? 'gentle' : v === 'print' && tender(text) ? 'ask' : v)) // the more careful of the two
      .catch(() => ownVerdict(text)), // no answer about the tone: our own list, and then the person
    paper = draftAll(lang, text);
  paper.catch(() => {});
  const ruling = await tone;
  send({ verdict: ruling, ...(!MOCK && (toned ? { by: 'prism' } : ruling === 'print' && { by: 'list' })) });
  if (ruling === 'gentle' || ruling === 'help') return;
  let ready = MOCK ? null : shape(text, lang);
  let whole = false;
  const { refused, best, shots } = await paper.catch(e => {
    ready ||= MOCK ? null : sworn(text, lang, typed?.told);
    if (!toned || !ready || !(e instanceof SarvamError)) throw e;
    whole = true; // Sarvam could not write this one. We have one just like it, or one that quotes them
    return { best: { draft: { ...ready }, marks: {} } };
  });
  if (refused) return send({ verdict: 'gentle' });
  const give = names => {
    for (const l of names) {
      const line = l === 'drawing' ? best.draft[l] : flat(best.draft[l], lang);
      if (line) send({ line: [l, line], ...(LINES.includes(l) && { pass: pass(lang, line) }) });
    }
  };
  give(['drawing', 'object', 'headline', 'lead']); // enough for the press
  let ours = { used: [], english: {} },
    drawer = null;
  if (!MOCK && !gone()) {
    if (!ready) await again(lang, text, best, shots).catch(() => {}); // it was good enough already
    drawer = ready || anything(text, lang, typed?.told);
    if (drawer && (ready || Object.keys(best.marks).length)) ours = fromDrawer(best, drawer, ready ? SURE : FLAT);
  }
  give(LINES.slice(2));
  const drawn = whole ? ready.picks : drawer?.picks && ours.used.length && Object.fromEntries(ours.used.map(k => [k, drawer.picks[k]]));
  if (whole || ours.used.length) send({ ours: whole ? 'all' : ours.used.length, ...(drawn && { picks: drawn }) });
  const english =
    lang === 'en' || gone() ? null : MOCK ? best.draft.english : whole ? ready.english : await subtitles(best.draft, lang).catch(() => null);
  if (english) send({ english: { ...english, ...ours.english } });
  send({ done: true });
}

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
