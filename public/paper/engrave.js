// The pictures in the paper, cut the way a newspaper engraver would: lines that bend over a form and swell in its shadow. In colour
// they become an old matchbox label: three flat inks that do not quite meet, under one plate of dark lines.
//
//   const cut = Engraver(gl);
//   cut.face(look, bright)      the Editor. look: see REST in head.js.  bright: 0 to 1, thinner lines once the colour is in
//   cut.club(look, bright)      the laughing club. look: { t, strain, move, clap, of(i) -> { open, beat } }
//   cut.thing(canvas, bright, warm)   any small colour drawing on nothing. warm: it needs a cool ground
//   cut.crew(look, [0, 4])      members of the club cut out with scissors, for when they jump out of the photograph
//   cut.pictures                { face, club, thing }: textures. Red is the plate of lines, green yellow ink, blue red ink, alpha blue ink
//                               { crew }: 7 by 2 people in finished colour, on nothing
//
// People are reliefs of soft domes (head.js, crowd.js). For every point the shader finds the dome on top, its slope and its own
// direction, so light, line direction and line thickness all come from the form.
import { program, grid, texture, upload } from './gl.js';
import { REST, forms, LEAF } from './head.js';
import { crowd, crew, FIELD, CREW } from './crowd.js';

const FACE = { w: 84, h: 96 },
  THING = { w: 80, h: 80 },
  ROW = 1024, // domes in one row of the list,
  ROWS = 4; // and how many such rows it may have
const VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec2 a; uniform vec4 uBox; uniform vec2 uFrame; out vec2 p;
void main(){ p=uBox.xy+a*uBox.zw; gl_Position=vec4(p/uFrame*2.-1.,0,1); }`;
// Shared: the cutting itself
const CUT = `
precision highp float; precision highp sampler2D;
in vec2 p; layout(location=0) out vec4 o; uniform float uPx,uBright,uFine,uScreen;
float hash(vec2 q){ q=fract(q*vec2(123.34,456.21)); q+=dot(q,q+45.32); return fract(q.x*q.y); }
float noise(vec2 q){ vec2 i=floor(q),f=fract(q); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
// One set of lines. f: the field they follow, one line for every whole number. w: how much of the paper they cover. a: how fast f changes from pixel to pixel
float lines(float f,float along,float w,float a){
  float d=abs(fract(f)-.5), row=floor(f), thin=smoothstep(.0,.07,w), solid=smoothstep(w*.5+a,w*.5-a,d);
  float r=sqrt(max(w,0.))*.60, dots=smoothstep(r+a,r-a,length(vec2(fract(f)-.5,fract(along+row*.5)-.5)));     // in the light a line breaks up into dots
  return mix(mix(dots,solid,smoothstep(.13,.30,w))*thin,w,smoothstep(.34,.62,a));                            // too fine to print: the grey it would make
}
float screen(float v){ if(v>.96) return 1.; if(v<.03) return 0.; float s=.44*uScreen; return lines((p.x+p.y)*.707*s,(p.x-p.y)*.707*s,v,s*uPx); }
float oval(vec2 q,vec2 r){ return (1.-length(q/r))*min(r.x,r.y); }                                            // above 0 inside, in units
`;
const RELIEF = `
uniform sampler2D uForms; uniform ivec2 uRange; uniform vec4 uHead,uEye,uMouth,uMood; uniform float uSize;
vec4 form(int i,int k){ return texelFetch(uForms,ivec2(i&1023,(i>>10)*4+k),0); }
vec2 inHead(vec2 q){ q-=uHead.zw; return vec2(q.x*uHead.x+q.y*uHead.y,-q.x*uHead.y+q.y*uHead.x)/uSize; }
void main(){
  // ---------- which dome is on top here
  float zs=-60., es=-9.; vec2 gs=vec2(0);                                                       // skin: domes that melt into each other
  float z=-50., m=0., e=9., shade=0., flush=0., tone=1.; vec2 g=vec2(0), q0=p; vec4 dye=vec4(0), dyes=vec4(1.,.2,0.,1.);     // everything else lies on top of each other
  for(int i=uRange.x;i<uRange.y;i++){
    vec4 A=form(i,0), B=form(i,1), C=form(i,2);
    vec2 d=p-A.xy, q=vec2(d.x*B.x+d.y*B.y,-d.x*B.y+d.y*B.x); float x=q.x/A.z;
    if(abs(x)>1.4) continue;
    q.y+=C.x*q.x*x; float ry=A.w*(1.-C.y*x); vec2 u=vec2(x,q.y/ry); float r2=dot(u,u);
#ifdef CROWD
    if(C.z>14.5&&C.z<15.5) r2+=(noise(p*.42+float(i)*7.)-.5)*.62+(noise(p*1.1)-.5)*.2;                                             // leaves
#endif
    if(r2>1.9) continue;
    if(C.z>29.5){ float k=smoothstep(1.,0.,r2)*B.w; if(C.z>30.5) flush=max(flush,k); else shade=max(shade,k); continue; }         // a shadow, or a blush: it only colours what is there
    float s=sqrt(max(1.-r2,0.)), r=sqrt(r2), zi=B.z+B.w*s, ed=(1.-r)*min(A.z,ry);
    vec2 v=-B.w*vec2(u.x/A.z,u.y/ry)/max(s,.2); v.x+=v.y*2.*C.x*x; v=vec2(v.x*B.x-v.y*B.y,v.x*B.y+v.y*B.x);
    if(C.z<1.5){ if(r>1.) zi=B.z-(r-1.)*26.; float k=clamp(.5+.5*(zi-zs)/C.w,0.,1.); zs=mix(zs,zi,k)+C.w*k*(1.-k); gs=mix(gs,v,k); es=max(es,ed); if(r<1.) dyes=form(i,3); }
    else if(r2<1.&&zi>z){ z=zi; m=C.z; g=v; e=ed; q0=q; dye=form(i,3); tone=dye.w; }
  }
  bool skin=es>0.&&zs>z; if(skin){ z=zs; m=1.; g=gs; e=es; dye=dyes; tone=dyes.w; }
#ifdef CROWD
  float ray=0.,far=0.; if(m<.5){ if(uMood.x>-.5) discard; vec2 c=p-vec2(181.,72.); far=length(c); ray=step(.5,fract(atan(c.y,c.x)*7.639)); g=vec2(0); e=9.; dye=far<44.?vec4(.0,.0,.0,1.):vec4(1.,ray*.8,0.,1.); }    // the sun comes up behind them
#else
  if(m<.5){ g=vec2(0); e=9.; dye=vec4(0.,0.,1.,1.); }
#endif

  // ---------- eyes, mouth and glasses, cut into the skin
  vec2 h=inHead(p); float dark=0., lash=0., gleam=0., glint=0., joy=uMood.y;
  if(skin&&uMouth.y>.01){ float k=oval(h-vec2(0,uMouth.z),uMouth.xy); if(k>0.){ m=10.; e=k; g=vec2(0); dye=vec4(0,1,0,1); float up=h.y-(uMouth.z-uMouth.y); q0=h-vec2(0,uMouth.z);
      if(uMouth.w>.05&&up<uMouth.y*.62*uMouth.w){ m=11.; dye=vec4(0); } else if(oval(h-vec2(0,uMouth.z+uMouth.y*.95),vec2(uMouth.x*.62,uMouth.y*.62))>0.) m=12.; } }
#ifdef CROWD
  if(skin) for(int i=0;i<2;i++){
    float sd=i==0?-1.:1.; vec2 c=h-vec2(sd*4.5,-.6); float x=c.x/3.1, arch=1.-x*x; if(abs(x)>1.25) continue; float w=uPx/uSize;
    if(joy<.5&&uEye.x>.12){ float k=oval(c,vec2(2.7,2.05*uEye.x)); if(k>0.&&m<1.5){ m=8.; e=9.; g=vec2(0); q0=c; dye=vec4(0); } dark=max(dark,smoothstep(1.35+w,1.35-w,length(c-vec2(uEye.z*.9,uEye.w*.5)))*step(0.,k)); lash=max(lash,smoothstep(.62,.32,abs(c.y+1.95*uEye.x*arch))*smoothstep(1.05,.9,abs(x))); }
    else lash=max(lash,smoothstep(.85,.5,abs(c.y+2.3*arch-1.1))*smoothstep(1.12,.95,abs(x)));
    lash=max(lash,smoothstep(.85,.5,abs(c.y+4.3+uMood.z*2.2-x*sd*-.35+arch*.5))*smoothstep(1.1,.9,abs(x)));                              // brows
    if(uMood.x>.5) lash=max(lash,smoothstep(.5+w,.5-w,abs(length(c-vec2(0,.2))-3.75)));
  }
  if(skin&&uMood.x>.5) lash=max(lash,smoothstep(.5,.3,abs(h.y+.6))*step(abs(h.x),.9));
  if(skin&&uMouth.y<=.01) lash=max(lash,smoothstep(.75,.45,abs(h.y-7.6-uMouth.w*h.x))*smoothstep(3.9,3.4,abs(h.x)));
  if(skin&&uMood.w>.5&&length(h-vec2(0,-6.2))<1.45){ m=6.; dye=vec4(1.,1.,0.,1.); g=vec2(0); e=9.; tone=.75; }
#else
  for(int i=0;i<2;i++){
    float sd=i==0?-1.:1., open=i==0?uEye.x:uEye.y; vec2 c=h-vec2(sd*10.6,-2.); float x=c.x/6.3; if(abs(x)>1.12||abs(c.y)>9.) continue;
    float arch=1.-x*x, up=mix(-5.3*arch*open+(1.-open)*1.3*arch,-4.6*arch+1.6,joy), lo=mix(2.9*arch*mix(.55,1.,open),-3.2*arch+1.9,joy), inside=min(c.y-up,lo-c.y);
    if(skin&&abs(x)<1.){
      if(inside>0.&&joy<.6){ vec2 k=c-vec2(uEye.z*2.5,-.7+uEye.w*1.5); float r=length(k); m=8.; e=9.; g=vec2(x*.8,.1); q0=k; dye=vec4(0); dark=smoothstep(2.75,2.55,r)*.62; dark=max(dark,smoothstep(1.55,1.4,r)); dark=max(dark,smoothstep(3.,2.8,r)*smoothstep(2.35,2.65,r)); dark*=1.-smoothstep(.85,.7,length(k-vec2(-.9,-1.05))); shade=max(shade,smoothstep(2.6,.2,c.y-up)*.55); }
      lash=max(lash,(1.-joy)*smoothstep(.95,.55,abs(c.y-up+.35)-.30*arch)*smoothstep(1.04,.9,abs(x)));      // the upper lid, thick
      lash=max(lash,joy*smoothstep(1.05,.75,abs(c.y-up)-.25*arch)*smoothstep(1.06,.94,abs(x)));              // laughing: one thick arc
      lash=max(lash,(1.-joy)*.75*smoothstep(.42,.12,abs(c.y-lo))*smoothstep(1.,.8,abs(x)));                  // the lower lid, thin
      lash=max(lash,.7*smoothstep(.40,.10,abs(c.y-up+2.3+.6*arch))*smoothstep(.95,.7,abs(x))*(1.-joy));       // the crease above
    }
  }
  if(uMood.x>.5){ vec2 c=h-vec2(0,-2.3+uMood.z); float r=9.;                                                  // glasses: thick, square, and off when he is sorry
    for(int i=0;i<2;i++){ vec2 k=c-vec2(i==0?-10.6:10.6,0), q=abs(k)-vec2(8.4,6.8)+3.2; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-3.2; r=min(r,abs(d)-1.15);
      glint=max(glint,smoothstep(.20,.08,abs(d+.25))*smoothstep(.80,.93,dot(normalize(k/vec2(8.4,6.8)),vec2(-.66,-.75))));
      if(d<-1.2){ float t=k.x*.80+k.y*.60; gleam=max(gleam,(smoothstep(1.,.75,abs(t+3.6))+smoothstep(.5,.3,abs(t+1.1)))*step(-6.,k.y)*step(k.y,4.6)); } }
    r=min(r,max(abs(c.y+1.9-.9*(1.-c.x*c.x*.12))-1.1,abs(c.x)-2.6)); r=min(r,max(abs(c.y+2.6+(abs(c.x)-19.)*.10)-1.05,max(19.3-abs(c.x),abs(c.x)-25.)));
    if(r<0.&&(m<2.5||m>7.5&&m<12.5)){ m=7.; e=-r; q0=c; tone=1.; lash=0.; dye=vec4(0); } }
#endif

  // ---------- light: one sun, high on the left, as on the table
  vec3 n=normalize(vec3(-g,1.)), L=normalize(vec3(-.52,-.62,.62)); float lit=max(dot(n,L),0.), rim=pow(1.-n.z,2.)*max(0.,dot(n.xy,vec2(.7,.3)))*.35;
  float body=m<1.5?.92:m<2.5?1.02:m<3.5?1.12:m<4.5?.44:m<5.5?1.15:m<6.5?.80:m<7.5?.03:m<8.5?1.2:m<9.5?.95:m<10.5?.04:m<11.5?1.15:m<12.5?.62:m<13.5?1.25:m<14.5?.94:.62;
  float k=(.21+.98*lit+rim)*body*(m>7.5&&m<8.5?1.:tone); k*=1.-shade*.78;
#ifdef CROWD
  if(m>.5&&m<1.5) k+=.10; if(m<.5) k=far<44.?1.2:mix(.97,.80,ray)-.0006*far; if(m<.5&&abs(far-44.)<.55) k=0.;
#else
  if(m<.5){ vec2 b=(p-vec2(42.,44.))/vec2(46.,54.); k=.66-.30*smoothstep(-.7,.9,b.x*.8+b.y*.55)+.16*smoothstep(.4,1.15,length(b)); }
#endif
  bool warm=m<1.5||m>5.5&&m<6.5||m>13.5&&m<14.5;
  float ink=pow(clamp(1.-k,0.,1.),1.12), sh=smoothstep(.34,.92,ink); ink=max(0.,ink-uBright*(m<.5?.36:warm?.24:.10))*(1.-uBright*.18);      // in colour the inks do the shading, and the lines only the deepest shadows

  // ---------- the direction of the lines: over the skin, along the hair, across the cloth
  float wob=(noise(p*.23*uFine)-.5)*.42+(noise(p*.9*uFine+7.)-.5)*.13, F,f,a,f2,a2,al, grow=length(g), P=uPx;
  if(m<.5){ F=.78*uFine; f=p.y*F+wob*.6; al=p.x*F; a=F*P; f2=(p.x*.80+p.y*.6)*F; a2=a; }
  else if(m<1.5||m>7.5&&m<8.5||m>9.5&&m<12.5){ F=.74*uFine; float D=.42; vec2 b=h*uSize; f=(b.y-z*D+b.x*.05)*F+wob; al=b.x*F; a=F*P*length(vec2(D*g.x,1.-D*g.y)); f2=(b.x*.80+b.y*.60+z*.34)*F*1.04; a2=F*P*(1.+.34*grow); }
  else if(m<3.5||m>8.5&&m<9.5){ F=.92*uFine; f=q0.y*F+wob*1.1+.35*sin(q0.x*.33*uFine); al=q0.x*F*.45; a=F*P; f2=(q0.x*.55+q0.y)*F; a2=a*1.1; }
  else { F=.72*uFine; f=(q0.x*.86+q0.y*.5+z*.22)*F+wob*(m>14.5?3.2:.6); al=(q0.y*.86-q0.x*.5)*F; a=F*P*(1.+.22*grow); f2=(q0.x*-.55+q0.y*.83+z*.16)*F; a2=a; }
  float cover=clamp(ink*1.10-.045,0.,1.), K=lines(f,al,min(cover*1.16,.93),a);
  if(m>1.5&&m<3.5||m>8.5&&m<9.5) K=max(K,lines(f,99.,max(cover,(.17+.10*noise(q0*vec2(.12,1.3)))*(1.-uBright*.45)),a));           // hair is never without its strands
  if(m>8.5&&m<9.5) K=max(K,uBright*.9);
  K=max(K,lines(f2,al,clamp((cover-.56)*1.55,0.,.82),a2)*step(.5,m)); K=max(K,smoothstep(.90,.985,cover));
  // contours: where a form ends. Heavier on the side away from the sun
  if(m>.5&&m<7.5||m>12.5){ float away=.55+.75*max(0.,dot(normalize(g+1e-4),vec2(.60,.72))), wide=(m<1.5?.52:.40)*away*(1.+uBright*.7)/sqrt(uFine); K=max(K,smoothstep(wide+P,wide-P,e)); }
  if(m>6.5&&m<7.5) K=1.-glint*.92;
  if(m>7.5&&m<8.5) K=max(K*.55,dark); if(m>9.5&&m<10.5) K=1.; if(m>10.5&&m<11.5) K=max(smoothstep(.16+P,.16-P,abs(fract(q0.x/3.1+.5)-.5)*3.1)*.8,smoothstep(.35+P,.35-P,e));
  if(m>11.5&&m<12.5) K*=.25*K;
  K=clamp(max(K,lash),0.,1.); if(m<1.5||m>7.5&&m<8.5) K*=1.-gleam*.85*(1.-joy);

  // ---------- the colour plates: flat inks, with the shade cut as coarse lines
  vec3 v=dye.rgb;
  if(m>.5&&m<6.5||m>8.5&&m<9.5||m>12.5) v+=warm?vec3(0,sh*.80,0):vec3(0,0,sh*.80-.05); if(skin&&m<1.5) v.g+=flush*.75+step(.62,flush);
  vec2 tint=warm&&m>.5?dye.gb*.9:vec2(0); if(warm&&m>.5) v.gb-=dye.gb;                                           // skin is one flat colour: an even tint of red over the yellow, and dots only where it is dark or blushing
  o=vec4(K,screen(v.r),max(screen(v.g),tint.x),max(screen(v.b),tint.y));
}`;
// Any small colour drawing on nothing: its outline becomes a contour, its light and dark become lines, and its colours the nearest mixture
// of three inks. Seen out of focus it is a soft hill, and that is enough of a form for the lines to bend over
const PICTURE = `
uniform sampler2D uPic; uniform float uWarm;
const vec2 S=vec2(${THING.w}.,${THING.h}.);
vec4 pic(vec2 q){ return texture(uPic,q/S); }
float hill(vec2 q){ return textureLod(uPic,q/S,3.4).a*.55+textureLod(uPic,q/S,4.6).a*.45; }
float grey(vec3 c){ return dot(c,vec3(.30,.56,.14)); }
void main(){
  float P=uPx, w=.62; vec4 s=pic(p); float a=s.a; vec3 c=a>.01?s.rgb/a:vec3(1);
  float lo=1., hi=0.; for(int i=0;i<8;i++){ float t=float(i)*.7854; float v=pic(p+vec2(cos(t),sin(t))*w).a; lo=min(lo,v); hi=max(hi,v); }
  float contour=smoothstep(.45,.75,hi-lo);
  vec4 l=pic(p-vec2(.5,0)), r=pic(p+vec2(.5,0)), u=pic(p-vec2(0,.5)), d=pic(p+vec2(0,.5)); vec3 ex=r.rgb-l.rgb, ey=d.rgb-u.rgb; float edge=smoothstep(.26,.52,sqrt(dot(ex,ex)+dot(ey,ey)))*lo;
  float h=hill(p); vec2 g=vec2(hill(p+vec2(1,0))-hill(p-vec2(1,0)),hill(p+vec2(0,1))-hill(p-vec2(0,1)))*-7.; vec3 n=normalize(vec3(g,1.)); float lit=max(dot(n,normalize(vec3(-.52,-.62,.62))),0.);
  float F=.76*uFine, wob=(noise(p*.23*uFine)-.5)*.42+(noise(p*.9*uFine+7.)-.5)*.13, K; vec3 v; bool floor_=p.y>59.;
  if(a>.5){
    float tone=grey(c), k=(.30+.86*lit)*mix(tone,1.,.22)*1.12, ink=pow(clamp(1.-k,0.,1.),1.1), sh=smoothstep(.25,.95,ink); ink*=1.-uBright*.32; float cover=clamp(ink*1.12-.06,0.,1.);
    K=lines((p.y-h*9.+p.x*.05)*F+wob,p.x*F,min(cover*1.14,.93),F*P*1.2); K=max(K,lines((p.x*.78+p.y*.62-h*4.)*F,p.y*F,clamp((cover-.58)*1.6,0.,.82),F*P*1.1)); K=max(K,smoothstep(.84,.93,1.-tone)); K=max(K,edge*.96);
    v=clamp((1.-c-.08)*1.35,0.,1.); float grim=min(v.r,min(v.g,v.b)); v-=grim*.85; v=mix(v,smoothstep(.14,.55,v),.8).bgr; v.b=max(v.b,sh*.55-.12); if(tone<.17){ v=c.r>c.b*2.2&&c.r>.2?vec3(0,1,0):vec3(0,0,.4); K=max(K,smoothstep(.17,.13,tone)); }
  } else {                                                                                                     // the ground: a sunburst, a table, and the shadow it throws
    float ray=step(.5,fract(atan(p.y-46.,p.x-40.)*2.5465)), thrown=smoothstep(.10,.75,hill(p-vec2(5.,3.6)))*(floor_?1.:.55), ink=(floor_?.34:mix(.10,.20,ray))+thrown*.42; ink*=1.-uBright*.45;
    K=lines(p.y*F+wob*.6,p.x*F,ink,F*P); K=max(K,smoothstep(.34+P,.34-P,abs(p.y-59.))); if(thrown>.5) K=max(K,lines((p.x*.8+p.y*.6)*F,p.y*F,(thrown-.5)*.9,F*P));
    v=uWarm>.5?(floor_?vec3(1.,.16,0.):vec3(0.,0.,mix(.62,1.,ray))):(floor_?vec3(1.,1.,0.):vec3(1.,mix(.0,.62,ray),0.));
  }
  K=max(K,contour); o=vec4(K,screen(v.r),screen(v.g),screen(v.b));
}`;

// Cutting somebody out: along their outline, with a little of the paper left around it. In finished colour
const SCISSORS = () => `#version 300 es
precision highp float;
in vec2 p; out vec4 o; uniform sampler2D uPic,uWhole; uniform vec2 uUnits;${PRINTING}
void main(){
  vec2 t=p/uUnits; float a=texture(uWhole,t).r; for(int i=0;i<12;i++){ float w=float(i)*.5236; a=max(a,texture(uWhole,t+vec2(cos(w),sin(w))*1.9/uUnits).r); }
  o=vec4(inColour(uPic,t,.7/uUnits,paperGrain(p))*a,a);
}`;
// Printing the plates. grain is the paper: solid ink never covers old paper completely. u is one unit of paper, because no two plates quite meet
export const PRINTING = `
float hash(vec2 q){ q=fract(q*vec2(123.34,456.21)); q+=dot(q,q+45.32); return fract(q.x*q.y); }
float noise(vec2 q){ vec2 i=floor(q),f=fract(q); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float paperGrain(vec2 p){ return noise(p*1.5)*.6+noise(p*4.2)*.4; }
vec3 inBlack(sampler2D pic,vec2 t,float grain){ return mix(vec3(.93,.915,.87),vec3(.105,.095,.085),texture(pic,t,-.4).r*(.90+.12*grain)); }
vec3 inColour(sampler2D pic,vec2 t,vec2 u,float grain){
  float bare=smoothstep(.16,.30,grain); vec3 c=vec3(1.,.965,.88);
  c*=mix(vec3(1),vec3(1.,.76,.10),texture(pic,t-vec2(1.1,-.7)*u,-.4).g*mix(.6,1.,bare));
  c*=mix(vec3(1),vec3(.91,.20,.12),texture(pic,t-vec2(-1.2,.9)*u,-.4).b*mix(.55,1.,bare));
  c*=mix(vec3(1),vec3(.05,.52,.58),texture(pic,t-vec2(.7,1.3)*u,-.4).a*mix(.6,1.,bare));
  return c*mix(vec3(1),vec3(.13,.09,.30),texture(pic,t,-.4).r*.96);
}
`;
// The same pictures as plain canvases, for the front page people share and for the icons. null where there is no 3D
//   const pull = proofs(); g.drawImage(pull('face', look, 306, 350, true), x, y)
export function proofs() {
  const c = document.createElement('canvas'),
    gl = c.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false });
  if (!gl) return null;
  const cut = Engraver(gl, { face: 768, club: 2048, thing: 512 }),
    quad = grid(gl, 1, 1),
    { p, u } = program(
      gl,
      `#version 300 es
layout(location=0) in vec2 a; out vec2 t; void main(){ t=a; gl_Position=vec4(a.x*2.-1.,1.-a.y*2.,0,1); }`,
      `#version 300 es
precision highp float; in vec2 t; out vec4 o; uniform sampler2D uPic; uniform vec2 uUnits; uniform float uColour;${PRINTING}
void main(){ float g=paperGrain(t*uUnits); o=vec4(uColour>.5?inColour(uPic,t,1./uUnits,g):inBlack(uPic,t,g),1); }`,
    ),
    UNITS = { face: [178, 203.4], club: [362, 104], thing: [110, 110] };
  return (name, look, w, h, colour = true) => {
    if (name === 'thing') cut.thing(look.canvas, colour ? 1 : 0, look.warm);
    else cut[name](look, colour ? 1 : 0);
    c.width = Math.round(w);
    c.height = Math.round(h);
    gl.viewport(0, 0, c.width, c.height);
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, cut.pictures[name]);
    gl.uniform1i(u.uPic, 0);
    gl.uniform2f(u.uUnits, ...UNITS[name]);
    gl.uniform1f(u.uColour, colour ? 1 : 0);
    gl.bindVertexArray(quad.vao);
    gl.drawElements(gl.TRIANGLES, quad.n, gl.UNSIGNED_SHORT, 0);
    const copy = document.createElement('canvas');
    copy.width = c.width;
    copy.height = c.height;
    copy.getContext('2d').drawImage(c, 0, 0);
    return copy;
  };
}

export function Engraver(gl, { face = 512, club = 1024, thing = 320, people = 1216 } = {}) {
  const quad = grid(gl, 1, 1),
    made = {
      face: program(gl, VERTEX, '#version 300 es' + CUT + RELIEF),
      club: program(
        gl,
        VERTEX,
        '#version 300 es\n#define CROWD' + CUT + 'layout(location=1) out vec4 whole;' + RELIEF.replace('void main(){', 'void main(){ whole=vec4(1);'),
      ),
      thing: program(gl, VERTEX, '#version 300 es' + CUT + PICTURE),
      scissors: program(gl, VERTEX, SCISSORS()),
    },
    list = gl.createTexture(),
    frame = gl.createFramebuffer(),
    data = new Float32Array(ROW * ROWS * 4 * 4),
    source = texture(gl, { smooth: true }),
    size = {},
    pictures = {};
  gl.bindTexture(gl.TEXTURE_2D, list);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, ROW, ROWS * 4);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  // Every picture as fine as the screen can show it, and no finer. True when one of them has to be cut again
  function fit(wide) {
    const tall = { face: FACE.h / FACE.w, club: FIELD.h / FIELD.w, thing: 1, people: (CREW.rows * CREW.h) / (CREW.cols * CREW.w) };
    let changed = false;
    for (const [name, asked] of Object.entries(wide)) {
      const w = Math.round(asked / 32) * 32;
      for (const k of name === 'people' ? ['crew', 'plates', 'whole'] : [name]) {
        if (size[k] && Math.abs(w / size[k][0] - 1) < 0.12) continue;
        size[k] = [w, Math.round(w * tall[name])];
        blank(k, ...size[k]);
        changed = true;
      }
    }
    return changed;
  }
  function blank(name, w, h) {
    if (pictures[name]) gl.deleteTexture(pictures[name]);
    pictures[name] = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, pictures[name]);
    gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  fit({ face, club, thing, people });
  // A phone looks at every dome for every point it draws. So a picture is cut in small tiles, each with a list of only the domes that reach
  // into it, in their old order. Four times less to do
  let used = 0;
  const put = d => {
    const i = used++,
      a = (Math.floor(i / ROW) * ROW * 4 + (i % ROW)) * 4,
      b = a + ROW * 4,
      c = b + ROW * 4,
      e = c + ROW * 4,
      ink = d.ink;
    data[a] = d.x;
    data[a + 1] = d.y;
    data[a + 2] = d.rx;
    data[a + 3] = d.ry;
    data[b] = Math.cos(d.turn || 0);
    data[b + 1] = Math.sin(d.turn || 0);
    data[b + 2] = d.z;
    data[b + 3] = d.rz;
    data[c] = d.bend || 0;
    data[c + 1] = d.taper || 0;
    data[c + 2] = d.of;
    data[c + 3] = d.melt ?? 1;
    data[e] = ink ? ink[0] : 0;
    data[e + 1] = ink ? ink[1] : 0;
    data[e + 2] = ink ? ink[2] : 0;
    data[e + 3] = d.tone ?? 1;
  };
  const reach = d => {
    const k = d.of === LEAF ? 1.54 : 1.4, // see "r2>1.9" in the shader, and the ragged edge of leaves
      long = d.rx * k,
      wide = d.ry * k * (1 + Math.abs(d.taper || 0) * k) + Math.abs(d.bend || 0) * d.rx * k * k,
      c = Math.cos(d.turn || 0),
      s = Math.sin(d.turn || 0);
    return [d.x, d.y, Math.hypot(long * c, wide * s), Math.hypot(long * s, wide * c)];
  };
  // gives [[x, y, w, h, from, to], ...]. empty: also the tiles that nothing reaches
  function tiles(domes, [bx, by, bw, bh], cols, rows, empty) {
    const far = domes.map(reach),
      out = [],
      w = bw / cols,
      h = bh / rows;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const x = bx + i * w,
          y = by + j * h,
          from = used;
        far.forEach(([dx, dy, ex, ey], k) => {
          if (dx + ex > x && dx - ex < x + w && dy + ey > y && dy - ey < y + h && used < ROW * ROWS) put(domes[k]);
        });
        if (used > from || empty) out.push([x, y, w, h, from, used]);
      }
    return out;
  }
  function send() {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, list);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); // these are numbers, not a picture
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, ROW, Math.max(1, Math.ceil(used / ROW)) * 4, gl.RGBA, gl.FLOAT, data);
    used = 0;
  }
  function begin(name, w, h, fine, bright, screen = fine, to = name) {
    const { p, u } = made[name];
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pictures[to], 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, to === 'plates' ? pictures.whole : null, 0);
    gl.drawBuffers(to === 'plates' ? [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1] : [gl.COLOR_ATTACHMENT0]);
    gl.viewport(0, 0, ...size[to]);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(p);
    gl.bindVertexArray(quad.vao);
    gl.uniform2f(u.uFrame, w, h);
    gl.uniform1f(u.uPx, w / size[to][0]);
    gl.uniform1f(u.uFine, fine);
    gl.uniform1f(u.uScreen, screen);
    gl.uniform1f(u.uBright, bright);
    return u;
  }
  const stroke = () => gl.drawElements(gl.TRIANGLES, quad.n, gl.UNSIGNED_SHORT, 0);
  function end(name) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, pictures[name]);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  const cut = (u, q, tiles) => {
    gl.uniform1f(u.uSize, q.size || 1);
    gl.uniform4f(u.uHead, ...q.head);
    gl.uniform4f(u.uEye, ...q.eye);
    gl.uniform4f(u.uMouth, ...q.mouth);
    gl.uniform4f(u.uMood, ...q.mood);
    for (const [x, y, w, h, from, to] of tiles) {
      gl.uniform2i(u.uRange, from, to);
      gl.uniform4f(u.uBox, x, y, w, h);
      stroke();
    }
  };
  // everybody in his own tiles; behind them, when there is one, the park
  const group = ({ domes, people }) => {
    const all = people.map(q => [q, tiles(domes.slice(q.from, q.to), q.box, ...(q.park ? [9, 3, true] : [4, 5]))]);
    send();
    return all;
  };
  return {
    pictures,
    fit,
    get done() {
      return Object.values(made).every(q => q.done);
    },
    face(look, bright = 0) {
      const q = forms({ ...REST, ...look }),
        parts = tiles(q.domes, [0, 0, FACE.w, FACE.h], 5, 6, true);
      send();
      const u = begin('face', FACE.w, FACE.h, 1, bright);
      gl.uniform1i(u.uForms, 0);
      cut(u, q, parts);
      end('face');
    },
    club(look, bright = 0) {
      const all = group(crowd(look)),
        u = begin('club', FIELD.w, FIELD.h, FIELD.fine, bright, FIELD.screen);
      gl.uniform1i(u.uForms, 0);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      for (const [q, parts] of all) cut(u, q, parts);
      end('club');
    },
    crew(look, who) {
      const all = group(crew(look, who)),
        w = CREW.cols * CREW.w,
        h = CREW.rows * CREW.h;
      let u = begin('club', w, h, FIELD.fine, 1, FIELD.screen, 'plates');
      gl.uniform1i(u.uForms, 0);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      for (const [q, parts] of all) cut(u, q, parts);
      u = begin('scissors', w, h, 1, 1, 1, 'crew');
      gl.uniform1i(u.uPic, 0);
      gl.uniform1i(u.uWhole, 1);
      gl.uniform2f(u.uUnits, w, h);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, pictures.whole);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, pictures.plates);
      gl.clear(gl.COLOR_BUFFER_BIT);
      for (const i of who) {
        gl.uniform4f(u.uBox, (i % CREW.cols) * CREW.w, Math.floor(i / CREW.cols) * CREW.h, CREW.w, CREW.h);
        stroke();
      }
      end('crew');
    },
    thing(canvas, bright = 0, warm = false) {
      upload(gl, source, canvas, { smooth: true, premultiply: true });
      const u = begin('thing', THING.w, THING.h, 0.96, bright);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, source);
      gl.uniform1i(u.uPic, 0);
      gl.uniform1f(u.uWarm, warm ? 1 : 0);
      gl.uniform4f(u.uBox, 0, 0, THING.w, THING.h);
      stroke();
      end('thing');
    },
  };
}
