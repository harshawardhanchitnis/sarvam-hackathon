// The two desks of the newsroom. The front desk writes the headline and the lead, the joke desk the four small items after them. Both
// work in English, and paper-print.js puts their work into the person's language. Each has several goes at once, and Prism picks.
//
// We tried six ways of writing the jokes on 14 stories, and rated all 860 jokes from 0 to 3, one by one, without seeing which way had
// written which. Short separate calls with twelve examples won: 11% of theirs got a 3, against 3% when one long call wrote the whole
// paper. Five sets in one call, notes before writing, twice as many examples and a model that thinks first all came out worse.
// The same ratings chose what Prism is asked, further down.
import { SarvamError, decide, soon, write } from './_sarvam.js';
import { shape } from '../public/paper/shapes.js';
import { THINGS } from '../public/paper/things.js';
import { LINES } from '../public/paper/words.js';

const PAGES = 4, // front pages to choose from
  SETS = 7; // and sets of four jokes

// The four small items, and the lines of the paper that each is made of
export const JOKES = {
  statement: ['statement_setup', 'statement_punch'],
  expert: ['expert_setup', 'expert_punch'],
  weather: ['weather'],
  correction: ['correction_setup', 'correction_punch'],
};
// how long a line may be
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

// ---------- the examples: our own hand-written papers from the drawer, each with what somebody might have said
const TOLD = [
  'I spoke for ten minutes in the meeting and I was on mute the whole time.',
  'I left a tissue in my trouser pocket and washed it with all the black clothes.',
  'I plugged in the charger at night and forgot to switch on the socket.',
  'I opened the sugar jar and it was empty.',
  'One mosquito kept me awake the whole night.',
  'The kitchen sink is blocked and the water will not go down.',
  'My daughter drew on the living room wall with crayons.',
  'I set the curd last night but it did not set.',
  'I pushed the shop door for a full minute. It said pull.',
  'I sent the message to the wrong person.',
  'The gas cylinder got over in the middle of making biryani.',
  'Guests came without calling and the sofa was covered with clothes.',
  'The milk boiled over the whole stove.',
  'I looked for my glasses everywhere. They were on my head.',
  'I left the bathroom tap open all night.',
  'I went to the office on a holiday.',
  'The tea went cold because I forgot to drink it.',
  'The wifi went off in the evening.',
  'I burnt my kurta with the iron.',
  'I spilled coffee on the bed sheet.',
  'The cat knocked a plate off the shelf and looked at me.',
  'The mixer lid was loose and the chutney went all over the kitchen.',
  'My biscuit fell into the tea.',
  'The biryani had no salt.',
];
export const EXAMPLES = TOLD.map(told => ({
  told,
  paper: shape(told, 'en'),
}));

const texts = (names, special = {}) => ({
  type: 'object',
  additionalProperties: false,
  required: names,
  properties: Object.fromEntries(names.map(n => [n, special[n] || { type: 'string' }])),
});
const HOUSE = `The thing did it all. Never mention the person who told it, or that anybody forgot, failed, lost or broke something. No people, bodies, illness, danger, religion, politics or brands. When a god, a temple, a mosque, a church, a prayer, a festival, a leader or a company is part of the story, do not name it. Write about the small thing: the slippers, never the temple.`,
  ENGLISH = `Plain English as it is spoken in homes in India, with easy words. Short sentences. No exclamation marks, questions, quotation marks or brackets. Numbers are words.`;

// ---------- the front desk
const about = told => `They said: ${told}`;
export const front = told => ({
  name: 'front',
  system: `You write the front page of a very small, very serious newspaper about tiny things that go wrong at home. An old editor reads it aloud with a straight face, and the family listening tries not to laugh.

You receive what somebody said happened. Write the headline and the lead.

- headline: four to nine words. What the thing did, as if it were a decision, an achievement or a career of that thing. It is the first joke, so everybody must see at once what happened and why it is silly.
- lead: two short sentences, at most three. The facts from the thing's side. The last one is the driest, and says something the headline did not.
- ${HOUSE} Never contradict the story.
- ${ENGLISH}
- object: the one thing the paper is about, in one to three words. drawing: the nearest picture, or "other".
- print: false only when the story is about death, illness, injury, danger, violence, abuse, grief, a breakup, a big loss of money, or somebody being humiliated. Then leave the other fields empty.`,
  shots: EXAMPLES.map(({ told, paper: { object, drawing, headline, lead } }) => [
    about(told),
    { print: true, object, drawing, headline, lead },
  ]),
  user: about(told),
  schema: texts(['print', 'object', 'drawing', 'headline', 'lead'], {
    print: { type: 'boolean' },
    drawing: { type: 'string', enum: THINGS },
  }),
  max: 220,
  heat: 1,
});

// ---------- the joke desk
const OPEN = 'A correction. ',
  page = (told, { headline, lead }) => `${about(told)}\nHeadline: ${headline}\nLead: ${lead}`;
// go: which go this is. Every other one learns from the other twelve examples, so that the sets differ
export const jokes = (told, paper, go = 0) => ({
  name: 'jokes',
  system: `You write the four small items in a very small, very serious newspaper about tiny things that go wrong at home. An old editor reads them aloud with a straight face, and the family listening tries not to laugh. They should fail.

You receive what somebody said happened, and the front page about it. Write the four items that follow.

- witness: one sentence says which object in that place was asked, and what it was asked. Then its answer.
- experts: one sentence says what the experts did, something nobody needed. Then their finding.
- weather: one forecast in which this little mishap itself is the weather.
- correction: "We called it" or "We wrote that", and one kind or grand thing the paper said about it. Then the truth.

The laugh is in the last few words. They are one to five words long, and they are something the listener did not expect but sees at once.
- Think about what that object would really notice, want, be proud of or be shy about, from exactly where it stands. "Nice curtains." is what a screen learns in a silent meeting.
- Name a thing one can picture. A biscuit from March is funny. "Nothing", "no change", "it said nothing", "it was silent", a number of seconds or grams, and the story told again are not.
- The four endings are four different thoughts.
- Do not use the examples again. Find what is silly in this story only.
- ${HOUSE}
- ${ENGLISH}`,
  shots: EXAMPLES.filter((_, i) => i < 12 === (go % 2 === 0)).map(({ told, paper: p }) => [
    page(told, p),
    {
      witness: { asked: p.statement_setup, answer: p.statement_punch },
      experts: { did: p.expert_setup, found: p.expert_punch },
      weather: p.weather,
      correction: {
        wrote: p.correction_setup.replace(OPEN, ''),
        truth: p.correction_punch,
      },
    },
  ]),
  user: page(told, paper),
  schema: texts(['witness', 'experts', 'weather', 'correction'], {
    witness: texts(['asked', 'answer']),
    experts: texts(['did', 'found']),
    correction: texts(['wrote', 'truth']),
  }),
  max: 400,
  heat: 1,
});
// What came back, as lines of the paper: [kind, setup, punch]
const items = ({ witness, experts, weather, correction }) => [
  ['statement', witness?.asked, witness?.answer],
  ['expert', experts?.did, experts?.found],
  ['weather', weather],
  ['correction', correction?.wrote && OPEN + correction.wrote.replace(/^\s*a correction\.\s*/i, ''), correction?.truth],
];

// ---------- which of them is good? Prism is asked about all of them in one call
const yes = instructions => ({ type: 'noul', instructions }),
  smile = n => yes(`Would item ${n} make a family at breakfast smile when a very serious newsreader reads it out?`);
// Our first question was whether there is a small surprise in it. Between a good joke and a dull one it was right half of the time, which
// is what a coin does. These are right seven times in ten, and the best of seven by their mark was rated 1.7 on average, any one 1.3.
const JOKE = {
    asks: {
      smile,
      plain: n => yes(`Do the last words of item ${n} only state a plain fact?`),
      odd: n => yes(`Are the last words of item ${n} confusing or beside the point?`),
      mocks: n => yes(`Does item ${n} blame, mock or criticise a person?`),
    },
    worth: a => a.smile - a.plain / 2 - a.odd - (a.mocks > 0.5 ? 1 : 0),
  },
  // Four front pages for each of 24 stories: the one picked was rated 2.4 on average, any one 1.9
  PAGE = {
    asks: {
      smile,
      clear: n => yes(`Would somebody who hears only the headline of item ${n} understand what happened?`),
      wrong: n => yes(`Does item ${n} contradict what the person said, or get wrong what happened?`),
    },
    worth: a => a.smile + 0.4 * a.clear - 0.5 * a.wrong,
  };
// One mark for each text, or none when Prism does not answer in time: then the first of them will do
async function marks(told, list, { asks, worth }) {
  const state = [
      `What somebody at home said: ${told}`,
      'A very serious newspaper wrote about it. An old editor reads it aloud with a straight face, and the family tries not to laugh.',
      ...list.map((t, i) => `Item ${i + 1}: ${t}`),
    ].join('\n'),
    questions = Object.fromEntries(list.flatMap((_, i) => Object.entries(asks).map(([k, ask]) => [k + i, ask(i + 1)])));
  const a = await soon(decide(state, questions), 2500).catch(() => null);
  return a && list.map((_, i) => worth(Object.fromEntries(Object.keys(asks).map(k => [k, a[k + i].noul]))));
}
// The writer's favourite ways to end when it has no idea. They fit every object there is
const LAZY =
  /\b(?:is|was|are|were) (?:now |still |just |only |very |a little )?(?:resting|tired|waiting|asleep|sleeping|polite|fine|relaxed|busy|pleased|bored|damp|working|quiet|ready|full|empty|warm|cold|there)(?: now)?\.?$/i;
export const lazy = line => LAZY.test(line.trim());
// It also forgets that the paper never speaks of a person
const PEOPLE =
  /\b(?:he|she|him|his|her|hers|person|owner|passenger|buyer|customer|resident|cook|father|mother|son|daughter|husband|wife)\b/i;
export const personal = text => PEOPLE.test(text);
// or that nobody's god and nobody's leader is to be laughed at, even when the slippers were lost at the temple
const HALLOWED =
  /\b(?:gods?|goddess\w*|deit(?:y|ies)|idols?|temples?|mandir|mosques?|masjid|church(?:es)?|gurud?wara|dargah|shrines?|holy|sacred|worship\w*|pray(?:s|ed|er|ers|ing)?|puja|pooja|aa?rti|namaz|prasad(?:am)?|priests?|pandit|pujari|imam|monks?|devotees?|pilgrims?|ministers?|politicians?|parliament|government|elections?|leaders?|modi|gandhi)\b/i;
export const hallowed = text => HALLOWED.test(text);
const faults = text => (personal(text) ? 0.5 : 0) + (hallowed(text) ? 1 : 0);
// "a off key note"
export const an = text => text.replace(/\b(a) (?=(?!one\b|once\b|eu|uni(?!nt|m)|us[eu]|ut[eio]|uk)[aeiou]|hours?\b|honest)/gi, '$1n ');
// And it likes the examples too much. alike() is 1 when two sentences use the same words, apart from the little ones: "It was a mime." and
// "It was a holiday." have nothing in common
export const bag = t =>
  new Set(
    t
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter(Boolean),
  );
const LITTLE =
    /^(?:an?|the|it|its|is|are|was|were|be|been|has|had|have|do|does|did|not|no|to|of|in|on|at|and|they|them|we|that|this|there)$/,
  telling = t => {
    const all = bag(t),
      own = new Set([...all].filter(w => !LITTLE.test(w)));
    return own.size ? own : all;
  };
export const alike = (one, other) => {
  const a = telling(one),
    b = telling(other);
  return [...a].filter(w => b.has(w)).length / Math.max(a.size, b.size, 1);
};
const SEEN = EXAMPLES.flatMap(({ paper }) => LINES.filter(l => !l.endsWith('_setup')).map(l => paper[l]));
export const copied = sentence => Math.max(...SEEN.map(theirs => alike(sentence, theirs)));

// ---------- the work
// n goes at once. Resolves with what is there: all of it, or whatever has come `more` milliseconds after the first
const several = (n, ask, more) =>
  new Promise(done => {
    const got = [];
    let left = n;
    for (let i = 0; i < n; i++)
      write(ask(i))
        .then(v => {
          if (v) got.push(v);
          if (got.length === 1) setTimeout(() => done(got), more);
        })
        .catch(e => (got.error = e))
        .finally(() => --left || done(got));
  });
const english = said => said.every(t => /[a-z]/i.test(t || ''));

// { object, drawing, headline, lead }, or null when this is nothing to joke about
export async function frontPage(told) {
  const all = await several(PAGES, () => front(told), 600);
  if (all.filter(p => p.print === false).length > all.length / 2) return null;
  const pages = all
    .filter(p => p.print && english([p.object, p.headline, p.lead]))
    .map(({ object, drawing, headline, lead }) => ({
      object,
      drawing,
      headline: an(headline).replace(/[.,;:\s]+$/, ''),
      lead: an(lead),
    }));
  if (!pages.length) throw all.error || new SarvamError('writing', 422);
  const given = await marks(
      told,
      pages.map(p => `${p.headline}. ${p.lead}`),
      PAGE,
    ),
    worth = pages.map((p, i) => (given?.[i] || 0) - (copied(p.headline) > 0.7 ? 0.5 : 0) - faults(`${p.object} ${p.headline} ${p.lead}`));
  return pages[worth.indexOf(Math.max(...worth))];
}
// The best joke of each kind with its mark: { statement: { said: [setup, punch], mark }, ... }. Nothing when Prism does not answer
export async function fourJokes(told, paper) {
  const sets = await several(SETS, go => jokes(told, paper, go), 900),
    all = sets
      .flatMap(items)
      .map(([kind, ...said]) => ({ kind, said }))
      .filter(({ kind, said }) => english(said) && said.every((s, i) => s.length <= MOST[JOKES[kind][i]] * 1.4))
      .map(({ kind, said }) => ({ kind, said: said.map(an) })),
    given =
      all.length &&
      (await marks(
        told,
        all.map(q => q.said.join(' ')),
        JOKE,
      )),
    best = {};
  if (!given) return best;
  const marked = all.map(({ kind, said }, i) => {
    const end = said.at(-1);
    return {
      kind,
      said,
      mark: given[i] - (lazy(end) ? 0.5 : 0) - faults(said.join(' ')) - (copied(end) >= 0.6 ? 0.7 : 0),
    };
  });
  // the best one first. An ending that is in the paper already is not used again
  for (const q of marked.sort((a, b) => b.mark - a.mark))
    if (!best[q.kind] && !Object.values(best).some(o => alike(o.said.at(-1), q.said.at(-1)) >= 0.6)) best[q.kind] = q;
  return best;
}
