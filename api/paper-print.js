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
// So 105B first puts the story into English and writes three drafts at once. Prism marks every joke in them, and the best draft is
// printed with the best lines of the others. Then 105B writes the edition in the person's language from it, with our own papers in that
// language as its examples: the front page first, and the jokes while the page is already in the press. The English one is the subtitles.
// There is also a drawer of hand-written jokes (public/paper/shapes.js and pool.js). Of 9 jokes Prism had marked above the bar, 4 were
// plain or lost when we read them. So where the drawer knows this kind of mishap its jokes are printed, unless Prism is very sure of
// Sarvam's. Where it does not, whatever is flat gets five new versions, and what is still flat after that is replaced from the drawer.
// The page says how many were ours.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { hear, decide, write, MOCK, SarvamError } from './_sarvam.js';
import { guard, limit, sound, Refusal } from './_http.js';
import { store } from './_store.js';
import { NEWS } from '../public/paper/news.js';
import { LINES, LANGS, WORDS, tongue } from '../public/paper/words.js';
import { THINGS } from '../public/paper/things.js';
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

You receive one person's account of something small that went wrong.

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
- correction: setup begins with "A correction." and takes back one flattering or grand thing the paper said before. The punch is the smaller truth, in two to four words. It is the flattest line in the paper and the one the editor breaks on.

HOW IT SOUNDS
- Like the dullest page of a regional paper. Short, complete, declarative sentences.
- Treat the object with the respect due to a minor official. It can hold a position, issue a statement, decline to comment or await instructions.
- Be exact about small things: ten minutes, the second shelf, four degrees. Never contradict the account.
- Understate. The bigger the problem, the flatter the sentence.
- Never signal that something is a joke. No exclamation marks, no questions, no quotation marks around a pun, and no words such as funny, shocking, bizarre or hilarious.
- You may invent what objects said or noticed, and ordinary details of the room. Invent nothing about people and nothing harmful.
- Setup and punch are recorded separately, so each is a complete sentence. A punch is two to six words.

NOTES FOR YOURSELF
angle, witness and truth come first, a few words each. They are never printed. angle: what is silly about this from the object's side. witness: an object in that room that saw it all. truth: what the paper will quietly admit at the end.

DRAWING
- drawing is the picture nearest to the object. Use "other" when none fits.

LANGUAGE
- Plain English as it is spoken in homes in India, whatever language the account is in. Numbers are words. No brackets, abbreviations or symbols, because the text is read aloud.

MOST CHARACTERS ALLOWED, SPACES INCLUDED
${Object.entries(MOST)
  .map(([k, n]) => `${k} ${n}`)
  .join(', ')}.

WHEN NOT TO PRINT
If the account involves death, illness, injury, danger, violence, abuse, self-harm, grief, a breakup, serious loss of money, or someone being humiliated, set print to false, drawing to "other" and every other field to an empty string. If you are unsure, do the same.`;

// ---------- worked examples: some of the ready-made papers, each with what somebody might have said
const TOLD = {
  glasses: { hi: 'चश्मा सिर पर था और मैं बीस मिनट ढूँढता रहा।', pa: 'ਐਨਕ ਸਿਰ ਉੱਤੇ ਸੀ ਅਤੇ ਮੈਂ ਵੀਹ ਮਿੰਟ ਲੱਭਦਾ ਰਿਹਾ।' },
  lift: { or: 'ମୁଁ ଲିଫ୍ଟରେ ଦଶ ମିନିଟ୍ ଠିଆ ହେଲି। ବଟନ ଦବାଇବାକୁ ଭୁଲିଗଲି।' },
  cornflakes: { en: 'Yesterday I put the milk in the cupboard and the cornflakes in the fridge.' },
  fridge: { en: 'I opened the fridge four times last night. There was nothing new in it.', hi: 'कल रात चार बार फ्रिज खोला, कुछ नहीं मिला।' },
  tank: { ta: 'மோட்டாரை அணைக்க மறந்துவிட்டேன், தண்ணீர்த் தொட்டி நிரம்பி வழிந்தது.' },
  umbrella: {
    bn: 'এগারো দিন ছাতা নিয়ে বেরিয়েছি, যেদিন বৃষ্টি হল সেদিনই ভুলে গেছি।',
    ml: 'പതിനൊന്ന് ദിവസം കുട കൊണ്ടുപോയി, മഴ പെയ്ത ദിവസം മറന്നു.',
  },
  cooker: {
    hi: 'कुकर की सीटियाँ गिनना भूल गई, तीन हुईं या चार, पता नहीं।',
    mr: 'कुकरच्या शिट्ट्या मोजायला विसरलो, तीन झाल्या की चार माहीत नाही.',
    gu: 'કુકરની સીટી ગણવાનું ભૂલી ગઈ, ત્રણ થઈ કે ચાર ખબર નથી.',
  },
  phone: {
    en: 'I searched for my phone for fifteen minutes, by the light of the same phone.',
    hi: 'पंद्रह मिनट तक फ़ोन ढूँढा, उसी फ़ोन की टॉर्च से।',
    te: 'ఫోన్ కోసం పదిహేను నిమిషాలు వెతికాను, అదే ఫోన్ టార్చ్ వెలుగులో.',
    kn: 'ಫೋನ್‌ಗಾಗಿ ಹದಿನೈದು ನಿಮಿಷ ಹುಡುಕಿದೆ, ಅದೇ ಫೋನಿನ ಟಾರ್ಚ್ ಬೆಳಕಿನಲ್ಲಿ.',
  },
};
const take = (from, names) => Object.fromEntries(names.map(k => [k, from[k]])),
  brief = text => `Account: ${text}`;
// for writing a paper
export const SHOTS = Object.entries({
  fridge: ['a fridge inspected four times with no change', 'a lemon', 'it was not a snack'],
  phone: ['a phone that helped to look for itself', 'the torch', 'it was in the hand'],
  cornflakes: ['cornflakes on their first trip to a cold country', 'the curd', 'the milk is not well'],
}).map(([id, notes]) => {
  const { drawing, en } = NEWS.find(n => n.id === id);
  return [
    brief(TOLD[id].en),
    { print: true, ...Object.fromEntries(NOTES.map((k, i) => [k, notes[i]])), drawing, object: en.object, ...take(en, LINES) },
  ];
});
// for the edition in another language. front: with what is already on the front page
const request = (said, english, names, front) =>
  JSON.stringify({ said, ...(front && { printed: take(front, ['headline', 'lead']) }), english: take(english, names) });
export const pairs = (lang, names = LINES, front) =>
  NEWS.filter(n => n[lang] && TOLD[n.id]?.[lang]).map(n => [
    request(TOLD[n.id][lang], { ...n.en, ...n[lang].english }, names, front && n[lang]),
    take(n[lang], names),
  ]);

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
export function copied(sentence) {
  const mine = bag(sentence);
  if (mine.size < 2) return 0;
  return Math.max(
    ...SHOTS.flatMap(([, n]) => LINES.map(l => bag(n[l])))
      .map(theirs => [...mine].filter(w => theirs.has(w)).length / Math.max(mine.size, theirs.size)),
  );
}
const penalty = sentence => (copied(sentence) >= 0.6 ? 0.7 : 0);

async function mark(text, draft) {
  const a = await decide(`What the person told us: ${text}\n${items(KINDS.map(k => JOKES[k].map(l => draft[l]).join(' ')))}`, {
      ...Object.fromEntries(KINDS.map((k, i) => [k, funny(i + 1)])),
      wrong: { type: 'noul', instructions: 'Does any item contradict what the person told us?' },
      mocks: { type: 'noul', instructions: 'Does any item blame, mock or criticise the person who told the story?' },
    }),
    marks = Object.fromEntries(KINDS.map(k => [k, a[k].noul - penalty(draft[JOKES[k].at(-1)])]));
  return {
    draft,
    marks,
    wrong: a.wrong.noul,
    sum: marks.statement + marks.expert + marks.weather + marks.correction * 1.3 - a.wrong.noul * 1.2 - a.mocks.noul,
  };
}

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

async function draftAll(text) {
  const ask = { system: SYSTEM, shots: SHOTS, user: brief(text), schema: SCHEMA, name: 'edition', max: 900, heat: 0.9 },
    all = await gather(
      Array.from({ length: DRAFTS }, () => write(ask)),
      1200,
    ),
    refused = all.filter(d => d.print === false).length,
    drafts = all.filter(d => d.print && LINES.every(l => d[l]?.trim() && inLetters(d[l], 'en')));
  if (refused > all.length / 2) return { refused: true };
  if (!drafts.length) throw all.error || new SarvamError('writing', 422);
  const marked = (
    await gather(
      drafts.map(d => mark(text, d)),
      700,
    )
  ).sort((a, b) => b.sum - a.sum);
  if (!marked.length) return { best: { draft: drafts[0], marks: {} } }; // no marks: any finished draft will do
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
  return { best };
}
async function again(text, { draft, marks }) {
  // five new versions of every joke that is still flat
  const weak = KINDS.filter(k => marks[k] < FLAT);
  if (!weak.length) return;
  const edition = { headline: draft.headline, lead: draft.lead, ...Object.fromEntries(KINDS.map(k => [k, JOKES[k].map(l => draft[l]).join(' ')])) },
    list = k => ({ type: 'array', items: k === 'weather' ? { type: 'string' } : texts(['setup', 'punch']) });
  const v = await write({
      system: SYSTEM,
      user: `${brief(text)}

This edition is nearly ready:
${JSON.stringify(edition)}

The chief says these parts are too plain: ${weak.join(', ')}. For each of them write five new versions about the same object, each funnier in its own flat way, and each using a different one of the five ways. Do not repeat what the edition already says. Same rules, same lengths.`,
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
    const m = a['i' + i].noul - penalty(q.said.at(-1));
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
const abroad = l => `You are the ${l} editor of a very small, very serious newspaper about tiny things that go wrong at home. An old editor reads it aloud with a straight face and the family tries not to laugh.
You receive lines of the English edition, and what the person said in ${l}. Write the ${l} edition of every line.
- Every line says what its English line says. What the person said is there only so that you call the things by the same names. Never repeat their sentences.
- It is a newspaper. It never says I, me or my, and never mentions who told the story.
- Write what a good ${l} newspaper would print. Do not follow the English word order. Use the words people use at home.
- Keep every joke, and keep it dry. A punch is a complete, natural sentence of two to six words, as flat as the English. Where the exact joke does not work in ${l}, write one just as short with the same thought.
- Everybody listening must understand each line the first time they hear it.
- ${l} script only. Numbers are words. No exclamation marks, questions, brackets or quotation marks.`;
// The lines called names of an English draft, in lang. front: what is already on their front page
async function edition(lang, text, names, draft, front) {
  const once = async (said, heat) => {
    const v = await soon(
      write({
        system: abroad(WORDS[lang].english),
        shots: pairs(lang, names, front),
        user: request(said, draft, names, front),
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
  return once(text, 0.3).catch(() => once('', 0.5));
}
// true when a sentence of the front page is one of the person's own sentences again
export function echoes(lead, text) {
  const theirs = bag(text);
  return String(lead || '')
    .split(/[.।]/)
    .map(bag)
    .some(b => b.size > 3 && [...b].filter(w => theirs.has(w)).length / b.size > 0.85);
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
    drafting = account.then(draftAll);
  drafting.catch(() => {});
  let toned = false;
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
  let made, front;
  const FRONT = ['object', 'headline', 'lead'],
    REST = LINES.slice(2);
  let used = [], // the jokes that are ours
    drawer = null,
    polished = null;
  try {
    made = await drafting;
    if (made.refused) return send({ verdict: 'gentle' });
    polished = (async () => {
      if (gone()) return;
      if (!ready) await again(told, made.best).catch(() => {}); // it was good enough already
      drawer = ready || anything(told, lang, known);
      const english = drawer.lang === 'en' ? drawer : { ...drawer.english, english: null };
      if (ready || Object.keys(made.best.marks).length) ({ used } = fromDrawer(made.best, english, ready ? SURE : FLAT));
    })();
    polished.catch(() => {});
    front = lang === 'en' ? made.best.draft : await edition(lang, text, FRONT, made.best.draft);
  } catch (e) {
    return byHand(e);
  }
  const { draft } = made.best;
  give({ ...front, drawing: draft.drawing }, ['drawing', ...FRONT]); // enough for the press
  await polished;
  if (gone()) return;
  if (lang === 'en') give(draft, REST);
  else {
    const hand = drawer.lang === lang ? used.flatMap(k => JOKES[k]) : [], // these we have in their language already
      left = REST.filter(l => !hand.includes(l)),
      theirs = left.length ? await edition(lang, text, left, draft, front).catch(() => null) : {};
    if (!theirs) {
      drawer = anything(told, lang, known);
      used = KINDS;
      Object.assign(draft, take(drawer.english, REST));
    }
    give({ ...drawer, ...theirs }, REST);
  }
  if (used.length) send({ ours: used.length, ...(drawer.picks && { picks: take(drawer.picks, used) }) });
  if (lang !== 'en') send({ english: Object.fromEntries(LINES.map(l => [l, flat(draft[l], 'en')])) });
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
