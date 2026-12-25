# Step 1: downloads the recorded notes the band is made of, from VSCO 2 Community Edition (CC0), into inst/
import json, os, re, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
REPO = 'sgossner/VSCO-2-CE'
WANT = r'^(Brass/(Trumpet/(stac/.*_v[23]_|susvib/)|OldTrombone/(Fall|Buzz)/|Tenor Trombone/(stac|sus)/|Tuba/stac/)|Woodwinds/(Clarinet/(stac|susLong)|Piccolo|Bassoon/stac)/|Strings/(Solo Contrabass/Pizz|Harp)/|Miscellania Raw/Misc 2/NepaleseBells/|Percussion/(BDrumNew|Claves|Conga|Quinto|Tumba|Cowbell|Snare2|Tamb1|Triangle[36]|BellTree|cymbal-crash|susCymb1-(cresc|hit)|gongHit|Sleigh|Ratchet|TB_hit|bassdrum_rub|LogDrum|Guiro))'
tree = json.load(urllib.request.urlopen(f'https://api.github.com/repos/{REPO}/git/trees/master?recursive=1'))['tree']
names = [t['path'] for t in tree if re.search(WANT, t['path']) and t['path'].endswith('.wav')]
os.makedirs('inst', exist_ok=True)
def get(n):
    out = 'inst/buzz_' + os.path.basename(n).replace('#', 's') if '/Buzz/' in n else 'inst/' + n.replace('/', '__').replace(' ', '_')
    if not os.path.exists(out): urllib.request.urlretrieve(f'https://raw.githubusercontent.com/{REPO}/master/{urllib.parse.quote(n)}', out)
with ThreadPoolExecutor(16) as p: list(p.map(get, names))
print(len(names), 'notes')
