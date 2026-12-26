# Hasna Mana Hai (हँसना मना है)

A morning newspaper about your own house, read out by an Editor who has not laughed since 1998. The first to laugh loses, and laughing is the workout.

Somebody says one small thing that went wrong at home. Five seconds later it is front-page news. The Editor reads it with a straight face and nobody at the table may laugh. The moment somebody does, the page hears it and gives in: colour runs out of his mouth, the words fall off, and everyone laughs for one counted minute.

## What Sarvam does

| Step | Product | Where |
| --- | --- | --- |
| Hears the story, in any of 11 languages | Saaras v4 | `api/paper-print.js` |
| Decides whether it is kind to joke about it | Sarvam Prism | `api/paper-print.js`, `verdict()` |
| Puts the story into English, and writes four front pages at once | Sarvam 105B Conversations | `api/paper-print.js`, `api/_desk.js` |
| Writes seven sets of four jokes about the front page that was chosen | Sarvam 105B Conversations | `api/_desk.js` |
| Chooses the front page, and the best joke of each kind | Sarvam Prism | `api/_desk.js`, `marks()` |
| Writes the edition in the language the story was told in. The English one becomes the subtitles | Sarvam 105B Conversations | `api/paper-print.js`, `edition()` |
| Reads every line in the Editor's voice | Bulbul v4 Flash | `api/paper-say.js` |
| Coughs and laughs in 11 languages, and in six of them loses his voice in the middle of a sentence. Recorded beforehand | Sarvam's latest TTS model | `clips/`, `recorded.js` |

Why English first? We read the same stories written both ways, twelve in Hindi and five in other languages. Written straight in the language, many jokes were flat, muddled or beside the story. Written in English and then turned into that language, with our own papers as examples, they were clearly funnier, and it takes one second more. The front page is translated first and the jokes while it is in the press. 105B translates without seeing your own sentence: when it did, it told that again and the joke was gone. In twelve spoken stories his voice was ready 3.3 to 6.2 seconds after the story ended.

Most first tries at a joke are dull, whoever writes them, so 105B gets many tries and Prism chooses. We tried six ways of asking on 14 stories and rated all 860 jokes from 0 to 3 without seeing which way had written which. When one long call wrote the whole paper, 3% got a 3. With short separate calls it was 11%. Then we tried questions for Prism on the same jokes. “Is there a small surprise in it?” was no better than tossing a coin. “Would it make a family at breakfast smile?”, minus “Does it only state a plain fact?” and “Is it beside the point?”, is right seven times in ten. In twelve new stories, read side by side with the way we had before, the new papers were better in ten. An AI assistant did this rating. People have not yet, and a table that laughs is the only real test.

Not every joke is Sarvam's. 105B always writes the headline and the news. But where Prism likes none of its seven jokes, one from our own drawer is printed: hand-written ones for 70 kinds of small mishap, with gaps for your own objects, in English and Hindi (`shapes.js`), and 56 that suit any story, in all 11 languages (`pool.js`). In those twelve papers 29 of 48 jokes were Sarvam's. The last screen says how many came from the drawer.

The jokes in the nine languages after Hindi and English are our own translations. 105B put them back into English without seeing the originals, which found a dozen mistakes. No native speaker has read them yet.

On 40 fresh small stories written by somebody who had not seen the drawer, 22 found their own kind of mishap and none a wrong one. Without Prism, none of the 139 stories we have that are not for jokes is printed without a question, 55 of them written to look like harmless mishaps at first. The price is that he also asks about most harmless ones.

When Sarvam cannot write and the drawer knows nothing like it, the paper prints your own sentence as a sworn statement. A stamp in the press or a name on the last screen appears only when that model really worked on that paper (`credit.js`); otherwise it says “by hand” or “our list”. Without his voice, the page is read in silence and says so. Prism decides whether a story may be joked about. A second guard of our own makes him ask first when a story may be about a lost pet, a fall, a quarrel or somebody ill, and when Prism cannot be reached he prints without asking only when he knows the mishap and every single word of the story is on a checked list of harmless ones (`harmless.js`).

Hearing the laugh is not Sarvam's. It is YAMNet, an open sound model by Google, and it runs inside the visitor's browser. The sound of the room never leaves the device. Only the story you choose to tell is sent.

## Run it

```sh
npm run dev      # http://localhost:3000/paper/
npm test
```

Without a Sarvam key the page uses practice answers, and says so. Put `SARVAM_API_KEY` in `.env` for the real thing. The tests never need a key: `tests/paper-live.test.mjs` brings a small stand-in for Sarvam with it.

`node tools/paper/record.mjs` tells what it would cost to record the ready-made papers in his voice, and `node tools/paper/record.mjs go hi en` does it. Hindi and English are recorded already. It leaves alone what is there, so it never replaces the cough, the laugh and the other lines an actor performed.

To see how a real phone is doing, tap "Days since anyone laughed" three times, quickly.

## How it holds together

| File | What it does |
| --- | --- |
| `round.js` | The round, almost as a script: he reads, somebody laughs, one minute of laughing club |
| `tell.js` | Listening to a story, the five-second press, and what happens when a story is sad |
| `stage.js`, `kept.js` | What they share: scenes, his voice, the microphone, and what this device remembers |
| `app.js` | The cover, the buttons and the frames |
| `paper.js`, `shaders.js` | The newspaper in 3D (WebGL2, no library). It folds, swells, trembles and bursts. In the minute it does the exercises itself, in time with the band, and your laughing writes the article |
| `sheet.js`, `words.js` | Typesetting in ten scripts, each in its own newspaper face |
| `engrave.js` | Cuts every picture like an old engraver: lines that bend over a form and swell in its shadow. In colour the same picture becomes a matchbox label, three flat inks slightly out of place |
| `act.js` | How a man tries not to laugh: darting eyes, one cheek and then the other, a corner of the moustache, a swallow, and lips that follow the recording |
| `head.js`, `crowd.js` | The Editor and the thirteen members of the laughing club, as reliefs made of soft domes |
| `things.js` | 22 pictures of things that also try to stay serious |
| `cast.js` | Plainer drawings of the same people, only for a browser without 3D graphics |
| `sound.js`, `../shared/band.js` | His voice, the quiet room, a clock, what slips past his moustache, and a wedding band. Every loudness is in one list |
| `laugh.js`, `ear.js` | Hearing a laugh through a voice that is talking |
| `news.js` | Eleven ready-made papers, for when Sarvam cannot answer |
| `share.js` | The front page as a picture, made on the device |

- **Sad news is not printed.** Prism checks each story, and 105B is told to refuse as well, so a story has to pass twice. If Prism does not answer, the page asks the person first. If somebody may be in danger, it shows Tele-MANAS, 14416. Of 77 stories we tried, 23 were sad or dangerous, and none of those was printed.
- **Nobody sees an error.** If Sarvam is slow or busy, the Editor reads a ready-made paper he has recorded. The page also works without a microphone, without sound, and without 3D graphics.
- **It never pretends to listen.** "Listening for a laugh" shows only while the sound model is running. Until then there are buttons.
- **A story costs money, so they are counted.** There are 30 new stories a day and 250 in all, for all visitors together: `PAPER_STORIES_A_DAY` and `PAPER_STORIES_IN_ALL` change that. When they are used up, the page says it is sold out and he reads a ready-made paper. His voice is most of the cost, so each line is asked for just before he needs it.
- **The voice cannot be borrowed.** `paper-print` signs every line it writes, and `paper-say` speaks only signed lines, for twenty minutes.
- **It hears laughing, not talking.** We mixed 40 recorded laughs into simulated rounds with his own voice and three or four people talking, chose the rule on part of them, and counted on the rest. It caught 22 of 24 in a quiet room, 38 of 48 with each talker 10 dB quieter than the laugh, 29 of 48 at 5 dB, and 17 of 48 when each was as loud. None of 120 rounds without a laugh was ended by mistake. On all the single sounds, coughs ended 2 of 40 and crying babies 12 of 40. Quiet laughs, and laughs under loud talk, are why there is a button. A real room may do worse.

Typefaces are under the SIL Open Font License: `fonts/OFL.txt`. MediaPipe and YAMNet are under the Apache License 2.0. The table top is a photograph-scan of real planks, [Dark Wooden Planks](https://polyhaven.com/a/dark_wooden_planks) from Poly Haven, lit by `tools/paper/wood.py`; the glass and the plate mirror a real room, [Old Room](https://polyhaven.com/a/old_room), also from Poly Haven. Both are CC0. The breakfast itself was modelled for this page (`tools/paper/table.py`), and so were the paper's fibres (`tools/paper/fibre.py`).
