// The small guard against swear words. It may warn too often, but never about an ordinary guess like these.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rude } from '../tools/line/polite.mjs';

test('plain swear words are noticed, however they are written', () => { for (const t of ['साला कुछ भी', 'तेरी माँ का', 'तेरी मां की', 'गाण्ड', 'चूतिया है क्या', 'भोसड़ी के', 'रंडी', 'हरामी', 'मादरचोद', 'बहन चोद', 'आईघाल्या', 'भडव्या', 'तुझ्या आईला', 'புண்டை', 'தேவடியா பையா', 'ஓத்தா', 'What the fuck is this', 'bullshit', 'f**k off', 'chutiya', 'bhenchod', 'teri maa ki', 'saala']) assert.ok(rude(t), t); });
test('ordinary guesses are left alone', () => { for (const t of ['मसाला डिब्बा?', 'लंडन की टिकट', 'अर्जुन का गांडीव', 'गायत्री मंत्र, प्रचोदयात्', 'सालगिरह का केक', 'इस साल का कैलेंडर', 'माँ की रसोई', 'तेरी माँ', 'चोर पुलिस का खेल', 'कुत्ते का घर', 'झाड़ू', 'आईची साडी', 'लग्नाची वेबसाइट असेल', 'ஒரு புது கேம் தானே?', 'மயில்', 'ஓட்டல்', 'a gun', 'a shuttlecock', 'a salad', 'Sussex', 'a classic assembly game', 'gandhi topi', 'London', 'salami', 'a cockpit', 'गाना', 'একটা রোবট', '']) assert.ok(!rude(t), t); });
