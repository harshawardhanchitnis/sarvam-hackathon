// One round: he reads, somebody laughs, the page gives in, and everyone laughs for one counted minute.
import {
  $,
  paper,
  now,
  kept,
  boards,
  show,
  caption,
  aside,
  bright,
  Over,
  newAct,
  endAct,
  during,
  rest,
  within,
  clip,
  lineUrl,
  recorded,
  voice,
  utter,
  stock,
  hush,
  unlock,
  openEars,
  listenFor,
  closeEars,
  awake,
  calm,
  PACE,
} from './stage.js';

const MINUTE = 60;
let clock = 0,
  held = 0,
  by = '';
export const caught = who => {
  if (now.scene === 'read' && paper.S.timer != null && paper.S.burst < 0) {
    by = who;
    endAct();
  }
};

export async function round(news, live = null) {
  // live: a paper still being written (see tell.js)
  newAct();
  now.news = news;
  now.live = live;
  now.muted = false;
  by = '';
  unlock();
  awake(true);
  bright(false);
  paper.glide('leak', 0, 0);
  paper.hold(0);
  paper.look(0, 0);
  now.voice =
    live?.voice ||
    voice(part => {
      const url = lineUrl(news, part);
      return url && now.sound.fetch(url);
    }, recorded(news));
  for (const name of ['greeting', 'sorry', 'youWin', 'youLaughed', 'breaks', 'hoho', 'cough', 'laugh']) clip(name, news.lang);
  $('duel').hidden = false;
  show('read');
  aside(now.mic ? 'He puts on his reading face.' : 'Asking for your microphone, to hear who laughs first');
  now.sound.hum('rustle', { gain: 0.6 });
  paper.glide('press', 0, 0.8);
  paper.glide('hidden', 0, 0.5);
  paper.glide('lift', 1, 0.7);
  if (paper.S.fold > 0) {
    paper.glide('fold', 0, 1.15);
    setTimeout(() => now.sound.hum('thud', { gain: 0.35, rate: 1.4 }), 900);
  }
  paper.S.wave = 0.9;
  paper.glide('wave', 0, 1.7);
  paper.aim('read', 1.3, 'headline');
  paper.glide('sun', 0.7, 1.6);
  try {
    await during(ears());
    await rest(400);
    now.ear?.learn();
    await stock('greeting');
    now.ear?.learned();
    if (live) await live.laid();
    paper.S.timer = 0;
    clock = paper.S.t;
    await duel();
    by = 'editor';
  } catch (e) {
    if (!(e instanceof Over)) throw e;
    if (!by) return;
  } // somebody laughed, or somebody left
  try {
    await giveIn();
  } catch (e) {
    if (!(e instanceof Over)) throw e;
  }
}
async function ears() {
  // no answer in eight seconds: start, and join in when it comes
  const opened = openEars().then(async mic => {
    if (!mic) return;
    if (!['read', 'club'].includes(now.scene)) return closeEars();
    listenFor(() => caught('you'));
  });
  await Promise.race([opened, new Promise(r => setTimeout(r, 8000))]);
}
async function read(part, more) {
  if (now.live && !now.news[part]) await within(now.live.get(part), 5000);
  const text = now.news[part];
  if (!text) return;
  const sound = now.voice.want(part);
  now.voice.after(part);
  await utter(text, now.news.english?.[part], { sound, part, ...more });
}

// Sentences are read perfectly straight. Everything funny happens in the silences.
async function duel() {
  await read('headline');
  await rest(250);
  await read('lead');
  paper.hold(0.16);
  await rest(200);
  aside('He looks at the page. Then at you.');
  paper.look(0.7, 1);
  await rest(750);
  paper.look(0, 0);
  paper.hold(0.3);
  await rest(850);
  const jokes = [];
  for (const joke of ['statement', 'expert']) if (await has(joke)) jokes.push(joke);
  if (jokes.length > 1) await coughing(jokes.shift());
  if (jokes.length) await swelling(jokes[0]);
  await rest(600);
  if (await has('weather')) await read('weather', { fast: true });
  await rest(250);
  await read('correction_setup');
  paper.hold(0.98);
  aside('He is not going to make it.');
  await rest(1200);
  paper.slip();
  await rest(300);
  await read('correction_punch');
  paper.hold(1.15);
  closer(1.4);
  await rest(700);
  paper.slip();
  await rest(900);
  await stock('breaks'); // "Excuse me. I cannot read this." Then he goes
  paper.slip();
  await rest(450);
}
// A paper from Sarvam leaves out a joke that was not good enough
async function has(joke) {
  const part = joke === 'weather' ? joke : joke + '_setup';
  if (now.live && now.news[part] === undefined) await within(now.live.get(part), 5000);
  return !!now.news[part];
}
async function coughing(joke) {
  await read(joke + '_setup');
  paper.hold(0.42);
  await rest(260);
  aside('He coughs.');
  cough();
  await rest(900);
  await stock('sorry');
  await read(joke + '_punch');
  paper.hold(0.5);
  await rest(700);
}
async function swelling(joke) {
  await read(joke + '_setup');
  paper.hold(0.95);
  paper.look(-0.5, 0.6);
  aside('A long silence. The page is swelling.');
  closer(1.9);
  await rest(1300);
  paper.slip();
  paper.look(0, 0);
  await rest(1500);
  closer(0);
  paper.hold(0.5);
  await read(joke + '_punch');
  paper.hold(0.72);
}
const closer = secs => {
  if (!calm) paper.glide('push', secs ? 1 : 0, secs || 0.8);
};
async function cough() {
  now.ear?.deaf(900, -100);
  paper.slip();
  paper.ring(0.6);
  const c = await clip('cough', now.news.lang);
  if (c) now.sound.play(c);
  else now.sound.hum('cough', { gain: 0.75 });
}

async function giveIn() {
  newAct();
  hush();
  held = Math.max(1, Math.round(paper.S.t - clock));
  paper.S.timer = held;
  const own = await Promise.race([clip('laugh', now.news.lang), null]);
  now.ear?.deaf(own ? own.duration * 1000 : 1700);
  if (own) now.sound.play(own);
  else now.sound.hum('haha', { gain: 0.42, late: 0.12 });
  now.sound.hum('pop', { gain: 0.7 });
  navigator.vibrate?.([30, 40, 30, 40, 140]);
  paper.burst();
  $('duel').hidden = true;
  setTimeout(() => bright(true), calm ? 0 : 420);
  kept.laughed();
  boards({ slow: true, click: () => now.sound.hum('flap', { gain: 0.16 }) });
  caption(by === 'editor' ? 'He broke first. You win.' : `Caught at ${secondsOf(held)}.`);
  await rest(own ? Math.max(2300, own.duration * 1000 + 200) : 2300);
  await stock(by === 'editor' ? 'youWin' : 'youLaughed');
  await rest(200);
  await club();
}
const secondsOf = n => `${n} second${n === 1 ? '' : 's'}`;

// The laughing club. He calls, everyone answers, and only the seconds somebody is laughing are counted.
const SETS = [
  // what the club does, what to call it, how to do it, seconds to answer, times
  ['clap', 'Clap along', 'He calls ho ho. You answer ha ha ha.', 2.4, 4],
  ['sky', 'Arms up', 'Laugh at the ceiling.', 4, 3],
  ['phone', 'Pick up the phone', 'Whoever called is very funny.', 4, 3],
  ['belly', 'Hold your belly', 'Don’t stop until he does.', 15.4, 1],
];
export let count = null;
async function club() {
  count = { began: paper.S.t, mine: 0, club: 0, open: 0, next: 0, answering: false, holding: false, helped: false, silent: false };
  show('club');
  paper.sweep();
  paper.score(0);
  paper.left(MINUTE);
  paper.aim('club', 1.2);
  paper.glide('clock', 1, 1.2);
  const call = await Promise.race([clip('hoho', now.news.lang), null]);
  try {
    for (const [move, name, how, gap, times] of SETS)
      for (let i = 0; i < times; i++) {
        if (!i) {
          $('move').textContent = name;
          $('how').textContent = how;
        }
        count.answering = false;
        paper.phase('call', move);
        const said = Math.max(1, (call?.duration || 0) + 0.08);
        now.ear?.deaf((call?.duration || 0.95) * 1000 + 60, -60);
        if (call) now.sound.play(call);
        else now.sound.hum('hoho', { gain: 0.8 });
        now.speaking = call ? 'heard' : 'calling';
        await rest(said * 1000);
        now.speaking = '';
        paper.phase('answer', move);
        count.answering = true;
        await rest((gap + 1 - said) * 1000); // a minute stays a minute
      }
  } catch (e) {
    if (!(e instanceof Over)) throw e;
    if (!count) return;
    newAct();
  } // finished early
  finish();
}
// The page says it is listening only while the sound model really is. Until then, and without a microphone, there is the button.
let shown = '';
function admit(hears) {
  const state = !now.ear ? 'none' : hears ? 'on' : now.ear.silent ? 'silent' : 'soon';
  if (state !== shown) {
    shown = state;
    $('ear').hidden = state === 'none';
    $('ear').classList.toggle('soon', state !== 'on');
    $('ear').lastChild.data = { on: 'Listening for a laugh', silent: 'Your microphone is silent' }[state] || 'Not listening yet';
  }
  // A finger that is on the button is never left holding nothing. And if nobody has been heard for a while, the button comes back to help.
  const button = !hears || !!count?.holding || !!count?.helped;
  if ($('hold').hidden === button) $('hold').hidden = !button;
}
export function counting(dt) {
  // once a frame: only what is laughed in the gaps
  const hears = !!now.ear?.ready,
    c = count;
  admit(hears);
  if (!c) return;
  const at = paper.S.t - c.began,
    heard = c.answering && (c.holding || now.ear?.laughing),
    club = c.answering && !hears && !c.mine;
  if (c.answering) c.open += dt;
  c.silent = !!now.ear?.silent;
  if (hears && !c.mine && c.open - c.club > 8) c.helped = true;
  if (heard) c.mine += dt;
  if (club) c.club += dt;
  paper.tick(at, heard || club);
  paper.left(Math.max(0, Math.ceil(MINUTE - at)));
  paper.score(Math.floor(c.mine || (now.mic ? 0 : c.club))); // with a microphone on, only what is yours, or it would seem to hear you
  if ((heard || club) && at > c.next) {
    c.next = at + 0.36;
    paper.laugh(now.ear?.laughing ? Math.min(1, now.ear.level * 7) : 0.35 + 0.4 * Math.random());
  }
}
function finish() {
  const n = Math.round(count.mine),
    theirs = Math.round(count.club),
    missed = theirs > 8, // laughing time that went by before the page could hear
    hadMic = !!now.mic,
    silent = count.silent;
  count = null;
  paper.settle();
  paper.S.hand = -9;
  kept.laughed(n);
  hush();
  closeEars();
  now.result = { held, by, seconds: n || theirs, mine: n > 0 };
  $('result').textContent = by === 'editor' ? 'You win. He broke first.' : `You lasted ${secondsOf(held)}.`;
  $('detail').textContent =
    n > 0
      ? `Then you laughed for ${secondsOf(n)}. That was today’s workout.`
      : hadMic && (missed || silent)
        ? `${theirs > 0 ? `Then the club laughed for ${secondsOf(theirs)}. ` : ''}${silent ? 'Your microphone sent no sound.' : 'The page couldn’t hear you yet.'} Next time, hold the button while you laugh.`
        : hadMic
          ? 'It didn’t hear anyone laugh in the minute after. Try it with someone else at the table.'
          : theirs > 0
            ? `Then the club laughed for ${secondsOf(theirs)}. Allow the microphone next time, and the seconds will be yours.`
            : 'The minute of laughing was skipped. The paper has noticed.';
  $('imprint').textContent = now.live?.credit || '';
  show('end');
  paper.aim('end', 1.4);
  boards({ slow: true, click: () => now.sound.hum('flap', { gain: 0.12 }) });
  awake(false);
  const done = now.result; // the stamp has to be earned: the club's seconds do not count
  if (done.mine)
    setTimeout(() => {
      if (now.scene !== 'end' || now.result !== done) return;
      paper.stamp();
      now.sound.hum('stamp', { gain: 0.7, rate: 0.62, late: 0.14 });
      navigator.vibrate?.(45);
    }, 1500 / PACE);
}
export const drop = () => {
  count = null;
  by = '';
};
