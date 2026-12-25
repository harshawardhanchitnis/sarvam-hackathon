# python3 -I cut.py <out.mp4> <name> '[[n, from, to], ...]' [seconds of fade] [seconds of tail]
# Joins shots filmed by take.mjs. Each brings its own stretch of the page's sound, and that fades into the next one in 40 milliseconds.
import glob
import json
import os
import subprocess
import sys
import wave

import numpy as np

RATE = 48000
out, name, shots = sys.argv[1], sys.argv[2], json.loads(sys.argv[3])
fade = float(sys.argv[4]) if len(sys.argv) > 4 else 0.04
tail = float(sys.argv[5]) if len(sys.argv) > 5 else 0.0
if os.path.dirname(name) != os.path.dirname(out):
    sys.exit('keep the film beside its shots')

tapes = {}


def tape(n):
    """The recording that shot n was filmed with: <name>-w36.wav belongs to shots 3 and 6."""
    several = glob.glob(name + '-w*.wav')
    f = next((f for f in several if str(n) in f[len(name) + 2:-4]), name + '.wav')
    if f not in tapes:
        with wave.open(f) as w:
            tapes[f] = np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, 2) / 32768
    return tapes[f]


total = sum(b - a for _, a, b in shots)
film = np.zeros((round((total + tail) * RATE), 2))
half, k, at = fade / 2, round(fade * RATE), 0.0
rise = np.linspace(0, 1, k)[:, None]  # two bars of the same tune are nearly the same wave, so the two sides have to add up to one
for i, (n, a, b) in enumerate(shots):
    first, last = i == 0, i == len(shots) - 1
    start, end = round((a - (0 if first else half)) * RATE), round((b + (tail if last else half)) * RATE)
    piece, got = np.zeros((end - start, 2)), tape(n)[max(0, start):end]
    piece[max(0, -start):max(0, -start) + len(got)] = got
    if not first:
        piece[:k] *= rise
    if last:
        m = round(min(0.6, max(0.05, tail)) * RATE)
        piece[-m:] *= np.linspace(1, 0, m)[:, None] ** 2
    else:
        piece[-k:] *= rise[::-1]
    o = max(0, round((at - (0 if first else half)) * RATE))
    film[o:o + len(piece)] += piece[:len(film) - o]
    at += b - a

peak = np.abs(film).max()
film *= min(1, 0.97 / max(peak, 1e-9))
with wave.open(out + '.wav', 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(RATE)
    w.writeframes((film * 32767).astype('<i2').tobytes())
with open(out + '.txt', 'w') as f:
    f.writelines(f"file '{os.path.basename(name)}-{n}.mp4'\n" for n, _, _ in shots)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', out + '.txt', '-i', out + '.wav', '-map', '0:v',
                '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '224k', '-movflags', '+faststart', out], check=True)
os.remove(out + '.txt')
print(f'{os.path.basename(out)}: {total:.1f} s, loudest sample {20 * np.log10(peak):.1f} dB')
