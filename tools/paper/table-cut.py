# Trims the rendered things, packs them into public/paper/img/table.webp, and writes where each one is into table.js.
#   python tools/paper/table-cut.py <folder with chai.png plate.png ...>
import sys, re
from PIL import Image, ImageChops
def feather(im):                                                     # a shadow that reaches the edge of the picture fades before it gets there
    w, h = im.size; m = Image.new('L', im.size, 255); px = m.load(); e = w * 0.14
    for y in range(h):
        for x in range(w): d = min(x, y, w - 1 - x, h - 1 - y); px[x, y] = 255 if d >= e else round(255 * (d / e) ** 1.5)
    im.putalpha(ImageChops.multiply(im.getchannel('A'), m)); return im
D = sys.argv[1]; SIZE = {'chai': 440, 'plate': 570, 'marigold': 400, 'bud': 270}; W = 1024; parts = {}; long = {}                                  # long: the longer side of each cut, as a part of the whole render
for name, most in SIZE.items():
    im = Image.open(f'{D}/{name}.png').convert('RGBA'); im = feather(im); a = im.getchannel('A').point(lambda v: 255 if v > 5 else 0); full = im.width; im = im.crop(a.getbbox()); long[name] = round(max(im.size) / full, 4); k = most / max(im.size); parts[name] = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
x = y = shelf = 0; at = {}
for name in sorted(parts, key=lambda n: -parts[n].height):
    im = parts[name]
    if x + im.width + 4 > W: x, y, shelf = 0, y + shelf + 4, 0
    at[name] = (x + 2, y + 2); x += im.width + 4; shelf = max(shelf, im.height)
H = y + shelf + 4; sheet = Image.new('RGBA', (W, H)); [sheet.paste(parts[n], p) for n, p in at.items()]; sheet.save('public/paper/img/table.webp', quality=84, alpha_quality=88, method=6)
cuts = {n: {'cut': [round(at[n][0] / W, 5), round(at[n][1] / H, 5), round(im.width / W, 5), round(im.height / H, 5)], 'w': round(im.width / max(im.size), 4), 'h': round(im.height / max(im.size), 4)} for n, im in parts.items()}
rows = ''.join(f"  {n}: {{ cut: {c['cut']}, w: {c['w']}, h: {c['h']} }},\n" for n, c in cuts.items())
js = open('public/paper/table.js').read(); js, n = re.subn(r'export const CUTS = \{.*?\n\};', lambda _: 'export const CUTS = {\n' + rows + '};', js, flags=re.S); assert n == 1; open('public/paper/table.js', 'w').write(js); print(W, H, {n: (c['w'], c['h'], long[n]) for n, c in cuts.items()})
