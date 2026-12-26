// Where the trailer cuts. at('words'): when a line begins. after('words'): when the next one does. beat(n): beat n of the laughing minute.
// The band falls in 16 beats before the minute. Every cut inside its music keeps its place in the bar.
export const shots = ({ at, after, beat, START }) => [
  [START - 1.2, at('Then at you') + 1.4], // the cover, the click, the greeting, the headline, and he looks at you
  [at('The sofa') - 0.12, after('All three cooperated') - 0.1], // the sofa, the fridge and the quilt; the cough; all three cooperated
  [at('A correction') - 0.1, beat(-14)], // the correction, his voice cracks, and he laughs until he has no breath left
  [beat(-2), beat(8)], // and the first two bars of the minute
  [beat(44), beat(52)],
  [beat(80), beat(88)], // arms up; the phone: two bars each
  [beat(136), beat(152)],
  [beat(184), beat(193.2)], // the end of the minute, the group picture, and the last two hits
];
