// The cover, the buttons and the frames. The round itself is in round.js, and telling him your news is in tell.js.
import './old.js';
import { $, ASK, PACE, calm, paper, now, kept, boards, show, room, bright, newAct, endAct, unlock, leave, recorded } from './stage.js';
import { round, caught, count, counting, drop } from './round.js';
import { tell, talk, print, hear, cancel, setUp, EXAMPLES } from './tell.js';
import { NEWS, edition, papersFor } from './news.js';
import { frontPage, hand } from './share.js';
import { WORDS } from './words.js';
import { warm } from './ear.js';
import { LOUD } from './sound.js';
import { BEAT } from '../shared/band.js';
import './report.js';

// ---------- the cover: he can hardly hold it in as it is
let lang = 'hi',
  next = 0,
  snort = 0;
if (kept.read().first == null) kept.write({ first: kept.today() });
const pile = () => [...NEWS.filter(n => n[lang]), ...NEWS.filter(n => !n[lang])].map(n => n.id), // what there is in this language, and then the rest in English
  choice = () => papersFor(pile(), kept.today() - kept.read().first, kept.today(), kept.read().read),
  take = id => {
    const n = NEWS.find(q => q.id === id);
    return edition(n, n[lang] ? lang : 'en');
  },
  today = () => take(choice().now),
  spare = (want = lang) => {
    // one he has recorded, for when Sarvam cannot help: in the language they told him their story in, if there is one
    const news = today(),
      read = n => n[want] && recorded({ id: n.id, lang: want });
    if (news.lang !== want || !recorded(news)) {
      const own = NEWS.find(n => n.id === news.id && read(n)) || NEWS.find(read);
      if (own) return edition(own, want);
    }
    return recorded(news) ? news : edition(NEWS[0], 'en');
  };
async function cover() {
  drop();
  cancel();
  leave();
  newAct();
  bright(false);
  document.body.classList.remove('practice');
  const news = (now.news = today()),
    here = () => now.news === news && now.scene === 'cover';
  next = Infinity;
  boards();
  show('cover');
  if (paper.drain(0.7)) {
    // tomorrow is another day. The colour runs back into his mouth, and the old paper is taken away
    await new Promise(r => setTimeout(r, 640));
    if (!here()) return;
    paper.glide('hidden', -1.15, 0.36, u => u * u);
    await new Promise(r => setTimeout(r, 380));
    if (!here()) return;
  }
  paper.reset();
  paper.S.sun = 1;
  paper.S.hidden = 1;
  paper.aim('cover', 0);
  await paper.set(news, news.lang, { printed: ['headline', 'deck'], soon: true });
  if (!here()) return;
  paper.toss(0.55);
  now.sound?.hum('thud', { gain: LOUD.land, rate: 1.2, late: 0.5 });
  next = paper.S.t + 2.9;
  snort = 0;
}
let tickled = 0; // 0 to 1: rub his moustache, or poke him
function tickle(by) {
  if (calm || now.scene !== 'cover' || snort) return;
  tickled += by;
  if (tickled < 1) return;
  tickled = 0;
  next = paper.S.t - 1.5; // that did it
  snort = 0;
  now.sound?.hum('cough', { gain: LOUD.snort, rate: 1.25 });
}
function tease(dt) {
  // a snort of colour, swallowed again
  if (calm || now.scene !== 'cover') return;
  const u = paper.S.t - next;
  tickled *= Math.exp(-dt * 0.9);
  if (u < 0) return paper.hold(tickled > 0.1 ? 0.2 + tickled * 0.9 : 0);
  if (u < 1.5) paper.hold(0.25 + u * 0.55);
  else if (!snort) {
    snort = 1;
    paper.slip();
    paper.glide('leak', 92 + Math.random() * 40, 0.32, x => 1 - (1 - x) ** 3);
  } else if (u > 2.5 && snort === 1) {
    snort = 2;
    paper.hold(0);
    paper.glide('leak', 0, 0.9);
  } else if (u > 3.6) {
    snort = 0;
    next = paper.S.t + 5.5 + Math.random() * 3;
  }
}

// ---------- buttons
const oops = e => {
  console.error(e);
  cover();
}; // whatever breaks, there is always a paper on the table
const start = () => {
    unlock();
    round(today()).then(ended).catch(oops);
  },
  home = () => cover();
const ended = () => {
  if (now.scene !== 'end') return;
  makePicture();
  if (!now.news.live) kept.write({ read: { ...kept.read().read, [now.news.id]: kept.today() } });
}; // the first paper anyone sees is the best one, then the next
const speak = l => {
    lang = $('lang').value = $('lang').lang = l;
    setUp({ spare, lang, ended, oops, met });
  },
  // Whoever tells a story in Tamil gets the next papers in Tamil too, unless they have chosen a language themselves
  met = l => {
    if (l !== lang && l !== 'en' && langs.includes(l) && !kept.read().lang) speak(l);
  };
now.tomorrow = () => {
  const { tomorrow } = choice();
  return tomorrow && take(tomorrow);
};
$('go').onclick = start;
$('warn').open = matchMedia('(min-width: 900px) and (min-height: 760px)').matches; // where there is room, all of it shows
$('stop').onclick = $('back').onclick = $('enough').onclick = home;
$('mine').onclick = () => caught('you');
$('skip').onclick = () => endAct();
const silence = off => {
  $('hush').classList.toggle('silent', off);
  $('hush').ariaLabel = off ? 'Turn the sound on' : 'Turn the sound off';
  if (now.sound) now.sound.off = off;
};
silence(!!kept.read().off);
$('hush').onclick = () => {
  const off = !kept.read().off;
  kept.write({ off });
  silence(off);
};
$('again').onclick = () => cover();
for (const id of ['tell-me', 'own', 'smaller'])
  $(id).onclick = () => {
    drop();
    unlock();
    tell(lang).catch(oops);
  };
$('talk').onclick = talk;
$('typed').onsubmit = e => {
  e.preventDefault();
  const text = $('story').value.trim();
  if (text.length > 3) {
    $('story').blur();
    print({ text, lang });
  }
};
$('story').oninput = e => paper.look(Math.min(1, e.target.value.length / 16 - 1), 1); // he reads along as you type
$('story').onfocus = () => paper.look(-1, 1);
$('chips').innerHTML = EXAMPLES.map(t => `<button type="button">${t}</button>`).join('');
$('chips').onclick = e => {
  if (e.target.tagName === 'BUTTON') print({ text: e.target.textContent, lang });
};
let picture = null; // made while they read the result, because sharing must follow the tap at once
const makePicture = () => {
  picture = frontPage({ paper, news: now.news, result: now.result }).catch(e => {
    console.error(e);
    return null;
  });
};
$('share').onclick = async () => {
  const file = await picture;
  if (!file) return;
  const how = await hand(file, `First to laugh loses. We held out ${now.result.held} seconds.`);
  if (how === 'saved') {
    $('share').textContent = 'Saved';
    setTimeout(() => {
      $('share').textContent = 'Share the front page';
    }, 2200);
  }
};
const hold = on => e => {
  if (count) count.holding = on;
  if (on && e.pointerId != null) $('hold').setPointerCapture?.(e.pointerId);
};
$('hold').onpointerdown = hold(true);
$('hold').onpointerup = $('hold').onpointercancel = hold(false);
$('hold').oncontextmenu = e => e.preventDefault();
$('hold').onkeydown = e => {
  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault();
    if (count) count.holding = true;
  }
};
$('hold').onkeyup = hold(false);
addEventListener('keydown', e => {
  if (e.key === 'Escape' && now.scene !== 'cover') cover();
  if (e.key.toLowerCase() === 'l' && !e.repeat && now.scene === 'read') caught('you');
});

const langs = Object.keys(WORDS).filter(l => NEWS.some(n => n[l]));
$('lang').innerHTML = langs.map(l => `<option value="${l}" lang="${l}">${WORDS[l].name}</option>`).join('');
// what they chose, or the first Indian language their phone asks for, or Hindi
speak(
  [kept.read().lang, ...(navigator.languages || []).map(l => l.toLowerCase().split('-')[0]).filter(l => l !== 'en')].find(l => langs.includes(l)) ||
    'hi',
);
$('lang').onchange = e => {
  kept.write({ lang: e.target.value });
  speak(e.target.value);
  cover();
};

// his eyes follow you. Rub his face and he struggles, poke it and he twitches, tap anywhere else on the paper and it opens
const inside = (p, b, more = 0) => p.x > b.x - more && p.x < b.x + b.w + more && p.y > b.y - more && p.y < b.y + b.h + more,
  FOLDED = { x: 0, y: 0, w: 390, h: 332 };
let rubbed = null;
addEventListener(
  'pointermove',
  e => {
    if (e.pointerType === 'mouse') paper?.tilt((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    if (now.scene === 'cover' || (now.scene === 'tell' && e.pointerType === 'mouse')) paper.watch(e.clientX, e.clientY);
    if (now.scene === 'cover') {
      const p = paper.at(e.clientX, e.clientY),
        face = inside(p, paper.AT.editor, -12);
      if (face && rubbed) tickle(Math.min(30, Math.hypot(p.x - rubbed.x, p.y - rubbed.y)) * 0.0011);
      rubbed = face ? p : null;
      $('paper').style.cursor = inside(p, FOLDED) ? 'pointer' : '';
    } else if ($('paper').style.cursor) $('paper').style.cursor = '';
  },
  { passive: true },
);
// tilt the phone and the paper leans with it. However it is being held counts as level
let level = null;
addEventListener('deviceorientation', e => {
  if (calm || e.gamma == null || !paper) return;
  const turn = screen.orientation?.angle || 0,
    is = turn === 90 ? [e.beta, -e.gamma] : turn === 270 ? [-e.beta, e.gamma] : [e.gamma, e.beta];
  level ||= [...is];
  const [x, y] = is.map((v, i) => {
    const off = v - level[i];
    level[i] += Math.abs(off) > 60 ? off : off * 0.012;
    return Math.max(-1, Math.min(1, off / 20));
  });
  paper.tilt(x, y);
});
let down = null;
$('paper').onpointerdown = e => {
  down = [e.clientX, e.clientY];
};
$('paper').onpointerup = e => {
  if (down && now.scene === 'cover' && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 9) {
    const p = paper.at(e.clientX, e.clientY);
    if (!calm && inside(p, paper.AT.editor)) {
      unlock();
      paper.slip();
      tickle(0.4);
    } else if (inside(p, FOLDED)) start();
  }
  down = null;
};

// ---------- frames
let last = 0,
  since, // when it could first have been thrown
  frames = 0,
  spent = 0,
  quality = 1;
function frame(t) {
  requestAnimationFrame(frame);
  if (document.hidden) {
    last = 0;
    return;
  }
  // the paper is thrown in when the graphics card can catch it, and onto wood: that is waited for a second and a half at most
  if (!paper.ready || (!now.first && !paper.wooden && t < (since ??= t) + 1500)) return void (last = 0);
  const real = last ? (t - last) / 1000 : 1 / 60;
  last = t;
  advance(Math.min(0.25, real) * PACE);
  paper.draw();
  if (!now.first) {
    now.first = performance.now();
    document.body.classList.add('drawn');
  }
  if (real < 0.5) {
    const part = now.scene === 'read' && paper.S.burst >= 0 ? 'burst' : now.scene, // for report.js
      p = (now.frames[part] ??= { n: 0, secs: 0, slow: 0 });
    p.n++;
    p.secs += real;
    if (real > 0.034) p.slow++;
    frames++;
    spent += real;
  }
  if (frames >= 45) {
    if (spent / frames > 0.027 && quality > 0.5 && !ASK.has('sharp')) {
      quality *= 0.82;
      now.quality = quality;
      paper.quality(quality);
    }
    frames = spent = 0;
  } // a slow phone gets a softer picture, never a slower one
}
function advance(dt) {
  const t = paper.S.t,
    s = now.speaking;
  paper.voice(
    s === 'heard'
      ? now.sound.level()
      : s === 'made up'
        ? Math.max(0, Math.sin(t * 19) * Math.sin(t * 7.3 + 1)) * 0.85
        : s === 'calling'
          ? Math.exp(-(((t - paper.S.phase?.at) / BEAT) % 1) * 2.4) // one "ho" on each beat
          : 0,
    s === 'heard' ? now.sound.shape() : s === 'made up' ? [Math.max(0, Math.sin(t * 5.1)), 0] : [0, 0],
  );
  for (let r = dt; r > 1e-4; r -= 0.02) paper.step(Math.min(0.02, r));
  tease(dt);
  hear(dt);
  counting(dt);
  if (paper.S.timer != null && paper.S.burst < 0) paper.S.timer += dt;
  if (now.ear) $('ear').style.setProperty('--loud', Math.min(1, now.ear.level * 9).toFixed(2));
}
addEventListener('resize', () => {
  clearTimeout(room.later);
  room.later = setTimeout(() => {
    room();
    paper.relay();
  }, 160);
});
const grown = new ResizeObserver(() => room(0.4)); // a longer line needs a taller panel
for (const s of document.querySelectorAll('main > section')) grown.observe(s);
visualViewport?.addEventListener('resize', () => {
  document.documentElement.style.setProperty('--keys', Math.max(0, innerHeight - visualViewport.height - visualViewport.offsetTop) + 'px');
}); // a keyboard on the screen lifts the panel
paper.size();
cover().then(() => {
  requestAnimationFrame(frame);
});
// What hears the laughing is 6 MB. It is fetched at the first sign that somebody wants to play, if the line is quick. Otherwise it waits
// until he has his voice (see round.js).
const quick = () => {
  const line = navigator.connection;
  if (line?.saveData) return false;
  if (line?.downlink) return line.downlink > 3; // megabits a second
  const got = performance.getEntriesByType('resource').filter(r => r.transferSize > 50000 && r.duration > 0); // an iPhone does not say, but the table has just come through the same line
  return got.some(r => r.transferSize / r.duration > 400);
};
let keen = false;
const interest = e => {
  if (keen || (e.type === 'pointerover' && !e.target.closest?.('button, select, canvas'))) return;
  keen = true;
  if (quick()) warm().catch(() => {});
};
for (const sign of ['pointerdown', 'pointerover', 'keydown', 'focusin']) addEventListener(sign, interest, { passive: true });
window.__paper = {
  paper,
  now,
  caught,
  print,
  frontPage,
  get count() {
    return count;
  },
};
