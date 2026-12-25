// Three quick taps on "Days since anyone laughed" show how this phone is doing: for trying the page on real ones.
// Each line is worked out only when it is drawn. Nothing is stored or sent.
import { check } from '../shared/check.js';
import { $, now } from './stage.js';
import { loading } from './ear.js';

const line = (name, say) => check.say(name, { toString: say }),
  secs = ms => (ms / 1000).toFixed(1) + ' s';
let ear = null, // of this round, or of the last one
  mic = null;

check.on($('days').parentElement);
line('First paper', () => (now.first ? `after ${secs(now.first)}` : 'not yet'));
line(
  'Frames a second, part by part',
  () =>
    Object.entries(now.frames)
      .map(([part, p]) => `${part} ${Math.round(p.n / p.secs)} (${Math.round((100 * p.slow) / p.n)}% slow)`)
      .join(', ') || 'none yet',
);
line('Picture', () => `${Math.round(now.quality * 100)}% sharp`);
line('Laugh detector', () =>
  loading.ms
    ? `its model came in ${secs(loading.ms)}`
    : loading.began
      ? `its model is on the way, ${secs(performance.now() - loading.began)} so far, try ${loading.tries}`
      : 'not asked for yet',
);
line('Listening', () => {
  ear = now.ear || ear;
  if (now.mic && now.mic !== mic) check.mic((mic = now.mic).stream);
  return now.ear ? (now.ear.ready ? 'yes, with the model' : 'not yet, buttons only') : 'no';
});
line('Laughs heard', () => (ear ? `${ear.laughs}, ${ear.seconds.toFixed(1)} s of laughing` : 'none yet'));
line('Laugh score', () =>
  ear ? `${ear.score.toFixed(3)}, needs ${ear.bar.toFixed(3)}${ear.leak != null ? `, his own voice gives ${ear.leak.toFixed(3)}` : ''}` : 'none yet',
);
