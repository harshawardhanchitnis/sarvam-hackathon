# A small wedding band, played from recorded notes (VSCO 2 Community Edition, CC0). Original music.
import json,numpy as np,soundfile as sf,sys
from scipy.ndimage import map_coordinates
from scipy.signal import butter,sosfilt,fftconvolve
R=44100; BPM=144; B=60/BPM; rng=np.random.default_rng(7)
IDX=json.load(open('notes.json')); CACHE={}
def group(s,**k): return [o for o in IDX if s in o['f'] and all(o.get(a)==b for a,b in k.items())]
G=dict(trumpet=group('Trumpet__stac'),trumpetL=group('Trumpet__susvib'),tbone=group('Tenor_Trombone__stac'),tboneL=group('Tenor_Trombone__sus'),fall=group('OldTrombone__Fall'),tuba=group('Tuba__stac'),clar=group('Clarinet__stac'),clarL=group('Clarinet__susLong'),picc=group('Piccolo__Stac'),bassoon=group('Bassoon__stac'),pizz=group('Contrabass__Pizz'))
P=lambda s:[o for o in IDX if 'Percussion__'+s in o['f']]
D=dict(bd=[P(f'BDrumNewhit_v{i}_') for i in range(1,8)],sn=[P(f'Snare2-HitSN_v{i}_') for i in (1,3,5,7,9)],tap=[P(f'Snare2-taps_v{i}_') for i in (1,2,3,4)],roll=[P(f'Snare2-rollSN_v{i}') for i in (1,3,5)],tumba=[P(f'Tumba-HitN_v{i}_') for i in (1,2,3)],conga=[P(f'Conga-HitN_v{i}_') for i in (1,2,3)],quinto=[P(f'Quinto-HitN_v{i}_') for i in (1,2,3)],tamb=[P('Tamb1-Hit_v1'),P('Tamb1-Hit_v2')],crash=[P('cymbal-crash1_mp'),P('cymbal-crash1_mf'),P('cymbal-crash1_ff')],bell=[P(f'Cowbell1_Hit_v{i}_') for i in (1,2,3,4)],tri=[P('Triangle6-Hit_v1'),P('Triangle6-Hit_v2')],triroll=[P('Triangle6-Roll_v2')],clave=[P(f'Claves1_Hit_v{i}_') for i in (1,2,3)],swell=[P('susCymb1-cresc-Short'),P('susCymb1-cresc-Median')])
for k,v in D.items(): assert all(v),k
def wav(o):
    f=o['f']
    if f not in CACHE:
        x,r=sf.read(f,always_2d=True); assert r==44100,(f,r); x=x[:,:2] if x.shape[1]>1 else np.repeat(x,2,1); CACHE[f]=x
    return CACHE[f]
class Mix:
    def __init__(s,sec): s.n=int(sec*R)+R*4; s.b={}
    def put(s,bus,x,t):
        i=int(round(t*R)); b=s.b.setdefault(bus,np.zeros((s.n,2)))
        if i<0: x=x[-i:]; i=0
        n=min(len(x),s.n-i)
        if n>0: b[i:i+n]+=x[:n]
def pan(x,p): a=(p+1)*np.pi/4; m=x.mean(1,keepdims=True); y=x*.55+m*.45; return y*np.array([np.cos(a),np.sin(a)])*1.35
rr={}
def pick(name,midi,v):
    g=G[name]; near=min(abs(o['midi']-midi) for o in g if o['midi']); c=[o for o in g if o['midi'] and abs(o['midi']-midi)<=near+.8]
    vs=sorted({o['v'] or 1 for o in c}); want=vs[min(len(vs)-1,int(v*len(vs)))]; c=[o for o in c if (o['v'] or 1)==want] or c; k=(name,midi,want); rr[k]=rr.get(k,int(rng.integers(9)))+1; return c[rr[k]%len(c)]
def note(m,bus,name,midi,t,dur,db,v=.8,p=0,human=.006,cents=5,rel=.07,scoop=0):
    o=pick(name,midi,v); x=wav(o); ratio=2**((midi-o['midi']+rng.normal(0,cents)/100)/12); on=max(0,o['on2']-int(.012*R)); n=int((dur+rel)*R); pos=np.arange(n)*ratio
    if scoop: tt=np.arange(n)/R; pos=np.cumsum(ratio*2**(-scoop/12*np.exp(-tt/.045)))
    pos=pos+on; pos=pos[pos<len(x)-2]; n=len(pos); y=np.stack([map_coordinates(x[:,c],[pos],order=3,mode='constant') for c in (0,1)],1)
    e=np.ones(n); r=min(n,int(rel*R)); e[-r:]*=np.cos(np.linspace(0,np.pi/2,r))**2; e[:int(.002*R)]*=np.linspace(0,1,int(.002*R))[:n] if n>int(.002*R) else 1
    y=y*e[:,None]/max(o['rms'],1e-4)*.16*10**(db/20); m.put(bus,pan(y,p),t-.012+rng.normal(0,human))
def hit(m,bus,name,t,db,v=.7,p=0,tune=0,human=.004,cut=None):
    L=D[name]; c=L[min(len(L)-1,int(v*len(L)))]; k=('d',name,int(v*len(L))); rr[k]=rr.get(k,0)+1; o=c[rr[k]%len(c)]; x=wav(o); on=max(0,o['on']-int(.003*R)); x=x[on:]
    if tune: q=np.arange(int((len(x)-2)/2**(tune/12)))*2**(tune/12); x=np.stack([map_coordinates(x[:,c],[q],order=3) for c in (0,1)],1)
    if cut: n=min(len(x),int(cut*R)); x=x[:n].copy(); r=min(n,int(.05*R)); x[-r:]*=np.linspace(1,0,r)[:,None]
    m.put(bus,pan(x/max(o['peak'],1e-3)*.5*10**(db/20),p),t+rng.normal(0,human))
def clap(m,bus,t,db,people=9):      # a few people clapping, never quite together
    for i in range(people):
        n=int(.16*R); s=rng.normal(0,1,n); tt=np.arange(n)/R; fc=rng.uniform(950,2100); y=sosfilt(butter(2,[fc*.62,min(fc*1.75,9000)],'band',fs=R,output='sos'),s)*(np.exp(-tt/rng.uniform(.006,.012))+.13*np.exp(-tt/.045)); y/=np.abs(y).max()
        m.put(bus,pan(np.repeat(y[:,None],2,1)*.17*10**((db+rng.uniform(-4,1))/20),rng.uniform(-.85,.85)),t+rng.normal(.004,.013))
def room(sec,lo,hi,seed):
    g=np.random.default_rng(seed); n=int(sec*1.6*R); t=np.arange(n)/R; h=g.normal(0,1,(n,2))*10**(-3*t/sec)[:,None]; h=sosfilt(butter(1,[lo,hi],'band',fs=R,output='sos'),h,axis=0); h[:int(.011*R)]=0
    for d,a in ((.013,.5),(.019,-.38),(.027,.3),(.037,-.24),(.052,.2)): h[int(d*R),0]+=a*6; h[int(d*1.13*R),1]+=a*6
    return h/np.sqrt((h**2).sum(0))
def eq(x,lo=None,hi=None):
    if lo: x=sosfilt(butter(2,lo,'high',fs=R,output='sos'),x,axis=0)
    if hi: x=sosfilt(butter(1,hi,'low',fs=R,output='sos'),x,axis=0)
    return x
def comp(x,thr=-16,ratio=2.6,att=.008,rel=.13):
    d=np.abs(x).max(1); k=int(.001*R); e=d[:len(d)//k*k].reshape(-1,k).max(1); g=np.empty(len(e)); s=0; a,r=np.exp(-.001/att),np.exp(-.001/rel)
    for i,v in enumerate(e): s=v+(s-v)*(a if v>s else r); L=20*np.log10(max(s,1e-6)); g[i]=-(max(0,L-thr))*(1-1/ratio)
    return x*10**(np.interp(np.arange(len(x)),np.arange(len(g))*k,g)/20)[:,None]
def limit(x,ceil=.89):
    from scipy.ndimage import maximum_filter1d,uniform_filter1d
    p=maximum_filter1d(np.abs(x).max(1),int(.006*R)); g=np.minimum(1,ceil/np.maximum(p,1e-9)); g=uniform_filter1d(-maximum_filter1d(-g,int(.004*R)),int(.004*R)); return np.clip(x*g[:,None],-ceil,ceil)
def master(m,sends,sec,thr=-15,gain=0,lo=38):
    out=np.zeros((m.n,2)); wet=np.zeros((m.n,2))
    for k,b in m.b.items():
        s=sends.get(k,(0,-14,None,None)); y=eq(b,s[2],s[3])*10**(s[0]/20); out+=y; wet+=y*10**(s[1]/20)
    h=room(.62,240,6200,3); out+=np.stack([fftconvolve(wet[:,c],h[:,c])[:m.n] for c in (0,1)],1); out=eq(out,lo); out=comp(out,thr)*10**(gain/20); return limit(out)[:int(sec*R)]
