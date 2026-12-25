# The music and the sounds

Everything here is original and made by these scripts. The instruments are recordings from [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) (CC0): trumpets, trombones, clarinets, tuba, drums, harp, temple bells. The rest, such as pouring flour, a broom, a clock and a tanpura's drone, is made from noise and strings.

In an empty folder, with Python 3, numpy, scipy, soundfile and ffmpeg:

```sh
python3 path/to/tools/sound/fetch.py     # 694 notes, about 450 MB
python3 path/to/tools/sound/notes.py     # measures each one
python3 path/to/tools/sound/refine.py    # tunes it
python3 path/to/tools/sound/score.py     # the band: burst, vamp, minute, finale
python3 path/to/tools/sound/small.py     # everything else
```

The results are WAV files in `out/`. The pages use them as MP3.

**Why the band goes quiet.** While people laugh, the page is listening for them. At first the band played on softly, and it hid most of the laughing: with laughter 24 dB under the band's loudest notes, the page heard 1 or 2 of 11 tries. Now only deep drums under 120 Hz and a shaker over 9 kHz carry on, and it hears 9 or 10 of 11. The full tune comes after the minute, when the microphone is off.

**Why the voices sing.** `doorstep.js` finds how high each spoken word is and plays the nearest note of Bowli, a raga for the hour before sunrise. So every guess brings its own small melody, and all of them together make one song.
