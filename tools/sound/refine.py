# Step 3: corrects each note's pitch to a few hundredths of a semitone
import sys,os,json; sys.path.insert(0,os.path.dirname(__file__)); import numpy as np
from concurrent.futures import ProcessPoolExecutor
import band as b
from scipy.signal import fftconvolve
R=b.R
def fine(o):
    if not o['midi']: return o
    x=b.wav(o).mean(1)[o['on2']+1200:]; n=min(len(x),12000)
    if n<2500: return o
    s=x[:n]*np.hanning(n); a=fftconvolve(s,s[::-1])[n-1:]; w=np.hanning(n); q=fftconvolve(w,w[::-1])[n-1:]; a=a[:n//2]/q[:n//2]; p0=R/(440*2**((o['midi']-69)/12)); per=max(1,int(min(12,(n*.45)/p0))); c=p0*per; lo,hi=int(c*.965),int(c*1.035)+2
    k=lo+int(np.argmax(a[lo:hi])); y0,y1,y2=a[k-1],a[k],a[k+1]; d=(y0-y2)/(2*(y0-2*y1+y2)+1e-12); f=R*per/(k+d); m=69+12*np.log2(f/440); return {**o,'midi':round(float(m),3)} if abs(m-o['midi'])<.6 else o
if __name__=='__main__':
    with ProcessPoolExecutor(4) as p: out=list(p.map(fine,b.IDX,chunksize=24))
    ch=[abs(a['midi']-c['midi']) for a,c in zip(out,b.IDX) if a['midi']]; print('mean correction',round(float(np.mean(ch)),3),'largest',round(max(ch),2)); json.dump(out,open('notes.json','w'))
