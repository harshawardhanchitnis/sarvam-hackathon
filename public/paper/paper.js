// A newspaper that is trying not to laugh. This file draws it and moves it, with WebGL2 and no library.
// It knows nothing about sound, rules or buttons: round.js tells it what to do.
//
//   const paper = Paper(canvas, { calm });                       // without WebGL2 it draws the same page flat
//   paper.space({ top, right, bottom, left });                   // the part of the screen the page may use, in CSS pixels
//   await paper.set(news, lang, { printed: ['headline'] });      // lay out an edition
//   paper.aim('cover' | 'read' | 'whole' | 'club' | 'end', seconds);
//   paper.say('lead', seconds);  paper.voice(0..1);              // print one line as it is read, and move his mouth
//   paper.hold(0..1);  paper.slip();  paper.look(x, y);          // how hard he is trying, one slip, where he looks
//   paper.burst(0.26);                                           // somebody laughed: it holds its breath that long, and gives in
//   paper.beat(b);                                               // once a frame while there is music: which beat it is, counted from the first
//   paper.phase('call' | 'answer', 'clap', 8);                   // in the minute, from beat 8: he calls, then everybody answers
//   paper.laugh(0..1, mine);  paper.tick(second, laughing);      // one more "ha" in the article, one more ray of the sun
//   paper.join();                                                // one more of the club jumps out of the photograph
//   paper.portrait();                                            // the last picture: a flash, and everybody holds still
//   paper.step(seconds);  paper.draw();                          // once a frame
import { program, grid, texture, upload, rgb } from './gl.js';
import * as GLSL from './shaders.js';
import { PAGE, AT, HUE, typeset, fonts, letters as lettersOf } from './sheet.js';
import { Engraver } from './engrave.js';
import { Actor } from './act.js';
import { CLUB, CREW } from './crowd.js';
import { BEAT } from '../shared/band.js';
import { thing, WARM } from './things.js';
import { CUTS, WIDE, NARROW, TEA } from './table.js';
import { WORDS } from './words.js';
import { clamp, mix } from './draw.js';

const MOUTH = { x: AT.editor.x + AT.editor.w * 0.5, y: AT.editor.y + AT.editor.h * 0.755 };
const smooth = u => u * u * (3 - 2 * u),
  out = u => 1 - (1 - u) ** 3,
  spring = u => 1 - Math.cos(u * 9.4) * Math.exp(-u * 5.2) * (1 - u);
const random = seed => () => {
  seed = (seed + 0x6d2b79f5) >>> 0;
  let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const minutes = secs => `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}`;
const mix3 = (a, b, u) => a.map((v, i) => mix(v, b[i], u));
const small = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

// Where the camera stands. box: the part of the page to show. turn: how the sheet leans.
const SHOTS = {
  cover: { box: [0, 0, 390, 334], turn: [-0.34, 0.12, -0.055], fill: 1 },
  read: { box: [6, -4, 378, 540], turn: [-0.1, 0.05, -0.014], fill: 1, follow: true },
  whole: { box: [0, 0, 390, 664], turn: [-0.13, 0.06, -0.022], fill: 0.98 },
  club: { box: [-6, -62, 402, 732], turn: [-0.08, 0.04, -0.012], fill: 0.97 }, // with room for the heads that look over it
  end: { box: [-6, -64, 402, 736], turn: [-0.16, 0.1, -0.035], fill: 0.95 },
  press: { box: [0, 0, 390, 664], turn: [-0.05, 0, 0], fill: 0.94 }, // coming up out of the rollers
};
// On a wide screen there is height for the whole front page, from the masthead down to the two boxes
const WIDER = { read: { box: [0, -10, 390, 556], turn: [-0.1, 0.05, -0.014], fill: 0.99 } };
// The four exercises are looked at from four sides: straight on, up at the ceiling, with the page leaning on its phone, and close by
const EXERCISES = [
  { turn: [-0.05, 0.03, -0.012], fill: 0.97 },
  { turn: [-0.44, 0.08, -0.03], fill: 1.02 },
  { turn: [-0.1, -0.24, 0.085], fill: 0.95 },
  { turn: [-0.03, 0, 0], fill: 1.03 },
].map(q => ({ ...SHOTS.club, ...q }));
// Each exercise of the minute has its own rays behind it
const RAYS = [
  ['#f6901a', '#ee8412'],
  ['#45bdb2', '#33a99e'],
  ['#f792bd', '#ef7fae'],
  ['#f0573d', '#e5472d'],
].map(a => a.map(rgb));
const ROLL = 66; // the radius of the type cylinder, in page units
const FACE = { box: [0, 76, 232, 238], turn: [-0.07, 0.05, -0.012], fill: 1 };
const HALF = { box: [2, 0, 386, 330], turn: [-0.07, 0.05, -0.012], fill: 1 }; // how near the camera goes on a wide screen
// The lowest point of the page each line needs in view.
const REACH = {
  headline: 310,
  lead: 400,
  statement_setup: 430,
  statement_punch: 440,
  expert_setup: 470,
  expert_punch: 474,
  weather: 538,
  correction_setup: 538,
  correction_punch: 538,
};

export function Paper(canvas, { calm = false } = {}) {
  let gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' }),
    flat = gl ? null : canvas.getContext('2d');
  const MOST = 1100,
    cards = new Float32Array(MOST * 16);
  let P,
    sunlight, // the small picture of the light in the room
    mesh,
    pics,
    buffer,
    engraver = null,
    cutAt = {}, // when each picture was cut last, and what it showed
    built = false,
    lost = false; // things on the graphics card
  let plain = null; // the old drawings, for a browser without 3D
  const flatten = () => import('./cast.js').then(m => (plain = m));
  if (flat) flatten();
  let W = 1,
    H = 1,
    D = 1,
    quality = 1,
    free = { top: 0, right: 0, bottom: 0, left: 0 },
    asked = free;
  let news = {},
    lang = 'hi',
    laid = null,
    words = [],
    pops = [],
    dice = random(7);
  const thingC = small(320, 320),
    tagC = small(448, 65),
    pen = thingC.getContext('2d', { willReadFrequently: true });
  const S = {};
  const START = {
    press: 0,
    feed: 0,
    strokes: 0, // how often the press has pulled, and when it did last
    struck: -9,
    seen: 1,
    served: 0,
    away: 0,
    lead: 0,
    t: 0,
    ink: 999,
    fold: Math.PI,
    wave: 0,
    lift: 0,
    strain: 0,
    want: 0,
    kick: -9,
    kicked: 1,
    leak: 0,
    wet: 0,
    talk: 0,
    voice: 0,
    round: 0,
    soft: 0,
    push: 0,
    sun: 1,
    clock: 0,
    hand: 0,
    score: null,
    left: null,
    bump: -9,
    burst: -1,
    settled: -1,
    phase: null,
    shot: 'cover',
    line: null,
    x: 0,
    y: 0,
    s: 1,
    rx: 0,
    ry: 0,
    rz: 0,
    hidden: 0,
    toss: 0,
    lands: 0,
    moved: -9,
    landed: -9,
    thump: -9,
    stamped: -1,
    card: 0,
    hark: 0,
    timer: null,
    zero: null, // when the first beat fell, in the paper's own seconds. null: no music
    inhale: -9, // when it began to hold its breath
    knock: -9, // and when it was hit
    power: 1,
    part: 0, // which of the four exercises, and how far its colours have spread
    before: 0,
    spread: 1,
    flash: -9,
    petals: 0, // how many marigold petals are in the air
  };

  // ---------- small animations of one number
  const moving = new Map();
  const glide = (key, to, secs = 0.6, shape = smooth) => {
    if (secs <= 0) {
      S[key] = to;
      moving.delete(key);
    } else moving.set(key, { from: S[key], to, at: S.t, secs, shape });
  };
  // The press takes a sheet in strokes: a pull, a knock and a short rest. It gets going, runs, and then only inches forward for as long
  // as the writing takes. fed: how far it is after so many seconds, 0 to 1, and which stroke that is
  let rolling = null;
  const pull = u => smooth(clamp(u / 0.72)),
    fed = (secs, { run, strokes, rest }) => {
      const u = Math.min(1, secs / run),
        k = u < 1 ? strokes * mix(u, smooth(u), 0.5) : strokes + (secs - run) / 0.85,
        i = Math.floor(k);
      if (i < strokes) return [((i + pull(k - i)) / strokes) * (1 - rest), i + 1];
      const left = rest * 0.8 ** (i - strokes);
      return rest ? [1 - left + left * 0.2 * pull(k - i), i + 1] : [1, strokes];
    };
  const roll = () => {
    const [way, n] = fed(S.t - rolling.at, rolling);
    S.feed = mix(rolling.from, rolling.to, way);
    if (n === rolling.n) return;
    rolling.n = n;
    S.strokes++;
    S.struck = S.t;
    S.wave = 0.13;
    glide('wave', 0, 0.42, out);
  };
  const run = () => {
    if (rolling) roll();
    for (const [key, m] of moving) {
      const u = clamp((S.t - m.at) / m.secs);
      S[key] = mix(m.from, m.to, m.shape(u));
      if (u >= 1) moving.delete(key);
    }
  };

  function boot() {
    P = Object.fromEntries(
      Object.entries(GLSL)
        .filter(([, v]) => Array.isArray(v))
        .map(([k, v]) => [k, program(gl, ...v)]),
    );
    mesh = { half: grid(gl, 40, 34), one: grid(gl, 1, 1), pic: grid(gl, 18, 18), card: grid(gl, 4, 1) };
    sunlight = {
      at: -1,
      w: Math.round(GLSL.LAMP.w * GLSL.LAMP.fine),
      h: Math.round(GLSL.LAMP.h * GLSL.LAMP.fine),
      on: texture(gl),
      frame: gl.createFramebuffer(),
    };
    gl.bindTexture(gl.TEXTURE_2D, sunlight.on);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, sunlight.w, sunlight.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    buffer = gl.createBuffer();
    gl.bindVertexArray(mesh.card.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, cards.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 1; i < 5; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribDivisor(i, 1);
    }
    pics = {
      table: texture(gl),
      type: texture(gl),
      planks: texture(gl, { smooth: true }),
      fibre: texture(gl, { smooth: true }),
      grey: texture(gl, { smooth: true }),
      tint: texture(gl, { smooth: true }),
      atlas: texture(gl, { smooth: true }),
      tag: texture(gl),
      named: texture(gl),
    };
    engraver = Engraver(gl);
    built = false;
    cutAt = {};
    if (laid) send();
    cast();
    serve();
    tile('planks', 'img/wood.webp');
    tile('fibre', 'img/fibre.webp');
  }
  let breakfast = null;
  const serve = () => {
    if (breakfast?.complete) {
      upload(gl, pics.table, breakfast, { premultiply: true });
      if (!S.served) glide('served', 1, 0.9);
    } else {
      breakfast = new Image();
      breakfast.onload = serve;
      breakfast.src = new URL('img/table.webp', import.meta.url).href;
    }
  };
  // the table top and the paper it is printed on: pictures that repeat. Until they are here the table is plain, and the paper smooth
  const tiles = {};
  const tile = (name, file) => {
    const im = tiles[name];
    if (im?.complete) {
      upload(gl, pics[name], im, { smooth: true });
      im.laid = true;
      for (const way of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, way, gl.REPEAT);
    } else {
      tiles[name] = new Image();
      tiles[name].onload = () => tile(name);
      tiles[name].src = new URL(file, import.meta.url).href;
    }
  };
  let letters = null;
  const cast = () => {
    if (letters?.complete) {
      upload(gl, pics.type, letters);
      for (const way of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, way, gl.REPEAT);
    } else {
      letters = new Image();
      letters.onload = cast;
      letters.src = new URL('img/type.webp', import.meta.url).href;
    }
  };
  const send = () => {
    if (!gl) return;
    upload(gl, pics.grey, laid.grey, { smooth: true });
    upload(gl, pics.tint, laid.tint, { smooth: true });
    upload(gl, pics.atlas, laid.picture, { premultiply: true, smooth: true });
    const g = tagC.getContext('2d'); // what somebody wrote under his photograph
    g.clearRect(0, 0, tagC.width, tagC.height);
    g.font = `italic 400 34px "Text ${lang}", Text, serif`;
    g.textAlign = 'center';
    g.fillText(WORDS[lang].file + ', 1998', tagC.width / 2, 42, tagC.width - 8);
    upload(gl, pics.tag, tagC);
    if (!news.object) return;
    g.clearRect(0, 0, tagC.width, tagC.height);
    g.fillText(news.object, tagC.width / 2, 42, tagC.width - 8);
    upload(gl, pics.named, tagC);
  };
  // A phone may take its 3D back in the middle of a round. An empty table for a moment, then the same page again, or the plain one
  let patience = 0;
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    lost = true;
    canvas.style.visibility = 'hidden';
    patience = setTimeout(giveUp, 1500);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    clearTimeout(patience);
    if (!gl) return;
    boot();
    lost = false;
    canvas.style.visibility = '';
  });
  function giveUp() {
    const next = canvas.cloneNode(); // a canvas that has been 3D never draws anything else
    for (const k of ['onpointerdown', 'onpointerup']) next[k] = canvas[k];
    next.style.visibility = '';
    canvas.replaceWith(next);
    canvas = next;
    gl = null;
    flat = canvas.getContext('2d');
    flatten();
    lost = false;
    W = H = 0; // so that size() starts again
    size();
  }

  // ---------- the camera
  const turned = ([x, y, z], rx, ry, rz) => {
    // the same three turns as place() in shaders.js
    let c = Math.cos(rz),
      s = Math.sin(rz);
    [x, y] = [c * x - s * y, s * x + c * y];
    c = Math.cos(rx);
    s = Math.sin(rx);
    [y, z] = [c * y - s * z, s * y + c * z];
    c = Math.cos(ry);
    s = Math.sin(ry);
    [x, z] = [c * x + s * z, c * z - s * x];
    const w = 1 - z / 1500;
    return [x / w, -y / w];
  };
  function frame(shot, line) {
    const {
        box: [x, y, w, h],
        fill,
        follow,
      } = shot,
      turn = flat ? [0, 0, shot.turn[2]] : shot.turn, // the plain page lies flat
      room = [free.left * D, free.top * D, W - free.right * D, H - free.bottom * D],
      rw = Math.max(40, room[2] - room[0]),
      rh = Math.max(40, room[3] - room[1]);
    const corners = [
        [x, y],
        [x + w, y],
        [x, y + h],
        [x + w, y + h],
      ].map(([a, b]) => turned([a - PAGE.w / 2, PAGE.h / 2 - b, 0], ...turn)),
      xs = corners.map(q => q[0]),
      ys = corners.map(q => q[1]);
    const x0 = Math.min(...xs),
      x1 = Math.max(...xs),
      y0 = Math.min(...ys),
      y1 = Math.max(...ys);
    if (shot === SHOTS.press) {
      // the line where it leaves the rollers stays put, and the page climbs
      const s = Math.min(rw / (x1 - x0), rh / (y1 - y0 + ROLL * 0.6)) * fill,
        nip = room[3] - ROLL * s * 0.9;
      return {
        s,
        x: (room[0] + room[2]) / 2 - ((x0 + x1) / 2) * s,
        y: nip - (S.feed - 0.5) * PAGE.h * s * 0.995,
        rx: turn[0],
        ry: turn[1],
        rz: turn[2],
      };
    }
    if (follow) {
      // as wide as the screen allows, sliding down the page as he reads
      const across = (rw * 0.965) / (x1 - x0), // he holds it a little closer than this, so leave a margin
        s = Math.min(across, rh / 300, Math.max(rh / (y1 - y0), Math.min(across, 1.12 * D))),
        reach = turned([0, PAGE.h / 2 - (REACH[line] || 310) - 8, 0], ...turn)[1],
        down = Math.max(-Math.max(0, rh - (y1 - y0) * s) * 0.45, (reach - y0) * s - rh);
      return { s, x: (room[0] + room[2]) / 2 - ((x0 + x1) / 2) * s, y: room[1] - y0 * s - down, rx: turn[0], ry: turn[1], rz: turn[2] };
    }
    const s = Math.min(rw / (x1 - x0), rh / (y1 - y0)) * fill;
    return {
      s,
      x: (room[0] + room[2]) / 2 - ((x0 + x1) / 2) * s,
      y: (room[1] + room[3]) / 2 - ((y0 + y1) / 2) * s,
      rx: turn[0],
      ry: turn[1],
      rz: turn[2],
    };
  }
  const camera = () => {
    const c = { s: S.s, x: S.x, y: S.y, rx: S.rx, ry: S.ry, rz: S.rz };
    if (S.push > 0.001) {
      const f = frame(wide() ? HALF : FACE);
      for (const k in c) c[k] = mix(c[k], f[k], S.push);
    }
    return c;
  };
  // The table stands still while a page comes out of the press, and moves over gently when the camera cuts to another place.
  let ground = null,
    lastDraw = null,
    cut = null;
  const settleGround = () => {
    const to = camera();
    if (S.shot === 'press') to.y -= (1 - S.feed) * PAGE.h * S.s * 0.995;
    if (ground && !calm && Math.hypot(to.x - ground.to.x, to.y - ground.to.y) > 40 * D) cut = { at: S.t, from: { ...ground.now } };
    const u = cut ? clamp((S.t - cut.at) / 0.7) : 1,
      now = {};
    for (const k in to) now[k] = u < 1 ? mix(cut.from[k], to[k], 1 - (1 - u) ** 3) : to[k];
    ground = { to, now };
  };
  // enough height to read a whole page by. A phone on its side has not, and slides down the page as he reads
  const wide = () => W > H * 1.15 && H - (free.top + free.bottom) * D > 600 * D;
  const shot = name => (name === 'club' && S.phase && EXERCISES[S.part]) || (wide() && WIDER[name]) || SHOTS[name];
  const aim = (name, secs = 1.1, line = S.line) => {
    S.shot = name;
    S.line = line;
    const to = frame(shot(name), line);
    for (const k in to) glide(k, to[k], calm ? 0 : secs);
  };
  function size() {
    const b = canvas.getBoundingClientRect();
    D = Math.min(devicePixelRatio || 1, 2) * quality;
    const w = Math.max(1, Math.round(b.width * D)),
      h = Math.max(1, Math.round(b.height * D)),
      wiped = w !== W || h !== H;
    if (wiped) {
      W = canvas.width = w;
      H = canvas.height = h;
    }
    aim(S.shot, 0);
    if (gl && !lost) {
      const near = frame(shot('read')).s,
        fine = (units, more, least, most) => Math.min(most, Math.max(least, units * near * more));
      const again = engraver.fit({
        face: fine(178, 1.4, 352, 800),
        club: fine(362, 1.25, 640, 1536),
        thing: Math.max(fine(110, 1.4, 256, 512), wide() ? 420 * D : 0),
        people: Math.min(1824, Math.max(800, CREW.cols * CREW.w * BIG * 1.1 * frame(SHOTS.club).s)),
      });
      if (again) cutAt = {};
    }
    if (wiped) draw(); // a new size wipes the canvas, and nobody should see it empty
  }

  // ---------- laying out an edition
  // soon: show it as soon as the big letters are there, and set it once more when the small ones have come
  async function set(paper, language = lang, { printed = [], keep = false, soon = false } = {}) {
    news = paper;
    lang = language;
    cutAt = {};
    const old = keep ? new Map(words.map((w, i) => [w.part + w.n, w])) : new Map();
    const says = Object.values({ ...WORDS[lang], ...news })
      .flat()
      .filter(v => typeof v === 'string')
      .join(' ');
    let whole = false;
    const all = fonts(lang, says, soon ? 30000 : 4000).then(() => (whole = true));
    await (soon ? Promise.race([all, fonts(lang, says, 4000, ['mast', 'head'])]) : all);
    if (news !== paper) return; // another one has been asked for in the meantime
    if (!whole) all.then(() => news === paper && S.burst < 0 && relay());
    lay();
    const count = {};
    for (const w of words) {
      w.n = count[w.part] = (count[w.part] || 0) + 1;
      const was = old.get(w.part + w.n);
      if (w.part === 'mast' || printed.includes(w.part)) ((w.show = -1), (w.a = 1));
      else if (was) {
        w.a = was.a;
        w.show = was.show;
      }
    }
  }
  function lay() {
    const k = Math.min(3.4, Math.max(1.2, frame(shot('read')).s * 1.12, frame(SHOTS.cover).s));
    laid = typeset(news, lang, k);
    laid.k = k;
    send();
    words = laid.words.map(w => ({
      ...w,
      x0: w.x + w.card.dx,
      y0: w.y + w.card.dy,
      X: w.x + w.card.dx,
      Y: w.y + w.card.dy,
      c: rgb(w.hue),
      r: 0,
      vx: 0,
      vy: 0,
      vr: 0,
      up: 0,
      a: 0,
      dim: 1,
      show: 1e9,
      hop: -9,
      go: 1e9,
      n: 0,
    }));
  }
  function relay() {
    // the same words on a page of another size, or in letters that have only just come
    const old = words;
    size();
    lay();
    if (S.burst >= 0) return; // the words have gone, and do not come back because somebody turned the phone
    words.forEach((w, i) => {
      if (old[i]?.part === w.part) Object.assign(w, { a: old[i].a, show: old[i].show, dim: old[i].dim, n: old[i].n });
    });
  }
  function reset() {
    for (const k in START) if (!['x', 'y', 's', 'rx', 'ry', 'rz', 'shot', 't', 'served', 'away'].includes(k)) S[k] = START[k];
    for (const k of ['fold', 'leak', 'soft', 'push', 'clock', 'lift', 'wave', 'hidden', 'toss', 'card', 'hark', 'press', 'feed', 'seen'])
      moving.delete(k);
    rolling = null;
    S.sweep = false;
    S.high = false;
    S.rings = [];
    S.rays = new Float32Array(60);
    S.raysTo = new Float32Array(60);
    S.laughs = [];
    S.giants = [];
    S.out = []; // members of the club who have jumped out of the photograph
    S.cursor = null;
    S.mood = CLUB.map(() => 0);
    S.lookTo = [0, 0];
    S.shape = [0, 0];
    pops = [];
    dice = random(7);
    posed = -1;
  }

  // ---------- how everyone feels. i: -2 the object, -1 the Editor, 0 and up the club
  const caught = i =>
    S.burst + (i === -1 ? 0 : i === -2 ? 0.28 : Math.hypot(AT.club.x + CLUB[i].x - MOUTH.x, AT.club.y + 50 - MOUTH.y) / 520 + ((i * 37) % 11) * 0.03);
  const quiet = () => (S.settled < 0 ? 1 : 1 - smooth(clamp((S.t - S.settled) / 2.4)));
  const gone = () => S.burst >= 0 && S.t >= S.burst; // from the moment he gives in, and not while he still holds his breath
  // Whatever laughs, claps or jumps keeps to the band. "Ha ha ha" takes three half beats, then there is one for breath.
  // x: beats since he stopped calling. on: nobody stops for breath. Gives 0 to 1: how hard this "ha" hits
  const beats = (from = S.zero) => (from == null ? S.t : S.t - from) / BEAT;
  const chant = (x, on) => {
    if (x < 0) return 0;
    const c = (x % 2) * 2;
    return c < 3 || on ? Math.sin(Math.PI * (c % 1) ** 0.72) : 0;
  };
  const thump = x => (x < 0 ? 0 : Math.exp(-(x % 1) * 5)); // 1 on every beat, and dying away
  const frozen = () => S.t - S.flash < 1.1; // they hold still for the photograph
  function mood(i) {
    if (!gone()) return { open: 0, beat: 0 };
    const a = S.t - caught(i);
    if (a < 0) return { open: 0, beat: 0 };
    if (frozen()) return { open: 0.92 - ((i * 7) & 3) * 0.06, beat: 0.5 };
    const p = S.phase,
      late = i > -1 ? ((i * 29) % 7) * 0.025 : 0;
    if (p?.kind === 'call') return { open: i === -1 ? 0 : 0.16 + 0.12 * Math.exp(-Math.max(0, S.t - p.at) * 5), beat: 0 };
    if (p) {
      const x = beats(p.at) - late,
        on = p.move === 'belly',
        hit = chant(x, on);
      return { open: clamp(x * 4) * clamp(0.6 + 0.4 * hit), beat: hit * (on ? 0.6 + 0.4 * clamp(x / 30) : 0.8) };
    }
    const q = quiet(),
      wave = 0.62 + 0.38 * Math.sin(a * (1.3 + (i & 3) * 0.2) + i),
      beat = i < 0 ? chant(beats(S.burst) + (i === -2 ? 0.6 : 0), true) : Math.max(0, Math.sin(a * 2 * Math.PI * (3.7 + ((i * 53) % 17) / 11)));
    return { open: clamp(a * 7) * clamp(0.42 + wave * 0.5 + beat * 0.2) * Math.max(q, 0.28), beat: beat * wave * q };
  }

  // ---------- what can happen to it
  const ring = (v = 1) => {
    S.rings.unshift({ t: S.t, v });
    S.rings.length = Math.min(8, S.rings.length);
  };
  function burst(hold = 0) {
    // it holds its breath, and gives in
    if (S.burst >= 0) return;
    const at = (S.burst = S.t + hold);
    S.inhale = S.t;
    S.talk = S.voice = S.round = 0;
    if (calm) {
      glide('push', 0, 0.35, out);
      for (const w of words) w.dim = 0;
      return;
    } // less motion: the words fade instead of flying
    // the headline comes apart into its letters. They are heavy
    words = words.flatMap(w => ((w.kind === 'mast' || w.kind === 'head') && w.a > 0.5 ? lettersOf(w, laid.k).map(q => ({ ...q, big: true })) : [w]));
    for (const w of words) {
      const dx = w.X - MOUTH.x,
        dy = w.Y - MOUTH.y,
        d = Math.hypot(dx, dy) + 1,
        v = w.big ? 230 + dice() * 330 : 40 + dice() * 110;
      w.go = at + d / 1500 + dice() * 0.05;
      w.vx = (dx / d) * v + (dice() - 0.5) * 300;
      w.vy = (dy / d) * v * 0.5 - (w.big ? 240 + dice() * 330 : 130 + dice() * 260);
      w.vr = (dice() - 0.5) * (w.big ? 15 : 11);
    }
    // three "ha"s leap out and land where the news was: the headline, the story, and the boxes under it
    [
      [AT.head.x + AT.head.w / 2, AT.head.y + 88, 1.02, -0.09, 178],
      [AT.text.x + 114, AT.text.y + 74, 1.22, 0.06, 242],
      [108, 508, 0.62, -0.05, 128],
    ].forEach(([x, y, z, r, most], i) => S.giants.push({ x, y, z: Math.min(z, most / laid.card.giant[i].pw), r, i, at: at + 0.03 + i * BEAT * 0.5 }));
    // and some of the club jump clean out of their photograph
    const weak = quality < 0.7; // a slow phone throws less about
    [3, 9, 1, 12, 6, 4].slice(0, weak ? 3 : 6).forEach((i, n) => leap(i, at + 0.16 + n * 0.085));
    for (let i = 0; i < (weak ? 40 : 90); i++) {
      const a = dice() * 6.283,
        v = 150 + dice() * 520;
      pops.push({
        x: MOUTH.x,
        y: MOUTH.y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 160,
        r: 0,
        vr: 0,
        z: 0.25 + dice() * dice() * 0.9,
        a: -hold,
        life: 0.7 + dice() * 0.7,
        card: laid.card.drops[i & 3],
        g: 900,
        up: 20 + dice() * 90,
      });
    }
  }
  function hit() {
    // the moment itself: the camera takes the knock, and everything on the table jumps
    S.knock = S.thump = S.t;
    S.power = 1;
    S.zero ??= S.t;
    moving.delete('push');
    glide('push', 0, 0.22, out);
    ring(1.6);
    S.wave = 0.7;
    glide('wave', 0, 1.1, out);
  }

  // ---------- the club, out of its photograph
  // spot: where somebody stays. They look over the top of the page, and where there is room also from its sides. null: back into the picture
  const TOP = [
      [195, -4, 0],
      [92, 0, -0.06],
      [300, -2, 0.05],
      [26, 4, -0.16],
      [364, 3, 0.16],
    ],
    SIDES = [
      [-2, 180, -1.2],
      [392, 196, 1.2],
      [-3, 330, -1.32],
      [393, 352, 1.34],
      [-1, 482, -1.24],
      [391, 506, 1.22],
    ];
  const roomy = () => (W - (free.left + free.right) * D) / frame(SHOTS.club).s > PAGE.w + 150;
  const BIG = 1.36; // they are nearer than the page when they look over it
  const ORDER = [9, 3, 12, 0, 5, 7, 2, 10, 4, 11, 6]; // who joins, in turn
  function leap(i, at, spot = null) {
    const from = { x: AT.club.x + CLUB[i].x, y: AT.club.y + 60 };
    if (S.out.some(q => q.i === i)) return;
    // thrown so that they come down where they should
    const secs = spot ? 1.15 : 1.25 + dice() * 0.35,
      to = spot ? { x: spot[0], y: spot[1] - 40 } : { x: from.x + (dice() - 0.5) * 150, y: from.y + 10 };
    S.out.push({
      i,
      at,
      secs,
      from,
      to,
      spot,
      g: spot ? 1500 : 1150 + dice() * 250,
      turn: (dice() < 0.5 ? -1 : 1) * (spot ? 6.283 : (dice() * 0.5 + 0.15) * 1),
      z: spot ? 1.12 : 0.92 + dice() * 0.3,
    });
  }
  function join() {
    // one more of them comes out, for good, and lands on a beat. Gives the seconds until then, or false
    const spots = [...TOP, ...(roomy() ? SIDES : [])],
      taken = S.out.filter(q => q.spot).length;
    if (calm || taken >= spots.length) return false;
    const i = ORDER.find(k => !S.out.some(q => q.i === k));
    if (i == null) return false;
    const fly = 1.15,
      wait = S.zero == null ? 0 : Math.ceil((S.t + fly - S.zero) / BEAT) * BEAT + S.zero - fly - S.t;
    leap(i, S.t + wait, spots[taken]);
    return wait + fly;
  }
  const away = () => S.out.filter(q => S.t >= q.at).map(q => q.i);
  // Where one of them is now. behind: standing, and looking over the edge
  function where(q) {
    const a = (S.t - q.at) / q.secs;
    if (a < 0) return null;
    if (a < 1) {
      const s = a * q.secs,
        vy = (q.to.y - q.from.y) / q.secs - (q.g * q.secs) / 2;
      return {
        x: mix(q.from.x, q.to.x, a),
        y: q.from.y + vy * s + (q.g * s * s) / 2,
        r: q.turn * (q.spot ? smooth(a) : Math.sin(a * Math.PI)),
        z: q.spot ? mix(q.z, BIG, a) * (1 + Math.sin(a * Math.PI) * 0.25) : q.z * (1 + Math.sin(a * Math.PI) * 0.35),
        up: 30 + Math.sin(a * Math.PI) * 130,
        behind: q.spot && a > 0.86,
      };
    }
    if (!q.spot) return null;
    const [x, y, r] = q.spot,
      u = (a - 1) * q.secs,
      b = mood(q.i),
      rise = 42 - 40 * out(clamp(u / 0.3)) + 14 * Math.exp(-u * 5) * Math.sin(u * 16) * -1,
      hop = b.beat * 9,
      lean = Math.sin(S.t * 2.1 + q.i) * 0.05 + (S.phase?.move === 'sky' ? Math.sin((beats() / 2) * Math.PI) * 0.1 : 0),
      off = -4 + rise * 1.5 - hop; // head and shoulders over the edge
    return { x: x + Math.sin(r) * -off, y: y + Math.cos(r) * off, r: r + lean, z: BIG, up: -16, behind: true };
  }
  function shout(i, kind = 'has', late = 0) {
    // a "ha" leaves somebody's mouth
    if (pops.length > 160 || calm) return;
    const mouth = i === -1,
      at = mouth ? MOUTH : i === -2 ? { x: AT.thing.x + 55, y: AT.thing.y + 60 } : { x: AT.club.x + CLUB[i].x, y: AT.club.y + CLUB[i].y - 58 },
      set = laid.card[kind];
    pops.push({
      x: at.x,
      y: at.y,
      vx: mouth ? (dice() < 0.4 ? -1 : 1) * (250 + dice() * 170) : (dice() - 0.45) * 90, // sideways, so that nothing hides his face
      vy: mouth ? 40 - dice() * 190 : -(110 + dice() * 130),
      r: (dice() - 0.5) * 0.7,
      vr: (dice() - 0.5) * 1.4,
      z: kind === 'hos' ? 1.15 : mouth ? 0.72 + dice() * 0.4 : 0.3 + dice() * 0.18,
      a: -late,
      life: kind === 'hos' ? 1.1 : 1.5,
      card: set[(dice() * set.length) | 0],
      up: 60 + dice() * 60,
    });
  }
  function laugh(level = 0.6, mine = true) {
    // your laughing writes the article, one "ha" at a time. Yours come up from your side of the table, the club's out of their picture
    const t = AT.text,
      z = 9.5 + clamp(level) * 12.5,
      card = laid.card.laugh,
      w = ((card.pw * z) / 24) * 0.82 + 2;
    const c = (S.cursor ||= { x: 0, y: 0 });
    if (c.x + w > t.w) {
      c.x = 0;
      c.y++;
    }
    if (c.y > 7) return;
    const who = CLUB[(dice() * CLUB.length) | 0];
    S.laughs.push({
      from: calm
        ? null
        : mine
          ? [PAGE.w * (0.2 + dice() * 0.6), Math.max(PAGE.h + 20, PAGE.h / 2 + (H - free.bottom * D - S.y) / S.s + 20), 2.6]
          : [AT.club.x + who.x, AT.club.y + who.y - 58, 1.2],
      x: t.x + c.x + w / 2,
      y: t.y + 13 + c.y * 18.4,
      z: z / 24,
      r: (dice() - 0.5) * 0.16,
      at: S.t,
      hue: [HUE.deep, HUE.red, HUE.blue, HUE.aqua][((S.laughs.length * 7) % 11) % 4],
    });
    c.x += w;
  }

  function step(dt) {
    S.t += dt;
    const t = S.t;
    run();
    if (S.shot === 'press') {
      const k = 1 - Math.exp(-dt * 7);
      for (const side of ['top', 'bottom']) free[side] += (asked[side] - free[side]) * k;
      Object.assign(S, frame(SHOTS.press));
    }
    settleGround();
    if (S.lands && t >= S.lands) land();
    if (gone() && S.knock < S.burst) hit();
    if (S.zero != null && S.phase?.kind === 'answer') {
      // the table jumps on the first "ha" of every three, and higher as the minute goes on
      const n = Math.floor(beats(S.phase.at) / 2);
      if (n !== S.phase.n && t >= S.phase.at) {
        S.phase.n = n;
        S.knock = t;
        S.power = 0.1 + 0.05 * S.part;
        ring(0.35 + 0.1 * S.part);
      }
    }
    if (S.phase?.kind === 'finale') {
      const x = beats(S.phase.at);
      if (x >= S.phase.hits[0]) {
        // the band's last two hits: everything goes up once more
        S.phase.hits.shift();
        S.knock = S.thump = t;
        S.power = 1;
        ring(1);
      }
      if (x > S.phase.end) {
        S.settled = t;
        S.phase = null;
        S.lead = 0;
        glide('petals', 0, 4);
      }
    }
    for (const g of S.giants)
      if (!g.down && t >= g.at + 0.2) {
        g.down = true;
        S.thump = S.knock = t;
        S.power = 0.55;
        ring(0.7);
      }
    if (S.stamped >= 0 && t >= S.stamped + 0.17 && S.thump < S.stamped) {
      S.thump = t;
      S.wave = 0.55;
      glide('wave', 0, 0.9, out);
    }
    S.strain = gone()
      ? Math.max(0, S.strain - dt * 14)
      : S.burst >= 0
        ? Math.min(1.2, S.strain + dt * 5)
        : S.strain + (S.want - S.strain) * (1 - Math.exp(-dt * 2.4));
    const since = t - S.kick;
    S.now = clamp(S.strain + (since < 0.7 ? Math.exp(-since * 6) * 0.7 * S.kicked : 0), 0, 1.2);
    S.talk += (S.voice - S.talk) * (1 - Math.exp(-dt * 26));
    if (gone()) {
      const a = t - S.burst;
      S.wet = a > 1.7 ? 2000 : 1700 * (a / 1.45) ** 1.25;
      const m = mood(-1);
      if (m.beat > 0.7 && !S.high && quiet() > 0.25 && !frozen()) {
        if (!S.phase) ring(0.3 * quiet());
        shout(-1);
      }
      S.high = m.beat > 0.7;
    } else S.wet = S.leak;
    for (let i = 0; i < 60; i++) S.rays[i] += (S.raysTo[i] - S.rays[i]) * (1 - Math.exp(-dt * 9));
    S.out = S.out.filter(q => q.spot || t < q.at + q.secs);
    if (gone())
      CLUB.forEach((_, i) => {
        const up = mood(i).beat > 0.8;
        if (up && !S.mood[i] && (i * 7 + Math.floor(t * 3)) % 5 === 0) shout(i);
        S.mood[i] = up;
      });
    for (const w of words) {
      if (t >= w.show && t < w.go) w.a += (w.dim - w.a) * (1 - Math.exp(-dt * 14));
      if (t >= w.go && w.a > 0) w.up += (26 - w.up) * (1 - Math.exp(-dt * 3));
    }
    fall(dt);
    for (const p of pops) {
      p.a += dt;
      if (p.a < 0) continue;
      p.vy += (p.g || 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += p.vr * dt;
    }
    pops = pops.filter(p => p.a < p.life);
    const e = 1 - Math.exp(-dt * 4);
    tilt.x += (tilt.tx - tilt.x) * e;
    tilt.y += (tilt.ty - tilt.y) * e;
  }
  function land() {
    // the paper hits the table: it buckles, the cup jumps, and a little dust comes out from under it
    S.lands = 0;
    S.landed = S.thump = S.t;
    S.wave = 1.15;
    glide('wave', 0, 1.25, out);
    for (let i = 0; i < 34; i++) {
      const along = dice(),
        side = (dice() * 4) | 0,
        [x, y] = [
          [along * PAGE.w, -8],
          [PAGE.w + 8, along * PAGE.crease],
          [along * PAGE.w, PAGE.crease + 10],
          [-8, along * PAGE.crease],
        ][side],
        v = 60 + dice() * 190,
        a = Math.atan2(y - PAGE.crease / 2, x - PAGE.w / 2) + (dice() - 0.5) * 0.7;
      pops.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        r: 0,
        vr: 0,
        z: 0.07 + dice() * dice() * 0.22,
        a: 0,
        life: 0.35 + dice() * 0.55,
        card: laid.card.drops[i & 3],
        up: 6 + dice() * 20,
        hue: [0.72, 0.71, 0.7],
      });
    }
  }
  const pile = new Float32Array(72),
    tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  function fall(dt) {
    // words have weight. The big ones land on the edge of the screen and pile up
    const loose = words.filter(w => S.t >= w.go && w.a > 0).sort((a, b) => b.Y - a.Y);
    if (!loose.length) return;
    const floor = PAGE.h / 2 + (H - free.bottom * D - S.y) / S.s - 2,
      x0 = PAGE.w / 2 - Math.min(S.x, 330 * S.s) / S.s,
      x1 = PAGE.w / 2 + Math.min(W - S.x, 330 * S.s) / S.s,
      wide = x1 - x0,
      jump = mood(-1).beat;
    pile.fill(0);
    for (const w of loose) {
      w.vy += 1050 * dt;
      w.X += w.vx * dt;
      w.Y += w.vy * dt;
      w.r += w.vr * dt;
      const half = w.w / 2;
      if (w.X < x0 + half) {
        w.X = x0 + half;
        w.vx = Math.abs(w.vx) * 0.5;
      }
      if (w.X > x1 - half) {
        w.X = x1 - half;
        w.vx = -Math.abs(w.vx) * 0.5;
      }
      if (!w.big || S.sweep) {
        if (w.Y > floor + 200) {
          w.a = 0;
          w.show = 1e9;
        }
        continue;
      }
      const a = clamp(Math.floor(((w.X - half * 0.9 - x0) / wide) * 72), 0, 71),
        b = clamp(Math.floor(((w.X + half * 0.9 - x0) / wide) * 72), 0, 71);
      let top = 0;
      for (let i = a; i <= b; i++) top = Math.max(top, pile[i]);
      const rest = floor - top * 0.66 - w.z * 0.42;
      if (w.Y > rest) {
        w.Y = rest;
        w.vx *= 0.7;
        w.vr *= 0.45;
        w.r *= 0.84;
        w.vy = jump > 0.5 && Math.abs(w.vy) < 70 ? -(90 + ((w.w * 7919) % 150)) * jump : -Math.abs(w.vy) * 0.24;
      }
      if (w.Y > rest - w.z * 0.5) for (let i = a; i <= b; i++) pile[i] = top + w.z * 0.95;
    }
  }

  // While somebody tells him their news, his photograph lies above the press. The page pushes it away as it comes out.
  function photograph(cam) {
    if (S.card < 0.01 || S.shot !== 'press') return null;
    const top = free.top * D,
      edge = cam.y + turned([0, PAGE.h / 2, 0], cam.rx, cam.ry, cam.rz)[1] * cam.s,
      room = edge + (S.feed - 0.09) * PAGE.h * cam.s * 0.995 - top,
      tall = Math.min(room * 0.84, 340 * D);
    if (tall < 90 * D) return null;
    const rest = top + room * 0.49,
      y = Math.min(rest, edge - tall * 0.55),
      pushed = (rest - y) / tall,
      air = 1 - S.card;
    return [cam.x - 6 * D + pushed * 14 * D + air * tall * 0.5, y - air * tall * 0.7, tall * (1 + air * 0.8), -0.055 + pushed * 0.1 + air * 0.9];
  }

  // On a wide screen the thing it is all about lies beside the paper, large enough to watch its face. aside: the empty part of that column
  let aside = null,
    lying = null;
  function witness(dt) {
    const shown = aside && news.drawing && ['read', 'club', 'end'].includes(S.shot) && aside.h > 190 && wide();
    if (!shown) {
      lying = null;
      return null;
    }
    const tall = Math.min(aside.h * 0.88, aside.w * 0.9, 560),
      to = [aside.x + Math.min(aside.w * 0.5, tall * 0.62), aside.y + aside.h * 0.47, tall];
    lying ||= { now: [...to], at: S.t };
    lying.now = lying.now.map((v, i) => v + (to[i] - v) * (1 - Math.exp(-dt * 6)));
    return lying;
  }

  // ---------- one frame
  // The pictures are cut twelve times a second, like animation drawn by hand, each in a frame of its own, and only when something moved.
  const due = (name, k, look) => {
    const beat = Math.floor(S.t * (quality < 0.7 ? 8 : 12) + k / 4), // fewer on a slow phone
      was = cutAt[name];
    if (was?.beat === beat) return false;
    const key = JSON.stringify(look, (_, v) => (typeof v === 'number' ? Math.round(v * 60) / 60 : v));
    cutAt[name] = { beat, key };
    return was?.key !== key;
  };
  // and he is one of them: what he does with his face is in act.js
  const act = Actor(random(1998));
  let posed = -1;
  const pose = () => {
    const beat = Math.floor(S.t * 12);
    if (beat === posed) return S.pose;
    posed = beat;
    const me = mood(-1),
      call = S.phase?.kind === 'call';
    return (S.pose = act(S.t, {
      strain: S.now || 0,
      want: S.want,
      kick: S.kick,
      kicked: S.kicked,
      voice: S.talk,
      shape: S.shape,
      look: S.lookTo,
      reading: S.shot === 'read' && S.burst < 0,
      open: me.open,
      beat: me.beat,
      round: call ? clamp((S.t - S.phase.at) * 8) * (0.35 + 0.65 * S.talk) : S.round,
      soft: S.soft,
      move: S.hark > 0.01 ? 'ear' : S.phase?.move,
      lead: S.hark > 0.01 ? S.hark : S.lead,
      clap: beatOf(),
      calm,
    }));
  };
  const beatOf = () => {
    // palms meet on every "ho" and every "ha": 1 when they touch
    if (!S.phase || S.phase.kind === 'finale') return 0.5;
    const x = beats(S.phase.at),
      c = (x % 2) * 2,
      u = S.phase.kind === 'call' ? x % 1 : S.phase.move === 'belly' || c < 2 ? c % 1 : (c - 2) / 2;
    return 0.5 + 0.5 * Math.cos(u * 2 * Math.PI);
  };
  const sketches = {};
  function drawFlat() {
    // no 3D here: the same page, faces and words, on a plain canvas
    const g = flat,
      t = S.t,
      s = S.now || 0,
      me = mood(-1),
      it = mood(-2),
      gone = S.wet > 260,
      folded = S.fold > 1.6 && !gone,
      cream = HUE.cream,
      W2 = PAGE.w,
      H2 = folded ? PAGE.crease : PAGE.h;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = gone ? HUE.sun : '#24262c';
    g.fillRect(0, 0, W, H);
    if (gone) {
      g.fillStyle = '#f7a51c';
      for (let i = 0; i < 16; i++) {
        g.beginPath();
        g.moveTo(S.x, S.y);
        g.arc(S.x, S.y, W + H, ((i + t * 0.05) * Math.PI) / 8, ((i + 0.5 + t * 0.05) * Math.PI) / 8);
        g.fill();
      }
    }
    g.translate(S.x + S.toss * W * 0.6, S.y + (S.hidden - S.toss * 0.8) * H);
    g.rotate(-S.rz);
    g.scale(S.s, S.s);
    g.translate(-W2 / 2, -PAGE.h / 2);
    g.save();
    g.beginPath();
    g.rect(-20, -20, W2 + 40, (S.shot === 'press' ? S.feed * PAGE.h : H2) + 20);
    g.clip();
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillRect(6, 9, W2, H2);
    g.drawImage(gone ? laid.tint : laid.grey, 0, 0, W2, PAGE.h);
    const look = pose();
    const at = (b, draw) => {
      const c = (sketches[b.y] ||= small(b.w * 1.6, b.h * 1.6));
      draw?.(c.getContext('2d'), c.width, c.height);
      return [b, c];
    };
    for (const [b, c] of [
      at(AT.editor, plain && ((g, w, h) => plain.editor(g, w, h, look))),
      ...(news.drawing ? [at(AT.thing, (g, w, h) => thing(g, w, h, news.drawing, { t, strain: s, open: it.open, beat: it.beat }))] : []),
      at(AT.club, plain && ((g, w, h) => plain.club(g, w, h, { t, strain: s * 0.7, move: S.phase?.move || 'up', clap: 0.5, of: mood }))),
    ]) {
      g.filter = gone ? 'none' : 'grayscale(1) contrast(1.15)';
      g.drawImage(c, b.x, b.y, b.w, b.h);
      g.filter = 'none';
      g.strokeStyle = gone ? HUE.deep : HUE.ink;
      g.strokeRect(b.x, b.y, b.w, b.h);
    }
    g.textBaseline = 'alphabetic';
    g.textAlign = 'left';
    if (!gone)
      for (const w of words)
        if (w.a > 0.02) {
          g.globalAlpha = clamp(w.a);
          g.fillStyle = HUE.ink;
          g.save();
          g.translate(w.x, w.y);
          g.scale(1 / laid.k, 1 / laid.k);
          g.font = w.font;
          g.fillText(w.q, 0, 0);
          g.restore();
        }
    g.globalAlpha = 1;
    if (S.timer != null) {
      g.fillStyle = gone ? cream : HUE.ink;
      g.font = '700 18px Head';
      g.fillText(minutes(S.timer), 16, 42);
    }
    g.fillStyle = HUE.deep;
    g.font = '400 17px Text';
    if (gone) for (const h of S.laughs) g.fillText(WORDS[lang].ha, h.x - 6, h.y);
    if (gone) {
      g.fillStyle = HUE.red;
      g.textAlign = 'center';
      g.font = '700 150px Head';
      g.fillText(S.score || WORDS[lang].ha, AT.head.x + AT.head.w / 2, 250);
      g.fillStyle = HUE.blue;
      if (S.score == null) g.fillText(WORDS[lang].ha, AT.text.x + 120, 452);
    }
    if (gone && S.left != null) {
      g.fillStyle = cream;
      g.textAlign = 'center';
      g.font = '700 38px Head';
      g.fillText(minutes(S.left), 292, AT.correction.y + 39);
      g.font = '700 30px Head';
      g.fillText(
        Array(S.phase?.kind === 'call' ? 2 : 3)
          .fill(S.phase?.kind === 'call' ? WORDS[lang].ho : WORDS[lang].ha)
          .join(' '),
        98,
        AT.weather.y + 37,
      );
    }
    g.restore();
    if (S.press > 0.01) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = '#5b5d66';
      g.fillRect(0, S.y + (S.feed - 0.5) * PAGE.h * S.s, W, 26 * D);
      g.fillStyle = '#1c1d22';
      g.fillRect(0, S.y + (S.feed - 0.5) * PAGE.h * S.s + 26 * D, W, H);
    }
  }
  // Building the programs for the graphics card takes a phone a moment. It does so on its own, and nothing waits for it
  const ready = () => (built ||= !gl || (engraver.done && Object.values(P).every(q => q.done)));
  function draw() {
    if (lost || !laid) return;
    if (flat) return drawFlat();
    if (!ready()) return;
    const t = S.t,
      s = S.now || 0,
      me = mood(-1),
      it = mood(-2),
      open = S.fold < 1.6 || S.burst >= 0;
    const bright = clamp((S.wet - 60) / 240),
      shiver = s > 0.12 || me.open > 0.05 ? t : 0, // the clock only matters when somebody trembles
      face = { ...pose(), bright };
    if (due('face', 0, face)) engraver.face(face, bright);
    if (open && news.drawing) {
      const feels = { t: shiver, strain: s * 0.9, open: it.open, beat: it.beat, name: news.drawing, bright };
      if (due('thing', 1, feels)) {
        thing(pen, thingC.width, thingC.height, news.drawing, feels);
        engraver.thing(thingC, bright, WARM(news.drawing));
      }
    }
    if (open) {
      const all = CLUB.map((_, i) => mood(i)),
        look = { t: shiver, strain: s * 0.7, move: S.phase?.move || 'up', clap: beatOf(), all, bright, away: away() };
      if (due('club', 2, look)) engraver.club({ ...look, of: i => all[i] }, bright);
      if (S.out.length) {
        const who = look.away,
          crew = {
            ...look,
            all: who.map(i => (S.out.find(q => q.i === i && q.spot && t > q.at + q.secs) ? all[i] : { open: 1, beat: 0.6, move: 'sky' })),
          };
        if (who.length && due('crew', 3, crew)) engraver.crew({ ...crew, of: i => crew.all[who.indexOf(i)] }, who);
      }
    }
    if (!ground) settleGround();
    const cam = camera(),
      floor = ground.now;
    const live = calm ? 0 : 1,
      air = S.toss,
      since = t - S.landed,
      squash = since < 0.5 ? Math.exp(-since * 9) * Math.cos(since * 21) * 0.035 : 0,
      // it holds its breath, then the camera takes the knock and settles
      held = S.burst >= 0 && !gone() ? smooth(clamp((t - S.inhale) / Math.max(0.01, S.burst - S.inhale))) : 0,
      knocked = t - S.knock,
      jolt = knocked < 1.4 ? Math.exp(-knocked * 6) * S.power * live : 0,
      shake = (s * 1.1 + me.beat * (S.phase ? 0.8 : 2.2)) * live * (frozen() ? 0 : 1),
      // in the minute the page does the exercises itself: it claps, it waves, it rings, and its belly shakes
      doing = live && S.phase && S.phase.kind !== 'finale' && !frozen() ? S.phase.move : '',
      warm = clamp((t - S.moved) / 0.5),
      x = beats(),
      clapping = doing === 'clap' ? beatOf() ** 3 * warm * (S.phase.kind === 'call' ? 1 : 0.7) : 0,
      waving = doing === 'sky' ? warm : 0,
      ringing = doing === 'phone' && x % 4 < 1.8 && x % 1 < 0.72 ? warm : 0,
      bouncing = S.zero != null && gone() && !frozen() ? thump(x) * live * quiet() : 0,
      px = cam.x + (Math.sin(t * 71) * shake * 0.8 + jolt * 9 * Math.sin(knocked * 31) + ringing * 2.6 * Math.sin(t * 113)) * D + air * W * 0.62,
      py =
        cam.y +
        (Math.sin(t * 57 + 2) * shake * 0.7 +
          Math.sin(t * 0.9) * 1.4 * live +
          jolt * 15 * Math.cos(knocked * 27) -
          bouncing * 2.4 -
          waving * 5 * thump(x)) *
          D -
        S.lift * 10 * D +
        S.hidden * H * 1.05 -
        air * H * 0.62;
    const rot = [
      cam.rx + (tilt.y * 0.1 + Math.sin(t * 0.7) * 0.008) * live + s * 0.012 * Math.sin(t * 41) * live - air * 0.55 + clapping * 0.3,
      cam.ry +
        (tilt.x * 0.16 + Math.sin(t * 0.53 + 1) * 0.012) * live +
        (S.phase ? 0 : me.beat * 0.03 * Math.sin(t * 9) * live) +
        air * 0.5 +
        waving * 0.1 * Math.sin((x * Math.PI) / 4),
      cam.rz +
        s * 0.008 * Math.sin(t * 43) * live +
        (S.phase ? 0 : me.beat * 0.02 * Math.sin(t * 17) * live) +
        air * 2.1 +
        jolt * 0.05 * Math.sin(knocked * 21) +
        waving * 0.085 * Math.sin((x * Math.PI) / 2) +
        ringing * 0.024 * Math.sin(t * 97),
    ];
    const scale =
        cam.s *
        (1 +
          S.lift * 0.03 +
          air * 0.75 -
          squash +
          held * 0.035 -
          jolt * 0.1 * Math.cos(knocked * 23) +
          (doing === 'belly' ? me.beat * (0.012 + 0.03 * clamp((t - S.moved) / 15)) : 0)),
      rings = new Float32Array(16).fill(-1);
    S.rings.forEach((h, i) => {
      rings[i * 2] = t - h.t;
      rings[i * 2 + 1] = h.v;
    });
    const puff = !gone()
      ? s * 0.85 + held * 0.2
      : doing === 'belly'
        ? (0.3 + 0.75 * clamp((t - S.moved) / 15)) * (0.2 + 0.8 * me.beat)
        : me.beat * (S.phase ? 0.12 : 0.22);
    const use = (q, fold = S.fold - clapping * 0.8) => {
      gl.useProgram(q.p);
      const u = q.u;
      gl.uniform2f(u.uPage, PAGE.w, PAGE.h);
      gl.uniform2f(u.uMouth, MOUTH.x, MOUTH.y);
      gl.uniform1f(u.uT, calm ? 3 : t);
      gl.uniform1f(u.uWet, S.wet);
      gl.uniform1f(u.uSunny, S.sun);
      if (u.uLight) gl.uniform1i(u.uLight, 3);
      if (u.uView) {
        gl.uniform4f(u.uView, (2 * scale) / W, (2 * scale) / H, (px / W) * 2 - 1, 1 - (py / H) * 2);
        gl.uniform3f(u.uRot, ...rot);
        gl.uniform1f(u.uPuff, puff);
        gl.uniform1f(u.uShake, (s + me.beat * 0.3) * live);
        gl.uniform1f(u.uFold, fold);
        gl.uniform1f(u.uWave, (S.wave + waving * 0.45) * live);
        gl.uniform2fv(u.uHa, rings);
      }
      if (u.uInk) gl.uniform1f(u.uInk, S.ink);
      if (u.uNip) gl.uniform2f(u.uNip, S.feed * PAGE.h, S.press);
      return u;
    };
    const mesh1 = (m, n) => {
      gl.bindVertexArray(m.vao);
      if (n == null) gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
      else gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, n);
    };

    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    const beat12 = Math.floor((calm ? 3 : t) * 12);
    if (beat12 !== sunlight.at) {
      sunlight.at = beat12;
      gl.bindFramebuffer(gl.FRAMEBUFFER, sunlight.frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sunlight.on, 0);
      gl.viewport(0, 0, sunlight.w, sunlight.h);
      gl.useProgram(P.light.p);
      gl.uniform1f(P.light.u.uT, calm ? 3 : t);
      gl.bindVertexArray(mesh.one.vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, sunlight.on);
    gl.activeTexture(gl.TEXTURE0);
    gl.viewport(0, 0, W, H);
    let u = use(P.room);
    const hub = [mix(MOUTH.x, PAGE.w / 2, S.clock), mix(MOUTH.y, PAGE.h / 2, S.clock)];
    const at = turned([MOUTH.x - PAGE.w / 2, PAGE.h / 2 - MOUTH.y, 0], ...rot),
      wood = turned([MOUTH.x - PAGE.w / 2, PAGE.h / 2 - MOUTH.y, 0], floor.rx, floor.ry, floor.rz),
      shock = t - S.thump,
      hummed = S.shot === 'press' ? t - S.struck : 9,
      jolted =
        ((shock < 0.4 ? Math.exp(-shock * 11) * Math.sin(shock * 62) * 3.2 : 0) +
          (hummed < 0.3 ? Math.exp(-hummed * 17) * Math.sin(hummed * 88) * 1.5 : 0)) *
        D *
        live;
    gl.uniform2f(u.uRes, W, H);
    gl.uniform2f(u.uAt, px + at[0] * scale, H - py - at[1] * scale);
    gl.uniform1f(u.uS, scale);
    const board = [floor.x + wood[0] * floor.s, H - floor.y - wood[1] * floor.s + jolted, floor.s];
    gl.uniform3f(u.uWood, ...board);
    gl.uniform2f(u.uHub, ...hub);
    gl.uniform1f(u.uClock, S.clock);
    gl.uniform1f(u.uHand, S.hand);
    gl.uniform4fv(u.uRays, S.rays);
    gl.uniform3f(u.uTable, 0.165, 0.17, 0.195);
    gl.uniform1i(u.uPlanks, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, pics.planks);
    gl.uniform3f(u.uSunA, ...rgb('#fbbd23'));
    gl.uniform3f(u.uSunB, ...rgb('#f59a12'));
    gl.uniform3f(u.uLit, ...rgb('#ffe04a'));
    gl.uniform1f(u.uSpread, S.spread * 1500);
    gl.uniform3f(u.uRayA, ...RAYS[S.part][0]);
    gl.uniform3f(u.uRayB, ...RAYS[S.part][1]);
    gl.uniform3f(u.uOldA, ...RAYS[S.before][0]);
    gl.uniform3f(u.uOldB, ...RAYS[S.before][1]);
    gl.bindVertexArray(mesh.one.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const table = W > H ? WIDE : NARROW,
      still = q => {
        gl.uniform4f(q.uView, (2 * floor.s) / W, (2 * floor.s) / H, (floor.x / W) * 2 - 1, 1 - ((floor.y - jolted) / H) * 2);
        gl.uniform3f(q.uRot, floor.rx + tilt.y * 0.04 * live, floor.ry + tilt.x * 0.06 * live, floor.rz);
      },
      hop = i => {
        // the first knock throws everything up, and then it all dances: one beat, one hop, higher with every exercise
        const u = shock - 0.02 - i * 0.025,
          high = S.power >= 1 ? 4.6 : 1.5,
          v = (((x - i * 0.07) % 1) + 1) % 1;
        if (u > 0 && u < 0.62) return Math.abs(Math.sin((u / 0.31) * Math.PI)) * Math.exp(-u * 4.2) * high * live;
        return S.zero == null || !gone() || frozen() ? 0 : Math.sin(Math.min(1, v * 1.7) * Math.PI) * (0.35 + 0.28 * S.part) * quiet() * live;
      };
    if (S.served > 0 && S.away < 1) {
      const v = use(P.prop, 0);
      still(v);
      gl.uniform1i(v.uPic, 0);
      gl.uniform1f(v.uShow, S.served);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, pics.table);
      table.forEach(([name, x, y, size, when], i) => {
        const c = CUTS[name],
          shut = smooth(clamp(S.fold / 1.2)),
          crowded =
            when == null && S.shot === 'cover' && table === NARROW
              ? clamp(((cam.y + (y - size * 0.5 - PAGE.h / 2) * cam.s) / D - free.top + 34) / 16)
              : 1,
          here = (when > 0 ? 1 - shut : when < 0 ? shut : 1) * crowded;
        if (!c || here <= 0) return;
        gl.uniform1f(v.uShow, S.served * here);
        const h = hop(i),
          w = size * c.w,
          far = S.away * S.away * (x < PAGE.w / 2 ? -420 : 420);
        gl.uniform4f(v.uBox, x - w / 2 + far, y - (size * c.h) / 2, w, size * c.h);
        gl.uniform4f(v.uCut, ...c.cut);
        gl.uniform2f(v.uHop, h * 0.1 * (i % 2 ? 1 : -1), h);
        mesh1(mesh.one);
      });
    }
    const photo = ([cx, cy, tall, lean], show, picture, tag, fit, half, units) => {
      const v = use(P.snap);
      gl.uniform2f(v.uRes, W, H);
      gl.uniform3f(v.uWood, ...board);
      gl.uniform4f(v.uCard, cx, cy, tall, lean);
      gl.uniform4f(v.uFit, ...fit);
      gl.uniform2f(v.uHalf, ...half);
      gl.uniform2f(v.uUnits, ...units);
      gl.uniform1f(v.uShow, show);
      gl.uniform1i(v.uPic, 0);
      gl.uniform1i(v.uTag, 1);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, tag);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, picture);
      mesh1(mesh.one);
    };
    const card = photograph(cam);
    if (card) photo(card, S.card, engraver.pictures.face, pics.tag, [0.74, 0.8457, 0.037, 0.441], [0.41, 0.5], [178, 203.4]);
    const lies = witness(Math.min(0.1, t - (lastDraw ?? t)));
    lastDraw = t;
    if (lies) {
      // it is thrown down beside the paper, trembles when it has to, and dances afterwards
      const [cx, cy, tall] = lies.now,
        u = calm ? 1 : clamp((t - lies.at) / 0.4),
        air = 1 - u ** 1.6,
        up = hop(3) * 0.05 + jolt * 0.12;
      photo(
        [
          (cx + Math.sin(t * 63) * shake * 0.6 - air * tall * 0.5) * D,
          (cy + Math.cos(t * 55) * shake * 0.5 - up * tall - air * tall * 0.9) * D,
          tall * D * (1 + up * 0.6 + air * 0.8),
          -0.07 + up * 0.5 * Math.sin(Math.floor(x) * 2.4) - air * 0.7,
        ],
        u,
        engraver.pictures.thing,
        pics.named,
        [0.74, 0.74, 0.055, 0.395],
        [0.41, 0.455],
        [110, 110],
      );
    }
    // the shadow comes after the words are placed, because the club may stand behind the page
    const throwShadow = () => {
      u = use(P.shadow, 0);
      const high = S.lift + puff * 0.4 + air * 2.4;
      gl.uniform1f(u.uDust, since / 0.85);
      gl.uniform1f(u.uSoft, 9 + high * 42);
      gl.uniform1f(u.uDark, Math.max(0.14, 0.6 - high * 0.14));
      gl.uniform1f(u.uNear, Math.max(0, 0.6 - high * 0.55));
      gl.uniform2f(u.uDrop, 8.4 + high * 21, 11 + high * 27.5); // the way the sun throws it: see lit() in shaders.js
      gl.uniform1f(u.uTall, mix(PAGE.h, PAGE.crease, smooth(clamp((S.fold - 0.6) / 1.2))));
      mesh1(mesh.one);
    };

    // words in three piles: on the lower half, on the upper half, and loose in the air
    let n = 0;
    const group = {},
      pile = (name, fill) => {
        const from = n;
        fill();
        group[name] = [from, n - from];
      },
      add = (x, y, r, z, card, w, h, up, a, c, m) => {
        if (n < MOST) cards.set([x, y, r, z, w, h, up, a, ...card.uv, c[0], c[1], c[2], m], n++ * 16);
      },
      wob = s * 0.5 * live;
    const put = w => {
      const j = t - w.hop,
        hop = j > 0 && j < 0.5 ? Math.sin(j * 6.283) * Math.exp(-j * 5) * live : 0,
        f = w.fell == null || calm ? 0 : 1 - out(clamp((t - w.fell) / 0.2));
      add(
        w.X + Math.sin(t * 50 + w.x0) * wob,
        w.Y + Math.cos(t * 44 + w.x0 * 1.7) * wob,
        w.r,
        1 + hop * 0.12 + f * 0.9,
        w.card,
        w.card.pw,
        w.card.ph,
        w.up + hop * 14 + f * 60,
        clamp(w.a),
        w.c,
        0,
      );
    };
    const number = (text, set, cx, cy, z, hue, gap = 1) => {
      const cs = [...String(text)].map(q => set[q]),
        edge = 6 / laid.k,
        total = cs.reduce((a, c) => a + c.pw - edge + gap, 0) * z;
      let x = cx - total / 2;
      for (const c of cs) {
        const w = (c.pw - edge + gap) * z;
        add(x + w / 2, cy + c.dy * z, 0, z, c, c.pw, c.ph, 4, 1, hue, 1);
        x += w;
      }
    };
    const cream = rgb(HUE.cream),
      wetAt = b => S.wet > Math.hypot(b.x + b.w / 2 - MOUTH.x, b.y + b.h / 2 - MOUTH.y) + 60;
    const flying = [];
    const lowerCards = () => {
      if (!open) return;
      for (const w of words) if (w.a > 0.004 && t < w.go && w.y0 > PAGE.crease) put(w);
      for (const h of S.laughs) {
        if (S.burst < 0 && S.wet < Math.hypot(h.x - MOUTH.x, h.y - MOUTH.y)) continue; // the colour has gone back past it
        const j = clamp((t - h.at) / (h.from ? 0.5 : 0.22)),
          c = laid.card.laugh;
        if (h.from && j < 1) {
          // on its way from your side of the table
          const e = out(j),
            [fx, fy, big] = h.from;
          flying.push([
            mix(fx, h.x, e),
            mix(fy, h.y - 2.4 * h.z, e) - Math.sin(j * Math.PI) * 46,
            h.r + (1 - e) * 1.4 * (h.r > 0 ? 1 : -1),
            h.z * mix(big, 1, e * e),
            c,
            c.pw,
            c.ph,
            (1 - j) * 70 + 4,
            Math.min(1, j * 8),
            rgb(h.hue),
            1,
          ]);
          continue;
        }
        const land = h.from ? clamp((t - h.at - 0.5) / 0.2) : j,
          z = h.z * (h.from ? 1 + 0.35 * Math.sin(land * Math.PI) : 1 + (1 - out(j)) * 1.3);
        add(h.x, h.y - 24 * h.z * 0.1, h.r, z, c, c.pw, c.ph, h.from ? 0 : (1 - j) * 40, j, rgb(h.hue), 1);
      }
      if (S.stamped >= 0 && (S.burst >= 0 || S.wet > 300)) {
        const c = laid.card.stamp,
          u = calm ? 1 : clamp((t - S.stamped) / 0.17);
        add(288, 431, -0.17, mix(2.7, 1, u * u), c, c.pw, c.ph, (1 - u) * 120 + 1, Math.min(1, u * 1.6), [1, 1, 1], 3);
      }
      if (S.burst >= 0 && wetAt(AT.weather)) {
        // when to laugh: he calls ho ho, then each ha jumps on its beat
        const calling = S.phase?.kind === 'call',
          c = calling ? laid.card.ho : laid.card.ha,
          many = calling ? 2 : 3,
          apart = c.pw + 1,
          z = Math.min(1, 158 / (many * apart));
        for (let i = 0; i < many; i++) {
          const beat = S.phase ? (t - S.phase.at) / (calling ? 0.42 : 0.34) - i : 9,
            turn = calling ? beat : ((beat % many) + many) % many,
            up = S.phase && beat >= 0 && turn < 1 ? Math.sin(turn * Math.PI) * live : 0;
          add(
            98 + (i - (many - 1) / 2) * apart * z,
            AT.weather.y + 26 - up * 5,
            0,
            z * (1 + up * 0.24),
            c,
            c.pw,
            c.ph,
            3 + up * 16,
            beat < 0 ? 0.45 : 1,
            mix3(cream, [1, 0.93, 0.32], up),
            1,
          );
        }
        if (S.left != null) number(minutes(S.left), laid.card.mid, 292, AT.correction.y + 39, 1 + 0.1 * bouncing * (S.left < 6 ? 2 : 0.5), cream);
      }
    };
    const upperCards = () => {
      for (const w of words) if (w.a > 0.004 && t < w.go && w.y0 <= PAGE.crease) put(w);
      if (S.timer != null) number(minutes(S.timer), laid.card.small, 32, 36, 1, S.wet > 160 ? cream : [0.11, 0.1, 0.09]);
      const mid = AT.head.x + AT.head.w / 2;
      if (S.phase && wetAt(AT.head) && live) {
        // he calls: "ho", "ho", one on each beat, across the whole box
        const call = S.phase.kind === 'call',
          x = beats(S.phase.at),
          c = laid.card.call,
          z = Math.min(0.94, 94 / c.pw);
        for (const j of [0, 1]) {
          const u = call ? clamp((x - j) / 0.24) : 1 - clamp(x / 0.16);
          if (u <= 0 || (!call && S.phase.kind !== 'answer')) continue;
          add(
            mid + (j ? 41 : -42),
            178 + (j ? 14 : -8),
            j ? 0.09 : -0.1,
            call ? z * mix(2.45, 1, u * u) : z * u,
            c,
            c.pw,
            c.ph,
            call ? (1 - u) * 90 + 2 : 2,
            Math.min(1, u * 3),
            [1, 1, 1],
            3,
          );
        }
      }
      if (S.score != null && wetAt(AT.head) && S.phase?.kind !== 'call') {
        if (S.score > 0 || !live) number(S.score, laid.card.big, mid, 250, 1 + 0.12 * Math.exp(-(t - S.bump) * 9) + 0.04 * bouncing, rgb(HUE.red), 3);
        else if (S.phase) {
          // nobody has laughed yet, so the box shows how
          const c = laid.card.giant[S.part % 3];
          add(mid, 178, -0.05, Math.min(1, 160 / c.pw) * (0.8 + 0.24 * me.beat), c, c.pw, c.ph, 3, 1, [1, 1, 1], 3);
        }
      }
    };
    const giants = () => {
      for (const g of S.giants) {
        const u = clamp((t - g.at) / 0.2);
        if (t < g.at) continue;
        const e = out(u),
          c = laid.card.giant[g.i],
          sit = t - g.at - 0.2,
          z = g.z * (u < 1 ? mix(0.1, 1.3, e) : 1 + 0.3 * Math.exp(-sit * 13) * Math.cos(sit * 32) + 0.05 * me.beat);
        add(
          mix(MOUTH.x, g.x, e),
          mix(MOUTH.y, g.y, e) - Math.sin(u * Math.PI) * 30,
          g.r + (1 - e) * 1.2 + 0.03 * me.beat * (g.i % 2 ? 1 : -1),
          z,
          c,
          c.pw,
          c.ph,
          6 + Math.sin(u * Math.PI) * 120,
          1,
          [1, 1, 1],
          2,
        );
      }
    };
    const crew = behind => {
      for (const q of S.out) {
        const w = where(q);
        if (!w || !!w.behind !== behind) continue;
        const col = q.i % CREW.cols,
          row = Math.floor(q.i / CREW.cols),
          e = 0.004;
        add(
          w.x,
          w.y,
          w.r,
          w.z,
          { uv: [(col + e) / CREW.cols, (row + e) / CREW.rows, (col + 1 - e) / CREW.cols, (row + 1 - e) / CREW.rows] },
          CREW.w,
          CREW.h,
          w.up,
          1,
          [1, 1, 1],
          2,
        );
      }
    };
    const petals = () => {
      if (S.petals < 0.01 || !live) return;
      const x0 = PAGE.w / 2 - S.x / S.s,
        wide2 = W / S.s,
        y0 = PAGE.h / 2 - S.y / S.s - 40,
        tall = H / S.s + 80;
      for (let i = 0; i < 76; i++) {
        const a = ((i * 0.6180339) % 1) * 1.0,
          b = (i * 0.7548776) % 1,
          v = 0.07 + 0.07 * ((i * 0.5698402) % 1),
          fallen = (b + (t - S.flash) * v) % 1,
          c = laid.card.petals[i % 3];
        if (i / 76 > S.petals) break;
        add(
          x0 + a * wide2 + Math.sin(t * (0.9 + a) + i) * 24,
          y0 + fallen * tall,
          t * (1.2 + b) * (i % 2 ? 1 : -1) + i,
          (0.8 + 0.9 * b) * Math.max(0.35, Math.abs(Math.cos(t * (1.6 + a * 2) + i))),
          c,
          c.pw,
          c.ph,
          60 + 80 * a,
          1,
          [1, 1, 1],
          2,
        );
      }
    };
    pile('lower', lowerCards);
    pile('upper', upperCards);
    pile('giants', giants);
    pile('behind', () => crew(true));
    pile('crew', () => crew(false));
    pile('loose', () => {
      for (const w of words) if (w.a > 0.004 && t >= w.go) put(w);
      for (const f of flying) add(...f);
      for (const p of pops)
        if (p.a >= 0)
          add(
            p.x,
            p.y,
            p.r,
            p.z * Math.min(1, p.a * 9),
            p.card,
            p.card.pw,
            p.card.ph,
            p.up,
            clamp((p.life - p.a) * 4),
            p.hue || [1, 1, 1],
            p.hue ? 1 : 2,
          );
    });
    pile('petals', petals);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, cards.subarray(0, n * 16));
    const type = (name, picture = pics.atlas) => {
      const [from, count] = group[name];
      if (!count) return;
      const v = use(P.word);
      gl.uniform1i(v.uAtlas, 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, picture);
      gl.bindVertexArray(mesh.card.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      for (let a = 0; a < 4; a++) gl.vertexAttribPointer(a + 1, 4, gl.FLOAT, false, 64, from * 64 + a * 16);
      mesh1(mesh.card, count);
    };
    const half = lower => {
      const v = use(P.sheet);
      gl.uniform4f(v.uBox, 0, lower ? PAGE.crease : 0, PAGE.w, PAGE.crease);
      gl.uniform1i(v.uGrey, 0);
      gl.uniform1i(v.uTint, 1);
      gl.uniform1i(v.uFibre, 2);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, pics.fibre);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, pics.tint);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, pics.grey);
      mesh1(mesh.half);
    };
    const print = (b, name, edge, ink) => {
      const v = use(P.print);
      if (ink != null) gl.uniform1f(v.uInk, Math.min(ink, S.ink));
      gl.uniform1i(v.uPic, 0);
      gl.uniform4f(v.uBox, b.x, b.y, b.w, b.h);
      gl.uniform3f(v.uFrame, ...edge);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, engraver.pictures[name]);
      mesh1(mesh.pic);
    };
    const deep = rgb(HUE.deep);
    const lower = () => {
      if (open) {
        if (news.drawing) print(AT.thing, 'thing', deep, AT.thing.y + (AT.thing.h + 6) * S.seen);
        print(AT.club, 'club', deep);
        type('lower');
      }
    };
    type('behind', engraver.pictures.crew);
    throwShadow();
    half(true);
    if (S.fold > 0) lower();
    half(false);
    if (S.fold <= 0) lower();
    print(AT.editor, 'face', cream);
    type('upper');
    type('giants');
    type('crew', engraver.pictures.crew);
    type('loose');
    const cup = table.find(q => q[0] === 'chai' && (q[4] == null || q[4] < 0 === S.fold > 0.6)),
      clear = S.shot !== 'cover' || table === WIDE || (cam.y + (cup[2] - cup[3] * 0.5 - PAGE.h / 2) * cam.s) / D - free.top + 34 > 8;
    if (clear && S.served > 0 && S.away < 1 && live) {
      const v = use(P.steam, 0),
        z = cup[3] * TEA.wide;
      still(v);
      gl.uniform1f(v.uShow, S.served * (1 - S.away) * (S.wet > 300 ? 0.55 : 1));
      gl.uniform4f(v.uBox, cup[1] + TEA.x * cup[3] - z * 0.75, cup[2] + TEA.y * cup[3] - z * 2.6, z * 1.5, z * 2.7);
      mesh1(mesh.one);
    }
    if (S.press > 0.001) {
      const f = frame(SHOTS.press),
        r = ROLL * f.s,
        sink = (1 - S.press) * r * 2.6,
        y = H - (H - free.bottom * D - r * 0.02) + r * 0.02 - sink,
        v = use(P.press, 0);
      gl.uniform2f(v.uRes, W, H);
      gl.uniform2f(v.uRoll, y, r);
      gl.uniform2f(v.uInker, y - r * 0.02, r * 0.3);
      gl.uniform1f(v.uTurn, -(S.feed * PAGE.h * f.s) / r);
      gl.uniform1f(v.uPx, f.s);
      gl.uniform2f(v.uBand, -1, ((y + r * 1.9) / H) * 2 - 1);
      gl.uniform1i(v.uType, 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, pics.type);
      mesh1(mesh.one);
    }
    type('petals');
    const lit = live ? Math.exp(-(t - S.flash) * 5.5) : 0;
    if (lit > 0.01) {
      const v = use(P.veil, 0);
      gl.uniform1f(v.uShow, lit * 0.94);
      gl.bindVertexArray(mesh.one.vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }

  reset();
  Object.assign(S, START);
  if (gl) boot();
  return {
    S,
    PAGE,
    AT,
    MOUTH,
    step,
    draw,
    size,
    reset,
    aim,
    glide(key, ...how) {
      if (key === 'feed') rolling = null;
      glide(key, ...how);
    },
    burst,
    laugh,
    ring,
    shout,
    mood: () => mood(-1),
    get words() {
      return words;
    },
    get ready() {
      return ready();
    },
    // the wood has come, or there is none to wait for
    get wooden() {
      return !gl || !!tiles.planks?.laid;
    },
    get news() {
      return news;
    },
    get lang() {
      return lang;
    },
    set,
    quality(q) {
      quality = q;
      size();
    },
    // today's paper is thrown in through the door, and lands on the table
    toss(secs) {
      S.hidden = 0;
      moving.delete('hidden');
      if (calm) return;
      S.toss = 1;
      S.wave = 0.4;
      S.lands = S.t + secs;
      glide('toss', 0, secs, u => u ** 1.45);
    },
    // tomorrow is another day: the colour runs back into his mouth
    drain(secs) {
      if (S.burst < 0 || calm) return false;
      Object.assign(S, {
        burst: -1,
        settled: -1,
        phase: null,
        lead: 0,
        left: null,
        timer: null,
        leak: 900,
        wet: 900,
        zero: null,
        petals: 0,
        out: [],
        giants: [],
      });
      moving.delete('petals');
      pops = [];
      moving.delete('clock');
      S.clock = 0;
      glide('leak', 0, secs, u => 1 - (1 - u) ** 1.7);
      return true;
    },
    // in the press, the rollers slide to their new height
    space({ beside, ...room }, secs = 0) {
      if (beside !== undefined) aside = beside;
      if (Object.keys(room).every(k => Math.abs(room[k] - asked[k]) < 1)) return;
      asked = { ...free, ...room };
      free = S.shot === 'press' && S.press > 0.5 ? { ...asked, top: free.top, bottom: free.bottom } : { ...asked };
      aim(S.shot, secs);
    },
    relay,
    say(part, secs) {
      // the words of one line appear as he reads them
      const mine = words.filter(w => w.part === part),
        total = mine.reduce((a, w) => a + w.q.length + 1, 0) || 1;
      let n = 0;
      for (const w of words) if (w.show < S.t && !['mast', 'headline', 'deck'].includes(w.part)) w.dim = 0.62;
      for (const w of mine) {
        const at = S.t + (secs * n) / total;
        w.show = Math.min(w.show, at);
        w.hop = at;
        w.dim = 1;
        n += w.q.length + 1;
      }
      if (S.shot === 'read') aim('read', 0.9, part);
    },
    drop(part) {
      // a line stamped on whole, word by word
      const mine = words.filter(w => w.part === part && w.show > S.t);
      mine.forEach((w, i) => {
        w.show = w.fell = S.t + i * 0.075;
      });
      return mine.length * 0.075;
    },
    voice(v, shape) {
      S.voice = v;
      if (shape) S.shape = shape;
    },
    hold(v) {
      S.want = v;
    },
    // the press pulls the sheet as far as `to` in so many seconds and strokes. rest: what it only inches through while he is still writing
    roll(to, secs, strokes, rest = 0) {
      moving.delete('feed');
      rolling = { from: S.feed, to, at: S.t, run: secs, strokes, rest, n: 0 };
    },
    // and the knife cuts it free
    cut() {
      S.knock = S.thump = S.t;
      S.power = 0.32;
      S.wave = 0.6;
      glide('wave', 0, 0.9, out);
      ring(0.3);
    },
    slip(k = 1) {
      S.kick = S.t;
      S.kicked = k;
      ring(0.5 * k);
    },
    look(x, y) {
      S.lookTo = [x, y];
    },
    watch(clientX, clientY) {
      // his eyes follow a finger or a mouse, wherever his picture is
      const b = canvas.getBoundingClientRect(),
        c = photograph(camera()),
        [x, y, z] = c
          ? [c[0] / D, c[1] / D - (c[2] / D) * 0.06, (c[2] / D) * 0.8]
          : [(S.x + (MOUTH.x - PAGE.w / 2) * S.s) / D, (S.y + (MOUTH.y - 40 - PAGE.h / 2) * S.s) / D, (170 * S.s) / D];
      S.lookTo = [clamp((clientX - b.left - x) / z, -1, 1), clamp((clientY - b.top - y) / z, -1, 1)];
    },
    listen(on) {
      // a hand behind his ear
      if (on && calm) S.hark = 1;
      else glide('hark', on ? 1 : 0, on ? 0.5 : 0.25, on ? spring : smooth);
    },
    show(secs) {
      if (calm) S.card = 1;
      else glide('card', 1, secs, u => u ** 1.4);
    },
    // b: the band's beat, counted from the first of the minute. Before that it is below zero
    beat(b) {
      S.zero = S.t - b * BEAT;
    },
    phase(kind, move, from) {
      if (kind && move !== S.phase?.move) {
        S.lead = 0;
        glide('lead', 1, 0.45, spring);
        S.before = S.part;
        S.part = Math.max(0, ['clap', 'sky', 'phone', 'belly'].indexOf(move));
        S.moved = S.t;
        if (S.part && !calm) {
          S.spread = 0;
          glide('spread', 1, 0.9, u => u * u);
        }
      }
      const next = move !== S.phase?.move;
      S.phase = kind && { kind, move, at: from == null || S.zero == null ? S.t : S.zero + from * BEAT };
      if (next && S.shot === 'club') aim('club', 0.9);
    },
    join,
    // the last picture of the minute: a flash, and they hold still. Then marigolds, and dancing for as long as the band plays
    portrait(beatsLong = 46, hits = []) {
      S.flash = S.knock = S.thump = S.t;
      S.power = 0.8;
      S.phase = { kind: 'finale', move: 'sky', at: S.t, hits: [...hits], end: beatsLong };
      S.lead = calm ? 1 : S.lead;
      S.hand = -9;
      for (const q of S.out) if (!q.spot) q.secs = 0;
      if (!calm) while (join());
      for (const q of S.out) if (q.spot && S.t < q.at + q.secs) q.at = S.t - q.secs - 0.6; // nobody is in the air on a photograph
      glide('petals', 1, 1.6);
      glide('spread', 1, 0);
    },
    settle() {
      S.settled = S.t;
      if (S.phase) S.phase = null;
      S.lead = 0;
      if (S.petals) glide('petals', 0, 4);
    },
    sweep() {
      S.sweep = true;
      // the big ones fall off the page as well
      for (const g of S.giants) {
        const c = laid.card.giant[g.i];
        pops.push({
          x: g.x,
          y: g.y,
          vx: (dice() - 0.5) * 260,
          vy: -190 - dice() * 120,
          r: g.r,
          vr: (dice() - 0.5) * 5,
          z: g.z,
          a: 0.5,
          life: 2.2,
          card: c,
          g: 1300,
          up: 40,
        });
      }
      S.giants = [];
    },
    stamp() {
      // today's workout, done
      S.stamped = S.t;
    },
    tick(second, laughing) {
      S.hand = second;
      if (laughing) S.raysTo[clamp(Math.floor(second), 0, 59)] = 1;
    },
    score(n) {
      if (n !== S.score) S.bump = S.t;
      S.score = n;
    },
    left(n) {
      S.left = n;
    },
    tilt(x, y) {
      tilt.tx = x;
      tilt.ty = y;
    },
    at(clientX, clientY) {
      const b = canvas.getBoundingClientRect();
      return { x: ((clientX - b.left) * D - S.x) / S.s + PAGE.w / 2, y: ((clientY - b.top) * D - S.y) / S.s + PAGE.h / 2 };
    },
  };
}
