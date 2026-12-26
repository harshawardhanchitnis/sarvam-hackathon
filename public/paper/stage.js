// What every part of the round shares: the paper, the scenes, his voice, the microphone, and what this device remembers.
import { Paper } from './paper.js';
import { WORDS, LINES } from './words.js';
import { openSound } from './sound.js';
import { openEar } from './ear.js';
import { flapBoard } from './board.js';
import { kept } from './kept.js';
import { CLIPS, RECORDED } from './recorded.js';
import { openMic } from '../shared/mic.js';

export const $ = id => document.getElementById(id);
export const ASK = new URLSearchParams(location.search),
  PACE = +ASK.get('pace') || 1; // ?pace=4 runs a silent round four times as fast, for tests
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const paper = Paper($('paper'), { calm });
export const now = { frames: {}, quality: 1, scene: 'cover', news: null, voice: null, live: null, speaking: '', sound: null, mic: null, ear: null };

export { kept };
const days = flapBoard($('days'), 5, { calm }),
  secs = flapBoard($('secs'), 2, { calm });
export const boards = opts => {
  days.show(kept.without(), opts);
  secs.show(Math.min(99, kept.seconds()), opts);
};

// ---------- scenes: which panel shows, and how much of the screen that leaves for the paper
const BOARDS = ['cover', 'end', 'tell'],
  sideBySide = matchMedia('(min-width: 900px), (min-width: 620px) and (orientation: landscape)');
export function show(name) {
  now.scene = document.body.dataset.scene = name;
  for (const s of document.querySelectorAll('main > section')) s.hidden = s.id !== name;
  if (['read', 'club', 'end'].includes(name)) {
    // one button for silence, wherever there is sound
    const row = document.querySelector(`#${name} .row`);
    row.insertBefore($('hush'), row.querySelector('.ear'));
    $('hush').hidden = false;
  }
  room(0.55);
}
const beside = panel => {
  const top = $('boards').offsetTop + $('boards').offsetHeight + 26;
  return { x: panel.offsetLeft, y: top, w: panel.offsetWidth, h: panel.offsetTop - top - 26 };
};
export function room(secs = 0) {
  const panel = document.querySelector('main > section:not([hidden])'), // offsets, because a panel is still rising when it is measured
    edge = now.scene === 'read' ? 0 : 10,
    margin = Math.min(18, innerHeight * 0.02);
  paper.space(
    sideBySide.matches
      ? {
          top: margin,
          bottom: margin,
          left: (panel ? panel.offsetLeft + panel.offsetWidth : 0) + 20,
          right: 22,
          beside: panel && beside(panel), // what is left of this column, above the words
        }
      : {
          top: BOARDS.includes(now.scene) ? $('boards').offsetTop + $('boards').offsetHeight + 8 : 8,
          bottom: panel ? innerHeight - panel.offsetTop + 6 : 0,
          left: edge,
          right: edge,
        },
    secs,
  );
}
export const caption = (text, english = '', stage = false) => {
  const l = $('line');
  l.textContent = text;
  l.lang = stage ? 'en' : now.news?.lang || 'en';
  l.className = 'line' + (stage ? ' stage' : '');
  $('english').textContent = english || '';
};
export const aside = text => caption(text, '', true); // a stage direction, for anyone watching without sound
export const bright = on => document.body.classList.toggle('bright', on);

// ---------- an act: a stretch of the round that can be cut short at any moment
export class Over extends Error {}
let act = { end() {}, cut: new Promise(() => {}) };
export function newAct() {
  act.end();
  let no;
  const cut = new Promise((_, n) => {
    no = n;
  });
  cut.catch(() => {});
  act = { cut, end: () => no(new Over()) };
}
export const endAct = () => act.end();
export const during = p => Promise.race([p, act.cut]);
export const rest = ms => during(new Promise(r => setTimeout(r, ms / PACE)));
export const within = (p, ms) => during(Promise.race([p, new Promise(r => setTimeout(r, Math.max(0, ms) / PACE))]));
export const quietly = p =>
  p.catch(e => {
    if (!(e instanceof Over)) throw e;
  });

// ---------- his voice: a recording, or Sarvam live, or this device's own voice, or silence at reading speed
export function unlock() {
  now.sound ||= openSound({ off: !!kept.read().off });
  now.sound.ctx.resume?.();
  return now.sound;
} // inside a tap
const SERVER = !window.PREVIEW,
  ONLY_FILES = ['cough', 'laugh']; // Bulbul reads words. Until these are recorded the page makes its own
const stockUrl = (name, lang) =>
  CLIPS[lang]?.includes(name)
    ? `clips/${lang}/${name}.mp3`
    : SERVER && !ONLY_FILES.includes(name)
      ? `/api/paper-say?stock=${name}&lang=${lang}`
      : null;
const store = new Map();
export function clip(name, lang) {
  const url = stockUrl(name, lang);
  if (!url) return null;
  if (!store.has(url)) store.set(url, now.sound.fetch(url));
  return store.get(url);
}
export const recorded = news => !!RECORDED[news.id + '-' + news.lang];
export function lineUrl(news, part) {
  return recorded(news)
    ? `papers/${news.id}-${news.lang}/${part}.mp3`
    : SERVER
      ? `/api/paper-say?paper=${news.id}&lang=${news.lang}&line=${part}`
      : null;
}
// His voice for one paper: ask(part) fetches a line. Recordings are all fetched at once. A line that Sarvam has to speak costs
// something, and most rounds end in the middle, so it is asked for one line ahead, and a punch together with its setup.
// none(part) is true for a line this paper does without.
export function voice(ask, all, none = () => false) {
  const got = {},
    want = part => (part ? (got[part] ??= Promise.resolve(ask(part))) : null);
  if (all) LINES.forEach(want);
  return {
    want,
    after(part) {
      const to = LINES.slice(LINES.indexOf(part) + 1).find(l => !none(l));
      want(to);
      if (to?.endsWith('_setup')) want(to.replace('_setup', '_punch'));
    },
  };
}

// Each line is asked for one line ahead, so a line that is still not here is late. He waits for the first late one, and after that
// hardly at all, until his voice is back: a slow Sarvam costs the round one pause, not nine.
const PATIENCE = 1500,
  ONCE_BITTEN = 350;
let patience = PATIENCE;
const SPEED = { hi: 11, en: 13 }; // characters a second, when there is no voice and everybody reads for themselves
export async function utter(text, english, { sound: promised, part, fast } = {}) {
  const lang = now.news.lang,
    silent = !!now.live?.silent, // nobody has recorded this paper: he mouths all of it, the greeting too, instead of falling silent after it
    ready = !silent && promised && (await within(promised, patience));
  if (promised && !silent) patience = ready ? PATIENCE : ONCE_BITTEN;
  caption(text, english);
  let seconds, done;
  if (ready) {
    seconds = ready.duration;
    done = now.sound.play(ready);
    now.speaking = 'heard';
    if (part) {
      now.live?.by.voice();
      now.read = true;
    }
  } else {
    // no borrowed voice: his mouth goes on, the words stay long enough to read, and one line says why
    now.speaking = 'made up';
    if ((part || silent) && now.scene === 'read') $('away').hidden = false;
    seconds = Math.max(1.5, text.length / (SPEED[lang] || 10.5) / (fast ? 1.2 : 1) + 0.35);
    done = rest(seconds * 1000);
  }
  if (part) paper.say(part, seconds * 0.93);
  try {
    await during(done);
  } finally {
    now.speaking = '';
  }
}
export const stock = name => utter(WORDS[now.news.lang][name], now.news.lang === 'en' ? '' : WORDS.en[name], { sound: clip(name, now.news.lang) });
export function hush() {
  now.sound?.hush();
  now.sound?.press(0);
  now.speaking = '';
}

// ---------- the microphone
export async function openEars() {
  // asks once; null when there is none or the answer is no
  if (now.mic) return now.mic;
  if (now.sound.silent || !navigator.mediaDevices?.getUserMedia) return null;
  asking ||= openMic({ ctx: now.sound.ctx, audio: { echoCancellation: { ideal: 'all' } } })
    .then(
      mic => (now.mic = mic),
      () => null,
    )
    .finally(() => (asking = null));
  return asking;
}
let asking = null; // the question to the visitor, for as long as it is on their screen
// It may open before there is anything to listen for: onLaugh can come later
let laughs = null;
export function listenFor(onLaugh = null) {
  laughs = onLaugh;
  if (now.mic) now.ear ||= openEar(now.mic.stream, { onLaugh: () => laughs?.() });
}
export function closeEars() {
  now.ear?.close();
  now.mic?.close();
  now.ear = now.mic = null;
}

let lock = null; // keep the screen awake during a round
export const awake = async on => {
  if (!on) {
    lock?.release?.().catch(() => {});
    lock = null;
    return;
  }
  try {
    lock = await navigator.wakeLock?.request('screen');
  } catch {
    /* not allowed */
  }
};
export function leave() {
  act.end();
  newAct();
  hush();
  now.sound?.room(false);
  now.sound?.band?.hush(0.4);
  closeEars();
  awake(false);
  now.live?.stop();
  now.live = null;
}
