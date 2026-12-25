// Practice answers, used only when there is no Sarvam key. Nothing here is ever shown on the deployed site.
export function wav(pcm, rate) {                                     // Int16Array -> a WAV file in a Buffer
  const b = Buffer.alloc(44 + pcm.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + pcm.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(pcm.length * 2, 40);
  Buffer.from(pcm.buffer, pcm.byteOffset, pcm.length * 2).copy(b, 44);
  return b;
}
// A hum with the length and rhythm of speech, about 13.4 characters a second, so timing and lip movement can be judged.
export function fakeSpeech(text, pace = 1, rate = 24000) {
  const sec = Math.max(0.4, text.length / 13.4 / (pace || 1)), n = Math.round(sec * rate), out = new Int16Array(n), gaps = [];
  let k = 0; for (const word of text.split(/\s+/)) { gaps.push([(k + word.length) / text.length, /[।.,?]$/.test(word) ? 0.16 : 0.03]); k += word.length + 1; }
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate, u = i / n, near = gaps.find(([g]) => u < g + 0.02), hush = near && u > near[0] - near[1] / sec ? 0.08 : 1;
    phase += 2 * Math.PI * (128 + 22 * Math.sin(t * 2.1) + 9 * Math.sin(t * 5.3)) / rate;
    const beat = 0.25 + 0.75 * Math.abs(Math.sin(t * Math.PI * 4.6)) ** 0.7, tone = Math.sin(phase) + 0.5 * Math.sin(2 * phase) + 0.3 * Math.sin(3 * phase + 1) + 0.16 * Math.sin(5 * phase);
    out[i] = 6200 * tone * beat * hush * Math.min(1, t * 30, (sec - t) * 30);
  }
  return out;
}
const HEARD = [
  ['hi-IN', 'कोई नया ऐप बना रहे हो क्या?'], ['en-IN', 'Is it a robot that makes tea?'], ['mr-IN', 'लग्नाची वेबसाइट असेल'],
  ['ta-IN', 'ஒரு புது கேம் தானே?'], ['bn-IN', 'একটা রোবট বানাচ্ছ?'], ['te-IN', 'కొత్త దుకాణం పెడుతున్నావా?'], ['gu-IN', 'પતંગ બનાવો છો?'], ['kn-IN', 'ಏನೋ ಆಟ ಇರಬೇಕು'],
];
// Finds the loud part of a WAV and lays the words along it, so words land roughly where someone spoke.
export async function fakeHear(file, sample) {
  const b = Buffer.from(await file.arrayBuffer()), pick = typeof sample === 'string' ? ['hi-IN', sample] : sample || HEARD[b.length % HEARD.length];
  let start = 0.1, end = 2.6;
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.length > 400) {
    const rate = b.readUInt32LE(24), hop = Math.round(rate / 50), n = Math.floor((b.length - 44) / 2 / hop), loud = [];
    for (let f = 0; f < n; f++) { let e = 0; for (let i = 0; i < hop; i++) e += (b.readInt16LE(44 + (f * hop + i) * 2) / 32768) ** 2; loud.push(Math.sqrt(e / hop)); }
    const top = Math.max(...loud), on = loud.map(v => v > top * 0.12);
    start = Math.max(0, on.indexOf(true)) / 50; end = Math.max(start + 0.3, (on.lastIndexOf(true) + 1) / 50);
  }
  const words = pick[1].split(/\s+/), all = words.join('').length; let done = 0;
  return { text: pick[1], lang: pick[0], sure: 0.97, sample: true, words: words.map(text => { const a = done / all; done += text.length; return { text, start: +(start + (end - start) * a).toFixed(3), end: +(start + (end - start) * (done / all) - 0.02).toFixed(3) }; }) };
}
export function fakeDecide(state, asks, sample) {
  if (typeof sample === 'function') return sample(state, asks);
  if (sample) return sample;
  return Object.fromEntries(Object.entries(asks).map(([id, q]) => {
    if (q.type !== 'choice') return [id, { noul: 0.85 }];
    const names = Object.keys(q.criteria); return [id, { probabilities: Object.fromEntries(names.map((n, i) => [n, i ? 0.1 / Math.max(1, names.length - 1) : 0.9])) }];
  }));
}
export function fakeWrite({ sample, schema, user }) {
  if (typeof sample === 'function') return sample(user);
  if (sample) return structuredClone(sample);
  if (!schema) return 'A practice answer.';
  return Object.fromEntries(Object.entries(schema.properties).map(([k, v]) => [k, v.enum ? v.enum[0] : v.type === 'boolean' ? true : v.type === 'number' || v.type === 'integer' ? 1 : v.type === 'array' ? [] : `sample ${k.replace(/_/g, ' ')}`]));
}
