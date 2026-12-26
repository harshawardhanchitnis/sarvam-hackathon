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
  quietly,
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
import { after, warm } from './ear.js';
import { LOUD } from './sound.js';
import { LINES } from './words.js';
import { CRACKS } from './recorded.js';
import { BEAT, GROUPS } from '../shared/band.js';

const TUNE = [1, 1.125, 1.25, 1.5, 1.667, 2, 2.25, 2.5, 3, 3.333, 4]; // whoever joins later sounds higher
const MINUTE = 60,
  HOLD = 0.26; // how long it holds its breath before it gives in
let clock = 0,
  held = 0,
  by = '',
  broke = false, // his own voice has begun to go. From here he has lost, whoever laughs with him
  laughed = false; // out loud, in a voice
export const caught = who => {
  if (now.scene === 'read' && paper.S.timer != null && paper.S.burst < 0) {
    by = broke ? 'editor' : who;
    endAct();
  }
};

const AWAY = 'His voice is away, so he is mouthing it.';
export async function round(news, live = null) {
  // live: a paper still being written (see tell.js)
  newAct();
  now.news = news;
  now.live = live;
  now.read = false; // whether his voice has read a line of this paper
  $('away').hidden = true;
  $('away').textContent = AWAY;
  by = '';
  broke = laughed = false;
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
  // his voice first, then what hears you, then the band: on a slow line the reading does not wait for the rest
  const voices = recorded(news) ? Promise.allSettled(LINES.map(now.voice.want)) : new Promise(r => setTimeout(r, 2500));
  after(voices);
  warm().catch(() => {});
  $('duel').hidden = false;
  show('read');
  if (!live?.greeted) aside(now.mic ? 'He puts on his reading face.' : 'Asking for your microphone, to hear who laughs first');
  else caption('');
  now.sound.room(true);
  now.sound.hum('rustle');
  paper.glide('press', 0, 0.8);
  paper.glide('hidden', 0, 0.5);
  paper.glide('lift', 1, 0.7);
  if (paper.S.fold > 0) {
    paper.glide('fold', 0, 1.15);
    setTimeout(() => now.sound.hum('thud', { gain: LOUD.unfold, rate: 1.4 }), 900);
  }
  paper.S.wave = 0.9;
  paper.glide('wave', 0, 1.7);
  paper.aim('read', 1.3, 'headline');
  paper.glide('sun', 0.7, 1.6);
  try {
    await during(ears());
    voices.then(() => now.sound.band?.load({ mic: !!now.mic }));
    await rest(live?.greeted ? 350 : 200);
    if (!live?.greeted) {
      now.ear?.learn();
      await stock('greeting');
      now.ear?.learned();
    }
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
    listenFor(() => broke || caught('you')); // whoever laughs along with him does not cut him short
  });
  await Promise.race([opened, new Promise(r => setTimeout(r, 8000))]);
}
async function read(part, more) {
  if (now.live && !now.news[part]) await within(now.live.get(part), 5000);
  const text = now.news[part];
  if (!text) return;
  await now.live?.laid(part); // on the page before he reads it
  const sound = now.voice.want(part);
  now.voice.after(part);
  await utter(text, now.news.english?.[part], { sound, part, ...more });
}

// Sentences are read perfectly straight. Everything funny happens in the silences.
async function duel() {
  await read('headline');
  // the headline is the first joke, and here is the first small leak: from the start everybody knows what is going to happen to him
  aside('He looks at the page. Then at you.');
  paper.look(0.7, 1);
  paper.hold(0.55);
  closer(0.8, 0.5);
  await rest(600);
  paper.look(0, 0);
  leak();
  await rest(320);
  paper.hold(0.12); // and nothing happened. He is a serious man
  back(0.7);
  await rest(280);
  await read('lead');
  paper.hold(0.34);
  await rest(650);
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
  slip();
  await rest(300);
  await read('correction_punch');
  paper.hold(1.15);
  closer(1.4);
  await rest(700);
  slip();
  await rest(900);
  await breaking();
  slip();
  now.sound.swell(1.5);
  await rest(1250);
}
// "Excuse me. I cannot read this." Where an actor recorded it, his voice goes halfway through, and the page goes with it
async function breaking() {
  broke = true;
  const at = !now.live?.silent && CRACKS[now.news.lang]; // a voice that is away cannot crack
  if (at)
    quietly(
      (async () => {
        if (!(await during(clip('breaks', now.news.lang)))) return;
        await rest(at * 1000);
        paper.hold(1.2);
        paper.slip();
        aside('His voice cracks.');
      })(),
    );
  await stock('breaks');
}
// Something gets out past his moustache. A leak is only a little of it
const slip = () => {
  paper.slip();
  now.sound.slip();
};
const leak = () => {
  paper.slip(0.45);
  now.sound.slip(0.55);
};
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
  await rest(Math.max(750, (await cough()) * 1000 + 150)); // whatever he says next would cut the cough off
  await stock('sorry');
  await read(joke + '_punch');
  paper.hold(0.68);
  closer(1, 0.6);
  await rest(1000);
  leak();
  await rest(500);
  back(0.8);
  paper.hold(0.3);
  await rest(250);
}
async function swelling(joke) {
  await read(joke + '_setup');
  paper.hold(0.95);
  paper.look(-0.5, 0.6);
  aside('A long silence. The page is swelling.');
  closer(1.9);
  now.sound.swell();
  await rest(1900);
  slip();
  paper.look(0, 0);
  await rest(1000);
  back(0.8);
  paper.hold(0.5);
  await read(joke + '_punch');
  paper.hold(0.72);
}
// The camera leans in on his face, and back again
const closer = (secs, near = 1) => {
  if (!calm) paper.glide('push', near, secs);
};
const back = secs => closer(secs, 0);
async function cough() {
  // how many seconds it lasts
  const own = await Promise.race([clip('cough', now.news.lang), null]);
  now.ear?.deaf((own ? own.duration * 1000 : 700) + 200, -100);
  paper.slip();
  paper.ring(0.6);
  if (own) {
    now.sound.play(own, { gain: LOUD.coughs });
    $('away').textContent = 'His voice is away. The cough stayed.';
  }
  return own ? own.duration : now.sound.hum('cough');
}

async function giveIn() {
  newAct();
  hush();
  now.sound.room(false);
  held = Math.max(1, Math.round(paper.S.t - clock));
  paper.S.timer = held;
  // a held breath, and then everything at once: the band, the page and his mouth
  const wait = calm ? 0 : HOLD,
    { band, ctx } = now.sound;
  if (PACE === 1) band?.burst(ctx.currentTime + wait);
  paper.burst(wait);
  const own = await Promise.race([clip('laugh', now.news.lang), null]);
  laughed = !!own;
  // he has mouthed his paper, and the laugh is a recording. So that is when his voice came back, and it stays for what he says next
  const back = laughed && !$('away').hidden;
  if (back && now.live) now.live.silent = false;
  if (back) $('away').hidden = true;
  now.ear?.deaf((own ? own.duration * 1000 : 1700) + wait * 1000);
  if (own) now.sound.play(own, { gain: LOUD.laughs, late: wait });
  else now.sound.hum('haha', { late: wait + 0.04 });
  now.sound.hum('pop', { late: wait });
  if (!calm) now.sound.hum('clatter', { late: wait });
  setTimeout(() => navigator.vibrate?.([30, 40, 30, 40, 140]), wait * 1000);
  $('duel').hidden = true;
  setTimeout(() => bright(true), calm ? 0 : wait * 1000 + 360);
  kept.laughed();
  boards({ slow: true, click: () => now.sound.hum('flap') });
  caption(by === 'editor' ? 'He broke first. You win.' : `Caught at ${secondsOf(held)}.`, back ? 'His voice came back for this.' : '');
  await rest(own ? Math.max(2600, (wait + own.duration) * 1000) : 2600);
  band?.level(0.35);
  await stock(by === 'editor' ? 'youWin' : 'youLaughed');
  band?.level(1);
  await rest(200);
  await club();
}
const secondsOf = n => `${n} second${n === 1 ? '' : 's'}`;

// The minute keeps the band's time: 144 beats. Without the band, or without any sound, the paper's own clock keeps it.
function metronome() {
  const { sound } = now,
    { ctx } = sound,
    heard = !sound.silent && PACE === 1;
  const starts = heard ? sound.band.minute({ mic: !!now.mic }) : null,
    playing = starts != null,
    behind = () => ctx.outputLatency || ctx.baseLatency || 0; // what you hear left the page a moment ago
  let ahead = playing ? ctx.currentTime - paper.S.t : 0;
  const time = () => {
    // a phone call stops the sound clock. The minute goes on
    if (playing && ctx.state === 'running') ahead = ctx.currentTime - paper.S.t;
    return paper.S.t + ahead;
  };
  const at = starts ?? time() + 0.6;
  const m = {
    playing,
    when: n => at + n * BEAT, // on the sound clock, for putting a sound exactly on a beat
    beat: () => (time() - at) / BEAT,
    seen: () => (time() - at - (playing ? behind() : 0)) / BEAT,
    async until(n) {
      for (let left; (left = (n - m.beat()) * BEAT) > 0;) await rest(Math.min(left * 1000, 400));
    },
  };
  return m;
}

// The laughing club. He calls, everyone answers, and only the seconds somebody is laughing are counted.
const SETS = [
  // what the club does, what to call it, how to do it, and which of the band's groups it takes
  ['clap', 'Clap along', 'He calls ho ho. You answer ha ha ha.', 0],
  ['sky', 'Arms up', 'Laugh at the ceiling.', 4],
  ['phone', 'Pick up the phone', 'Whoever called is very funny.', 7],
  ['belly', 'Hold your belly', 'Don’t stop until he does.', 10],
];
export let count = null;
async function club() {
  const m = metronome();
  keeping = m;
  count = { m, mine: 0, club: 0, open: 0, next: 0, joined: 0, answering: false, holding: false, helped: false, silent: false };
  let set = null;
  const exercise = next => {
    if (next === set) return;
    set = next;
    $('move').textContent = set[1];
    $('how').textContent = set[2];
  };
  exercise(SETS[0]);
  show('club');
  paper.sweep();
  paper.score(0);
  paper.left(MINUTE);
  paper.aim('club', 1.2);
  paper.glide('clock', 1, 1.2);
  const call = await Promise.race([clip('hoho', now.news.lang), null]);
  try {
    for (const [i, [from]] of GROUPS.entries()) {
      const next = SETS.findLast(q => q[3] <= i);
      await m.until(from - 0.3); // a little early, so that the sound can be put exactly on the beat
      exercise(next);
      now.ear?.deaf(2 * BEAT * 1000, 0.3 * BEAT * 1000 - 60);
      if (call && m.playing) now.sound.call(call, m.when(from), BEAT);
      else now.sound.hum('hoho', { gain: LOUD.hohoMade, late: 0.3 * BEAT });
      await m.until(from);
      count.answering = false;
      paper.phase('call', set[0], from);
      now.speaking = 'calling';
      await m.until(from + 2);
      now.speaking = '';
      paper.phase('answer', set[0], from + 2);
      count.answering = true;
    }
    await m.until(MINUTE / BEAT - 0.6);
    if (m.playing) now.sound.band.finale(); // it joins on by itself, exactly when the minute is over
    await m.until(MINUTE / BEAT);
  } catch (e) {
    if (!(e instanceof Over)) throw e;
    if (!count) return;
    newAct(); // finished early: the band comes in on the next beat
    const at = m.playing ? now.sound.band.finale() : null;
    if (at) await quietly(rest(Math.max(0, at - now.sound.ctx.currentTime) * 1000)); // tapped twice: then at once
    if (now.scene !== 'club' || !count) return;
  }
  finish(m);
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
// The clock on the wall, louder when nobody speaks
let second = 0;
function ticking() {
  if (now.scene !== 'read' || paper.S.timer == null || paper.S.burst >= 0) return;
  const s = Math.floor(paper.S.timer);
  if (s !== second && s) now.sound.tick(!now.speaking);
  second = s;
}
let keeping = null; // the metronome, for as long as something moves to it
export function counting(dt) {
  // once a frame: only what is laughed in the gaps
  const hears = !!now.ear?.ready,
    c = count;
  admit(hears);
  ticking();
  if (keeping) paper.beat(keeping.seen());
  if (!c) return;
  const at = Math.max(0, c.m.seen() * BEAT),
    heard = c.answering && (c.holding || now.ear?.laughing),
    club = c.answering && !hears && !c.mine;
  dt = Math.min(1, at - (c.at ?? at)); // by the band's clock, so that a slow phone loses no seconds
  c.at = at;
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
    paper.laugh(now.ear?.laughing ? Math.min(1, now.ear.level * 7) : 0.35 + 0.4 * Math.random(), heard);
  }
  // laughing is catching: every few seconds of it bring one more of the club out of the photograph
  if (Math.max(c.mine, c.club) >= 2 + c.joined * 4.4) {
    const lands = paper.join();
    if (lands) now.sound.hum('tok', { late: lands, rate: TUNE[c.joined++ % TUNE.length] });
  }
}
function finish(m) {
  const n = Math.round(count.mine),
    theirs = Math.round(count.club),
    missed = theirs > 8, // laughing time that went by before the page could hear
    hadMic = !!now.mic,
    silent = count.silent;
  count = null;
  paper.score(n || theirs); // the same number everywhere: on the paper, on the board and in the sentence
  paper.left(0);
  // the last picture: a flash, everybody holds still, and then they dance for as long as the band plays (11 bars, with two hits at the end)
  keeping = m;
  if (m.playing) paper.portrait(46, [44, 45.5]);
  else paper.portrait(10);
  now.sound.hum('shutter');
  navigator.vibrate?.(60);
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
  const read = now.live?.credit || (now.read && !now.live ? 'Read by Bulbul, a voice from Sarvam.' : '');
  $('imprint').textContent = [read, laughed && 'Laughed by Sarvam’s latest TTS model.'].filter(Boolean).join(' ');
  const next = now.tomorrow?.();
  $('tomorrow').textContent = next ? 'Tomorrow’s paper: ' : '';
  if (next) $('tomorrow').append(Object.assign(document.createElement('span'), { lang: next.lang, textContent: next.headline }));
  show('end');
  paper.aim('end', 1.4);
  boards({ slow: true, click: () => now.sound.hum('flap') });
  awake(false);
  const done = now.result; // the stamp has to be earned: the club's seconds do not count
  if (done.mine)
    setTimeout(
      () => {
        if (now.scene !== 'end' || now.result !== done) return;
        paper.stamp();
        now.sound.hum('stamp', { rate: 0.62, late: 0.14 });
        navigator.vibrate?.(45);
      },
      (4 * BEAT * 1000 - 170) / PACE,
    ); // on the first beat of the next bar
}
export const drop = () => {
  count = keeping = null;
  by = '';
};
