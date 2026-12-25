# Step 2: measures the real pitch, attack and loudness of every note, because file names disagree about octaves. Writes notes.json
import soundfile as sf,numpy as np,glob,re,json,os
from concurrent.futures import ProcessPoolExecutor
N={'C':0,'C#':1,'Db':1,'D':2,'D#':3,'Eb':3,'E':4,'F':5,'F#':6,'Gb':6,'G':7,'G#':8,'Ab':8,'A':9,'A#':10,'Bb':10,'B':11}
def load(f):
    x,r=sf.read(f,always_2d=True); 
    if r!=44100:
        from scipy.signal import resample_poly; from math import gcd; g=gcd(r,44100); x=resample_poly(x,44100//g,r//g)
    return x
def one(f):
    x=load(f); m=x.mean(1); e=np.convolve(m**2,np.ones(220)/220,'same')**.5; pk=e.max(); on=int(np.argmax(e>pk*.12)); on2=int(np.argmax(e>pk*.5))
    b=os.path.basename(f); k=re.search(r'_([A-G][#b]?)(-?\d)(?=[_.])',b) or re.search(r'_([A-G][#b]?)(\d)',b); f0=None; name=None
    if k and k[1] in N: name=N[k[1]]+12*(int(k[2])+1)
    if name is not None and 'Percussion' not in f and 'Nepal' not in f:
        s=m[on2+2200:on2+2200+16384]
        if len(s)>4000:
            s=s*np.hanning(len(s)); S=np.abs(np.fft.rfft(s,131072)); best=[]
            for o in (-12,0,12):
                for c in np.arange(-.7,.71,.05):
                    h=440*2**((name+o+c-69)/12); v=sum(np.interp(h*n,np.arange(len(S))*44100/131072,S)/n**.3 for n in range(1,9)); 
                    odd=sum(np.interp(h*n,np.arange(len(S))*44100/131072,S)/n**.3 for n in (1,3,5,7)); best.append((v+odd*1.0,o,c))
            v,o,c=max(best); f0=round(name+o+c,2)
    lv=re.search(r'_v(\d)',b); return dict(f=f,name=name,midi=f0,on=on,on2=on2,len=len(m),peak=round(float(np.abs(x).max()),3),rms=round(float(pk),4),v=int(lv[1]) if lv else None)
if __name__=='__main__':
    fs=sorted(glob.glob('inst/*.wav'))
    with ProcessPoolExecutor(4) as p: out=list(p.map(one,fs,chunksize=16))
    json.dump(out,open('notes.json','w'))
    g={}
    for o in out: g.setdefault('__'.join(o['f'].split('/')[1].split('__')[:-1]),[]).append(o)
    for k,v in g.items():
        p=[o for o in v if o['midi']]
        if p:
            d=[round(o['midi']-o['name'],1) for o in p]; print(k,len(v),'range',min(o['midi'] for o in p),max(o['midi'] for o in p),'offsets',sorted(set(round(x/12)*12 for x in d)),'detune',np.round(np.std([x-round(x/12)*12 for x in d]),2),'onset ms',round(np.median([o['on2'] for o in v])/44.1))
        else: print(k,len(v),'peak',max(o['peak'] for o in v))
