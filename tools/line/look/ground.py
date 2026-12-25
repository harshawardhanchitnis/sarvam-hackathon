# One picture, 1536 x 1024, for everything underfoot. Each part is a tile that joins up with itself. R = tone, G = height, B = how damp and shiny.
#   left,  1024 x 1024: ground swept with a grass broom, 24 floor units wide
#   right, upper 512 x 512: the grit of it, close to, 4.3 units wide.   right, lower: granite, for the step
# Scans: Poly Haven damp_sand, clay_floor_001, dirt_floor and granite_tile_03, all CC0. The strokes of the broom are made here.
import numpy as np, sys
from PIL import Image
T='tex/'
def lum(f,box=None,size=None):
    im=Image.open(T+f).convert('RGB'); im=im.crop(box) if box else im; im=im.resize((size,size),Image.LANCZOS) if size else im; return (np.asarray(im,float)/255)@np.array([.3,.59,.11])
def norm(a,lo=1,hi=99): p,q=np.percentile(a,[lo,hi]); return np.clip((a-p)/(q-p),0,1)
def blur(a,r): n,m=a.shape; f=np.fft.fft2(a); y=np.fft.fftfreq(n)[:,None]; x=np.fft.fftfreq(m)[None]; return np.real(np.fft.ifft2(f*np.exp(-2*(np.pi*r)**2*(x*x+y*y))))
rng=np.random.default_rng(11)
def fbm(N,k,oct=5): return norm(sum(norm(blur(rng.standard_normal((N,N)),N/(k*2**o)*.22),0,100)*.5**o for o in range(oct)),0,100)
def seamless(a,w): # fades the two far edges into the beginning, so that the tile repeats
    n,m=a.shape; u=np.clip(np.arange(w)/w,0,1); u=u*u*(3-2*u); b=a[:, :m-w].copy(); b[:, :w]=a[:, :w]*u+a[:, m-w:]*(1-u); c=b[:n-w].copy(); c[:w]=b[:w]*u[:,None]+b[n-w:]*(1-u[:,None]); return c
# ---- the ground
N=1024; sand=lum('damp_sand.jpg',size=N); clay=lum('clay_floor_001.jpg',size=N); dirt=lum('dirt_floor.jpg',size=N)
yy,xx=np.mgrid[0:N,0:N].astype(float); strokes=np.zeros((N,N)); deep=np.zeros((N,N))
for k in range(34):
    cx,cy=rng.random(2)*N; R=rng.uniform(330,620); w=rng.uniform(58,104); a0=rng.uniform(0,2*np.pi) if k<9 else rng.normal(.9,.55)+np.pi*(k%2); span=rng.uniform(.30,.62); ox,oy=cx-np.cos(a0)*R,cy-np.sin(a0)*R
    hair=np.zeros(4096); [hair.__iadd__(np.convolve(rng.standard_normal(4096),np.exp(-(np.arange(-24,25)/s)**2),'same')*g) for s,g in ((1.1,.42),(2.6,.42),(7,.30))]; hair/=np.std(hair); worn=np.convolve(rng.standard_normal(4096),np.hanning(60),'same')/5; far=span*1.25*R+w*1.3          # one bundle of bristles, no two alike
    for sx in(-N,0,N):
        for sy in(-N,0,N):
            if not(-far<cx-sx<N+far and -far<cy-sy<N+far): continue
            X=xx-ox+sx; Y=yy-oy+sy; r=np.hypot(X,Y); th=np.angle(np.exp(1j*(np.arctan2(Y,X)-a0))); m=np.exp(-((r-R)/w)**4)*np.exp(-(th/span)**4)
            if m.max()<.02: continue
            q=r-R+1600+9*np.sin(th*3+k)+3*np.sin(th*11+k*2); h=np.interp(q,np.arange(4096),hair); wear=.55+.45*np.interp(th*260+2000+r*.12,np.arange(4096),worn)
            m=m*np.clip(wear,0,1); strokes=strokes*(1-m*.8)+h*m; deep=np.maximum(deep*(1-m*.3),m)
strokes=blur(strokes,.7); damp=norm(.6*fbm(N,3)+.4*fbm(N,7),0,100); lumps=fbm(N,9,4); smear=norm(blur(clay,3)-blur(clay,60)); grit=norm(sand-blur(sand,8),.3,99.7); bits=np.clip(norm(dirt-blur(dirt,10),0,100)-.62,0,1)*2.2
S=norm(strokes,.5,99.5)
height=norm(.46*S+.30*lumps+.16*smear+.16*grit+.10*bits,.1,99.9); tone=norm(.30*smear+.30*norm(sand-blur(sand,50))+.26*(1-damp)+.14*S); gloss=norm(.78*damp+.12*(1-S)+.10*fbm(N,20))
swept=np.dstack([tone,height,gloss])
# ---- close to
M=512; s=lum('damp_sand.jpg',(0,0,600,600)); s=seamless(s,88)[:M,:M]; g=norm(s-blur(s,24),.2,99.8); f=fbm(M,10,5); pebbles=np.zeros((M,M)); y2,x2=np.mgrid[0:M,0:M]
for _ in range(150):
    a,b=rng.random(2)*M; r=rng.uniform(1.4,3.4)*(1+2*(rng.random()>.94)); d=np.hypot((x2-a+M/2)%M-M/2,((y2-b+M/2)%M-M/2)*rng.uniform(.8,1.3)); pebbles=np.maximum(pebbles,np.clip(1-(d/r)**2,0,1)**.5*rng.uniform(.5,1))
close=np.dstack([norm(.62*g+.24*f+.35*pebbles,.2,99.8),norm(.44*g+.34*f+.60*pebbles,.1,99.9),norm(.7*f+.3*g)])
# ---- granite
G=lum('granite_tile_03.jpg',(8,20,338,350)); G=norm(seamless(G,38),.2,99.8); n=G.shape[0]; G=np.asarray(Image.fromarray((np.pad(G,8,'wrap')*255).astype('uint8')).resize((M,M),Image.LANCZOS,box=(8,8,8+n,8+n)),float)/255; G=norm(G-blur(G,90)+.0,.3,99.7)
stone=np.dstack([G,norm(blur(G,.8)*.55+fbm(M,14,5)*.45),norm(fbm(M,5)*.6+G*.4)])
out=np.zeros((1024,1536,3)); out[:,:1024]=swept; out[:512,1024:]=close; out[512:,1024:]=stone; im=Image.fromarray((out*255+.5).astype('uint8')); im.save('ground2.png'); im.save('ground2.webp',quality=78,method=6)
import os; print(os.path.getsize('ground2.webp')//1024,'KB'); a=np.asarray(im); Image.fromarray(np.hstack([a[:,:,i] for i in range(3)])).resize((1960,436)).save('ground2-view.jpg',quality=90)
