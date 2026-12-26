// One line of the newspaper, in the Editor's voice. Bulbul v4 Flash, streamed as raw 16-bit 24 kHz mono sound.
//
//   GET  ?paper=glasses&lang=hi&line=lead      a line of a ready-made paper. Kept by the network, so it is made once
//   GET  ?stock=greeting&lang=ta               something he always says (see WORDS)
//   POST { text, lang, pass, line }            a line paper-print has just written. The pass proves it, so nobody can
//                                              borrow the voice, or the credits, for anything else
import { sayStream, MOCK } from './_sarvam.js';
import { guard, limit, Refusal } from './_http.js';
import { passes } from './paper-print.js';
import { NEWS } from '../public/paper/news.js';
import { WORDS, LINES } from '../public/paper/words.js';

// The driest man in each language: of all the men on Sarvam's list, the one whose voice is deep and moves the least when he
// reads the same sentence, measured. Hindi moves about 6 semitones, where a lively newsreader moves 13.
export const EDITORS = {
  hi: 'mahesh_hi_documentary',
  en: 'rustom_en_suspense',
  mr: 'nilesh_mr_conversation',
  bn: 'bimal_bn_suspense',
  ta: 'senthil_ta_documentary',
  te: 'venkat_te_narration',
  kn: 'darshan_kn_customer',
  ml: 'midhun_ml_companion',
  gu: 'bhavik_gu_conversation',
  pa: 'anand_pa_conversation',
  or: 'prasanta_or_documentary',
};
export const STOCK = ['greeting', 'sorry', 'breaks', 'youWin', 'youLaughed', 'sad', 'hoho'];
export const stockText = (name, lang) => (name === 'hoho' ? `${WORDS[lang].ho} ${WORDS[lang].ho}${WORDS[lang].stop}` : WORDS[lang][name]);
export const voiceOf = (lang, line) => ({
  lang: (lang === 'or' ? 'od' : lang) + '-IN',
  speaker: EDITORS[lang],
  pace: line === 'weather' ? 1.05 : 0.88,
  pitch: -0.1,
  heat: 0.2,
});
const speak = async (text, lang, line, keep) =>
  new Response(await sayStream(text, voiceOf(lang, line)), {
    headers: {
      'Content-Type': 'application/octet-stream',
      'Cache-Control': keep && !MOCK ? 'public, max-age=86400, s-maxage=31536000' : 'no-store',
    },
  });

export const GET = guard(async request => {
  if (!new URL(request.url).search) return new Response(null, { status: 204 }); // only to wake the server, before the first line is needed
  const q = new URL(request.url).searchParams,
    lang = q.get('lang'),
    line = q.get('line'),
    stock = q.get('stock');
  if (!EDITORS[lang]) throw new Refusal(404, 'no such voice');
  const text = stock
    ? STOCK.includes(stock) && stockText(stock, lang)
    : LINES.includes(line) && NEWS.find(n => n.id === q.get('paper'))?.[lang]?.[line];
  // Only this one spelling of the address: anything added to it would be a new address to the network, and paid for again.
  if (
    !text ||
    new URL(request.url).search !== (stock ? `?stock=${stock}&lang=${lang}` : `?paper=${q.get('paper')}&lang=${lang}&line=${line}`)
  )
    throw new Refusal(404, 'no such line');
  limit(request, 'paper-stock', { times: 200, minutes: 60 }); // a whole office can share one address, and each line is made only once
  limit(null, 'paper-stock', { times: 400, minutes: 1440 }); // some requests get past the network's memory, so there is an end to it
  return speak(text, lang, line || stock, true);
});
const used = new Map(); // a pass is for hearing a line once, and once more if the network drops it
export const POST = guard(async request => {
  const { text, lang, pass: given, line } = await request.json().catch(() => ({}));
  if (typeof text !== 'string' || !EDITORS[lang] || text.length > 400) throw new Refusal(422, 'not a line');
  if (!passes(lang, text, given)) throw new Refusal(403, 'not from this paper');
  if (used.get(given) > 1) throw new Refusal(403, 'read already');
  limit(request, 'paper-say', { times: 200, minutes: 60 });
  used.set(given, (used.get(given) || 0) + 1);
  if (used.size > 4000) used.delete(used.keys().next().value);
  return speak(text, lang, line, false);
});
