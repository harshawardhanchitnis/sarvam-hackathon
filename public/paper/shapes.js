// Hand-written papers for the small mishaps people are most likely to tell, in English and Hindi, with gaps for their own objects.
// They are ours, not Sarvam's. The page prints one of these lines where Sarvam's line was not good enough, and says so; and it reads the
// whole of one when Sarvam cannot be reached.
//
//   shape('I put salt in the tea', 'en')     // a paper like those in news.js, with the kind of mishap as its id. null when none fits
//   anything('...', 'en', told)  // four jokes that suit every small story, because they claim nothing. null in other languages
//   sworn('...', 'en', told)     // a whole paper that quotes the person's own sentence as evidence. told: jokes not to use again
//   serious(text), tender(text)  // surely, or perhaps, not for jokes
//
// Each paper is nine lines, in the order of LINES in words.js. {thing} is a gap. {was|were} follows the thing: one or several in English,
// masculine, feminine or several in Hindi. A Hindi word that changes before को, से and में has a second form: {thing.o}.
import { LINES } from './words.js';
import { HARMLESS } from './harmless.js';

// The same letters however they were typed: no dots under them, one kind of nasal sign, small letters.
const plain = s =>
  s
    .normalize('NFD')
    .replace(/\u093c/g, '')
    .replace(/\u0901/g, '\u0902')
    .replace(/[’‘]/g, "'")
    .replace(/(^|\s)पे(?=\s|$)/g, '$1पर')
    .replace(/संडे/g, 'रविवार')
    .toLowerCase()
    .replace(/(^|\s)(?:nhi|nahin|nai|ni)(?=\s|$)/g, '$1nahi')
    .replace(/(^|\s)g(?:ya|yi|ye|yee)(?=\s|$)/g, '$1gaya')
    .replace(/(^|\s)सर (?=पर)/g, '$1सिर ');
// Words that begin where a word begins. ~ at the end of one: and it ends there too.
const say = words => new RegExp(`(?<![\\p{L}\\p{M}])(?:${plain(words).replace(/~/g, '(?![\\p{L}\\p{M}])')})`, 'u');

// ---------- what goes in the gaps: how people say it, the picture, English, 1 or 2 for several, Hindi, its second form, m f or p
const W = (words, drawing, en, many, hi, o, g) => ({ is: say(words), drawing, en: { is: en, many }, hi: { is: hi, o: o || hi, g } });
const M = 'm',
  F = 'f',
  P = 'p';
const OBJECTS = [
  W('glasses|spectacles|specs|spects|चश्म|ऐनक|chashm[ae]', 'glasses', 'glasses', 2, 'चश्मा', 'चश्मे', M),
  W('keys?~|चाबी|चाभी|chaa?bh?i', 'keys', 'keys', 2, 'चाबी', '', F),
  W('(?:tv |ac )?remote|रिमोट', 'remote', 'remote', 1, 'रिमोट', '', M),
  W('phone|mobile|फोन|मोबाइल|fone', 'phone', 'phone', 1, 'फ़ोन', '', M),
  W('wallet|purse|बटु|पर्स|batu[ae]', 'bag', 'wallet', 1, 'बटुआ', 'बटुए', M),
  W('charger|चार्जर', 'charger', 'charger', 1, 'चार्जर', '', M),
  W('pen~|पेन', 'other', 'pen', 1, 'पेन', '', M),
  W('watch~|घड़ी|ghadi', 'clock', 'watch', 1, 'घड़ी', '', F),
  W('(?:hand)?bag~|बैग|थैला', 'bag', 'bag', 1, 'बैग', '', M),
  W('ear(?:phones|buds)|headphones|ईयरफोन|इयरफोन', 'other', 'earphones', 2, 'ईयरफ़ोन', '', M),
  W('comb~|कंघी|kanghi', 'other', 'comb', 1, 'कंघी', '', F),
  W('slippers?|chappals?|चप्पल', 'footwear', 'slippers', 2, 'चप्पल', '', F),
  W('socks?~|मोज|moze|moja', 'clothes', 'socks', 2, 'मोज़े', 'मोज़ों', P),
];
const DISHES = [
  W('kheer|खीर', 'food', 'kheer', 1, 'खीर', '', F),
  W('halwa|हलव', 'food', 'halwa', 1, 'हलवा', 'हलवे', M),
  W('coffee|कॉफी', 'drink', 'coffee', 1, 'कॉफ़ी', '', F),
  W('tea~|chai|चाय(?!पत्ती)', 'drink', 'tea', 1, 'चाय', '', F),
  W('cake|केक', 'food', 'cake', 1, 'केक', '', M),
  W('lemonade|nimbu ?pani|sharbat|शरबत|नींबू पानी', 'drink', 'lemonade', 1, 'शरबत', '', M),
];
const COOKED = [
  W('milk|दूध|doodh|dudh', 'drink', 'milk', 1, 'दूध', '', M),
  ...DISHES,
  W('toast|bread|टोस्ट|ब्रेड', 'food', 'toast', 1, 'टोस्ट', '', M),
  W('rotis?|chapatis?|parathas?|रोटी|रोटिय|पराठ', 'food', 'roti', 1, 'रोटी', '', F),
  W('da+l~|दाल', 'food', 'dal', 1, 'दाल', '', F),
  W('rice~|चावल|chawal', 'food', 'rice', 1, 'चावल', '', M),
  W('sabzi|sabji|curry|vegetables?|सब्जी|भाजी', 'food', 'curry', 1, 'सब्ज़ी', '', F),
  W('dosas?|डोसा', 'food', 'dosa', 1, 'डोसा', 'डोसे', M),
  W('dinner|lunch|food|खाना|khana', 'food', 'food', 1, 'खाना', 'खाने', M),
  W('biryani|बिरयानी', 'food', 'biryani', 1, 'बिरयानी', '', F),
  W('onions?|प्याज', 'food', 'onion', 1, 'प्याज़', '', M),
];
const SPILLS = [
  ...COOKED,
  W('juice|जूस', 'drink', 'juice', 1, 'जूस', '', M),
  W('haldi|turmeric|हल्दी', 'food', 'haldi', 1, 'हल्दी', '', F),
  W('tomato(?:es)?|टमाटर|tamatar', 'food', 'tomato', 1, 'टमाटर', '', M),
  W('atta~|flour|आटा', 'food', 'flour', 1, 'आटा', 'आटे', M),
  W('ink~|स्याही', 'other', 'ink', 1, 'स्याही', '', F),
  W('oil~|तेल', 'food', 'oil', 1, 'तेल', '', M),
  W('water|पानी|pani~|paani', 'drink', 'water', 1, 'पानी', '', M),
];
const UNDER = [
  W('shirt|कमीज|शर्ट', 'clothes', 'shirt', 1, 'कमीज़', '', F),
  W('laptop|keyboard|लैपटॉप', 'laptop', 'laptop', 1, 'लैपटॉप', '', M),
  W('table|मेज|टेबल', 'other', 'table', 1, 'मेज़', '', F),
  W('sofa|सोफ', 'other', 'sofa', 1, 'सोफ़ा', 'सोफ़े', M),
  W('bed~|bed ?sheet|बिस्तर|चादर|बेडशीट', 'other', 'bed', 1, 'बिस्तर', '', M),
  W('carpet|rug~|कालीन', 'other', 'carpet', 1, 'क़ालीन', '', M),
  W('floor|फर्श|जमीन', 'other', 'floor', 1, 'फ़र्श', '', M),
];
const CARRIED = [
  W('tiffin|lunch ?box|टिफिन|डब्बा|डिब्बा|tifin', 'bag', 'tiffin', 1, 'टिफ़िन', '', M),
  W('laptop|लैपटॉप', 'laptop', 'laptop', 1, 'लैपटॉप', '', M),
  W('umbrella|छात|chhat[ae]', 'umbrella', 'umbrella', 1, 'छाता', 'छाते', M),
  W('(?:water )?bottle|बोतल|botal', 'drink', 'bottle', 1, 'बोतल', '', F),
];
const HIRED = [
  W('auto~|autorickshaw|rickshaw|ऑटो|रिक्शा', 'vehicle', 'auto', 1, 'ऑटो', '', M),
  W('cab~|taxi|कैब|टैक्सी', 'vehicle', 'cab', 1, 'कैब', '', F),
];
const WILD = [
  W('monkeys?~|बंदर|bandar', 'other', 'monkey', 1, 'बंदर', '', M),
  W('pigeons?~|कबूतर|kabootar', 'other', 'pigeon', 1, 'कबूतर', '', M),
  W('crows?~|कौआ|कौवा|कौए|kauwa', 'other', 'crow', 1, 'कौआ', 'कौए', M),
  W('(?:rat|mouse|mice)s?~|चूह|chooh|chuh', 'other', 'rat', 1, 'चूहा', 'चूहे', M),
  W('lizards?~|छिपकली|chhipkali', 'other', 'lizard', 1, 'छिपकली', '', F),
];
const PARTS = [
  W('zip~|zipper|चेन~|जिप|ज़िप|chain~', 'bag', 'zip', 1, 'ज़िप', '', F),
  W('strap|handle(?! of)|स्ट्रैप|हैंडल|डंडी|तनी|dandi', 'bag', 'strap', 1, 'डंडी', '', F),
  W('button~|बटन', 'clothes', 'button', 1, 'बटन', '', M),
  W('slippers?|chappals?|sandals?|चप्पल|सैंडल', 'footwear', 'slipper', 1, 'चप्पल', '', F),
  W('chairs?~|कुर्सी|kursi', 'other', 'chair', 1, 'कुर्सी', '', F),
  W('umbrella|छात|chhat[ae]', 'umbrella', 'umbrella', 1, 'छाता', 'छाते', M),
];
const VESSELS = [
  W('mug~|मग~', 'drink', 'mug', 1, 'मग', '', M),
  W('cup~|कप~', 'drink', 'cup', 1, 'कप', '', M),
  W('plate|प्लेट|थाली', 'food', 'plate', 1, 'प्लेट', '', F),
  W('glass~|tumbler|गिलास|कांच|kaanch|glaas', 'drink', 'glass', 1, 'गिलास', '', M),
  W('bowl|कटोरी', 'food', 'bowl', 1, 'कटोरी', '', F),
  W('jar~|bottle|बोतल|मर्तबान|बरनी', 'food', 'jar', 1, 'बरनी', '', F),
  W('vase|फूलदान|गुलदान', 'other', 'vase', 1, 'फूलदान', '', M),
];
const POWERED = [
  W('geyser|गीजर|gizar|geezer', 'bathroom', 'geyser', 1, 'गीज़र', '', M),
  W('fan~|पंख|pankh[ae]', 'other', 'fan', 1, 'पंखा', 'पंखे', M),
  W('lights?~|बत्ती|बत्तिय|लाइट|batti', 'other', 'lights', 2, 'बत्ती', '', F),
  W('ac~|a\\.c\\.|air ?con|एसी|ए ?सी~', 'other', 'air conditioner', 1, 'एसी', '', M),
  W('tv~|television|टीवी|टी ?वी~', 'other', 'television', 1, 'टीवी', '', M),
  W('heater|हीटर', 'other', 'heater', 1, 'हीटर', '', M),
];
const RIDES = [
  W('bus~|बस~', 'vehicle', 'bus', 1, 'बस', '', F),
  W('metro|मेट्रो', 'vehicle', 'metro', 1, 'मेट्रो', '', F),
  W('train|ट्रेन|रेल', 'vehicle', 'train', 1, 'ट्रेन', '', F),
];
const PETS = [
  W('(?:cat|kitten)s?~|बिल्ली|billi', 'other', 'cat', 1, 'बिल्ली', '', F),
  W('(?:dog|puppy)s?~|कुत्त|kutt[ae]', 'other', 'dog', 1, 'कुत्ता', 'कुत्ते', M),
];
const SHOPPED = [
  W('milk|दूध|doodh', 'drink', 'milk', 1, 'दूध', '', M),
  W('tomato(?:es)?|टमाटर|tamatar', 'food', 'tomatoes', 2, 'टमाटर', '', M),
  W('coriander|dhaniy?a|धनिया', 'food', 'coriander', 1, 'धनिया', 'धनिये', M),
  W('onions?|प्याज|pyaa?z', 'food', 'onions', 2, 'प्याज़', '', M),
  W('potato(?:es)?|आलू|aaloo|aloo', 'food', 'potatoes', 2, 'आलू', '', M),
  W('eggs?|अंड[ेा]', 'food', 'eggs', 2, 'अंडे', 'अंडों', P),
  W('bread|ब्रेड', 'food', 'bread', 1, 'ब्रेड', '', F),
  W('sugar|चीनी|cheeni', 'food', 'sugar', 1, 'चीनी', '', F),
  W('salt|नमक|namak', 'food', 'salt', 1, 'नमक', '', M),
  W('curd|yogh?urt|दही|dahi', 'food', 'curd', 1, 'दही', '', M),
  W('rice~|चावल', 'food', 'rice', 1, 'चावल', '', M),
];
const ORDERED = [
  W('pizza|पिज्जा|पिज़्ज़ा', 'food', 'pizza', 1, 'पिज़्ज़ा', '', M),
  W('parcel|package|courier|पार्सल|कूरियर|कोरियर', 'other', 'parcel', 1, 'पार्सल', '', M),
  W('food|dinner|lunch|खाना|khana', 'food', 'food', 1, 'खाना', 'खाने', M),
  W('cake|केक', 'food', 'cake', 1, 'केक', '', M),
  W('order|ऑर्डर', 'other', 'order', 1, 'ऑर्डर', '', M),
];
const WORN = [
  W('t-?shirt|टी ?-?शर्ट', 'clothes', 'T-shirt', 1, 'टी-शर्ट', '', F),
  W('shirt|कमीज|शर्ट|kameez|kamij', 'clothes', 'shirt', 1, 'कमीज़', '', F),
  W('kurt[aie]|कुर्त', 'clothes', 'kurta', 1, 'कुर्ता', 'कुर्ते', M),
  W('sweater|jumper|स्वेटर', 'clothes', 'sweater', 1, 'स्वेटर', '', M),
];
const FEET = [
  W('shoes?~|sneakers|जूत|joot[ae]', 'footwear', 'shoes', 2, 'जूते', 'जूता', M),
  W('socks?~|मोज|moz[ae]', 'clothes', 'socks', 2, 'मोज़े', 'मोज़ा', M),
  W('sandals?|सैंडल', 'footwear', 'sandals', 2, 'सैंडल', '', F),
  W('slippers?|chappals?|चप्पल', 'footwear', 'slippers', 2, 'चप्पलें', 'चप्पल', F),
];
const ROOMS = [
  W('kitchen|रसोई|किचन|rasoi', 'door', 'kitchen', 1, 'रसोई', '', F),
  W('room~|bedroom|कमर[ेा]|kamr[ae]', 'door', 'room', 1, 'कमरा', 'कमरे', M),
  W('upstairs|ऊपर वाल|ऊपर गय|ऊपर गई', 'door', 'upstairs room', 1, 'ऊपर वाला कमरा', 'ऊपर वाले कमरे', M),
];
const WHITE = { salt: say('salt|नमक|namak'), sugar: say('sugar|चीनी|शक्कर|cheeni|chini|shakkar') };
const SALT = { en: { is: 'salt' }, hi: { is: 'नमक', o: 'नमक', g: M } },
  SUGAR = { en: { is: 'sugar' }, hi: { is: 'चीनी', o: 'चीनी', g: F } };
const PLACES = [
  // where a lost thing was: how people say it, in English, in Hindi
  ['(?:under|below|beneath)[^.]{0,14}(?:sofa|couch)|सोफे? के नीचे|sofe? ke neeche', 'under the sofa', 'सोफ़े के नीचे'],
  ['(?:under|below|beneath)[^.]{0,14}bed~|(?:बिस्तर|पलंग|बेड) के नीचे|bed ke neeche', 'under the bed', 'पलंग के नीचे'],
  ['under[^.]{0,14}pillow|तकिए? के नीचे|तकिये के नीचे|takiye ke neeche', 'under the pillow', 'तकिये के नीचे'],
  ['on top of the fridge|on the fridge|फ्रिज के ऊपर|फ्रिज पर|fridge ke upa?r|fridge pe', 'on top of the fridge', 'फ्रिज के ऊपर'],
  ['(?:in|on|behind|between)[^.]{0,14}(?:sofa|couch)|सोफे (?:में|पर)|sofe? (?:mein|me|pe|par)~', 'on the sofa', 'सोफ़े पर'],
  ['in[^.]{0,14}(?:car|scooter)~|(?:गाड़ी|कार) में|(?:gaadi|car) mein', 'in the car', 'गाड़ी में'],
  ['in[^.]{0,14}(?:cupboard|wardrobe|almirah)|अलमारी में|almari mein', 'in the cupboard', 'अलमारी में'],
  ['in[^.]{0,14}drawer|दराज में|daraa?z mein', 'in the drawer', 'दराज़ में'],
  ['in[^.]{0,14}bag~|(?:बैग|थैले) में|bag mein', 'in the bag', 'बैग में'],
  ['in[^.]{0,14}(?:bathroom|toilet)|(?:बाथरूम|गुसलखाने) में|bathroom mein', 'in the bathroom', 'बाथरूम में'],
].map(([w, en, hi]) => ({ is: say(w), en: { is: en }, hi: { is: hi } }));
const ON_ME = [
  ["on (?:my|his|her|their|papa's|dad's) (?:own )?(?:head|forehead)|सिर पर|माथे पर|s[ia]r p(?:ar|e|r)~", 'on the head', 'सिर पर'],
  ['in (?:my|his|her|their) (?:own |other )?hands?~|हाथ में|haath? (?:mein|me)~', 'in the hand', 'हाथ में'],
  ['in (?:my|his|her|their) (?:own |back |shirt |trouser )*pockets?|जेब में|jeb (?:mein|me)~', 'in the pocket', 'जेब में'],
  ['on (?:my|his|her) (?:nose|face|wrist|feet|neck)|नाक पर|कलाई पर|गले में', 'already being worn', 'अपनी जगह पर ही'],
  ['(?:while|when)[^.]{0,20}(?:talking|speaking) (?:on|to|into)|उसी पर बात', 'in use', 'काम पर'],
].map(([w, en, hi]) => ({ is: say(w), en: { is: en }, hi: { is: hi } }));

// ---------- never touch what may be serious, whatever else the story mentions. Prism is asked first; this is for the day it is wrong
const grave = t =>
  SERIOUS.test(t.replace(/(phone|mobile|battery|laptop|inverter|charger|internet|wi-?fi|bulb|car|scooter) (?:has |had |just )?died/g, '$1'));
export const serious = text => grave(plain(String(text || '')));
const SERIOUS = say(
  'die~|died|dead~|death|passed away|funeral|cremat|suicide|kill (?:my|him|her)|hospital|surgery|operation|cancer|fractur|bleed|blood|stitches|unconscious|faint|fever|vomit|poison|electrocut|(?<!by )accidents?~|ambulance|fire (?:broke|start)|caught fire|on fire|gas leak|leaking gas|smell of gas|short circuit|blister|(?:badly|severely) burnt?|burnt? (?:my|his|her|the baby.s) (?:hand|finger|arm|leg|face|foot|tongue)|(?:hand|arm|finger|face|leg)s? (?:is |are |was |got )?(?:badly )?burn|hit me|beat(?:s|ing)? me|robbed|theft|मर ग|मौत|मृत्यु|देहांत|गुजर ग|नहीं रह[ीे]~|उठी (?:ही )?नहीं|अस्पताल|ऑपरेशन|कैंसर|हड्डी|खून|बेहोश|बुखार|उल्टिय|जहर|करंट|दुर्घटना|एक्सीडेंट|आग लग|गैस (?:लीक|की बदबू)|लीक हो|शॉर्ट सर्किट|छाले|(?:हाथ|उंगली|पैर|चेहरा|जीभ) (?:\\S+ )?जल|मारता|चोरी|mar ga[yi]|maut|dehant|guzar ga|uthi (?:hi )?nahi|hospital|operation|bukhar|khoon|behosh|accident ho|aag lag|gas leak|haath (?:\\S+ )?jal|chori',
);

// People and animals who are lost, hurt or sad, quarrels, and work or money that is gone. Too careful on purpose
const WHO =
    '(?:my |our |the )?(?:son|daughter|child|children|kids?~|baby|toddler|boy|girl|wife|husband|mother|father|mummy|mum~|mom~|papa|dad~|daddy|amma|appa|aai|baba|brother|sister|bhai|didi|uncle|aunt|grand(?:ma|pa|mother|father)|dadi|nani|dada|nana|friend|maid|old man|old woman)',
  PET = '(?:my |our |the )?(?:dog|cat|puppy|kitten|parrot|rabbit|hamster|cow|goat|fish|tommy|bruno|pet~)',
  WHO_HI = '(?:बेटा|बेटी|बेटे|बच्च|मम्मी|मां|माता|पापा|पिता|दादी|दादा|नानी|नाना|भाई|भैया|दीदी|बहन|पति|पत्नी|चाचा|चाची|मामा|मौसी|दोस्त)',
  PET_HI = '(?:कुत्त|बिल्ली|तोत|खरगोश|गाय|बकरी|मछली)',
  WHO_LATIN = '(?:beta|beti|bete|bach+[aeoh]+|mummy|maa~|papa|dadi|dada|nani|nana|bhai|bhaiya|didi|behen|pati|patni|chacha|dost)',
  PET_LATIN = '(?:kutt[ae]|billi|tota|khargosh|gaay|machhli)',
  GONE =
    '(?:lost|missing|gone|disappeared|ran away|run away|flew away|not come (?:home|back)|not (?:moving|waking|eating|breathing|returned)|did ?n.?t (?:wake|come (?:home|back))|left us|passed)',
  NEAR = '[^.]{0,30}';
const TENDER = say(
  [
    `(?:${WHO}|${PET})${NEAR}(?:${GONE}|fell (?!asleep)|fallen|slipped|hurt|injur|swallow|crying|cried|not (?:talking|speaking)|drunk|sick~|ill~|unwell|dizzy|old age home)`,
    `(?:lost|missing) ${PET}`,
    `${PET}${NEAR}(?:n.t~|not~|never|lying|limp|vet~|weak|quiet|strange)`,
    `(?:${PET_HI}|${PET_LATIN})${NEAR}(?:नहीं|चुप|पड़ा|सुस्त|nahi|chup|pada~|sust)`,
    `(?:i|he|she|they) (?:fell (?!asleep)|slipped|was hit)|hit (?:his|her|my) head|cut my (?:finger|hand)|skidded`,
    'fight~|fought|quarrel|argument|divorce|break ?up|broke up|separated|drunk|not (?:talking|speaking|spoken) to|lonely|alone~|cry~|crying|depress|threw a|lost (?:his|her|my|their) job|laid off|fired~|loan~|debt|anniversary|bottle in (?:her|his) mouth|phenyl|medicines?~|tablets?~',
    `${WHO_HI}${NEAR}(?:गिर (?:ग|पड)|फिसल|खो ग|गुम|गायब|नहीं लौट|बीमार|चक्कर|रो रह|बात नहीं|छोड़ ग|चल बसे|बीच नहीं|नहीं खा|खाया नहीं|के जाने)`,
    `${PET_HI}${NEAR}(?:खो ग|गुम|गायब|नहीं लौट|उड़ ग|बीमार|भाग ग|नहीं उठ)`,
    'झगड़|झगड|लड़ाई|तलाक|रूठ|शराब|नौकरी|कर्ज|अकेल|रोना|रो रह|उंगली कट|हाथ कट|चोट|दवाई|दवा~|इलाज|रिपोर्ट आई|निशान',
    `${WHO_LATIN}${NEAR}(?:gir (?:ga|pad)|phisal|fisal|kho ga|gum |gayab|nahi laut|bimar|chakkar|ro rah|baat nahi|chhod ga|nahi kha|khaya nahi)`,
    `${PET_LATIN}${NEAR}(?:kho ga|gum |gayab|nahi laut|bimar|bhag ga|ud ga)`,
    'jhagd|ladai|talaq|sharab|naukri|karz|akela|akele|rona~|ro rah|chot~|dawai|dawa~|ungli kat|nishan|report aayi',
  ].join('|'),
);
// may this be about something that hurts? Then nothing here jokes about it before the person has been asked
export const tender = text => TENDER.test(plain(String(text || '')));
// What we can say about a story by ourselves, when Prism does not answer. A serious one is not printed. One is printed at once only if we
// know the kind of mishap, every single word is harmless, and it gives no reason and tells of nothing that came of it. Otherwise he asks
const OPEN = new Set(['pet', 'guests', 'message', 'ranout', 'mistaken', 'why', 'locked', 'leftbehind', 'broke']), // kinds that can mean something else
  BECAUSE = say(
    'gas (?:went|was|stayed|is|on)~|गैस (?:बंद|खुल|चालू)|gas (?:band|khul|chalu)|because|so that|so (?:he|she|they|now|i)~|now~|that.s why|since~|again and again|third time|ab~|अब~|आजकल|रोज~|क्योंकि|इसलिए|जिससे|वजह|kyu?o?nki|isliye|(?:तो|to) (?:\\S+ ){0,4}(?:ने|ne)~',
  );
let known = null;
export function unknownWords(text) {
  known ||= new Set([
    ...plain(HARMLESS).split(/\s+/),
    ...[OBJECTS, DISHES, COOKED, SPILLS, UNDER, VESSELS, POWERED, RIDES, SHOPPED, ORDERED, WORN, FEET, CARRIED, PARTS]
      .flat()
      .flatMap(w => [w.en.is, w.hi.is, w.hi.o].flatMap(n => plain(n).split(/[\s-]+/))),
  ]);
  for (const w of ['wallet', 'बटुआ', 'बटुए', 'heater', 'हीटर', 'geyser', 'गीजर']) known.delete(plain(w)); // money, and what is dangerous when left on
  return plain(String(text || ''))
    .replace(/'/g, '')
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(w => w && !known.has(w) && !/^\d{1,2}$/.test(w));
}
export function ownVerdict(text) {
  if (serious(text)) return 'gentle';
  if (tender(text) || BECAUSE.test(plain(String(text || ''))) || unknownWords(text).length) return 'ask';
  const kind = (shape(text, 'en') || shape(text, 'hi'))?.id;
  return kind && !OPEN.has(kind) ? 'print' : 'ask';
}

// ---------- finding things in a story
const first = (list, t) => {
    let best = null,
      at = Infinity;
    for (const q of list) {
      const m = q.is.exec(t);
      if (m && m.index < at) [best, at] = [q, m.index];
    }
    return best;
  },
  has = (t, words) => (words instanceof RegExp ? words : (cache[words] ||= say(words))).test(t),
  cache = {};
const UNSET =
    'forg[oe]t to (?:turn|switch|put)[\\w ]{0,12} on~|did ?n.?t (?:turn|switch)[\\w ]{0,12} on~|(?:ऑन|चालू) करना (?:ही )?भूल|(?:on|chalu) karna (?:hi )?bhu?oo?l',
  LOST =
    'look(?:ed|ing) (?:everywhere )?for|search|hunt|find~|found|lost|missing|turned the house|ढूंढ|खोज|तलाश|मिल[ाीे]~|मिल ग|गुम|खो ग|dho?oo?ndh?|dhund|mil[ai]~',
  INSTEAD = 'instead of|rather than|in place of|(?:thought|thinking) it was|mistook|mixed up|की जगह|के बदले|समझकर|समझ के|ki jagah|samajh ke|samajh ?kar',
  BURNT = 'burn|charred|जल ग|जला |जली|जले|जला~|jal ga|jal[ai]~|jala d',
  BOILED = 'boiled over|spill(?:ed|t) over the (?:gas|stove)|over the (?:gas|stove)|उबल|उफन|चूल्हे पर (?:फैल|गिर)|ubal|ufan',
  FELL = 'spill|knocked|dropp|tipped|गिर|छलक|फैल|chhoo?t ga|chhut g|gir ga|gira d|छूट ग',
  BROKE = 'broke|smash|shatter|crack|टूट|तोड|chakna|chur|चकनाचूर|toot|tod d',
  DELIVERED = 'deliver|parcel|डिलीवर|पार्सल|ऑर्डर|कूरियर|order~|ordered|courier (?:went|came|gave|left|kept)',
  FORGOT = 'forg[oe]t|did ?n.?t remember|could ?n.?t remember|could not remember|not remember|भूल|याद (?:ही )?नहीं|bhool|bhul|yaad nahi';

// ---------- the mishaps. The first that fits is taken, so the exact ones come first. fit(t) gives the gaps, or nothing
const KINDS = [
  {
    id: 'mute',
    drawing: 'laptop',
    fit: t => has(t, '(?:on |was |were |self )?mute|म्यूट') && {},
    en: [
      'Microphone keeps entire speech to itself',
      'A full speech was given to the microphone yesterday. The microphone did not pass it on.',
      'The other screens were asked what they had learnt.',
      'Nice curtains.',
      'Experts have gone through the recording.',
      'It is very peaceful.',
      'Clear sound in one room, complete silence in all the others.',
      'A correction. We called it a meeting.',
      'It was a mime.',
    ],
    hi: [
      'माइक ने पूरा भाषण अपने पास रखा',
      'कल माइक के सामने पूरा भाषण हुआ। माइक ने उसे आगे नहीं बढ़ाया।',
      'बाक़ी स्क्रीनों से पूछा गया कि उन्हें क्या समझ आया।',
      'परदे अच्छे हैं।',
      'विशेषज्ञों ने पूरी रिकॉर्डिंग सुनी।',
      'बहुत सुकून मिला।',
      'एक कमरे में साफ़ आवाज़, बाक़ी सब जगह सन्नाटा।',
      'भूल सुधार। हमने इसे मीटिंग कहा था।',
      'वह मूक अभिनय था।',
    ],
  },
  {
    id: 'evening',
    drawing: 'clock',
    fit: t => has(t, 'alarm|अलार्म') && has(t, '(?:\\w+ )?p\\.?m~|evening|शाम|shaam|sham~') && {},
    en: [
      'Alarm rings on time, twelve hours later',
      'The alarm was set for the evening and kept its word. The morning passed very quietly.',
      'The morning was asked why it had not said anything.',
      'It tried sunlight.',
      'Experts have tested the alarm for faults.',
      'It is very obedient.',
      'Heavy sleep all morning. Bells likely around tea.',
      'A correction. We called it a late start.',
      'It was an early evening.',
    ],
    hi: [
      'अलार्म समय पर बजा, बारह घंटे बाद',
      'अलार्म शाम का लगा था और उसने अपना वादा निभाया। सुबह बिना किसी शोर के निकल गई।',
      'सुबह से पूछा गया कि उसने बताया क्यों नहीं।',
      'उसने धूप भेजी थी।',
      'विशेषज्ञों ने अलार्म में ख़राबी ढूँढी।',
      'वह बहुत आज्ञाकारी है।',
      'सुबह घनी नींद। चाय के समय घंटियों के आसार।',
      'भूल सुधार। हमने लिखा था कि सुबह देर से हुई।',
      'वह शाम थी।',
    ],
  },
  {
    id: 'alarm',
    drawing: 'clock',
    fit: t =>
      (has(t, 'alarm|अलार्म') && has(t, 'slept|sleep|snooze|did ?n.?t hear|did not hear|सोत|सो ग|नींद|नहीं सुन|सुनाई नहीं|sota|soti|so ga')) ||
      has(t, 'overslept')
        ? {}
        : null,
    en: [
      'Alarm performs well, reaches the wrong ears',
      'The alarm rang yesterday at exactly the right time. It then gave the matter another chance.',
      'The pillow was asked whether it had heard anything.',
      'It was in a meeting.',
      'Experts have tested how loud the alarm is.',
      'The neighbours are up.',
      'Loud bells at dawn, giving way to more heavy sleep.',
      'A correction. We called it a wake-up call.',
      'It was light music.',
    ],
    hi: [
      'अलार्म समय पर बजा, असर कहीं और हुआ',
      'कल अलार्म ठीक समय पर बजा। फिर उसने एक मौक़ा और दिया।',
      'तकिये से पूछा गया कि उसने कुछ सुना या नहीं।',
      'वह मीटिंग में था।',
      'विशेषज्ञों ने अलार्म की आवाज़ जाँची।',
      'पड़ोसी उठ चुके हैं।',
      'सुबह तेज़ घंटियाँ, थोड़ी देर में फिर घनी नींद।',
      'भूल सुधार। हमने इसे जगाने की घंटी कहा था।',
      'वह हल्का संगीत था।',
    ],
  },
  {
    id: 'lift',
    drawing: 'lift',
    fit: t => has(t, '(?:the )?lift~|elevator|लिफ्ट') && has(t, 'button|बटन') && {},
    en: [
      'Lift awaits instructions, receives none',
      'The lift held its position yesterday with its doors shut. It was ready to go anywhere.',
      'The buttons were asked whether they had heard anything.',
      'Only breathing.',
      'Experts have checked the speed of the lift.',
      'It was very steady.',
      'Stillness on all floors, with a small fan overhead.',
      'A correction. We called it a journey.',
      'It was a small room.',
    ],
    hi: [
      'लिफ्ट आदेश के इंतज़ार में, आदेश नहीं आया',
      'कल लिफ्ट दरवाज़े बंद करके अपनी जगह डटी रही। वह कहीं भी जाने को तैयार थी।',
      'बटनों से पूछा गया कि उन्होंने कुछ सुना या नहीं।',
      'सिर्फ़ साँसें।',
      'विशेषज्ञों ने लिफ्ट की रफ़्तार जाँची।',
      'शुरू से एक जैसी रही।',
      'सभी मंज़िलों पर ठहराव। ऊपर छोटा पंखा चलने के आसार।',
      'भूल सुधार। हमने इसे सफ़र कहा था।',
      'वह छोटा सा कमरा था।',
    ],
  },
  {
    id: 'charger',
    drawing: 'charger',
    fit: t => has(t, 'phone|mobile|charger|फोन|मोबाइल|चार्जर') && has(t, 'charg|plugged|चार्ज') && has(t, 'switch|socket|plug point|स्विच|बटन') && {},
    en: [
      'Charger holds phone for hours, nothing happens',
      'The phone and the charger were together for hours. The switch was not part of it.',
      'The switch was asked why it had stayed out of it.',
      'It had no invitation.',
      'Experts have measured what the phone received.',
      'Company.',
      'Battery steady at zero, with no change before the switch.',
      'A correction. We called it charging.',
      'It was holding hands.',
    ],
    hi: [
      'चार्जर ने घंटों फ़ोन को थामा, हुआ कुछ नहीं',
      'फ़ोन और चार्जर घंटों जुड़े रहे। स्विच इसमें शामिल नहीं था।',
      'स्विच से पूछा गया कि वह अलग क्यों रहा।',
      'उसे न्योता नहीं मिला।',
      'विशेषज्ञों ने नापा कि फ़ोन को क्या मिला।',
      'सिर्फ़ साथ।',
      'बैटरी शून्य पर स्थिर। स्विच दबने तक सुधार नहीं।',
      'भूल सुधार। हमने इसे चार्जिंग कहा था।',
      'वे हाथ थामे बैठे थे।',
    ],
  },
  {
    id: 'swap',
    drawing: 'food',
    fit: t => {
      const dish = first(DISHES, t);
      if (!dish || !WHITE.salt.test(t)) return null;
      // both jars and a mix-up, or just salt that went into something that wants none
      if (
        !(WHITE.sugar.test(t) && has(t, `${INSTEAD}|look (?:the )?same|guess what|confus`)) &&
        !has(t, 'salt (?:went |got |fell )?(?:in|into|to)~|में नमक (?:डाल|पड़|मिला)|(?:me|mein|main) namak (?:daal|dal|pad|mila)')
      )
        return null;
      // which of the two went in: the other one is what it stands in for
      const sugarIn = has(t, 'instead of (?:the )?salt|rather than salt|नमक की जगह|नमक के बदले|नमक समझकर|namak ki jagah');
      return { dish, a: sugarIn ? SUGAR : SALT, b: sugarIn ? SALT : SUGAR, drawing: dish.drawing, taste: sugarIn ? SWEET : SALTY };
    },
    en: [
      '{A} appointed to {dish}, {b} not informed',
      '{A} entered the {dish} yesterday in place of {b}. It dissolved fully and could not be recalled.',
      'The {b}, still in its jar, was told about the change.',
      'It had cleared its day.',
      'Experts have spent an hour comparing the two jars.',
      'Both are white.',
      '{A} over the {dish}, easing after several glasses of water.',
      'A correction. We had praised the {dish}.',
      'That was before tasting.',
    ],
    hi: [
      '{dish.o} में {a} की नियुक्ति, {b} को ख़बर नहीं',
      'कल {dish.o} में {b} का काम {a} ने संभाला। {a} पूरी तरह घुल {a:गया|गई}, और वापस नहीं {a:आया|आई}।',
      '{b} को उसके डिब्बे में यह ख़बर दी गई।',
      'उसने दिन ख़ाली रखा था।',
      'विशेषज्ञों ने दोनों डिब्बों की एक घंटे तुलना की।',
      'दोनों सफ़ेद हैं।',
      '{dish.o} पर {taste} असर, कई गिलास पानी के बाद राहत।',
      'भूल सुधार। हमने {dish.o} की तारीफ़ की थी।',
      'चखने से पहले।',
    ],
  },
  {
    id: 'gas',
    drawing: 'cooker',
    fit: t =>
      has(t, '(?:gas|cylinder|lpg)|गैस|सिलेंडर|सिलिंडर') &&
      has(t, 'ran out|run out|got over|finish|empty|over~|ended|खत्म|ख़त्म|khatam|khatm') &&
      !has(t, BOILED) &&
      {},
    en: [
      'Gas cylinder retires in the middle of a recipe',
      'The gas cylinder completed its service yesterday. The cooking had not completed its own.',
      'The dish on the stove was asked how it was feeling.',
      'Half.',
      'Experts shook the cylinder to find out what was left.',
      'The cylinder.',
      'Flame low, then lower. Raw towards the middle.',
      'A correction. We wrote that the meal was served.',
      'It was discussed.',
    ],
    hi: [
      'गैस सिलेंडर आधे पकवान पर सेवानिवृत्त',
      'कल गैस सिलेंडर ने अपनी सेवा पूरी की। खाने का काम अभी बाक़ी था।',
      'चूल्हे पर रखे खाने से उसका हाल पूछा गया।',
      'आधा।',
      'विशेषज्ञों ने हिलाकर देखा कि क्या बचा है।',
      'सिर्फ़ सिलेंडर।',
      'आँच धीमी, फिर और धीमी। बीच में कच्चापन बने रहने के आसार।',
      'भूल सुधार। हमने लिखा था कि खाना परोसा गया।',
      'उस पर चर्चा हुई।',
    ],
  },
  {
    id: 'cooker',
    drawing: 'cooker',
    fit: t => has(t, 'cooker|whistle|कुकर|सीटी|सीटिय') && has(t, 'count|how many|paste|mush|too many|गिन|कितनी|गल ग|kitni|gin~|ginn|gal ga') && {},
    en: [
      'Cooker gives its whistles, total disputed',
      'The cooker whistled yesterday, clearly and in order. The final number is not known.',
      'The pan beside it was asked for a number.',
      'More than one.',
      'Experts opened the lid to settle the matter.',
      'It has become a paste.',
      'Repeated whistles from the kitchen, number uncertain.',
      'A correction. We wrote that one more was needed.',
      'It was not.',
    ],
    hi: [
      'कुकर ने सीटियाँ दीं, कुल संख्या पर विवाद',
      'कल कुकर ने सारी सीटियाँ साफ़ और क्रम से दीं। कुल संख्या का पता नहीं चला।',
      'बग़ल के तवे से संख्या पूछी गई।',
      'एक से ज़्यादा।',
      'विशेषज्ञों ने ढक्कन खोलकर मामला सुलझाया।',
      'अब वह हलवा है।',
      'रसोई से रुक रुककर सीटियाँ, संख्या अनिश्चित।',
      'भूल सुधार। हमने लिखा था कि एक सीटी और चाहिए।',
      'नहीं चाहिए थी।',
    ],
  },
  {
    id: 'umbrella',
    drawing: 'umbrella',
    fit: t => has(t, 'umbrella|raincoat|छात|छतरी|chhat[ae]') && has(t, 'rain|बारिश|बरस|baa?rish') && {},
    en: [
      'Umbrella stays dry through heavy rain',
      'It rained yesterday. The umbrella was somewhere else, and is still in perfect condition.',
      'The shoes were asked how the day had gone.',
      'Squelch.',
      'Experts have checked the umbrella for water.',
      'Not one drop.',
      'Rain outside. Umbrella inside. No meeting expected.',
      'A correction. We praised its record in the rain.',
      'It has not seen any.',
    ],
    hi: [
      'भारी बारिश में छाता पूरी तरह सूखा रहा',
      'कल बारिश हुई। छाता कहीं और था, और उसकी हालत अब भी नई जैसी है।',
      'जूतों से पूछा गया कि दिन कैसा रहा।',
      'छप छप।',
      'विशेषज्ञों ने छाते पर पानी ढूँढा।',
      'एक बूँद नहीं मिली।',
      'बाहर बारिश। अंदर छाता। मुलाक़ात के आसार नहीं।',
      'भूल सुधार। हमने बारिश में उसके काम की तारीफ़ की थी।',
      'उसने बारिश देखी नहीं।',
    ],
  },
  {
    id: 'locked',
    drawing: 'keys',
    fit: t =>
      (has(t, 'keys?~|चाबी|चाभी|chaa?bh?i') && has(t, 'inside|indoors|अंदर|andar') && has(t, 'lock|shut|clos|outside|बंद|band|ताला')) ||
      has(t, 'locked (?:myself|ourselves|himself|herself) out|locked out of')
        ? {}
        : null,
    en: [
      'Keys enjoy a quiet day at home',
      'The keys were inside yesterday and the door was shut. The door was only doing its job.',
      'The keyhole was asked what it could see.',
      'The keys.',
      'Experts have tested the lock.',
      'It is excellent.',
      'Comfortable indoors, with long spells of standing outside.',
      'A correction. We advised keeping a spare key.',
      'It is also inside.',
    ],
    hi: [
      'चाबी ने घर पर शांत दिन बिताया',
      'कल चाबी अंदर थी और दरवाज़ा बंद। दरवाज़ा सिर्फ़ अपना काम कर रहा था।',
      'ताले के छेद से पूछा गया कि उसे क्या दिखता है।',
      'चाबी।',
      'विशेषज्ञों ने ताले की जाँच की।',
      'ताला बहुत बढ़िया है।',
      'घर के अंदर आराम। बाहर देर तक खड़े रहने के आसार।',
      'भूल सुधार। हमने दूसरी चाबी रखने की सलाह दी थी।',
      'वह भी अंदर है।',
    ],
  },
  {
    id: 'pair',
    drawing: 'footwear',
    fit: t => {
      const feet = first(FEET, t);
      return (
        feet &&
        has(
          t,
          'different|mismatch|odd (?:shoe|sock|slipper)|two (?:left|right)|other is|one [\\w ]{1,14} and one|not match|अलग|बेमेल|दूसरी जोड़ी|alag',
        ) && { feet, one: { en: { is: feet.en.is.slice(0, -1) }, hi: { is: feet.hi.o, o: feet.hi.o, g: feet.hi.g } }, drawing: feet.drawing }
      );
    },
    en: [
      'Two {feet} from different pairs report for work',
      'One {one} from each of two pairs went out together yesterday. They had never met.',
      'The two that stayed at home were asked how they were.',
      'They are getting on.',
      'Experts have compared the left with the right.',
      'Neither is wrong.',
      'Mixed {feet} all day, with matching expected tomorrow.',
      'A correction. We called them a pair.',
      'They are colleagues.',
    ],
    hi: [
      'दो अलग जोड़ियों से एक एक {one} साथ काम पर',
      'कल दो जोड़ियों से एक एक {one} साथ बाहर {one:निकला|निकली}। यह उनकी पहली मुलाक़ात थी।',
      'घर पर छूटे बाक़ी दोनों से हाल पूछा गया।',
      'उनकी अच्छी बन रही है।',
      'विशेषज्ञों ने दाएँ को बाएँ से मिलाया।',
      'दोनों अपनी जगह सही हैं।',
      'दिन भर मिले जुले {feet}। कल तक मेल बैठने के आसार।',
      'भूल सुधार। हमने इन्हें जोड़ी कहा था।',
      'ये सहकर्मी हैं।',
    ],
  },
  {
    id: 'insideout',
    drawing: 'clothes',
    fit: t => {
      const worn = first(WORN, t);
      return worn && has(t, 'inside ?-?out|उल्ट|ult[aiy]') && { worn };
    },
    en: [
      '{Worn} shows the public its other side',
      'The {worn} went out yesterday with its seams on the outside. They had waited years for this.',
      'The label was asked about its first day out.',
      'It met a lot of people.',
      'Experts have read the washing instructions.',
      'So has everyone else.',
      'Seams showing all day. Pockets out of reach.',
      'A correction. We called it a new design.',
      'It was the inside.',
    ],
    hi: [
      '{worn.o} ने जनता को अपना दूसरा पहलू दिखाया',
      'कल {worn} सिलाई बाहर करके {worn:निकला|निकली}। सिलाई को बरसों से इसका इंतज़ार था।',
      'लेबल से पूछा गया कि बाहर का पहला दिन कैसा रहा।',
      'बहुत लोगों से मिला।',
      'विशेषज्ञों ने धुलाई के निर्देश पढ़े।',
      'बाक़ी सबने भी पढ़े।',
      'दिन भर सिलाई बाहर। जेबें पहुँच से दूर।',
      'भूल सुधार। हमने इसे नया डिज़ाइन कहा था।',
      'वह अंदर का हिस्सा था।',
    ],
  },
  {
    id: 'tissue',
    drawing: 'clothes',
    fit: t => has(t, 'tissue|टिशू|टिश्यू') && has(t, 'wash|machine|laundry|धो|धुल|मशीन') && {},
    en: [
      'Tissue joins the washing, shares itself equally',
      'One tissue went into the wash yesterday. Everything came out with some.',
      'The black trousers were asked what had happened.',
      'Snow.',
      'Experts have begun putting the tissue back together.',
      'They have one corner.',
      'Light snow over all dark clothes, settling on the sleeves.',
      'A correction. We called it one tissue.',
      'It is several now.',
    ],
    hi: [
      'टिशू धुलाई में शामिल, सबमें बराबर बँटा',
      'कल एक टिशू धुलाई में गया। बाहर हर कपड़ा थोड़ा थोड़ा टिशू लेकर आया।',
      'काली पैंट से पूछा गया कि क्या हुआ।',
      'बर्फ़ गिरी थी।',
      'विशेषज्ञ टिशू को वापस जोड़ने में लगे हैं।',
      'एक कोना बन गया है।',
      'सभी गहरे कपड़ों पर हल्की बर्फ़, आस्तीनों पर ज़्यादा।',
      'भूल सुधार। हमने इसे एक टिशू कहा था।',
      'अब वह कई हैं।',
    ],
  },
  {
    id: 'wash',
    drawing: 'clothes',
    fit: t =>
      has(t, 'wash|laundry|machine|धो|धुल|dho~|dhul|dho ') &&
      has(t, 'pink|colou?r|(?:turned|became|went|all) (?:blue|red|grey|purple)|dye|गुलाबी|रंग|(?:नीला|नीले|लाल|पीला|पीले) हो|gulabi|rang~') &&
      {},
    en: [
      'Washing agrees on a single colour',
      'The clothes went into the wash yesterday with different views. They came out united.',
      'A white handkerchief was asked for its opinion.',
      'It has changed sides.',
      'Experts put questions to the water.',
      'It went round in circles.',
      'One colour along the whole line. No white patches expected.',
      'A correction. We called them the whites.',
      'They were.',
    ],
    hi: [
      'धुलाई में सारे कपड़े एक रंग पर सहमत',
      'कल कपड़े धुलाई में अलग अलग राय लेकर गए थे। बाहर सब एकमत होकर आए।',
      'एक सफ़ेद रूमाल से उसकी राय पूछी गई।',
      'उसने रंग बदल लिया।',
      'विशेषज्ञों ने पानी से सवाल किए।',
      'वह गोल गोल घूमता रहा।',
      'पूरी रस्सी पर एक ही रंग। सफ़ेदी के आसार नहीं।',
      'भूल सुधार। हमने इन्हें सफ़ेद कपड़े कहा था।',
      'वे थे।',
    ],
  },
  {
    id: 'door',
    drawing: 'door',
    fit: t => has(t, 'door|gate~|दरवाज|darwaz') && has(t, 'push|धक्का|धकेल|dhakk') && has(t, 'pull|खींच|kheench|khinch') && {},
    en: [
      'Door stands by its written statement',
      'The door had one clear word on it yesterday. The opposite was tried, and the door did not change its mind.',
      'The handle was asked for its side of the story.',
      'It is the other side.',
      'Experts have measured the force that was used.',
      'Plenty. Wrong way.',
      'Pressure building at the door, easing once the sign is read.',
      'A correction. We called the door jammed.',
      'It was open.',
    ],
    hi: [
      'दरवाज़ा अपने लिखे हुए पर क़ायम रहा',
      'कल दरवाज़े पर एक साफ़ शब्द लिखा था। उसका उल्टा किया गया, पर दरवाज़े ने राय नहीं बदली।',
      'हैंडल से उसका पक्ष पूछा गया।',
      'उसका पक्ष दूसरा है।',
      'विशेषज्ञों ने लगाई गई ताक़त नापी।',
      'भरपूर। उल्टी तरफ़।',
      'दरवाज़े पर दबाव, पढ़ते ही राहत के आसार।',
      'भूल सुधार। हमने दरवाज़े को जाम बताया था।',
      'वह खुला था।',
    ],
  },
  {
    id: 'fridge',
    drawing: 'fridge',
    fit: t => {
      const thing = first(OBJECTS, t);
      if (!thing || !has(t, LOST) || !has(t, IN_FRIDGE)) return null;
      return {
        thing,
        drawing: thing.drawing,
        cold: has(t, 'freezer|फ्रीजर') ? { en: { is: 'freezer' }, hi: { is: 'फ़्रीज़र' } } : { en: { is: 'fridge' }, hi: { is: 'फ्रिज' } },
      };
    },
    en: [
      '{Thing} found in {cold} in fresh condition',
      'The {thing} {was|were} recovered from the {cold} after a long search. {It|They} had not gone off.',
      'The food on the same shelf was questioned.',
      'It had thought nothing of it.',
      'Experts have checked the date on the {thing}.',
      '{It is|They are} still good.',
      'Cold around the {thing}, with a light whenever the door opens.',
      'A correction. We called the {thing} missing.',
      '{It was|They were} in storage.',
    ],
    hi: [
      '{cold} में {मिला|मिली|मिले} {thing}, हालत ताज़ा',
      'लंबी तलाश के बाद {thing} {cold} में {मिला|मिली|मिले}। ख़राब {होने का|होने का|होने का} कोई निशान नहीं था।',
      'उसी ख़ाने में रखे खाने से पूछताछ हुई।',
      'उसे कुछ अजीब नहीं लगा।',
      'विशेषज्ञों ने जाँचा कि {thing} कब तक {चलेगा|चलेगी|चलेंगे}।',
      'ठंडे में रखें तो बरसों।',
      '{thing.o} के आसपास ठंड। दरवाज़ा खुलने पर हल्की रोशनी।',
      'भूल सुधार। हमने {thing.o} को लापता बताया था।',
      'रखने की जगह सही थी।',
    ],
  },
  {
    id: 'onme',
    drawing: 'other',
    fit: t => {
      const thing = first(OBJECTS, t),
        on = first(ON_ME, t);
      return thing && on && has(t, LOST) && { thing, on, drawing: thing.drawing };
    },
    en: [
      'Search for {thing} ends where it began',
      'The {thing} {was|were} missing for some time yesterday. {It was|They were} {on} throughout.',
      'The sofa was lifted and asked what it was hiding.',
      'One biscuit, from March.',
      'Experts have measured how far the {thing} had gone.',
      '{It|They} came with us.',
      '{Thing} very near all day, with no change expected.',
      'A correction. We wrote that the {thing} had returned.',
      '{It|They} had never left.',
    ],
    hi: [
      '{thing.o} की तलाश वहीं ख़त्म, जहाँ से शुरू हुई',
      'कल {thing} काफ़ी देर लापता {रहा|रही|रहे}। पूरी तलाश के दौरान {वह|वह|वे} {on} {था|थी|थे}।',
      'सोफ़े को उठाकर पूछा गया कि नीचे क्या छिपाया है।',
      'मार्च का एक बिस्कुट।',
      'विशेषज्ञों ने नापा कि {thing} कितनी दूर {गया|गई|गए}।',
      'पूरी तलाश में साथ साथ।',
      '{thing} पूरे दिन बेहद क़रीब। बदलाव के आसार नहीं।',
      'भूल सुधार। हमने लिखा था कि {thing} लौट {आया|आई|आए}।',
      '{वह गया|वह गई|वे गए} ही नहीं {था|थी|थे}।',
    ],
  },
  {
    id: 'found',
    drawing: 'other',
    fit: t => {
      const where = first(PLACES, t),
        thing = where && first(OBJECTS, t);
      return thing && has(t, LOST) && { thing, where, drawing: thing.drawing };
    },
    en: [
      '{Thing} found {where}, had not moved',
      'A search of the whole house ended {where} yesterday. The {thing} {was|were} there, doing nothing.',
      'The dust nearby was asked how long it had known.',
      'Since Tuesday.',
      'Experts have listed the places that were searched first.',
      'All the others.',
      'Quiet {where}. Light dust, shifting by evening.',
      'A correction. We wrote that the {thing} had vanished.',
      '{It was|They were} resting.',
    ],
    hi: [
      '{thing} {where} {मिला|मिली|मिले}, जगह से {हिला|हिली|हिले} नहीं',
      'पूरे घर की तलाशी कल {where} जाकर ख़त्म हुई। {thing} वहीं {था|थी|थे}, बिना किसी काम के।',
      'पास की धूल से पूछा गया कि उसे कब से पता था।',
      'मंगलवार से।',
      'विशेषज्ञों ने पहले देखी गई जगहों की सूची बनाई।',
      'बाक़ी सारी जगहें।',
      '{where} शांति। हल्की धूल, शाम तक हटने के आसार।',
      'भूल सुधार। हमने {thing.o} को ग़ायब बताया था।',
      '{वह|वह|वे} आराम कर {रहा था|रही थी|रहे थे}।',
    ],
  },
  {
    id: 'waved',
    drawing: 'other',
    fit: t =>
      has(t, 'waved|waving|said (?:hi|hello)|hugged|greeted|हाथ हिला|नमस्ते (?:कर|कह|बोल)|hath hila|haath hila|namaste (?:kar|kah|bol)') &&
      has(t, 'stranger|wrong|someone else|behind me|not me|did ?n.?t know|mannequin|अजनबी|किसी और|गलत|पीछे|ajnabi|kisi aur|galat|peeche') &&
      {},
    en: [
      'Greeting delivered in full to wrong person',
      'A greeting set out yesterday with great warmth. It was already in the air when the facts arrived.',
      'The hand was asked why it had not turned back.',
      'It became a hair check.',
      'Experts have measured how long it lasted.',
      'Two seconds. Still going.',
      'Warm at first, then a long cool spell until the corner.',
      'A correction. We called them a stranger.',
      'They nod every day now.',
    ],
    hi: [
      'पूरा अभिवादन ग़लत व्यक्ति तक पहुँचा',
      'कल एक अभिवादन बहुत अपनेपन से निकला। सच्चाई पहुँची, तब तक हाथ हवा में था।',
      'हाथ से पूछा गया कि वह लौटा क्यों नहीं।',
      'वह बाल ठीक करने लगा।',
      'विशेषज्ञों ने नापा कि यह कितनी देर चला।',
      'दो सेकंड। अब भी जारी है।',
      'शुरू में गरमाहट, फिर मोड़ तक लंबी ठंडक।',
      'भूल सुधार। हमने उन्हें अजनबी बताया था।',
      'अब रोज़ नमस्ते होती है।',
    ],
  },
  {
    id: 'date',
    drawing: 'clock',
    fit: t =>
      has(t, 'booked|booking|ticket|appointment|reservation|party|wedding|movie|बुक|टिकट|अपॉइंटमेंट|शादी|पार्टी|booking|shaadi') &&
      has(
        t,
        'wrong (?:date|day|month|week)|(?:next|last) (?:month|week|year)|day (?:early|late|before|after)|गलत (?:तारीख|दिन|महीन)|अगले (?:महीने|हफ्ते|दिन)|एक दिन (?:पहले|बाद)|galat (?:din|date|tarikh)|agle (?:mahine|hafte|din)',
      ) &&
      {},
    en: [
      'Booking correct in every detail except when',
      'Everything was arranged yesterday down to the last seat. The calendar had a different view.',
      'The calendar was asked for its side.',
      'It is always turned to us.',
      'Experts have checked the booking twice.',
      'Lovely seats.',
      'Clear on the day itself, whichever day that was.',
      'A correction. We called it bad timing.',
      'The time was right.',
    ],
    hi: [
      'बुकिंग में सब सही, सिर्फ़ तारीख़ छोड़कर',
      'कल आख़िरी सीट तक पूरा इंतज़ाम हो चुका था। कैलेंडर की राय अलग थी।',
      'कैलेंडर से उसका पक्ष पूछा गया।',
      'वह सामने ही टँगा है।',
      'विशेषज्ञों ने बुकिंग दो बार जाँची।',
      'सीटें बहुत अच्छी हैं।',
      'उस दिन आसमान साफ़ रहेगा, वह दिन जो भी हो।',
      'भूल सुधार। हमने लिखा था कि समय ग़लत था।',
      'समय सही था।',
    ],
  },
  {
    id: 'mop',
    drawing: 'clothes',
    fit: t =>
      !has(t, 'threw|thrown|फेंक|fek|phek|phenk') &&
      has(t, 't-?shirt|shirt|saree|sari|dupatta|kurta|jeans|towel|टी-?शर्ट|शर्ट|कमीज|कुर्त|दुपट्ट|तौलिय|kurta|tshirt') &&
      has(t, 'mop|dust(?:er|ing) ?cloth|duster|wiping|cleaning cloth|rag~|पोंछ|पोछ|डस्टर|pochh?a|jhadan|झाड़न') &&
      {},
    en: [
      'Garment moves to a role on the ground',
      'A piece of clothing began a new job yesterday. It was not interviewed.',
      'The cupboard was asked when it had last seen it.',
      'Folded, and hopeful.',
      'Experts have inspected its work.',
      'The floor is spotless.',
      'Damp near the floor, moving slowly from room to room.',
      'A correction. We called it old.',
      'It says experienced.',
    ],
    hi: [
      'कपड़े को मिली ज़मीन से जुड़ी नई ज़िम्मेदारी',
      'कल एक कपड़े ने नया काम शुरू किया। उसका इंटरव्यू नहीं हुआ था।',
      'अलमारी से पूछा गया कि उसे आख़िरी बार कब देखा।',
      'तह किया हुआ, उम्मीद में।',
      'विशेषज्ञों ने उसके काम की जाँच की।',
      'फ़र्श चमक रहा है।',
      'फ़र्श के पास नमी, धीरे धीरे एक कमरे से दूसरे कमरे तक।',
      'भूल सुधार। हमने उसे पुराना बताया था।',
      'वह ख़ुद को अनुभवी कहता है।',
    ],
  },
  {
    id: 'toomuch',
    drawing: 'food',
    fit: t =>
      has(t, 'atta|dough|flour|rice~|food|biryani|rotis?|आटा|चावल|खाना|रोटी|chawal|khana') &&
      has(
        t,
        'too much|way more|whole (?:colony|building|street)|for (?:twenty|thirty|fifty|a hundred)|leftover|more (?:flour|water)|ज्यादा (?:बन|पानी|हो)|पूरे मोहल्ले|पूरी (?:कॉलोनी|बिल्डिंग)|(?:zyada|jyada) (?:ban|paani|pani|ho)|poori (?:building|colony)',
      ) &&
      {},
    en: [
      'Kitchen announces record output',
      'A small amount was planned yesterday. It grew, was corrected, and grew again.',
      'The largest pot was asked if it could help.',
      'It has called its cousin.',
      'Experts have worked out how long it will last.',
      'They were given some.',
      'Same meal on Sunday, Monday and most of Tuesday.',
      'A correction. We wrote that this was for the family.',
      'You are all invited.',
    ],
    hi: [
      'रसोई ने रिकॉर्ड उत्पादन की घोषणा की',
      'कल थोड़ा सा बनाने की योजना थी। वह बढ़ा, उसे ठीक किया गया, और वह फिर बढ़ा।',
      'सबसे बड़े पतीले से मदद माँगी गई।',
      'उसने अपने भाई को बुलाया।',
      'विशेषज्ञों ने हिसाब लगाया कि यह कब तक चलेगा।',
      'उन्हें भी थोड़ा दिया गया।',
      'रविवार, सोमवार और मंगलवार को वही खाना रहने के आसार।',
      'भूल सुधार। हमने लिखा था कि यह घरवालों के लिए है।',
      'आप सब आमंत्रित हैं।',
    ],
  },
  {
    id: 'mosquito',
    drawing: 'other',
    fit: t => has(t, 'mosquito(?:es)?(?! net was bought)|मच्छर|mach+ha?r') && {},
    en: [
      'One small voice keeps whole house awake',
      'A mosquito held a concert last night. It was close to the ear, and it took requests from no one.',
      'The bedroom light was asked what it saw when it came on.',
      'Nothing. Every time.',
      'Experts have counted the claps in the dark.',
      'Eleven. No winner.',
      'Humming from midnight, falling silent whenever the light is on.',
      'A correction. We wrote that it had left the room.',
      'It was resting.',
    ],
    hi: [
      'एक छोटी सी आवाज़ ने पूरा घर जगाए रखा',
      'कल रात एक मच्छर का संगीत कार्यक्रम हुआ। वह कान के पास था, और फ़रमाइश नहीं ली गई।',
      'कमरे की बत्ती से पूछा गया कि जलने पर उसने क्या देखा।',
      'कुछ नहीं। हर बार।',
      'विशेषज्ञों ने अँधेरे में बजी तालियाँ गिनीं।',
      'ग्यारह। विजेता कोई नहीं।',
      'आधी रात से भनभनाहट, बत्ती जलते ही शांति।',
      'भूल सुधार। हमने लिखा था कि वह कमरे से चला गया।',
      'वह आराम कर रहा था।',
    ],
  },
  {
    id: 'ants',
    drawing: 'food',
    fit: t => has(t, 'ants?~|चींट|cheenti|chinti|cheeti') && {},
    en: [
      'Large delegation arrives in single file',
      'Several hundred ants visited the kitchen yesterday. They kept to one side of the road throughout.',
      'The last ant in the line was asked where they were going.',
      'It was following the others.',
      'Experts traced the line back to where it began.',
      'It goes round.',
      'Steady traffic along the wall, heavy near anything sweet.',
      'A correction. We called it an invasion.',
      'They had formed a queue.',
    ],
    hi: [
      'बड़ा प्रतिनिधिमंडल एक क़तार में पहुँचा',
      'कल कई सौ चींटियाँ रसोई के दौरे पर आईं। पूरे रास्ते वे अपनी लेन में रहीं।',
      'क़तार की आख़िरी चींटी से पूछा गया कि सब कहाँ जा रहे हैं।',
      'वह दूसरों के पीछे थी।',
      'विशेषज्ञ क़तार के शुरू होने की जगह ढूँढने गए।',
      'वह गोल घूमती है।',
      'दीवार के साथ लगातार आवाजाही, मीठी चीज़ों के पास भीड़।',
      'भूल सुधार। हमने इसे हमला कहा था।',
      'वे क़तार में आई थीं।',
    ],
  },
  {
    id: 'noise',
    drawing: 'other',
    fit: t => {
      const d = first(
        [
          ...POWERED,
          W('fridge|फ्रिज', 'fridge', 'fridge', 1, 'फ्रिज', '', M),
          W('inverter|इन्वर्टर|invartar', 'other', 'inverter', 1, 'इन्वर्टर', '', M),
          W('cooler|कूलर', 'other', 'cooler', 1, 'कूलर', '', M),
        ],
        t,
      );
      return (
        d && has(t, 'noise|sound|tak tak|tik tik|beep|humming|rattl|creak|आवाज|टक टक|टिक टिक|खट खट|बीप|awaa?z|khat khat') && { d, drawing: d.drawing }
      );
    },
    en: [
      '{D} speaks at length, meaning unclear',
      'The {d} had a great deal to say yesterday, and said it at equal intervals.',
      'The other machines in the house were asked to translate.',
      'They pretended to be off.',
      'Experts listened to the {d} for an hour.',
      'They now nod along.',
      'The same sound all night, with a pause just long enough for hope.',
      'A correction. We wrote that the {d} works silently.',
      'It wanted to be asked.',
    ],
    hi: [
      '{d} का लंबा भाषण, मतलब साफ़ नहीं',
      'कल {d.o} के पास कहने को बहुत कुछ था। बात बराबर अंतर पर कही गई।',
      'घर की बाक़ी मशीनों से इसका अनुवाद माँगा गया।',
      'सब बंद होने का नाटक करने लगीं।',
      'विशेषज्ञों ने एक घंटे तक आवाज़ सुनी।',
      'अब वे भी सिर हिला रहे हैं।',
      'रात भर वही आवाज़, बीच में उम्मीद जगाने जितना विराम।',
      'भूल सुधार। हमने लिखा था कि {d.o} से आवाज़ नहीं आती।',
      'बस पूछना बाक़ी था।',
    ],
  },
  {
    id: 'sank',
    drawing: 'drink',
    fit: t =>
      has(t, 'biscuit|parle|rusk|cookie|बिस्कुट|बिस्किट|रस्क|biskut|biskit') &&
      has(t, 'tea~|chai|milk|coffee|चाय|दूध|कॉफी') &&
      has(t, 'sank|fell|broke|drown|dissolv|डूब|गिर|टूट|घुल|doob|dub ga|gir|toot') &&
      {},
    en: [
      'Biscuit goes down, tea closes over it',
      'A biscuit entered the tea yesterday for two seconds. On the third it made its own decision.',
      'The half that stayed behind was asked for a few words.',
      'It is also quite soft.',
      'Experts have searched the bottom of the cup.',
      'It is part of the tea now.',
      'Crumbs rising slowly, thick at the last sip.',
      'A correction. We wrote that a rescue was possible.',
      'The spoon fell in too.',
    ],
    hi: [
      'बिस्कुट डूबा, चाय ऊपर से बराबर हो गई',
      'कल एक बिस्कुट दो सेकंड के लिए चाय में उतरा। तीसरे सेकंड में उसने अपना फ़ैसला ख़ुद लिया।',
      'हाथ में बचे आधे हिस्से से दो शब्द कहने को कहा गया।',
      'वह भी काफ़ी नरम है।',
      'विशेषज्ञों ने कप की तली में तलाश की।',
      'अब वह चाय का हिस्सा है।',
      'चूरा धीरे धीरे ऊपर, आख़िरी घूँट गाढ़ा रहने के आसार।',
      'भूल सुधार। हमने लिखा था कि उसे बचाया जा सकता है।',
      'चम्मच भी गिर गया।',
    ],
  },
  {
    id: 'cold',
    drawing: 'drink',
    fit: t => {
      const dish = first([DISHES[2], DISHES[3]], t);
      return (
        dish &&
        has(t, 'forg[oe]t to drink|(?:went|gone|got|was|became|is) cold|ice cold|पीना (?:ही )?भूल|ठंडी हो|peena (?:hi )?bh|thandi ho') && { dish }
      );
    },
    en: [
      '{Dish} waits all day, keeps its composure',
      'The {dish} was made yesterday and then left to its thoughts. By evening it had grown a skin.',
      'The table was asked how long it had stood there.',
      'There is now a ring.',
      'Experts have taken its temperature.',
      'The same as the table.',
      'Hot at first, cooling quickly, room temperature for the rest of the day.',
      'A correction. We called it a quick {dish}.',
      'It took nine hours.',
    ],
    hi: [
      '{dish} दिन भर इंतज़ार में, धीरज बनाए रखा',
      'कल {dish} बनी और फिर अपने ख़यालों में छोड़ दी गई। शाम तक उस पर मलाई जम गई।',
      'मेज़ से पूछा गया कि कप कब से रखा था।',
      'अब वहाँ गोल निशान है।',
      'विशेषज्ञों ने उसका तापमान लिया।',
      'मेज़ के बराबर निकला।',
      'शुरू में गरमी, तेज़ी से गिरावट, फिर कमरे जितना तापमान।',
      'भूल सुधार। हमने इसे झटपट {dish} कहा था।',
      'झटपट कुछ नहीं हुआ।',
    ],
  },
  {
    id: 'notlit',
    drawing: 'cooker',
    fit: t =>
      has(t, 'cook|rice~|dal~|cooker|stove|gas~|दाल|चावल|कुकर|खाना|गैस|daal|chawal|khana') &&
      has(
        t,
        'forg[oe]t to (?:switch|turn|light|put)[\\\\w ]{0,16}(?:on~|cooker|stove|gas)|(?:cooker|stove|gas) (?:was )?(?:not|never) (?:on~|switched|lit)|(?:गैस|कुकर|चूल्हा|बटन) (?:जलाना|ऑन करना|चालू करना|चलाना|दबाना) (?:ही )?भूल|(?:gas|cooker|chulha) (?:jalana|on karna|chalana) (?:hi )?bh|पानी डालना (?:ही )?भूल|pani dalna (?:hi )?bh|सीटी लगाना (?:ही )?भूल',
      ) &&
      {},
    en: [
      'Meal spends an hour getting ready to begin',
      'Everything was in the pot yesterday, at the right time and in the right order. Then came a long pause.',
      'The pot was asked how it was coming along.',
      'It was waiting for a sign.',
      'Experts lifted the lid after an hour.',
      'Very fresh.',
      'Cool over the kitchen, with hunger building from the living room.',
      'A correction. We wrote that dinner was on its way.',
      'It had not left.',
    ],
    hi: [
      'खाना एक घंटे तक शुरू होने की तैयारी में',
      'कल सब कुछ सही समय पर और सही क्रम में बर्तन में था। उसके बाद लंबा विराम आया।',
      'बर्तन से पूछा गया कि काम कहाँ तक पहुँचा।',
      'वह इशारे का इंतज़ार कर रहा था।',
      'विशेषज्ञों ने एक घंटे बाद ढक्कन उठाया।',
      'सब एकदम ताज़ा।',
      'रसोई में ठंडक, बैठक से बढ़ती हुई भूख।',
      'भूल सुधार। हमने लिखा था कि खाना रास्ते में है।',
      'वह निकला ही नहीं था।',
    ],
  },
  {
    id: 'coldbath',
    drawing: 'bathroom',
    fit: t => has(t, 'geyser|गीजर|gizar|geezer|bath~|नहा|naha') && has(t, `${UNSET}|not (?:switched )?on~|cold water|ठंडे पानी|thande pani`) && {},
    en: [
      'Bath completed in record time',
      'The water came out yesterday exactly as it is. It had not been warned that anybody was hoping.',
      'The bathroom tiles were asked what they had heard.',
      'One long vowel.',
      'Experts have timed the bath from start to finish.',
      'Four mugs.',
      'Icy at the tap, with loud singing to keep warm.',
      'A correction. We called it refreshing.',
      'It was brief.',
    ],
    hi: [
      'नहाना रिकॉर्ड समय में पूरा हुआ',
      'कल पानी जैसा था, वैसा ही आया। उसे किसी की उम्मीद की ख़बर नहीं थी।',
      'बाथरूम की टाइलों से पूछा गया कि उन्होंने क्या सुना।',
      'एक लंबा सा आ।',
      'विशेषज्ञों ने नहाने का पूरा समय नापा।',
      'चार मग।',
      'नल पर बर्फ़ीली ठंड, गरम रहने के लिए ज़ोर का गाना।',
      'भूल सुधार। हमने इसे ताज़गी भरा बताया था।',
      'वह छोटा था।',
    ],
  },
  {
    id: 'lefthome',
    drawing: 'bag',
    fit: t => {
      const thing = first([...CARRIED, ...OBJECTS], t);
      return (
        thing &&
        !(has(t, 'rain|बारिश') && thing.drawing === 'umbrella') &&
        has(
          t,
          '(?:left|forgot)[^.]{0,30}(?:at home|on the (?:kitchen )?(?:table|counter))|घर (?:पर|में) (?:ही )?(?:रह|छोड़|भूल|छूट)|ghar (?:pe|par|me|mein) (?:hi )?(?:reh|chhod|bh|chhoo?t)',
        ) && { thing, drawing: thing.drawing }
      );
    },
    en: [
      '{Thing} {takes|take} the day off without applying',
      'The {thing} stayed at home yesterday while everybody else went out. {It|They} had been ready since morning.',
      'The front door was asked who had passed through.',
      'Everything but the {thing}.',
      'Experts have looked at how {it|they} spent the day.',
      'Quietly. By the wall.',
      'Calm at home, with sudden patting of pockets elsewhere.',
      'A correction. We wrote that nothing had been left behind.',
      'Nothing small, anyway.',
    ],
    hi: [
      '{thing} बिना अर्ज़ी दिए छुट्टी पर {रहा|रही|रहे}',
      'कल सब बाहर गए, और {thing} घर पर ही {रहा|रही|रहे}। तैयारी सुबह से पूरी थी।',
      'दरवाज़े से पूछा गया कि कौन कौन बाहर निकला।',
      '{thing.o} के सिवा सब।',
      'विशेषज्ञों ने पता किया कि {thing.o} का दिन कैसा बीता।',
      'चुपचाप। दीवार के पास।',
      'घर में शांति, बाहर अचानक जेबें टटोलने के आसार।',
      'भूल सुधार। हमने लिखा था कि कुछ छूटा नहीं।',
      'बस एक चीज़।',
    ],
  },
  {
    id: 'battery',
    drawing: 'remote',
    fit: t =>
      has(t, 'battery|cells?~|बैटरी|सेल~|bet?tr?y|baitri|bettry') &&
      has(t, 'died|dead|finish|over~|empty|low~|gone|ran out|खत्म|खतम|khatam|khtm|gayi') &&
      {},
    en: [
      'Battery completes service, asks for no farewell',
      'A battery gave its last yesterday. Everything that depended on it is now being done by hand.',
      'The second battery beside it was asked to carry on alone.',
      'They were a pair.',
      'Experts took them out and put them back again.',
      'It worked. Once.',
      'Weak signals through the evening, with firm pressing of buttons.',
      'A correction. We wrote that pressing harder helps.',
      'It helps the thumb.',
    ],
    hi: [
      'बैटरी की सेवा पूरी, विदाई की माँग नहीं',
      'कल एक बैटरी ने आख़िरी बार काम किया। जो उसके भरोसे था, वह अब हाथ से हो रहा है।',
      'बग़ल वाली बैटरी से अकेले काम सँभालने को कहा गया।',
      'वे जोड़ी में थीं।',
      'विशेषज्ञों ने उन्हें निकालकर वापस लगाया।',
      'चली। एक बार।',
      'शाम भर कमज़ोर सिग्नल, बटन ज़ोर से दबने के आसार।',
      'भूल सुधार। हमने लिखा था कि ज़ोर से दबाने से चलता है।',
      'सिर्फ़ अँगूठा थकता है।',
    ],
  },
  {
    id: 'wifi',
    drawing: 'laptop',
    fit: t =>
      has(t, 'wi-?fi|internet|router|net~|वाईफाई|वाई-फाई|इंटरनेट|राउटर|नेट~') &&
      has(t, 'down|not working|stop+e?d?|gone|went|blink|red~|recharge|disconnect|बंद|नहीं चल|चला ग|खत्म|band|nahi chal|khatam|chala ga') &&
      {},
    en: [
      'Internet leaves, family meets in living room',
      'The connection dropped yesterday and everybody came out of their rooms. Some had grown.',
      'The router was asked what the red light means.',
      'It means red.',
      'Experts switched it off and on again.',
      'It is what they studied for.',
      'No signal in any room, with conversation possible by evening.',
      'A correction. We wrote that somebody was working.',
      'Nobody has asked for proof.',
    ],
    hi: [
      'इंटरनेट गया, परिवार की बैठक में मुलाक़ात',
      'कल कनेक्शन टूटा और सब अपने कमरों से बाहर आए। कुछ लोग पहले से लंबे निकले।',
      'राउटर से पूछा गया कि लाल बत्ती का मतलब क्या है।',
      'लाल।',
      'विशेषज्ञों ने उसे बंद करके फिर चालू किया।',
      'उनकी पढ़ाई यही है।',
      'किसी कमरे में सिग्नल नहीं, शाम तक आपस में बातचीत संभव।',
      'भूल सुधार। हमने लिखा था कि ज़रूरी काम रुक गया।',
      'किसी ने सबूत नहीं माँगा।',
    ],
  },
  {
    id: 'clogged',
    drawing: 'bathroom',
    fit: t => has(t, 'sink|drain|basin|pipe|सिंक|नाली|पाइप|बेसिन') && has(t, 'chok|clog|block|stuck|जाम|भर ग|jaam|jam~') && {},
    en: [
      'Sink decides to keep everything',
      'The water went into the sink yesterday and liked it there. It is still there.',
      'The plughole was asked for a short statement.',
      'Glug.',
      'Experts looked down the pipe with a torch.',
      'Something looked back.',
      'Standing water all day, with one large bubble towards evening.',
      'A correction. We called it a sink.',
      'It is a small lake.',
    ],
    hi: [
      'सिंक ने सब कुछ अपने पास रखने का फ़ैसला किया',
      'कल पानी सिंक में गया और उसे वहीं अच्छा लगा। वह अब भी वहीं है।',
      'नाली से एक छोटा बयान माँगा गया।',
      'गुड़ गुड़।',
      'विशेषज्ञों ने टॉर्च लेकर पाइप में झाँका।',
      'उधर से भी कोई झाँका।',
      'दिन भर ठहरा हुआ पानी, शाम तक एक बड़ा बुलबुला।',
      'भूल सुधार। हमने इसे सिंक कहा था।',
      'वह छोटी झील है।',
    ],
  },
  {
    id: 'ranout',
    drawing: 'food',
    fit: t => {
      const i = first(
        [
          ...SHOPPED,
          W('tooth ?paste|टूथपेस्ट|toothpaste', 'bathroom', 'toothpaste', 1, 'टूथपेस्ट', '', M),
          W('tea leaves|tea powder|चायपत्ती|चाय पत्ती|chai ?patti', 'drink', 'tea leaves', 2, 'चायपत्ती', '', F),
          W('masala|मसाल', 'food', 'masala', 1, 'मसाला', 'मसाले', M),
          W('atta~|flour|आटा|आटे', 'food', 'flour', 1, 'आटा', 'आटे', M),
        ],
        t,
      );
      return (
        i &&
        has(t, 'got over|finished|ran out|run out|no more|empty|over~|खत्म|खतम|khatam|khatm|gayab|नहीं थी~|नहीं था~') &&
        !has(t, `बनाते|cylinder|सिलेंडर|recharge|बिना बताए|अचानक|unannounced|${BOILED}|over (?:while|because|again|the|all)`) && {
          i,
          drawing: i.drawing,
        }
      );
    },
    en: [
      'Jar found to contain mostly jar',
      'The {i} came to an end yesterday without a word to anybody. The jar was put back on the shelf as usual.',
      'The jar was asked why it had said nothing.',
      'It was full of hope.',
      'Experts turned it over and tapped the bottom.',
      'Enough for one ant.',
      'Low {i} across the kitchen, with borrowing likely by evening.',
      'A correction. We wrote that there was one more at the back.',
      'That one is empty too.',
    ],
    hi: [
      'डिब्बे में ज़्यादातर डिब्बा ही मिला',
      'कल {i} किसी से कुछ कहे बिना ख़त्म {हो गया|हो गई|हो गए}। ख़ाली डिब्बा हमेशा की तरह वापस रख दिया गया।',
      'डिब्बे से पूछा गया कि उसने बताया क्यों नहीं।',
      'वह उम्मीद से भरा था।',
      'विशेषज्ञों ने उसे उलटकर नीचे से ठोका।',
      'एक चींटी भर का निकला।',
      'रसोई में {i.o} की कमी, शाम तक पड़ोस से माँगने के आसार।',
      'भूल सुधार। हमने लिखा था कि पीछे एक डिब्बा और है।',
      'वह भी ख़ाली है।',
    ],
  },
  {
    id: 'snapped',
    drawing: 'other',
    fit: t => {
      const c = first(PARTS, t);
      return c && has(t, 'broke|snapp|came off|tore|torn|gave way|टूट|फट|उखड़|toot|tut ga|phat ga') && { c, drawing: c.drawing };
    },
    en: [
      '{C} lets go after years of holding on',
      'The {c} resigned yesterday, in public and with immediate effect. It had been under pressure.',
      'A safety pin was asked to step in.',
      'It feels ready.',
      'Experts have pulled on what is left.',
      'There is now less left.',
      'Holding well until noon, giving way at the worst moment.',
      'A correction. We wrote that the {c} would last for ever.',
      'It lasted until yesterday.',
    ],
    hi: [
      'बरसों थामे रखने के बाद {c.o} ने साथ छोड़ा',
      'कल {c.o} ने सबके सामने, तुरंत असर से इस्तीफ़ा दिया। दबाव काफ़ी समय से था।',
      'एक सेफ़्टी पिन से मदद माँगी गई।',
      'वह तैयार बैठी थी।',
      'विशेषज्ञों ने बचा हुआ हिस्सा खींचकर देखा।',
      'अब उतना भी नहीं बचा।',
      'दोपहर तक मज़बूती, सबसे ग़लत समय पर ढील के आसार।',
      'भूल सुधार। हमने लिखा था कि {c} हमेशा {चलेगा|चलेगी|चलेंगे}।',
      'कल तक का साथ था।',
    ],
  },
  {
    id: 'mistaken',
    drawing: 'keys',
    fit: t =>
      has(
        t,
        '(?:wrong|someone else.?s|neighbou?r.?s) (?:scooter|scooty|bike|car|door|house|flat|floor)|(?:गलत|किसी और (?:की|के)|दूसरे (?:की|के)) (?:स्कूटी|गाड़ी|बाइक|कार|घर|फ्लैट|फ्लोर|मंजिल)|(?:galat|kisi aur (?:ki|ke)|dusre (?:ki|ke)) (?:scooty|gaa?di|bike|car|ghar|flat|floor|manzil)',
      ) &&
      has(t, 'key|unlock|open|enter|walked|went|sat~|start|tried|took|चाबी|खोल|घुस|पहुंच|बैठ|chabi|chaabi|khol|ghus|pahu?nch|baith') &&
      !has(t, 'deliver|parcel|डिलीवर|पार्सल|sent|भेज') &&
      {},
    en: [
      'Key makes sincere attempt on wrong lock',
      'A key was turned yesterday with full confidence and no result. It was in every way the wrong place.',
      'The lock was asked how it had felt.',
      'Flattered.',
      'Experts have compared this one with the right one.',
      'The right one opens.',
      'Repeated turning, then slow looking around.',
      'A correction. We wrote that the lock was stuck.',
      'It was loyal.',
    ],
    hi: [
      'चाबी की ग़लत ताले पर पूरी ईमानदारी से कोशिश',
      'कल एक चाबी पूरे यक़ीन से घूमी और कुछ नहीं हुआ। जगह हर तरह से ग़लत थी।',
      'ताले से पूछा गया कि उसे कैसा लगा।',
      'अच्छा लगा।',
      'विशेषज्ञों ने इसे सही वाले से मिलाकर देखा।',
      'सही वाला खुलता है।',
      'बार बार घुमाना, फिर धीरे से इधर उधर देखना।',
      'भूल सुधार। हमने लिखा था कि ताला अटक गया।',
      'वह वफ़ादार था।',
    ],
  },
  {
    id: 'leaked',
    drawing: 'bag',
    fit: t =>
      has(t, 'bag~|backpack|suitcase|बैग|थैल|झोल') &&
      has(t, 'leak|opened (?:in|inside)|spill|खुल ग|रिस|फैल|leek|khul ga|fail ga|phail') &&
      !has(t, 'gas|गैस') &&
      {},
    en: [
      'Contents of bag come together at last',
      'Something in the bag opened yesterday and introduced itself to the rest. Everybody in there now shares one smell.',
      'The notebook was asked for its first impression.',
      'It is see-through now.',
      'Experts have emptied the pockets one by one.',
      'The last one squelched.',
      'Moist inside the bag, spreading to the papers by noon.',
      'A correction. We wrote that the lid was tight.',
      'It was friendly.',
    ],
    hi: [
      'बैग की सारी चीज़ें आख़िरकार एक हुईं',
      'कल बैग के अंदर कुछ खुला और उसने बाक़ी सबसे जान पहचान कर ली। अब सबकी ख़ुशबू एक है।',
      'अंदर रखी कॉपी से उसकी राय पूछी गई।',
      'वह अब आर पार दिखती है।',
      'विशेषज्ञों ने एक एक करके सारी जेबें ख़ाली कीं।',
      'आख़िरी वाली से छप आई।',
      'बैग के अंदर नमी, दोपहर तक काग़ज़ों में फैलाव।',
      'भूल सुधार। हमने लिखा था कि ढक्कन कसा हुआ था।',
      'वह मिलनसार था।',
    ],
  },
  {
    id: 'rainwash',
    drawing: 'clothes',
    fit: t => has(t, 'clothes|washing|laundry|कपड़|kapd') && has(t, 'rain|बारिश|baa?rish') && {},
    en: [
      'Washing receives second rinse, free of charge',
      'The clothes were almost dry yesterday when the sky joined in. They were very thoroughly done.',
      'The clothes line was asked how long this had gone on.',
      'It is still counting drips.',
      'Experts have felt the sleeves.',
      'Back to the beginning.',
      'Rain over the clothes line, sunshine once everything is indoors.',
      'A correction. We wrote that they needed ten more minutes.',
      'They need two more days.',
    ],
    hi: [
      'कपड़ों की दूसरी धुलाई हुई, वह भी मुफ़्त',
      'कल कपड़े लगभग सूख चुके थे कि आसमान ने भी हाथ बँटाया। काम बहुत अच्छी तरह हुआ।',
      'रस्सी से पूछा गया कि यह कब तक चला।',
      'वह बूँदें गिन रही है।',
      'विशेषज्ञों ने आस्तीनें छूकर देखीं।',
      'फिर से शुरू करना होगा।',
      'रस्सी पर बारिश। कपड़े अंदर आते ही धूप के आसार।',
      'भूल सुधार। हमने लिखा था कि दस मिनट और लगेंगे।',
      'दो दिन और लगेंगे।',
    ],
  },
  {
    id: 'drawn',
    drawing: 'other',
    fit: t =>
      has(t, 'wall|sofa|दीवार|diwar|deewar') &&
      has(t, 'crayon|drew|drawn|draw|paint(?:ed|ing) on|scribbl|sketch ?pen|lipstick|क्रेयॉन|लिपस्टिक|स्केच|पेंसिल|बना दि|चित्र|bana di') &&
      {},
    en: [
      'Wall enters the world of modern art',
      'A plain wall became a large picture yesterday. It had not been asked, but it held very still.',
      'The next wall was asked for its reaction.',
      'It is a little nervous.',
      'Experts have tried to say what the picture shows.',
      'Either a horse or a bus.',
      'Bright colours up to one metre, plain above that.',
      'A correction. We called the wall damaged.',
      'It is signed.',
    ],
    hi: [
      'दीवार ने आधुनिक कला की दुनिया में क़दम रखा',
      'कल एक सादी दीवार बड़ी तस्वीर बन गई। उससे पूछा नहीं गया था, पर वह एकदम स्थिर रही।',
      'बग़ल की दीवार से उसकी राय पूछी गई।',
      'वह थोड़ी घबराई हुई है।',
      'विशेषज्ञों ने बताने की कोशिश की कि यह क्या है।',
      'या तो घोड़ा, या बस।',
      'एक मीटर तक चटख रंग, उसके ऊपर सादगी।',
      'भूल सुधार। हमने दीवार को ख़राब बताया था।',
      'उस पर दस्तख़त भी हैं।',
    ],
  },
  {
    id: 'curd',
    drawing: 'food',
    fit: t =>
      has(t, 'curd|yogh?urt|दही|dahi') &&
      has(
        t,
        'did ?n.?t set|not set|never set|starter|जमा (?:ही )?नहीं|नहीं जमा|जमी नहीं|jama (?:hi )?nahi|nahi jama|जमाना (?:ही )?भूल|jamana (?:hi )?bh',
      ) &&
      {},
    en: [
      'Milk declines promotion to curd',
      'The milk was given a whole night to become curd. In the morning it had stayed with what it knows.',
      'The spoon was asked how it had stood up.',
      'It had not.',
      'Experts have tilted the bowl.',
      'It came to meet them.',
      'Warm and still overnight, with no setting in the morning.',
      'A correction. We wrote that curd would be served.',
      'It can be poured.',
    ],
    hi: [
      'दूध ने दही बनने का प्रस्ताव ठुकराया',
      'दूध को दही बनने के लिए पूरी रात दी गई थी। सुबह वह अपने पुराने काम पर ही था।',
      'चम्मच से पूछा गया कि वह कैसे खड़ा रहा।',
      'वह खड़ा नहीं रहा।',
      'विशेषज्ञों ने कटोरा टेढ़ा करके देखा।',
      'वह मिलने चला आया।',
      'रात भर गरमाहट और शांति, सुबह जमने के आसार नहीं।',
      'भूल सुधार। हमने लिखा था कि दही परोसा जाएगा।',
      'दही पिया जाएगा।',
    ],
  },
  {
    id: 'phonewater',
    drawing: 'phone',
    fit: t =>
      has(t, 'phone|mobile|फोन|मोबाइल') &&
      has(t, 'bucket|water|toilet|commode|sink|tub~|बाल्टी|पानी में|टॉयलेट|कमोड|balti|paani me') &&
      has(t, 'fell|dropp|fall|slipped|गिर|gir') &&
      {},
    en: [
      'Phone goes for a swim, reports no signal',
      'The phone entered the water yesterday without checking the depth. It has been resting since.',
      'The rice jar was asked how its guest was doing.',
      'It has eaten nothing.',
      'Experts have tried calling it.',
      'It is outside coverage.',
      'Bubbles at first, then calm across the whole surface.',
      'A correction. We called the phone waterproof.',
      'The case was.',
    ],
    hi: [
      'फ़ोन तैरने गया, सिग्नल नहीं मिला',
      'कल फ़ोन गहराई देखे बिना पानी में उतरा। तब से वह आराम कर रहा है।',
      'चावल के डिब्बे से उसके मेहमान का हाल पूछा गया।',
      'उसने कुछ खाया नहीं।',
      'विशेषज्ञों ने फ़ोन मिलाकर देखा।',
      'वह पहुँच से बाहर है।',
      'शुरू में बुलबुले, फिर पूरी सतह पर शांति।',
      'भूल सुधार। हमने फ़ोन को वॉटरप्रूफ़ बताया था।',
      'सिर्फ़ कवर था।',
    ],
  },
  {
    id: 'season',
    drawing: 'food',
    fit: t => {
      const d = first(COOKED, t);
      return (
        d &&
        has(
          t,
          'too (?:salty|spicy|much (?:salt|chilli|chili|mirchi))|(?:salt|mirchi|chilli) twice|(?:extra|double) salt|नमक (?:ज्यादा|तेज|दो बार)|मिर्च (?:ज्यादा|तेज)|(?:ज्यादा|दो बार) (?:नमक|मिर्च)|(?:namak|mirchi?) (?:zyada|jyada|tez|do baar)|(?:zyada|jyada) (?:namak|mirch)',
        ) && { d, drawing: d.drawing }
      );
    },
    en: [
      '{D} makes a strong statement at the table',
      'The {d} had something to say yesterday and said it at once. The rest of the meal was spent replying.',
      'The water jug was asked how busy it had been.',
      'It was refilled twice.',
      'Experts have taken a second spoon to be sure.',
      'There was no third.',
      'Hot around the table, with tears in places.',
      'A correction. We called the {d} simple.',
      'It has depth.',
    ],
    hi: [
      'खाने की मेज़ पर {d} का कड़ा बयान',
      'कल {d.o} को कुछ कहना था और उसने तुरंत कह दिया। बाक़ी समय जवाब देने में गया।',
      'पानी के जग से पूछा गया कि वह कितना व्यस्त रहा।',
      'उसे दो बार भरा गया।',
      'विशेषज्ञों ने पक्का करने को दूसरा चम्मच लिया।',
      'तीसरा किसी ने नहीं लिया।',
      'मेज़ के आसपास गरमी, कहीं कहीं आँसू।',
      'भूल सुधार। हमने {d.o} को सादा खाना बताया था।',
      'उसमें बहुत गहराई है।',
    ],
  },
  {
    id: 'nosalt',
    drawing: 'food',
    fit: t => {
      const d = first(COOKED, t);
      return (
        d &&
        has(
          t,
          'forg[oe]t (?:to (?:put|add) )?(?:the )?salt|no salt|without salt|नमक (?:डालना|मिलाना) (?:ही )?भूल|नमक (?:ही )?नहीं|namak (?:daa?lna )?(?:hi )?(?:bhu|nahi)',
        ) && { d, drawing: d.drawing }
      );
    },
    en: [
      '{D} keeps its opinions to itself',
      'The {d} came to the table yesterday looking complete. It was careful not to say anything.',
      'The salt was asked where it had been.',
      'On the shelf, dressed.',
      'Experts have searched the {d} for a flavour.',
      'They found warmth.',
      'Mild throughout, with salt arriving late from the side.',
      'A correction. We called the {d} subtle.',
      'It was hot water, mostly.',
    ],
    hi: [
      '{d.o} ने अपनी राय अपने तक रखी',
      'कल {d} पूरी तैयारी से मेज़ पर {आया|आई|आए}। स्वाद की कोई बात नहीं हुई।',
      'नमक से पूछा गया कि वह कहाँ था।',
      'डिब्बे में, तैयार बैठा था।',
      'विशेषज्ञों ने स्वाद ढूँढने की कोशिश की।',
      'गरमाहट मिली।',
      'हर तरफ़ फीकापन, किनारे से नमक के देर से आने के आसार।',
      'भूल सुधार। हमने स्वाद को हल्का बताया था।',
      'वह छुट्टी पर था।',
    ],
  },
  {
    id: 'nowater',
    drawing: 'bathroom',
    fit: t =>
      has(t, 'water|पानी|paani|pani~') &&
      has(t, 'did ?n.?t come|did not come|no water|not come today|आया (?:ही )?नहीं|नहीं आया|aaya (?:hi )?nahi|nahi aaya') &&
      has(t, 'today|yesterday|morning|fill|आज|कल|सुबह|भर|aaj|kal~|subah|bhar') &&
      {},
    en: [
      'Water takes the day off, buckets report for work',
      'The water did not come yesterday. The tap opened on time and did its part.',
      'The bucket was asked how it was spending the day.',
      'Looking up.',
      'Experts turned the tap to see what would happen.',
      'It cleared its throat.',
      'Dry in the bathroom, with sudden loud air in the pipes.',
      'A correction. We called it a bath.',
      'It was one mug.',
    ],
    hi: [
      'पानी छुट्टी पर, बाल्टियाँ काम पर पहुँचीं',
      'कल पानी नहीं आया। नल समय पर खुला और उसने अपना काम किया।',
      'बाल्टी से पूछा गया कि दिन कैसे कट रहा है।',
      'ऊपर देखते हुए।',
      'विशेषज्ञों ने नल घुमाकर देखा।',
      'उसने गला साफ़ किया।',
      'बाथरूम में सूखा, पाइपों में अचानक तेज़ हवा।',
      'भूल सुधार। हमने इसे नहाना कहा था।',
      'वह एक मग था।',
    ],
  },
  {
    id: 'iron',
    drawing: 'clothes',
    fit: t =>
      has(t, 'ironing|ironed|iron (?:left|burn|was)|the iron|iron~|प्रेस कर|इस्त्री|इस्तरी|press kar|istri') &&
      has(t, `mark|${BURNT}`) &&
      !has(t, 'meeting|ऑफिस की प्रेस') &&
      {},
    en: [
      'Iron signs its work',
      'The iron was asked to visit every part of the cloth yesterday. It liked one part and stayed.',
      'The ironing board was asked when it noticed.',
      'It smelt toast.',
      'Experts have measured the mark.',
      'Exactly one iron long.',
      'Hot and flat, with one brown patch that will not move.',
      'A correction. We wrote that all the creases were gone.',
      'So is some cloth.',
    ],
    hi: [
      'प्रेस ने अपने काम पर दस्तख़त किए',
      'कल प्रेस को पूरे कपड़े पर घूमना था। उसे एक जगह पसंद आ गई और वह वहीं रुक गई।',
      'मेज़ से पूछा गया कि उसे कब पता चला।',
      'टोस्ट की ख़ुशबू आई थी।',
      'विशेषज्ञों ने निशान को नापा।',
      'पूरी एक प्रेस जितना।',
      'गरम और सपाट, बीच में एक भूरा धब्बा जो हटेगा नहीं।',
      'भूल सुधार। हमने लिखा था कि सारी सिलवटें चली गईं।',
      'थोड़ा कपड़ा भी गया।',
    ],
  },
  {
    id: 'curdled',
    drawing: 'drink',
    fit: t => has(t, 'milk|दूध|doodh|dudh') && has(t, 'curdled|went bad|gone bad|spoil|split~|sour|फट|खराब|phat|fat ga|kharab') && {},
    en: [
      'Milk separates after long relationship with itself',
      'The milk woke yesterday in two parts. Both say it had been coming.',
      'The tea leaves, who were waiting, were informed.',
      'They have made other plans.',
      'Experts have asked the milk to try again.',
      'It says it is paneer now.',
      'Lumps in the morning, with black tea spreading by breakfast.',
      'A correction. We called the milk spoilt.',
      'It has a new career.',
    ],
    hi: [
      'दूध ने अपने आप से अलग होने का फ़ैसला किया',
      'कल सुबह दूध दो हिस्सों में मिला। दोनों का कहना है कि यह होना ही था।',
      'इंतज़ार कर रही चायपत्ती को ख़बर दी गई।',
      'उसने दूसरा इंतज़ाम कर लिया।',
      'विशेषज्ञों ने दूध से एक मौक़ा और माँगा।',
      'वह ख़ुद को पनीर बता रहा है।',
      'सुबह थक्के, नाश्ते तक काली चाय फैलने के आसार।',
      'भूल सुधार। हमने दूध को ख़राब बताया था।',
      'उसे नया काम मिल गया।',
    ],
  },
  {
    id: 'boiled',
    drawing: 'cooker',
    fit: t => {
      const d = first(COOKED, t);
      return d && has(t, BOILED) && { d, drawing: d.drawing };
    },
    en: [
      '{D} leaves pan to see the rest of the stove',
      'The {d} rose yesterday, as it had been asked to. It then kept going.',
      'The lid, which was lying close by, was questioned.',
      'It had not been invited.',
      'Experts have measured how much {d} stayed in the pan.',
      'One spoon, very calm.',
      '{D} rising fast, then spreading over the whole stove.',
      'A correction. We called it a spill.',
      'It was a departure.',
    ],
    hi: [
      '{d} बर्तन छोड़कर चूल्हा देखने {निकला|निकली|निकले}',
      'कल {d.o} को गरम होने को कहा गया था। {d} गरम {हुआ|हुई|हुए}, और फिर {रुका|रुकी|रुके} नहीं।',
      'पास में पड़े ढक्कन से बयान लिया गया।',
      'उसे बुलाया ही नहीं गया।',
      'विशेषज्ञों ने नापा कि बर्तन में कितना बचा।',
      'एक चम्मच। बिलकुल शांत।',
      '{d} तेज़ी से ऊपर, फिर पूरे चूल्हे पर फैलाव।',
      'भूल सुधार। हमने इसे गिरना कहा था।',
      'वह रवानगी थी।',
    ],
  },
  {
    id: 'burnt',
    drawing: 'cooker',
    fit: t => {
      const d = first(COOKED, t);
      return (
        d && has(t, BURNT) && !has(t, 'burn(?:t|ed)? (?:my|his|her) (?:hand|finger|tongue|arm)|हाथ जल|उंगली जल|जीभ जल') && { d, drawing: d.drawing }
      );
    },
    en: [
      '{D} finishes cooking, then carries on',
      'The {d} reached exactly the right colour yesterday. It then reached several others.',
      'The smoke was asked where it was going.',
      'Everywhere, in time.',
      'Experts scraped off the burnt part to look at the rest.',
      'There was no rest.',
      'Smoke over the kitchen, reaching the neighbours by evening.',
      'A correction. We described the {d} as golden.',
      'It was charcoal.',
    ],
    hi: [
      '{d} {पका|पकी|पके}, और फिर {पकता गया|पकती गई|पकते गए}',
      'कल {d.o} का रंग एकदम सही आ गया था। उसके बाद कई और रंग आए।',
      'धुएँ से पूछा गया कि वह कहाँ जा रहा है।',
      'धीरे धीरे, हर जगह।',
      'विशेषज्ञों ने जला हिस्सा हटाकर बाक़ी देखना चाहा।',
      'बाक़ी कुछ था नहीं।',
      'रसोई पर धुआँ, शाम तक पड़ोस में पहुँचने के आसार।',
      'भूल सुधार। हमने {d.o} का रंग सुनहरा बताया था।',
      'वह कोयला था।',
    ],
  },
  {
    id: 'tap',
    drawing: 'bathroom',
    fit: t => {
      const tank = has(t, '(?:water )?tank~|pump~|motor~|टंकी|टैंक|मोटर|tanki|पंप');
      if (!tank && !has(t, '(?:bathroom |kitchen )?tap~|नल~|nal~|faucet')) return null;
      if (!has(t, 'running|overflow|flood|open~|left|turn(?:ed)? off|switch(?:ed)? off|on~|बह|भर|खुला|बंद करना|chalu|khula|beh|band karna|bhar ga'))
        return null;
      return { src: tank ? { en: { is: 'tank' }, hi: { is: 'टंकी' } } : { en: { is: 'tap' }, hi: { is: 'नल' } } };
    },
    en: [
      'Water works a full shift without supervision',
      'The water came yesterday and received no order to stop. It was very thorough.',
      'The bucket was asked when it first noticed.',
      'When it began to float.',
      'Experts have tested the area for moisture.',
      'There was some.',
      'Heavy water from the {src}, gathering in low places.',
      'A correction. We called it a small leak.',
      'It had waves.',
    ],
    hi: [
      'पानी ने बिना निगरानी के पूरी ड्यूटी की',
      'कल पानी आया और उसे रुकने का आदेश नहीं मिला। उसने काम पूरी लगन से किया।',
      'बाल्टी से पूछा गया कि उसे कब पता चला।',
      'जब वह तैरने लगी।',
      'विशेषज्ञों ने इलाक़े की नमी जाँची।',
      'थोड़ी नमी मिली।',
      '{src} से भारी पानी, निचले इलाक़ों में भराव।',
      'भूल सुधार। हमने इसे हल्का रिसाव कहा था।',
      'उसमें लहरें थीं।',
    ],
  },
  {
    id: 'lefton',
    drawing: 'other',
    fit: t => {
      const d = first(POWERED, t);
      return (
        d &&
        !has(t, UNSET) &&
        has(
          t,
          'left (?:the |it |all )?[\\w ]{0,14}on~|(?:was|were|stayed|been|kept) (?:left )?on~|forgot to (?:turn|switch) (?:it )?off|on all|चालू|चलता|चलती|जलती|जलता|ऑन|खुला|बंद करना|chalu|chalta|on chhod|on reh|on kiya',
        ) && { d, drawing: d.drawing }
      );
    },
    en: [
      '{D} on long duty, nothing to report',
      'The {d} stayed on yesterday with nothing to do. {It|They} did it very well.',
      'The switch was asked why it had not stepped in.',
      'Not its department.',
      'Experts have worked out who gained from this.',
      'The electricity bill.',
      'Continuous {d}, turning into a heavy bill by month end.',
      'A correction. We wrote that the {d} {was|were} off.',
      'Please check yours.',
    ],
    hi: [
      '{d} लंबी ड्यूटी पर, काम कोई नहीं',
      'कल {d} बिना किसी काम के चालू {रहा|रही|रहे}। यह काम भी पूरी लगन से हुआ।',
      'स्विच से पूछा गया कि उसने दख़ल क्यों नहीं दिया।',
      'यह उसका विभाग नहीं।',
      'विशेषज्ञों ने पता लगाया कि फ़ायदा किसे हुआ।',
      'बिजली के बिल को।',
      'लगातार {d}, महीने के अंत तक भारी बिल।',
      'भूल सुधार। हमने लिखा था कि {d} बंद है।',
      'अपना भी देख लीजिए।',
    ],
  },
  {
    id: 'bus',
    drawing: 'vehicle',
    fit: t => {
      const v = first(RIDES, t);
      return (
        v &&
        has(
          t,
          'wrong (?:bus|train|metro|platform|direction|line)|opposite|other direction|गलत (?:बस|ट्रेन|मेट्रो)|उल्टी दिशा|दूसरी (?:बस|ट्रेन|मेट्रो)|galat (?:bus|train|metro)|missed (?:my|the|our) stop|past my stop|स्टॉप निकल|आगे निकल',
        ) && { v }
      );
    },
    en: [
      '{V} runs on time to somewhere else',
      'The {v} did everything right yesterday. It was simply going to another place.',
      'An empty seat by the window was questioned.',
      'It was glad of company.',
      'Experts have compared the route with the plan.',
      'Both had a beginning.',
      'Unfamiliar stops ahead, growing stranger with distance.',
      'A correction. We called it the wrong {v}.',
      'It was quite sure.',
    ],
    hi: [
      '{v} समय पर पहुँची, कहीं और',
      'कल {v} ने सब कुछ सही किया। उसे सिर्फ़ किसी और जगह जाना था।',
      'खिड़की के पास की ख़ाली सीट से बात की गई।',
      'उसे साथ अच्छा लगा।',
      'विशेषज्ञों ने रास्ते को योजना से मिलाया।',
      'शुरुआत दोनों की हुई थी।',
      'आगे अनजान स्टॉप, दूरी के साथ और अनजान।',
      'भूल सुधार। हमने इसे ग़लत {v} कहा था।',
      'उसे पूरा यक़ीन था।',
    ],
  },
  {
    id: 'day',
    drawing: 'clock',
    fit: t =>
      has(t, 'office|work~|ऑफिस|दफ्तर|daftar') &&
      has(t, 'sunday|holiday|day off|रविवार|इतवार|छुट्टी|itwar|raviwar|chh?utt?i') &&
      has(t, 'went|reached|turned up|showed up|got to|पहुंच|चला ग|चली ग|pahu?n?ch|chala ga') &&
      {},
    en: [
      'Building found on holiday, chairs well rested',
      'A building was visited yesterday on its day off. It had not dressed for the occasion.',
      'The calendar was asked why it had not spoken up.',
      'It is printed in red.',
      'Experts have looked at the traffic that morning.',
      'Suspiciously good.',
      'Empty roads, leading to an empty building.',
      'A correction. We called it arriving early.',
      'It was a day early.',
    ],
    hi: [
      'दफ़्तर छुट्टी पर मिला, कुर्सियाँ आराम में',
      'कल दफ़्तर से उसकी छुट्टी के दिन मुलाक़ात हुई। वह तैयार नहीं था।',
      'कैलेंडर से पूछा गया कि उसने बताया क्यों नहीं।',
      'लाल रंग में लिखा था।',
      'विशेषज्ञों ने उस सुबह का ट्रैफ़िक देखा।',
      'शक करने लायक़ अच्छा।',
      'ख़ाली सड़कें, आगे ख़ाली इमारत।',
      'भूल सुधार। हमने इसे जल्दी पहुँचना कहा था।',
      'एक दिन जल्दी।',
    ],
  },
  {
    id: 'message',
    drawing: 'phone',
    fit: t =>
      has(t, 'sent|send|texted|forwarded|messaged|भेज|फॉरवर्ड|bhej') &&
      has(
        t,
        'message|text|photo|picture|selfie|voice note|good (?:night|morning)|love you|baby~|darling|email|e-mail|whatsapp|group|मैसेज|संदेश|फोटो|ग्रुप|msg',
      ) &&
      has(t, 'wrong|by mistake|accident|landlord|boss~|teacher|office group|instead of|गलत|गलती|बॉस|की जगह|galat|galti') &&
      !first(PETS, t) &&
      {},
    en: [
      'Message takes a wrong turn, is read at once',
      'A message left the phone yesterday and arrived at the wrong place. It was perfectly spelt.',
      'The two blue ticks were asked for a comment.',
      'They had already seen it.',
      'Experts are studying the silence that followed.',
      'It is still typing.',
      'Blue ticks by afternoon, followed by a long dry spell.',
      'A correction. We called the message private.',
      'It is now well known.',
    ],
    hi: [
      'संदेश ग़लत मोड़ से गया, तुरंत पढ़ा गया',
      'कल एक संदेश फ़ोन से निकलकर ग़लत जगह पहुँचा। उसका पता एकदम साफ़ लिखा था।',
      'दोनों नीली टिक से टिप्पणी माँगी गई।',
      'वे पहले ही देख चुकी थीं।',
      'विशेषज्ञ उसके बाद की ख़ामोशी को समझ रहे हैं।',
      'वह अब भी टाइप कर रही है।',
      'दोपहर तक नीली टिक, उसके बाद लंबा सूखा।',
      'भूल सुधार। हमने संदेश को निजी बताया था।',
      'अब सबको पता है।',
    ],
  },
  {
    id: 'delivery',
    drawing: 'food',
    fit: t => {
      const i = first(ORDERED, t);
      return (
        i &&
        has(t, DELIVERED) &&
        has(
          t,
          'neighbou?r|next door|flat (?:below|above|upstairs|downstairs|opposite)|wrong (?:house|flat|address|door)|someone else|पड़ोस|दूसरे (?:घर|फ्लैट)|गलत पते|पडोस|pados',
        ) && { i, drawing: i.drawing }
      );
    },
    en: [
      '{I} pays a short visit to another home',
      'The {i} arrived on time yesterday, at another door. It was received warmly.',
      'The doormat was asked who had come.',
      'Steps. Then fewer steps.',
      'Experts have traced the route it took.',
      'It was very nearly here.',
      '{I} in the area, moving away from this door.',
      'A correction. We wrote that there was no delivery.',
      'There was. Not here.',
    ],
    hi: [
      '{i} किसी और घर {पहुँचा|पहुँची|पहुँचे}, अच्छा स्वागत',
      'कल {i} समय पर {पहुँचा|पहुँची|पहुँचे}, पर किसी और दरवाज़े पर। वहाँ बहुत अपनापन मिला।',
      'पायदान से पूछा गया कि कौन आया था।',
      'क़दम आए, और मुड़ गए।',
      'विशेषज्ञों ने पूरा रास्ता नापा।',
      'यहाँ से बहुत पास था।',
      '{i} आसपास, पर इस दरवाज़े से दूर जाने के आसार।',
      'भूल सुधार। हमने लिखा था कि डिलीवरी नहीं हुई।',
      'हुई। यहाँ नहीं।',
    ],
  },
  {
    id: 'pet',
    drawing: 'other',
    fit: t => {
      const p = first(PETS, t);
      return (
        p &&
        !has(t, 'neighbou?r|next door|street|पड़ोस|गली|पडोस|pados|gali') &&
        has(
          t,
          'ate~|eaten|chew|bit~|drank|slept|sat~|walked (?:on|over|across)|stole|knocked|took~|licked|खा ग|पी ग|चबा|सो ग|बैठ|ले ग|चाट|गिरा|kha ga|pee ga|pi ga|so ga|baith|chaba',
        ) && { p }
      );
    },
    en: [
      '{P} completes inspection, files no report',
      'The {p} took charge of the matter yesterday. No paperwork was left behind.',
      'The {p} was asked to explain.',
      'It looked at the wall.',
      'Experts searched the scene for regret.',
      'None was found.',
      'Scattered hair over the area, heavy at times.',
      'A correction. We wrote that the {p} lives with us.',
      'We live with the {p}.',
    ],
    hi: [
      '{p.o} ने मुआयना पूरा किया, रिपोर्ट नहीं दी',
      'कल पूरा मामला {p.o} ने अपने हाथ में लिया। पीछे कोई काग़ज़ नहीं छोड़ा गया।',
      '{p.o} से सफ़ाई माँगी गई।',
      'वह दीवार देखने {लगा|लगी|लगे}।',
      'विशेषज्ञों ने मौक़े पर पछतावा ढूँढा।',
      'कहीं नहीं मिला।',
      'पूरे इलाक़े में बिखरे बाल, कहीं कहीं भारी।',
      'भूल सुधार। हमने लिखा था कि {p} हमारे घर {रहता|रहती|रहते} है।',
      'घर उसी का है।',
    ],
  },
  {
    id: 'power',
    drawing: 'other',
    fit: t =>
      has(
        t,
        '(?:power|electricity|current|light) (?:went|cut|failed|was cut|is gone)|power ?cut|बिजली (?:चली|गुल|कट)|लाइट (?:चली|गुल)|बत्ती (?:चली|गुल)|bijli (?:chali|gul)|li(?:ght|te) (?:chali|gul)',
      ) && {},
    en: [
      'Electricity steps out at an important moment',
      'The electricity left yesterday without saying when it would return. The whole house stopped to think.',
      'The candle was asked whether it was ready.',
      'It asked for a match.',
      'Experts have looked closely into the darkness.',
      'Nothing could be seen.',
      'Dark indoors. Light returning one minute after it is needed.',
      'A correction. We wrote that the power was back.',
      'It was a passing car.',
    ],
    hi: [
      'बिजली अहम मौक़े पर बाहर निकली',
      'कल बिजली लौटने का समय बताए बिना चली गई। पूरा घर रुककर सोचने लगा।',
      'मोमबत्ती से पूछा गया कि वह तैयार है या नहीं।',
      'उसने माचिस माँगी।',
      'विशेषज्ञों ने अँधेरे को बहुत ग़ौर से देखा।',
      'कुछ दिखाई नहीं दिया।',
      'घर में अँधेरा। ज़रूरत निकल जाने के एक मिनट बाद रोशनी।',
      'भूल सुधार। हमने लिखा था कि बिजली आ गई।',
      'किसी गाड़ी की रोशनी थी।',
    ],
  },
  {
    id: 'guests',
    drawing: 'door',
    fit: t =>
      has(t, 'guests?~|in-?laws|relatives|visitors|aunt|मेहमान|रिश्तेदार|ससुराल|mehma?an|rishtedar') &&
      has(
        t,
        'early|without (?:telling|warning|calling)|unannounced|suddenly|turned up|showed up|dropped in|surprise|before time|बिना बताए|अचानक|जल्दी|पहले|bina bataye|achanak|jaldi',
      ) &&
      {},
    en: [
      'Doorbell speaks without warning',
      'The doorbell rang yesterday before the house was ready. The house did what it could.',
      'The sofa was asked about the pile of clothes on it.',
      'That is now a cushion.',
      'Experts have looked for the good cups.',
      'Still in their box.',
      'Sudden visitors, with heavy smiling until late.',
      'A correction. We said the house is not usually like this.',
      'It is.',
    ],
    hi: [
      'दरवाज़े की घंटी बिना चेतावनी के बोली',
      'कल घंटी घर के तैयार होने से पहले बजी। घर से जो हो सका, उसने किया।',
      'सोफ़े से उस पर पड़े कपड़ों के बारे में पूछा गया।',
      'वह अब तकिया है।',
      'विशेषज्ञों ने अच्छे वाले कप ढूँढे।',
      'अब भी डिब्बे में हैं।',
      'अचानक मेहमान, देर तक भारी मुस्कान।',
      'भूल सुधार। हमने कहा था कि घर रोज़ ऐसा नहीं रहता।',
      'रहता है।',
    ],
  },
  {
    id: 'shopping',
    drawing: 'bag',
    fit: t => {
      const i = first(SHOPPED, t);
      return (
        i &&
        has(t, 'buy|shop|market|store|grocer|लेने|लाने|बाजार|दुकान|खरीद|lene|laane|bazaa?r|kharid') &&
        has(t, `except|everything but|without the|${FORGOT}|छोड़कर|के सिवा|के अलावा|chhod ?kar|chhod ke`) && { i, drawing: i.drawing }
      );
    },
    en: [
      '{I} {stays|stay} at the shop, {sends|send} others instead',
      'The shopping came home yesterday without the {i}. The {i} {was|were} the reason for the trip.',
      'The empty place on the shelf was questioned.',
      'It changed the subject.',
      'Experts have unpacked the bag.',
      'Mostly biscuits.',
      'Bags heavy, with no {i} expected before the next trip.',
      'A correction. We called the trip a success.',
      'The walk was nice.',
    ],
    hi: [
      '{i} दुकान पर ही {रुका|रुकी|रुके}, बाक़ी सब घर आया',
      'कल बाज़ार से थैला {i.o} के बिना लौटा। बाज़ार जाने की वजह {i} ही {था|थी|थे}।',
      'ख़ाली जगह से पूछा गया कि वह किसके लिए रखी थी।',
      'उसने बात बदल दी।',
      'विशेषज्ञों ने थैला खोलकर देखा।',
      'ज़्यादातर बिस्कुट।',
      'थैला भारी। अगले चक्कर से पहले {i.o} के आसार नहीं।',
      'भूल सुधार। हमने इस चक्कर को सफल बताया था।',
      'टहलना अच्छा रहा।',
    ],
  },
  {
    id: 'why',
    drawing: 'door',
    fit: t => {
      const room = first(ROOMS, t);
      return (
        room &&
        has(t, FORGOT) &&
        has(t, 'why|what for|what i (?:came|went|wanted|needed)|क्यों|किसलिए|किस लिए|क्या (?:लेने|करने)|kyo?u?n|kya lene') && {
          room,
          drawing: room.drawing,
        }
      );
    },
    en: [
      '{Room} visited briefly, purpose not known',
      'The {room} was entered yesterday with great confidence. Nothing further happened.',
      'The light switch was asked what the visit was about.',
      'On. Then off.',
      'Experts went back to where the idea began.',
      'It was on the sofa.',
      'Brief standing in the {room}, clearing without result.',
      'A correction. We called it an errand.',
      'It was a walk.',
    ],
    hi: [
      '{room.o} का दौरा पूरा, मक़सद का पता नहीं',
      'कल {room.o} में पूरे आत्मविश्वास से प्रवेश हुआ। उसके बाद कुछ नहीं हुआ।',
      'स्विच से पूछा गया कि दौरा किस बारे में था।',
      'जला। फिर बुझा।',
      'विशेषज्ञ वहाँ लौटे जहाँ से ख़याल चला था।',
      'वह सोफ़े पर मिला।',
      '{room.o} में कुछ देर ठहराव, फिर बिना नतीजे के सफ़ाई।',
      'भूल सुधार। हमने इसे ज़रूरी काम बताया था।',
      'वह टहलना था।',
    ],
  },
  {
    id: 'broke',
    drawing: 'other',
    fit: t => {
      const c = first(VESSELS, t);
      return c && has(t, BROKE) && { c, drawing: c.drawing };
    },
    en: [
      '{C} retires in several directions',
      'The {c} ended a long career yesterday. It had begun the day in one piece.',
      'The rest of the cupboard was told the news.',
      'It moved back a little.',
      'Experts have counted the pieces.',
      'One is under the fridge.',
      'Scattered pieces near the floor. Slippers advised.',
      'A correction. We wrote that the {c} could be repaired.',
      'It can be swept.',
    ],
    hi: [
      '{c} कई दिशाओं में सेवानिवृत्त',
      'कल {c} का लंबा कार्यकाल पूरा हुआ। दिन की शुरुआत उसने एक टुकड़े में की थी।',
      'अलमारी के बाक़ी बर्तनों को ख़बर दी गई।',
      'वे थोड़ा पीछे हट गए।',
      'विशेषज्ञों ने टुकड़े गिने।',
      'एक फ्रिज के नीचे है।',
      'फ़र्श पर बिखरे टुकड़े। चप्पल पहनने की सलाह।',
      'भूल सुधार। हमने लिखा था कि {c} जुड़ {जाएगा|जाएगी|जाएँगे}।',
      'झाड़ू लग चुकी है।',
    ],
  },
  {
    id: 'spill',
    drawing: 'other',
    fit: t => {
      const d = first(SPILLS, t),
        on = first(UNDER, t);
      return d && on && has(t, FELL) && { d, on, drawing: d.drawing };
    },
    en: [
      '{D} expands into new territory',
      'The {d} left its place yesterday without notice. It now holds most of the {on}.',
      'The {on} was asked how it was taking this.',
      'It has absorbed a lot.',
      'Experts dabbed at it with a napkin.',
      'The napkin has joined it.',
      '{D} spreading in all directions, sticky by evening.',
      'A correction. We called it a small spill.',
      'It has a coastline.',
    ],
    hi: [
      '{d.o} का नए इलाक़े में विस्तार',
      'कल {d} बिना सूचना दिए अपनी जगह से {निकला|निकली|निकले}। अब {on.o} के बड़े हिस्से पर क़ब्ज़ा है।',
      '{on.o} से पूछा गया कि वहाँ क्या हाल है।',
      'सब अंदर रख लिया है।',
      'विशेषज्ञों ने नैपकिन लगाकर देखा।',
      'नैपकिन भी उधर मिल गया।',
      '{d} चारों ओर, शाम तक चिपचिपाहट के आसार।',
      'भूल सुधार। हमने इसे ज़रा सा कहा था।',
      'उसका अपना नक़्शा है।',
    ],
  },
  {
    id: 'password',
    drawing: 'laptop',
    fit: t => has(t, 'password|passcode|पासवर्ड|paasword') && has(t, `${FORGOT}|wrong|lock|reset|गलत|galat`) && {},
    en: [
      'Password keeps secret from everyone',
      'A password did its job yesterday without a single exception. No one at all was let in.',
      'The keyboard was asked what had been typed.',
      'Mostly hope.',
      'Experts have measured how strong the password is.',
      'Too strong.',
      'Several attempts in a row, with a short wait of thirty seconds.',
      'A correction. We called the password easy to remember.',
      'It was easy to choose.',
    ],
    hi: [
      'पासवर्ड ने राज़ सबसे छिपाकर रखा',
      'कल एक पासवर्ड ने अपना काम बिना किसी अपवाद के किया। अंदर कोई नहीं जा सका।',
      'कीबोर्ड से पूछा गया कि क्या क्या टाइप हुआ।',
      'ज़्यादातर उम्मीद।',
      'विशेषज्ञों ने पासवर्ड की मज़बूती जाँची।',
      'ज़रूरत से ज़्यादा मज़बूत।',
      'एक के बाद एक कोशिशें, बीच में तीस सेकंड का इंतज़ार।',
      'भूल सुधार। हमने लिखा था कि पासवर्ड याद रखना आसान है।',
      'रखना आसान था।',
    ],
  },
  {
    id: 'leftbehind',
    drawing: 'bag',
    fit: t => {
      const thing = first([...OBJECTS, ...CARRIED], t),
        ride = first([...RIDES, ...HIRED], t);
      return (
        thing &&
        ride &&
        has(t, 'left|forg[oe]t|छोड़ आ|छोड़ दि|छूट|रह ग|भूल|chhod aa|chhoo?t|reh ga|bhool|bhul') &&
        !has(t, 'left (?:turn|side)|रंग') && { thing, ride, drawing: thing.drawing }
      );
    },
    en: [
      '{Thing} {continues|continue} journey alone by {ride}',
      'The {thing} stayed in the {ride} yesterday when the journey ended. {It was|They were} not ready to stop.',
      'The seat was asked about its new passenger.',
      'Very quiet. No calls.',
      'Experts have worked out the fare.',
      '{It|They} travelled free.',
      '{Thing} moving across the city, clearing this area by evening.',
      'A correction. We called the {thing} lost.',
      '{It is|They are} touring.',
    ],
    hi: [
      '{thing} ने {ride.o} में अकेले सफ़र जारी रखा',
      'कल सफ़र ख़त्म हुआ, पर {thing} {ride.o} में ही {रहा|रही|रहे}। अभी रुकने का मन नहीं था।',
      'सीट से उसकी नई सवारी के बारे में पूछा गया।',
      'शांत है। फ़ोन नहीं आते।',
      'विशेषज्ञों ने किराया जोड़ा।',
      'सफ़र मुफ़्त रहा।',
      '{thing} शहर में घूमने के आसार, शाम तक इस इलाक़े से दूर।',
      'भूल सुधार। हमने {thing.o} को खोया हुआ बताया था।',
      '{वह|वह|वे} सैर पर {है|है|हैं}।',
    ],
  },
  {
    id: 'wild',
    drawing: 'other',
    fit: t => {
      const p = first(WILD, t);
      return (
        p &&
        has(
          t,
          'took|stole|ate~|sat~|came|entered|got inside|got in~|inside|laid|flew|broke|ran|on the|आया|आ ग|ले ग|खा ग|बैठ|घुस|उठा|aaya|aa ga|le ga|kha ga|ghus',
        ) && { p }
      );
    },
    en: [
      '{P} makes official visit, leaves satisfied',
      'A {p} called at the house yesterday without an appointment. It behaved as if the house were its own.',
      'The curtain was asked how it had got in.',
      'With confidence.',
      'Experts have studied how it looked at us.',
      'It was not impressed.',
      'Clear skies over the balcony. A second visit is likely.',
      'A correction. We called the {p} a guest.',
      'We were the guests.',
    ],
    hi: [
      '{p.o} का सरकारी दौरा, संतुष्ट होकर लौटे मेहमान',
      'कल घर में {p} बिना अपॉइंटमेंट {आया|आई|आए}। हाव भाव ऐसे थे जैसे घर अपना हो।',
      'परदे से पूछा गया कि अंदर आना कैसे हुआ।',
      'पूरे आत्मविश्वास से।',
      'विशेषज्ञों ने उसकी नज़र का अध्ययन किया।',
      'वह प्रभावित नहीं {था|थी|थे}।',
      'बालकनी पर आसमान साफ़। दूसरे दौरे के आसार।',
      'भूल सुधार। हमने {p.o} को मेहमान बताया था।',
      'मेहमान हम थे।',
    ],
  },
  {
    id: 'fridgeopen',
    drawing: 'fridge',
    fit: t =>
      has(t, 'fridge|freezer|refrigerator|फ्रिज|फ्रीजर') &&
      has(t, 'left (?:slightly |half )?open|was open|stayed open|not closed|did ?n.?t close|forg[oe]t to close|खुला|बंद करना भूल|khula|melted|पिघल') &&
      {},
    en: [
      'Fridge opens to the public overnight',
      'The fridge door was open for hours yesterday. The fridge tried to cool the whole house.',
      'The ice cream was asked to describe its condition.',
      'Flexible.',
      'Experts have taken the temperature of the kitchen.',
      'Slightly nicer.',
      'Cool air across the floor, with thawing in all compartments.',
      'A correction. We wrote that the light goes off when it is shut.',
      'We may never know.',
    ],
    hi: [
      'फ्रिज आम जनता के लिए खुला रहा',
      'कल फ्रिज का दरवाज़ा घंटों खुला रहा। फ्रिज ने पूरे घर को ठंडा करने की कोशिश की।',
      'आइसक्रीम से उसकी हालत पूछी गई।',
      'थोड़ी नरम पड़ी है।',
      'विशेषज्ञों ने रसोई का तापमान लिया।',
      'पहले से अच्छा है।',
      'फ़र्श पर ठंडी हवा, सभी ख़ानों में पिघलने के आसार।',
      'भूल सुधार। हमने लिखा था कि बंद होने पर बत्ती बुझती है।',
      'अब तक पता नहीं।',
    ],
  },
  {
    id: 'mixer',
    drawing: 'other',
    fit: t =>
      has(t, 'mixie?|mixer|grinder|blender|मिक्सी|मिक्सर|ग्राइंडर|miksi') &&
      has(t, 'lid|open|ceiling|wall|everywhere|splash|ढक्कन|छत|दीवार|फैल|dhakkan|chhat|diwar') &&
      {},
    en: [
      'Mixer shares its work with the whole kitchen',
      'The mixer was switched on yesterday with its lid in two minds. The contents took the opportunity.',
      'The ceiling was asked for its opinion.',
      'Needs a little salt.',
      'Experts have measured how far it went.',
      'As far as possible.',
      'Showers across the kitchen, drying on the ceiling by evening.',
      'A correction. We wrote that the lid was closed.',
      'It was nearby.',
    ],
    hi: [
      'मिक्सी ने अपना काम पूरी रसोई से बाँटा',
      'कल मिक्सी चली तो ढक्कन पक्का नहीं था। अंदर की चीज़ों ने मौक़े का फ़ायदा उठाया।',
      'छत से उसकी राय पूछी गई।',
      'नमक थोड़ा कम है।',
      'विशेषज्ञों ने नापा कि बात कहाँ तक पहुँची।',
      'जहाँ तक पहुँच सकती थी।',
      'पूरी रसोई में बौछारें, शाम तक छत पर सूखने के आसार।',
      'भूल सुधार। हमने लिखा था कि ढक्कन बंद था।',
      'वह पास में था।',
    ],
  },
  {
    id: 'camera',
    drawing: 'laptop',
    fit: t =>
      has(t, 'camera|कैमरा|कैमरे') &&
      has(t, 'meeting|call~|zoom|class|मीटिंग|कॉल|क्लास') &&
      has(t, '(?:was |still |left )on~|ऑन|चालू|khula|on (?:tha|reh)') &&
      {},
    en: [
      'Camera attends meeting with full attention',
      'The camera stayed on yesterday and missed nothing. Its report has already reached everybody.',
      'The green light was asked why it had not warned us.',
      'It was on all along.',
      'Experts have watched the full recording.',
      'Twice.',
      'High visibility all through the meeting.',
      'A correction. We wrote that nobody was looking.',
      'It was the best part.',
    ],
    hi: [
      'कैमरे ने मीटिंग में पूरे ध्यान से हिस्सा लिया',
      'कल कैमरा चालू रहा और उससे कुछ नहीं छूटा। उसकी रिपोर्ट सब तक पहुँच चुकी है।',
      'हरी बत्ती से पूछा गया कि उसने बताया क्यों नहीं।',
      'वह शुरू से जल रही थी।',
      'विशेषज्ञों ने पूरी रिकॉर्डिंग देखी।',
      'दो बार।',
      'पूरी मीटिंग में सब कुछ साफ़ दिखाई देने के आसार।',
      'भूल सुधार। हमने लिखा था कि किसी का ध्यान नहीं गया।',
      'वही सबसे अच्छा हिस्सा था।',
    ],
  },
  {
    id: 'wrongpay',
    drawing: 'phone',
    fit: t =>
      has(t, 'recharge|paid|bill~|gpay|upi~|transfer|रिचार्ज|पैसे भेज|भुगतान|recharj') &&
      has(t, "wrong|by mistake|last year|someone else|neighbou?r's|गलत|गलती|किसी और|galat|galti|kisi aur") &&
      {},
    en: [
      'Payment completes journey, meets a stranger',
      'A payment left yesterday and arrived safely. The address was the only part still under discussion.',
      'The phone was asked whether it had checked.',
      'It had said successful.',
      'Experts have looked for a thank-you.',
      'The search goes on.',
      'Unexpected good news for one number, passing by evening.',
      'A correction. We called it a mistake.',
      'It was a gift.',
    ],
    hi: [
      'भुगतान ने सफ़र पूरा किया, अजनबी से मिला',
      'कल एक भुगतान यहाँ से निकला और सही सलामत पहुँचा। बात सिर्फ़ पते पर अटकी है।',
      'फ़ोन से पूछा गया कि उसने जाँचा था या नहीं।',
      'उसने सफल लिखा था।',
      'विशेषज्ञों ने शुक्रिया ढूँढने की कोशिश की।',
      'तलाश अब भी जारी है।',
      'एक नंबर पर अचानक ख़ुशख़बरी, शाम तक गुज़र जाने के आसार।',
      'भूल सुधार। हमने इसे ग़लती कहा था।',
      'वह तोहफ़ा था।',
    ],
  },
  {
    id: 'wrongitem',
    drawing: 'bag',
    fit: t =>
      has(t, 'ordered|online|ऑनलाइन|मंगा|मंगवा|manga|order ki') &&
      has(t, 'wrong|got~|came|size|both|two left|instead|different|गलत|साइज|दोनों|आ ग|निकल|की जगह|galat|nikl') &&
      !has(t, 'neighbou?r|पड़ोस|पडोस') &&
      {},
    en: [
      'Order arrives with ideas of its own',
      'A box came yesterday, exactly as promised. What was in it had made other plans.',
      'The label on the box was questioned.',
      'It only does addresses.',
      'Experts have compared it with the photograph.',
      'Both are rectangular.',
      'Returns likely, after four days of the box in the hallway.',
      'A correction. We wrote that it was just what was wanted.',
      'By somebody.',
    ],
    hi: [
      'ऑर्डर आया, पर अपनी मर्ज़ी से',
      'कल एक डिब्बा वादे के मुताबिक़ पहुँचा। अंदर की चीज़ का इरादा कुछ और था।',
      'डिब्बे पर लगे लेबल से पूछताछ हुई।',
      'वह सिर्फ़ पता देखता है।',
      'विशेषज्ञों ने उसे तस्वीर से मिलाकर देखा।',
      'तस्वीर अच्छी है।',
      'वापसी के आसार। तब तक डिब्बा दरवाज़े के पास रहेगा।',
      'भूल सुधार। हमने लिखा था कि यही चाहिए था।',
      'किसी और को।',
    ],
  },
  {
    id: 'lost',
    drawing: 'other',
    fit: t => {
      const thing = first(OBJECTS, t);
      return (
        thing &&
        has(
          t,
          "lost|missing|can ?(?:no|'|)t ?find|could ?(?:no|n.?)t find|not there|has gone somewhere|no idea where|गुम|खो ग|नहीं मिल|पता नहीं (?:कहां|किधर)|nahi+n? mil|mil (?:hi )?nh?ah?i|kho ga|gum~|gum ho",
        ) &&
        !has(t, 'then found|found it|but found|मिल ग|मिला~|मिली~|mil ga') && { thing, drawing: thing.drawing }
      );
    },
    en: [
      '{Thing} {goes|go} out without saying where',
      'The {thing} {was|were} not in the usual place yesterday. The usual place was very surprised.',
      'The usual place was asked for its last memory.',
      'A nice, normal evening.',
      'Experts have looked where {it|they} should be.',
      'It is very clean there.',
      '{Thing} expected later, in a place already checked twice.',
      'A correction. We wrote that the {thing} had walked away.',
      'We have no better idea.',
    ],
    hi: [
      '{thing} बिना बताए कहीं {गया|गई|गए}',
      'कल {thing} अपनी रोज़ वाली जगह पर नहीं {था|थी|थे}। उस जगह को भी हैरानी हुई।',
      'रोज़ वाली जगह से पूछा गया कि आख़िरी बार क्या देखा।',
      'एक आम सी शाम।',
      'विशेषज्ञों ने वहाँ देखा जहाँ {वह होना|वह होनी|वे होने} चाहिए।',
      'वहाँ बहुत सफ़ाई है।',
      '{thing} बाद में मिलने के आसार, दो बार देखी हुई जगह पर।',
      'भूल सुधार। हमने लिखा था कि {thing} चलकर {गया|गई|गए}।',
      'इससे बेहतर पता नहीं।',
    ],
  },
];
const SALTY = { en: { is: 'salt' }, hi: { is: 'नमकीन' } },
  SWEET = { en: { is: 'sweet' }, hi: { is: 'मीठा' } },
  IN_FRIDGE = 'in(?:side)? (?:the |our |my )?(?:fridge|freezer|refrigerator)|(?:फ्रिज|फ्रीजर) (?:में|के अंदर)|(?:fridge|freezer) (?:mein|me|ke andar)~';

// ---------- filling the gaps
const cap = s => s[0].toUpperCase() + s.slice(1);
function fill(line, gaps, lang) {
  const main = Object.values(gaps).find(g => g?.[lang]?.g || g?.[lang]?.many);
  const pick = (options, w) => options[lang === 'en' ? (w?.en.many === 2 ? 1 : 0) : Math.min(options.length - 1, [M, F, P].indexOf(w?.hi.g ?? M))];
  return line.replace(/\{([^{}]+)\}/g, (_, q) => {
    if (q.includes('|')) {
      const own = /^(\w+):(.*)$/s.exec(q);
      return own ? pick(own[2].split('|'), gaps[own[1]]) : pick(q.split('|'), main);
    }
    const [name, form] = q.split('.'),
      small = name[0].toLowerCase() + name.slice(1),
      w = gaps[small][lang];
    return name === small ? w[form === 'o' ? 'o' : 'is'] : cap(w.is);
  });
}
export const KIND_IDS = KINDS.map(k => k.id);
export function shape(text, lang) {
  if (lang !== 'en' && lang !== 'hi') return null;
  const t = plain(String(text || ''));
  if (grave(t) || TENDER.test(t)) return null;
  for (const k of KINDS) {
    const gaps = k.fit(t);
    if (!gaps) continue;
    const { drawing, taste, ...rest } = gaps,
      words = { ...rest, ...(taste && { taste }) },
      hero = Object.values(rest).find(g => g?.[lang]?.is),
      set = l => Object.fromEntries(LINES.map((name, i) => [name, fill(k[l][i], words, l)]));
    return {
      id: k.id,
      lang,
      drawing: drawing || k.drawing,
      object: hero?.[lang].is || NAMES[k.id]?.[lang] || '',
      ...set(lang),
      deck: '',
      english: lang === 'en' ? null : set('en'),
    };
  }
  return null;
}
// ---------- jokes for every other small story. They claim nothing about what happened, so they can never be wrong about it. There are enough
// of them for a long evening: the page remembers which ones it has used (see told in kept.js), and starts again only when all are used.
// They are here in English and Hindi, and in pool.js in the nine other languages: see learn.
// [setup, punch, 1] speaks of "the statement" and is used only where the paper quotes the person: see sworn
export const POOL = {
  en: {
    headline: [
      'Statement received from one home, believed',
      'Home speaks out, paper prints every word',
      'Household matter is now official',
      'Quiet home turns out to have something to say',
      'Yesterday confirmed by somebody who was there',
      'Front page cleared for a single sentence',
      'Small event enters the written record',
      'One home reports, all others listen',
    ],
    lead: [
      '“{q}” This statement reached the paper yesterday. It has been stamped.',
      '“{q}” These words were received yesterday, in good condition.',
      '“{q}” It was said once, clearly, and has been filed.',
      '“{q}” The paper asked for nothing more, and got nothing more.',
      '“{q}” A copy has been placed in the top drawer.',
      '“{q}” The paper has checked the spelling and stands by it.',
      '“{q}” This was handed in at the front desk without a fuss.',
      '“{q}” The paper has nothing to add, and has added it.',
    ],
    statement: [
      ['A nearby chair was asked what it had seen.', 'It was facing the wall.'],
      ['The wall clock was asked when it happened.', 'It never stopped to look.'],
      ['The ceiling, which sees everything, was contacted.', 'It wishes it did not.'],
      ['The doormat was asked who had come and gone.', 'Feet, mostly.'],
      ['The mirror was asked for a description.', 'It described us.'],
      ['The spoons were questioned as a group.', 'They all spoke at once.'],
      ['The curtain was asked what it was hiding.', 'A window.'],
      ['The bottom stair was asked for its view.', 'Ankles.'],
      ['The statement was read out to the furniture.', 'The sofa confirmed it.', 1],
      ['The statement was shown to the fridge.', 'It opened up a little.', 1],
      ['The statement was left overnight under a paperweight.', 'It has not changed.', 1],
    ],
    expert: [
      ['Experts were called to the house at once.', 'They are still parking.'],
      ['Experts have asked for all the facts in writing.', 'They wanted something to read.'],
      ['Experts held a long meeting on the matter.', 'There were samosas.'],
      ['Experts have compared yesterday with the day before.', 'The day before was quieter.'],
      ['Experts have drawn a diagram of the event.', 'It has an arrow.'],
      ['Experts repeated the whole thing in a laboratory.', 'Theirs went fine.'],
      ['Experts were asked how often this happens.', 'They looked at each other.'],
      ['Experts have formed a committee to look into it.', 'It needs a bigger table.'],
      ['Experts have counted the words in the statement.', '{n}. All of them true.', 1],
      ['Experts have read the statement twice.', 'It was worse the second time.', 1],
      ['Experts held the statement up to the light.', 'You can see through it.', 1],
    ],
    weather: [
      'Mostly normal, with one small exception, already reported.',
      'Sighing in several rooms, clearing after tea.',
      'Quiet at first, then laughter spreading from the kitchen.',
      'Raised eyebrows across the house, settling by dinner.',
      'Clear today. It was less clear at the time.',
      'A short silence, then everybody speaking together.',
      'One small disturbance, moving slowly into family history.',
      'Scattered remarks through the evening, some of them helpful.',
    ],
    correction: [
      ['A correction. We said this was not front page news.', 'We have seen the others.'],
      ['A correction. We promised it would stay in the family.', 'This is a newspaper.'],
      ['A correction. We wrote that it will not happen again.', 'It has a good record.'],
      ['A correction. We called this a small matter.', 'It has a headline.'],
      ['A correction. We wrote that nobody will remember this.', 'It is in print.'],
      ['A correction. We said the paper would not take sides.', 'It has a front and a back.'],
      ['A correction. We wrote that the full story is on page two.', 'There is one page.'],
      ['A correction. We called the source reliable.', 'It asked us to.'],
      ['A correction. We had planned to improve the statement.', 'It was finished.', 1],
      ['A correction. We called the statement a rumour.', 'It has been signed.', 1],
    ],
  },
  hi: {
    headline: [
      'एक घर से बयान मिला, भरोसा किया गया',
      'घर ने चुप्पी तोड़ी, अख़बार ने छापी',
      'घर का मामला अब सरकारी तौर पर दर्ज',
      'शांत घर के पास कहने को कुछ निकला',
      'कल के दिन की पुष्टि, गवाह ख़ुद मौजूद',
      'एक वाक्य के लिए पहला पन्ना ख़ाली कराया गया',
      'छोटी घटना लिखित इतिहास में शामिल',
      'एक घर ने बताया, बाक़ी सब सुन रहे हैं',
    ],
    lead: [
      '“{q}” यह बयान कल अख़बार को मिला। इस पर मुहर लग चुकी है।',
      '“{q}” ये शब्द कल अच्छी हालत में प्राप्त हुए।',
      '“{q}” बात एक बार, साफ़ साफ़ कही गई और दर्ज हुई।',
      '“{q}” अख़बार ने और कुछ नहीं पूछा, और कुछ बताया भी नहीं गया।',
      '“{q}” इसकी एक कॉपी ऊपर वाली दराज़ में रखी गई है।',
      '“{q}” अख़बार ने एक एक शब्द जाँचा है और उस पर क़ायम है।',
      '“{q}” यह बयान बिना किसी शोर के दफ़्तर में जमा हुआ।',
      '“{q}” अख़बार को इसमें कुछ नहीं जोड़ना था, और यही जोड़ा गया।',
    ],
    statement: [
      ['पास की कुर्सी से पूछा गया कि उसने क्या देखा।', 'उसका मुँह दीवार की तरफ़ था।'],
      ['दीवार घड़ी से पूछा गया कि यह कब हुआ।', 'उसने रुककर नहीं देखा।'],
      ['सब कुछ देखने वाली छत से संपर्क किया गया।', 'काश वह न देखती।'],
      ['पायदान से पूछा गया कि कौन आया और कौन गया।', 'ज़्यादातर पैर।'],
      ['आईने से पूरा हुलिया पूछा गया।', 'उसने हमारा बता दिया।'],
      ['सारे चम्मचों से एक साथ पूछताछ हुई।', 'सब एक साथ बोल पड़े।'],
      ['परदे से पूछा गया कि वह क्या छिपा रहा है।', 'एक खिड़की।'],
      ['सबसे निचली सीढ़ी से उसकी राय पूछी गई।', 'उसे सिर्फ़ टख़ने दिखते हैं।'],
      ['यह बयान सोफ़े को पढ़कर सुनाया गया।', 'उसने पुष्टि कर दी।', 1],
      ['यह बयान फ्रिज को दिखाया गया।', 'वह थोड़ा खुलकर बोला।', 1],
      ['बयान को रात भर पेपरवेट के नीचे रखा गया।', 'सुबह भी वही निकला।', 1],
    ],
    expert: [
      ['विशेषज्ञों को तुरंत घर बुलाया गया।', 'वे अभी गाड़ी लगा रहे हैं।'],
      ['विशेषज्ञों ने पूरी बात लिखकर माँगी।', 'उन्हें कुछ पढ़ना था।'],
      ['विशेषज्ञों ने इस पर लंबी बैठक की।', 'समोसे अच्छे थे।'],
      ['विशेषज्ञों ने कल की तुलना परसों से की।', 'परसों ज़्यादा शांत था।'],
      ['विशेषज्ञों ने पूरी घटना का नक़्शा बनाया।', 'उसमें एक तीर है।'],
      ['विशेषज्ञों ने यही काम प्रयोगशाला में दोहराया।', 'उनका ठीक हो गया।'],
      ['विशेषज्ञों से पूछा गया कि ऐसा कितनी बार होता है।', 'वे एक दूसरे को देखने लगे।'],
      ['विशेषज्ञों ने जाँच के लिए एक समिति बनाई।', 'उसे बड़ी मेज़ चाहिए।'],
      ['विशेषज्ञों ने बयान के शब्द गिने।', '{n}। सब के सब सच।', 1],
      ['विशेषज्ञों ने बयान दो बार पढ़ा।', 'दूसरी बार और बुरा लगा।', 1],
      ['विशेषज्ञों ने बयान को रोशनी के सामने रखकर देखा।', 'आर पार दिखता है।', 1],
    ],
    weather: [
      'ज़्यादातर सब सामान्य। एक छोटा अपवाद, जिसकी ख़बर दी जा चुकी है।',
      'कई कमरों में ठंडी साँसें, चाय के बाद राहत।',
      'शुरू में शांति, फिर रसोई से फैलती हँसी।',
      'पूरे घर में उठी हुई भौंहें, खाने तक सामान्य होने के आसार।',
      'आज सब साफ़ है। उस समय इतना साफ़ नहीं था।',
      'थोड़ी देर ख़ामोशी, फिर सब एक साथ बोलते हुए।',
      'एक छोटी हलचल, धीरे धीरे घर के इतिहास में दाख़िल।',
      'शाम भर छिटपुट टिप्पणियाँ, कुछ काम की भी।',
    ],
    correction: [
      ['भूल सुधार। हमने कहा था कि यह पहले पन्ने की ख़बर नहीं।', 'बाक़ी ख़बरें भी देखीं।'],
      ['भूल सुधार। हमने वादा किया था कि बात घर में रहेगी।', 'यह अख़बार है।'],
      ['भूल सुधार। हमने लिखा था कि ऐसा दोबारा नहीं होगा।', 'इसका रिकॉर्ड अच्छा है।'],
      ['भूल सुधार। हमने इसे छोटी बात कहा था।', 'इसकी तो हेडलाइन है।'],
      ['भूल सुधार। हमने लिखा था कि यह किसी को याद नहीं रहेगा।', 'यह छप चुका है।'],
      ['भूल सुधार। हमने कहा था कि अख़बार किसी के पक्ष में नहीं।', 'उसके दो पन्ने हैं।'],
      ['भूल सुधार। हमने लिखा था कि बाक़ी ख़बर दूसरे पन्ने पर है।', 'पन्ना एक ही है।'],
      ['भूल सुधार। हमने अपने सूत्र को भरोसेमंद बताया था।', 'उसी ने कहा था।'],
      ['भूल सुधार। हम इस बयान को बेहतर बनाने वाले थे।', 'वह पहले से पूरा था।', 1],
      ['भूल सुधार। हमने बयान को अफ़वाह बताया था।', 'उस पर दस्तख़त हैं।', 1],
    ],
  },
};
const NUMBERS = {
  en: 'No One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen Twenty'.split(
    ' ',
  ),
  hi: 'शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस'.split(' '),
};
const PAPER = { en: 'the statement', hi: 'बयान' };
// Everything in pool.js. The server learns it when it starts, and the page only when somebody tells a story in one of those languages.
export const knows = lang => !!POOL[lang];
export function learn({ MORE, STATEMENT, COUNT }) {
  Object.assign(POOL, MORE);
  Object.assign(PAPER, STATEMENT);
  for (const l in COUNT) NUMBERS[l] = COUNT[l].split(' ');
}
// Chooses one number of every part, by the letters of the story, and never one in told: { statement: [0, 4], ... }
function draw(text, told, quoting) {
  let n = 7;
  for (const c of plain(text)) n = (n * 31 + c.codePointAt(0)) >>> 0;
  return Object.fromEntries(
    Object.entries(POOL.en).map(([part, list], k) => {
      const all = list.map((_, i) => i).filter(i => quoting || !list[i][2] || typeof list[i] === 'string'),
        fresh = all.filter(i => !(Array.isArray(told?.[part]) && told[part].includes(i))),
        from = fresh.length ? fresh : all;
      return [part, from[Math.floor(n / 7 ** k) % from.length]];
    }),
  );
}
const lines = (picks, l, q, count) => {
  const p = POOL[l],
    [s, e, c] = ['statement', 'expert', 'correction'].map(k => p[k][picks[k]]);
  return {
    statement_setup: s[0],
    statement_punch: s[1],
    expert_setup: e[0],
    expert_punch: e[1].replace('{n}', NUMBERS[l][count] || count),
    weather: p.weather[picks.weather],
    correction_setup: c[0],
    correction_punch: c[1],
    ...(q && { headline: p.headline[picks.headline], lead: p.lead[picks.lead].replace('{q}', () => q) }),
  };
};
// Four jokes, for a paper whose news Sarvam has written
export function anything(text, lang, told) {
  if (!POOL[lang]) return null;
  const picks = draw(String(text || ''), told, false);
  return { lang, picks, ...lines(picks, lang), english: lang === 'en' ? null : lines(picks, 'en') };
}
// A whole paper around the person's own sentence, for when nothing fits and Sarvam did not write. Only once the tone is settled.
// Their words as they said them, on one line, without the last full stop, and cut at a word when they are long
const LONG = 78,
  brief = text => {
    const all = String(text || '')
      .replace(/["“”«»]/g, '')
      .replace(/\s*[!?…।.]+\s*(?=\S)/g, ', ')
      .replace(/\s+/g, ' ')
      .replace(/[\s,;:!?…।.]+$/, '')
      .trim();
    return all.length <= LONG ? all : all.slice(0, LONG + 1).replace(/[\s,;:]+\S*$/, '');
  };
// english: the same story in English, when somebody has put it into English. Without it the subtitles leave the quotation out
export function sworn(text, lang, told, english) {
  if (!POOL[lang]) return null;
  const said = brief(text);
  if (said.length < 4) return null;
  const picks = draw(String(text), told, true),
    bar = /^(hi|bn|pa|or)$/.test(lang) && !/[a-z\d]$/i.test(said), // Marathi is written like Hindi, and ends its sentences like English
    set = (l, q) => ({ object: PAPER[l], ...lines(picks, l, q, said.split(/\s+/).length) }),
    theirs = english && english !== text && cap(brief(english)) + '.',
    subtitles = set('en', theirs || '…');
  if (!theirs) subtitles.lead = subtitles.lead.replace('“…” ', '');
  return {
    id: 'sworn',
    lang,
    picks,
    drawing: 'paper',
    ...set(lang, (lang === 'en' ? cap(said) : said) + (bar ? '।' : '.')),
    deck: '',
    english: lang === 'en' ? null : subtitles,
  };
}
// what stands under the picture when the story has no gap for it
const NAMES = {
  mute: { en: 'microphone', hi: 'माइक' },
  evening: { en: 'alarm', hi: 'अलार्म' },
  alarm: { en: 'alarm', hi: 'अलार्म' },
  lift: { en: 'lift', hi: 'लिफ्ट' },
  charger: { en: 'charger', hi: 'चार्जर' },
  gas: { en: 'cylinder', hi: 'सिलेंडर' },
  cooker: { en: 'cooker', hi: 'कुकर' },
  umbrella: { en: 'umbrella', hi: 'छाता' },
  locked: { en: 'keys', hi: 'चाबी' },
  tissue: { en: 'tissue', hi: 'टिशू' },
  wash: { en: 'washing', hi: 'कपड़े' },
  door: { en: 'door', hi: 'दरवाज़ा' },
  day: { en: 'calendar', hi: 'कैलेंडर' },
  message: { en: 'message', hi: 'संदेश' },
  power: { en: 'electricity', hi: 'बिजली' },
  guests: { en: 'doorbell', hi: 'घंटी' },
  mosquito: { en: 'mosquito', hi: 'मच्छर' },
  ants: { en: 'ants', hi: 'चींटियाँ' },
  sank: { en: 'biscuit', hi: 'बिस्कुट' },
  notlit: { en: 'pot', hi: 'पतीला' },
  coldbath: { en: 'bathroom', hi: 'बाथरूम' },
  battery: { en: 'battery', hi: 'बैटरी' },
  wifi: { en: 'router', hi: 'राउटर' },
  clogged: { en: 'sink', hi: 'सिंक' },
  mistaken: { en: 'key', hi: 'चाबी' },
  leaked: { en: 'bag', hi: 'बैग' },
  password: { en: 'password', hi: 'पासवर्ड' },
  fridgeopen: { en: 'fridge', hi: 'फ्रिज' },
  mixer: { en: 'mixer', hi: 'मिक्सी' },
  camera: { en: 'camera', hi: 'कैमरा' },
  wrongpay: { en: 'payment', hi: 'भुगतान' },
  rainwash: { en: 'washing', hi: 'कपड़े' },
  drawn: { en: 'wall', hi: 'दीवार' },
  curd: { en: 'curd', hi: 'दही' },
  phonewater: { en: 'phone', hi: 'फ़ोन' },
  nowater: { en: 'bucket', hi: 'बाल्टी' },
  iron: { en: 'iron', hi: 'प्रेस' },
  curdled: { en: 'milk', hi: 'दूध' },
  waved: { en: 'hand', hi: 'हाथ' },
  date: { en: 'calendar', hi: 'कैलेंडर' },
  mop: { en: 'cloth', hi: 'कपड़ा' },
  toomuch: { en: 'dinner', hi: 'खाना' },
  wrongitem: { en: 'box', hi: 'डिब्बा' },
};
