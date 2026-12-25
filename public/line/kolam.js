// One unbroken line around a grid of dots. Doubled coordinates: dots at (odd,odd), mid-edges have X+Y odd.
(function(root){
function rng(seed){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
function region(kind,k){const c=new Set(),K=(i,j)=>i+','+j;
  for(let i=-k;i<=k;i++)for(let j=-k;j<=k;j++){
    if(kind==='diamond'&&Math.abs(i)+Math.abs(j)<=k)c.add(K(i,j));
    if(kind==='square')c.add(K(i,j));
    if(kind==='round'&&i*i+j*j<=k*k+k*0.9)c.add(K(i,j));}
  if(kind==='disc'){const n=Math.ceil(Math.sqrt(k));for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)if(i*i+j*j<=k)c.add(K(i,j))}
  return c}
const has=(c,i,j)=>c.has(i+','+j);
function edges(c){ // each mid-edge: position (2i±1..), orientation, border?
  const m=new Map();
  for(const s of c){const[i,j]=s.split(',').map(Number);
    for(const[dx,dy,o]of[[1,0,'v'],[-1,0,'v'],[0,1,'h'],[0,-1,'h']]){
      const X=2*i+dx,Y=2*j+dy,k=X+','+Y;if(!m.has(k))m.set(k,{X,Y,o,border:!has(c,i+dx,j+dy)})}}
  return m}
const rot=([x,y])=>[-y,x],flip=([x,y])=>[-x,y];
function orbit(X,Y,sym){const out=new Set();let p=[X,Y];
  for(let r=0;r<4;r++){out.add(p.join());if(sym==='d4')out.add(flip(p).join());p=rot(p)}
  if(sym==='c2')return new Set([[X,Y].join(),[-X,-Y].join()]);
  if(sym==='d2')return new Set([[X,Y].join(),[-X,Y].join(),[X,-Y].join(),[-X,-Y].join()]); // the same left and right, and above and below
  return out}
// state: 0 cross, 1 wall between the two dots, 2 bridge joining the two dots
function design(c,seed,sym,pWall,pBridge){const E=edges(c),r=rng(seed),st=new Map();
  for(const[k,e]of E){if(st.has(k))continue;let v=0;if(!e.border){const u=r();v=u<pWall?1:u<pWall+pBridge?2:0;
      if(sym==='d2'&&v===1&&(e.Y===0&&e.o==='v'||e.X===0&&e.o==='h'))v=0} // a wall across a mirror always splits the line in two
    for(const q of orbit(e.X,e.Y,sym))if(E.has(q))st.set(q,E.get(q).border?1:v)}
  return{E,st}}
function step(E,st,X,Y,dx,dy){const e=E.get(X+','+Y),s=e.border?1:st.get(X+','+Y);
  if(s===0)return[dx,dy];
  const vertical=(e.o==='v')===(s===1); // a wall lies along the shared edge, a bridge lies across it
  return vertical?[-dx,dy]:[dx,-dy]}
function trace(E,st,c){ // follow the line until it closes; the count of closed loops tells us if it is one line
  const seen=new Set(),loops=[];
  for(const[,e]of E)for(const[dx0,dy0]of[[1,1],[1,-1],[-1,1],[-1,-1]]){
    let X=e.X,Y=e.Y;const ci=e.o==='v'?(X+dx0)/2:X/2,cj=e.o==='v'?Y/2:(Y+dy0)/2;if(!has(c,ci,cj))continue; // only strands inside a dot's own cell
    let dx=dx0,dy=dy0;const v=[];let id=X+','+Y+','+dx+','+dy;if(seen.has(id))continue;
    while(!seen.has(id)){seen.add(id);const NX=X+dx,NY=Y+dy;const[nx,ny]=step(E,st,NX,NY,dx,dy);
      seen.add(NX+','+NY+','+(-dx)+','+(-dy)); // same stretch walked backwards
      v.push({X:NX,Y:NY,ix:dx,iy:dy,ox:nx,oy:ny});X=NX;Y=NY;dx=nx;dy=ny;id=X+','+Y+','+dx+','+dy;
      if(v.length>9999)break}
    loops.push(v)}
  return loops}
function curve(E,v,per){ // smooth it: straight through crossings, rounded where it turns back
  const P=v.map(q=>{const e=E.get(q.X+','+q.Y);let x=q.X,y=q.Y;const mx=q.ix!==q.ox,my=q.iy!==q.oy;
    const d=e.border?.30:-.34;if(mx)x+=Math.sign(q.ix)*d;if(my)y+=Math.sign(q.iy)*d;
    let tx=q.ix+q.ox,ty=q.iy+q.oy;const l=Math.hypot(tx,ty)||1;return{x,y,tx:tx/l,ty:ty/l}});
  const out=[];for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],h=Math.hypot(b.x-a.x,b.y-a.y)*.42;
    for(let s=0;s<per;s++){const t=s/per,u=1-t,c0=u*u*u,c1=3*u*u*t,c2=3*u*t*t,c3=t*t*t;
      out.push([c0*a.x+c1*(a.x+a.tx*h)+c2*(b.x-b.tx*h)+c3*b.x,c0*a.y+c1*(a.y+a.ty*h)+c2*(b.y-b.ty*h)+c3*b.y])}}
  return out}
function find(kind,k,sym,seed0,pw,pb,tries){const c=region(kind,k);
  for(let s=0;s<tries;s++){const{E,st}=design(c,seed0+s,sym,pw,pb),L=trace(E,st,c);
    if(L.length===1)return{c,E,st,line:L[0],seed:seed0+s,tries:s+1}}return null}
function field(m){ // the centre dot, then whole rings of four turned dots, nearest first: any 1+4k size works
  const o=[];for(let i=0;i<=24;i++)for(let j=1;j<=24;j++)o.push([i*i+j*j,Math.atan2(j,i),i,j]);o.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const c=new Set(['0,0']);for(const[,,i,j]of o){if(c.size>=m)break;let x=i,y=j;for(let q=0;q<4;q++){c.add(x+','+y);[x,y]=[-y,x]}}return c}
function single(c,seed0,pw,pb,tries,sym='c4'){for(let s=0;s<tries;s++){const seed=seed0+s*7919,{E,st}=design(c,seed,sym,pw,pb),L=trace(E,st,c);if(L.length===1)return{c,E,st,line:L[0],seed,tries:s+1}}return null}
root.Kolam={region,edges,design,trace,curve,find,rng,field,single};
})(typeof window!=='undefined'?window:globalThis);
