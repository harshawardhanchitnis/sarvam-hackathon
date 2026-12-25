// Which sounds are files on this site, so the page never asks for one that is not there.
// CLIPS: language -> the names of the mp3 files in clips/<language>/: what he always says, the "ho ho", and later a cough and a real laugh.
// RECORDED: 'paper-language': true when papers/<paper>-<language>/ holds all nine lines. Written by tools/paper/record.mjs.
export const CLIPS = {
  hi: ['greeting', 'sorry', 'breaks', 'youWin', 'youLaughed', 'sad', 'hoho'],
  en: ['greeting', 'sorry', 'breaks', 'youWin', 'youLaughed', 'sad', 'hoho'],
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
