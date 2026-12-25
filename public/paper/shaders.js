// What the graphics card runs. Points are in page units: the page is 390 across and 664 down.
const TOP = `#version 300 es
precision highp float; precision highp int;
uniform vec2 uPage,uMouth; uniform float uT,uWet,uSunny;`;

// wet(p): 0 where the page is still ink, 1 where the colour from his mouth has reached. morning(p): the light in the room.
const INKS = `
float h1(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float wet(vec2 p){
  if(uWet<=0.) return 0.; if(uWet>=1999.) return 1.;
  float d=distance(p,uMouth); if(d>uWet*1.45+4.) return 0.;
  float n=(n2(p*.045)+.5*n2(p*.11)+.25*n2(p*.31)-.87)*min(uWet*.35,70.);
  return smoothstep(-1.5,2.5,uWet-d-n);
}
float morning(vec2 p){                                               // sun through a barred window, with a branch moving outside it
  if(uSunny<=0.) return 1.;
  vec2 q=mat2(.90,.40,-.34,.94)*(p-vec2(170.,210.))/118.; q.x+=.03*sin(uT*.21);
  float patchy=smoothstep(-2.5,-2.05,q.x)*smoothstep(2.35,1.9,q.x)*smoothstep(-2.6,-2.1,q.y)*smoothstep(3.1,2.4,q.y);
  float bars=smoothstep(.74,.97,abs(fract(q.x*1.15+.18)-.5)*2.), cross=smoothstep(.90,.99,abs(fract(q.y*.40+.33)-.5)*2.);
  vec2 sway=vec2(sin(uT*.43)*.10+sin(uT*1.1)*.03,cos(uT*.31)*.08);
  float leaf=n2(q*2.3+sway*2.)*.6+n2(q*5.7+sway*4.+7.)*.4; leaf=smoothstep(.36,.56,leaf+.20*smoothstep(-1.2,1.6,q.x+q.y*.6));
  return mix(1.,.56+.56*patchy*(1.-.42*max(bars,cross))*mix(.42,1.,leaf),uSunny);
}
float gently(float light,float k){ return light>1.?light:mix(light,1.-(1.-light)*.46,k); }           // bright paper throws softer shadows
float lit(vec3 n){ vec3 L=normalize(vec3(-.42,.55,.86)); float d=dot(normalize(n),L)-L.z; return clamp(1.+d*1.55,.42,1.2); }`;

// How the sheet is shaped and held, and so where each point of it lands on the screen.
const SPACE = `
uniform vec4 uView; uniform vec3 uRot; uniform float uPuff,uShake,uFold,uWave; uniform vec2 uHa[8];
float bend(vec2 p){
  vec2 q=clamp(p/uPage,0.,1.); float z=0.;
  z+=30.*pow(q.x,4.)*pow(q.y,5.)+9.*pow(1.-q.x,5.)*pow(1.-q.y,4.);                       // corners that have been handled
  z-=5.*exp(-abs(p.y-uPage.y*.5)/7.)+3.*exp(-abs(p.x-uPage.x*.5)/6.);                    // folded twice to fit a letterbox
  z+=uPuff*66.*pow(sin(3.14159*q.x),1.1)*pow(sin(3.14159*q.y),1.1);                      // cheeks full of air
  z+=uShake*1.7*sin(p.x*.085+uT*57.)*sin(p.y*.06-uT*49.);                                // trembling
  z+=uWave*(17.*sin(p.y*.015-uT*7.)+8.*sin(p.x*.022+p.y*.011-uT*5.3));                   // moved through the air
  float d=distance(p,uMouth);
  for(int i=0;i<8;i++){ float a=uHa[i].x; if(a<0.||a>3.) continue; float f=d-a*620.; z+=uHa[i].y*25.*sin(f*.052)*exp(-f*f/9000.)*exp(-a*1.7); }   // every "ha" is a ring
  return z;
}
vec4 place(vec2 p,float z){
  float y=p.y-uPage.y*.5; vec3 v=vec3(p.x-uPage.x*.5,y,z); float c,s;
  if(y>0.&&uFold>0.){ c=cos(uFold); s=sin(uFold); v.yz=vec2(y*c+z*s,z*c-y*s); }           // the lower half, folded away behind
  v.y=-v.y; c=cos(uRot.z); s=sin(uRot.z); v.xy=mat2(c,s,-s,c)*v.xy; c=cos(uRot.x); s=sin(uRot.x); v.yz=mat2(c,s,-s,c)*v.yz; c=cos(uRot.y); s=sin(uRot.y); v.xz=mat2(c,-s,s,c)*v.xz;
  float w=1.-v.z/1500.; return vec4(v.xy*uView.xy+uView.zw*w,0.,w);
}
vec3 normalAt(vec2 p,float z){
  float e=3.; vec3 n=normalize(vec3(-(bend(p+vec2(e,0))-z)/e,(bend(p+vec2(0,e))-z)/e,1.));
  if(p.y>uPage.y*.5&&uFold>0.){ float c=cos(uFold),s=sin(uFold); n.yz=vec2(n.y*c-n.z*s,n.z*c+n.y*s); }
  return n;
}`;

const SCREEN =
  TOP +
  `
out vec2 q; void main(){ q=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(q*2.-1.,0,1); }`;

// The table, and what it turns into. In the one minute the sun is a clock: 60 rays, and the ones you laughed through stay lit.
export const room = [
  SCREEN,
  TOP +
    INKS +
    `
in vec2 q; out vec4 o;
uniform vec2 uRes,uAt,uHub; uniform vec3 uWood; uniform float uS,uClock,uHand; uniform vec3 uTable,uSunA,uSunB,uLit; uniform vec4 uRays[15];
void main(){
  vec2 d=(q*uRes-uAt)/uS; d.y=-d.y; float k=wet(uMouth+d*.86); vec3 c=vec3(0);
  if(k<1.){
    vec2 p=(q*uRes-uWood.xy)/uWood.z; p.y=-p.y; p+=uMouth;                                             // the table stays where it is when the paper moves
    vec2 w=p*vec2(1.,1.)+vec2(40.,-30.); float r=length((q-.5)*vec2(1.,1.15)), row=w.y/152., plank=floor(row), v=fract(row);
    float wave=n2(vec2(w.x*.0055+plank*9.3,v*2.6+plank*4.)), grain=n2(vec2(w.x*.010+plank*17.,v*34.+wave*13.)), pore=n2(vec2(w.x*.055+plank*31.,v*150.+wave*30.));
    float joint=smoothstep(0.,.018,v)*smoothstep(1.,.988,v), end=fract((w.x+plank*233.)/760.); joint*=mix(1.,smoothstep(0.,.0035,end)*smoothstep(1.,.9975,end),.9);
    c=uTable*(.80+.16*h1(vec2(plank,3.))+.34*grain+.12*pore)*mix(.34,1.,joint)*(1.06-.52*smoothstep(.2,.85,r)); c*=mix(1.,1.42,(morning(p+vec2(-16,-26))-.56)*1.5);
  }
  if(k>0.){
    vec2 h=uMouth+d-uHub; float a=fract(atan(h.x,-h.y)/6.2831853+1.), r=length(h);
    vec3 sun=mix(uSunA,uSunB,smoothstep(.46,.54,abs(fract(a*16.-uT*.06)-.5)*2.));
    if(uClock>0.){
      float x=a*60.; int i=min(59,int(x)); float f=fract(x), on=uRays[i>>2][i&3], edge=fwidth(x)*1.2;
      vec3 ray=mix(mix(vec3(.965,.565,.10),vec3(.935,.515,.07),float(i&1)),uLit,on); ray*=1.-.13*(1.-smoothstep(0.,.05+edge,min(f,1.-f)));
      float hand=smoothstep(.9,0.,abs(x-uHand)); ray=mix(ray,vec3(1.),hand*.85); sun=mix(sun,ray,uClock);
    }
    c=mix(c,sun*(1.04-.12*smoothstep(200.,900.,r)),k);
  }
  o=vec4(c,1);
}`,
];

export const shadow = [
  TOP +
    SPACE +
    `
layout(location=0) in vec2 a; out vec2 p; uniform vec2 uDrop; uniform float uTall;
void main(){ p=mix(vec2(-150.),vec2(uPage.x,uTall)+150.,a); gl_Position=place(p+uDrop,-30.); }`,
  TOP +
    INKS +
    `
in vec2 p; out vec4 o; uniform float uSoft,uTall,uDark,uDust;
void main(){
  vec2 h=vec2(uPage.x,uTall)*.5, d=abs(p-h)-h+uSoft*.35; float s=length(max(d,0.))+min(max(d.x,d.y),0.); o=vec4(0,0,0,uDark*(1.-smoothstep(-uSoft*.5,uSoft,s)));
  if(uDust>0.&&uDust<1.){                                              // it lands, and a little dust comes out from under it
    float out1=(1.-pow(1.-uDust,3.))*96., n=n2(p*.031+uDust)*.65+n2(p*.09-uDust*1.7)*.35, k=smoothstep(out1+26.,out1-30.,s+n*46.-14.)*smoothstep(-30.,14.,s);
    k*=pow(1.-uDust,1.4)*(.25+n)*.78; o=vec4(vec3(.66,.65,.68)*k,k)+o*(1.-k);
  }
}`,
];

const ONPAGE =
  TOP +
  SPACE +
  `
layout(location=0) in vec2 a; uniform vec4 uBox; out vec2 p; out vec3 n;
void main(){ p=uBox.xy+a*uBox.zw; float z=bend(p); n=normalAt(p,z); gl_Position=place(p,z); }`;

// Breakfast: cut-outs of rendered things (tools/paper/table.py), grey like everything else until the colour reaches them.
export const prop = [
  TOP +
    SPACE +
    `
layout(location=0) in vec2 a; uniform vec4 uBox,uCut; uniform vec2 uHop; out vec2 p,t;
void main(){ vec2 q=a-.5; float c=cos(uHop.x),s=sin(uHop.x); q=mat2(c,s,-s,c)*q*(1.+uHop.y*.05); p=uBox.xy+(q+.5)*uBox.zw-vec2(0.,uHop.y*9.); t=uCut.xy+a*uCut.zw; gl_Position=place(p,-30.); }`,
  TOP +
    INKS +
    `
in vec2 p,t; out vec4 o; uniform sampler2D uPic; uniform float uShow;
void main(){ vec4 c=texture(uPic,t); float k=wet(p); float l=dot(c.rgb,vec3(.30,.56,.14)); vec3 g=l*(1.-.28*l)*vec3(.88,.90,.96)*mix(1.,morning(p),.6); o=vec4(mix(g,c.rgb,k),c.a)*uShow; }`,
];

export const steam = [
  TOP +
    SPACE +
    `
layout(location=0) in vec2 a; uniform vec4 uBox; out vec2 t; void main(){ t=vec2(a.x,1.-a.y); gl_Position=place(uBox.xy+a*uBox.zw,8.); }`,
  TOP +
    INKS +
    `
in vec2 t; out vec4 o; uniform float uShow;
void main(){
  float x=t.x-.5+(n2(vec2(t.y*2.2-uT*.32,2.))-.5)*.62*t.y, wide=.05+.17*t.y; float wisp=n2(vec2(x*9.+1.,t.y*3.4-uT*.62))*n2(vec2(x*17.+5.,t.y*6.5-uT*.95));
  float a=exp(-x*x/(wide*wide))*smoothstep(0.,.10,t.y)*smoothstep(1.,.30,t.y)*wisp*1.15; o=vec4(vec3(1.),1.)*clamp(a,0.,1.)*.62*uShow;
}`,
];

export const sheet = [
  ONPAGE,
  TOP +
    INKS +
    `
in vec2 p; in vec3 n; out vec4 o; uniform sampler2D uGrey,uTint; uniform float uInk;
void main(){
  float zig=abs(fract(p.x/4.4)-.5)*3.6; if(p.y<zig||p.y>uPage.y-zig) discard;
  vec2 t=p/uPage; vec3 g=mix(vec3(.866,.847,.8),texture(uGrey,t,-.6).rgb,smoothstep(uInk+3.,uInk-3.,p.y)); float k=wet(p), e=k*(1.-k)*4.;
  o=vec4(mix(g*morning(p),texture(uTint,t,-.6).rgb,k)*(1.-.35*e)*gently(lit(n),k),1);
}`,
];

// A loose photograph of him, lying on the table while he listens. uCard: its middle and height in pixels, and how it leans.
export const snap = [
  TOP +
    `
layout(location=0) in vec2 a; uniform vec2 uRes; uniform vec4 uCard; uniform vec3 uWood; out vec2 t,p;
void main(){
  t=(a-.5)*vec2(1.5,1.6); float c=cos(uCard.w),s=sin(uCard.w); vec2 q=uCard.xy+vec2(t.x*c-t.y*s,t.x*s+t.y*c)*uCard.z;
  p=(q-vec2(uWood.x,uRes.y-uWood.y))/uWood.z+uMouth; gl_Position=vec4(q.x/uRes.x*2.-1.,1.-q.y/uRes.y*2.,0,1);
}`,
  TOP +
    INKS +
    `
in vec2 t,p; out vec4 o; uniform sampler2D uPic,uTag; uniform vec4 uCard; uniform float uShow;
float edge(vec2 q,vec2 h){ vec2 d=abs(q)-h; return length(max(d,0.))+min(max(d.x,d.y),0.); }
bool within(vec2 q){ return min(q.x,q.y)>0.&&max(q.x,q.y)<1.; }
void main(){
  const vec2 H=vec2(.41,.5); float px=1./uCard.z, high=1.+(1.-uShow)*5., on=smoothstep(px,-px,edge(t,H)-.004), dark=(1.-smoothstep(-.03,.06*high,edge(t-vec2(.016,.028)*high,H)))*.62/high;
  vec2 f=(t-vec2(0.,-.037))/vec2(.74,.8457)+.5, g=(t-vec2(0.,.441))/vec2(.74,.1069)+.5; vec3 c=vec3(.925,.91,.87);
  if(within(f)){ float l=dot(texture(uPic,f).rgb,vec3(.34,.5,.16)); c=vec3(1.,.985,.95)*(.02+.95*smoothstep(.03,.97,l)); }
  else if(within(g)) c=mix(c,vec3(.12,.11,.15),texture(uTag,g).a*.88);
  c*=mix(1.,morning(p),.85)*(1.03-.10*(t.x+t.y)); c+=.085*smoothstep(.13,.0,abs(t.x*.86+t.y*.5+.06))*step(.0,on);                // glossy paper
  o=(vec4(c,1.)*on+vec4(0,0,0,dark)*(1.-on))*min(1.,uShow*4.);
}`,
];

// A picture made of printer's dots: one black screen before, four coloured ones after.
export const photo = [
  ONPAGE,
  TOP +
    INKS +
    `
in vec2 p; in vec3 n; out vec4 o; uniform sampler2D uPic; uniform vec4 uBox; uniform float uCell,uInk; uniform vec3 uFrame;
vec3 pic(vec2 c){ return texture(uPic,(c-uBox.xy)/uBox.zw).rgb; }
vec2 cell(float a,out mat2 R){ R=mat2(cos(a),sin(a),-sin(a),cos(a)); return R*p/uCell; }
float spot(vec2 r,float v){                                            // on a small or slow screen a dot is smaller than a pixel: show the plain grey instead
  float d=length(fract(r)-.5), q=sqrt(clamp(v,0.,1.))*.74, a=length(vec2(dFdx(r.x),dFdy(r.x))), w=a*.8+.02;
  return mix(smoothstep(q+w,q-w,d)*step(.02,v),1.-pow(1.-clamp(v,0.,1.),1.75),smoothstep(.27,.44,a));
}
float black(vec3 s){ return min(min(1.-s.r,1.-s.g),1.-s.b)*.75; }
void main(){
  float pr=smoothstep(uInk+3.,uInk-3.,p.y), k=wet(p); if(pr<.01&&k<.01) discard;
  mat2 R; vec2 r=cell(.785,R); vec3 s=pic(transpose(R)*(floor(r)+.5)*uCell); float l=clamp((dot(s,vec3(.34,.5,.16))-.1)*1.2,0.,1.);
  vec3 g=mix(vec3(.93,.915,.87),vec3(.105,.095,.085),spot(r,pow(1.-l,1.12)*1.06)), c=vec3(1.,.985,.94);
  if(k>0.){
    r=cell(.262,R); s=pic(transpose(R)*(floor(r)+.5)*uCell); c*=mix(vec3(1),vec3(.02,.66,.9),spot(r,1.-s.r-black(s)));
    r=cell(1.309,R); s=pic(transpose(R)*(floor(r)+.5)*uCell); c*=mix(vec3(1),vec3(.93,.1,.5),spot(r,1.-s.g-black(s)));
    r=cell(0.,R); s=pic((floor(r)+.5)*uCell); c*=mix(vec3(1),vec3(1.,.86,.06),spot(r,1.-s.b-black(s)));
    r=cell(.785,R); s=pic(transpose(R)*(floor(r)+.5)*uCell); c*=mix(vec3(1),vec3(.12,.09,.1),spot(r,black(s))); c=mix(c,pic(p),.5);
  }
  vec2 b=min(p-uBox.xy,uBox.xy+uBox.zw-p); float rim=1.-smoothstep(.9,1.5,min(b.x,b.y)); g=mix(g,vec3(.11,.1,.09),rim); c=mix(c,uFrame,rim);
  o=vec4(mix(mix(vec3(.866,.847,.8),g,pr)*morning(p),c,k)*gently(lit(n),k),1);
}`,
];

// Every word is a small card cut from one picture of all the words, so each can be printed, shaken or dropped by itself.
export const word = [
  TOP +
    SPACE +
    `
layout(location=0) in vec2 a; layout(location=1) in vec4 iP; layout(location=2) in vec4 iS; layout(location=3) in vec4 iT; layout(location=4) in vec4 iC;
out vec2 t,p; out vec3 n; out vec4 c; flat out float m;
void main(){
  vec2 q=(a-.5)*iS.xy*iP.w; float s=sin(iP.z),k=cos(iP.z); p=iP.xy+vec2(q.x*k-q.y*s,q.x*s+q.y*k);
  vec2 on=step(vec2(0),p)*step(p,uPage); float z=bend(p); n=normalAt(p,z); t=mix(iT.xy,iT.zw,a); c=vec4(iC.rgb,iS.w); m=iC.a; gl_Position=place(p,z*on.x*on.y+iS.z);
}`,
  TOP +
    INKS +
    `
in vec2 t,p; in vec3 n; in vec4 c; flat in float m; out vec4 o; uniform sampler2D uAtlas;
void main(){
  vec4 s=texture(uAtlas,t,-.6); if(m>1.5){ o=vec4(s.rgb*(m>2.5?lit(n):1.),s.a)*c.a; return; }   // 2: already in colour, 3: and lying on the page
  float a=s.a*c.a; vec3 k=m>.5?c.rgb:mix(vec3(.11,.1,.09),c.rgb,wet(p)); o=vec4(k*lit(n)*a,a);   // 1: always its own colour, 0: ink until it is wet
}`,
];

// The press: a cylinder of raised metal letters, mirrored as type is, with an inking roller running against it.
export const press = [
  `#version 300 es
precision highp float;
layout(location=0) in vec2 a; uniform vec2 uBand; void main(){ gl_Position=vec4(a.x*2.-1.,mix(uBand.x,uBand.y,a.y),0,1); }`,
  `#version 300 es
precision highp float;
out vec4 o; uniform vec2 uRes,uRoll,uInker; uniform float uTurn,uPx; uniform sampler2D uType;
float relief(vec2 t){ return texture(uType,t).r; }
float shine(float y,float at,float wide){ return smoothstep(wide,0.,abs(y-at)); }
void main(){
  vec2 s=gl_FragCoord.xy; float ends=1.-.62*pow(abs(s.x/uRes.x*2.-1.),3.);
  float top=uRoll.x+uRoll.y; if(s.y>top){ o=vec4(0,0,0,.62*exp(-(s.y-top)/(uPx*8.))); return; }            // the shadow it throws on the sheet
  float h=clamp((s.y-uRoll.x)/uRoll.y,-1.,1.), a=asin(h), round=cos(a); vec2 t=vec2(s.x-uRes.x*.5,(a+uTurn)*uRoll.y)/(uPx*232.); float e=1./420.;
  float m=smoothstep(.35,.65,relief(t)), gx=relief(t+vec2(e,0))-relief(t-vec2(e,0)), gy=relief(t+vec2(0,e))-relief(t-vec2(0,e));
  vec3 n=normalize(vec3(-gx*1.8,sin(a)-gy*1.8*round,round+gy*1.8*sin(a))), L=normalize(vec3(-.45,.62,.64)), H=normalize(L+vec3(0,0,1));
  float light=max(dot(n,L),0.), spark=pow(max(dot(n,H),0.),46.), limb=smoothstep(.02,.62,round);
  vec3 c=mix(vec3(.50,.51,.55)*(.05+light*light),vec3(.050,.048,.056)*(.5+light),m); c+=spark*mix(.36,.95,m)+shine(n.y,.46,.10)*mix(.16,.34,m)*(1.-m*.3); c*=ends*mix(.12,1.,limb);
  float rub=uInker.x+uInker.y;                                       // rubber, black and wet
  c*=mix(1.,.18,smoothstep(uPx*16.,0.,s.y-rub));
  if(s.y<rub){ float y=clamp((s.y-uInker.x)/uInker.y,-1.,1.), b=asin(y), grain=relief(vec2(s.x*.0007,(b-uTurn*2.2)*.12)); c=vec3(.030,.029,.034)*(1.+.8*y)*smoothstep(1.,.9,y)+shine(y,.55,.13)*(.40+.12*grain)*ends+shine(y,.83,.05)*.14; }
  if(s.y<uInker.x) c=mix(vec3(.108,.112,.132),c,smoothstep(-uPx*5.,0.,s.y-uInker.x));                      // the body of the machine
  o=vec4(c,1);
}`,
];
