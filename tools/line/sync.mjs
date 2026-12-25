// Brings two books of guesses together: the one on this computer, with the voice notes people sent, and the live site's, with what
// they said on the page. The film is made from the first, and visitors hear the second.
//
//   node tools/line/sync.mjs https://the-site [--dry]
//
// Each guess keeps its id and the later edit wins, so it can be run as often as you like. What was taken down in one place goes from
// the other too. The owner's password comes from LINE_OWNER_PASSWORD, or the network adds it to the request as x-owner-key.
import { parseArgs } from 'node:util';
import { all, bring, dropNote, gone, sound, takeDown } from './book.mjs';

const { values: { dry }, positionals: [site] } = parseArgs({ allowPositionals: true, options: { dry: { type: 'boolean' } } });
if (!site) { console.error('Which site? See the top of this script.'); process.exit(1); }
const password = process.env.LINE_OWNER_PASSWORD, headers = { 'Content-Type': 'application/json', ...(password && { 'x-owner': encodeURIComponent(password) }) };
async function ask(path = '', body) {
  const r = await fetch(new URL('/api/line-owner' + path, site), { headers, ...(body && { method: 'POST', body: JSON.stringify(body) }) });
  if (r.status === 401) { console.error('That is not the password for this site.'); process.exit(1); }
  if (!r.ok && r.status !== 410) throw new Error(`the site said ${r.status}: ${(await r.text()).slice(0, 120)}`); return r;
}
const did = { sent: [], brought: [], changed: [], gone: [] }, step = async (what, g, work) => { did[what].push(g.id); console.log(`${what.padEnd(8)} ${g.id}   ${(g.text || '').slice(0, 60)}`); if (!dry) await work(); };
const theirs = await (await ask()).json(), there = new Map(theirs.guesses.map(g => [g.id, g])), here = new Map((await all()).map(g => [g.id, g])), when = g => g.edited || g.at;

for (const id of theirs.gone) if (here.has(id)) { await step('gone', here.get(id), async () => { await takeDown(id); await dropNote(id); }); here.delete(id); }
for (const id of await gone()) if (there.has(id)) { await step('gone', there.get(id), () => ask('', { id, do: 'remove' })); there.delete(id); }
for (const g of [...here.values()].filter(g => !g.practice)) {
  const t = there.get(g.id);
  if (!t) await step('sent', g, async () => ask('', { do: 'bring', guess: g, sound: Buffer.from(await sound(g)).toString('base64') }));
  else if (when(g) > when(t)) await step('changed', g, () => ask('', { do: 'bring', guess: g }));
  else if (when(t) > when(g)) await step('changed', t, () => bring(t));
}
for (const t of there.values()) if (!here.has(t.id) && !t.practice) await step('brought', t, async () => bring(t, await (await ask('?id=' + t.id)).arrayBuffer()));

const now = dry ? [...here.values()] : await all(), shown = now.filter(g => g.state === 'shown' && !g.practice);
console.log(`\n${dry ? 'Nothing was changed. It would have been: ' : ''}${did.sent.length} sent to the site, ${did.brought.length} brought here, ${did.changed.length} changed, ${did.gone.length} taken down.\n${shown.length} voices in ${new Set(shown.map(g => g.lang)).size} languages can be heard on the page.`);
