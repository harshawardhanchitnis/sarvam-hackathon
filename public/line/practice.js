// Practice answers for the tests and for drafts. Nobody said these, and the live page never loads this file.
export const PRACTICE = [
  ['hi-IN', 'कोई नया ऐप है क्या?', 'Is it some new app?'], ['ta-IN', 'ஒரு புது கேம் தானே?', 'A new game, right?'], ['bn-IN', 'একটা রোবট বানাচ্ছেন?', 'Are you making a robot?'],
  ['en-IN', 'Something with AI, obviously', ''], ['gu-IN', 'પતંગ બનાવો છો?', 'Are you making a kite?'], ['mr-IN', 'लग्नाची वेबसाइट असेल', 'It must be a wedding website'],
  ['te-IN', 'కొత్త దుకాణం పెడుతున్నారా?', 'Are you opening a new shop?'], ['hi-IN', 'पहले खाना खा लो', 'Eat first'], ['ml-IN', 'ഒരു ഡ്രോൺ ആണോ?', 'Is it a drone?'],
  ['pa-IN', 'ਟਰੈਕਟਰ ਬਣਾ ਰਹੇ ਹੋ?', 'Are you building a tractor?'], ['kn-IN', 'ಏನೋ ಆಟ ಇರಬೇಕು', 'Must be some game'], ['od-IN', 'ଗୋଟେ ରୋବଟ୍ କି?', 'Is it a robot?'],
  ['ta-IN', 'காத்தாடி செய்றீங்களா?', 'Are you making a kite?'], ['bn-IN', 'মিষ্টির দোকান খুলছেন?', 'Opening a sweet shop?'], ['hi-IN', 'चाय बनाने वाला रोबोट?', 'A robot that makes tea?'],
  ['mr-IN', 'आधी जेवून घ्या', 'Eat something first'], ['te-IN', 'సినిమా తీస్తున్నారా?', 'Are you making a film?'], ['gu-IN', 'કોઈ નવો ધંધો?', 'Some new business?'],
  ['ta-IN', 'புது வீடு கட்றீங்களா?', 'Are you building a new house?'], ['bn-IN', 'কিছু একটা রান্না হচ্ছে', 'Something is cooking'], ['mr-IN', 'नवीन रिक्षाचं अ‍ॅप?', 'A new rickshaw app?'], ['ml-IN', 'ഒരു സിനിമയാണോ?', 'Is it a film?'],
  ['pa-IN', 'ਕੋਈ ਨਵਾਂ ਗਾਣਾ?', 'Some new song?'], ['kn-IN', 'ಹೊಸ ಅಂಗಡಿ ತೆರೀತಿದ್ದೀರಾ?', 'Opening a new shop?'], ['od-IN', 'ନୂଆ ଗୀତ ବନାଉଛନ୍ତି କି?', 'Are you making a new song?'],
];
// A made-up loudness and word times with the rhythm of speech, about 13 letters a second.
export function pretend([lang, text, english], seed = 1) {
  let s = seed * 7919 + 17; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, words = [], loud = []; let t = .06;
  for (const w of text.split(/\s+/)) { const n = [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(w)].length, sec = Math.max(.16, n * (.075 + .035 * r())), top = .55 + .45 * r(); words.push({ text: w, start: +t.toFixed(3), end: +(t + sec).toFixed(3) });
    while (loud.length * .02 < t) loud.push(.04); while (loud.length * .02 < t + sec) { const u = (loud.length * .02 - t) / sec; loud.push(+(top * (.45 + .55 * Math.abs(Math.sin(u * Math.PI * Math.max(1, n * .62) + .5))) * Math.min(1, u * 7 + .2, (1 - u) * 6 + .2)).toFixed(3)); }
    t += sec + .05 + .09 * r(); }
  loud.push(.02, 0); return { id: 'practice-' + seed, lang, text, english, words, loud, seconds: +(t + .02).toFixed(2), name: '', practice: true };
}
export const practice = n => Array.from({ length: n }, (_, i) => pretend(PRACTICE[i % PRACTICE.length], i + 1));
