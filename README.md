# क्या बन रहा है? · Kya ban raha hai?

Two things are being built here for the Sarvam Year-End Hackathon, 25 to 29 December 2026.

One is a newspaper nobody may laugh at. The other is a secret until Tuesday.

## The secret: क्या बन रहा है? (What's being made?)

Hold a bowl of rice flour and say, on one breath and in your own language, what you think it is. Your voice pours the next stretch of a kolam, one unbroken line around a grid of dots, and your words hang from it. A voice then tells you, in your language, whether you're right. Whoever can't talk right now can type. If you're wrong, it takes your guess completely seriously (a flying auto? “It would still ask for double the fare”) and gives you a hint. If you only name what everybody can see, it says so.

`public/line` · `api/line-*.js` · `tools/line`

![A doorstep before dawn. A lamp is lit, and one unbroken line waits to be poured in flour. Beside it: What's being made?](docs/doorstep.jpg)

## The newspaper: हँसना मना है (No laughing)

Tell it something small that happened at home. A very serious editor reads it to the room as front-page news. Whoever laughs first loses, and losing is today's workout.

`public/paper` · `api/paper-*.js` · `tools/paper` · [how it works](public/paper/README.md)

[Watch the Editor read the news](docs/hasna-mana-hai-editor-reads.mp4) (17 seconds, with sound). The voice is Sarvam's Bulbul v4 Flash.

![The Editor tries not to laugh, his cheeks swell, and then the grey page bursts into colour](docs/newspaper.webp)

## What Sarvam does here

| Model | Its job | In [`api/_sarvam.js`](api/_sarvam.js) |
|---|---|---|
| Saaras v4 | Writes down what people say, in the language they said it, and times every word | `hear` |
| Sarvam 105B | Judges guesses, and writes the replies and the news, with many tries at every joke. For the likeliest guesses, [one of our own](api/_likely.js) goes in among them | `write`, `writeStream` |
| Sarvam Prism | Decides whether something is fit to joke about, and picks the joke that's told or printed | `decide` |
| Bulbul v4 Flash | Speaks the replies and reads the paper aloud | `say`, `sayStream` |
| Sarvam's latest TTS model | Performed the Editor's cough, the moment his voice cracks, and his laugh. We recorded them once, so the page never calls it | [`public/paper/clips`](public/paper/clips) |

The API key stays on the server. The page only ever talks to the functions in `api/`.

**One word is harder than a sentence.** Left to itself, Saaras knows the language of a sentence: 25 out of 25 in our test. But *patang* is a kite in four languages, and *cake* is a cake in all of them. We had a computer voice say 39 single words in eleven languages, and 10 came back in the right language. Told which language to expect, Saaras wrote 35 of the 39 exactly as they were said. So the doorstep asks for “I think it’s…”, lets you choose your language, and offers that again right after a single word.

## Run it

```sh
npm run dev     # http://localhost:3000/line/ and http://localhost:3000/paper/
npm test
```

It runs on Node 22 to 24, and the pages need nothing installed. Without a key it answers with samples, and says so on the page. For real answers, copy `.env.example` to `.env` and add a Sarvam key.

`node tools/bench/bad-luck.mjs paper` (or `line`) opens a page under 21 kinds of bad luck, such as no 3D, blocked storage or a silent server, and says whether a visitor could still use it.

`npx vercel build --prod`, then `node tools/bench/built.mjs`, runs the site from what the host would really serve, with each function alone in an empty folder. `node tools/bench/heavy.mjs /paper/` measures how much work one frame is.

`node tools/bench/webkit.mjs line voice.wav` plays a whole visit in WebKit, the engine inside Safari, with the sound file as the microphone.

## People's voices

**The secret.** A guess is kept only if the person says they're 18 or older and that their voice can be public. The builder listens first, and nothing shows until then. Anyone can take their own guess down from the phone they used, which deletes the sound and the words. A voice note sent to the builder goes in only with a written yes, and comes out again when they ask.

**The newspaper.** Nothing is kept. Your story goes to Sarvam to be written down and printed, and we store none of it. Laughs are heard on your own phone, and that sound is never sent anywhere.

## Thanks

- Kolam is a daily art kept mostly by women in Tamil Nadu. [Read about it at Sahapedia](https://www.sahapedia.org/significance-of-kolam-tamil-culture).
- Letters: [Anek](https://github.com/EkType/Anek) and Mukta by Ek Type, Rozha One and Khand by Indian Type Foundry, [Tiro](https://github.com/TiroTypeworks/Indigo) by Tiro Typeworks, and [Noto Serif and Noto Sans Arabic](https://github.com/notofonts), all under the Open Font License.
- The music and the sounds were made for these two pages by [the scripts in `tools/sound`](tools/sound/README.md), with instruments from [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE), which is CC0.
- The ground, the stone step and the wooden table began as scans of real ones by [Poly Haven](https://polyhaven.com), also CC0. [Which ones for the doorstep](tools/line/look/README.md), and [which for the newspaper](public/paper/README.md).
- Laughs are recognised by Google's [YAMNet](https://github.com/tensorflow/models/tree/master/research/audioset/yamnet) running in [MediaPipe](https://github.com/google-ai-edge/mediapipe), both Apache 2.0.
