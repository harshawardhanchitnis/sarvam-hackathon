# The laughing minute: 36 bars at 144. The band calls "ho ho" with the Editor, then leaves the floor to the laughing.
import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from band import *
SW=.61
def T(bar,beat):                       # beat counted from 1, eighths swung
    b=beat-1; w=np.floor(b); f=b-w; f=f/.5*SW if f<=.5 else SW+(f-.5)/.5*(1-SW); return (bar*4+w+f)*B
def skin(at,key,want=0):                # tune a drum to the key: the nearest root (or fifth) to where it rings by itself
    d=((key+want-at)+6)%12-6; return d
def chaal(m,bar,db,bus='drums',beats=4,fill=False,key=7):  # the dhol: deep skin, bright skin, a rim of cymbals
    qt=skin(56.57+4,key,7)+4; tt=skin(48.96-5,key)-5; bt=skin(41.03,key)
    low={1:0,3.5:-2.5,4:-1}; high={2:-3,2.5:-7,3:-1,4.5:-4,1.5:-11}
    for b,g in low.items():
        if b<beats+1: t=T(bar,b); hit(m,bus,'bd',t,db+g-2,.55,-.12,tune=bt); hit(m,bus,'tumba',t,db+g-3,.8,-.18,tune=tt)
    for b,g in high.items():
        if b<beats+1: t=T(bar,b); hit(m,bus,'quinto',t,db+g-4,.75,.22,tune=qt); hit(m,bus,'tap' if g<-5 else 'sn',t,db+g-11,.55,.3)
    for b in (1.5,2.5,3.5,4.5):
        if b<beats+1: hit(m,bus,'tamb',T(bar,b),db-15,.4,.55)
    if fill:
        for i in range(8): t=(bar*4+2+i*.25)*B; hit(m,bus,'sn',t,db-13+i*1.15,.35+i*.08,.1); hit(m,bus,'quinto',t,db-9+i*.8,.7,.25,tune=qt+[0,0,-2,-2,-4,-4,-7,-7][i]*.5)
CH={'I':(0,4,7),'IV':(5,9,12),'V':(7,11,14,17),'vi':(9,12,16),'ii':(2,5,9)}
def stab(m,t,key,ch,db,dur=.2,top=79,fall=False,scoop=.6):      # everybody on one chord
    pcs=[(key+c)%12 for c in CH[ch]]; near=lambda x,k=0: min((n for n in range(30,100) if n%12 in pcs),key=lambda n:(abs(n-x),n))
    used=[]
    for x,name,p,g in ((top,'trumpet',-.35,0),(top-5,'trumpet',.3,-1),(top-9,'trumpet',-.1,-2.5),(top+5,'clar',.5,-5),(top+2,'clar',-.6,-6),(62,'tbone',.45,-1),(57,'tbone',-.45,-1),(53,'tbone',.15,-2)):
        n=near(x); n=n if n not in used else near(x-4); used.append(n); note(m,'brass',name,n,t,dur,db+g,.95,p,scoop=scoop)
    root=pcs[0]; low=min((n for n in range(33,46) if n%12==root),key=lambda n:abs(n-38)); note(m,'low','tuba',low,t,dur*1.15,db+1,.95,0); note(m,'low','tuba',low+12,t,dur,db-5,.8,.1)
    if fall: f=min((o['midi'] for o in G['fall']),key=lambda x:min(abs(x-n) for n in range(46,58) if n%12 in pcs)); note(m,'brass','fall',f,t,.8,db+1,.9,-.2,cents=2)
def hoho(m,bar,key,db,top=79):          # his two syllables
    for beat,ch,tp,d,f in ((1,'I',top,.17,False),(2,'I',top-3,.27,True)):
        t=T(bar,beat); stab(m,t,key,ch,db-(0 if beat==1 else 1.2),d,tp,f); hit(m,'drums','bd',t,db+1,.9); hit(m,'drums','crash',t,db-15,.35 if beat==2 else .6,.3,cut=.7); hit(m,'drums','sn',t,db-7,.85,.1)
def oompah(m,bar,key,ch,db,beats=(1,2,3,4),pah=True):
    r=[(key+c) for c in CH[ch]]; low=min((n for n in range(33,46) if n%12==r[0]%12),key=lambda n:abs(n-38)); fifth=low-5 if low-5>=33 else low+7
    for b in beats:
        if b in (1,3): note(m,'low','tuba',low if b==1 else fifth,T(bar,b),.24,db,.6)
        elif pah:
            for x,p in ((58,.4),(62,-.4),(53,.1)): n=min((q for q in range(48,67) if q%12 in [c%12 for c in r]),key=lambda q:abs(q-x)); note(m,'brass','tbone',n,T(bar,b),.1,db-6,.35,p)
def walk(m,bar,key,db,degs=(7,5,4,2)):  # the tuba tiptoes back to the call
    for i,d in enumerate(degs): note(m,'low','tuba',36+(key+d)%12-(12 if (key+d)%12>8 else 0),T(bar,1+i),.2,db-1+i,.6)
def tune(m,bar0,key,db,bars,names=(('trumpet',0,-.25,0),('clar',12,.4,-4),('trumpet',-1,.3,-4))):
    MEL=[(0,1,7,1),(0,2,16,.5),(0,2.5,19,.5),(0,3,19,1),(0,4,21,.5),(0,4.5,19,.5),(1,1,16,.5),(1,1.5,14,.5),(1,2,16,.5),(1,2.5,12,.5),(1,3,12,1.4),
         (2,1,9,1),(2,2,17,.5),(2,2.5,21,.5),(2,3,21,1),(2,4,22,.5),(2,4.5,21,.5),(3,1,19,.5),(3,1.5,17,.5),(3,2,16,.5),(3,2.5,14,.5),(3,3,14,1.4),
         (4,1,16,.5),(4,1.5,16,.5),(4,2,19,1),(4,3,16,.5),(4,3.5,16,.5),(4,4,19,1),(5,1,17,.5),(5,1.5,17,.5),(5,2,21,1),(5,3,17,.5),(5,3.5,17,.5),(5,4,21,1),
         (6,1,23,.5),(6,1.5,21,.5),(6,2,19,.5),(6,2.5,17,.5),(6,3,16,.5),(6,3.5,14,.5),(6,4,11,.5),(6,4.5,14,.5),(7,1,12,.7),(7,2,12,.5),(7,2.5,12,.5),(7,3,12,.7),
         (8,1,16,.5),(8,1.5,16,.5),(8,2,16,.5),(8,3,17,.5),(8,3.5,17,.5),(8,4,17,.5),(9,1,19,.5),(9,1.5,19,.5),(9,2,19,.5),(9,2.5,19,.5),(9,3,21,1),(9,4,23,1)]
    H=['I','I','IV','V','I','IV','V','I','I','V']; scale=[0,2,4,5,7,9,10,11]
    for b,beat,d,l in MEL:
        if b not in bars: continue
        for name,o,p,g in names:
            if o==-1:   # a third or fourth below, inside the chord
                c=[x+k for x in CH[H[b]] for k in (0,12)]; n=max((x for x in c if x<d-1),default=d-5)
            else: n=d+o
            q=60+key-(12 if key>9 else 0)+n; q-=12*(q>(88 if name=='clar' else 84)); note(m,'brass',name,q,T(bar0+b,beat),l*B*.82,db+g+(1 if beat==1 else 0),.7,p,scoop=.8 if beat in(1,3) and l>=1 else 0,rel=.06)
    for b in bars: oompah(m,bar0+b,key,H[b],db-2)
SEND={'brass':(0,-13,95,9000),'low':(0,-19,None,3600),'drums':(-1,-15,None,None),'claps':(0,-11,320,9500),'deep':(3,-60,None,None),'air':(-1,-60,None,None)}
def split(m):                              # what plays while people laugh keeps out of the way of the detector: under 120 Hz and over 9 kHz
    from scipy.signal import butter,sosfiltfilt
    for k,w in (('deep',('low',118)),('air',('high',9000))):
        if k in m.b: m.b[k]=sosfiltfilt(butter(7,w[1],w[0],fs=R,output='sos'),m.b[k],axis=0)
def quietly(m,bar,key,db,beats=4):           # the beat that is always there
    bt=skin(41.03,key); tt=skin(48.96-5,key)-5
    for b,g in ((1,0),(3.5,-2),(4,-.5)):
        if b<beats+1: t=T(bar,b); hit(m,'deep','bd',t,db+g,.6,0,tune=bt); hit(m,'deep','tumba',t,db+g-2,.8,0,tune=tt)
    for b,g in ((1,-4),(1.5,-7),(2,0),(2.5,-6),(3,-4),(3.5,-7),(4,0),(4.5,-5)):
        if b<beats+1: hit(m,'air','tamb',T(bar,b),db+g+2,.6,.2)
def minute():
    m=Mix(64); L=Mix(64); K=[7,8,9,10]; bar=0; Q=-5              # m: always.  L: only when no microphone is listening
    def groove(b,k,ch,fill=False,q=0): quietly(m,b,K[k],0); chaal(L,b,Q+q,fill=fill,key=K[k]); oompah(L,b,K[k],ch,Q+1+q)
    for i in range(4):                                           # clap along: ho ho, ha ha ha
        hoho(m,bar,K[0],0)
        for x in (3,3.5,4): clap(m,'claps',T(bar,x),-5,8+2*i)
        for x in (1,1.5,2): clap(L,'claps',T(bar+1,x),-7,8+2*i)
        groove(bar+1,0,'I' if i%2 else 'V',i==3); walk(L,bar+1,K[0],Q+3); bar+=2
    for i in range(3):                                           # arms up: everything climbs
        hoho(m,bar,K[1],0,80)
        for j,d in enumerate((0,4,7,12,16)): note(m,'brass','clar',68+d,T(bar,3)+j*B*.25,.09 if j<4 else .34,-6+j,.6,.4)
        note(m,'brass','picc',92,T(bar,4),.3,-14,.5,-.4)
        for k in (1,2): groove(bar+k,1,'IV' if k==1 else 'V',k==2 and i==2)
        bar+=3
    for i in range(3):                                           # the telephone: it rings before he picks up
        for k in (0,1): hit(m,'drums','triroll',T(bar-1,3+k)+.02,-9+i,.5,.5,cut=B*.62)
        hoho(m,bar,K[2],0,81)
        for k in (1,2): groove(bar+k,2,'vi' if k==1 else 'V',k==2 and i==2,.5)
        for x,d in ((1,0),(1.5,0),(2,4),(3,0),(3.5,0),(4,7)): note(L,'brass','bassoon',57+d,T(bar+1,x),.12,-9,.5,-.3)
        bar+=3
    hoho(m,bar,K[3],0,82)                                        # hold your belly: nothing but the beat, and it grows
    for k in range(1,10): quietly(m,bar+k,K[3],-1+k*.35)
    tune(L,bar,-2,-5,range(1,10)); [chaal(L,bar+k,-6+k*.3,key=K[3],fill=k==9) for k in range(1,10)]
    for i in range(16): t=(35*4+i*.25)*B; hit(m,'drums','sn',t,-17+i*1.0,.2+i*.05,.1)        # the roll that ends it
    hit(m,'drums','swell',(34*4+2)*B,-10,.9,-.2)
    assert bar+10==36,bar
    split(m); return master(m,SEND,60.6,gain=1.5),master(L,SEND,60.6,gain=0)
def finale():                                                 # the microphone is off: the whole tune, at last
    m=Mix(24); k=10
    stab(m,0,k,'I',3,.8,82,True,scoop=1); hit(m,'drums','crash',0,-3,.95,.25); hit(m,'drums','bd',0,4,.95); clap(m,'claps',0,-3,16)
    for i in range(8): t=(2+i*.25)*B; hit(m,'drums','sn',t,-10+i,.4+i*.07,.1); hit(m,'drums','quinto',t,-6+i*.7,.7,.25,tune=skin(60.57,k,7)+4-i*.6)
    tune(m,1,-2,0,range(10)); [chaal(m,1+j,-3,key=k,fill=j in(3,7,9),beats=2 if j==9 else 4) for j in range(10)]
    for j in (0,1,4,5,8): [clap(m,'claps',T(1+j,x),-8,10) for x in (2,4)]
    for x in (1,1.5,2,2.5): note(m,'brass','picc',94 if x!=2 else 98,T(1+7,x)+B*2,.1,-13,.5,-.4)
    t=11*4*B; stab(m,t,k,'I',3,.35,82,False); hit(m,'drums','crash',t,-6,.95,.2); hit(m,'drums','bd',t,3,.95); t+=B*1.5; stab(m,t,k,'I',4,.6,82,True); hit(m,'drums','crash',t,-3,.95,-.2); hit(m,'drums','bd',t,4,.95); clap(m,'claps',t,-4,16)
    return master(m,SEND,21)
def burst():                                                  # two bars: the band falls in through the door
    m=Mix(8)
    stab(m,0,7,'I',3,.9,79,True,scoop=1.2); hit(m,'drums','crash',0,-3,.95,.25); hit(m,'drums','crash',.01,-8,.6,-.5); hit(m,'drums','bd',0,4,.95); hit(m,'drums','tumba',0,1,.95,tune=-6)
    for j in range(9): note(m,'brass','clar',88-j*2-(j%2),.12+j*.045,.05,-6-j*.3,.7,.5)      # a clarinet laughing downwards
    for i in range(10): t=(4+i*.2)*B*.5+.9; hit(m,'drums','sn',t,-12+i*.7,.3+.05*i,.1)
    for beat,ch,tp in ((1,'IV',77),(1.5,'IV',77),(2,'IV',81),(3,'V',78),(3.5,'V',78),(4,'V',81)): stab(m,T(1,beat),7,ch,-1.5+beat*.4,.13,tp); hit(m,'drums','sn',T(1,beat),-6,.8); hit(m,'drums','bd',T(1,beat),-1,.7); clap(m,'claps',T(1,beat),-5,12)
    return master(m,SEND,5.2)
def vamp():                                                   # two bars that go round while he admits defeat
    m=Mix(16)
    for r in range(3):
        for k,ch in ((0,'I'),(1,'V')): chaal(m,2*r+k,-9); oompah(m,2*r+k,7,ch,-7)
        for x,d in ((1,0),(1.5,0),(2,4),(3,7),(3.5,7),(4,4)): note(m,'brass','bassoon',55+d,T(2*r,x),.13,-11,.5,-.3)
        for x,d in ((1,2),(1.5,2),(2,5),(3,-1),(4,-1)): note(m,'brass','bassoon',55+d,T(2*r+1,x),.13,-11,.5,-.3)
    x=master(m,SEND,14,gain=-1); L=int(round(8*B*R)); a=x[2*L-0:3*L].copy() if len(x)>=3*L else x[L:2*L].copy(); return x[L:2*L]
if __name__=='__main__':
    from concurrent.futures import ProcessPoolExecutor
    os.makedirs('out',exist_ok=True)
    with ProcessPoolExecutor(4) as p:
        J={k:p.submit(f) for k,f in dict(minute=minute,burst=burst,vamp=vamp,finale=finale).items()}
        for k,j in J.items():
            x=j.result()
            for n,y in ((k,x),) if k!='minute' else (('minute',x[0]),('minute-more',x[1])): sf.write(f'out/{n}.wav',y,R,subtype='PCM_24'); print(n,round(len(y)/R,3),'s peak',round(float(np.abs(y).max()),3))
