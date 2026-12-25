// Small helpers for the functions in this folder.
import { createHash, randomBytes } from 'node:crypto';
import { SarvamError, MOCK } from './_sarvam.js';

export class Refusal extends Error { constructor(status, why) { super(why); this.status = status; } }
export const json = (data, status = 200) => new Response(JSON.stringify(MOCK ? { ...data, sample: true } : data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

// export const POST = guard(async request => ...). A failure gives the visitor one short word, never Sarvam's reply.
export const guard = handler => async request => {
  try { return await handler(request); } catch (e) {
    if (e instanceof Refusal) return json({ error: e.message }, e.status);
    if (e instanceof SarvamError) return json({ error: e.status === 429 ? 'busy' : 'sarvam' }, e.status === 429 ? 429 : 502);
    console.error(e); return json({ error: 'broken' }, 500);
  }
};

// The sound a page sent as the plain request body. Vercel stops bodies at 4.5 MB; 30 seconds of 16 kHz WAV is under 1 MB.
export async function sound(request, { most = 4_400_000 } = {}) {
  const type = (request.headers.get('content-type') || '').split(';')[0];
  if (!/^audio\/|^video\/(webm|mp4|ogg)$|^application\/ogg$/.test(type)) throw new Refusal(415, 'not sound');
  if (+request.headers.get('content-length') > most) throw new Refusal(413, 'too long');
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > most) throw new Refusal(413, 'too long');
  if (bytes.byteLength < 800) throw new Refusal(422, 'too short');
  return new Blob([bytes], { type });
}

// A soft limit that protects the credits: each running copy of the site counts on its own and forgets when it stops.
// Addresses are scrambled with a word made up at start-up, and never written down.
const salt = randomBytes(16), seen = new Map();
// Without a request it counts everybody together.
export function limit(request, what, { times, minutes }) {
  const who = !request ? 'everybody' : createHash('sha256').update(salt).update(request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'here').digest('base64url').slice(0, 16);
  const key = what + ' ' + who, now = Date.now(), recent = (seen.get(key) || []).filter(t => now - t < minutes * 60000);
  if (recent.length >= times) throw new Refusal(429, 'enough for now');
  recent.push(now); seen.set(key, recent);
  if (seen.size > 5000) for (const k of seen.keys()) { seen.delete(k); if (seen.size < 4000) break; }
}

// What Vercel's network may keep for the next visitor, and how to make it forget. The free plan's store allows 10,000 reads and
// 2,000 writes a month and is shut for 30 days after that, so no visitor should cost a read that somebody else has already paid for.
export const remember = (tag, { seconds, browser = 0, stale = 0 }) => ({ 'Cache-Control': `public, max-age=${browser}, s-maxage=${seconds}${stale ? `, stale-while-revalidate=${stale}` : ''}`, 'Vercel-Cache-Tag': tag });
export async function forget(...tags) { try { await (await import('@vercel/functions')).dangerouslyDeleteByTag(tags); } catch (e) { console.error('could not clear the network:', e.message); } }
