# The small sounds of both pages. Recorded instruments (VSCO 2 CE, CC0) and sounds made here from noise and strings.
import sys,os,glob; sys.path.insert(0,os.path.dirname(__file__)); from band import *
from scipy.signal import lfilter
def n01(n,g): return g.normal(0,1,n)
def bp(x,a,b,o=2): return sosfilt(butter(o,[a,min(b,R*.48)],'band',fs=R,output='sos'),x,axis=0)
def lp(x,f,o=2): return sosfilt(butter(o,f,'low',fs=R,output='sos'),x,axis=0)
def hp(x,f,o=2): return sosfilt(butter(o,f,'high',fs=R,output='sos'),x,axis=0)
def st(x,p=0): a=(p+1)*np.pi/4; return np.stack([x*np.cos(a),x*np.sin(a)],1)*1.414
def fade(x,a=.004,b=.03): n=len(x); i,j=max(1,int(a*R)),max(1,int(b*R)); x=x.copy(); x[:i]*=np.linspace(0,1,i).reshape(-1,*[1]*(x.ndim-1)); x[-j:]*=np.linspace(1,0,j).reshape(-1,*[1]*(x.ndim-1)); return x
def verb(x,sec,db,lo=250,hi=5200,seed=5):
    h=room(sec,lo,hi,seed); y=np.zeros((len(x)+int(sec*R),2)); y[:len(x)]+=x; w=np.stack([fftconvolve(x[:,c],h[:,c])[:len(y)] for c in (0,1)],1); y[:len(w)]+=w*10**(db/20); return y
def norm(x,pk): return x/np.abs(x).max()*10**(pk/20)
def raw(f): x,r=sf.read(f,always_2d=True); return x if x.shape[1]==2 else np.repeat(x,2,1)
def loopable(x,sec,cross=1.5):          # the end melts into the beginning
    n,c=int(sec*R),int(cross*R); y=x[:n].copy(); w=np.linspace(0,np.pi/2,c)[:,None]; y[:c]=x[n:n+c]*np.cos(w)+x[:c]*np.sin(w); return y

def wrap(x): return np.concatenate([x,x[:int(.3*R)]])    # its first 0.3 s again: a player loops from 0.15 to 0.15 + its length, whatever delay the mp3 adds

# ---------- the newspaper ----------
def tick(tock=False):
    n=int(.2*R); t=np.arange(n)/R; k=.86 if tock else 1; x=sum(a*np.sin(2*np.pi*f*k*t)*np.exp(-t/d) for f,a,d in ((1870,.5,.007),(2960,.42,.005),(4730,.3,.003),(412,.5,.017),(263,.35,.024))); x+=bp(n01(n,np.random.default_rng(4)),1500,7000)*np.exp(-t/.0016)*.6; y=np.zeros(n); d=int(.011*R); y+=x; y[d:]+=x[:-d]*.3
    return norm(verb(st(fade(y,.0004)),.5,-20),-9)
def swell():                                # paper pulled tight: a rubbed drum skin, rising
    x=raw(glob.glob('inst/*bassdrum_rub2*')[0]); n=int(2.4*R); q=np.cumsum(np.linspace(.8,2.1,n)); y=np.stack([map_coordinates(x[:,c],[q+R*1.2],order=3) for c in (0,1)],1); g=np.random.default_rng(2); t=np.arange(n)/R; cr=np.zeros(n)
    for at in np.sort(g.uniform(.2,2.35,46)**1.0): i=int(at*R); m=int(.012*R); cr[i:i+m]+=(g.normal(0,1,m)*np.exp(-np.arange(m)/R/.0018))[:max(0,n-i)][:m]*g.uniform(.15,.7)*(at/2.4)
    e=np.sqrt(np.convolve((y**2).mean(1),np.ones(int(.18*R))/int(.18*R),'same'))+1e-4; y=y/e[:,None]; y=norm(y,0)*.8+st(hp(cr,1800))*.35; return norm(fade(y*np.linspace(.1,1,n)[:,None]**1.4,.05,.05),-8)
def slip(i):                                # what gets past his moustache: air first, then a little lip
    f,a,d,up,lips=[('F2_v2_1',.55,.34,4,.30),('C3_v2_1',.4,.24,8,.22),('D3_v2_1',.7,.46,3,.34),('As2_v2_1',.3,.28,10,.16)][i]; g=np.random.default_rng(60+i); x=raw(f'inst/buzz_Trombone_Buzz_{f}.wav'); n=int(d*R); t=np.arange(n)/n; q=np.cumsum(2**((up*t**1.5+3)/12)); y=np.stack([map_coordinates(x[:,c],[q+a*R],order=3) for c in (0,1)],1); y=norm(lp(hp(y,320),3800),0)*np.interp(t,[0,.12,.3,.75,1],[0,0,1,.6,0])[:,None]
    w=n01(n,g); air=bp(w,900,2600,1)+bp(w,2600,6500,1)*.8; puff=np.interp(t,[0,.02,.09,.35,.8,1],[0,1,.55,.8,.35,0]); fl=1+.45*np.sin(2*np.pi*np.cumsum(np.linspace(24,38,n))/R); return norm(verb(fade(st(air/np.abs(air).max()*puff*fl)*.9+y*lips,.001,.04),.35,-22),-11)
def quiet():                                # a room with a ceiling fan, and far away a street that is only waking up
    n=int(26*R); g=np.random.default_rng(11); t=np.arange(n)/R; a=n01(n,g); hum=lp(a,210,2)*(1+.35*np.sin(2*np.pi*2.6*t))*1.2+bp(n01(n,g),420,1500,1)*(.5+.5*np.sin(2*np.pi*2.6*t+1)**2)*.10; far=lp(n01(n,g),420,1); far*=.6+.4*np.interp(t,np.arange(0,27,1.7),g.uniform(0,1,16)); x=np.stack([hum+far*.5,np.roll(hum,int(.0007*R))+np.roll(far,900)*.5],1)
    for at,f in ((3.1,3300),(3.42,3650),(9.8,2900),(10.05,3150),(10.3,3350),(17.2,3500),(17.45,3300)): m=int(.1*R); u=np.arange(m)/R; c=np.sin(2*np.pi*np.cumsum(f*(1+.18*np.sin(2*np.pi*u*17)))/R)*np.hanning(m); v=verb(st(c,g.uniform(-.7,.7)),1.2,-6)*.16*np.abs(x).max(); i=int(at*R); x[i:i+len(v)]+=v[:n-i]
    return wrap(norm(loopable(x,24),-24))

# ---------- the doorstep ----------
SA=146.832                                  # D. The dawn raga Bowli: sa, flat re, ga, pa, flat dha
def string(f,sec,bright=.5,jiv=.9985,seed=0,pluck=.18,buzz=.35):  # a plucked string over a curved bridge
    g=np.random.default_rng(seed); n=int(sec*R); per=R/f; N=int(per-.5); frac=per-.5-N; e=g.uniform(-1,1,N); e=np.convolve(e,np.ones(3)/3,'same'); p=int(pluck*N); e=e-np.roll(e,p); d=np.zeros(n+N+2); d[:N]=e; lp0=0.; out=np.empty(n)
    buf=e.copy(); i=0; y1=0.; a1=(1-frac)/(1+frac); x1=0.
    for k in range(n):
        v=buf[i]; lp0=bright*v+(1-bright)*lp0; ap=a1*(lp0-y1)+x1; x1=lp0; y1=ap; o=ap*jiv
        if o>0: o=o-buzz*o*o*.5
        buf[i]=o; out[k]=v; i=i+1 if i+1<N else 0
    out=out-out.mean(); return out/np.abs(out).max()
def drone(sec):                             # four strings, pa sa sa sa, over and over
    n=int((sec+9)*R); x=np.zeros((n,2)); g=np.random.default_rng(3); S={f:bloom(f) for f in (SA*.75,SA,SA/2)}; at=0.; i=0
    while at<sec+3:
        f=(SA*.75,SA,SA,SA/2)[i%4]; s=S[f]*g.uniform(.86,1)*(1.15 if f<100 else 1); k=int(at*R); m=min(len(s),n-k); x[k:k+m]+=st(s,(-.35,.1,.3,-.1)[i%4])[:m]; at+=(1.25,1.2,1.2,1.75)[i%4]+g.normal(0,.02); i+=1
    return x
def bloom(f,sec=7.5):                       # one drone string: its high notes open slowly, one after another
    t=np.arange(int(sec*R))/R; x=np.zeros(len(t)); g=np.random.default_rng(int(f))
    for h in range(1,46):
        fh=f*h*(1+.00004*h*h);
        if fh>7600: break
        x+=np.sin(2*np.pi*fh*t+g.uniform(0,6.28))*(h**-.62)*(1-np.exp(-t/(.004+.011*h**.8)))*np.exp(-t*(.42+.03*h))*(1+.25*np.sin(2*np.pi*(.35+.05*h)*t+h))
    return fade(x/np.abs(x).max(),.012,1.2)
def bells(): return sorted(glob.glob('inst/*NepaleseBells*'))
def dawn(sec=44):
    n=int((sec+3)*R); g=np.random.default_rng(21); d=drone(sec+2)[:n]; x=norm(lp(d,5200,1),0)*.42; air=lp(np.stack([n01(n,g),n01(n,g)],1),600,1); x=x+norm(air,0)*.05; t0=0
    birds=np.zeros((n,2))
    for call in range(15):                  # sparrows on a wire, somewhere else
        at=g.uniform(.5,sec+1); f0=g.uniform(3300,5200); p=g.uniform(-.9,.9); lv=g.uniform(.3,1)
        for j in range(int(g.integers(2,7))):
            m=int(g.uniform(.035,.08)*R); u=np.linspace(0,1,m); f=f0*(1+.28*np.sin(np.pi*u*g.uniform(.8,1.3))-.1*u); c=np.sin(2*np.pi*np.cumsum(f)/R)*np.hanning(m)**.7; i=int(at*R)
            if i+m<n: birds[i:i+m]+=st(c*lv*g.uniform(.6,1),p)
            at+=g.uniform(.09,.19)
    x=x+verb(birds,1.6,-2,900,6000)[:n]*.02
    for at,k,p in ((7.5,3,-.5),(29,3,-.45)): b=raw(bells()[k]); v=verb(norm(b,0),2.6,-1,300,3600)*.05; v=lp(v,2600,1); i=int(at*R); m=min(len(v),n-i); x[i:i+m]+=v[:m]*np.array([1-p,1+p])
    return wrap(norm(loopable(x,sec,2.5),-14))
def pour(sec=5):                            # flour running out of a hand: thousands of small falls
    n=int((sec+1)*R); g=np.random.default_rng(8); k=np.zeros(n); at=g.integers(0,n,int(sec*5200)); np.add.at(k,at,g.exponential(1,len(at))*g.choice([-1,1],len(at))); x=bp(k,1900,8800,1)*1.0+bp(k,420,1300,1)*.28; hiss=bp(n01(n,g),3000,9000,1)*.42; k2=np.roll(k,int(.004*R)); z=bp(k2,1900,8800,1)+hiss; return wrap(norm(loopable(np.stack([x+hiss,.65*x+.45*z],1),sec,.5),-12))
def land(i):                                # a word touches the floor
    n=int(.24*R); t=np.arange(n)/R; g=np.random.default_rng(30+i); f=(118,132,104,146)[i]; x=np.sin(2*np.pi*(f*t+18*(1-np.exp(-t/.02))*.02))*np.exp(-t/.032)*.8+bp(n01(n,g),700,5200,1)*np.exp(-t/.026)*.5*np.minimum(1,t/.004); x+=hp(n01(n,g)*(g.random(n)<.02),3000)*np.exp(-t/.07)*1.4; return norm(fade(st(x),.001,.06),-12)
def broom():
    n=int(1.02*R); t=np.arange(n)/R; g=np.random.default_rng(40); y=np.zeros((n,2))
    for a,b,p0,p1 in ((.0,.5,-.8,.4),(.46,1.0,-.3,.9)):
        u=np.clip((t-a)/(b-a),0,1); e=np.sin(np.pi*u)**1.4*((t>=a)&(t<=b)); st1=(g.random(n)<.012)*g.normal(0,1,n)*7; s=n01(n,g)*.55+st1; w=bp(s,900,3200,1)*(1-u)+bp(s,2200,8200,1)*(.35+u); w*=e*(1+.5*bp(n01(n,g),18,60,1)*6); p=p0+(p1-p0)*u; an=(p+1)*np.pi/4; y+=np.stack([w*np.cos(an),w*np.sin(an)],1)
    return norm(verb(fade(y,.004,.03),.35,-22),-9)
def bowl(up):                               # a finger on brass
    b=raw(bells()[0]); m=int((.9 if up else .5)*R); q=np.arange(m)*(1.5 if up else 1.0); x=np.stack([map_coordinates(b[:,c],[q+int(np.argmax(np.abs(b[:,c])>.02*np.abs(b).max()))],order=1) for c in (0,1)],1); x=lp(x,5200 if up else 2400,1)*np.exp(-np.arange(m)/R/(.22 if up else .07))[:,None]; return norm(fade(x,.001,.08),-14)
def note_(f,sec=3.6):                       # the string that follows the voices: a harp for warmth, a buzzing string for character
    q=69+12*np.log2(f/440); o=min((o for o in IDX if 'Harp' in o['f'] and o['midi']),key=lambda o:abs(o['midi']-q)); h=wav(o)[max(0,o['on2']-300):]; k=2**((q-o['midi'])/12); n=int(sec*R); p=np.arange(n)*k; h=np.stack([map_coordinates(h[:,c],[p],order=3,mode='constant') for c in (0,1)],1); h=h/np.abs(h).max(); s=string(f,sec,.62,.9986,int(f),.13,.30); s=lp(hp(s,120),5200,1)*np.exp(-np.arange(n)/R/1.1); s/=np.abs(s).max(); return norm(verb(fade(h*.62+st(s)*.40,.001,.6),1.3,-14,300,4600)[:int((sec+.4)*R)],-6)
def bell_big(): b=raw(max(bells(),key=lambda f:sf.info(f).frames)); return norm(verb(fade(b[:int(6*R)],.001,1.5),2.4,-10,250,5000),-7)
JOBS={'tick':tick,'tock':lambda:tick(True),'swell':swell,'quiet':quiet,**{f'slip{i+1}':(lambda i=i:slip(i)) for i in range(4)},'dawn':dawn,'pour':pour,'broom':broom,'bowl-down':lambda:bowl(False),'bowl-up':lambda:bowl(True),'string-low':lambda:note_(SA),'string-high':lambda:note_(SA*2),'bell':bell_big,**{f'land{i+1}':(lambda i=i:land(i)) for i in range(4)}}
def do(k): x=JOBS[k](); sf.write(f'out/{k}.wav',x,R,subtype='PCM_24'); return k,round(len(x)/R,2),round(20*np.log10(np.abs(x).max()),1),bool(np.isfinite(x).all())
if __name__=='__main__':
    from concurrent.futures import ProcessPoolExecutor
    want=sys.argv[1:] or list(JOBS)
    with ProcessPoolExecutor(4) as p:
        for r in p.map(do,want): print(*r)
