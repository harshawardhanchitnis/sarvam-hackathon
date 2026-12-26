// Which sounds are files on this site, so the page never asks for one that is not there.
// CLIPS: language -> the names of the mp3 files in clips/<language>/: what he always says, and what he performs. Bulbul reads every line
// of every paper. The cough, the laugh and, where they are here, the "ho ho" and the line in which his voice cracks were performed by
// Sarvam's latest TTS model. Tamil, Telugu, Kannada, Malayalam and Odia borrow the Hindi actor for the cough, the laugh and the "ho ho".
// RECORDED: 'paper-language': true when papers/<paper>-<language>/ holds all nine lines. Written by tools/paper/record.mjs.
export const CLIPS = {
  hi: ['greeting', 'sorry', 'breaks', 'youWin', 'youLaughed', 'sad', 'hoho', 'cough', 'laugh'],
  en: ['greeting', 'sorry', 'breaks', 'youWin', 'youLaughed', 'sad', 'hoho', 'cough', 'laugh'],
  mr: ['greeting', 'sorry', 'breaks', 'youWin', 'youLaughed', 'sad', 'hoho', 'cough', 'laugh'],
  bn: ['greeting', 'sorry', 'breaks', 'youWin', 'youLaughed', 'sad', 'hoho', 'cough', 'laugh'],
  ta: ['greeting', 'sorry', 'breaks', 'youWin', 'youLaughed', 'sad', 'hoho', 'cough', 'laugh'],
  te: ['greeting', 'sorry', 'breaks', 'youWin', 'youLaughed', 'sad', 'hoho', 'cough', 'laugh'],
  kn: ['greeting', 'sorry', 'breaks', 'youWin', 'youLaughed', 'sad', 'hoho', 'cough', 'laugh'],
  ml: ['greeting', 'sorry', 'breaks', 'youWin', 'youLaughed', 'sad', 'hoho', 'cough', 'laugh'],
  gu: ['greeting', 'sorry', 'breaks', 'youWin', 'youLaughed', 'sad', 'hoho', 'cough', 'laugh'],
  pa: ['greeting', 'sorry', 'breaks', 'youWin', 'youLaughed', 'sad', 'hoho', 'cough', 'laugh'],
  or: ['greeting', 'sorry', 'breaks', 'youWin', 'youLaughed', 'sad', 'hoho', 'cough', 'laugh'],
};
export const RECORDED = {
  'glasses-hi': true,
  'glasses-pa': true,
  'glasses-en': true,
  'gym-hi': true,
  'gym-en': true,
  'fridge-hi': true,
  'fridge-en': true,
  'judge-hi': true,
  'judge-en': true,
  'lift-hi': true,
  'lift-or': true,
  'lift-en': true,
  'cornflakes-en': true,
  'cornflakes-hi': true,
  'tank-ta': true,
  'tank-hi': true,
  'tank-en': true,
  'umbrella-bn': true,
  'umbrella-ml': true,
  'umbrella-hi': true,
  'umbrella-en': true,
  'cooker-mr': true,
  'cooker-gu': true,
  'cooker-hi': true,
  'cooker-en': true,
  'phone-te': true,
  'phone-kn': true,
  'phone-hi': true,
  'phone-en': true,
  'salt-hi': true,
  'salt-en': true,
};
// When his voice cracks in "breaks", in seconds from its beginning
export const CRACKS = { hi: 2.21, en: 2.04, mr: 2.46, bn: 2.27, gu: 2.92, pa: 2.38 };
