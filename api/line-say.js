// Speaks a reply written by /api/line-guess, and nothing else: the pass proves where the sentence came from.
import { guard, limit, Refusal } from './_http.js';
import { sayStream } from './_sarvam.js';
import { DAY, passes, spoken, WHO } from './line-guess.js';

const used = new Map();          // a sentence is for hearing once, and twice more if the network drops it
export const GET = () => new Response(null, { status: 204 });          // only wakes the server, while somebody is still thinking about their guess
export const POST = guard(async request => {
  limit(request, 'line-say', { times: 30, minutes: 10 });
  const ask = await request.json().catch(() => ({})), text = String(ask.text || ''), lang = spoken(ask.lang);
  if (!text || text.length > 400 || !passes(ask.pass || '', text, lang)) throw new Refusal(403, 'not ours to say'); const times = (used.get(ask.pass) || 0) + 1; if (times > 3) throw new Refusal(403, 'said already');
  limit(null, 'line-say', { times: DAY, minutes: 1440 }); used.set(ask.pass, times); if (used.size > 2000) used.delete(used.keys().next().value);
  return new Response(await sayStream(text, { lang, speaker: WHO[lang.split('-')[0]], pace: 1.02 }), { headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store' } });
});
