// Puts a WhatsApp voice note into the book of guesses.
//
//   node tools/line/add-voice.mjs note.opus --adult --agreed "typed haan on WhatsApp" [--name "Asha"] [--lang ta-IN]
//   node tools/line/add-voice.mjs --list
//   node tools/line/add-voice.mjs --fix <id> --words "the right words" [--english "..."] [--name "..."]
//   node tools/line/add-voice.mjs --show <id>      --hide <id>      --remove <id>      --order <id> 3
//
// It cuts the silence off both ends, evens out the volume, asks Saaras for the words and their times, asks 105B for an
// English subtitle, and prints everything for a person to check. Nothing is shown to visitors until --show, or the
// owner's page. The note as it was sent stays in kit/notes/, which git ignores.
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { hear, MOCK } from '../../api/_sarvam.js';
import { answerBack, judge } from '../../api/line-guess.js';
import { fit } from '../../api/line-owner.js';
import { all, along, change, hush, keep, loudness, pack, read, takeDown } from './book.mjs';

const { values: o, positionals: files } = parseArgs({ allowPositionals: true, options: { adult: { type: 'boolean' }, practice: { type: 'boolean' }, shown: { type: 'boolean' }, list: { type: 'boolean' }, quiet: { type: 'boolean' }, ...Object.fromEntries(['agreed', 'name', 'lang', 'words', 'english', 'fix', 'show', 'hide', 'remove', 'order'].map(k => [k, { type: 'string' }])) } });
const stop = why => { console.error(why); process.exit(1); };
const ff = (...a) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...a], { maxBuffer: 1 << 28 });

// Where someone is really speaking: louder than a fifth of the loud part, with a little room on each side.
export function speaking(loud) {
  const top = [...loud].sort((a, b) => a - b)[Math.floor(loud.length * .95)] || 0, on = loud.map(v => v > Math.max(.10, top * .30)); let a = on.findIndex((v, i) => v && on[i + 1] && on[i + 2]), b = on.findLastIndex((v, i) => v && on[i - 1]);
  if (a < 0 || b <= a) return null; return [Math.max(0, a * .02 - .14), Math.min(loud.length * .02, b * .02 + .24)];
}
const table = g => { console.log(`\n${g.id}   ${g.state}${g.practice ? '   PRACTICE, never shown on the live site' : ''}${g.right ? '   RIGHT GUESS: keep it hidden until Tuesday' : ''}${g.fit === false ? '   LISTEN CAREFULLY: may not be fit to show' : ''}\n  ${g.text}\n  ${g.english || '(no English yet)'}\n  ${g.lang}   ${g.seconds} s   ${g.name || 'no name'}   agreed: ${g.agreed?.how}`); if (!o.quiet) console.log('  ' + g.words.map(([w, a, b]) => `${w} ${a.toFixed(2)}-${b.toFixed(2)}`).join('   ')); };

async function add(file) {
  const raw = ff('-i', file, '-vn', '-ac', '1', '-ar', '16000', '-af', 'highpass=f=70', '-f', 'f32le', '-'), pcm = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + (raw.length & ~3)));
  const peak = [...loudness(pcm, 16000)].sort((a, b) => a - b).at(-3) || 0, first = speaking(loudness(pcm, 16000)); if (!first || peak < .12) return console.error(`${file}: I can't hear anyone in this one.`);
  let [from, to] = first; if (to - from > 29) { console.log(`${file}: ${(to - from).toFixed(0)} seconds of speech. Only the first 29 are used.`); to = from + 29; } else if (to - from > 14) console.log(`${file}: ${(to - from).toFixed(0)} seconds is long for one breath. It works, but a shorter one draws better.`);
  const cut = ['-ss', from.toFixed(3), '-t', (to - from).toFixed(3), '-i', file, '-vn', '-ac', '1', '-af', 'highpass=f=70,loudnorm=I=-17:TP=-2:LRA=9,afade=t=in:d=0.03'];
  const wav = ff(...cut, '-ar', '16000', '-c:a', 'pcm_s16le', '-f', 'wav', '-'), mp3 = ff(...cut, '-ar', '44100', '-b:a', '112k', '-f', 'mp3', '-'), even = ff(...cut, '-ar', '16000', '-f', 'f32le', '-'), clean = new Float32Array(even.buffer.slice(even.byteOffset, even.byteOffset + (even.length & ~3))), loud = loudness(clean, 16000);
  const heard = o.words ? { text: o.words, lang: o.lang || 'hi-IN', words: along(o.words.trim().split(/\s+/), loud) } : await hear(new Blob([wav], { type: 'audio/wav' }), { mode: 'transcribe', ...(o.lang && { lang: o.lang }) }).then(h => ({ text: h.text, lang: h.lang, words: h.words.map(w => [w.text, w.start, w.end]) }));
  if (!heard.text) return console.error(`${file}: Saaras heard no words. Listen to it, and give them with --words.`);
  if (heard.words.length === 0) heard.words = along(heard.text.split(/\s+/), loud); const untimed = heard.words.filter(([, a, b]) => !(b > a)).length; if (untimed) heard.words = along(heard.words.map(w => w[0]), loud);
  const back = o.english !== undefined ? { english: o.english, fit: true } : await answerBack(heard.text, heard.lang, '').catch(() => ({ english: '', fit: true })), right = process.env.LINE_ANSWER && !o.practice ? (await judge(heard.text, process.env.LINE_ANSWER).catch(() => ({ right: false }))).right : false;
  const { id, key } = await keep({ sound: mp3, type: 'audio/mpeg', state: o.shown ? 'shown' : 'waiting', lang: heard.lang, text: heard.text, english: back.english, words: heard.words, seconds: +(clean.length / 16000).toFixed(2), loud: pack(hush(loud)), name: o.name || '', right, fit: back.fit, how: 'note', order: o.order ? +o.order : undefined, practice: o.practice || (MOCK && !o.words) || undefined, agreed: { public: true, adult: true, at: new Date().toISOString(), how: o.agreed } });
  if (!o.practice) { await mkdir('kit/notes', { recursive: true }); await copyFile(file, path.join('kit/notes', id + path.extname(file))); }
  table(await read(id)); if (untimed) console.log(`  ${untimed} words had no times, so all of them were laid along the sound.`); if (MOCK && !o.words) console.log('  These are NOT the real words: there is no Sarvam key here, so practice hearing answered.'); if (!o.practice && !o.quiet) console.log(`  If they ever ask, this takes it down: --remove ${id}   (their own key: ${key})`);
}

if (process.argv[1]?.endsWith('add-voice.mjs')) {
  if (o.list) { const g = await all(); g.forEach(table); const langs = new Set(g.filter(x => !x.practice).map(x => x.lang)); console.log(`\n${g.filter(x => !x.practice).length} real voices in ${langs.size} languages, ${g.filter(x => x.state === 'shown' && !x.practice).length} shown. ${g.filter(x => x.practice).length} practice.`); }
  else if (o.fix) { const g = await read(o.fix) || stop('No such guess.'), next = o.words?.trim().split(/\s+/); table(await change(g.id, { ...(next && { text: next.join(' '), words: next.length === g.words.length ? fit(next, g.words) : along(next, [...Buffer.from(g.loud, 'base64')].map(v => v / 255)) }), ...(o.english !== undefined && { english: o.english }), ...(o.name !== undefined && { name: o.name }), ...(o.lang && { lang: o.lang }) })); }
  else if (o.show || o.hide) table(await change(o.show || o.hide, { state: o.show ? 'shown' : 'waiting' }) || stop('No such guess.'));
  else if (o.remove) { const gone = await takeDown(o.remove), notes = (await readdir('kit/notes').catch(() => [])).filter(f => f.startsWith(o.remove + '.')); for (const f of notes) await rm(path.join('kit/notes', f)); console.log(gone || notes.length ? 'Taken down: the sound, the words and the original note are deleted.' : 'No such guess.'); }
  else if (o.order && files.length === 1 && !path.extname(files[0])) table(await change(o.order, { order: +files[0] }) || stop('No such guess.'));
  else { if (!files.length) stop('Which file? See the top of this script.'); if (!o.agreed || !o.adult) stop('Only with a clear yes from an adult: add --adult and --agreed "how they said yes".'); for (const f of files) await add(f); }
}
