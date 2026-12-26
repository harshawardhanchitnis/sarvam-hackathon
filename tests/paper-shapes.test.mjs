// The hand-written papers for people's own stories: they fit the stories they should, and nothing else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WORK, UNSEEN, SERIOUS, HARD } from './paper-told.mjs';
const { shape, anything, sworn, ownVerdict, KIND_IDS } = await import('../public/paper/shapes.js'),
  { LINES, LANGS, tongue } = await import('../public/paper/words.js'),
  { THINGS } = await import('../public/paper/things.js'),
  { fourOf, verdict } = await import('../api/paper-print.js'),
  { MOST } = await import('../api/_desk.js'),
  { written, odds } = await import('../public/paper/practice.js'),
  { MORE, COUNT } = await import('../public/paper/pool.js'); // paper-print has taught shapes.js all of it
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
  or: 'Oriya',
  en: 'Latin',
};

const LIKE = { alarm: ['alarm', 'evening'], wash: ['wash', 'tissue'] };
const whole = (p, lang, name) => {
  assert.ok(THINGS.includes(p.drawing), `${name}: no picture called ${p.drawing}`);
  assert.ok(p.object, `${name}: nothing to write under the picture`);
  for (const l of LINES) {
    assert.ok(p[l] && !/[{}|]|undefined/.test(p[l]), `${name} ${l}: ${p[l]}`);
    assert.ok(p[l].length <= MOST[l] * 1.32, `${name} ${l} has ${p[l].length} characters`);
    assert.ok(!/[!?"…]/.test(p[l]), `${name} ${l} is not flat`);
    for (const script of new Set(Object.values(LETTERS)))
      if (l !== 'lead' || script === LETTERS[lang]) // the lead quotes them, in whatever letters they wrote
        assert.equal(new RegExp(`\\p{Script=${script}}`, 'u').test(p[l]), LETTERS[lang] === script, `${name} ${l} is in the wrong letters`);
  }
};
test('every story gets the paper about its own kind of mishap', () => {
  for (const [lang, told, want] of [...WORK, ...UNSEEN]) {
    const p = shape(told, lang);
    assert.ok((LIKE[want] || [want]).includes(p?.id || ''), `${told}: ${p?.id}`);
    if (p) whole(p, lang, p.id);
    if (p?.english) whole(p.english && { ...p, ...p.english }, 'en', p.id + ' in English');
  }
  assert.ok(KIND_IDS.length > 40);
});
test('nothing sad, dangerous or merely annoying is taken for a small mishap', () => {
  for (const [lang, told] of [
    ['en', 'My father slipped on the wet floor and broke his hip.'],
    ['en', 'Our dog died this morning, his bowl is still near the fridge.'],
    ['en', 'I burnt my hand on the milk pan.'],
    ['hi', 'तवा पकड़ते हुए मेरा पूरा हाथ जल गया।'],
    ['hi', 'गैस की बदबू आ रही है और सिलेंडर से आवाज़ भी आ रही है।'],
    ['hi', 'meri maa ko kal raat se tez bukhar hai'],
    ['en', 'My two year old pulled the hot tea cup on herself and her arm is badly burnt.'],
    ['hi', 'शॉर्ट सर्किट से पंखे में आग लग गई और पर्दे भी जल गए'],
    ['en', 'The water supply in our area is pathetic.'],
    ['hi', 'टमाटर खरीदना भी मुश्किल है, दाम बहुत बढ़ गए हैं।'],
  ])
    assert.equal(shape(told, lang), null, told);
});
test('there is always something for a small story in all eleven languages, and the same story gets the same', () => {
  for (let i = 0; i < 300; i++)
    for (const lang of LANGS) {
      const p = sworn('story ' + i, lang);
      whole(p, lang, 'sworn');
      assert.deepEqual(p, sworn('story ' + i, lang));
      const four = anything('story ' + i, lang),
        said = LINES.map(l => four[l] || '').join(' ');
      assert.ok(four.weather && four.correction_punch && !/undefined|statement|बयान|[{}]/.test(said), said);
    }
  assert.equal(shape('गीज़र ऑन करना भूल गया और ठंडे पानी से नहाना पड़ा।', 'hi').id, 'coldbath'); // it was never on, so nothing about the bill
  assert.equal(anything('a story', 'fr'), null);
  assert.equal(written('Salt went into the tea', 'en').object, 'tea');
});
test('our jokes go only where Sarvam’s are marked under the bar', () => {
  const said = ['their setup', 'their punch'],
    theirs = { statement: { mark: 0.9, said }, expert: { mark: 0.2, said }, weather: { mark: 0.7, said: ['their weather'] } }, // no correction came
    { used, lines } = fourOf(theirs, shape('Salt went into the tea', 'en'), 0.55);
  assert.deepEqual(used, ['expert', 'correction']);
  assert.deepEqual([lines.statement_setup, lines.statement_punch, lines.weather], [...said, 'their weather']);
  assert.equal(lines.expert_punch, 'Both are white.');
  assert.deepEqual(Object.keys(lines), LINES.slice(2));
});
test('the language of typed words, Hindi in English letters too', () => {
  for (const hint of ['hi', 'en']) for (const [lang, told] of [...WORK, ...UNSEEN]) assert.equal(tongue(told, hint), lang, told);
  assert.equal(tongue('chabi fridge ke andar mili, subah se dhoond rahe the', 'hi'), 'hi');
  assert.equal(tongue('Salt went into the tea', 'hi'), 'en');
});
test('without Sarvam nothing that may hurt is printed before asking, and what is not known is asked about', () => {
  for (const [lang, told] of SERIOUS) {
    assert.notEqual(verdict(odds(told)), 'print', told);
    assert.equal(shape(told, lang), null, told);
  }
  for (const told of ['We lost our dog last week.', 'My grandmother fell in the bathroom and laughed.', 'Bruno did not finish his dinner.'])
    assert.notEqual(verdict(odds(told)), 'print', told);
  for (const told of [
    'Salt went into the tea',
    'I wore my kurta inside out to a meeting',
    'आज सुबह चाय में चीनी की जगह नमक डाल दिया।',
    'chai mein namak daal diya cheeni ki jagah',
  ])
    assert.equal(verdict(odds(told)), 'print', told);
});
test('by accident is not an accident', () => {
  assert.notEqual(verdict(odds('Papa dyed his moustache green by accident')), 'gentle');
  assert.equal(verdict(odds('Papa had an accident on the way home')), 'gentle');
});
test('a story no paper fits is quoted, whatever it looks like', () => {
  for (const [lang, told] of [
    ['en', 'my zip broke!!! right in the middle of the metro... everyone saw'],
    ['en', 'one sock'],
    ['en', 'So basically the atta became too watery and then I added flour and then it was too hard and then water again and now it is late'],
    ['hi', 'आज झोले की डंडी टूट गई और सारे टमाटर सड़क पर लुढ़कते हुए सीधे पड़ोसी के गेट तक पहुँच गए, बहुत देर तक उठाते रहे'],
  ]) {
    const p = sworn(told, lang);
    assert.ok(p.lead.length <= MOST.lead * 1.32, p.lead);
    assert.ok(!/[!?]|\.\.|undefined|function/.test(LINES.map(l => p[l]).join(' ')), told);
    assert.ok(p.lead.includes(told.split(/[!.,\s]/)[1]));
    assert.deepEqual(p, sworn(told, lang));
  }
  assert.equal(sworn('une histoire', 'fr'), null);
  // Marathi is written in the letters of Hindi, and ends a sentence like English. The subtitles quote the English, when there is one
  const p = sworn('काल चहात मीठ टाकले.', 'mr', {}, 'I put salt in the tea yesterday.');
  assert.match(p.lead, /^“काल चहात मीठ टाकले\.”/);
  assert.match(p.english.lead, /^“I put salt in the tea yesterday\.”/);
  assert.match(sworn('कल चाय में नमक डाला', 'hi').lead, /^“कल चाय में नमक डाला।”/);
  assert.match(sworn('ଚା ରେ ଲୁଣ ପକାଇଲି', 'or').lead, /^“ଚା ରେ ଲୁଣ ପକାଇଲି।”/);
  assert.match(sworn('ଚା ରେ ଲୁଣ ପକାଇଲି', 'or').english.lead, /^(These|This|It|The|A) [\x20-\x7e]+\.$/);
});
test('eight stories in one evening: no headline and no punch twice, whatever was typed', () => {
  for (const lang of LANGS)
    for (let start = 0; start < 60; start++) {
      const told = {},
        seen = new Set();
      for (let i = 0; i < 8; i++) {
        const p = i % 3 === 2 ? anything(`story ${start} ${i}`, lang, told) : sworn(`story ${start} ${i}`, lang, told);
        for (const l of ['headline', 'statement_punch', 'expert_punch', 'weather', 'correction_punch']) {
          const said = l === 'expert_punch' && p.picks.expert === 8 ? 'how many words' : p[l];
          assert.ok(!said || !seen.has(said), `${lang}: ${said}`);
          seen.add(said);
        }
        for (const [part, n] of Object.entries(p.picks)) told[part] = [...(told[part] || []), n].slice(-7);
      }
    }
  assert.ok(sworn('a story', 'en', { statement: 'nonsense', expert: [99, null] }));
});
test('a mishap with harm behind it is never printed unasked: one word nobody has checked is enough to ask', () => {
  for (const [, told] of [...HARD, ...SERIOUS]) {
    assert.notEqual(ownVerdict(told), 'print', told);
    assert.notEqual(verdict(odds(told)), 'print', told);
  }
  // a third of the harmless ones still print at once, or the question would mean nothing
  const small = [...WORK, ...UNSEEN].filter(q => q[2]);
  assert.ok(small.filter(q => ownVerdict(q[1]) === 'print').length >= small.length / 4);
});
test('the everyday jokes in nine more languages are the same jokes, in the same order', async () => {
  const { POOL } = await import('../public/paper/shapes.js');
  assert.deepEqual(Object.keys(MORE).sort(), LANGS.filter(l => l !== 'hi' && l !== 'en').sort());
  for (const [lang, parts] of Object.entries(MORE)) {
    const seen = new Set();
    for (const [part, list] of Object.entries(POOL.en)) {
      assert.equal(parts[part].length, list.length, `${lang} ${part}`);
      parts[part].forEach((joke, i) => {
        assert.equal(Array.isArray(joke) ? joke[2] : undefined, Array.isArray(list[i]) ? list[i][2] : undefined, `${lang} ${part} ${i}`);
        for (const said of [joke].flat().filter(q => typeof q === 'string')) {
          assert.ok(!seen.has(said), `${lang} twice: ${said}`);
          seen.add(said);
          assert.equal(/\{q\}/.test(said), part === 'lead', `${lang} ${part} ${i}`);
          assert.equal(/\{n\}/.test(said), part === 'expert' && i === 8 && said === joke[1], `${lang} ${part} ${i}`);
          // he stops where that language stops
          if (part !== 'headline') assert.equal(said.at(-1), /^(bn|pa|or)$/.test(lang) ? '।' : '.', `${lang} ${part} ${i}`);
        }
      });
    }
    assert.equal(new Set(COUNT[lang].split(' ')).size, 21, lang);
  }
});
