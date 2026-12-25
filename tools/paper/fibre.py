# Newsprint, close up: short wood fibres lying every way, a few dark specks, and cloudy where the pulp is thinner. A small grey picture
# that repeats without a seam, img/fibre.webp. Drawn here from numbers, from nobody's photograph.
#   python tools/paper/fibre.py public/paper/img/fibre.webp
import sys, math, random
from PIL import Image, ImageDraw, ImageFilter, ImageChops
random.seed(9)
N, K = 512, 3                                                          # its size, and how many times larger it is drawn
def layer(count, long, wide, light):
    im = Image.new('L', (N * K, N * K), 0); d = ImageDraw.Draw(im)
    for _ in range(count):
        x, y, a, bend, n = random.random() * N * K, random.random() * N * K, random.random() * math.tau, random.gauss(0, 0.10), 9
        step = random.uniform(0.4, 1.3) * long * K / n; pts = [(x, y)]
        for _ in range(n): a += bend; x += math.cos(a) * step; y += math.sin(a) * step; pts.append((x, y))
        v = int(random.uniform(0.35, 1) * light)
        for ox in (-N * K, 0, N * K):
            for oy in (-N * K, 0, N * K):
                if any(-9 < px + ox < N * K + 9 and -9 < py + oy < N * K + 9 for px, py in pts): d.line([(px + ox, py + oy) for px, py in pts], fill=v, width=max(1, round(wide * K)))
    return im.resize((N, N), Image.LANCZOS)
def cloud(cells, seed):
    r = random.Random(seed); g = Image.new('L', (cells * 3, cells * 3)); v = [[r.randrange(256) for _ in range(cells)] for _ in range(cells)]
    g.putdata([v[y % cells][x % cells] for y in range(cells * 3) for x in range(cells * 3)]); return g.resize((N * 3, N * 3), Image.BICUBIC).crop((N, N, N * 2, N * 2))
bright, dark, specks = layer(2600, 26, 0.7, 120), layer(1500, 20, 0.6, 105), layer(90, 5, 1.1, 210)
out = Image.new('L', (N, N), 128)
for im, sign in ((bright, 1), (dark, -1), (specks, -1)):
    im = im.point(lambda v: v // 2); out = ImageChops.add(out, im) if sign > 0 else ImageChops.subtract(out, im)
for c, seed, k in ((16, 1, 0.16), (50, 2, 0.14)): out = ImageChops.add(out, cloud(c, seed).point(lambda v: int(v * k)), offset=-int(128 * k))
out.filter(ImageFilter.GaussianBlur(0.35)).save(sys.argv[1], quality=52, method=6)
import os; print(os.path.getsize(sys.argv[1]) // 1024, 'KB')
