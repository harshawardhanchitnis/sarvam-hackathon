// How a man tries not to laugh. Called once for every drawing, twelve times a second.
//   const act = Actor(random);
//   const pose = act(t, { strain, want, kick, voice, shape, look, reading, open, ... })      a face for engrave.js: see REST in head.js
//
// strain: 0 to 1.2, how hard it is.  want: where the strain is heading.  kick: when he last let a snort slip.  voice: how loud he is right now
// shape: [round, hiss], what his mouth is saying.  look: where he should look.  reading: his eyes are on the page
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  mix = (a, b, k) => a + (b - a) * k,
  ease = (a, b, v) => {
    const u = clamp((v - a) / (b - a));
    return u * u * (3 - 2 * u);
  },
  // up and back again
  bell = (t, at, secs) => (t <= at || t >= at + secs ? 0 : Math.sin(((t - at) / secs) * Math.PI));

export function Actor(dice = Math.random) {
  let last = 0,
    was = 0, // where the strain was heading at the last drawing
    breath = -9,
    puff = [0, 0],
    gaze = [0, 0],
    dart = { at: 0, to: null, until: 0 },
    blink = { at: 1.6, twice: false },
    twitch = { at: 2, side: 1, size: 1 },
    gulp = { at: 4 },
    brow = { at: 5, side: 0 },
    lines = 0; // how far down the page his eyes are
  const soon = (t, a, b) => t + a + dice() * (b - a);

  return (t, c) => {
    if (t < last) {
      // a new paper: the clock began again
      blink.at = t + 1.6;
      twitch.at = gulp.at = brow.at = t + 2;
      dart = { at: t + 1, to: null, until: 0 };
      breath = -9;
    }
    const dt = Math.min(0.2, Math.max(0.001, t - last)),
      gone = c.open > 0.05,
      s = gone || c.soft ? 0 : clamp(c.strain, 0, 1.2),
      loud = clamp(c.voice || 0),
      [oo, hiss] = c.shape || [0, 0],
      slipped = t - c.kick;
    last = t;

    // He sees the next line coming and takes a breath
    if ((c.want || 0) - was > 0.1) breath = t;
    was = c.want || 0;
    const gasp = bell(t, breath, 0.42) * (gone ? 0 : 1),
      snort = slipped >= 0 && slipped < 0.18 && !gone ? (c.kicked ?? 1) : 0, // it gets out
      stern = slipped >= 0.18 && slipped < 0.95 && !gone ? 1 - ease(0.6, 0.95, slipped) : 0; // and he pretends that nothing happened

    // ---------- eyes
    if (t > blink.at + 0.17) {
      blink.twice = !blink.twice && dice() < 0.22;
      blink.at = blink.twice ? t + 0.12 : soon(t, mix(2.4, 0.9, clamp(s)), mix(5.2, 2.2, clamp(s)));
    }
    const lids = t >= blink.at ? (t < blink.at + 0.09 ? 1 : 0.55) : 0;
    let [x, y] = c.look || [0, 0];
    if (c.reading && loud > 0.04) {
      // along the line, back, and one line down
      lines += dt / 1.15;
      x = -0.72 + 1.44 * ease(0, 0.86, lines % 1) * (lines % 1 < 0.86 ? 1 : 1 - ease(0.86, 1, lines % 1));
      y = 0.34 + 0.14 * (Math.floor(lines) % 4);
      dart.to = null;
    } else if (s > 0.12 && !stern && !c.calm) {
      if (dart.to && t > dart.until) {
        dart.to = null;
        dart.at = soon(t, 0.25, mix(1.7, 0.55, clamp(s)));
      } else if (!dart.to && t > dart.at) {
        const all = [[0.95, 0.05], [-0.95, 0.05], [0.7, -0.6], [-0.75, -0.5], [0, 0.75], [0.1, -0.9]]; // prettier-ignore
        dart.to = all[(dice() * all.length) | 0];
        dart.until = soon(t, 0.17, 0.6);
      }
      if (dart.to) [x, y] = dart.to;
    }
    if (stern) [x, y] = [0, 0]; // straight at you
    gaze = [x, y].map((v, i) => mix(gaze[i], v, 1 - Math.exp(-dt * 30))); // eyes jump, they do not slide

    // ---------- the moustache gives him away
    if (t > twitch.at + 0.55) {
      twitch.at = soon(t, mix(1.8, 0.2, clamp(s)), mix(4, 0.9, clamp(s)));
      twitch.side = dice() < 0.62 ? 1 : 0;
      twitch.size = 0.45 + dice() * 0.6;
    }
    const tug = s > 0.16 && !c.calm ? bell(t, twitch.at, 0.32) * twitch.size * ease(0.12, 0.5, s) - bell(t, twitch.at + 0.3, 0.22) * 0.25 : 0,
      stuck = [ease(0.98, 1.16, s), ease(0.72, 1.0, s) + 0.55 * bell(s, 0.42, 0.26)], // the right corner goes first
      corner = [0, 1].map(i =>
        clamp(
          Math.max(stuck[i] * (0.8 + 0.2 * Math.sin(t * 17 + i)), i === twitch.side ? tug : 0) +
            snort * 0.85 -
            stern * 0.3 +
            loud * 0.05 * Math.sin(t * 23 + i * 2),
          -0.4,
          1.1,
        ),
      );

    // ---------- breath, and what he does with it
    if (t > gulp.at + 0.5) gulp.at = soon(t, mix(4, 1.3, clamp(s)), mix(8, 2.8, clamp(s)));
    if (slipped > 0.5 && slipped < 0.6 && gulp.at > t + 0.2) gulp.at = t; // he swallows it
    const swallow = s > 0.28 ? bell(t, gulp.at, 0.46) : 0;
    const kept = (1 - 0.8 * clamp(loud * 3)) * (1 - swallow * 0.45) * (1 - snort * 0.9),
      full = [ease(0.5, 0.95, s), ease(0.24, 0.62, s)]; // one cheek goes first
    puff = puff.map((v, i) => {
      const to = clamp(full[i] * kept * (1 + (i ? 1 : -1) * 0.14 * Math.sin(t * 1.7)) + gasp * 0.12, 0, 1.15);
      return v + (to - v) * (1 - Math.exp(-dt * (to > v ? 5 : 16)));
    });

    // ---------- brows
    if (t > brow.at + 0.7) {
      brow.at = soon(t, 1.6, 5);
      brow.side = dice() < 0.5 ? 0 : 1;
    }
    const lift = bell(t, brow.at, 0.6) * (0.35 + 0.5 * clamp(s)),
      brows = [0, 1].map(
        i =>
          (i === brow.side ? lift : lift * 0.2) +
          gasp * 0.7 +
          swallow * 0.5 +
          snort * 1.1 +
          ease(0.5, 1.1, s) * 0.55 +
          Math.max(0, loud - 0.55) * 0.7 -
          stern * 0.7,
      );

    const small = loud < 0.07 ? 0 : loud; // lips together between words
    return {
      t: (s > 0.1 || gone) && !c.calm ? t : 0, // the clock only matters to him when he trembles or laughs
      strain: s,
      open: c.open,
      beat: c.beat,
      talk: snort ? 0.42 * snort : small * (1 - hiss * 0.55),
      round: snort ? 0.5 : c.round || (small ? oo * 0.8 : 0),
      look: gaze,
      blink: snort > 0.7 ? 0.9 : lids,
      soft: c.soft,
      puff: gone ? null : puff,
      corner: gone ? [0, 0] : corner,
      gulp: swallow,
      brows: gone ? [0, 0] : brows,
      squint: clamp(ease(0.55, 1.05, s) * 0.62 + snort * 0.4 - gasp * 0.5 - swallow * 0.4 - stern * 0.4, -0.2, 1),
      tilt: c.calm ? 0 : 0.018 * Math.sin(t * 0.7) + (s > 0.1 ? 0.03 * s * Math.sin(t * 2.3) : 0) - gasp * 0.03 + snort * 0.06,
      move: c.move,
      lead: c.lead,
      clap: c.clap,
    };
  };
}
