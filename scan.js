// Reads which souvenirs are collected from a screenshot of the in-game souvenir page.
// It all runs in the browser. The picture is never uploaded.
// scan(image, sheet, ids) returns [{i, on, sure}]: the index into ids, whether it is collected,
// and whether the reading is safe to use without asking.
const scan=(()=>{
const N=24, M=[]; // each medallion is compared as an N by N picture, inside a circle
for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(Math.hypot(x+.5-N/2,y+.5-N/2)<N/2-1)M.push(y*N+x);
const pixels=(im,w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.fillStyle='#181d1f';g.fillRect(0,0,w,h);g.drawImage(im,0,0,w,h);return g.getImageData(0,0,w,h)};
// Average the square of half-width r around cx,cy down to the N by N picture. Null if it leaves the image.
function sample({data:d,width:W,height:H},cx,cy,r,grey){
  if(cx-r<-1||cy-r<-1||cx+r>W+1||cy+r>H+1)return null;
  const s=2*r/N,k=Math.max(2,Math.ceil(s)),L=new Float32Array(M.length),C=new Float32Array(M.length*2);
  M.forEach((m,j)=>{let R=0,G=0,B=0;const x0=cx-r+(m%N)*s,y0=cy-r+(m/N|0)*s;
    for(let a=0;a<k;a++)for(let b=0;b<k;b++){
      const x=Math.min(W-1.001,Math.max(0,x0+(b+.5)*s/k-.5)),y=Math.min(H-1.001,Math.max(0,y0+(a+.5)*s/k-.5)),X=x|0,Y=y|0,u=x-X,v=y-Y,p=(Y*W+X)*4,q=p+W*4;
      const f=o=>(d[p+o]*(1-u)+d[p+4+o]*u)*(1-v)+(d[q+o]*(1-u)+d[q+4+o]*u)*v;R+=f(0);G+=f(1);B+=f(2)}
    const n=k*k;R/=n;G/=n;B/=n;const l=grey?Math.max(R,G,B):.3*R+.59*G+.11*B;L[j]=l;C[2*j]=R-l;C[2*j+1]=B-l});
  let a=0;for(const l of L)a+=l;a/=L.length;let e=0;for(let j=0;j<L.length;j++){L[j]-=a;e+=L[j]*L[j]}
  e=Math.sqrt(e);for(let j=0;j<L.length;j++)L[j]/=e||1;
  return{L,C,e:e/Math.sqrt(L.length)};
}
const dot=(a,b)=>{let s=0;for(let j=0;j<a.length;j++)s+=a[j]*b[j];return s};
const median=a=>a.sort((x,y)=>x-y)[a.length>>1];
// Every medallion has a black ring. Find square, connected black shapes.
function rings({data:d,width:W,height:H},T){
  const on=new Uint8Array(W*H),out=[],q=new Int32Array(W*H);
  for(let i=0;i<on.length;i++)on[i]=.3*d[i*4]+.59*d[i*4+1]+.11*d[i*4+2]<T?1:0;
  for(let i=0;i<on.length;i++){if(on[i]!==1)continue;
    let h=0,t=0,x0=W,x1=0,y0=H,y1=0;q[t++]=i;on[i]=2;
    while(h<t){const p=q[h++],x=p%W,y=p/W|0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      for(let b=-1;b<2;b++)for(let a=-1;a<2;a++){const X=x+a,Y=y+b;if(X<0||Y<0||X>=W||Y>=H)continue;const n=Y*W+X;if(on[n]===1){on[n]=2;q[t++]=n}}}
    const w=x1-x0+1,v=y1-y0+1;
    if(w>=16&&w<W/3&&Math.abs(w-v)<=Math.max(2,w*.1))out.push({x:(x0+x1+1)/2,y:(y0+y1+1)/2,s:(w+v)/2});}
  return out;
}
// Shapes of one size, evenly spaced, may be the grid. Try the few most common sizes.
function grids(R){
  const out=[];let left=R;
  for(let k=0;k<4&&left.length>3;k++){let best=[];
    for(const a of left){const g=left.filter(b=>Math.abs(b.s-a.s)<=Math.max(1.5,a.s*.06));if(g.length>best.length)best=g}
    const g=grid(best);if(g)out.push(g);left=left.filter(b=>!best.includes(b))}
  return out;
}
function grid(best){
  if(best.length<4)return null;
  const s=median(best.map(b=>b.s)),gaps=[];
  for(const a of best)for(const b of best){const dx=b.x-a.x,dy=b.y-a.y;
    if(dx>s&&dx<s*2&&Math.abs(dy)<s*.15)gaps.push(dx);if(dy>s&&dy<s*2&&Math.abs(dx)<s*.15)gaps.push(dy)}
  if(!gaps.length)return null;
  let p=median(gaps);
  const axis=k=>{ // fit position = o + n*p, starting from the shape most others line up with
    let top=null;for(const a of best){const g=best.filter(b=>{const n=(b[k]-a[k])/p;return Math.abs(n-Math.round(n))<.12});if(!top||g.length>top.g.length)top={a,g}}
    const v=top.g.map(b=>[Math.round((b[k]-top.a[k])/p),b[k]]),m=v.length,A=v.reduce((t,x)=>t+x[0],0)/m,B=v.reduce((t,x)=>t+x[1],0)/m;
    const D=v.reduce((t,x)=>t+(x[0]-A)**2,0),q=D?v.reduce((t,x)=>t+(x[0]-A)*(x[1]-B),0)/D:p;return{o:B-A*q,p:q,n:m}};
  return{s,X:axis('x'),Y:axis('y'),n:best.length};
}
const ICON=.44; // the picture's radius as a share of the ring's width
// The game draws a missing souvenir in grey, using the brightest of its three colour channels.
function templates(sheet,n){const S=pixels(sheet,sheet.naturalWidth||sheet.width,sheet.naturalHeight||sheet.height),c=S.width/12,at=(i,g)=>sample(S,(i%12+.5)*c,((i/12|0)+.5)*c,c/2,g);
  return Array.from({length:n},(_,i)=>({on:at(i),off:at(i,true)}))}
const ringLuma=({data:d,width:W,height:H},x,y,r)=>{let t=0;for(let a=0;a<48;a++){const X=Math.round(x+r*Math.cos(a*Math.PI/24)-.5),Y=Math.round(y+r*Math.sin(a*Math.PI/24)-.5);if(X<0||Y<0||X>=W||Y>=H)return 255;const p=(Y*W+X)*4;t+=.3*d[p]+.59*d[p+1]+.11*d[p+2]}return t/48};
function read(P,G,T){
  const cells=[];
  for(let y=G.Y.o-Math.floor(G.Y.o/G.Y.p)*G.Y.p;y<P.height;y+=G.Y.p)for(let x=G.X.o-Math.floor(G.X.o/G.X.p)*G.X.p;x<P.width;x+=G.X.p){
    if(ringLuma(P,x,y,G.s*.47)>30)continue;
    const p=sample(P,x,y,G.s*ICON);if(!p||p.e<4)continue;
    const m=T.map((t,i)=>{const a=dot(p.L,t.on.L),b=dot(p.L,t.off.L);
      return{i,s:Math.max(a,b),on:dot(p.C,t.on.C)/dot(t.on.C,t.on.C)}}).sort((a,b)=>b.s-a.s);
    cells.push({m})}
  return cells;
}
function find(im,T){
  const w=im.naturalWidth||im.width,h=im.naturalHeight||im.height;let best=null;
  for(const z of[1,2]){if(z>1&&Math.max(w,h)>2000)break;const P=pixels(im,w*z,h*z);
    for(const t of[8,14,20,25,4]){
      for(const G of grids(rings(P,t))){
        if(G.X.p*G.Y.p*2000<P.width*P.height||Math.abs(G.X.p/G.Y.p-1)>.05)continue;
        const cells=read(P,G,T),score=cells.reduce((a,c)=>a+Math.max(0,c.m[0].s-.7),0);
        if(!best||score>best.score)best={score,cells}}
      if(best&&best.score>best.cells.length*.2&&best.cells.length>=24)return best.cells}
    if(best&&best.score>4)break}
  return best&&best.score>1?best.cells:[];
}
function scan(im,sheet,ids){
  const T=templates(sheet,ids.length),cells=find(im,T);
  // Best pairs first, each souvenir once.
  const all=[];cells.forEach((c,n)=>c.m.forEach(m=>{if(m.s>.6)all.push({c,n,...m})}));all.sort((a,b)=>b.s-a.s);
  const used=new Set();
  for(const a of all)if(!a.c.hit&&!used.has(a.i)){a.c.hit=a;used.add(a.i)}
  const hits=cells.map(c=>c.hit).filter(Boolean);
  // A real page matches closely nearly everywhere. Anything looser is another screen, or too small to read.
  if(hits.length<4||median(hits.map(h=>h.s))<.85)return[];
  for(const h of hits){h.got=h.on>.35;h.sure=h.s>.65&&(h.on<.2||h.on>.45)}
  // Some souvenirs share one picture. The game lists collected ones first, then missing ones, each
  // in id order, so the neighbours tell which twin a medallion is.
  const key=i=>ids[i].toUpperCase(),twins=i=>T.map((t,j)=>j).filter(j=>j===i||dot(T[i].on.L,T[j].on.L)>.99);
  for(const h of hits)h.tw=twins(h.i);
  const done=new Set();
  for(const h of hits){if(h.tw.length<2||done.has(h.i))continue;
    const g=hits.filter(x=>h.tw.includes(x.i));g.forEach(x=>done.add(x.i));
    if(g.length===h.tw.length&&g.every(x=>x.got===g[0].got))continue;
    const near=(x,d)=>{for(let k=hits.indexOf(x)+d;hits[k];k+=d)if(hits[k].tw.length<2&&hits[k].sure)return hits[k].got===x.got?hits[k]:null;return null};
    const fits=(x,i)=>{const a=near(x,-1),b=near(x,1);return(a||b)&&(!a||key(a.i)<key(i))&&(!b||key(i)<key(b.i))};
    const pick=g.map(x=>h.tw.filter(i=>fits(x,i)));
    if(pick.every(p=>p.length===1)&&new Set(pick.map(p=>p[0])).size===g.length)g.forEach((x,k)=>x.i=pick[k][0]);
    else g.forEach(x=>x.sure=false)}
  return hits.map(h=>({i:h.i,on:h.got,sure:h.sure}));
}
return scan;
})();
