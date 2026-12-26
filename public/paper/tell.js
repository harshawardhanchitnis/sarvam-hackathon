// Telling the paper your own news: listen, print for five seconds, and hand the finished page to the round.
import {
  $,
  paper,
  now,
  show,
  bright,
  Over,
  newAct,
  endAct,
  during,
  rest,
  within,
  unlock,
  hush,
  openEars,
  listenFor,
  closeEars,
  utter,
  clip,
  leave,
  kept,
  room,
  lineUrl,
  voice,
} from './stage.js';
import { round } from './round.js';
import { WORDS, LINES, tongue } from './words.js';
import { odds, written } from './practice.js';
import { LOUD } from './sound.js';
import { shape, sworn, ownVerdict, knows, learn } from './shapes.js';
import { credits } from './credit.js';
import { warm } from './ear.js';

const PRESS = 3600,
  LATE = 11500, // the press always runs this long; after LATE a ready-made paper is read instead
  DEAF = 8000, // when nothing has been heard by then, he cannot hear today
  LAST = 900; // its last two strokes, the knife, and a breath
export const EXAMPLES = [
  'Salt went into the tea',
  'The keys were in the fridge',
  'Ten minutes in the lift, and nobody had pressed the button',
];
// Our own jokes in the nine languages after Hindi and English. Asked for when a story is told, in case he has to write it by hand
const drawer = lang => (knows(lang) ? Promise.resolve() : import('./pool.js').then(learn).catch(() => {}));
let spare = null,
  hint = 'hi',
  ended = null,
  oops = null,
  met = null; // met(lang): somebody told a story in this language. spare(): a ready-made paper. ended() runs after the round, oops(e) if something breaks
export function setUp(o) {
  ({ spare, ended, oops, met } = o);
  hint = o.lang;
}

// ---------- the blank page waits in the rollers
export async function tell(lang) {
  leave();
  newAct();
  hint = lang || hint;
  bright(false);
  const from = now.scene;
  show('tell');
  if (!window.PREVIEW) for (const name of ['paper-print', 'paper-say']) fetch('/api/' + name).catch(() => {}); // so the server is awake when the story comes
  idle('One small thing. A lost slipper, burnt toast. Say it in any of 11 languages.');
  $('story').value = '';
  if (from !== 'sorry' && from !== 'press' && from !== 'ask') {
    if (paper.drain(0.6)) await quiet(rest(480));
    if (now.scene !== 'tell') return;
    paper.glide('hidden', -1.1, 0.42, u => u * u);
    await quiet(rest(430));
  }
  if (now.scene !== 'tell') return;
  paper.reset();
  now.news = { lang: hint };
  Object.assign(paper.S, { fold: 0, hidden: 0, feed: 0, press: 0 });
  await paper.set({}, hint);
  if (now.scene !== 'tell') return;
  paper.aim('press', 0);
  paper.glide('press', 1, 0.8, u => 1 - (1 - u) ** 3);
  paper.glide('feed', 0.09, 1.1);
  paper.look(0, 1);
  await quiet(rest(420));
  if (now.scene !== 'tell') return;
  paper.show(0.42);
  now.sound?.hum('flap', { gain: LOUD.arrive, rate: 0.7, late: 0.38 });
}
const quiet = p => p.catch(() => {});
function idle(say) {
  $('tellSay').textContent = say;
  $('talk').textContent = 'Tap and tell him';
  $('talk').className = 'main';
  $('typed').hidden = $('chips').hidden = $('back').hidden = false;
  hearing = null;
  paper.listen(false);
  room(0.4);
}

// ---------- listening. The rollers turn with your voice
let hearing = null;
export async function talk() {
  if (hearing) return hearing.done?.();
  hearing = {};
  unlock();
  $('tellSay').textContent = 'Asking for your microphone';
  const mic = await openEars();
  if (now.scene !== 'tell') return;
  if (!mic) return idle('No microphone here. Type it below, and he will print it just the same.');
  $('talk').textContent = 'Done';
  $('talk').className = 'red';
  $('tellSay').textContent = 'He is listening. Take your time.';
  $('typed').hidden = $('chips').hidden = $('back').hidden = true;
  paper.listen(true);
  room(0.4);
  mic.record({ onFull: () => hearing?.done?.() });
  const mine = hearing,
    end = new Promise(r => {
      mine.done = r;
    });
  mine.mic = mic;
  mine.quiet = 0;
  mine.spoke = 0;
  await end;
  if (hearing !== mine) return;
  hearing = null;
  now.sound.press(0);
  const clip = await mic.stop(),
    loudest = Math.max(0, ...clip.loud);
  if (now.scene !== 'tell') return;
  if (clip.seconds < 0.8 || loudest < 0.14) {
    return idle('He didn’t hear anything. Try again, or type it below.');
  }
  print({ wav: clip.wav, lang: hint });
}
let struck = 0;
export function hear(dt) {
  // once a frame. Every stroke of the press is heard
  if (paper.S.strokes !== struck) {
    struck = paper.S.strokes;
    if (struck && now.scene !== 'sorry') {
      now.sound?.hum('chunk', { rate: struck % 2 ? 1 : 0.93 });
      navigator.vibrate?.(7);
    }
  }
  // and while somebody is talking, the rollers turn with them
  const h = hearing;
  if (!h?.mic) return;
  const loud = h.mic.level();
  paper.S.feed = Math.min(0.46, paper.S.feed + dt * (0.012 + 0.13 * loud));
  now.sound.press(0.05 + loud * 0.9);
  paper.look(0, loud > 0.3 ? 0.1 : 0.5);
  if (loud > 0.3) {
    h.long = (h.long || 0) + dt + (h.spoke ? h.quiet : 0); // from the first word to the last
    h.spoke += dt;
    h.quiet = 0;
  } else h.quiet += dt;
  // Two seconds of silence: they have finished. After a whole story a second and a half is enough
  if (h.spoke > 0.7 && h.quiet > (h.long > 3.5 ? 1.5 : 2.1)) h.done?.();
}

// ---------- the press
let who = null; // the credits of the paper in the press
function desk(name) {
  const li = document.querySelector(`[data-desk=${name}]`);
  if ((now.scene !== 'press' && now.scene !== 'ask') || li.classList.contains('done')) return;
  const label = who?.stamp(name);
  if (!label) return; // nobody did this
  li.querySelector('b').textContent = label;
  li.classList.add('done');
  now.sound.hum('stamp', { gain: LOUD.desk, rate: 1.25 });
}
function clearDesks(typed) {
  document.querySelector('.desks').hidden = false;
  for (const li of document.querySelectorAll('.desks li')) {
    li.className = '';
    li.hidden = typed && li.dataset.desk === 'heard';
    const b = li.querySelector('b');
    b.dataset.is ||= b.textContent;
    b.textContent = b.dataset.is;
  }
}

function paperInProgress(story) {
  // lines arrive one by one. The first two go to his voice at once, the others just before he needs them
  const box = new Map(),
    waiting = new Map(),
    stop = new AbortController(),
    news = { live: true, lang: story.lang || 'hi', deck: '', drawing: null },
    spoken = {}; // part -> how to ask for his voice reading it
  let over = false,
    layout = new Set();
  const put = (k, v) => {
      box.set(k, v);
      waiting.get(k)?.forEach(r => r(v));
      waiting.delete(k);
    },
    end = () => {
      over = true;
      for (const rs of waiting.values()) rs.forEach(r => r());
      waiting.clear();
    };
  const job = {
    news,
    box,
    by: credits({ typed: !!story.text }),
    why: '', // why there will be no paper, when there will be none
    voice: voice(
      part => job.get(part).then(() => spoken[part]?.()),
      false,
      part => news[part] === null,
    ),
    get credit() {
      return job.by.line();
    },
    get: k => (box.has(k) || over ? Promise.resolve(box.get(k)) : new Promise(r => waiting.set(k, [...(waiting.get(k) || []), r]))),
    stop() {
      stop.abort();
      end();
    },
    // Puts what has come so far on the page. Before the headline he does not wait for the rest: it is set while he reads
    async laid(part) {
      if (part ? layout.has(part) : layout.has('lead')) return;
      layout = new Set(LINES.filter(l => news[l]));
      await paper.set(news, news.lang, { keep: true });
      if (!part) job.get('done').then(() => now.live === job && now.scene === 'read' && job.laid('correction_punch'));
    },
  };
  (async () => {
    try {
      for await (const e of window.PREVIEW ? rehearse(story, stop.signal) : ask(story, stop.signal)) {
        job.by.take(e);
        if (e.picks) kept.tell(e.picks);
        if (e.practice) {
          document.body.classList.add('practice');
        }
        if (e.heard) {
          news.lang = WORDS[e.heard.lang] ? e.heard.lang : news.lang;
          put('heard', e.heard);
          desk('heard');
        }
        if (e.silent) job.silent = true;
        if (e.tongue) put('tongue', e.tongue);
        if (e.verdict) {
          put('verdict', e.verdict);
          if (e.verdict === 'print') desk('cleared');
        }
        if (e.line) {
          const [part, text] = e.line;
          news[part] = text;
          if (e.pass)
            spoken[part] = () =>
              now.sound.fetch(
                new Request('/api/paper-say', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ text, lang: news.lang, pass: e.pass, line: part }),
                }),
              );
          else if (e.file) spoken[part] = () => now.sound.fetch(e.file);
          put(part, text);
          if (part === 'headline') job.voice.want(part).then(v => v && (job.by.voice(), desk('voiced')));
          if (part === 'lead') job.voice.want(part);
        }
        for (const joke of e.without || [])
          for (const part of LINES.filter(l => l.startsWith(joke))) {
            // it was not good enough to print
            news[part] = null;
            put(part, null);
          }
        if (e.english) news.english = e.english;
        if (e.done) {
          desk('written');
          put('done', true);
        }
        if (e.sorry) {
          job.why = e.sorry;
          break;
        }
      }
    } catch {
      /* the network went, or nobody is waiting any more */
    } finally {
      end();
    }
  })();
  return job;
}
async function* ask(story, signal) {
  const how = story.wav
      ? { headers: { 'Content-Type': 'audio/wav' }, body: story.wav }
      : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...story, told: kept.told() }) },
    r = await fetch('/api/paper-print', { method: 'POST', signal, ...how });
  if (!r.ok || !r.body) return yield { sorry: r.status === 429 ? 'full' : 'broken' };
  const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let held = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    held += value;
    const rows = held.split('\n');
    held = rows.pop();
    for (const row of rows) if (row.trim()) yield JSON.parse(row);
  }
}
async function* rehearse(story, signal) {
  // the private preview has no server: walk the same road with practice answers
  const wait = ms =>
      new Promise((r, no) => {
        setTimeout(r, ms);
        signal.addEventListener('abort', no);
      }),
    text = story.text || '';
  yield { practice: true };
  await wait(700);
  const lang = story.into || (text ? tongue(text, story.lang) : story.lang);
  yield { heard: { text, lang } };
  const p = odds(text || 'something small went wrong').kind.probabilities,
    v = p.danger > 0.15 ? 'help' : p.sad_or_serious > 0.25 ? 'gentle' : p.small_mishap >= 0.6 ? 'print' : 'ask';
  await wait(400);
  yield { verdict: v };
  if (v === 'help' || v === 'gentle') return;
  await drawer(lang);
  const w = written(text, lang, kept.told());
  if (w.picks) kept.tell(w.picks);
  if (!w.id) yield { silent: true };
  yield { heard: { text, lang: w.language } };
  for (const f of ['drawing', 'object', ...LINES]) {
    await wait(260);
    yield { line: [f, w[f]], file: w.id && LINES.includes(f) && lineUrl({ id: w.id, lang: w.language }, f) };
  }
  if (w.english) yield { english: w.english };
  yield { done: true };
}

export async function print(story) {
  newAct();
  unlock();
  drawer(story.into || tongue(story.text || '', hint));
  const began = performance.now();
  let asked = 0;
  clearDesks(!!story.text);
  const left = ms => ms - (performance.now() - began - asked),
    job = (now.live = paperInProgress(story)),
    by = (who = job.by),
    told = () => job.box.get('heard') || { text: story.text || '', lang: story.into || tongue(story.text || '', hint) };
  $('pressBig').textContent = 'Stop press.';
  $('pressSay').textContent = story.text ? '' : 'He is writing it down.';
  $('quote').textContent = '';
  show('press');
  paper.listen(false);
  now.sound.press(1);
  clip('greeting', told().lang);
  warm().catch(() => {});
  paper.roll(1, 3.9, 9, 0.13);
  paper.look(0.3, 0.8);
  try {
    const heard = await within(job.get('heard'), left(DEAF));
    if (!heard) return late(told(), job);
    if (heard.text) {
      $('quote').textContent = `“${heard.text}”`;
      $('quote').lang = heard.lang;
      $('pressSay').textContent = 'The facts are being checked.';
    }
    const tongue = job.box.get('tongue');
    if (tongue) return another(heard.text);
    met(heard.lang);
    let ruling = (await within(job.get('verdict'), left(LATE))) || 'ask';
    if (ruling === 'help' || ruling === 'gentle') return sorry(ruling);
    if (ruling === 'ask') {
      const t = performance.now();
      if (!(await permission())) return tell();
      asked += performance.now() - t;
      show('press');
      now.sound.press(1);
      $('pressSay').textContent = 'Printed with your permission.';
      by.permit();
      desk('cleared');
    }
    const hello = greet(job).catch(() => 0);
    if (!(await within(job.get('headline'), left(LATE)))) {
      ruling = job.box.get('verdict');
      return ruling === 'gentle' || ruling === 'help' ? sorry(ruling) : late(told(), job);
    }
    await rest(Math.max(0, left(2600)));
    await paper.set({ ...job.news, lead: '' }, job.news.lang, { keep: true });
    paper.S.seen = 0;
    paper.glide('seen', 1, 0.7);
    const secs = paper.drop('headline');
    for (let i = 0; i < secs / 0.075; i++) now.sound.hum('stamp', { gain: LOUD.letter, late: i * 0.075 });
    paper.slip();
    $('pressSay').textContent = 'Front page.';
    if (!(await within(job.get('lead'), left(LATE)))) return late(told(), job);
    const till = (await within(hello, 2000)) || 0;
    await rest(Math.max(0, left(PRESS) - LAST, till - performance.now() - LAST));
    paper.roll(1, 0.46, 2);
    await rest(LAST * 0.58);
    now.sound.press(0);
    now.sound.hum('cut');
    navigator.vibrate?.(30);
    paper.cut();
    await rest(LAST * 0.42);
    round(job.news, job).then(ended).catch(oops);
  } catch (e) {
    if (!(e instanceof Over)) oops(e);
  }
}
// He says good morning while the press still runs, as soon as the story may be joked about. So the first thing he reads is the
// headline. It gives the time at which he will have finished. The page learns here how much of his voice its own ear can hear.
async function greet(job) {
  const lang = job.news.lang,
    here = () => now.live === job && now.scene === 'press',
    mic = openEars().then(m => {
      if (!m) return;
      if (now.live !== job) return ['read', 'club'].includes(now.scene) || closeEars();
      if (!here()) return; // allowed so late that the reading has begun: the round listens by itself
      listenFor();
      now.ear.learn();
    }),
    hello = await clip('greeting', lang);
  await within(mic, 500); // on a phone, opening the microphone can cut a sound short
  if (!hello || !here()) return 0;
  job.greeted = true;
  now.sound.press(0.3);
  $('pressSay').textContent = WORDS[lang].greeting;
  now.speaking = 'heard';
  const said = now.sound.play(hello);
  during(said)
    .catch(() => {})
    .then(() => {
      now.ear?.learned();
      if (here()) now.speaking = '';
    });
  return performance.now() + hello.duration * 1000;
}
async function late({ text, lang }, { why, by, greeted }) {
  // Nobody sees an error, and nobody is told a story that is not true: Sarvam did not write this one, so it says who did. First a
  // hand-written paper about the same kind of thing, then one that quotes them, and a ready-made one only when they choose it.
  now.live?.stop();
  now.live = null;
  const out = why === 'full' ? 'his new stories from it are used up for today' : 'it is not answering';
  if (!text) {
    const type = await choice(
      'He can’t hear you today.',
      `Sarvam listens for him, and ${out}. Type your story, and he will print it by hand.`,
      'Type it',
      'Read today’s paper',
    );
    return type ? tell() : ready(spare());
  }
  met(lang);
  await within(drawer(lang), 2500);
  const own = shape(text, lang) || sworn(text, lang, kept.told());
  if (!own) {
    const paper = spare(lang),
      other = await choice(
        `He can’t write in ${WORDS[lang]?.english || 'that language'} today.`,
        `Sarvam does that for him, and ${out}. This morning’s paper is already printed.`,
        paper.lang === lang ? 'Read today’s paper' : `Read one in ${WORDS[paper.lang].english}`,
        'Go back',
      );
    return other ? ready(paper) : tell();
  }
  const ours = ownVerdict(text);
  if (ours === 'gentle') return sorry('gentle');
  if (!by.did.cleared && ours === 'print') by.take({ verdict: 'print', by: 'list' });
  if (!by.did.cleared) {
    if (!(await permission())) return tell();
    by.permit();
  }
  by.hand();
  kept.tell(own.picks);
  who = by;
  show('press');
  $('pressSay').textContent =
    why === 'full'
      ? 'Sarvam’s new stories are used up for today, so this one is written by hand.'
      : 'Sarvam is not answering, so this one is written by hand.';
  desk('cleared');
  desk('written');
  document.querySelector('[data-desk=voiced]').hidden = true;
  const news = { ...own, live: true };
  ready(news, {
    by,
    greeted,
    silent: true,
    voice: voice(() => null, false),
    laid: async () => {},
    get: async part => news[part],
    stop() {},
    get credit() {
      return by.line();
    },
  });
}
async function ready(news, live = null) {
  // a finished paper goes through the press
  if (!live) document.querySelector('.desks').hidden = true; // nobody there did any work on this one
  if (!live) $('quote').textContent = $('pressSay').textContent = '';
  show('press');
  room(0.4);
  now.sound.press(1);
  await paper.set(news, news.lang, { keep: true });
  paper.S.seen = 0;
  paper.glide('seen', 1, 0.7);
  paper.roll(1, 1.2, 3);
  paper.drop('headline');
  await quiet(rest(1300));
  now.sound.press(0);
  if (now.scene === 'press') {
    now.sound.hum('cut');
    paper.cut();
  }
  await quiet(rest(live ? 2100 : 600)); // long enough to read why
  if (now.scene === 'press') round(news, live).then(ended).catch(oops);
}

// ---------- the questions, and the two times nothing is printed
function choice(title, say, yes, no) {
  $('askBig').textContent = title;
  $('askSay').textContent = say;
  $('yes').textContent = yes;
  $('no').textContent = no;
  show('ask');
  now.sound.press(0);
  paper.look(0, 0);
  return during(
    new Promise(r => {
      $('yes').onclick = () => r(true);
      $('no').onclick = () => r(false);
    }),
  );
}
const permission = () =>
  choice(
    'Is this one all right to laugh about?',
    'He only prints small things that everyone at the table can enjoy.',
    'Yes, print it',
    'No, leave it',
  );
async function another(text) {
  const hindi = await choice(
    'He can’t read that language aloud yet.',
    'He understood every word. Which language should he print it in?',
    'Hindi',
    'English',
  );
  print({ text, into: hindi ? 'hi' : 'en', lang: hindi ? 'hi' : 'en' });
}
async function sorry(kind) {
  hush();
  now.live?.stop();
  now.live = null;
  now.sound.press(0);
  closeEars();
  $('help').hidden = kind !== 'help';
  show('sorry');
  paper.glide('feed', 0.54, 1.6);
  paper.glide('soft', 1, 1.1);
  paper.look(0, 0.35);
  $('quote').textContent = '';
  const lang = now.news?.lang in WORDS ? now.news.lang : 'en';
  now.news = { lang };
  await quiet(rest(900));
  if (now.scene === 'sorry') await quiet(utter(WORDS[lang].sad, WORDS.en.sad, { sound: clip('sad', lang) }));
}
export const cancel = () => {
  hearing = null;
};
