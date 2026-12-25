// The page: a floor, a line that draws itself, and a bowl to hold while you guess.
import { makeShape } from './shape.js';
import { COLOURS, clamp, ease, follow, makePlan, needs } from './plan.js';
import { openStage } from './stage.js';
import { openLive } from './live.js';
import { nextEnd } from './arrange.js';
import { FONT, measure } from './words.js';
import { hush as quiet, openEar } from './hush.js';
import { loudness, openMic, to16k, toWav } from '../shared/mic.js';
import { openVoice } from '../shared/voice.js';

const $ = id => document.getElementById(id), body = document.body, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const BREATH = 14, ROOM = 17, MINE = 200, TITLE = 210;                 // seconds in one bowl; floor kept free for a visitor; colour slots
const LANGUAGES = { hi: 'Hindi', en: 'English', bn: 'Bangla', gu: 'Gujarati', kn: 'Kannada', ml: 'Malayalam', mr: 'Marathi', od: 'Odia', or: 'Odia', pa: 'Punjabi', ta: 'Tamil', te: 'Telugu', ur: 'Urdu', as: 'Assamese', ne: 'Nepali', kok: 'Konkani', mai: 'Maithili', sa: 'Sanskrit', sd: 'Sindhi', ks: 'Kashmiri', doi: 'Dogri', mni: 'Manipuri', sat: 'Santali', brx: 'Bodo' };
const ASK = ['क्या बन रहा है?', 'என்ன உருவாகிறது?', 'কী তৈরি হচ্ছে?', 'What’s being made?', 'ఏం తయారవుతోంది?', 'काय बनतंय?', 'શું બની રહ્યું છે?', 'ಏನು ತಯಾರಾಗ್ತಿದೆ?', 'എന്താണ് ഉണ്ടാക്കുന്നത്?', 'ਕੀ ਬਣ ਰਿਹਾ ਹੈ?', 'କ’ଣ ତିଆରି ହେଉଛି?'];
// What this page says and asks. Anything set in window.LINE before this file loads is used instead.
const LINE = window.LINE = { voices: '/api/line-voices', guess: '/api/line-guess', asks: ASK, judged: true, hold: 'Hold and guess', again: 'Guess again', empty: ['Nobody has guessed yet.', 'Yours could be the first.'], wait: 'Listening to your guess…', kept: 'Kept. It shows here once the builder has listened.', full: 'That’s enough guesses for now. Come back in a little while.', later: ['Your voice is kept.', 'No hints are left today, but it will be heard.'], tomorrow: ['No hints are left today.', 'Please come back tomorrow.'], ready: 'Hold the bowl and say what you think it is.', ...window.LINE };
const language = lang => LANGUAGES[(lang || '').split('-')[0]] || '', wait = ms => new Promise(r => setTimeout(r, ms)), within = ms => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };
const say = (el, text, small) => { el.textContent = text || ''; if (small) { const s = document.createElement('small'); s.textContent = small; el.append(s); } };
// What happens to the visitor is also read aloud by a screen reader. The guesses going by are not.
const tell = (text, small) => { say($('said'), text, small); $('status').textContent = [text, small].filter(Boolean).join(' '); };

let stage, shape, plan, voices = [], closed = false, clock = 0, last = 0, rate = 1, slave = null, mode = 'open', dawn = .1, light = 0;
let cam = null, home = null, box = null, foot = .4, footing = 340, full = 1, press = 0, loud = 0, pulse = null, dusk = 1, high = 450;
let broom = null, skip = false, ctx = null, voice = null, mic = null, keep = true, live = null, before = [], ends = { a: 0, b: 0 }, tilt = 0, busy = false, zero = 0, began = 0, tapped = false, source = null, current = null;

// ---------- where everything is ----------
const canvas = $('floor'); let sharp = Math.min(devicePixelRatio || 1, 2), slow = 0, frames = 0;
const wide = () => innerHeight > 560 ? innerWidth >= 700 && innerWidth >= innerHeight : innerWidth >= innerHeight * 1.2;          // the same as in style.css
function measureUp() {
  const H = innerHeight, W = innerWidth; stage.paint.resize(W * sharp, H * sharp);
  const lead = $('lead').getBoundingClientRect(), ask = $('ask').getBoundingClientRect(), top = (lead.height ? lead.bottom : ask.bottom) + 10, low = H - parseFloat(getComputedStyle($('said')).bottom) - 46;
  box = wide() ? { left: .42, right: .98, top: .05, bottom: .95 } : { left: .03, right: .97, top: top / H, bottom: low / H };
  home = stage.whole(shape, box); cam ||= { ...home };
  const b = $('bowl').getBoundingClientRect(); bowl.x = (b.left + b.width / 2) * sharp; bowl.y = (b.top + b.height / 2) * sharp; bowl.r = b.width / 2 * sharp;
}
const bowl = { x: 0, y: 0, r: 0, full: 1, press: 0, loud: 0, shown: 0, ready: 1 };

// The question is written on the floor exactly where the heading stands, then in one language after another.
let titled = [], asking = 0, askAt = 0;
function rows(span) { // a long question runs over several lines; the flour follows the same breaks
  const node = span.firstChild, range = document.createRange(), out = []; let at = 0; for (const w of span.textContent.split(' ')) { range.setStart(node, at); range.setEnd(node, at + w.length); const r = range.getBoundingClientRect(), last = out.at(-1); if (last && Math.abs(last.top - r.top) < 6) { last.text += ' ' + w; last.right = r.right; } else out.push({ text: w, top: r.top, height: r.height, left: r.left, right: r.right }); at += w.length + 1; } return out;
}
async function title(text, at, stay = 7) {
  await stage.words.ready(text); const span = document.querySelector('h1 span'); titled = []; const lines = text === span.textContent ? rows(span) : [{ ...span.getBoundingClientRect().toJSON(), text }]; lines.forEach((r, i) => titled.push(write(r.text, r, at + i * .5, stay))); askAt = at + stay + .75;
}
function write(text, r, at, stay) {
  const span = document.querySelector('h1 span'), g = title.g ||= document.createElement('canvas').getContext('2d'), size = parseFloat(getComputedStyle(span).fontSize);
  g.font = `800 ${size}px ${FONT}`; const m = g.measureText('क'), y = r.top + (r.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent - m.actualBoundingBoxAscent, widest = (wide() ? innerWidth * .36 : innerWidth - 32) / (measure(text, .95, 0) * size), k = Math.min(1, widest), w = measure(text, .95, 0) * size * k;
  const x = wide() ? r.left + w / 2 : innerWidth / 2, [fx, fy] = stage.paint.toFloor(home, x * sharp, y * sharp), unit = home.span / innerWidth; stage.paint.setVoice(TITLE, '#fff6e6', 1.9);
  return stage.words.put({ text, x: fx, y: fy, em: size * k * unit, voice: TITLE, come: at, go: at + stay, loud: .95, rush: 3.2 });
}

// ---------- the line ----------
async function gather() {
  try { const r = await fetch(LINE.voices); if (!r.ok) throw 0; const j = await r.json(); closed = !!j.closed && j.voices.length > 1; LINE.found?.(j); return j.voices.map(unpack); } catch { return []; }
}
const unpack = v => ({ ...v, words: v.words.map(([text, start, end]) => ({ text, start, end })), loud: [...atob(v.loud || '')].map(c => c.charCodeAt(0) / 255) });
function fitShape(n, sum) { for (const dots of [13, 21, 29, 37, 45]) { const s = makeShape(n, { dots }); if ((s.length - ROOM) / Math.max(1, sum) >= .56) return s; } return makeShape(999); }
function lay(options) {
  const sum = voices.reduce((s, v) => s + needs(v, measure), 0); shape = closed ? makeShape(voices.length) : fitShape(voices.length, sum);
  plan = makePlan(shape, voices, { measure, close: closed, fill: (shape.length - ROOM) / shape.length, ...options }); ends = { ...plan.ends }; return plan;
}

// ---------- the camera ----------
function aim() {
  const at = (x, y, span, tilt, roll = 0) => ({ x, y, span, tilt, roll, px: wide() ? .30 : 0, py: wide() ? 0 : .10 }), close = wide() ? 11.5 : 6.6;
  if (live?.view && (mode === 'wait' || mode === 'answer')) return [live.view, 1.3];
  if (live && (mode === 'speak' || mode === 'wait')) { const a = shape.at(live.hand), b = shape.at(live.from + live.dir * Math.max(0, live.length - 2.6)); return [at((a.x + b.x) / 2, (a.y + b.y) / 2, close * 1.1, .34, tilt), 1.7]; }
  if (mode === 'ready') { const e = nextEnd(shape, ends.a, ends.b), p = shape.at(e.from + e.dir * 1.5); return [at(p.x, p.y, close * 1.35, .22), 1.5]; }
  if (mode === 'play' && current) return [current.view, 1.9];
  if (mode === 'listen') { const [x, y, r] = follow(plan, clock, .6), out = ease((clock - plan.end + .4) / 2.4); return [out > .02 ? home : at(x, y, close * 1.12, .34, r), out > .02 ? 1.0 : 3.2]; }
  if (mode === 'open' && !calm && plan.parts.length > 3) { const q = ease((clock - plan.parts[1].start + .5) / 1.6) * (1 - ease((clock - plan.parts[Math.min(8, plan.parts.length - 1)].start) / 2.6)); if (q > .01) { const [x, y, r] = follow(plan, clock, .5), n = at(x, y, close * 1.18, .30, r), m = {}; for (const k in n) m[k] = k === 'span' ? home.span * (n.span / home.span) ** q : (home[k] || 0) + (n[k] - (home[k] || 0)) * q; return [m, 3]; } }
  return [home, 1.5];
}
// The view that holds one whole stretch, words and all, in the part of the screen above the text.
function around(on, length, roll, tilt, text) {
  const c = Math.cos(roll), s = Math.sin(roll), u = [], v = [], low = wide() ? 1 : clamp(text.getBoundingClientRect().top / innerHeight, .4, .8); for (let d = 0; d <= length; d += .4) { const p = shape.at(on(d)); u.push(p.x * c + p.y * s); v.push(p.y * c - p.x * s); }
  const [a, b, e, f] = [Math.min(...u), Math.max(...u), Math.min(...v), Math.max(...v)], x = (a + b) / 2, y = (e + f) / 2, span = Math.max((b - a + 2) / (wide() ? .54 : .96), (f - e + 2.2) * innerWidth / innerHeight / (low - .04));
  return { x: x * c - y * s, y: x * s + y * c, span: clamp(span, wide() ? 10 : 5.4, home.span * .9), tilt, roll, px: wide() ? .38 : 0, py: 1 - low };
}
function move(dt) { const [to, k] = aim(), q = calm ? 1 : 1 - Math.exp(-dt * k * 2); for (const p of ['x', 'y', 'tilt', 'roll', 'px', 'py']) cam[p] += ((to[p] || 0) - cam[p]) * q; cam.span *= (to.span / cam.span) ** q; }

// ---------- one picture ----------
function frame(now) {
  requestAnimationFrame(frame); const real = Math.min(.1, (now - last) / 1000 || 0), dt = Math.min(.05, real); last = now; if (document.hidden) return;
  if (slave) clock = Math.max(clock, slave()); else clock += dt * rate;
  frames++; slow += real; if (frames === 45) { const each = slow / frames; if (each > .0215 && sharp > 1 && mode !== 'open') { sharp = Math.max(1, sharp - .34); measureUp(); } frames = 0; slow = 0; }          // a slower phone gets a slightly softer floor
  const heard = mic ? ear(mic.level(), dt) : 0;          // listens even at rest, to know how noisy the room is
  if (mode === 'speak' && live) { loud += ((source === mic ? heard : source ? source.level() : 0) - loud) * .8; live.hear(loud, clock); full = clamp(1 - (clock - began) / BREATH); if (clock - began >= BREATH) finish(); } else { loud *= .8; if (mode !== 'wait') full += (1 - full) * (1 - Math.exp(-dt * 2.2)); }
  press += ((mode === 'speak' ? 1 : 0) - press) * (1 - Math.exp(-dt * 12)); light += (1 - light) * (1 - Math.exp(-dt * 1.6)); idle(); move(dt);
  if (current?.step) current.step(); if (pulse?.step) pulse.step(dt);
  body.classList.toggle('show', mode === 'listen'); body.classList.toggle('near', cam.span < home.span * .82 || mode === 'speak' || mode === 'listen');
  Object.assign(bowl, { full, press, loud: loud * (1 + .1 * Math.sin(clock * 30)), shown: (bowl.shown || 0) + ((mode === 'listen' || closed ? 0 : light) - (bowl.shown || 0)) * .12, ready: mode === 'home' || mode === 'open' || mode === 'ready' ? 1 : 0 });
  const focus = live && mode !== 'home' ? live.view || shape.at(live.hand) : mode === 'play' && current ? { x: current.view.x, y: current.view.y } : mode === 'listen' && clock < plan.end + .3 ? shape.at(plan.hand(clock)) : null;
  const close = cam.span < home.span * .9; foot += ((wide() ? close ? .86 : 0 : $('reply').hidden ? close ? .84 : .35 : .93) - foot) * (1 - Math.exp(-dt * 3)); footing += (($('reply').hidden ? Math.min(340, innerHeight * .45) : high) - footing) * (1 - Math.exp(-dt * 3)); dusk += ((focus ? 1 : 0) - dusk) * (1 - Math.exp(-dt * 2.4)); const c = focus || { x: 0, y: 0 }; lamp.x += (c.x - lamp.x) * (1 - Math.exp(-dt * 4)); lamp.y += (c.y - lamp.y) * (1 - Math.exp(-dt * 4));
  const still = mode === 'home' && !pulse && clock > stage.words.until && Math.abs(cam.span - home.span) < .01; skip = still && !skip; if (skip) return;          // at rest, every other picture is enough
  stage.draw(clock, { cam, dawn: dawn * light, lampAt: [lamp.x, lamp.y], live, stream: !calm, pulse: pulse && [pulse.d, pulse.w, pulse.k], sweep: broom?.(clock), bowl, foot: [wide() ? -.56 : footing / innerHeight, foot] });          // darker behind the words: below, or on the left
}
const lamp = { x: 0, y: 0 };

// ---------- at rest: somebody's words climb out of the line, hang a while, and fall back ----------
let next = 0, turn = 0, told = false;
function idle() {
  if (mode === 'open' && clock > plan.end + .6) { mode = 'home'; rate = 1; next = clock + 2.5; }
  if (mode === 'home' && closed && !told) { told = true; next = clock + 7; const at = plan.parts.at(-1).on(plan.parts.at(-1).length); celebrate(at); LINE.shut?.({ stage, plan, at, calm, clock: () => clock }); }          // however the opening ended
  if (mode === 'open') { const p = plan.parts[plan.now(clock)]; if (p && p !== idle.p) { idle.p = p; caption(p.voice); } }
  if ((mode === 'home' || mode === 'open') && titled.length && clock > askAt && !calm && !navigator.connection?.saveData) { askAt = 1e9; asking = (asking + 1) % LINE.asks.length; title(LINE.asks[asking], clock + .15, 5.2); }
  if (mode !== 'home' || clock < next || !plan.parts.length || busy || LINE.hung) return;          // LINE.hung: every word is out already
  const p = plan.parts[turn++ % plan.parts.length]; next = clock + 5.4; caption(p.voice); if (calm) return; p.words.forEach((w, i) => stage.words.put({ ...w, way: 0, voice: p.i, come: clock + .1 + i * .16, go: clock + 3.7 + i * .12, from: 'line' }));
}
const caption = v => { body.classList.remove('answered'); $('reply').hidden = true; say($('said'), '“' + v.text + '”', [v.english, v.name && v.name + ',', language(v.lang)].filter(Boolean).join(v.name ? ' ' : ' · ')); };

// ---------- hearing people ----------
const buffers = new Map();
function wake() { ctx ||= new AudioContext({ latencyHint: 'interactive' }); ctx.resume(); voice ||= openVoice(ctx); return ctx; }
const sound = v => { if (!buffers.has(v.id)) buffers.set(v.id, fetch(LINE.voices + (LINE.voices.includes('?') ? '&' : '?') + 'id=' + encodeURIComponent(v.id)).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).catch(() => null)); return buffers.get(v.id); };
const heardAt = () => ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0);
function hush() { for (const s of hush.on || []) { try { s.stop(); } catch { /* it had not begun */ } } hush.on = []; voice?.stop(); }
function playAt(buf, when) { const s = ctx.createBufferSource(); s.buffer = buf; s.connect(ctx.destination); s.start(when); (hush.on ||= []).push(s); }

async function play(p) {
  if (busy) return; busy = true; hush(); wake(); hurry(); caption(p.voice); current = { view: around(d => p.on(d), p.length, p.roll * .85, .22, $('said')) }; mode = 'play';
  const buf = await sound(p.voice), at = ctx.currentTime + .25, t0 = clock + .25; busy = false; if (!current) return; if (buf) playAt(buf, at);
  plan.parts.forEach(q => stage.paint.light(q.i, q === p ? 1.35 : .42)); const far = t => p.on(p.far(p.start + t * (p.end - p.start) / p.voice.seconds)), right = [Math.cos(p.roll * .85), Math.sin(p.roll * .85)];
  if (!LINE.hung) p.words.forEach((w, i) => stage.words.put({ ...w, right, voice: p.i, come: t0 + p.voice.words[i].start, go: t0 + p.voice.seconds + .9 + i * .08, from: 'line' }));
  pulse = { d: p.from, w: .8, k: 0, step() { const t = clock - t0; this.d = far(clamp(t, 0, p.voice.seconds)); this.k = t > 0 && t < p.voice.seconds ? .5 * p.soft(t) : this.k * .9; } };
  const mine = current; current.step = () => { if (current === mine && clock > t0 + p.voice.seconds + 1.5) leave(); };
}
function leave() { hurry(); if (mode === 'listen') clock = Math.max(clock, plan.end + 2.2); hush(); current = null; pulse = null; slave = null; broom = null; if (mode !== 'home') { mode = 'home'; next = clock + 3; } plan.parts.forEach(q => stage.paint.light(q.i, 1)); say($('listen').lastElementChild, 'Listen'); $('listen').classList.remove('on'); }
// Skip what is left of the opening without a jump.
function hurry() { if (mode === 'open') { rate = 1; clock = Math.max(clock, plan.end + 2.2); mode = 'home'; next = clock + 4; } }

async function listenAll() {
  if (mode === 'listen') return leave(); if (busy || !plan.parts.length) return; busy = true; wake(); hurry(); hush(); say($('said'), 'One moment…'); const bufs = await Promise.all(voices.map(sound)); busy = false;
  forget(); const go = clock; mode = 'listen'; say($('listen').lastElementChild, 'Stop'); $('listen').classList.add('on'); say($('said'), '');
  if (closed) told = false; LINE.swept?.(go, .85); if (!calm) { broom = stage.broom(go, .85, { grains: 3600 }); while (mode === 'listen' && clock < go + .95) await wait(16); }
  if (mode !== 'listen') return; broom = null; lay({ begin: clock + .7, rate: 1, gap: .32, hold: 1.5 }); stage.show(plan, { dotted: () => -9 }); const at = ctx.currentTime + .7, zero_ = clock + .7; slave = () => zero_ + heardAt() - at;
  plan.parts.forEach((p, i) => { if (bufs[i]) playAt(bufs[i], at + p.start - zero_); }); let shown = -1; current = { step() { const k = plan.now(clock); if (k !== shown && k >= 0) { shown = k; caption(plan.parts[k].voice); } if (clock > plan.end + 4) leave(); } };
}

// ---------- guessing ----------
const started = {}, ear = openEar(); const words = text => { $('micWord').textContent = text; };
async function allow(kept) {
  keep = kept; words('Your browser is asking. Please allow the microphone.');
  try { mic = await openMic({ ctx: wake() }); } catch (e) { words(!navigator.mediaDevices?.getUserMedia ? 'This app’s own browser has no microphone. Open the page in Chrome or Safari, or send a voice note.' : e?.name === 'NotFoundError' ? 'There’s no microphone here. You can send a voice note instead.' : 'The microphone is blocked here. Allow it in your browser’s settings, or send a voice note.'); return; }
  words(''); $('agree').close('yes'); hurry(); leave(); mode = 'ready'; say($('hold'), LINE.hold); tell(LINE.ready);
}
function begin(from) {
  if (busy || mode === 'speak' || mode === 'wait') return; leave(); if (live) before.push(live); let left = shape.length - plan.drawn - before.reduce((s, l) => s + l.length, 0) - .4; if (left < 8) { forget(); left = shape.length - plan.drawn - .4; }
  source = from; const end = nextEnd(shape, ends.a, ends.b); live = openLive(stage, { ...end, room: left, colour: '#fbf1df', voice: MINE + before.length % 8, before }); { let x = 0, y = 0; for (let d = .5; d < 7; d += .8) { const q = shape.at(end.from + end.dir * d); x += q.tx * end.dir; y += q.ty * end.dir; } tilt = clamp(Math.atan2(y, x), -.5, .5); } mode = 'speak'; began = clock; full = 1; loud = 0; body.classList.add('busy'); body.classList.remove('answered'); $('reply').hidden = true; say($('said'), ''); say($('hold'), 'Let go when you’re done');
  if (from === mic) { zero = clock - .28; mic.record(); } else zero = clock; navigator.vibrate?.(12);
}
async function finish() {
  if (mode !== 'speak') return; mode = 'wait'; live.stop(clock); body.classList.remove('busy'); say($('hold'), ''); const mine = live, z = zero; let clip;
  if (source === mic) { clip = await mic.stop(); const heard = quiet(clip.loud); if (heard.filter(l => l > .16).length < 8) return nothing('I couldn’t hear you. Hold the bowl while you speak.'); mine.catchUp(heard, clock); } else clip = source.clip;
  ends[mine.dir > 0 ? 'a' : 'b'] = mine.end; tell(LINE.wait); see(mine, $('said')); await ask(clip, mine, z);
}
const see = (l, text) => { l.view = around(d => l.from + l.dir * d, l.length, tilt, .12, text); };
const forget = () => { live?.clear(); before.forEach(l => l.clear()); live = null; before = []; ends = { ...plan.ends }; };
function nothing(why) { live.clear(); if (ends[live.dir > 0 ? 'a' : 'b'] === live.end) ends[live.dir > 0 ? 'a' : 'b'] = live.from; live = before.pop() || null; mode = mic ? 'ready' : 'home'; next = clock + 4; full = 1; say($('hold'), LINE.hold); tell(why); }

// The server answers in pieces, one JSON object to a line: first the words, then whether they are right.
async function ask(clip, mine, z) {
  let heard = null, verdict = null, kept = null, hung = [], failed = '', speech = null, later = false;
  try {
    const r = await fetch(LINE.guess + (LINE.guess.includes('?') ? '&' : '?') + new URLSearchParams({ keep: keep ? 1 : 0, adult: $('adult').checked ? 1 : 0 }), { method: 'POST', headers: { 'Content-Type': clip.wav.type || 'audio/wav' }, body: clip.wav, signal: within(40000) }); if (!r.ok) { failed = r.status === 429 ? 'full' : 'lost'; throw 0; }
    const reader = r.body.pipeThrough(new TextDecoderStream()).getReader(); let rest = '';
    for (;;) {
      const { done, value } = await reader.read(); if (done) break; rest += value; const lines = rest.split('\n'); rest = lines.pop();
      for (const line of lines.filter(Boolean)) {
        const j = JSON.parse(line); if (j.error) { failed = j.error; continue; }
        if (j.heard) { heard = j.heard; if (!heard.text) { failed = 'nothing'; continue; } mode = 'answer'; tell('“' + heard.text + '”', language(heard.lang) + (j.sample ? ' · practice words' : '')); hung = await mine.say(heard.words, clock, { zero: z, right: [Math.cos(tilt), Math.sin(tilt)], colour: COLOURS[(voices.length + (ask.n = (ask.n || 0) + 1)) % COLOURS.length], stay: 9 }); }
        if (j.verdict) { verdict = j.verdict; speech = fetch('/api/line-say', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: verdict.reply, lang: heard?.lang, pass: verdict.pass }) }).catch(() => null); if (heard && verdict.english) say($('said'), '“' + heard.text + '”', verdict.english); }
        if (j.later) later = true; if (j.kept) kept = j.kept;
      }
    }
  } catch { failed ||= 'lost'; }
  if (later) { if (kept) remember({ id: kept.id, key: kept.key, text: 'Your guess, waiting for its words' }); mode = 'home'; next = clock + 12; say($('hold'), LINE.again); body.classList.remove('answered'); return tell(...(kept ? LINE.later : LINE.tomorrow)); }
  if (failed === 'nothing') return nothing('I couldn’t catch any words. One more time?');
  if (!heard || (LINE.judged && !verdict)) { mode = 'home'; next = clock + 6; say($('hold'), LINE.again); body.classList.remove('answered'); return tell(failed === 'full' ? LINE.full : 'Your stretch is drawn, but the words got lost on the way. Try once more?'); }
  if (kept) { remember({ id: kept.id, key: kept.key, text: heard.text }); say($('how'), LINE.kept); setTimeout(() => say($('how'), 'One breath, any language'), 12000); }
  if (!verdict) { await wait(3200); mine.release(hung, clock + .2); await wait(1500); if (mode === 'answer') { mode = 'home'; next = clock + 5; } return say($('hold'), LINE.again); }
  await wait(250); body.classList.add('answered'); $('reply').hidden = false; say($('hint'), verdict.reply); say($('hintEnglish'), verdict.replyEnglish || ''); see(mine, $('reply')); high = innerHeight - $('reply').getBoundingClientRect().top + 90; if (verdict.right) celebrate();
  try { const r = await speech; if (r?.ok) await voice.play(r); } catch { /* the words on the screen are enough */ }
  mine.release(hung, clock + .2); await wait(1700); if (mode === 'answer') { mode = 'home'; next = clock + 5; } say($('hold'), LINE.again);
}
function celebrate(d = live?.hand || 0) {
  if (calm) { dawn = 1; return; } let t = 0; plan.parts.forEach(q => stage.paint.light(q.i, 1.25)); pulse = { d, w: 2.6, k: 0, step(dt) { t += dt; this.d = d - t * shape.length / 3.2; this.k = 1.3 * Math.min(1, t * 2, Math.max(0, (7 - t) / 1.5)); dawn = Math.min(1, dawn + dt * .22); if (t > 7) { pulse = null; plan.parts.forEach(q => stage.paint.light(q.i, 1)); } } };
  stage.hop(d, clock, 3.2, { grains: 3600 }); navigator.vibrate?.([30, 60, 30, 60, 90]);
}

// A voice note from the phone, drawn the same way.
async function sendNote(file) {
  keep = true; wake(); words('Opening your voice note…'); let clip, levels = [];
  try {
    const b = await ctx.decodeAudioData(await file.arrayBuffer()), mono = new Float32Array(Math.min(b.length, Math.floor(b.sampleRate * 29))); for (let c = 0; c < b.numberOfChannels; c++) { const x = b.getChannelData(c); for (let i = 0; i < mono.length; i++) mono[i] += x[i] / b.numberOfChannels; }
    const top = mono.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1, even = Math.min(8, .7 / top); for (let i = 0; i < mono.length; i++) mono[i] *= even;
    const x = to16k(mono, b.sampleRate); for (let i = 0; i < x.length; i += 320) { let e = 0; const end = Math.min(i + 320, x.length); for (let j = i; j < end; j++) e += x[j] * x[j]; levels.push(loudness(Math.sqrt(e / (end - i)))); }
    clip = { wav: toWav(x, 16000), seconds: x.length / 16000 }; levels = quiet(levels);
  } catch { if (file.size > 4_300_000) return words('That file is too big. A voice note of up to 30 seconds works best.'); clip = { wav: new Blob([file], { type: /^audio\//.test(file.type) ? file.type : 'audio/ogg' }), seconds: 3 }; levels = Array.from({ length: 150 }, (_, i) => .35 + .3 * Math.abs(Math.sin(i * .31))); }
  words(''); $('agree').close('yes'); hurry(); leave(); let first = levels.findIndex(v => v > .2), t0 = null; first = Math.max(0, first - 5); const lastLoud = levels.findLastIndex(v => v > .2) + 8;
  const src = { clip, level: () => { t0 ??= clock; const i = first + Math.floor((clock - t0) / .02); if (i >= Math.min(levels.length, lastLoud) || i * .02 > BREATH) queueMicrotask(finish); return levels[Math.min(levels.length - 1, i)] || 0; } };
  begin(src); zero = clock - first * .02;
}

// ---------- your own guesses, and taking them down ----------
const mine = { get all() { try { return JSON.parse(localStorage.getItem('line-mine')) || []; } catch { return []; } }, set all(v) { try { localStorage.setItem('line-mine', JSON.stringify(v)); } catch { /* private window */ } } };
const remember = g => { mine.all = [...mine.all, g]; };
function row(text, small, label, act) { const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('small'), k = document.createElement('button'); b.textContent = text; s.textContent = small; k.type = 'button'; k.textContent = label; k.addEventListener('click', () => act(k, li)); li.append(b, k, s); return li; }
function openMore() {
  $('list').replaceChildren(...(plan.parts.length ? plan.parts.map(p => row(p.voice.text, [p.voice.english, p.voice.name, language(p.voice.lang)].filter(Boolean).join(' · '), 'Play', () => { $('more').close(); leave(); play(p); })) : [Object.assign(document.createElement('li'), { textContent: 'None yet. Yours could be the first.' })]));
  const all = mine.all; $('mine').hidden = !all.length; $('mineList').replaceChildren(...all.map(g => row(g.text, 'Kept on this page or waiting to be heard', 'Take down', async (k, li) => { k.disabled = true; k.textContent = 'Taking down…'; try { const r = await fetch(LINE.voices, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: g.id, key: g.key }) }); if (!r.ok) throw 0; mine.all = mine.all.filter(q => q.id !== g.id); li.remove(); $('mine').hidden = !mine.all.length; } catch { k.disabled = false; k.textContent = 'Try again'; } }))); $('more').showModal();
}

// ---------- hands ----------
function press_(e) { e.preventDefault(); if (tapped) { tapped = false; return finish(); } if (!mic) return; started.at = performance.now(); begin(mic); }
function lift() { if (mode !== 'speak' || source !== mic) return; if (performance.now() - started.at < 280) { tapped = true; say($('hold'), 'Tap when you’re done'); return; } finish(); }
function hands() {
  const b = $('bowl'); b.addEventListener('pointerdown', e => { if (e.button) return; try { b.setPointerCapture(e.pointerId); } catch { /* already lifted */ } press_(e); }); b.addEventListener('pointerup', lift); b.addEventListener('pointercancel', lift); b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && mic) press_(e); else if (e.repeat && mic) e.preventDefault(); }); b.addEventListener('keyup', e => { if ((e.key === ' ' || e.key === 'Enter') && mic) { e.preventDefault(); lift(); } });
  b.addEventListener('click', () => { if (!mic && mode !== 'speak' && mode !== 'wait') { wake(); $('agree').showModal(); } }); $('listen').addEventListener('click', listenAll); $('about').addEventListener('click', openMore);
  $('adult').addEventListener('change', e => { $('openMic').disabled = $('note').disabled = !e.target.checked; }); $('openMic').addEventListener('click', () => allow(true)); $('quiet').addEventListener('click', () => allow(false)); $('note').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) sendNote(f); });
  for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d) d.close(); });
  canvas.addEventListener('click', e => { if (mode === 'play') return leave(); if (mode === 'speak' || mode === 'wait' || mode === 'listen' || busy) return; const [x, y] = stage.paint.toFloor(cam, e.clientX * sharp, e.clientY * sharp), { d, away } = shape.nearest(x, y), p = away < Math.max(.5, 24 * cam.span / innerWidth) && plan.at(d); if (p && (mode !== 'open' || p.end < clock)) play(p); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'speak') finish(); });
  // The question is laid out again when the screen turns, and when a phone that slept gives the page its graphics back.
  const relay = () => { measureUp(); for (const w of titled) stage.words.release(w, clock); if (titled.length) { askAt = 1e9; setTimeout(() => title(LINE.asks[asking], clock + .1, LINE.asks.length > 1 ? 6 : 1e5), 500); } };
  let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(relay, 140); }); stage.paint.onrestored = relay;
}

async function start() {
  const got = gather(); stage = openStage(canvas, { small: Math.min(innerWidth, innerHeight) < 700 });
  if (!stage) { const { openFlat } = await import('./flat.js'); stage = openFlat(canvas); body.classList.add('flat'); }
  voices = await got; await Promise.race([Promise.all([document.fonts.load('800 40px AnekFirst', 'क्या'), stage.words.ready(LINE.asks[0] + voices.slice(0, 4).map(v => v.text).join(''))]), wait(2600)]);
  const quick = i => Math.min(3, 1.15 + i * .13); dawn = .04 + .34 * clamp(voices.length / 24); lay({ begin: 2.1, rate: quick, gap: i => Math.max(-.25, .16 - i * .05), hold: i => Math.max(.75, 1.7 - i * .09) });
  stage.show(plan, { dotted: r => r < .1 ? .35 : .75 + r * .11 }); if (closed) stage.words.hold?.(plan.parts.reduce((s, p) => s + p.words.length, 24)); body.classList.toggle('closed', closed); measureUp(); hands(); stage.ready(); $('listen').hidden = !voices.length; if (!voices.length) tell(...LINE.empty);
  if (calm) { clock = plan.end + 9; light = 1; mode = 'home'; }
  body.classList.add('on'); requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); }); title(LINE.asks[0], calm ? -9 : .55, calm || LINE.asks.length < 2 ? 1e5 : 7.5);
  window.line = { get mode() { return mode; }, get clock() { return clock; }, get plan() { return plan; }, get stage() { return stage; }, get live() { return live; }, get cam() { return cam; }, hurry, write(text) { for (const w of titled) stage.words.release(w, clock); LINE.asks = [text]; measureUp(); askAt = 1e9; title(text, clock + .35, 1e5); } };             // for looking at from the console
}
start().catch(e => { console.error(e); body.classList.remove('on'); });
