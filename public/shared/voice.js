// Plays a voice while it is still arriving, and knows how loud it is at the moment you hear it.
//
//   const voice = openVoice(ctx);                             // ctx: an AudioContext made or resumed inside a tap
//   await voice.play(await fetch('/api/paper-say', {...}));   // raw 16-bit 24 kHz mono. Resolves when it has been heard
//   await voice.clip('clips/cough.mp3');                      // a stored file, the same way
//   voice.level()                                             // 0 to 1 right now: read it once a frame
//   voice.stop();
import { loudness } from './mic.js';
const RATE = 24000, HOP = 0.02;

export function openVoice(ctx, out = ctx.destination) {
  const gain = ctx.createGain(); gain.connect(out);
  let env = [], live = new Set(), turn = 0, at = 0;
  const heard = () => ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0);
  function add(buf) {
    const src = ctx.createBufferSource(), x = buf.getChannelData(0), hop = Math.round(HOP * buf.sampleRate); src.buffer = buf; src.connect(gain);
    at = Math.max(at, ctx.currentTime + 0.08); src.start(at); live.add(src); src.onended = () => live.delete(src);
    for (let i = 0; i < x.length; i += hop) { let e = 0; const end = Math.min(i + hop, x.length); for (let j = i; j < end; j++) e += x[j] * x[j]; env.push([at + i / buf.sampleRate, loudness(Math.sqrt(e / (end - i)))]); }
    at += buf.duration;
  }
  const finish = async mine => { while (mine === turn && heard() < at) await new Promise(r => setTimeout(r, Math.min(120, Math.max(10, (at - heard()) * 1000)))); return mine === turn; };
  const begin = () => { env = []; at = 0; return turn; };
  return {
    // How long it will have run once everything received so far has been heard: for lining other things up.
    get ends() { return at; },
    async play(res, { queue = false } = {}) {
      if (!res.ok) throw new Error('no voice: ' + res.status);
      const mine = queue ? turn : begin(), reader = res.body.getReader(); let left = new Uint8Array(0), first = true;
      for (;;) {
        const { done, value } = await reader.read(); if (mine !== turn) { reader.cancel().catch(() => {}); return false; }
        if (done) break;
        let bytes = new Uint8Array(left.length + value.length); bytes.set(left); bytes.set(value, left.length);
        if (first) { if (bytes.length < 44) { left = bytes; continue; } first = false; if (bytes[0] === 82 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 70) bytes = bytes.slice(44); }
        const n = bytes.length >> 1; left = bytes.slice(n * 2); if (!n) continue;          // a piece can end half way through a sample
        const view = new DataView(bytes.buffer, bytes.byteOffset), buf = ctx.createBuffer(1, n, RATE), x = buf.getChannelData(0); for (let i = 0; i < n; i++) x[i] = view.getInt16(i * 2, true) / 32768;
        add(buf);
      }
      return finish(mine);
    },
    async clip(url, { queue = false } = {}) {
      const mine = queue ? turn : begin(), r = await fetch(url); if (!r.ok) throw new Error('no clip: ' + url);
      const buf = await ctx.decodeAudioData(await r.arrayBuffer()); if (mine !== turn) return false; add(buf); return finish(mine);
    },
    level() { const t = heard(); while (env.length > 1 && env[1][0] <= t) env.shift(); return env.length && env[0][0] <= t && t - env[0][0] < 0.05 ? env[0][1] : 0; },
    stop() { turn++; for (const s of live) { try { s.stop(); } catch { /* it had not begun */ } } live.clear(); env = []; at = 0; },
  };
}
