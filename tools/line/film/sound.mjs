// The film's sound, all made here: a tanpura, a plucked note for each guess, falling flour, a broom, birds at dawn.
// Voices go on top, and everything else steps back while someone speaks.
//
//   const s = makeSound(seconds);  s.tanpura(0, 70, .5);  s.pluck(t, 7);  s.voice(pcm, t, { gain, pan });  s.finish() -> stereo Float32Array
export const RATE = 48000, SA = 146.83;                                // Sa is D3. Notes are counted in semitones above it
export const MOHANAM = [0, 2, 4, 7, 9];                                // the five notes of raga Mohanam
export const step = n => 12 * Math.floor(n / 5) + MOHANAM[((n % 5) + 5) % 5];

function chance(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const strings = new Map();
function string_(f) { // one tanpura string: overtones that bloom and slide down, as they do over its curved bridge
  if (strings.has(f)) return strings.get(f); const n = Math.floor(6 * RATE), out = new Float32Array(n), many = Math.min(30, Math.floor(7000 / f));
  for (let k = 1; k <= many; k++) { const w = 2 * Math.PI * f * k * (1 + .00006 * k * k) / RATE; let p = k * 1.7; for (let i = 0; i < n; i++) { const t = i / RATE, c = 3.5 + 17 * Math.exp(-t * .85), g = (k - c) / 3.4, a = k ** -.62 * Math.exp(-t * (.42 + .035 * k)) * (.30 + 1.25 * Math.exp(-g * g)); out[i] += a * Math.sin(p); p += w; } }
  for (let i = 0; i < n; i++) out[i] *= Math.min(1, i / (.012 * RATE)) * Math.min(1, (n - i) / (.5 * RATE)) * .10; strings.set(f, out); return out;
}
export function makeSound(seconds, seed = 11) {
  const N = Math.ceil(seconds * RATE), bus = () => [new Float32Array(N), new Float32Array(N)], bed = bus(), fx = bus(), wet = new Float32Array(N), talk = bus(), r = chance(seed);
  const add = (to, x, t, g = 1, pan = 0, send = 0) => { const at = Math.round(t * RATE), l = g * Math.cos((pan + 1) * Math.PI / 4), q = g * Math.sin((pan + 1) * Math.PI / 4); for (let i = Math.max(0, -at); i < x.length && at + i < N; i++) { to[0][at + i] += x[i] * l; to[1][at + i] += x[i] * q; if (send) wet[at + i] += x[i] * g * send; } };
  const s = {
    N, talk,
    tanpura(from, to, g = 1) { for (let t = from, k = 0; t < to; k++) { const q = k % 4; add(bed, string_([SA * .749, SA, SA * 1.0008, SA / 2][q]), t, g * [.75, .8, .8, 1][q], [-.35, .3, -.1, .1][q], .12); t += [1.12, .86, .86, 1.5][q]; } },
    pluck(t, note, g = .5, pan = 0) { // a struck string, after Karplus and Strong
      const f = SA * 2 ** (note / 12), d = RATE / f, n = Math.floor(2.8 * RATE), D = Math.floor(d - .5), frac = d - .5 - D, line = new Float32Array(D + 2), out = new Float32Array(n); let low = 0; for (let i = 0; i < line.length; i++) { low += (r() * 2 - 1 - low) * .62; line[i] = low; }
      const keep = .9965 - Math.min(.006, f / 90000); let i0 = 0, was = 0; for (let i = 0; i < n; i++) { const a = line[i0], b = line[(i0 + 1) % line.length], x = a + (b - a) * frac, y = keep * (.58 * x + .42 * was); was = x; line[i0] = y; i0 = (i0 + 1) % line.length; out[i] = x * Math.min(1, (n - i) / (.4 * RATE)); }
      add(fx, out, t, g, pan, .42); },
    sweep(t, seconds_ = 2.2, notes = 21, g = .20) { for (let i = 0; i < notes; i++) s.pluck(t + seconds_ * (i / notes) ** 1.12, step(i - 5), g * (.7 + .3 * i / notes), -.7 + 1.4 * i / notes); },          // a swarmandal, run from low to high
    swell(t, seconds_, notes, g = .2) { // a held chord that opens slowly, like the bellows of a harmonium
      notes.forEach((note, q) => { const f = SA * 2 ** (note / 12), n = Math.floor(seconds_ * RATE), x = new Float32Array(n), many = Math.min(14, Math.floor(6000 / f)); for (let k = 1; k <= many; k++) for (const off of [-.0016, .0013]) { let p = k * 2.1 + q; const w = 2 * Math.PI * f * k * (1 + off) / RATE, a = k ** -1.15 * (k % 2 ? 1 : .7) * .10; for (let i = 0; i < n; i++) { const v = i / n, open = Math.min(1, Math.max(0, v * 3.2 - k * .06)); x[i] += a * open * Math.sin(p); p += w * (1 + .0012 * Math.sin(i / RATE * 33 + q)); } } for (let i = 0; i < n; i++) { const v = i / n; x[i] *= Math.sin(Math.min(1, v * 2.4) * Math.PI / 2) ** 2 * Math.min(1, (1 - v) * 2.2) ** 1.5; } add(fx, x, t, g, notes.length > 1 ? q / (notes.length - 1) * 1.2 - .6 : 0, .35); });
    },
    flour(level, g = 1) { let a = 0, b = 0, c = 0, e = 0; const x = new Float32Array(N); for (let i = 0; i < N; i++) { if (i % 480 === 0) e = level(i / RATE); c += (e - c) * .0009; const n = r() * 2 - 1; a += (n - a) * .55; b += (a - b) * .20; const grit = r() < .0035 * (c + .0001) ? (r() - .5) * 7 : 0; x[i] = ((a - b) * .11 + grit * .10) * c; } add(fx, x, 0, g, .06, .05); },
    broom(t, seconds_ = .9, g = .5) { for (let k = 0; k < 3; k++) { const n = Math.floor(.42 * RATE), x = new Float32Array(n); let a = 0, b = 0; for (let i = 0; i < n; i++) { const u = i / n, cut = .10 + .34 * Math.sin(Math.PI * u), m = r() * 2 - 1; a += (m - a) * cut; b += (a - b) * .05; x[i] = (a - b) * Math.sin(Math.PI * u) ** 1.6 * (.7 + .3 * r()); } add(fx, x, t + k * seconds_ / 3 - .04, g, -.6 + .6 * k, .15); } },
    birds(from, to, g = .5) { for (let t = from; t < to; t += .5 + r() * 1.5) { const pan = r() * 1.6 - .8, base = 2700 + r() * 1900, many = 2 + Math.floor(r() * 4), far = .3 + .7 * r(); for (let k = 0; k < many; k++) { const n = Math.floor((.045 + r() * .06) * RATE), x = new Float32Array(n), up = (r() - .35) * 1500; let p = 0; for (let i = 0; i < n; i++) { const u = i / n; p += 2 * Math.PI * (base + up * u + 160 * Math.sin(u * 40)) / RATE; x[i] = Math.sin(p) * Math.sin(Math.PI * u) ** 2; } add(fx, x, t + k * (.09 + r() * .05), g * .05 * far, pan, 1.1); } } },
    voice(x, t, { gain = 1, pan = 0, room = .05, behind = false } = {}) { add(behind ? fx : talk, x, t, gain * Math.SQRT2, pan, room); },          // behind: part of the music, so nothing steps back for it
    finish() {
      // A room: eight delays feeding one another.
      const D = [1423, 1777, 2137, 2543, 3049, 3571, 4051, 4663], lines = D.map(d => new Float32Array(d)), at = D.map(() => 0), damp = new Float64Array(8), L = new Float32Array(N), R = new Float32Array(N);
      for (let i = 0; i < N; i++) { let sum = 0, l = 0, q = 0; const v = []; for (let k = 0; k < 8; k++) { const x = lines[k][at[k]]; damp[k] += (x - damp[k]) * .42; v[k] = damp[k] * 10 ** (-3 * D[k] / RATE / 2.1); sum += v[k]; k & 1 ? q += x : l += x; } for (let k = 0; k < 8; k++) { lines[k][at[k]] = wet[i] * .5 + v[k] - sum * .25; if (++at[k] === D[k]) at[k] = 0; } L[i] = l * .33; R[i] = q * .33; }
      // Step back while someone speaks, quickly down and slowly up again.
      const out = new Float32Array(N * 2); let e = 0, duck = 1; for (let i = 0; i < N; i++) { const v = Math.abs(talk[0][i]) + Math.abs(talk[1][i]); e += (v - e) * (v > e ? .02 : .00006); const want = 1 / (1 + 7 * Math.min(.32, e)); duck += (want - duck) * (want < duck ? .0009 : .00005); const soft = x => Math.tanh(x * 1.1) / 1.1; out[i * 2] = soft((bed[0][i] + fx[0][i] + L[i]) * duck + talk[0][i]); out[i * 2 + 1] = soft((bed[1][i] + fx[1][i] + R[i]) * duck + talk[1][i]); }
      return out;
    },
  };
  return s;
}
