// Which sounds are files on this site, so the page never asks for one that is not there.
// CLIPS: language -> the names of the mp3 files in clips/<language>/: what he always says, and what he performs. Bulbul reads every line
// of every paper. The cough, the laugh and, where they are here, the "ho ho" and the line in which his voice cracks were performed by
// Sarvam's latest TTS model. Tamil, Telugu, Kannada, Malayalam and Odia borrow the Hindi actor for the cough and the laugh.
// RECORDED: 'paper-language': true when papers/<paper>-<language>/ holds all nine lines. Written by tools/paper/record.mjs.
export const CLIPS = {
  hi: ['greeting', 'sorry', 'breaks', 'youWin', 'youLaughed', 'sad', 'hoho', 'cough', 'laugh'],
  en: ['greeting', 'sorry', 'breaks', 'youWin', 'youLaughed', 'sad', 'hoho', 'cough', 'laugh'],
  mr: ['breaks', 'hoho', 'cough', 'laugh'],
  bn: ['breaks', 'hoho', 'cough', 'laugh'],
  gu: ['breaks', 'hoho', 'cough', 'laugh'],
  pa: ['breaks', 'hoho', 'cough', 'laugh'],
  ta: ['cough', 'laugh'],
  te: ['cough', 'laugh'],
  kn: ['cough', 'laugh'],
  ml: ['cough', 'laugh'],
  or: ['cough', 'laugh'],
};
export const RECORDED = {
  'glasses-hi': true,
  'glasses-en': true,
  'gym-hi': true,
  'gym-en': true,
  'fridge-hi': true,
  'fridge-en': true,
  'judge-hi': true,
  'judge-en': true,
  'lift-hi': true,
  'lift-en': true,
  'cornflakes-en': true,
  'cornflakes-hi': true,
  'tank-hi': true,
  'tank-en': true,
  'umbrella-hi': true,
  'umbrella-en': true,
  'cooker-hi': true,
  'cooker-en': true,
  'phone-hi': true,
  'phone-en': true,
  'salt-hi': true,
  'salt-en': true,
};
// When his voice cracks in "breaks", in seconds from its beginning
export const CRACKS = { hi: 2.21, en: 2.04, mr: 2.46, bn: 2.27, gu: 2.92, pa: 2.38 };
