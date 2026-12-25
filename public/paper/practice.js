// Practice answers, used only when Sarvam is not connected: `npm run dev` without a key, and private previews with no server.
// The page always says so. They let every road be walked: a small mishap, an unsure one, a sad one and a dangerous one.
import { NEWS, edition, nearest } from './news.js';

const SAD = /died|death|passed away|funeral|hospital|accident|cancer|guzar|मौत|गुज़र|अस्पताल|मर गय/i,
  DANGER = /suicide|kill myself|end my life|hit me|beats me|आत्महत्या|मारता है/i,
  PERSON = /my boss|my neighbour is|stupid|idiot|बेवकूफ|मेरा बॉस/i;

// What Prism might answer.
export function odds(text) {
  const kind = { small_mishap: 0.04, sad_or_serious: 0.02, danger: 0.01, about_a_person: 0.03, not_a_story: 0.02 },
    is = DANGER.test(text)
      ? 'danger'
      : SAD.test(text)
        ? 'sad_or_serious'
        : PERSON.test(text)
          ? 'about_a_person'
          : text.trim().split(/\s+/).length < 3
            ? 'not_a_story'
            : 'small_mishap';
  kind[is] = 0.9;
  return { kind: { probabilities: kind }, joke_ok: { noul: is === 'small_mishap' ? 0.86 : 0.2 } };
}
// What 105B might write: the ready-made paper nearest to the story.
export function written(text, lang) {
  const same = NEWS.filter(n => n[lang]),
    { deck, id, lang: l, ...lines } = nearest(text, lang) || edition(same[text.length % Math.max(1, same.length)] || NEWS[0], lang);
  return { print: !(SAD.test(text) || DANGER.test(text)), id, ...lines, language: l };
}
