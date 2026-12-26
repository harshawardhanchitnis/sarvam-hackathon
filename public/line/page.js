// The page: a doorstep before sunrise, a line that draws itself, and a bowl to hold while you guess.
import { fitShape, makeShape } from './shape.js';
import { clamp, ease, makePlan, needs } from './plan.js';
import { openStage, sparrow } from './stage.js';
import { openLive } from './live.js';
import { nextEnd } from './arrange.js';
import { FONT, measure } from './words.js';
import { linear } from './powder.js';
import { hush as quiet, openEar } from './hush.js';
import { pace, report } from './report.js';
import { loudness, openMic, to16k, toWav } from '../shared/mic.js';
import { openVoice } from '../shared/voice.js';
import { desk } from '../shared/clips.js';
import { melody, openDoorstep } from '../shared/doorstep.js';

const $ = id => document.getElementById(id), body = document.body, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const BREATH = 14, ROOM = 17, MINE = 200, TITLE = 210;                 // seconds in one bowl; floor kept free for a visitor; colour slots
const LANGUAGES = { hi: 'Hindi', en: 'English', bn: 'Bangla', gu: 'Gujarati', kn: 'Kannada', ml: 'Malayalam', mr: 'Marathi', od: 'Odia', or: 'Odia', pa: 'Punjabi', ta: 'Tamil', te: 'Telugu', ur: 'Urdu', as: 'Assamese', ne: 'Nepali', kok: 'Konkani', mai: 'Maithili', sa: 'Sanskrit', sd: 'Sindhi', ks: 'Kashmiri', doi: 'Dogri', mni: 'Manipuri', sat: 'Santali', brx: 'Bodo' };
// Every one of the eleven that Bulbul can answer in, by the name it has at home
const TONGUES = { hi: 'हिन्दी', en: 'English', bn: 'বাংলা', mr: 'मराठी', te: 'తెలుగు', ta: 'தமிழ்', gu: 'ગુજરાતી', kn: 'ಕನ್ನಡ', od: 'ଓଡ଼ିଆ', ml: 'മലയാളം', pa: 'ਪੰਜਾਬੀ' };
const ASK = ['क्या बन रहा है?', 'என்ன உருவாகிறது?', 'কী তৈরি হচ্ছে?', 'What’s being made?', 'ఏం తయారవుతోంది?', 'काय बनतंय?', 'શું બની રહ્યું છે?', 'ಏನು ತಯಾರಾಗ್ತಿದೆ?', 'എന്താണ് ഉണ്ടാക്കുന്നത്?', 'ਕੀ ਬਣ ਰਿਹਾ ਹੈ?', 'କ’ଣ ତିଆରି ହେଉଛି?'];
// What this page says and asks. Anything set in window.LINE before this file loads is used instead.
const LINE = window.LINE = { voices: '/api/line-voices', guess: '/api/line-guess', asks: ASK, judged: true, hold: 'Hold and guess', again: 'Guess again', empty: ['Nobody has guessed yet.', 'Yours could be the first.'], wait: 'Listening to your guess…', kept: 'Shown once the builder has listened.', full: 'That’s enough guesses for now. Come back in a little while.', later: ['Your guess is kept.', 'A person will listen to it and write down the words.', 'The answer comes on Tuesday.'], tomorrow: ['There are no hints right now.', 'This guess wasn’t kept, but the answer comes on Tuesday.'], missing: ['The other guesses can’t be shown right now.', 'You can still add yours.'], slow: ['The other guesses are on their way.', 'You can already add yours.'], ready: 'Hold the bowl and say “I\u00a0think\u00a0it’s…” in your own language.', ...window.LINE };
const language = lang => LANGUAGES[(lang || '').split('-')[0]] || '', wait = ms => new Promise(r => setTimeout(r, ms)), within = ms => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };
const say = (el, text, small) => { el.textContent = text || ''; el.dataset.long = Math.floor((text || '').length / 22); if (small) { const s = document.createElement('small'); s.textContent = small; el.append(s); } };
// What happens to the visitor is also read aloud by a screen reader. The guesses going by are not.
const tell = (text, small) => { say($('said'), text, small); $('status').textContent = [text, small].filter(Boolean).join(' '); };

let stage, shape, plan, voices = [], closed = false, clock = 0, last = 0, slave = null, mode = 'open', light = 0, day = 0, sunrise = false;
let cam = null, home = null, plain = null, rest = 0, ledge = 0, full = 1, press = 0, loud = 0, pulse = null, diya = null;
let broom = null, stopping = false, skip = false, ctx = null, voice = null, mic = null, keep = true, live = null, before = [], ends = { a: 0, b: 0 }, tilt = 0, busy = false, zero = 0, began = 0, tapped = false, source = null, current = null;

// ---------- where everything is ----------
// The visitor sits on the step. The bowls and all the words to read lie on its stone: below on a phone, on the left of a
// wide screen. The ground with the drawing is on the far side of its edge, so nothing drawn can run through the words.
let canvas = $('floor'), sharp = Math.min(devicePixelRatio || 1, 2), slow = 0, frames = 0;
const wide = () => innerHeight > 560 ? innerWidth >= 700 && innerWidth >= innerHeight : innerWidth >= innerHeight * 1.2;          // the same as in style.css
const flour = { full: 1, press: 0, loud: 0, shown: 0, ready: 1 }, cups = { listen: { heap: linear('#d98c0c'), sign: 1, shown: 0, press: 0 }, about: { heap: linear('#b01350'), sign: 3, shown: 0, press: 0 } }, bowls = [flour, cups.listen, cups.about];
function put(bowl, el) { const b = el.getBoundingClientRect(); bowl.gone = !b.width || getComputedStyle(el).visibility === 'hidden'; bowl.x = (b.left + b.width / 2) * sharp; bowl.y = (b.top + b.height / 2) * sharp; bowl.r = b.width / 2 * sharp; }
function measureUp() {
  const H = innerHeight, W = innerWidth, said = getComputedStyle($('said')), text = parseFloat(said.minHeight) || 0; stage.paint.resize(W * sharp, H * sharp);
  const form = $('start'), top = form?.getBoundingClientRect(); rest = wide() ? W * .42 : top?.height ? top.top - 26 : H - parseFloat(said.bottom) - text - Math.max(18, text * .46); ledge ||= rest;
  home = stage.whole(shape, wide() ? { left: .455, right: .985, top: .045, bottom: .955 } : { left: .03, right: .97, top: ($('ask').getBoundingClientRect().bottom + 12) / H, bottom: (rest - 12) / H }); home.tilt = .15; for (const p of plan.parts) p.view = null; home.top = ($('ask').getBoundingClientRect().bottom + 12) / H; plain = { ...home, tilt: 0 }; cam ||= { ...home };
  diya = { ...shape.lamp, on: diya?.on || 0 };
  put(flour, $('bowl')); for (const k in cups) put(cups[k], $(k).querySelector('i'));
}
// Where the step ends now, in CSS pixels. It comes up a little when there is more to read on it.
function edge() { if (wide()) return rest; const el = $('reply').hidden ? $('said') : $('reply'); return el.textContent ? Math.min(rest, el.getBoundingClientRect().top - 24) : rest; }

// The question is written in flour exactly where the heading stands, in one language after another.
let titled = [], asking = 0, askAt = 1e9, gone = false; const once = () => calm || LINE.asks.length < 2 || navigator.connection?.saveData;
function rows(span) { // a long question runs over several lines; the flour follows the same breaks
  const node = span.firstChild, range = document.createRange(), out = []; let at = 0; for (const w of span.textContent.split(' ')) { range.setStart(node, at); range.setEnd(node, at + w.length); const r = range.getBoundingClientRect(), last = out.at(-1); if (last && Math.abs(last.top - r.top) < 6) { last.text += ' ' + w; last.right = r.right; } else out.push({ text: w, top: r.top, height: r.height, left: r.left, right: r.right }); at += w.length + 1; } return out;
}
async function title(at) {
  const text = LINE.asks[asking], stay = once() ? 1e5 : asking ? 5.2 : 7.5; askAt = 1e9; await stage.words.ready(text); if (gone) return; at = Math.max(at, clock); for (const w of titled) if (w.go > clock) stage.words.release(w, clock);
  const span = document.querySelector('h1 span'), lines = text === span.textContent ? rows(span) : [{ ...span.getBoundingClientRect().toJSON(), text }]; titled = lines.map((r, i) => write(r.text, r, at + i * .5, stay)); askAt = at + stay + .75;
}
function write(text, r, at, stay) {
  const span = document.querySelector('h1 span'), g = title.g ||= document.createElement('canvas').getContext('2d'), size = parseFloat(getComputedStyle(span).fontSize);
  g.font = `800 ${size}px ${FONT}`; const m = g.measureText('क'), y = r.top + (r.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent - m.actualBoundingBoxAscent, widest = (wide() ? innerWidth * .34 : innerWidth - 32) / (measure(text, .95, 0) * size), k = Math.min(1, widest), w = measure(text, .95, 0) * size * k;
  const x = wide() ? r.left + w / 2 : innerWidth / 2, [fx, fy] = stage.paint.toFloor(plain, x * sharp, y * sharp), unit = home.span / innerWidth; stage.paint.setVoice(TITLE, '#fff6e6', 1.9);
  return stage.words.put({ text, x: fx, y: fy, em: size * k * unit, voice: TITLE, come: at, go: at + stay, loud: .95, rush: 3.2 });
}
// On a phone the question lies where the camera will go. So the wind takes it when the camera leaves, and it is poured again afterwards.
function away(on) {
  if (on === gone) return; gone = on; body.classList.toggle('near', on); if (!on) { askAt = clock + .5; return; }
  for (const w of titled) if (w.go > clock) stage.words.release(w, clock); titled = []; askAt = 1e9;
}

// ---------- the line ----------
async function gather() {
  try { const r = await fetch(LINE.voices, { signal: within(15000) }); if (!r.ok) throw 0; const j = await r.json(); closed = !!j.closed && j.voices.length > 1; LINE.found?.(j); return j.voices.map(unpack); } catch { LINE.empty = LINE.missing; return []; }
}
const unpack = v => ({ ...v, words: v.words.map(([text, start, end]) => ({ text, start, end })), loud: [...atob(v.loud || '')].map(c => c.charCodeAt(0) / 255) });
function lay(options) {
  const sum = voices.reduce((s, v) => s + needs(v, measure), 0); shape = closed ? makeShape(voices.length) : fitShape(voices.length, s => (s.length - ROOM) / Math.max(1, sum) >= .56);
  plan = makePlan(shape, voices, { measure, close: closed, fill: (shape.length - ROOM) / shape.length, was: plan, ...options }); ends = { ...plan.ends }; return plan;
}
// Many hands: everybody's stretch is poured at the same moment, and all of them join up into one line.
function pour(begin, seconds = 1.9) { const n = Math.max(1, voices.length); lay({ starts: voices.map((_, i) => begin + .8 * i / n), rate: i => voices[i].seconds / seconds, plain: true }); stage.show(plan, { mute: true, dotted: () => -9 }); mode = 'open'; }          // plain: the words are worked out when they're needed
// When somebody stops listening half way, the rest is poured at once by many hands.
function hasten() {
  const now = clock, was = plan.parts, left = was.filter(p => p.start > now).length; if (!left && was.at(-1)?.end < now) return; let k = 0; const starts = was.map(p => p.start <= now ? p.start : now + .1 + .6 * k++ / Math.max(1, left)), quick = was.map(p => p.start > now);
  lay({ starts, rate: i => quick[i] ? voices[i].seconds / 1.5 : 1, plain: true }); stage.show(plan, { mute: true, now, dotted: () => -9 });
}
// How much of the whole line is on the ground, 0 to 1. The day comes up with it.
function grown() { let s = live ? live.length : 0; for (const l of before) s += l.length; for (const p of plan.parts) s += p.length * clamp((clock - p.start) / (p.end - p.start)); return s / shape.length; }

// ---------- the camera ----------
function aim() {
  const px = wide() ? ledge / innerWidth : 0, py = wide() ? 0 : 1 - ledge / innerHeight, at = (x, y, span, tilt, roll = 0) => ({ x, y, span, tilt, roll, px, py }), close = wide() ? 12.5 : 6.6;
  if (live?.view && (mode === 'wait' || mode === 'answer')) return [live.view, 1.3];
  if (live && (mode === 'speak' || mode === 'wait')) { const a = shape.at(live.hand), b = shape.at(live.from + live.dir * Math.max(0, live.length - 2.6)); return [at((a.x + b.x) / 2, (a.y + b.y) / 2, close * 1.1, .34, tilt), 1.7]; }
  if (mode === 'ready') { const e = nextEnd(shape, ends.a, ends.b), p = shape.at(e.from + e.dir * 1.5); return [at(p.x, p.y, Math.min(close * 1.5, home.span * .8), .24), 1.3]; }
  if (mode === 'play' && current) return [current.view, 1.9];
  if (mode === 'listen' && !broom) { const p = plan.parts[Math.max(0, plan.now(clock + .4))]; if (clock > plan.end + .5) return [home, 1.0]; return [p.view ||= around(d => p.on(d), p.length, p.roll, .26, p.words), 1.5]; }
  return [whole(), 1.5];
}
// The whole drawing. While there is much to read on the step, it makes itself a little smaller.
function whole() { const up = wide() ? 0 : rest - edge(); return up < 6 ? home : { ...stage.whole(shape, { left: .03, right: .97, top: home.top, bottom: (rest - up - 12) / innerHeight }), tilt: home.tilt }; }
// Everything that belongs to one stretch, as spots on the ground: the line itself, and the corners of its words.
function spots(on, length, words = []) {
  const out = []; for (let d = 0; d <= length; d += .4) { const p = shape.at(on(d)); out.push([p.x, p.y]); } for (const w of words) { const [hx, hy] = w.leaf?.right || [w.tx, w.ty]; for (const k of [-.5, .5]) for (const h of [-.2, .7]) out.push([w.x + hx * k * w.wide - hy * h * w.em, w.y + hy * k * w.wide + hx * h * w.em]); } return out;
}
// The view that holds one whole stretch, words and all, on the part of the ground that can be seen.
function around(on, length, roll, tilt, words = []) {
  const c = Math.cos(roll), s = Math.sin(roll), all = spots(on, length, words), u = all.map(([x, y]) => x * c + y * s), v = all.map(([x, y]) => y * c - x * s), low = wide() ? 1 : clamp(edge() / innerHeight, .35, .8), room = wide() ? 1 - rest / innerWidth : 1;
  const [a, b, e, f] = [Math.min(...u), Math.max(...u), Math.min(...v), Math.max(...v)], x = (a + b) / 2, y = (e + f) / 2, span = Math.max((b - a + 1.3) / (room * .95), (f - e + 2.4) * innerWidth / innerHeight / (low - .05));
  return { x: x * c - y * s, y: x * s + y * c, span: clamp(span, wide() ? 10 : 5.4, home.span * .96), tilt, roll, px: wide() ? rest / innerWidth : 0, py: 1 - low };
}
// A spring that never swings past its goal: every move starts as gently as it ends, also when it is sent somewhere else on the way.
const drift = {};
function spring(name, at, goal, k, dt) { if (calm) return goal; const fade = Math.exp(-k * dt), off = at - goal, was = drift[name] || 0, push = was + k * off; drift[name] = (was - k * push * dt) * fade; return goal + (off + push * dt) * fade; }
function move(dt) { const [to, k] = aim(); for (const p of ['x', 'y', 'tilt', 'roll', 'px', 'py']) cam[p] = spring(p, cam[p], to[p] || 0, 3.7 * k, dt); cam.span = Math.exp(spring('span', Math.log(cam.span), Math.log(to.span), 3.7 * k, dt)); }

// ---------- one picture ----------
const near = (dt, k) => 1 - Math.exp(-dt * k), lamp = { x: 0, y: 0 };
const facts = { first: 0, guess: {}, canvas, get sharp() { return sharp; }, get dots() { return shape?.size; }, get voices() { return voices.length; }, get gl() { return stage?.paint.gl; }, get ctx() { return ctx; }, get mic() { return mic; } }, PARTS = { open: 'arrival', listen: 'listening', play: 'listening', ready: 'a guess', speak: 'a guess', wait: 'a guess', answer: 'a guess' };          // for report.js
function frame(now) {
  requestAnimationFrame(frame); if (!document.hidden) pace(PARTS[mode] || (closed ? 'closed line' : 'at rest'), (now - last) / 1000); const real = Math.min(.1, (now - last) / 1000 || 0); last = now; if (document.hidden) return; step(Math.min(.05, real));
  if (clock > .9) { frames++; slow += real; } if (frames === 20) { const each = slow / frames, least = Math.min(1, devicePixelRatio || 1); if (each > .0215 && sharp > least) { sharp = Math.max(least, sharp * Math.sqrt(.015 / each)); measureUp(); } frames = 0; slow = 0; }          // a slower phone gets a slightly softer picture, and goes straight to the right one
  const still = mode === 'home' && !pulse && clock > stage.words.until && Math.abs(cam.span - home.span) < .01; skip = still && !skip; if (!skip) paintNow();          // at rest, every other picture is enough
}
function paintNow() {
  stage.draw(clock, { growing: mode === 'speak' || clock < plan.end + 1, cam, own: plain, dawn: day, lampAt: [lamp.x, lamp.y], live, stream: !calm, pulse: pulse && [pulse.d, pulse.w, pulse.k], sweep: broom?.(clock), bowls, ledge: { way: wide() ? [-1, 0] : [0, 1], at: (wide() ? -ledge : ledge) * sharp, unit: 2 / (flour.r || 56 * sharp) }, diya, bird: calm ? null : sparrow(clock - flies) });
}
// Everything that moves, a little further on.
let flies = 1e9;                                                       // when the next sparrow sets out. They come once there is sun enough for a shadow
function step(dt) {
  if (day > .5 && (flies > 1e8 || clock - flies > 3)) flies = clock + (flies > 1e8 ? 2 : 14 + 16 * Math.random());
  if (slave) clock = Math.max(clock, slave()); else clock += dt;
  const heard = mic ? ear(mic.level(), dt) : 0;          // listens even at rest, to know how noisy the room is
  if (mode === 'speak' && live) { loud += ((source === mic ? heard : source ? source.level() : 0) - loud) * .8; live.hear(loud, clock); full = clamp(1 - (clock - began) / BREATH); if (clock - began >= BREATH) finish(); } else { loud *= .8; if (mode !== 'wait') full += (1 - full) * near(dt, 2.2); }
  press += ((mode === 'speak' ? 1 : 0) - press) * near(dt, 12); light += (1 - light) * near(dt, 1.6); day += ((sunrise ? 1 : .05 + (closed ? .8 : .62) * grown() ** 1.25) - day) * near(dt, sunrise ? .5 : 1.4); ledge = spring('ledge', ledge, edge(), 12, dt); diya.on = calm ? 1 : ease((clock - .15) / .7); idle(); move(dt); ring();
  if (current?.step) current.step(); if (pulse?.step) pulse.step(dt);
  body.classList.toggle('show', mode === 'listen'); { const h = whole(); away(!wide() && (mode === 'speak' || mode === 'listen' || Math.abs(Math.log(cam.span / h.span)) + Math.hypot(cam.x - h.x, cam.y - h.y) / h.span > (gone ? .05 : .16))); }
  Object.assign(flour, { full, press, loud: loud * (1 + .1 * Math.sin(clock * 30)), shown: flour.shown + ((mode === 'listen' || closed || flour.gone ? 0 : light) - flour.shown) * near(dt, 7), ready: mode === 'home' || mode === 'open' || mode === 'ready' ? 1 : 0 });
  cups.listen.sign = mode === 'listen' ? 2 : 1; for (const k in cups) { const c = cups[k], el = $(k); c.shown += ((el.hidden || c.gone ? 0 : light) - c.shown) * near(dt, 7); c.press += ((el.matches(':active') ? 1 : 0) - c.press) * near(dt, 18); }
  const focus = live && mode !== 'home' ? live.view || shape.at(live.hand) : mode === 'play' && current ? current.view : mode === 'listen' && clock < plan.end + .3 ? shape.at(plan.hand(clock)) : { x: 0, y: 0 }; lamp.x += (focus.x - lamp.x) * near(dt, 4); lamp.y += (focus.y - lamp.y) * near(dt, 4);
}

// ---------- at rest: somebody's words climb out of the line, hang a while, and fall back ----------
let next = 0, turn = 0, told = false;
function idle() {
  if (mode === 'open' && clock > plan.end + .9) { mode = 'home'; next = clock + .4; }
  if (mode === 'home' && closed && !told && clock > plan.end) { told = true; next = clock + 7; door?.join(); const at = plan.parts.at(-1).on(plan.parts.at(-1).length); celebrate(at); LINE.shut?.({ stage, plan, at, calm, clock: () => clock }); }          // however the opening ended
  if ((mode === 'home' || mode === 'open') && !gone && clock > askAt) { if (titled.length) asking = (asking + 1) % LINE.asks.length; title(clock + .15); }
  if (mode !== 'home' || clock < next || !plan.parts.length || busy || LINE.hung || clock < (LINE.calm || 0)) return;          // LINE.hung: every word is out already. LINE.calm: until when nothing should stir
  const p = plan.parts[turn++ % plan.parts.length]; next = clock + 5.4; caption(p.voice); if (calm) return; const said = p.level(); stage.tint(p.i, said, clock); said.forEach((w, i) => stage.words.put({ ...w, voice: p.i, come: clock + .1 + i * .16, go: clock + 3.7 + i * .12, from: 'line' }));
}
// Everybody's words but the question fall back into the line, so that the next ones never hang across them.
const lull = () => { for (const w of stage.words.live) if (w && w.voice < TITLE && w.go > clock) w.come > clock ? stage.words.drop(w) : stage.words.release(w, clock); };
const caption = v => { body.classList.remove('answered'); $('reply').hidden = true; say($('said'), '“' + v.text + '”', [v.english, v.name && v.name + ',', language(v.lang)].filter(Boolean).join(v.name ? ' ' : ' · ')); };

// ---------- hearing people ----------
// Nothing sounds before the first tap on something that speaks. From then on the morning is there, and flour, words, colours and
// voices each have their sound (see ../shared/doorstep.js). How loud each of them is stands there too.
let door = null, out = null, silent = false, recording = false, still = false, bloom = 0, rang = 0, drops = []; try { silent = localStorage.getItem('line-silent') === '1'; } catch { /* private window */ }
function wake() {
  ctx ||= new AudioContext({ latencyHint: 'interactive' }); ctx.resume(); if (door) return ctx;
  out = desk(ctx); voice = openVoice(ctx, out); door = openDoorstep(ctx, out); still = silent; door.still(still); door.load(); door.dawn(true); shows(); return ctx;
}
const shows = () => { const on = !!door && !silent, b = $('sound'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); say(b.lastElementChild, on ? 'Sound on' : 'Sound off'); };
function sounds() { silent = !!door && !silent; wake(); try { localStorage.setItem('line-silent', silent ? 1 : 0); } catch { /* private window */ } shows(); }
const side = x => clamp(x / shape.half * .6, -.6, .6);
function ring() { // what can be heard of what is going on now
  if (!door) return; const quiet_ = silent || recording || mode === 'ready' || mode === 'speak' && source === mic; if (quiet_ !== still) { still = quiet_; door.still(still); }          // silence before the microphone listens, or it hears us
  const pouring = plan.parts.filter(p => p.start <= clock && clock < p.end), p = pouring[0]; door.pour(mode === 'listen' ? p ? .45 * p.soft((clock - p.start) / (p.end - p.start) * p.voice.seconds) : 0 : mode === 'speak' ? .8 * loud : Math.min(.8, pouring.length * .2));
  if (bloom > stage.blooms.length) bloom = 0; while (bloom < stage.blooms.length && stage.blooms[bloom].t <= clock) { const b = stage.blooms[bloom++]; if (clock - rang > .09 && clock - b.t < .4) { rang = clock; door.loop(side(b.x)); } }
  while (drops.length && drops[0].t <= clock) { const d = drops.shift(); if (clock - d.t < .3) door.land(side(d.x)); }
}
const buffers = new Map();
const sound = v => { if (!buffers.has(v.id)) buffers.set(v.id, fetch(LINE.voices + (LINE.voices.includes('?') ? '&' : '?') + 'id=' + encodeURIComponent(v.id)).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).catch(() => null)); return buffers.get(v.id); };
const heardAt = () => ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0);
function hush() { for (const s of hush.on || []) { try { s.stop(); } catch { /* it had not begun */ } } hush.on = []; voice?.stop(); }
function playAt(buf, when) { const s = ctx.createBufferSource(); s.buffer = buf; s.connect(out); s.start(when); (hush.on ||= []).push(s); }

async function play(p) {
  if (busy) return; busy = true; hush(); wake(); hurry(); lull(); caption(p.voice); const said = p.level(p.roll * .85); current = { view: around(d => p.on(d), p.length, p.roll * .85, .22, said) }; mode = 'play'; stage.tint(p.i, said, clock);
  const buf = await sound(p.voice), at = ctx.currentTime + .25, t0 = clock + .25; busy = false; if (!current) return; if (buf) { playAt(buf, at); door.sing(melody(buf, p.voice.words, p.i), at); } drops = said.map((w, i) => ({ t: t0 + p.voice.words[i].start, x: w.x }));
  plan.parts.forEach(q => stage.paint.light(q.i, q === p ? 1.3 : .6)); const far = t => p.on(p.far(p.start + t * (p.end - p.start) / p.voice.seconds));
  if (!LINE.hung) said.forEach((w, i) => stage.words.put({ ...w, voice: p.i, come: t0 + p.voice.words[i].start, go: t0 + p.voice.seconds + .9 + i * .08, from: 'line' }));
  pulse = { d: p.from, w: .8, k: 0, step() { const t = clock - t0; this.d = far(clamp(t, 0, p.voice.seconds)); this.k = t > 0 && t < p.voice.seconds ? .5 * p.soft(t) : this.k * .9; } };
  const mine = current; current.step = () => { if (current === mine && clock > t0 + p.voice.seconds + 1.5) leave(); };
}
function leave() {
  hush(); lull(); drops = []; current = null; pulse = null; slave = null; if (mode === 'listen') { if (broom) { stopping = true; return; } hasten(); } if (mode !== 'home') { mode = 'home'; next = Math.max(clock, plan.end) + 3; }
  plan.parts.forEach(q => stage.paint.light(q.i, 1)); say($('listen').lastElementChild, 'Listen'); $('listen').classList.remove('on');
}
const hurry = () => { if (mode === 'open') { mode = 'home'; next = plan.end + 4; } };          // the opening is short: it finishes by itself while the visitor goes on

async function listenAll() {
  await opened;
  if (mode === 'listen') return leave(); if (busy || !plan.parts.length) return; busy = true; wake(); hurry(); hush(); say($('said'), 'One moment…'); const bufs = await Promise.all(voices.map(sound)); busy = false;
  const go = clock; mode = 'listen'; stopping = false; lull(); say($('listen').lastElementChild, 'Stop'); $('listen').classList.add('on'); say($('said'), '');
  if (closed) told = false; LINE.swept?.(go, .85); if (!calm) { broom = stage.broom(go, .85, { grains: 3600 }); door.broom(); while (clock < go + .95) await wait(16); }
  broom = null; sunrise = false; forget(true); stage.wipe(); if (stopping) { pour(clock + .1); return leave(); } lay({ begin: clock + .7, rate: 1, gap: .32, hold: 1.5 }); stage.show(plan, { dotted: () => -9 }); bloom = 0; const at = ctx.currentTime + .7, zero_ = clock + .7; slave = () => zero_ + heardAt() - at; drops = plan.parts.flatMap(p => p.words.map(w => ({ t: w.come, x: w.x }))).sort((a, b) => a.t - b.t);
  plan.parts.forEach((p, i) => { if (bufs[i]) playAt(bufs[i], at + p.start - zero_); }); let shown = -1, sung = -1; const sing = i => { const p = plan.parts[i]; if (sung < i && p && bufs[i]) door.sing(melody(bufs[i], p.voice.words, i), at + p.start - zero_); sung = Math.max(sung, i); }; sing(0);
  current = { step() { const k = plan.now(clock); if (k !== shown && k >= 0) { shown = k; caption(plan.parts[k].voice); sing(k + 1); } if (clock > plan.end + 4) leave(); } };
}

// ---------- the language you'll speak ----------
// Saaras can tell the language of a sentence, but hardly ever that of one word, because a kite is “patang” in four of them. So people can say which.
// Until they do, the language of their phone counts for a word or two, and not for a sentence.
let tongue = '', chosen = false; try { const t = localStorage.getItem('line-tongue'); chosen = t !== null; tongue = TONGUES[t] ? t : ''; } catch { /* private window */ }
if (!chosen) tongue = (navigator.languages || []).map(l => l.slice(0, 2).replace('or', 'od')).find(l => l !== 'en' && TONGUES[l]) || '';
let after = 0; const how = (text, stay = 12, choose = false) => { const p = $('how'); clearTimeout(after); if (text) after = setTimeout(how, stay * 1000); p.classList.toggle('told', !!text && !choose); say(p.querySelector('span') || p, text || 'One breath, ' + (tongue ? 'in ' + TONGUES[tongue] : 'any language')); };
const speaks = clip => chosen || (clip.loud && quiet(clip.loud).filter(l => l > .16).length < 65) ? tongue : '';
function tongues() {
  const all = document.querySelectorAll('select.tongue'); if (!all.length) return; how();
  for (const s of all) { s.replaceChildren(...[['', 'any language'], ...Object.entries(TONGUES)].map(([l, name]) => Object.assign(new Option(name, l), { lang: l === 'od' ? 'or' : l || 'en' }))); s.value = tongue; s.addEventListener('change', () => { tongue = s.value; chosen = true; try { localStorage.setItem('line-tongue', tongue); } catch { /* private window */ } for (const o of all) o.value = tongue; how(); }); }
}

// ---------- guessing ----------
const started = {}, ear = openEar(); const words = text => { $('micWord').textContent = text; };
const rouse = () => { for (const api of [LINE.guess, '/api/line-say']) fetch(api).catch(() => {}); };          // so the server is awake when the guess comes
async function allow(kept) {
  rouse(); keep = kept; words('Your browser is asking. Please allow the microphone.');
  try { mic = await openMic({ ctx: wake() }); } catch (e) { words(!navigator.mediaDevices?.getUserMedia ? 'This app’s own browser has no microphone. Open the page in Chrome or Safari, or send a voice note.' : e?.name === 'NotFoundError' ? 'There’s no microphone here. You can send a voice note instead.' : 'The microphone is blocked here. Allow it in your browser’s settings, or send a voice note.'); return; }
  await opened; words(''); $('agree').close('yes'); hurry(); leave(); mode = 'ready'; say($('hold'), LINE.hold); tell(LINE.ready);
}
function begin(from) {
  if (busy || mode === 'speak' || mode === 'wait' || broom) return; leave(); if (live) before.push(live); live = null; sent = null; if ($('send')) $('send').hidden = true; if (spare() < 9) forget(); const left = spare();          // when the visitor's own stretches have used up the free ground, they go and there is room again
  source = from; const end = nextEnd(shape, ends.a, ends.b); live = openLive(stage, { ...end, room: left, colour: '#fbf1df', voice: MINE + before.length % 8, before }); tilt = lean(end.from, end.dir, 7); mode = 'speak'; began = clock; full = 1; loud = 0; body.classList.add('busy'); body.classList.remove('answered'); $('reply').hidden = true; say($('said'), ''); say($('hold'), 'Let go when you’re done');
  if (from === mic) { recording = true; ring(); zero = clock - .28; mic.record(); } else { zero = clock; door?.bowl(true); } navigator.vibrate?.(12);
}
// The visitor's own words come back as plucked notes, one for each, going up and down the way they said them.
const BEAT = .24, sung = async (clip, words) => { try { return melody(await ctx.decodeAudioData(await clip.wav.arrayBuffer()), words, voices.length + before.length); } catch { return []; } };
const spare = () => shape.length - plan.drawn - [...before, live].reduce((s, l) => s + (l?.length || 0), 0) - .4;
async function finish() {
  if (mode !== 'speak') return; mode = 'wait'; facts.guess = { let: performance.now() }; live.stop(clock); body.classList.remove('busy'); say($('hold'), ''); const mine = live, z = zero; let clip;
  if (source === mic) { clip = await mic.stop(); recording = false; const heard = quiet(clip.loud); if (heard.filter(l => l > .16).length < 8) return nothing('I couldn’t hear you. Hold the bowl while you speak.'); mine.catchUp(heard, clock); } else clip = source.clip;
  ends[mine.dir > 0 ? 'a' : 'b'] = mine.end; door?.bowl(false); const waits = clip.typed ? 'Reading your guess…' : LINE.wait; tell(waits); tilt = lean(mine.from, mine.dir, Math.max(3, mine.length)); see(mine); setTimeout(() => { if (mode === 'wait' && live === mine) tell(waits, 'This one is taking a little longer.'); }, 4500); await ask(clip, mine, z);
}
const see = (l, words = l.words) => { l.words = words; l.view = around(d => l.from + l.dir * d, l.length, tilt, .12, words); };
// How far the picture turns so that the hand goes level, over the first `long` units of a stretch.
const lean = (from, dir, long) => { let x = 0, y = 0; for (let d = .4; d < long; d += .5) { const q = shape.at(from + dir * d); x += q.tx * dir; y += q.ty * dir; } return clamp(Math.atan2(y, x), -.55, .55); };
const forget = (now = false) => { for (const l of [live, ...before]) l?.clear(clock, now); live = null; before = []; ends = { ...plan.ends }; };
const settle = seconds => { mode = 'home'; next = clock + seconds; };
function nothing(why) { live.clear(clock); if (ends[live.dir > 0 ? 'a' : 'b'] === live.end) ends[live.dir > 0 ? 'a' : 'b'] = live.from; live = before.pop() || null; mode = mic ? 'ready' : 'home'; next = clock + 4; full = 1; say($('hold'), LINE.hold); tell(why); }

// The server answers in pieces, one JSON object to a line: first the words, then whether they are right.
async function ask(clip, mine, z) {
  let heard = null, verdict = null, kept = null, hung = [], sample = false, failed = '', speech = null, later = false, landed = 0;
  try {
    const r = await fetch(LINE.guess + (LINE.guess.includes('?') ? '&' : '?') + new URLSearchParams({ keep: keep ? 1 : 0, adult: $('adult').checked ? 1 : 0, ...(speaks(clip) && { lang: speaks(clip) }) }), { method: 'POST', headers: { 'Content-Type': clip.typed ? 'application/json' : clip.wav.type || 'audio/wav' }, body: clip.typed ? JSON.stringify({ text: clip.typed }) : clip.wav, signal: within(40000) }); if (!r.ok) { failed = r.status === 429 ? 'full' : 'lost'; throw 0; }
    const reader = r.body.pipeThrough(new TextDecoderStream()).getReader(); let rest = '';
    for (;;) {
      const { done, value } = await reader.read(); if (done) break; rest += value; const lines = rest.split('\n'); rest = lines.pop();
      for (const line of lines.filter(Boolean)) {
        const j = JSON.parse(line); if (j.error) { failed = j.error; continue; }
        if (j.heard) { heard = j.heard; if (!heard.text) { failed = 'nothing'; continue; } if (clip.typed) heard.words = clip.words; mode = 'answer'; sample = !!j.sample; facts.guess.words = performance.now(); tell('“' + heard.text + '”', language(heard.lang) + (j.sample ? ' · practice words' : '')); const t = clock, tune = sung(clip, heard.words); landed = t + .5 + heard.words.length * BEAT; mine.loops = stage.close(t + .6 + heard.words.length * BEAT); hung = await mine.say(heard.words, t, { zero: z, stay: 9, every: BEAT, right: [Math.cos(tilt), Math.sin(tilt)] }); see(mine, hung); drops = hung.map((w, i) => ({ t: t + .1 + i * BEAT, x: w.x })); tune.then(n => n.forEach((s, i) => { const late = t + .1 + i * BEAT - clock; if (late > -.05) door.string(s.step, ctx.currentTime + Math.max(0, late), door.levels.sing * s.loud, i % 2 ? .35 : -.35); })); }
        if (j.verdict) { verdict = j.verdict; facts.guess.answer = performance.now(); speech = fetch('/api/line-say', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: verdict.reply, lang: heard?.lang, pass: verdict.pass }) }).catch(() => null); if (heard && verdict.english) say($('said'), '“' + heard.text + '”', verdict.english); }
        if (j.later) later = true; if (j.kept) kept = j.kept;
      }
    }
  } catch { failed ||= 'lost'; }
  if (later) { if (kept) remember({ id: kept.id, key: kept.key, text: heard?.text || 'Your guess, waiting for its words' }); say($('hold'), LINE.again); if (!kept) { settle(12); body.classList.remove('answered'); return tell(...LINE.tomorrow); }
    mode = 'answer'; while (clock < landed && mode === 'answer') await wait(40); if (!heard) tell(''); body.classList.add('answered'); $('reply').hidden = false; say($('hint'), LINE.later[0]); say($('hintEnglish'), LINE.later[heard ? 2 : 1]); see(mine); offer(mine, hung, heard?.text || '', ''); await wait(3600); mine.release(hung, clock + .2); if (mode === 'answer') settle(sent ? 16 : 10); return; }
  if (failed === 'nothing') return nothing('I couldn’t catch any words. One more time?');
  if (!heard || (LINE.judged && !verdict)) { settle(6); say($('hold'), LINE.again); body.classList.remove('answered'); return tell(failed === 'full' ? LINE.full : 'Your stretch is drawn, but the words got lost on the way. Try once more?'); }
  if (kept) remember({ id: kept.id, key: kept.key, text: heard.text }); if (!tongue && !clip.typed && heard.words.length < 3 && document.querySelector('#how select')) how('Not what you said? Pick your language', 30, true); else if (kept) how(LINE.kept);          // one word alone is often heard in the wrong language
  if (!verdict) { await wait(3200); mine.release(hung, clock + .2); await wait(1500); if (mode === 'answer') settle(5); return say($('hold'), LINE.again); }
  while (clock < landed && mode === 'answer') await wait(40);          // their own words first, then the reply
  body.classList.add('answered'); $('reply').hidden = false; say($('hint'), verdict.reply); say($('hintEnglish'), verdict.replyEnglish || ''); if (!verdict.right) offer(mine, hung, heard.text, [verdict.english, sample && 'practice words'].filter(Boolean).join(' · ')); see(mine); if (verdict.right) { door?.bell(); celebrate(); }
  try { const r = await speech; if (r?.ok) { facts.guess.voice = performance.now(); await voice.play(r); } } catch { /* the words on the screen are enough */ }
  mine.release(hung, clock + .2); await wait(1700); if (mode === 'answer') settle(sent ? 16 : 5); say($('hold'), LINE.again);
}
// Their own words as a picture, to send to somebody. The button keeps its place on the step from the start, and lights up when the picture is there.
let sent = null;
async function offer(mine, hung, text, english) {
  const b = $('send'); if (!b || !LINE.judged || text && !hung.length || body.classList.contains('flat')) return; b.classList.remove('ready'); say(b.lastElementChild, 'Share your guess'); b.hidden = false;
  try {
    const { photograph } = await import('./card.js'); await wait(1100); if (live !== mine || mode !== 'answer') throw 0; const site = /localhost|^[\d.]+$|claude/.test(location.hostname) ? '' : location.host + '/line';
    sent = await photograph(stage, { canvas, roll: tilt, spots: spots(d => mine.from + mine.dir * d, mine.length, hung), picture: { dawn: Math.max(day, .55), lampAt: [lamp.x, lamp.y], live, diya }, clock: () => clock, again: paintNow, text, english, place: site }); if (sent && live === mine) return b.classList.add('ready');
  } catch { /* then without a picture */ } sent = null; b.hidden = true;
}
async function send() {
  const s = sent; if (!s) return; next = clock + 40; const file = new File([s.blob], 'my-guess.jpg', { type: 'image/jpeg' });
  if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file], text: s.text }).catch(() => {});
  const a = document.createElement('a'); a.href = URL.createObjectURL(s.blob); a.download = 'my-guess.jpg'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); let copied = false; try { await navigator.clipboard.writeText(s.text); copied = true; } catch { /* the picture is enough */ } say($('send').lastElementChild, copied ? 'Picture saved, words copied' : 'Picture saved');
}
function celebrate(d = live?.hand || 0) {
  sunrise = true; if (calm) return; let t = 0; plan.parts.forEach(q => stage.paint.light(q.i, 1.25)); pulse = { d, w: 2.6, k: 0, step(dt) { t += dt; this.d = d - t * shape.length / 3.2; this.k = 1.3 * Math.min(1, t * 2, Math.max(0, (7 - t) / 1.5)); if (t > 7) { pulse = null; plan.parts.forEach(q => stage.paint.light(q.i, 1)); } } };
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
  await opened; words(''); $('agree').close('yes'); hurry(); leave(); let first = levels.findIndex(v => v > .2), t0 = null; first = Math.max(0, first - 5); const lastLoud = levels.findLastIndex(v => v > .2) + 8;
  const src = { clip, level: () => { t0 ??= clock; const i = first + Math.floor((clock - t0) / .02); if (i >= Math.min(levels.length, lastLoud) || i * .02 > BREATH) queueMicrotask(finish); return levels[Math.min(levels.length - 1, i)] || 0; } };
  begin(src); zero = clock - first * .02;
}

// For whoever can't talk right now: the typed words pour the line themselves, a beat for every letter and a breath between two words.
function typing(on) { $('agree').classList.toggle('typing', on); $('typing').hidden = !on; say($('agreeTitle'), on ? 'Type your guess' : 'Before you guess'); $(on ? 'typed' : 'agreeTitle').focus(); }
async function pourIt() {
  const text = $('typed').value.replace(/\s+/g, ' ').trim(); if (!/[\p{L}\p{N}]/u.test(text)) return $('typed').focus(); keep = false; wake(); rouse(); const beat = Math.max(.05, 1.1 / text.length), timed = []; let t = .1;
  for (const w of text.split(' ')) { timed.push({ text: w, start: t, end: t + beat * w.length }); t += beat * (w.length + 1.2); } const levels = Array.from({ length: Math.ceil(t / .02) }, (_, i) => timed.some(w => i * .02 >= w.start && i * .02 < w.end) ? .5 + .35 * Math.abs(Math.sin(i * .02 / beat * 1.6)) : .13);
  await opened; $('agree').close('yes'); $('typed').value = ''; hurry(); leave(); let t0 = null; begin({ clip: { typed: text, words: timed, seconds: t }, level: () => { t0 ??= clock; const i = Math.floor((clock - t0) / .02); if (i >= levels.length) queueMicrotask(finish); return levels[Math.min(levels.length - 1, i)]; } }); say($('hold'), '');
}

// ---------- your own guesses, and taking them down ----------
const mine = { get all() { try { return JSON.parse(localStorage.getItem('line-mine')) || []; } catch { return []; } }, set all(v) { try { localStorage.setItem('line-mine', JSON.stringify(v)); } catch { /* private window */ } } };
const remember = g => { mine.all = [...mine.all, g]; };
function row(text, small, label, act) { const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('small'), k = document.createElement('button'); b.textContent = text; s.textContent = small; k.type = 'button'; k.textContent = label; k.addEventListener('click', () => act(k, li)); li.append(b, k, s); return li; }
function openMore() {
  $('list').replaceChildren(...(plan?.parts.length ? plan.parts.map(p => row(p.voice.text, [p.voice.english, p.voice.name, language(p.voice.lang)].filter(Boolean).join(' · '), 'Play', () => { $('more').close(); leave(); play(p); })) : [Object.assign(document.createElement('li'), { textContent: 'None yet. Yours could be the first.' })]));
  const all = mine.all; $('mine').hidden = !all.length; $('mineList').replaceChildren(...all.map(g => row(g.text, 'Kept on this page or waiting to be heard', 'Take down', async (k, li) => { k.disabled = true; k.textContent = 'Taking down…'; try { const r = await fetch(LINE.voices, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: g.id, key: g.key }) }); if (!r.ok) throw 0; mine.all = mine.all.filter(q => q.id !== g.id); li.remove(); $('mine').hidden = !mine.all.length; } catch { k.disabled = false; k.textContent = 'Try again'; } }))); $('more').showModal();
}

// ---------- hands ----------
function press_(e) { e.preventDefault(); if (tapped) { tapped = false; return finish(); } if (!mic) return; started.at = performance.now(); begin(mic); }
function lift() { if (mode !== 'speak' || source !== mic) return; if (performance.now() - started.at < 280) { tapped = true; say($('hold'), 'Tap when you’re done'); return; } finish(); }
function hands() {
  tongues();
  const b = $('bowl'); b.addEventListener('pointerdown', e => { if (e.button) return; try { b.setPointerCapture(e.pointerId); } catch { /* already lifted */ } press_(e); }); b.addEventListener('pointerup', lift); b.addEventListener('pointercancel', lift); b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && mic) press_(e); else if (e.repeat && mic) e.preventDefault(); }); b.addEventListener('keyup', e => { if ((e.key === ' ' || e.key === 'Enter') && mic) { e.preventDefault(); lift(); } });
  b.addEventListener('click', () => { if (!mic && mode !== 'speak' && mode !== 'wait') { wake(); $('agree').showModal(); } }); $('listen').addEventListener('click', listenAll); $('sound').addEventListener('click', sounds); $('about').addEventListener('click', openMore); $('send')?.addEventListener('click', send);
  $('adult').addEventListener('change', e => { $('openMic').disabled = $('note').disabled = !e.target.checked; }); $('openMic').addEventListener('click', () => allow(true)); $('quiet').addEventListener('click', () => allow(false)); if ($('type')) { $('type').hidden = !LINE.judged; $('type').addEventListener('click', () => typing(true)); $('sayIt').addEventListener('click', () => typing(false)); $('pourIt').addEventListener('click', pourIt); $('typed').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); pourIt(); } }); } $('note').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) sendNote(f); });
  for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d) d.close(); });
  canvas.addEventListener('click', tap); canvas.addEventListener('webglcontextlost', () => setTimeout(plainly, 1500));
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'speak') finish(); if (ctx && !recording) document.hidden ? ctx.suspend() : ctx.resume(); });          // no sparrows from a page nobody looks at
  // The question is laid out again when the screen turns, and when a phone that slept gives the page its graphics back.
  let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(relay, 140); }); stage.paint.onrestored = relay;
}
function relay() { if (!plan) return; ledge = 0; measureUp(); for (const w of titled) stage.words.release(w, clock); if (titled.length) { askAt = 1e9; setTimeout(() => title(clock + .1), 500); } }
function tap(e) { if (!cam) return; if (mode === 'play') return leave(); if (mode === 'speak' || mode === 'wait' || mode === 'listen' || busy || (wide() ? e.clientX < ledge : e.clientY > ledge)) return; const [x, y] = stage.paint.toFloor(cam, e.clientX * sharp, e.clientY * sharp), { d, away } = shape.nearest(x, y), p = away < Math.max(.5, 24 * cam.span / innerWidth) && plan.at(d); if (p && p.end < clock) play(p); }
// A phone that takes its graphics away usually gives them back at once. If it doesn't, the page goes on with the plain drawing.
async function plainly() {
  if (!stage.paint.lost) return; if (document.hidden) return setTimeout(plainly, 1500); const was = stage.paint.ink, c = document.createElement('canvas'); c.id = 'floor'; c.ariaHidden = 'true'; await flat(c); canvas.replaceWith(c); canvas = c; c.addEventListener('click', tap);
  stage.show(plan, { mute: true, dotted: () => -9 }); for (let i = 0; i < shape.n; i++) if (was[i * 4 + 2] >= MINE) stage.paint.ink.set(was.subarray(i * 4, i * 4 + 4), i * 4); stage.close(clock); measureUp();
}
async function flat(c) { const { openFlat } = await import('./flat.js'); stage = openFlat(c); body.classList.add('flat'); }

let open; const opened = new Promise(r => { open = r; });
async function start() {
  const got = gather(); stage = openStage(canvas, { quick: true, small: Math.min(innerWidth, innerHeight) < 700 });
  if (!stage) await flat(canvas); hands();          // the bowl answers from here on, while the rest is still coming
  voices = await Promise.race([got, wait(1500).then(() => null)]); if (!voices) { const empty = LINE.empty; LINE.empty = LINE.slow; voices = []; got.then(v => late(v, empty)); } await Promise.race([Promise.all([document.fonts.load('800 40px AnekFirst', 'क्या').catch(() => {}), stage.ground]), wait(1200)]);
  pour(.12); if (closed) stage.words.hold(voices.reduce((s, v) => s + v.words.length, 24)); body.classList.toggle('closed', closed); $('listen').hidden = !voices.length; if (!voices.length) tell(...LINE.empty); measureUp(); open(); setTimeout(() => { stage.ready(); stage.sharpen?.(); }, 900);          // the fonts of the guesses and the sharp ground come after the first pictures
  if (calm) { clock = plan.end + 9; light = 1; mode = 'home'; }
  body.classList.add('on'); facts.first = performance.now(); report(document.querySelector('h1 small, #lead'), facts); requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); }); title(calm ? -9 : .3);
  window.line = { get mode() { return mode; }, get clock() { return clock; }, get plan() { return plan; }, get stage() { return stage; }, get live() { return live; }, get cam() { return cam; }, get card() { return sent; }, hurry, jump(s) { for (; s > 0; s -= .04) step(.04); }, write(text) { LINE.asks = [text]; asking = 0; measureUp(); title(clock + .35); } };             // for looking at from the console
}
// The other guesses came late. They are poured as soon as the visitor isn't busy with a guess of their own.
async function late(v, empty) {
  while (mode !== 'home' || live) await wait(300); if (!v.length) { LINE.empty = LINE.empty === LINE.slow ? empty : LINE.empty; return tell(...LINE.empty); }
  voices = v; tell(''); $('listen').hidden = false; body.classList.toggle('closed', closed); if (closed) stage.words.hold(voices.reduce((s, q) => s + q.words.length, 24)); pour(clock + .3); measureUp();
}
start().catch(e => { console.error(e); body.classList.remove('on'); });
