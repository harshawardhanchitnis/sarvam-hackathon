// A small second guard: the plainest swear words in Hindi, Marathi, Tamil and English, also as people type them in English letters.
// Sarvam is still asked about everything else, and the owner still hears every voice first. A word on this list only means: listen carefully.
const START = '(?<![\\p{L}\\p{M}])', END = '(?![\\p{L}\\p{M}])', any = (list, end = END) => new RegExp(START + '(?:' + list + ')' + end, 'iu'), more = '[\\p{L}\\p{M}]*';
const LISTS = [
  // Hindi and Marathi. Whole words only where a longer word is harmless: London, a masala box, Arjun's bow
  any(`साल[ाेी]|साल्य[ाो]|चूत|चुत|चूति${more}|चुति${more}|गांड|गांडू|गांडमस्ती|लंड|ल[ौव]ड[ाेी]|लवड्या|लौडू|रंडी|रांड|रांडेच्या|हराम(?:ी|जाद[ाेी]|खोर)|कमीन[ाेी]|झाट${more}|भोस${more}|भडव[ाेी]|भडव्या|(?:मादर|मदर|बहन|बेहन|भेन|भैन|बेन|भें)\\s?चोद${more}|चोद(?:ना|ू|ूंगा|ेगा|ी)?|झव(?:ाड|ाय|ल|त)${more}|आईघाल${more}|आयघाल${more}|आईझव${more}|फोदी${more}|पुच्ची`),
  any(`(?:तेरी|तुम्हारी|तेरे)\\s(?:मां|मा|बहन)\\s(?:की|का|को)|मां\\sकी\\s(?:आंख|चू\\S*)|तुझ्या\\s(?:आईल[ाे]|आईच[ाीं]\\S*|आयल[ाे]|आयच[ाी]\\S*)`),
  any(`புண்ட${more}|சுன்னி|ஓத்தா|ங்கோத்தா|ஒத்தா|தேவடியா${more}|தேவிடியா${more}|தாயோளி|கூதி|மயிரு|ஓத்த`),
  any(`(?:mother\\s?|cluster)?fuck\\w*|f[*u]+c?k\\w*|(?:bull)?shit\\w*|sh\\*+t|bitch\\w*|bastards?|ass\\s?holes?|arseholes?|dick(?:head)?s?|cunts?|puss(?:y|ies)|sluts?|whores?|wank\\w*|porn\\w*|boobs?|penis|vagina|sex|sexy|nudes?`),
  any(`ch[uoo]+ti?ya\\w*|ma+dar\\s?chod\\w*|be?he?n\\s?chod\\w*|bhosad?[iy]\\w*|bhosdi\\w*|ga+nd|ga+ndu|lund|l[ao]+u?da|lavd[aey]a?|randi|haram(?:i|zada|zade|khor)|kamin[ae]|jhaa?tu?|sa+l[ae]|teri\\s(?:maa+|ma|behen)\\s(?:ki|ka)|bhadv[aey]a?|aa?i\\s?ghalya|zav\\w+|punda\\w*|th?ev[iu]?diya\\w*|thayoli|koothi|n?g?otha`),
];
const plain = text => String(text || '').normalize('NFD').replace(/[\u093c\u200b-\u200d\u2060]/g, '').replace(/\u0901/g, '\u0902').replace(/[णन]\u094d(?=ड)/g, '\u0902').normalize('NFC').replace(/[\u0900-\u097f]\u093c/g, m => m[0]).replace(/\s+/g, ' ');
export const rude = text => { const t = plain(text); return LISTS.some(re => re.test(t)); };
