// Loads short recordings and plays them at exact times. Used by band.js and doorstep.js.
//
//   const out = desk(ctx);                 // where a page's sounds go: a limiter, then the speaker
//   const clips = openClips(ctx, out, '/paper/music/');
//   await clips.load(['tick'])             // true when all of them can play. Never throws
//   clips.play('tick', { when, gain, rate, pan })   // returns the playing sound, or null if it hasn't loaded
export function openClips(ctx, out, base) {
  const bufs = new Map(), asked = new Map();
  const get = name => {
    if (!asked.has(name)) asked.set(name, fetch(`${base}${name}.mp3`).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))).then(b => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no)))
      .then(b => { bufs.set(name, b); return true; }).catch(() => { asked.delete(name); return false; }));          // may be asked for again later
    return asked.get(name);
  };
  return {
    get: name => bufs.get(name) || null,
    has: (...names) => names.every(n => bufs.has(n)),
    load: async names => (await Promise.all(names.map(get))).every(Boolean),
    play(name, { when = 0, gain = 1, rate = 1, pan = 0, from = 0, to = out, loop } = {}) {
      const buf = bufs.get(name); if (!buf) return null;
      const src = ctx.createBufferSource(), vol = ctx.createGain(); src.buffer = buf; src.playbackRate.value = rate; vol.gain.value = gain; src.connect(vol);
      if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; vol.connect(p).connect(to); } else vol.connect(to);
      if (loop) { src.loop = true; [src.loopStart, src.loopEnd] = loop; }
      src.start(Math.max(when, ctx.currentTime), from);
      return { src, vol, stop(at = ctx.currentTime, fade = 0.04) { const t = Math.max(at, ctx.currentTime); vol.gain.setValueAtTime(vol.gain.value, t); vol.gain.linearRampToValueAtTime(0, t + fade); try { src.stop(t + fade + 0.01); } catch { /* already over */ } } };
    },
  };
}
// One limiter for a whole page: everything goes through it, so that many sounds at once never crackle.
export function desk(ctx) {
  const d = ctx.createDynamicsCompressor(); d.threshold.value = -4; d.knee.value = 3; d.ratio.value = 20; d.attack.value = 0.002; d.release.value = 0.12; d.connect(ctx.destination); return d;
}
// Some browsers leave a few hundredths of silence before an mp3. first: where its first loud sample should be, in seconds.
export function lead(buf, first) {
  const x = buf.getChannelData(0), n = Math.min(x.length, Math.round(0.25 * buf.sampleRate)); let top = 0, i = 0; for (let k = 0; k < n; k++) top = Math.max(top, Math.abs(x[k]));
  while (i < n && Math.abs(x[i]) < top * 0.3) i++; const late = i / buf.sampleRate - first; return late > 0.004 && late < 0.09 ? late : 0;
}
