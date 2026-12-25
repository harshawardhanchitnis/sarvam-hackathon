// Three quick taps on "What's being made?" show how this phone is doing: for trying the page on real ones.
// Each line is worked out only when it is drawn. Nothing is stored or sent.
import { check } from '../shared/check.js';

const parts = {}, line = (name, say) => check.say(name, { toString: say }), secs = ms => (ms / 1000).toFixed(1) + ' s';
// The page says how long every picture took, in seconds, and in which part of the visit.
export function pace(part, took) {
  if (!(took > 0 && took < .5)) return; const p = parts[part] ||= { n: 0, time: 0, slow: 0 }; p.n++; p.time += took; if (took > .024) p.slow++;
}
// now: how things are at the moment, as the page knows them. Times are in milliseconds.
export function report(element, now) {
  if (element) check.on(element); let mic = null, lost = 0; now.canvas?.addEventListener('webglcontextlost', () => lost++);
  line('First flour', () => now.first ? `after ${secs(now.first)}` : 'not yet');
  line('Frames a second, part by part', () => Object.entries(parts).map(([k, p]) => `${k} ${Math.round(p.n / p.time)} (${Math.round(100 * p.slow / p.n)}% slow)`).join(', ') || 'none yet');
  line('Picture', () => `${now.sharp.toFixed(1)} of ${devicePixelRatio} dots, ${now.dots} dots in the drawing, ${now.voices} voices${lost ? `, graphics lost ${lost} times` : ''}`);
  line('Graphics', () => { const gl = now.gl; if (!gl) return 'plain drawing, no WebGL 2'; const x = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).slice(0, 80); });
  line('Sound', () => { const c = now.ctx; if (now.mic && now.mic !== mic) check.mic((mic = now.mic).stream); return c ? `${c.state}, ${c.sampleRate} a second${c.outputLatency ? `, ${Math.round(c.outputLatency * 1000)} ms late` : ''}` : 'not woken yet'; });
  line('Last guess', () => { const g = now.guess; return g.let ? ['words', 'answer', 'voice'].map(k => `${k} ${g[k] ? 'after ' + secs(g[k] - g.let) : 'not yet'}`).join(', ') : 'none yet'; });
}
