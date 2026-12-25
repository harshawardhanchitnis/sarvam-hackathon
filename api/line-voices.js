// GET            the guesses visitors may see, in order
// GET ?id=...    the sound of one of them
// POST {id, key} takes your own guess down, sound and words together
// The network keeps both answers until something changes, so a thousand visitors read the store no more often than one.
import { guard, json, limit, Refusal, remember } from './_http.js';
import { MOCK } from './_sarvam.js';
import { hash, read, shown, sound, state, takeDown } from '../tools/line/book.mjs';
import { timingSafeEqual } from 'node:crypto';

export const GET = guard(async request => {
  const id = new URL(request.url).searchParams.get('id');
  if (!id) return new Response(JSON.stringify({ voices: (await shown()).filter(v => MOCK || !v.practice), closed: (await state()).closed, ...(MOCK && { sample: true }) }), { headers: { 'Content-Type': 'application/json; charset=utf-8', ...remember('line', { seconds: 300, stale: 600 }) } });
  const g = await read(id); if (!g || g.state !== 'shown') throw new Refusal(404, 'not here');
  const bytes = await sound(g); if (!bytes) throw new Refusal(404, 'not here');
  return new Response(bytes, { headers: { 'Content-Type': g.type, ...remember('voice-' + id, { seconds: 21600, browser: 60 }) } });
});
export const POST = guard(async request => {
  limit(request, 'line-down', { times: 20, minutes: 10 }); const { id, key } = await request.json().catch(() => ({})), g = await read(String(id || ''));
  if (!g) return json({ gone: true }); const a = Buffer.from(hash(key || '')), b = Buffer.from(g.key); if (a.length !== b.length || !timingSafeEqual(a, b)) throw new Refusal(403, 'not yours');
  await takeDown(g.id); return json({ gone: true });
});
