// The owner's page: listen to each guess, fix its words, show it or hide it, and add the voice notes that people sent.
import { openNote } from './note.js';
const $ = id => document.getElementById(id), NAMES = { hi: 'Hindi', en: 'English', bn: 'Bangla', gu: 'Gujarati', kn: 'Kannada', ml: 'Malayalam', mr: 'Marathi', od: 'Odia', pa: 'Punjabi', ta: 'Tamil', te: 'Telugu', ur: 'Urdu' };
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const tell = text => { $('word').textContent = text; };
const guesses = new Map(), cards = new Map(), player = new Audio();          // guesses and their cards, by id
let key = '', stamp = '', again = false, closed = false, playing = null, used = [0, 0];
try { key = sessionStorage.getItem('line-owner') || ''; } catch { /* private window */ }

const ask = (path = '', init = {}) => fetch('/api/line-owner' + path, { ...init, headers: { 'x-owner': encodeURIComponent(key), ...init.headers } }).catch(() => ({ ok: false, status: 0 }));

// Only the card that changed is drawn again, so words half typed in another one stay.
async function send(id, what, more = {}) {
  const r = await ask('', { method: 'POST', body: JSON.stringify({ id, do: what, ...more }) });
  if (r.ok) { const j = await r.json(); tell(''); if (j.gone) drop(id); else if (j.guess) put(j.guess); else closed = j.closed; }
  else if (id && r.status === 404) { drop(id); tell('The person who said it has taken that one down.'); }
  else tell(what === 'hear' ? { 422: 'Sarvam heard no words in that one. Please write them down.', 429: 'Sarvam’s guesses for today are used up, or paused.', 503: 'This site has no Sarvam key.' }[r.status] || 'That didn’t work. Please try again.' : r.status === 422 ? 'Please listen and write down the words first.' : 'That didn’t work. Please try again.');
  count(); return r.ok;
}
async function play(g, button) {
  if (playing === button) return player.pause();
  const r = await ask('?id=' + g.id); if (!r.ok) return tell('That sound didn’t load. Please try again.');
  player.pause(); URL.revokeObjectURL(player.src); player.src = URL.createObjectURL(await r.blob()); playing = button; button.textContent = 'Stop';
  player.onended = player.onpause = () => { button.textContent = 'Listen'; if (playing === button) playing = null; }; player.play().catch(() => { button.textContent = 'Listen'; if (playing === button) playing = null; });
}

// A list of languages. Left open, the letters decide.
const choose = (now = '') => { const s = make('select', {}, make('option', { value: '', textContent: 'From its letters' }), ...Object.entries(NAMES).map(([k, v]) => make('option', { value: k, textContent: v }))); s.value = NAMES[now.split('-')[0]] ? now.split('-')[0] : ''; return s; };
function card(g) {
  const on = g.state === 'shown', field = (label, props) => { const input = make('input', props); return [input, make('label', { textContent: label }, input)]; }, button = (textContent, className, onclick) => { const b = make('button', { type: 'button', textContent, className }); b.onclick = () => onclick(b); return b; };
  const [text, said] = field('What they said', { value: g.text, lang: g.lang }), [english, meant] = field('In English', { value: g.english || '' }), [name, who] = field('Name to show', { value: g.name || '', placeholder: 'No name' });
  const lang = choose(g.lang), words = () => ({ text: text.value, lang: lang.value, english: english.value, name: name.value }), busy = async (b, work) => { b.disabled = true; await work(); b.disabled = false; };
  const flags = [g.right && 'Right guess. Keep it hidden until Tuesday', g.fit === false && 'Listen carefully before showing this', g.practice && 'Practice, not a real guess', !g.text && 'Waiting for its words: listen and write them down below. That costs nothing', g.text && g.right == null && !g.practice && 'Nobody has checked whether this is right. If it is, keep it hidden until Tuesday'];
  const facts = [NAMES[(g.lang || '').split('-')[0]] || g.lang, g.seconds + ' seconds', new Date(g.at).toLocaleString(), 'agreed: ' + (g.agreed?.how || 'unknown')];
  // Sarvam often takes one word alone for another language. Once somebody says which it is, it can listen again
  const spend = button('', '', b => { if (b.dataset.sure) return busy(b, () => send(g.id, 'hear', { lang: lang.value, again: true })); b.dataset.sure = 1; b.textContent = 'Spend about 0.1 credit?'; setTimeout(label, 4000); });
  const label = () => { delete spend.dataset.sure; spend.hidden = !!g.text && (!lang.value || lang.value === (g.lang || '').split('-')[0]); spend.textContent = g.text ? `Have Sarvam listen again in ${NAMES[lang.value]}` : 'Ask Sarvam, for credits'; }; lang.onchange = label; label();
  return make('article', {}, ...flags.filter(Boolean).map(f => make('span', { className: 'flag', textContent: f })), make('p', { textContent: facts.filter(Boolean).join(' · ') }), said, make('label', { textContent: 'Language' }, lang), meant, who, make('div', { className: 'row' },
    button('Listen', 'listen', b => play(g, b)),
    button(on ? 'Hide it' : 'Yes, show it', on ? '' : 'yes', b => busy(b, async () => { const next = !on && cards.get(g.id).nextElementSibling; if (!on && !text.value.trim()) { text.focus(); return tell('Please write down what they said first.'); } if (await send(g.id, on ? 'hide' : 'show', words()) && !on) { go(next || $('waiting').firstElementChild); tell(next || $('waiting').firstElementChild ? 'It’s in the line. Here is the next one.' : 'It’s in the line. Nobody else is waiting.'); } })),
    button('Save the words', '', b => busy(b, () => send(g.id, 'words', words()))),
    spend,
    button('Delete', 'no', b => { if (b.dataset.sure) return busy(b, () => send(g.id, 'remove')); b.dataset.sure = 1; b.textContent = 'Delete for good?'; setTimeout(() => { delete b.dataset.sure; b.textContent = 'Delete'; }, 4000); })));
}
// Waiting ones have the newest on top. Those on the page are in the order visitors hear them.
const before = (a, b) => a.state === 'waiting' ? a.at > b.at : ((a.order ?? 0) - (b.order ?? 0) || (a.at < b.at ? -1 : 1)) < 0;
function put(g) {
  const old = cards.get(g.id), now = card(g), list = $(g.state); guesses.set(g.id, g); cards.set(g.id, now); now.dataset.id = g.id;
  if (old?.parentNode === list) old.replaceWith(now); else { old?.remove(); list.insertBefore(now, [...list.children].find(c => before(g, guesses.get(c.dataset.id))) || null); }
}
function drop(id) { cards.get(id)?.remove(); cards.delete(id); guesses.delete(id); }
function count() {
  const all = [...guesses.values()], real = all.filter(g => g.state === 'shown' && !g.practice);
  $('count').textContent = `${all.filter(g => g.state === 'waiting').length} waiting${all.some(g => !g.text) ? `, ${all.filter(g => !g.text).length} of them for their words` : ''}. ${real.length} on the page, in ${new Set(real.map(g => g.lang)).size} languages. ${used[0]} of ${used[1]} guesses used.`;
  $('lineSays').textContent = closed ? 'The line is closed. Nobody can guess any more.' : 'The line is open, and people can still guess.'; $('lineDo').textContent = closed ? 'Open it again' : 'Close the line'; delete $('lineDo').dataset.sure;
}

// The first time it asks for everything, and after that only for what it hasn't got: the free plan counts every guess that is read.
async function load() {
  const first = !stamp, r = await ask(first ? '' : `?have=${[...guesses.keys()]}${again ? '' : '&since=' + encodeURIComponent(stamp)}`);
  if (!r.ok) { if (first || r.status === 401) { $('door').hidden = false; $('lists').hidden = true; } return tell({ 401: 'That’s not the password.', 429: 'Too many tries. Wait ten minutes.', 503: 'No password has been set for this site yet.' }[r.status] || 'Something went wrong. Try again.'); }
  try { sessionStorage.setItem('line-owner', key); } catch { /* private window */ } const j = await r.json(); tell(''); if (j.same) return;
  again = first || stamp !== j.stamp; stamp = j.stamp; closed = j.closed; used = j.used;          // a guess is counted a few seconds before it is kept, so after a new one it looks once more
  for (const id of guesses.keys()) if (!j.ids.includes(id)) drop(id); j.guesses.forEach(put); $('door').hidden = true; $('lists').hidden = false; count();
}
$('door').onsubmit = e => { e.preventDefault(); key = $('pass').value; stamp = ''; load(); }; if (key) load();
// Voice notes from WhatsApp, several at once. Each is cut here and then waits like any other guess. Nobody is asked for its words unless the box is ticked.
const base64 = blob => new Promise((yes, no) => { const r = new FileReader(); r.onload = () => yes(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
$('note').onsubmit = async e => {
  e.preventDefault(); const b = $('note').querySelector('button'), files = [...$('noteFile').files], lost = [], added = []; b.disabled = true; tell('');
  for (const [i, file] of files.entries()) { b.textContent = files.length > 1 ? `Adding ${i + 1} of ${files.length}…` : 'Adding it…'; let why = '';
    try {
      const { sound, type } = await openNote(file), r = await ask('', { method: 'POST', body: JSON.stringify({ do: 'note', sound: await base64(sound), type, agreed: $('noteYes').value, adult: $('noteAdult').checked, hear: $('noteHear').checked }) });
      if (r.ok) { const { guess } = await r.json(); put(guess); added.push(guess.id); count(); } else why = { 413: 'is too big, up to 30 seconds works best', 429: 'found no room: the free plan is full' }[r.status] || 'wasn’t added, please try it again';
    } catch (x) { why = x.message === 'silent' ? 'has nobody speaking in it' : 'didn’t open'; }
    if (why) lost.push(`${file.name} ${why}.`); }
  b.disabled = false; b.textContent = 'Add'; if (added.length) { $('note').reset(); $('add').open = false; go(cards.get(added.at(-1))); }
  tell([added.length && `${added.length} added. Listen, write down the words, and show it.`, ...lost].filter(Boolean).join(' '));
};
// One card after the other: when one is shown, the next that waits comes up and plays, so five notes are five times the words and one tap.
function go(card) { document.querySelector('.now')?.classList.remove('now'); if (!card) return; card.classList.add('now'); card.scrollIntoView({ block: 'center' }); const listen = card.querySelector('.listen'); if (listen) play(guesses.get(card.dataset.id), listen); }
$('lineDo').onclick = e => { const b = e.currentTarget; if (closed || b.dataset.sure) return send('', closed ? 'open' : 'close'); b.dataset.sure = 1; b.textContent = 'Close it for everyone?'; };
const look = () => { if (stamp && !document.hidden) load(); }; setInterval(look, 60000); document.addEventListener('visibilitychange', look);
