// Who did what for one paper. A name of Sarvam's is written down only when that model really answered for this very paper, and
// everything the page says about it is read from here: the stamps in the press, the last screen and the imprint.
//
//   const by = credits();  by.take(event)          // everything paper-print sends (see api/paper-print.js)
//   by.permit()                                    // the person said it was all right
//   by.hand()                                      // no writer: a hand-written paper of ours
//   by.voice()                                     // a line of it has been heard, in Bulbul's voice
//   by.stamp('cleared')                            // what the stamp says, or null while there is nothing to stamp
//   by.line()                                      // the imprint
const JOKES = ['', 'One', 'Two', 'Three', 'All four'];
export function credits({ typed = false } = {}) {
  const did = { heard: null, cleared: null, written: null, jokes: 0, voiced: false, practice: false };
  return {
    did,
    take(e) {
      if (e.practice) did.practice = true;
      if (e.heard && !typed) did.heard = 'Saaras';
      if (e.verdict === 'print' && e.by) did.cleared = e.by === 'prism' ? 'Prism' : 'Our list';
      if (e.ours > 0) did.jokes = e.ours;
      if (e.ours === 'all') did.written = 'By hand';
      if (e.done) did.written ??= '105B';
    },
    permit: () => (did.cleared = 'You'),
    hand() {
      did.written = 'By hand';
      did.jokes = 0;
    },
    voice: () => (did.voiced = true),
    stamp(desk) {
      const name = desk === 'voiced' ? did.voiced && 'Bulbul' : did[desk];
      return name ? (did.practice ? 'practice' : name) : null;
    },
    line() {
      if (did.practice) return 'Written by hand. Sarvam isn’t connected here.';
      const parts = [
        did.cleared && `cleared by ${{ You: 'you', 'Our list': 'our own list of harmless mishaps' }[did.cleared] || did.cleared}`,
        did.written && (did.written === '105B' ? 'written by Sarvam 105B' : 'written by hand, not by Sarvam'),
        did.voiced && 'read by Bulbul',
      ].filter(Boolean);
      if (did.heard) parts.unshift(`heard by ${did.heard}`);
      const s = parts.join(', ');
      return (
        (s && s[0].toUpperCase() + s.slice(1) + '.') +
        (did.jokes && did.written === '105B' ? ` ${JOKES[did.jokes]} of the jokes ${did.jokes === 1 ? 'was' : 'were'} written by hand.` : '')
      );
    },
  };
}
