// Which language is this written in? For words that somebody typed.
import { SPOKEN } from './_wit.js';

// The language somebody chose, or else the one its letters belong to.
export const LANGS = Object.keys(SPOKEN).concat('ur');
const LETTERS = [[/[\u0980-\u09ff]/, 'bn'], [/[\u0a00-\u0a7f]/, 'pa'], [/[\u0a80-\u0aff]/, 'gu'], [/[\u0b00-\u0b7f]/, 'od'], [/[\u0b80-\u0bff]/, 'ta'], [/[\u0c00-\u0c7f]/, 'te'], [/[\u0c80-\u0cff]/, 'kn'], [/[\u0d00-\u0d7f]/, 'ml'], [/[\u0600-\u06ff]/, 'ur'], [/[\u0900-\u097f]/, 'hi']];
// Hindi and Marathi share their letters, and people type both in English ones. So those are told apart by their small words.
const MARATHI = /^(आहे|आहेस|आहेत|असेल|असेन|नाही|काय|काहीतरी|कसल\S*|नवीन|मला|तुला|आणि|किंवा|वाटत\S?|बनवत|माझ\S+|तुझ\S+|तुम्ही|आम्ही|\S*ळ\S*|\S+(ाच[ाीे]|ाचं|च्या|तोय|तेय|तोस|णार|णारे?स)|aahe|ahe|aahes|ahes|asel|nahiye|kaay|kay|kahitari|navin|naveen|mala|tula|aani|ani|kinva|vatat\w?|banavt\w+|\w+toy(es)?|\w+tos)$/, NOT = /^(चाचा|चाची|नाचा|नाची|नाचे|बाचा)$/;
const HINDI = /^(है|हैं|हो|था|थे|थी|रह[ाेी]|का|की|के|को|में|नहीं|क्या|कोई|कुछ|नया|नयी|नई|लगता|hai|hain|ho|tha|thi|rah[aei]|ka|ki|ke|ko|mein|nahi|nahin|kya|koi|kuch|naya|nayi|bana|lagta|shayad|yaar)$/;
function shared(text) {
  const words = text.normalize('NFC').toLowerCase().split(/[^\p{L}\p{M}]+/u), hits = re => words.filter(w => re.test(w) && !NOT.test(w)).length, mr = hits(MARATHI), hi = hits(HINDI);
  return mr && mr >= hi ? 'mr' : hi || /[\u0900-\u097f]/.test(text) ? 'hi' : 'en';
}
export const langOf = (given, text) => { const l = String(given || '').split('-')[0], t = String(text || ''), own = LETTERS.find(([re]) => re.test(t))?.[1]; return (LANGS.includes(l) ? l : own && own !== 'hi' ? own : shared(t)) + '-IN'; };
