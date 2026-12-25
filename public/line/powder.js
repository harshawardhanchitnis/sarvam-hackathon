// Paints rice flour and coloured powder on swept, damp ground in front of a door, lit from low down.
//
//   const paint = openPowder(canvas);            // null when the browser has no WebGL 2
//   paint.setShape(shape);                       // from shape.js
//   paint.ink                                    // Float32Array, 4 per point: born, half width, voice, dyed (times in seconds)
//   paint.inked(from, to)                        // sends that part to the graphics card
//   paint.setVoice(i, '#ffc021', light)          // light: 1 is normal, 0.3 is held back, 1.6 is lit
//   paint.fill(id, time, '#b3124f')              // from then on a loop of the line fills with colour. paint.empty(id, time) takes it away
//   paint.draw({ time, cam, light, ... })
//
// Everything is worked out from `time`, so a picture can be made for any moment, in any order. The page uses that to
// replay a voice, and the film uses it to step frame by frame.

export const NEVER = 1e6;                                              // later than any clock here will reach
const WIDE = 1024, GRAINS = 64, CROSS = 9, RUN = 24;                   // texture width, grains across a tile, points across the ridge, points in a run
const FLOUR = [.97, .92, .82];
export const linear = hex => [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec4 uCam, uTurn, uLens; uniform vec2 uShift; uniform float uT;
uniform vec4 uSweep;                                                   // direction, where the broom is, how ragged its edge is
float hash(float n){ n = fract(n*.1031); n *= n+33.33; n *= n+n; return fract(n); }
float hash2(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash2(i), hash2(i+vec2(1,0)), f.x), mix(hash2(i+vec2(0,1)), hash2(i+vec2(1,1)), f.x), f.y); }
// The camera leans over the floor. uCam: x, y, distance. uTurn: cos and sin of its roll, sin and cos of its lean.
vec4 project(vec3 P){ vec2 d = P.xy-uCam.xy, r = vec2(d.x*uTurn.x+d.y*uTurn.y, d.y*uTurn.x-d.x*uTurn.y);
  float w = max(.02, (uCam.z-r.y*uTurn.z-P.z*uTurn.w)/uCam.z); return vec4(r.x*uLens.x+uShift.x*w, (P.z*uTurn.z-r.y*uTurn.w)*uLens.y+uShift.y*w, (w-1.)*.4*w, w); }
`;
const PATH = `
uniform sampler2D uPath, uInk, uVoices; uniform int uN, uFrom, uDir;    // a stretch starts at uFrom and runs up or down the line
int round_(int i){ i %= uN; return i < 0 ? i+uN : i; }
ivec2 cell(int i){ i = round_(i); return ivec2(i%${WIDE}, i/${WIDE}); }
`;
const LIGHT = `
uniform sampler2D uGrain, uLeaves, uCloud, uLoops, uFills; uniform vec3 uSun, uSunCol, uSky, uGlow, uLamp, uLampCol, uPool, uDiyaCol; uniform vec4 uDiya, uBird; uniform float uDapple, uGrainPx, uVignette, uG, uReach, uDiyaFar; uniform vec2 uPix, uFoot;          // uG: the width of one grain
const vec3 EAST = vec3(.36, -.74, .57);                                // the side the day comes from
vec4 grainAt(vec2 p){ vec4 g = texture(uGrain, p/(uG*${GRAINS}.)); g.xy = g.xy*2.-1.; return g; }
vec4 cloud(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return texture(uCloud, (i+f+.5)/256.); }          // four soft noises for the price of one look
vec3 at(vec2 a, float z){ float ry = (z*(uTurn.z+a.y*uTurn.w/uCam.z)-a.y)/(uTurn.w-a.y*uTurn.z/uCam.z), rx = a.x*(1.-(ry*uTurn.z+z*uTurn.w)/uCam.z); return vec3(uCam.xy+vec2(rx*uTurn.x-ry*uTurn.y, rx*uTurn.y+ry*uTurn.x), z); }
vec2 turned(vec2 v){ return vec2(v.x*uTurn.x-v.y*uTurn.y, v.x*uTurn.y+v.y*uTurn.x); }
float left(vec2 p, float id){ return uSweep.w <= 0. ? 1. : step(id, clamp((dot(p, uSweep.xy)-uSweep.z)/uSweep.w+cloud(p*3.).x*.7, .012, 1.)); }          // a broom always leaves a few grains
// The shadow of a sparrow that flies over. uBird: where it is, which way it flies, and how its wings stand (0: there is none)
float bird(vec2 p){ if(uBird.w == 0.) return 1.; float c = cos(uBird.z), s = sin(uBird.z); vec2 q = p-uBird.xy; q = vec2(q.x*c+q.y*s, abs(q.y*c-q.x*s))/1.25; if(dot(q, q) > 9.) return 1.;
  float wing = abs(uBird.w), body = length(q*vec2(.62, 2.3))-.52, head = length(q-vec2(.86, 0.))-.24, tail = max(abs(q.x+1.12)-.42, q.y-.13-.20*(-q.x-.75)), y = q.y/wing, w = max(abs(q.x-.10+.42*y*y-.16*y)-.44*(1.-.62*y), y-1.75); return 1.-.94*smoothstep(.12, -.12, min(min(body, head), min(tail, w))); }
float leaves(vec2 p){ if(uDapple <= 0.) return 1.; vec2 s = vec2(sin(uT*.61)+.6*sin(uT*.93+1.), cos(uT*.47)+.5*sin(uT*1.21))*.012;
  float a = textureLod(uLeaves, p*.027+s+.3, 1.1).r, b = textureLod(uLeaves, p.yx*vec2(-.021,.021)+s*1.7+.71, 2.6).r; float m = dot(p-uPool.xy, vec2(.50, .866))/(uPool.z*1.05); return bird(p)*(1.-uDapple*clamp(a*.85+b*.5, 0., 1.))*(.55+.70*exp(-m*m)); }                // palm shadows, and a broad band of sun
float pool(vec2 p){ vec2 d = p-uPool.xy; float r = dot(d, d)/(uPool.z*uPool.z); return 1./(1.+r*(.55+r*.75)); }                       // the lamp lights the work, and little else
vec3 diya(vec3 N, vec3 P, float soft){ if(uDiya.w <= 0.) return vec3(0.); vec3 l = uDiya.xyz-P; float d = dot(l, l); return uDiyaCol*(uDiya.w*max(0., (dot(N, l*inversesqrt(d))+soft)/(1.+soft))/(.8+d*.42*uDiyaFar)); }
vec3 litBy(vec3 tint, vec3 N, vec3 P, float open, float soft, float sun, float near){           // soft: how much light goes round a corner. sun, near: how much of the sun and of the lamp gets here
  vec3 l = uLamp-P; float d = dot(l, l), nl = max(0., (dot(N, l*inversesqrt(d))+soft)/(1.+soft)), ns = max(0., (dot(N, uSun)+soft)/(1.+soft));
  return tint*(mix(uSky*.55, uSky*1.2+uGlow, .5+.5*dot(N, EAST))*open+uSunCol*ns*sun+uLampCol*nl*near+diya(N, P, soft)); }
float sunAt(vec2 p){ return uSunCol.r+uSunCol.g > .004 ? leaves(p) : 0.; }
vec3 lit(vec3 tint, vec3 N, vec3 P, float open, float soft){ return litBy(tint, N, P, open, soft, sunAt(P.xy), pool(P.xy)); }
vec4 finish(vec3 c, float a){ vec2 q = gl_FragCoord.xy*uPix-.5; c *= (1.-uVignette*dot(q, q)*1.7)*(1.-uFoot.y*smoothstep(abs(uFoot.x), abs(uFoot.x)*.35, (uFoot.x < 0. ? q.x : q.y)+.5)); c = 1.-exp(-c*1.35); c = pow(c, vec3(.4545)); return vec4(c+(hash2(gl_FragCoord.xy+fract(uT)*61.)-.5)*.014, a); }
// One look for everything made of powder. h: how high it is heaped here, 0 to 1. slope: which way it falls away.
vec4 powder(vec3 P, float h, vec2 slope, float loose, vec3 dye, float dyed, float glow, vec4 g){
  float near = smoothstep(.9, 2.6, uGrainPx), clods = smoothstep(.35, 1.1, uGrainPx), e = fwidth(h)+.02; vec4 k = cloud(P.xy*7.1+.3)-.5; h += k.r*.42*clods*smoothstep(0., .2, h);
  float solid = mix(smoothstep(.02, .02+e*2., h), smoothstep(.13, .13+max(.10, e*1.2), h+(g.b-.42)*.26*near), near); loose *= .25+1.5*smoothstep(.35, .75, cloud(P.xy*5.3).y);
  float stray = mix(loose*.5, step(g.a, loose)*smoothstep(.44, .62, g.b), near), a = max(solid, stray); if(a < .03) discard;
  float own = fract(g.a*37.7); vec3 rice = vec3(.96, .91, .81)*(.92+.12*own), tint = dye*(.80+.42*own);
  tint = mix(rice, mix(tint, rice, step(.955, fract(g.a*91.3))*(.25+.45*near)), dyed*step(fract(g.a*13.7), dyed*1.2));
  vec3 N = normalize(vec3(slope*1.05+k.ba*.75*clods*solid+g.xy*(.50*near*(1.-.3*solid)), 1.)); float open = mix(.62, 1., smoothstep(0., .7, h));
  vec3 c = lit(tint, N, P, open, .32)+tint*glow;
  vec3 facet = normalize(vec3(fract(g.a*57.1)-.5, fract(g.a*131.3)-.5, .55)), ray = normalize(uLamp-P+vec3(0, 0, 1.));
  c += (uLampCol+uSunCol)*.9*near*step(.955, fract(g.a*7.31))*pow(max(0., dot(facet, normalize(ray+vec3(uTurn.y*.4, -uTurn.z*.6, 1.)))), 60.);
  return finish(c, a); }
// Coloured powder in a loop: dropped in the middle and pushed outwards with the fingers. So it lies thick here and thin there,
// in two tones, and a little of it ends up on the flour. away: how far from the line. Gives the colour, and how much of the ground it hides.
vec4 pigment(vec2 p, float away, vec4 k, float fine){
  vec2 m = p/(2.*uReach)+.5; if(uReach <= 0. || any(lessThan(m, vec2(0.))) || any(greaterThan(m, vec2(1.)))) return vec4(0.);
  int id = int(texelFetch(uLoops, ivec2(m*vec2(textureSize(uLoops, 0))), 0).r*255.+.5); vec4 q = texelFetch(uFills, ivec2(id, 0), 0); float age = uT-q.x; if(id == 0 || age <= 0.) return vec4(0.);
  vec4 w = texelFetch(uFills, ivec2(id, 1), 0); vec2 way = vec2(cos(w.w), sin(w.w)); vec4 a = cloud(p*1.7+w.w*3.), b = cloud(p*7.3+w.w), c = cloud(vec2(dot(p, way)*1.3, dot(p, vec2(-way.y, way.x))*6.5)+w.w);
  float u = min(1., age/1.6), front = 1.08-1.08*u*(2.-u), thick = clamp(.60+.75*(a.x-.5)+.40*(c.x-.5)+.30*dot(p-w.xy, way)/w.z, 0., 1.);
  float full = smoothstep(-.10, .30, away+(a.y-.5)*.34+(b.y-.5)*.16)*mix(.52, 1.12, thick)*smoothstep(front-.14, front+.10, away+(a.z-.5)*.20+(k.a-.5)*.20)*(1.-smoothstep(0., .5, uT-texelFetch(uFills, ivec2(id, 2), 0).x-k.a*.2)); full = clamp(full, 0., 1.);
  float on = mix(full, max(smoothstep(.10, .34, k.b)*step(fract(k.a*13.7), full*1.05), smoothstep(.62, .98, full)), fine)*left(p, k.a), tone = clamp(.5+.9*(a.w-.5)+.7*(b.z-.5)+.55*(fract(k.a*37.7)-.5), 0., 1.);
  vec3 own = mix(q.yzw*q.yzw*.55+q.yzw*.30, q.yzw*1.22+.035*(q.y+q.z+q.w), tone); own = mix(own, vec3(.90, .84, .74), step(.965, fract(k.a*91.3))*.7*fine); return vec4(own, on); }
`;
const FULL = `void main(){ vec2 p = vec2(float((gl_VertexID<<1)&2), float(gl_VertexID&2)); gl_Position = vec4(p*2.-1., 0., 1.); }`;

const PROGRAMS = {
  // Packed grains: which way each faces, how high it stands, and a number of its own.
  bakeGrain: [`#version 300 es\n${FULL}`, `#version 300 es
precision highp float; uniform vec2 uSize; out vec4 o;
vec3 h3(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q, q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
void main(){ vec2 p = gl_FragCoord.xy/uSize*${GRAINS}., i = floor(p); float d = 9.; vec2 at = vec2(0); float id = 0., r = 1.;
  for(int y = -1; y < 2; y++) for(int x = -1; x < 2; x++){ vec2 c = i+vec2(x, y); vec3 h = h3(mod(c, ${GRAINS}.)); vec2 v = p-(c+.15+.7*h.xy); float size = .50+.30*h.z, a = h.x*6.28, s = 1.+.35*(h.y-.5); vec2 u = mat2(cos(a), sin(a), -sin(a), cos(a))*v*vec2(s, 1./s); float e = length(u)/size; if(e < d){ d = e; at = v/size; id = fract(h.x*7.+h.y*13.+h.z*29.); } }
  o = vec4(clamp(at, -1., 1.)*.5+.5, max(0., 1.-d*d), id); }`],
  // Bare ground for a browser that couldn't fetch the picture of it. Tone, shine, slope; one tile that joins up with itself.
  bakeFloor: [`#version 300 es\n${FULL}`, `#version 300 es
precision highp float; uniform vec2 uSize; out vec4 o;
float h(vec2 p, float w){ p = mod(p, w); vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n(vec2 p, float w){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i, w), h(i+vec2(1,0), w), f.x), mix(h(i+vec2(0,1), w), h(i+vec2(1,1), w), f.x), f.y); }
float fbm(vec2 p, float w){ float v = 0., a = .5; for(int i = 0; i < 6; i++){ v += a*n(p, w); p = p*2.+17.; w *= 2.; a *= .5; } return v; }
void main(){ vec2 u = gl_FragCoord.xy/uSize; float e = 1./uSize.x, a = fbm(u*8., 8.); vec2 g = vec2(a-fbm((u+vec2(e, 0))*8., 8.), a-fbm((u+vec2(0, e))*8., 8.))*uSize.x/40.; o = vec4(fbm(u*6.+3., 6.), fbm(u*4.+7., 4.), clamp(g, -.5, .5)+.5); }`],
  // The same from its picture, which holds three tiles: swept ground, the grit of it close to, and granite. R tone, G height, B damp.
  bakeGround: [`#version 300 es\n${FULL}`, `#version 300 es
precision highp float; uniform vec2 uSize; uniform ivec2 uFrom; uniform float uDeep; uniform sampler2D uPicture; out vec4 o; vec3 t(ivec2 p){ int n = int(uSize.x); return texelFetch(uPicture, uFrom+((p%n)+n)%n, 0).rgb; }
void main(){ ivec2 p = ivec2(gl_FragCoord.xy); vec3 c = t(p); vec2 g = vec2(t(p-ivec2(1, 0)).g-t(p+ivec2(1, 0)).g, t(p-ivec2(0, 1)).g-t(p+ivec2(0, 1)).g); o = vec4(c.r, c.b, clamp(g*uDeep, -.5, .5)+.5); }`],
  // How near the line is, for every spot of ground. Made once for each figure.
  near: [`#version 300 es
precision highp float; uniform sampler2D uPath; uniform int uN; uniform float uReach; out vec2 vP; flat out vec2 vA, vB;
ivec2 cell(int i){ i %= uN; return ivec2(i%${WIDE}, i/${WIDE}); }
void main(){ int i = gl_InstanceID*3; vA = texelFetch(uPath, cell(i), 0).xy; vB = texelFetch(uPath, cell(i+3), 0).xy; vec2 d = normalize(vB-vA), s = vec2(-d.y, d.x); vP = mix(vA, vB, float(gl_VertexID>>1))+d*(float(gl_VertexID>>1)*2.-1.)*1.02+s*(float(gl_VertexID&1)*2.-1.)*1.02; gl_Position = vec4(vP/uReach, 0., 1.); }`, `#version 300 es
precision highp float; in vec2 vP; flat in vec2 vA, vB; out vec4 o; void main(){ vec2 p = vP-vA, d = vB-vA; o = vec4(min(1., length(p-d*clamp(dot(p, d)/dot(d, d), 0., 1.)))); }`],

  floor: [HEAD + `out vec2 vN; void main(){ vec2 p = vec2(float((gl_VertexID<<1)&2), float(gl_VertexID&2)); vN = p*2.-1.; gl_Position = vec4(vN, 1., 1.); }`, HEAD + LIGHT + `
in vec2 vN; out vec4 o; uniform vec3 uFloorA, uFloorB, uFootOf; uniform float uSheen, uChalk; uniform sampler2D uNear, uFloor, uGrit;
void main(){ vec3 P = at((vN-uShift)/uLens.xy, 0.);
  float sun = sunAt(P.xy), lampy = pool(P.xy), away = 1., fine = 0.; vec4 q = vec4(0.), k = vec4(0.); vec3 c = vec3(0.);
  vec2 m = P.xy/(2.*uReach)+.5; bool inside = uReach > 0. && all(greaterThan(m, vec2(0.))) && all(lessThan(m, vec2(1.))); if(inside){ away = texture(uNear, m).r; k = grainAt(P.xy); fine = smoothstep(.9, 2.6, uGrainPx); q = pigment(P.xy, away, k, fine); }
  vec4 f = texture(uFloor, P.xy/24.); if(q.a < .996){
  vec4 d = texture(uGrit, P.yx/4.3+.37), gr = grainAt(P.xy*.61); vec3 g = gr.xyz; float near = smoothstep(1.2, 4., uGrainPx);
  float tone = clamp(.5+(f.r-.5)*.70+(d.r-.5)*.62, 0., 1.), damp = smoothstep(.22, .80, f.g*.9+d.g*.1); vec3 tint = mix(uFloorA, uFloorB, tone)*mix(1.16, .52, damp)*(1.+(g.z-.4)*.14*near);          // dark where it is still wet
  vec3 N = normalize(vec3((f.ba-.5)*.80+(d.ba-.5)*.70*mix(1., .55, damp)+g.xy*.04*near, 1.)); c = litBy(tint, N, P, 1., .05, sun, lampy);
  // freshly washed, so it holds a broken picture of the sky, of the day behind the houses and of the flame
  vec2 down = turned(vec2(0., 1.)); vec3 eye = normalize(vec3(down*(uTurn.z+.34)+(uCam.xy-P.xy)/uCam.z*.9, uTurn.w)), R = reflect(-eye, N); float gloss = (.14+.86*damp)*uSheen, edge = pow(1.-max(0., dot(N, eye)), 3.);
  c += gloss*((uSky*.10+uGlow*.55*pow(max(0., dot(R, normalize(vec3(EAST.xy, .34)))), 5.))*(.55+4.*edge)+uSunCol*sun*.05*pow(max(0., dot(N, normalize(uSun+eye))), 22.));
  float s1 = max(0., dot(N, normalize(normalize(uLamp-P)+eye))); c += uLampCol*gloss*lampy*(.034*pow(s1, 14.)+.060*pow(s1, 70.));
  if(uDiya.w > 0.){ vec3 l = uDiya.xyz-P; float s = max(0., dot(N, normalize(normalize(l)+eye))); c += uDiyaCol*uDiya.w*gloss*(.05*pow(s, 24.)+.12*pow(s, 110.))/(.8+dot(l, l)*.42*uDiyaFar); }
  if(uFootOf.z > 0.) c *= 1.-.80*smoothstep(1.15, .30, length(P.xy-uFootOf.xy)/uFootOf.z);          // the shadow the lamp stands in
  // the figure, chalked in advance, and the loops that are already closed
  if(inside && uChalk > 0. && away < .2){ float rub = cloud(P.xy*2.3).x*.55+cloud(P.xy*9.1).y*.45, e = max(.008, fwidth(away)*.9), mark = smoothstep(.034+e, .018-e*.3, away+(k.b-.42)*.026*fine)*smoothstep(.24, .66, rub+(k.b-.4)*.5*fine)*mix(1., .62, fine); c = mix(c, litBy(vec3(.80, .76, .70), N, P, 1., .3, sun, lampy), mark*uChalk); } }
  if(q.a > 0.){ vec4 r = cloud(P.xy*6.1); vec3 M = normalize(vec3(k.xy*.62*fine+(r.xy-.5)*.60+(f.ba-.5)*.4, 1.)); c = mix(c, litBy(q.rgb, M, P, mix(.7, 1., smoothstep(0., .25, away)), .30, sun, lampy), q.a); }
  o = finish(c, 1.); }`],
  // A picture painted earlier, laid down again point for point.
  again: [`#version 300 es
${FULL}`, `#version 300 es
precision mediump float; uniform sampler2D uOld; out vec4 o; void main(){ o = texelFetch(uOld, ivec2(gl_FragCoord.xy), 0); if(o.a < .004) discard; }`],

  // The step lies in front of everything on the ground, and the ground is dark beside it.
  step: [HEAD + `out vec2 vN; void main(){ vec2 p = vec2(float((gl_VertexID<<1)&2), float(gl_VertexID&2)); vN = p*2.-1.; gl_Position = vec4(vN, 1., 1.); }`, HEAD + LIGHT + `
in vec2 vN; out vec4 o; uniform vec3 uStoneA, uStoneB, uSpill[3]; uniform sampler2D uStone; uniform vec4 uLedge, uBowls[3];
// The step the visitor sits on: granite, worn round along its edge. It belongs to the picture and not to the ground, so
// it stays where it is when the camera moves, and nothing that is drawn can ever run through the words written on it.
vec3 stone(vec2 px, vec2 q, float t, vec3 P){
  vec4 big = cloud(q*.29+3.), mid = cloud(q*1.6), few = cloud(q*5.7+1.), s = grainAt(q.yx*.47+.7), g = mix(texture(uStone, q/6.7), texture(uStone, q.yx/7.9+.37), smoothstep(.42, .58, big.y)); float lip = 1.-smoothstep(0., .44, t+(few.z-.5)*.16); vec2 out_ = turned(-uLedge.xy);
  vec3 tint = mix(uStoneA, uStoneB, clamp(.25+.35*big.x+.20*(mid.x-.4), 0., 1.))*(.40+1.05*g.r*g.r+.40*g.r);          // two samples of one slab, so that it never repeats
  vec3 N = normalize(vec3((mid.yz-.5)*.10+(g.ba-.5)*.55, 1.)); N = normalize(mix(N, vec3(out_*1.15+N.xy*2., .62), lip*lip)); vec3 c = lit(tint*(1.+.25*lip), N, P, 1., .10), R = reflect(vec3(0., 0., -1.), N);
  c += (uSky*.55+uGlow*1.1+uSunCol*.35)*(.02+.30*lip)*pow(max(0., dot(R, EAST)), 5.); vec3 l = uDiya.xyz-P; c += uDiyaCol*uDiya.w*(.02+.10*lip*lip)*pow(max(0., dot(R, normalize(l))), 10.)/(.8+dot(l, l)*.42*uDiyaFar);
  for(int i = 0; i < 3; i++) if(uBowls[i].z > 0.){ float r = length(px-uBowls[i].xy)/uBowls[i].z, much = .62*exp(-(r-1.)*(i == 0 ? 3.2 : 4.6))*(.15+1.7*mid.w*few.z); c = mix(c, lit(uSpill[i]*(.75+.4*fract(s.a*37.)), normalize(vec3(s.xy*.5, 1.)), P, 1., .3), step(s.a, much)*smoothstep(.30, .55, s.b)); }          // what was spilled round the bowls
  return c; }
void main(){ vec2 px = vec2(gl_FragCoord.x, 1./uPix.y-gl_FragCoord.y), q = px*uLedge.w; float e = dot(q, vec2(-uLedge.y, uLedge.x)), t = dot(q, uLedge.xy)-uLedge.z*uLedge.w;
  if(abs(t) < .5){ vec4 a = cloud(vec2(e*.23, 3.)), b = cloud(vec2(e*2.1, 7.)), c = cloud(vec2(e*6.3, 11.)); t += (a.x-.5)*.16-smoothstep(.45, .95, b.x)*smoothstep(.45, .9, cloud(vec2(e*.61, 17.)).y)*.13-(c.y-.5)*.035-(b.z-.5)*.045; }          // dressed by hand: nearly straight, with a few chips
  float on = clamp(t/uLedge.w+.5, 0., 1.), dark = .86*pow(1.-smoothstep(0., 2.3, -t), 1.5); if(on+dark < .004) discard; vec4 c = vec4(0.); if(on > 0.) c = finish(stone(px, q, max(t, 0.), at((vN-uShift)/uLens.xy, 1.2)), 1.);
  float a = on+(1.-on)*dark; o = vec4(c.rgb*on/max(a, 1e-3), a); }`],

  // The line. Each short run of it is drawn twice in one go, first its shadow and then the flour, so a later run lies
  // on top of an earlier one and shades it, the way it does when a hand crosses its own line.
  strand: [HEAD + PATH + `uniform int uCount, uVoice; uniform vec3 uCast; uniform vec4 uPulse; out vec4 vInk; out vec3 vPos; out vec2 vSide, vAlong; out float vQ, vGlow, vShade, vClimb; flat out vec4 vVoice;
const int RUN = ${RUN}, BLOCK = 2*RUN+3;
void main(){ int run = gl_InstanceID/BLOCK, in_ = gl_InstanceID-run*BLOCK, seg; vShade = in_ < RUN+3 ? 1. : 0.;
  if(vShade > .5) seg = run == 0 ? in_ : in_ < RUN ? run*RUN+3+in_ : uCount; else seg = run*RUN+in_-RUN-3;      // shadows run a little ahead, under the flour that comes next
  if(seg >= uCount){ gl_Position = vec4(9., 9., 9., 1.); return; } int k = gl_VertexID>>1, i = uFrom+uDir*(seg+(gl_VertexID&1)); vec4 p = texelFetch(uPath, cell(i), 0); vInk = texelFetch(uInk, cell(i), 0); if(max(vInk.x, texelFetch(uInk, cell(uFrom+uDir*(seg+1-(gl_VertexID&1))), 0).x) > uT+.5){ gl_Position = vec4(9., 9., 9., 1.); return; } vec2 go = vec2(cos(p.z), sin(p.z)), side = vec2(-go.y, go.x);
  float grow = smoothstep(0., .3, uT-vInk.x), w = vInk.y*(.45+.55*grow), u = float(k)/float(${CROSS - 1})*2.-1.; vSide = side; vAlong = go; vGlow = 0.; vClimb = 0.;
  if(vShade > .5){ int e = seg+(gl_VertexID&1); float tuck = smoothstep(0., 10., float(min(e, uCount-e))); vec2 fall = uCast.xy*w*uCast.z; float across = dot(fall, side)*tuck; vQ = u; vPos = vec3(p.xy+side*(across*.5+u*(w*1.05+abs(across)*.5+.018)), 0.); vInk.w = grow*step(.0005, vInk.y)*(.25+.75*tuck); }
  else { vQ = sign(u)*(abs(u) <= .75 ? abs(u)/.75 : 1.+(abs(u)-.75)*9.); float up = p.w*min(1., w*8.); vPos = vec3(p.xy+side*vQ*w, max(0., 1.-pow(abs(vQ), 3.))*w*.40*grow+up*.05);
    vClimb = (texelFetch(uPath, cell(i+1), 0).w-texelFetch(uPath, cell(i-1), 0).w)*.55; float away = float(round_(i))-uPulse.x, n = float(uN); away -= n*floor(away/n+.5); vGlow = uPulse.z*exp(-away*away/(uPulse.y*uPulse.y)); }
  vVoice = texelFetch(uVoices, ivec2(uVoice, 0), 0); gl_Position = project(vPos); }`, HEAD + LIGHT + `
in vec4 vInk; in vec3 vPos; in vec2 vSide, vAlong; in float vQ, vGlow, vShade, vClimb; flat in vec4 vVoice; out vec4 o; uniform float uDark;
void main(){ float q = abs(vQ); if(vShade > .5){ if(uT < vInk.x) discard; o = vec4(.045, .008, .012, uDark*vInk.w*(1.-smoothstep(.25, 1., q))*left(vPos.xy, .5)); return; }
  vec4 g = grainAt(vPos.xy); float age = uT-vInk.x-g.a*.09; if(age < 0. || vInk.y < .0005 || left(vPos.xy, g.a) < .5) discard;
  vec4 a = cloud(vPos.xy*9.), b = cloud(vPos.xy*27.+7.); q *= 1.+.34*(a.x-.5)+.30*(b.x-.5);                     // a hand is never quite even
  float h = max(0., 1.-pow(q, 2.2))*(.80+.40*a.y), loose = .30*exp(-max(0., q-.8)*1.35)*smoothstep(3.6, 1.6, q), light = vVoice.a;
  vec4 dye = pigment(vPos.xy, .16*q, g, 0.); dye.a *= smoothstep(.10, 1.05, q)*(.10+1.25*smoothstep(.40, .74, cloud(vPos.xy*2.6+5.).z));          // powder from the loop beside it, on this flank and now and then right across
  vec4 c = powder(vPos, h, vSide*sign(vQ)*pow(min(q, 1.05), 2.)*.95-vAlong*vClimb*.8*smoothstep(1.1, .7, q), loose, dye.rgb, min(.9, dye.a), max(0., light-1.)*.55+vGlow, g); c.rgb *= min(1., light); o = c; }`],

  // The lamp: one picture of it by its own light, one by the sky's. lamp.webp has both, coded as square roots.
  lamp: [HEAD + `uniform vec4 uAt; uniform vec2 uWay; out vec2 vUv; out vec3 vPos; void main(){ vUv = vec2(float(gl_VertexID&1), float(gl_VertexID>>1)); vec2 q = (vUv-vec2(.487, .427))*uAt.z; vPos = vec3(uAt.xy+vec2(q.x*uWay.x-q.y*uWay.y, q.x*uWay.y+q.y*uWay.x), 0.); gl_Position = project(vPos); }`, HEAD + LIGHT + `
in vec2 vUv; in vec3 vPos; out vec4 o; uniform sampler2D uPicture; void main(){ vec4 a = texture(uPicture, vec2(clamp(vUv.x, .002, .998)*.5, vUv.y)), b = texture(uPicture, vec2(clamp(vUv.x, .002, .998)*.5+.5, vUv.y)); if(a.a < .01) discard;
  vec3 own = a.rgb*a.rgb*7., sky = b.rgb*b.rgb*1.4; o = finish((own*uDiya.w*.26+sky*(uSky*2.6+uGlow*1.4+uSunCol*.55*leaves(vPos.xy)+uLampCol*.10))/a.a, a.a); }`],
  flame: [HEAD + `uniform vec4 uAt; uniform vec2 uWay; uniform float uHalo; out vec2 vC; void main(){ vC = vec2(float(gl_VertexID&1)*2.-1., float(gl_VertexID>>1)); vec2 q = vec2(.045, .245)*uAt.z, p = uAt.xy+vec2(q.x*uWay.x-q.y*uWay.y, q.x*uWay.y+q.y*uWay.x); vec4 c = project(vec3(p, 0.)); float k = uAt.z*uLens.x, tall = uLens.y*uAt.z;
  vec2 off = uHalo > .5 ? vec2(vC.x*1.25*k, (vC.y*2.-1.)*1.25*tall) : vec2(vC.x*.105*k, (vC.y*.40-.018)*tall); gl_Position = vec4(c.xy+off, 0., c.w); }`, HEAD + `
in vec2 vC; out vec4 o; uniform float uHalo; uniform vec4 uDiya; void main(){ if(uHalo > .5){ vec2 q = vec2(vC.x, vC.y*2.-1.); float r = dot(q, q); o = vec4(vec3(1., .46, .14)*uDiya.w*(.16*exp(-r*9.)+.055*exp(-r*2.6))*smoothstep(1., .5, r), 1.); return; }
  float y = vC.y, sway = (noise(vec2(uT*1.3, 2.))-.5)*.55+(noise(vec2(y*2.6-uT*3.1, uT*.7))-.5)*.75, x = vC.x*1.25-sway*y*y*1.1, w = .95*pow(max(0., y+.03), .40)*pow(max(0., 1.-y/(.86+.14*noise(vec2(uT*4.1, 9.)))), .85), d = abs(x)/max(.02, w);
  float body = smoothstep(1., .30, d)*smoothstep(0., .05, y), core = smoothstep(.80, .05, d)*smoothstep(.02, .20, y)*smoothstep(1., .30, y), blue = smoothstep(.20, .02, y)*smoothstep(1., .3, d); vec3 c = vec3(1., .40, .07)*body*1.1+vec3(1., .82, .46)*core*2.3+vec3(.10, .22, .9)*blue*.55; o = vec4(pow(1.-exp(-c*1.5), vec3(.75))*min(1., uDiya.w), 1.); }`],

  dots: [HEAD + `uniform vec4 uDots[96]; uniform vec3 uCast; uniform float uUnder; out vec2 vC; out vec3 vPos; flat out vec4 vDot;
void main(){ vDot = uDots[gl_InstanceID]; vC = (vec2(float(gl_VertexID&1), float(gl_VertexID>>1))*2.-1.)*2.4; float R = abs(vDot.w); vec2 c = vDot.xy+vC*R; if(uUnder > .5) c += uCast.xy*uCast.z*R*.42; vPos = vec3(c, uUnder > .5 ? .0005 : .002); gl_Position = project(vPos); }`, HEAD + LIGHT + `
in vec2 vC; in vec3 vPos; flat in vec4 vDot; out vec4 o; uniform float uUnder, uDark; uniform vec3 uGold;
void main(){ float q = length(vC), age = uT-vDot.z; if(age < 0.) discard; float grow = smoothstep(0., .5, age), R = abs(vDot.w); if(uUnder > .5){ o = vec4(.045, .008, .012, uDark*grow*(1.-smoothstep(.35, 1.25, q))); return; }
  vec4 g = grainAt(vPos.xy); if(age < g.a*.25) discard; q /= mix(.55, 1., grow); float edge = 1.+.30*(cloud(vPos.xy*4.+vDot.xy*7.).x-.5), h = max(0., 1.-pow(q, 2.4)*edge)*grow; vec2 out_ = q > .001 ? normalize(vC) : vec2(0);
  o = powder(vPos, h, out_*min(q, 1.1)*1.05, .26*exp(-max(0., q-.8)*2.6)*smoothstep(2.3, 1.2, q), uGold, vDot.w < 0. ? 1. : 0., 0., g); }`],

  // Words, heaped on the floor in the shape of their letters. They hang from the line, as Indian letters always have.
  words: [HEAD + `layout(location=0) in vec4 aPlace; layout(location=1) in vec4 aTime; layout(location=2) in vec4 aFrame; uniform sampler2D uVoices; uniform vec3 uCast; uniform float uUnder; uniform int uOwn; out vec2 vUv; out vec3 vPos; out vec4 vTime; out vec4 vFrame; flat out vec4 vVoice;
void main(){ vUv = aPlace.zw; vTime = aTime; vFrame = aFrame; vVoice = texelFetch(uVoices, ivec2(int(aTime.w+.5), 0), 0); vec2 p = aPlace.xy; if(uUnder > .5) p += uCast.xy*uCast.z*.020; vPos = vec3(p, uUnder > .5 ? .0015 : .003); gl_Position = uOwn >= 0 && (abs(aTime.w-210.) < .5) != (uOwn > 0) ? vec4(9., 9., 9., 1.) : project(vPos); }`, HEAD + LIGHT + `
in vec2 vUv; in vec3 vPos; in vec4 vTime, vFrame; flat in vec4 vVoice; out vec4 o; uniform sampler2D uGlyphs; uniform vec2 uGlyphPx; uniform float uUnder, uDark;
float ink(vec2 u, float l){ return textureLod(uGlyphs, u, l).r; }
void main(){ vec4 g = grainAt(vPos.xy); float come = uT-vTime.x-g.a*.16, go = uT-vTime.y-(vTime.z > 4. ? g.a*.16 : g.a*.42+vTime.z*.18); if(come < 0. || go > .0) discard;
  if(uUnder > .5){ float far = ink(vUv, 2.6); if(far < .02) discard; float s = max(far, ink(vUv, 1.6)*.9); o = vec4(.045, .008, .012, uDark*.85*smoothstep(.08, .7, s)*smoothstep(0., .2, come)); return; }
  float b = ink(vUv, 1.5); if(b < .02) discard; float a = ink(vUv, 0.), c = ink(vUv, 2.8); vec2 e = 1.8/uGlyphPx; vec2 d = vec2(ink(vUv-vec2(e.x, 0), 1.7)-ink(vUv+vec2(e.x, 0), 1.7), ink(vUv-vec2(0, e.y), 1.7)-ink(vUv+vec2(0, e.y), 1.7));
  float near = smoothstep(.9, 2.6, uGrainPx), edge = smoothstep(.36, .62, mix(a, b, .55)+(g.b-.42)*.30*near), h = edge*(.35+.65*smoothstep(.35, .95, c+.18)); vec2 slope = (d.x*vFrame.xy+d.y*vFrame.zw)*1.8;
  vec4 col = powder(vPos, h*1.05, slope, step(.05, b)*.05, vVoice.rgb, 1., max(0., vVoice.a-1.)*.42+.05, g); col.rgb *= min(1., vVoice.a); o = col; }`],

  // The brass bowl the flour comes from, and small ones with coloured powder. They are also the buttons, so they are always lit.
  bowl: [HEAD + `uniform vec4 uBowl; uniform vec2 uPix; out vec2 vC; void main(){ vC = (vec2(float(gl_VertexID&1), float(gl_VertexID>>1))*2.-1.)*1.75; vec2 c = (uBowl.xy+vC*uBowl.z)*uPix; gl_Position = vec4(c.x*2.-1., 1.-c.y*2., 0., 1.); }`, HEAD + LIGHT + `
in vec2 vC; out vec4 o; uniform vec4 uBowl, uFeel; uniform vec3 uHeap; uniform float uSign;          // uFeel: loudness, pressed, shown, ready. uHeap: what is in it. uSign: a mark in white flour on top, 1 play, 2 stop, 3 more
vec3 brass(vec3 N, float shade){ vec3 L = normalize(vec3(-.55, -.62, .56)), R = reflect(vec3(0, 0, -1), N); float sky = smoothstep(-.6, .9, dot(R, L)), rim = pow(max(0., dot(R, L)), 14.), band = .5+.5*sin(R.x*7.+R.y*5.); return (vec3(.075, .028, .008)+vec3(.86, .43, .095)*sky*sky*(.70+.30*band)+vec3(1.9, 1.35, .62)*rim+(uSky*.6+uGlow*1.6+uSunCol*.3)*vec3(1., .72, .40)*pow(max(0., dot(R, EAST)), 7.))*shade; }
float mark(vec2 p){ if(uSign < 1.5) return max(-p.x-.18, .496*(p.x-.32)+.868*abs(p.y))-.05; if(uSign < 2.5) return max(abs(p.x), abs(p.y))-.24; return min(length(p-vec2(0., -.31))-.10, max(abs(p.x)-.06, abs(p.y-.13)-.20)-.03); }
void main(){ vec2 p = vC/mix(1., .955, uFeel.y); float r = length(p), px = fwidth(r)*1.2; vec2 d = r > .001 ? p/r : vec2(0); vec3 c = vec3(0); float a = 0.;
  float dark = .72*smoothstep(1.42, .72, length(p-vec2(.20, .24))); c = vec3(.004, .004, .008); a = dark;
  float ring = uFeel.x*uFeel.y, halo = exp(-pow((r-1.16-.30*ring)/(.05+.10*ring), 2.))*(.25+ring)*uFeel.y+uFeel.w*(1.-uFeel.y)*exp(-pow((r-1.13-.035*sin(uT*2.2))/.045, 2.))*(.30+.14*sin(uT*2.2)); c = mix(c, vec3(1., .80, .45), clamp(halo, 0., 1.)); a = max(a, halo*.95);
  if(r < 1.+px){ vec3 b; float t = (r-.925)/.075, w = .85, full = uBowl.w; vec4 n1 = cloud(p*5.+3.), n2 = cloud(p*13.); float edge = w*mix(.20, .985, pow(clamp(full, 0., 1.), .55)); vec2 q = p-vec2(.05, .03)*(1.-full); float low = 1.-smoothstep(.06, .62, full), s = length(q)/edge+mix(.05, .62, low)*(n1.x-.5)+mix(.03, .30, low)*(n2.x-.5);
    if(r > w){ b = brass(normalize(vec3(d*t, sqrt(max(.02, 1.-t*t)))), 1.); }
    else { float in_ = r/w; b = brass(normalize(vec3(-d*in_*1.1, .75)), mix(.30, .85, in_*in_))*(1.-.5*smoothstep(1., .82, in_)*smoothstep(.2, -.6, dot(d, normalize(vec2(-.55, -.62))))); b *= .55+.45*smoothstep(1.02, 1.22, s); }
    if(s < 1.02 && full > .01){ vec4 g = texture(uGrain, p*min(.36, uBowl.z*.0036)+.2); g.xy = g.xy*2.-1.; vec2 k = (cloud(p*3.3+2.).xy-.5)*.55+(n2.yz-.5)*.32; float dome = max(0., 1.-s*s); vec2 dent = (p-vec2(-.16, -.10)); float dip = uSign > .5 ? 0. : exp(-dot(dent, dent)*9.)*.8*full;
      vec3 N = normalize(vec3(normalize(q+1e-4)*pow(max(s, 0.), 2.2)*mix(.95, .62, full)*(1.-.75*low)-normalize(dent+1e-4)*dip*length(dent)*4.+k+g.xy*.30, 1.)); float nl = max(0., (dot(N, normalize(vec3(-.55, -.62, .60)))+.25)/1.25), nd = max(0., dot(N, EAST));
      float on = uSign > .5 ? smoothstep(.04, -.04, mark(p)+(g.b-.42)*.07) : 0.; vec3 heap = mix(uHeap*(.80+.36*n1.y), vec3(.97, .92, .82), on);
      vec3 f = heap*(vec3(.12, .115, .15)+vec3(1.5, 1.22, .90)*nl+(uSky*.5+uGlow*1.3+uSunCol*.25)*nd)*(.90+.14*fract(g.a*37.7)); f += mix(uHeap, vec3(1.), .4)*step(.965, fract(g.a*7.3))*.4*nl; f *= mix(1., .78, smoothstep(.55, 1., r/w)*step(0., dot(d, vec2(-.55, -.62)))); b = mix(b, f*(1.-.22*low), smoothstep(1.02, .985, s+(g.b-.42)*mix(.05, .5, low))*mix(1., smoothstep(.18, .52, n2.w*.6+n1.w*.4+.35*(1.-s)), low)); }
    b *= 1.+uFeel.x*uFeel.y*.35; float in2 = smoothstep(1.+px, 1.-px, r); c = mix(c, b, in2); a = mix(a, 1., in2); }
  c = 1.-exp(-c*1.35); o = vec4(pow(c, vec3(.4545)), a*uFeel.z); }`],

  // Grains on the move: out of the hand (aC.z 0), between the letters and the line (1), or carried off by the broom (2).
  flight: [HEAD + `layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; layout(location=2) in vec4 aC; uniform sampler2D uVoices; uniform float uPx; uniform int uOwn; out vec3 vPos; out float vId, vShow; flat out vec4 vVoice;
void main(){ float t = (uT-aC.x)/aC.y, id = fract(aB.z*77.7); vId = aB.z; vVoice = texelFetch(uVoices, ivec2(int(aC.w+.5), 0), 0); if(t < 0. || t > 1. || uOwn >= 0 && (abs(aC.w-210.) < .5) != (uOwn > 0)){ gl_Position = vec4(9., 9., 9., 1.); gl_PointSize = 0.; return; }
  float off = step(1.5, aC.z), e = mix(t*t*(3.-2.*t), 1.-pow(1.-t, 2.6), off); vec2 a = aA.xy, b = aA.zw, d = b-a; float hop = aB.x; vec3 P = vec3(mix(a, b, aC.z > .5 ? e : 1.), 0.);
  if(aC.z > .5){ vec2 turn = vec2(-d.y, d.x)*(id-.5)*mix(1.5, .3, off)+vec2(hash(aB.z*911.)-.5, hash(aB.z*417.)-.5)*.16; P.xy += turn*sin(3.1416*t); P.z = hop*4.*t*(1.-t); } else { P.xy += (vec2(id, hash(aB.z*713.))-.5)*.10*(1.-t); P.z = hop*(1.-t*t); }
  vShow = aC.z > .5 ? 1.-off*smoothstep(.4, 1., t) : smoothstep(0., .25, t); vPos = P; gl_Position = project(P); gl_PointSize = max(1.6, aB.y*uPx/gl_Position.w); }`, HEAD + LIGHT + `
in vec3 vPos; in float vId, vShow; flat in vec4 vVoice; out vec4 o; void main(){ vec2 q = gl_PointCoord*2.-1.; float r = dot(q, q); if(r > 1.) discard; vec3 N = normalize(vec3(q, 1.1-r)); vec3 rice = vec3(.93, .87, .76), tint = mix(vVoice.rgb*(.8+.4*fract(vId*37.)), rice, step(.9, fract(vId*91.)));
  o = finish(lit(tint, N, vPos, 1., .4)*min(1., vVoice.a), vShow*smoothstep(1., .72, r)); }`],

  // The flour as it leaves the fingers. Each grain belongs to a place on the line and is in the air just before it lands there.
  pour: [HEAD + PATH + `uniform int uEach; uniform float uPx, uFall, uHigh; out vec3 vPos; out float vId, vShow, vPuff;
void main(){ int s = uFrom+uDir*(gl_VertexID/uEach); float n = float(gl_VertexID%uEach)*1.7+float(round_(s))*61.; vec4 p = texelFetch(uPath, cell(s), 0), k = texelFetch(uInk, cell(s), 0); vec2 go = vec2(cos(p.z), sin(p.z)); float r1 = hash(n), r2 = hash(n+.37), r3 = hash(n+.71), r4 = hash(n+.13);
  float t = (uT-(k.x+(r1-.5)*.07-uFall*(.8+.4*r4)))/(uFall*(.8+.4*r4)); vId = r1; if(t < 0. || t > 1. || k.x > 9e5 || k.y < .0005){ gl_Position = vec4(9., 9., 9., 1.); gl_PointSize = 0.; vShow = vPuff = 0.; vPos = vec3(0); return; }
  float o = (r2+r3+r4-1.5)*1.5*k.y; vec2 side = vec2(-go.y, go.x); vPos = vec3(p.xy+side*o*(.30+.70*t)+go*(r3-.5)*.10, uHigh*(1.-t*t)*(.75+.5*r2)); vPuff = step(.985, r2); vShow = vPuff > .5 ? .055*sin(3.14*t) : smoothstep(0., .2, t)*(.6+.4*r4);
  if(vPuff > .5) vPos.z *= .25; gl_Position = project(vPos); gl_PointSize = vPuff > .5 ? (.35+.5*r3)*uPx/gl_Position.w : max(1.2, (.007+.014*r3*r3)*uPx/gl_Position.w); }`, HEAD + LIGHT + `
in vec3 vPos; in float vId, vShow, vPuff; out vec4 o; void main(){ vec2 q = gl_PointCoord*2.-1.; float r = dot(q, q); if(r > 1.) discard; if(vPuff > .5){ o = finish(lit(vec3(.9, .8, .7), vec3(0, 0, 1), vPos, 1., .9), vShow*(1.-r)*(1.-r)); return; } o = finish(lit(vec3(.95, .89, .78)*(.85+.2*fract(vId*37.)), normalize(vec3(q, 1.2-r)), vPos, 1., .5)*1.1, vShow*smoothstep(1., .55, r)); }`],

  // Dust hanging in the light.
  motes: [HEAD + `uniform float uPx, uSpan; out float vShow; out vec3 vPos; void main(){ float n = float(gl_VertexID)*3.7+2.; vec3 r = vec3(hash(n), hash(n+.31), hash(n+.77)); vec2 drift = vec2(sin(uT*.13+r.x*9.)*.06+uT*.010*(r.z-.3), cos(uT*.11+r.y*9.)*.05-uT*.013);
  vec2 q = fract(r.xy+drift)-.5; vPos = vec3(uCam.xy+vec2(q.x*uTurn.x-q.y*uTurn.y, q.x*uTurn.y+q.y*uTurn.x)*uSpan*2.2, uSpan*(.08+.55*r.z)); vShow = (.35+.65*sin(uT*(.4+r.x)+r.y*20.)*.5+.3)*smoothstep(.5, .36, max(abs(q.x), abs(q.y))); gl_Position = project(vPos); gl_PointSize = (.004+.013*r.z*r.z*r.z)*uSpan*uPx/gl_Position.w; }`, HEAD + LIGHT + `
in float vShow; in vec3 vPos; out vec4 o; void main(){ vec2 q = gl_PointCoord*2.-1.; float r = dot(q, q), a = smoothstep(1., .1, r); vec3 c = lit(vec3(1.), vec3(0, 0, 1), vPos, .3, .8); o = vec4(min(c, 1.4)*a*vShow*.13, 1.); }`],
};

export function openPowder(canvas, { fine = true, glyphs = 2048, grain = .021 } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!gl) return null;
  let P, tex, held = {}, busy = 0, last = 0, stood = '', lost = false, shape = null, course = null, wide = 1, W = 1, H = 1, wordCount = 0, flightCount = 0, voices = new Float32Array(256 * 4).fill(1), voicesNew = true;
  const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  function program([v, f], name) {
    const p = gl.createProgram(), a = compile(gl.VERTEX_SHADER, v), b = compile(gl.FRAGMENT_SHADER, f); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); return { p, a, b, name };
  }
  function ready(q) { // asked for after all are started, so the browser can build them side by side
    if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw new Error(`${q.name}: ${gl.getShaderInfoLog(q.a) || ''}${gl.getShaderInfoLog(q.b) || ''}${gl.getProgramInfoLog(q.p) || ''}`);
    q.u = {}; for (let i = 0, n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); i < n; i++) { const { name } = gl.getActiveUniform(q.p, i), k = name.replace(/\[0\]$/, ''); q.u[k] = gl.getUniformLocation(q.p, name); }
  }
  const UNIT = { uPath: 0, uInk: 1, uVoices: 2, uGrain: 3, uLeaves: 4, uFloor: 5, uGlyphs: 6, uNear: 7, uLoops: 8, uFills: 9, uPicture: 10, uCloud: 11, uGrit: 12, uStone: 13, uOld: 14 }, MAP = fine ? 1024 : 768; let reach = 0, fills = new Float32Array(768 * 4).fill(NEVER), fillsNew = true, ground = null;
  const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
  const wrap = (s, min, mag = gl.LINEAR) => { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, s); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, s); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag); };
  function bake(q, size, unit, from = null, deep = 1) {
    const t = gl.createTexture(), f = gl.createFramebuffer(); bind(unit, t); gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(size)) + 1, gl.RGBA8, size, size);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.viewport(0, 0, size, size); gl.useProgram(q.p); gl.uniform2f(q.u.uSize, size, size); if (from) { gl.uniform2i(q.u.uFrom, ...from); gl.uniform1f(q.u.uDeep, deep); }
    gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.generateMipmap(gl.TEXTURE_2D); wrap(gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR);
    const a = gl.getExtension('EXT_texture_filter_anisotropic'); if (a) gl.texParameterf(gl.TEXTURE_2D, a.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t;
  }
  function leaves() { // shadows of a palm, drawn once and then blurred by the shader
    const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = 'round';
    let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 7; k++) { const x0 = r() * n, y0 = r() * n, turn = r() * 6.28, bend = (r() - .5) * 1.3, long = 170 + r() * 70, leaf = Array.from({ length: 702 }, r).slice(312, 390);          // the same leaf in all nine places, so the tile has no seam
      for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { let x = x0 + ox, y = y0 + oy; for (let i = 0; i < 26; i++) { const u = i / 25, a = turn + bend * u, nx = x + Math.cos(a) * long / 25, ny = y + Math.sin(a) * long / 25; g.lineWidth = 3.6 * (1 - u) + 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
        const len = (62 + leaf[i * 3] * 12) * Math.sin(Math.min(1, u * .9 + .16) * Math.PI) ** .7; for (const side of [-1, 1]) { const b = a + side * (.98 - .5 * u + (leaf[i * 3 + (side > 0 ? 2 : 1)] - .5) * .16); g.lineWidth = 3.3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(b) * len * .6, y + Math.sin(b) * len * .6, x + Math.cos(b + side * .22) * len, y + Math.sin(b + side * .22) * len); g.stroke(); } x = nx; y = ny; } } }
    const t = gl.createTexture(); bind(UNIT.uLeaves, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); wrap(gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR); return t;
  }
  // Where the line runs and which loop is which, as two pictures of the ground under the figure.
  function mapOf(s) {
    reach = s.half + 1.2; for (const k of ['near', 'loops']) if (tex[k]) gl.deleteTexture(tex[k]);
    const t = tex.near = gl.createTexture(), f = gl.createFramebuffer(); bind(UNIT.uNear, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, MAP, MAP); wrap(gl.CLAMP_TO_EDGE, gl.LINEAR); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.viewport(0, 0, MAP, MAP); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindVertexArray(empty); gl.useProgram(P.near.p); gl.uniform1i(P.near.u.uN, s.n); gl.uniform1f(P.near.u.uReach, reach); gl.enable(gl.BLEND); gl.blendEquation(gl.MIN); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.ceil(s.n / 3)); gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f);
    const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), at = v => (v / (2 * reach) + .5) * n; g.fillStyle = '#000'; g.fillRect(0, 0, n, n);
    for (const l of s.faces || []) { g.fillStyle = `rgb(${l.id},${l.id},${l.id})`; g.beginPath(); l.points.forEach((i, k) => { if (k % 2 === 0) g.lineTo(at(s.points[i * 4]), at(s.points[i * 4 + 1])); }); g.fill(); }
    tex.loops = gl.createTexture(); bind(UNIT.uLoops, tex.loops); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, c); wrap(gl.CLAMP_TO_EDGE, gl.NEAREST, gl.NEAREST);
  }
  let lampPic = null; function bakeLamp() { if (!lampPic || lost) return; const t = tex.lamp = gl.createTexture(); bind(UNIT.uPicture, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, lampPic); gl.generateMipmap(gl.TEXTURE_2D); wrap(gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR); }
  // The scanned ground takes the place of the drawn one when it is here. Until then nothing is missing.
  function bakeGround() {
    if (!ground || lost) return; const t = gl.createTexture(); bind(UNIT.uPicture, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, ground); wrap(gl.REPEAT, gl.LINEAR);
    for (const k of ['floor', 'grit', 'stone']) gl.deleteTexture(tex[k]); gl.bindVertexArray(empty); tex.floor = bake(P.bakeGround, 1024, UNIT.uFloor, [0, 0], 1.7); tex.grit = bake(P.bakeGround, 512, UNIT.uGrit, [1024, 0], 1.3); tex.stone = bake(P.bakeGround, 512, UNIT.uStone, [1024, 512], .8); gl.deleteTexture(t);
  }
  const table = (unit, w, h) => { const t = gl.createTexture(); bind(unit, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, w, h); wrap(gl.CLAMP_TO_EDGE, gl.NEAREST, gl.NEAREST); return t; };
  let empty, wordVao, wordBuf, flightVao, flightBuf;
  function build() {
    held = {}; P = {}; for (const [k, src] of Object.entries(PROGRAMS)) P[k] = program(src, k); for (const q of Object.values(P)) ready(q);
    empty = gl.createVertexArray(); gl.bindVertexArray(empty); tex = {};
    tex.grain = bake(P.bakeGrain, 1024, UNIT.uGrain); for (const k of ['floor', 'grit', 'stone']) tex[k] = bake(P.bakeFloor, 512, UNIT[k === 'floor' ? 'uFloor' : k === 'grit' ? 'uGrit' : 'uStone']); tex.leaves = leaves(); tex.voices = table(UNIT.uVoices, 256, 1); tex.fills = table(UNIT.uFills, 256, 3); fillsNew = true;
    { const n = new Uint8Array(256 * 256 * 4); let s = 9; for (let i = 0; i < n.length; i++) n[i] = (s = (s * 16807) % 2147483647) >> 9; tex.cloud = gl.createTexture(); bind(UNIT.uCloud, tex.cloud); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, n); wrap(gl.REPEAT, gl.LINEAR); }
    tex.glyphs = gl.createTexture(); bind(UNIT.uGlyphs, tex.glyphs); gl.texStorage2D(gl.TEXTURE_2D, 6, gl.R8, glyphs, glyphs); wrap(gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR);
    const pack = (n) => { const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); for (let i = 0; i < n; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, n * 16, i * 16); } return [v, b]; };
    [wordVao, wordBuf] = pack(3); [flightVao, flightBuf] = pack(3); gl.bindVertexArray(empty);
    for (const q of Object.values(P)) { gl.useProgram(q.p); for (const [k, u] of Object.entries(UNIT)) if (q.u[k]) gl.uniform1i(q.u[k], u); }
    bakeGround(); bakeLamp();
  }
  // What hardly changes from one picture to the next is painted beside the canvas, a quarter each time, and laid down again whole.
  // All four quarters belong to one moment, so no seam shows. With another key, everything is painted at once.
  const PARTS = 4, keyOf = (...v) => v.map(n => Math.round((n || 0) * 400)).join(), stirred = (until = 0) => { busy = Math.max(busy, last + 1.5, until < NEVER / 2 ? until + 2.6 : 0); };
  const sheet = () => { const t = gl.createTexture(), f = gl.createFramebuffer(); bind(UNIT.uOld, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W, H); wrap(gl.CLAMP_TO_EDGE, gl.NEAREST, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f }; };
  function slowly(name, key, [x0, y0, x1, y1], into, moment, work) {          // moment: how things are now. work(moment) paints them
    if (x1 <= x0 || y1 <= y0) return; let k = held[name]; if (!k || k.w !== W || k.h !== H) { for (const q of k?.two || []) { gl.deleteTexture(q.t); gl.deleteFramebuffer(q.f); } k = held[name] = { two: [sheet(), sheet()], w: W, h: H, key: null, part: 0 }; }
    const all = k.key !== key, from = all ? 0 : k.part, to = all ? PARTS : from + 1, cut = i => Math.round(y0 + (y1 - y0) * i / PARTS); if (!from) k.then = moment;
    gl.bindFramebuffer(gl.FRAMEBUFFER, k.two[1].f); gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, H - cut(to), x1 - x0, cut(to) - cut(from)); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.BLEND); work(k.then); if (to === PARTS) k.two.reverse(); k.key = key; k.part = to % PARTS;
    gl.bindFramebuffer(gl.FRAMEBUFFER, into); gl.scissor(x0, H - y1, x1 - x0, y1 - y0); name === 'ground' ? gl.disable(gl.BLEND) : gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(P.again.p); bind(UNIT.uOld, k.two[0].t); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST);
  }
  const self = {
    gl, glyphSize: glyphs, ink: new Float32Array(4), get width() { return W; }, get height() { return H; }, get lost() { return lost; },
    resize(w, h) { W = canvas.width = Math.max(1, Math.round(w)); H = canvas.height = Math.max(1, Math.round(h)); },
    setShape(s) {
      shape = s; wide = Math.ceil(s.n / WIDE); for (const k of ['path', 'ink']) if (tex[k]) gl.deleteTexture(tex[k]);
      course = new Float32Array(WIDE * wide * 4); for (let i = 0; i < s.n; i++) course.set([s.points[i * 4], s.points[i * 4 + 1], Math.atan2(s.points[i * 4 + 3], s.points[i * 4 + 2]), 0], i * 4); tex.path = table(UNIT.uPath, WIDE, wide); self.climb(null);
      self.ink = new Float32Array(WIDE * wide * 4); for (let i = 0; i < self.ink.length; i += 4) { self.ink[i] = NEVER; self.ink[i + 3] = NEVER; }
      tex.ink = table(UNIT.uInk, WIDE, wide); self.inked(0, s.n); mapOf(s); fills.fill(NEVER); for (const f of s.faces || []) fills.set([f.x, f.y, Math.sqrt(f.area), (f.id * 2.399) % 6.283], (256 + f.id) * 4); fillsNew = true;
    },
    fill(id, t, hex) { stirred(t); fills[id * 4] = t; fills[(512 + id) * 4] = NEVER; if (hex) fills.set(linear(hex), id * 4 + 1); fillsNew = true; },
    empty(id, t) { stirred(t); fills[(512 + id) * 4] = t; fillsNew = true; },          // the colour blows away
    filled: id => fills[(512 + id) * 4] < NEVER ? NEVER : fills[id * 4],
    setGround(picture) { ground = picture; stirred(); if (held.step) held.step.key = null; bakeGround(); if (tex.lamp) bind(UNIT.uPicture, tex.lamp); },
    setLamp(picture) { lampPic = picture; stirred(); bakeLamp(); },
    climb(up) { stirred(); if (up) for (let i = 0; i < shape.n; i++) course[i * 4 + 3] = up[i]; bind(UNIT.uPath, tex.path); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, WIDE, wide, gl.RGBA, gl.FLOAT, course); },              // how far each point is lifted by what lies under it
    inked(from, to) { stirred(); if (lost || !shape) return; const a = Math.floor(Math.max(0, from) / WIDE), b = Math.min(wide, Math.floor(Math.max(0, to - 1) / WIDE) + 1); bind(UNIT.uInk, tex.ink); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, a, WIDE, b - a, gl.RGBA, gl.FLOAT, self.ink, a * WIDE * 4); },
    setVoice(i, hex, light = 1) { voices.set(linear(hex), i * 4); voices[i * 4 + 3] = light; voicesNew = true; },
    light(i, v) { if (voices[i * 4 + 3] !== v) { stirred(); voices[i * 4 + 3] = v; voicesNew = true; } },
    // One picture of a word, white on black, goes into the shared sheet of letters.
    glyph(x, y, w, h, pixels, last) { bind(UNIT.uGlyphs, tex.glyphs); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RED, gl.UNSIGNED_BYTE, pixels); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); if (last !== false) gl.generateMipmap(gl.TEXTURE_2D); },
    room(words, grains) { wordCount = words; flightCount = grains; for (const [b, n, k] of [[wordBuf, words, 4], [flightBuf, grains, 8]]) { const far = new Float32Array(n * 12); for (let i = 0; i < n; i++) { far[i * 12 + k] = -NEVER; far[i * 12 + k + 1] = k === 4 ? -NEVER : 1; } gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, far, gl.DYNAMIC_DRAW); } },
    putWord(at, data) { gl.bindBuffer(gl.ARRAY_BUFFER, wordBuf); gl.bufferSubData(gl.ARRAY_BUFFER, at * 48, data); },
    putGrains(at, data) { gl.bindBuffer(gl.ARRAY_BUFFER, flightBuf); gl.bufferSubData(gl.ARRAY_BUFFER, at * 48, data); },
    // The camera as numbers: `span` floor units fill the width of the picture (or `fit` of its shorter side).
    lens(cam) { const D = cam.span * 2.1, sx = 2 / cam.span, sy = sx * W / H; return { D, sx, sy, cr: Math.cos(cam.roll || 0), sr: Math.sin(cam.roll || 0), st: Math.sin(cam.tilt || 0), ct: Math.cos(cam.tilt || 0), px: cam.px || 0, py: cam.py || 0 }; },
    toScreen(cam, x, y, z = 0) { const l = self.lens(cam), dx = x - cam.x, dy = y - cam.y, rx = dx * l.cr + dy * l.sr, ry = dy * l.cr - dx * l.sr, w = Math.max(.02, (l.D - ry * l.st - z * l.ct) / l.D); return [((rx * l.sx / w + l.px) * .5 + .5) * W, (.5 - ((z * l.st - ry * l.ct) * l.sy / w + l.py) * .5) * H, w]; },
    toFloor(cam, X, Y) { const l = self.lens(cam), nx = (X / W * 2 - 1 - l.px) / l.sx, ny = (1 - Y / H * 2 - l.py) / l.sy, ry = -ny / (l.ct - ny * l.st / l.D), rx = nx * (1 - ry * l.st / l.D); return [cam.x + rx * l.cr - ry * l.sr, cam.y + rx * l.sr + ry * l.cr]; },

    // strands: [{ first, dir, count, voice }], the earliest first, so that later ones lie on top
    // ledge: { way: [0, 1], at, unit }: the near step, from `at` pixels on that way; `unit` is how much ground a pixel of it covers
    // bowls: [{ x, y, r, full, heap: [r, g, b], sign, ... }] in pixels. own: the camera that the words of voice 210, the heading, keep for themselves
    draw({ growing = null, time, cam, look, strands = [], dots, pulse = null, chalk = .42, sweep = null, motes = 60, pour = null, bowls = [], foot = null, into = null, flying = true, ledge = null, diya = null, own = null, bird = null }) {
      const lit = diya && diya.on > 0 && tex.lamp ? diya.on * (1 + .05 * Math.sin(time * 11.3) + .04 * Math.sin(time * 7.1 + 1) + .03 * Math.sin(time * 23.9)) : 0, way = diya ? [Math.cos(diya.turn || 0), Math.sin(diya.turn || 0)] : [1, 0], tip = diya ? [diya.x + (.05 * way[0] - .26 * way[1]) * diya.size, diya.y + (.05 * way[1] + .26 * way[0]) * diya.size] : [0, 0];
      if (lost) return;
      const near = self.lens(cam), lamp = look.lamp;
      if (fillsNew) { bind(UNIT.uFills, tex.fills); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 3, gl.RGBA, gl.FLOAT, fills); fillsNew = false; }
      if (voicesNew) { bind(UNIT.uVoices, tex.voices); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 1, gl.RGBA, gl.FLOAT, voices); voicesNew = false; }
      gl.bindFramebuffer(gl.FRAMEBUFFER, into); gl.viewport(0, 0, W, H);
      // Which way shadows fall: away from whichever of lamp and sun is stronger here.
      const sunny = Math.max(...look.sunCol), lampy = Math.max(...look.lampCol), ax = cam.x - lamp[0], ay = cam.y - lamp[1], al = Math.hypot(ax, ay) || 1, sl = Math.hypot(look.sun[0], look.sun[1]) || 1, k = lampy / (lampy + sunny + 1e-6);
      const low = Math.min(4.2, k * al / Math.max(.1, lamp[2]) + (1 - k) * sl / Math.max(.05, look.sun[2])), cx = k * ax / al - (1 - k) * look.sun[0] / sl, cy = k * ay / al - (1 - k) * look.sun[1] / sl, cl = Math.hypot(cx, cy) || 1;
      const moment = { time, look, lit, cam, near, cast: [cx / cl, cy / cl, .62 * low] }; let now = moment;
      const use = (q, l = now.near, c = now.cam) => {
        const px = W * l.sx / 2, grainPx = px * grain; gl.useProgram(q.p); const u = q.u, f1 = (n, a) => u[n] !== undefined && gl.uniform1f(u[n], a), f2 = (n, a, b) => u[n] !== undefined && gl.uniform2f(u[n], a, b), f3 = (n, v) => u[n] !== undefined && gl.uniform3f(u[n], v[0], v[1], v[2]), f4 = (n, a, b, c, d) => u[n] !== undefined && gl.uniform4f(u[n], a, b, c, d), i1 = (n, a) => u[n] !== undefined && gl.uniform1i(u[n], a);
        f4('uCam', c.x, c.y, l.D, 0); f4('uTurn', l.cr, l.sr, l.st, l.ct); f4('uLens', l.sx, l.sy, 0, 0); f2('uShift', l.px, l.py); f1('uT', now.time); f4('uSweep', ...(sweep || [1, 0, 0, 0]));
        i1('uN', shape?.n || 1); f3('uSun', now.look.sun); f3('uSunCol', now.look.sunCol); f3('uSky', now.look.sky); f3('uGlow', now.look.glow || [0, 0, 0]); f1('uReach', shape ? reach : 0); f3('uLamp', now.look.lamp); f3('uLampCol', now.look.lampCol); f3('uPool', now.look.pool); f1('uDapple', now.look.dapple || 0); f1('uGrainPx', grainPx); f1('uG', grain); f1('uVignette', now.look.vignette ?? .8); f2('uPix', 1 / W, 1 / H); f2('uFoot', ...(foot || [.1, 0]));
        f3('uCast', now.cast); f1('uDark', now.look.shadow ?? .8); f4('uDiya', tip[0], tip[1], diya ? diya.size * .42 : 1, now.lit); f3('uDiyaCol', now.look.diya || [5.2, 2.6, .95]); f1('uDiyaFar', diya?.far || 1); f4('uBird', ...(bird || [0, 0, 0, 0])); f1('uPx', px); f1('uSpan', c.span); return { f1, f2, f3, f4, i1 };
      };
      const beyond = ledge && Math.round(ledge.at + .6 / ledge.unit), within = on => { if (!ledge) return; gl.enable(gl.SCISSOR_TEST); const m = Math.round(3.2 / ledge.unit); ledge.way[1] ? (on ? gl.scissor(0, 0, W, Math.max(0, H - beyond + m)) : gl.scissor(0, H - beyond, W, beyond)) : (on ? gl.scissor(0, 0, Math.max(0, m - beyond), H) : gl.scissor(-beyond, 0, W, H)); };          // nothing is painted twice
      // The ground with everything that lies on it. When neither the camera nor the flour moves, it is painted slowly.
      const paintGround = then => {
        now = then; let s;
        gl.bindVertexArray(empty); gl.disable(gl.BLEND);
        s = use(P.floor); s.f3('uFloorA', now.look.floorA); s.f3('uFloorB', now.look.floorB); s.f1('uSheen', now.look.sheen ?? 1); s.f1('uChalk', chalk); s.f3('uFootOf', diya && tex.lamp ? [diya.x - way[0] * .02, diya.y, diya.size * .40] : [0, 0, 0]); gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        if (diya && tex.lamp) { bind(UNIT.uPicture, tex.lamp); s = use(P.lamp); s.f4('uAt', diya.x, diya.y, diya.size, 0); s.f2('uWay', ...way); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
        const spots = dots ? Math.min(96, dots.length / 4) : 0;
        if (spots) { s = use(P.dots); s.f1('uUnder', 1); gl.uniform4fv(P.dots.u.uDots, dots); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, spots); }
        if (spots) { s = use(P.dots); s.f1('uUnder', 0); s.f3('uGold', now.look.gold); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, spots); }
        if (strands.length) { s = use(P.strand); s.f4('uPulse', ...(pulse || [0, 1, 0, 0]));
          for (const q of strands) { const back = q.dir < 0 ? 1 : 0, count = Math.min(shape.n, q.count + back); if (q.count < 1) continue; s.i1('uFrom', q.first + back); s.i1('uDir', q.dir); s.i1('uCount', count); s.i1('uVoice', q.voice); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, CROSS * 2, Math.ceil(count / RUN) * (2 * RUN + 3)); } }
        now = moment;
      };
      const saves = growing !== null, stands = keyOf(cam.x, cam.y, cam.span, cam.tilt, cam.roll, cam.px, cam.py, chalk, diya?.on, ledge?.at); let s; last = time;
      if (saves && !growing && time > busy && !pulse && !sweep && !bird && stands === stood) slowly('ground', stands, ledge ? ledge.way[1] ? [0, 0, W, Math.min(H, beyond)] : [Math.max(0, -beyond), 0, W, H] : [0, 0, W, H], into, moment, paintGround); else { if (held.ground) held.ground.key = null; within(false); paintGround(moment); }
      stood = stands; within(false); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      const written = (who, lens, c) => { if (wordCount) { gl.bindVertexArray(wordVao); s = use(P.words, lens, c); s.i1('uOwn', who); s.f2('uGlyphPx', glyphs, glyphs); for (const under of [1, 0]) { s.f1('uUnder', under); gl.drawArrays(gl.TRIANGLES, 0, wordCount); } gl.bindVertexArray(empty); }
        if (flightCount && flying) { gl.bindVertexArray(flightVao); s = use(P.flight, lens, c); s.i1('uOwn', who); gl.drawArrays(gl.POINTS, 0, flightCount); gl.bindVertexArray(empty); } }; written(own ? 0 : -1, near, cam);
      if (pour?.length) { s = use(P.pour); for (const q of pour) { if (q.count < 1) continue; s.i1('uFrom', q.first); s.i1('uDir', q.dir); s.i1('uEach', q.each); s.f1('uFall', q.fall); s.f1('uHigh', q.high); gl.drawArrays(gl.POINTS, 0, q.count * q.each); } }
      if (lit > 0) { gl.blendFunc(gl.ONE, gl.ONE); s = use(P.flame); s.f4('uAt', diya.x, diya.y, diya.size, 0); s.f2('uWay', ...way); for (const halo of [1, 0]) { s.f1('uHalo', halo); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); }
      if (ledge) { const paintStep = then => { now = then; s = use(P.step); s.f3('uStoneA', now.look.stoneA || [.05, .045, .04]); s.f3('uStoneB', now.look.stoneB || [.18, .16, .14]); s.f4('uLedge', ...ledge.way, ledge.at, ledge.unit); const at = new Float32Array(12), heap = new Float32Array(9); bowls.slice(0, 3).forEach((b, i) => { at.set([b.x, b.y, b.shown > .05 ? b.r : 0, 0], i * 4); heap.set(b.heap || FLOUR, i * 3); }); gl.uniform4fv(P.step.u.uBowls, at); gl.uniform3fv(P.step.u.uSpill, heap); gl.drawArrays(gl.TRIANGLES, 0, 3); now = moment; }, lip = Math.round(3.2 / ledge.unit);
        if (saves) slowly('step', keyOf(ledge.at, ...bowls.flatMap(b => [b.x, b.y, b.shown > .05 ? b.r : 0])), ledge.way[1] ? [0, Math.max(0, beyond - lip), W, H] : [0, 0, Math.max(0, lip - beyond), H], into, moment, paintStep); else { within(true); paintStep(moment); } gl.disable(gl.SCISSOR_TEST); }
      if (own) written(1, self.lens(own), own);
      for (const b of bowls) if (b.shown > .01) { s = use(P.bowl); s.f4('uBowl', b.x, b.y, b.r, b.full ?? 1); s.f4('uFeel', b.loud || 0, b.press || 0, b.shown, b.ready || 0); s.f3('uHeap', b.heap || FLOUR); s.f1('uSign', b.sign || 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      if (motes) { gl.blendFunc(gl.ONE, gl.ONE); use(P.motes); gl.drawArrays(gl.POINTS, 0, motes); }
    },
  };
  build();
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; canvas.style.visibility = 'hidden'; });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; canvas.style.visibility = ''; const s = shape, ink = self.ink, filled = fills.slice(); build(); voicesNew = true; if (wordCount) self.room(wordCount, flightCount); if (s) { self.setShape(s); self.ink.set(ink); self.inked(0, s.n); fills.set(filled); } self.onrestored?.(); });
  return self;
}
