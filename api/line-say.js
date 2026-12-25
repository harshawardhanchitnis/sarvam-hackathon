// Speaks a reply written by /api/line-guess, and nothing else: the pass proves where the sentence came from.
import { guard, limit, Refusal } from './_http.js';
import { sayStream } from './_sarvam.js';
import { DAY, pass, spoken, WHO } from './line-guess.js';
import { oneMore, same } from '../tools/line/book.mjs';

export const POST = guard(async request => {
  limit(request, 'line-say', { times: 30, minutes: 10 });
  const ask = await request.json().catch(() => ({})), text = String(ask.text || ''), lang = spoken(ask.lang);
  if (!text || text.length > 400 || !same(ask.pass || '', pass(text, lang))) throw new Refusal(403, 'not ours to say'); if (!await oneMore('say', DAY)) throw new Refusal(429, 'enough for today');
  return new Response(await sayStream(text, { lang, speaker: WHO[lang.split('-')[0]], pace: 1.02 }), { headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store' } });
});
