// A small panel for trying a page on a real phone. It shows how smoothly the page runs, what the microphone is doing,
// and whatever the page tells it, so that one screenshot answers most questions. Nothing is stored or sent.
//
//   import { check } from '../shared/check.js';
//   check.on(element);                  // three quick taps on this element show the panel, three more hide it
//   check.say('Laughs heard', 3);       // a line of the page's own. Say it again to change it
//   check.mic(stream);                  // the microphone, once there is one
const said = new Map(), faults = [], gaps = [];
let panel = null, last = 0, drawn = 0;

// Milliseconds between frames in, frames a second out: the usual pace, and the pace of the slowest one in twenty.
export function pace(ms) {
  if (ms.length < 20) return null;
  const s = [...ms].sort((a, b) => a - b), rate = at => Math.round(1000 / s[Math.floor(at * (s.length - 1))]);
  return { usual: rate(0.5), slow: rate(0.95) };
}

const yes = v => (v === undefined ? 'not known' : v ? 'on' : 'off');
function text() {
  const p = pace(gaps), at = performance.now() / 1000;
  return [
    ['Frames a second', p ? `${p.usual} usually, ${p.slow} when slow` : 'counting'],
    ['Screen', `${innerWidth} x ${innerHeight}, ${devicePixelRatio} dots per pixel`],
    ['Open for', `${Math.round(at)} s`],
    ...said,
    ...faults.map(f => ['Fault', f]),
    ['Browser', navigator.userAgent.replace(/^Mozilla\/5\.0 /, '')],
  ].map(([k, v]) => `${k}: ${v}`).join('\n');
}
function frame(t) {
  if (!panel) return;
  requestAnimationFrame(frame);
  if (last && t - last < 1000) { gaps.push(t - last); if (gaps.length > 300) gaps.shift(); }
  last = t;
  if (t - drawn > 500) { drawn = t; panel.textContent = text(); }
}
function flip() {
  if (panel) { panel.remove(); panel = null; return; }
  panel = document.createElement('pre'); gaps.length = 0; last = drawn = 0;
  panel.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:99;margin:0;padding:10px 12px;border-radius:10px;background:rgba(0,0,0,.84);color:#fff;font:12px/1.5 system-ui,sans-serif;white-space:pre-wrap;overflow-wrap:anywhere;pointer-events:none';
  panel.textContent = text(); document.body.append(panel); requestAnimationFrame(frame);
}
const fault = m => { if (faults.length < 3) faults.push(String(m || 'unknown').slice(0, 160)); };

export const check = {
  on(element) {
    let taps = [];
    element.addEventListener('pointerup', e => { taps = [...taps.filter(t => e.timeStamp - t < 900), e.timeStamp]; if (taps.length === 3) { taps = []; flip(); } });
  },
  say(name, value) { said.set(name, value); },
  mic(stream) {
    const s = stream?.getAudioTracks()[0]?.getSettings?.() || {};
    said.set('Microphone', `${s.sampleRate || 'unknown'} a second, echo removal ${yes(s.echoCancellation)}, noise removal ${yes(s.noiseSuppression)}, auto volume ${yes(s.autoGainControl)}`);
  },
};
if (typeof addEventListener === 'function') {
  addEventListener('error', e => fault(e.message));
  addEventListener('unhandledrejection', e => fault(e.reason?.message || e.reason));
}
