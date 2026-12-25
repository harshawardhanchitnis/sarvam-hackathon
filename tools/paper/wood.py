# Lights a scanned table top with the paper's own sun and saves it as one small grey picture, img/wood.webp.
#   python tools/paper/wood.py <folder with the scan> <name of the scan> <out.webp> [size] [quality]
# The scan is "dark_wooden_planks" by Poly Haven (CC0): Diffuse, nor_gl, Rough and AO at 2k, from
# https://api.polyhaven.com/files/dark_wooden_planks
import sys, numpy as np
from PIL import Image
folder, name, out = sys.argv[1:4]
size, quality = int(sys.argv[4]) if len(sys.argv) > 4 else 1024, int(sys.argv[5]) if len(sys.argv) > 5 else 62
load = lambda m, mode: np.asarray(Image.open(f'{folder}/{name}_{m}_2k.jpg').convert(mode), np.float32) / 255
linear = lambda c: np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
unit = lambda v: v / np.linalg.norm(v, axis=-1, keepdims=True)
grey = (linear(load('Diffuse', 'RGB')) * [0.30, 0.56, 0.14]).sum(-1)
n = load('nor_gl', 'RGB') * 2 - 1
n[..., :2] *= 1.7                                                       # a little rougher than it is, because the light is so low
n = unit(n)
sun = unit(np.array([-0.42, 0.55, 0.86])[None])[0]                      # the same sun as lit() in public/paper/shaders.js
half = unit((sun + unit(np.array([0, -0.18, 1.0])[None])[0])[None])[0]
rough, ao = load('Rough', 'L'), load('AO', 'L')
flat = sun[2]
light = 0.42 + 0.72 * np.clip(n @ sun, 0, 1) / flat
shine = np.clip(n @ half, 0, 1) ** (6 + 60 * (1 - rough) ** 2) * (1.1 - rough)
c = grey * light * (0.35 + 0.65 * ao)
c = c / c.mean() * 0.5 + (shine - shine.mean()) * 0.22
# even out what is large, so that the picture can be repeated without anybody noticing
im = Image.fromarray(np.clip(c * 255, 0, 255).astype(np.uint8))
big = np.asarray(Image.fromarray(np.tile(np.asarray(im), (3, 3))).resize((96, 96), Image.BOX).resize((96 * 8, 96 * 8), Image.BICUBIC), np.float32)[256:512, 256:512]
big = np.asarray(Image.fromarray(big).resize(im.size, Image.BICUBIC), np.float32) / 255
c = np.clip(0.5 + (c - big) * 0.95 + (big - big.mean()) * 0.45, 0, 1)
Image.fromarray((c * 255).astype(np.uint8)).resize((size, size), Image.LANCZOS).save(out, quality=quality, method=6)
import os; print(out, os.path.getsize(out) // 1024, 'KB, mean', round(float(c.mean()), 3), 'spread', round(float(c.std()), 3))
