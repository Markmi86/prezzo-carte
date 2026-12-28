// Tutto ciò che guarda l'immagine: angoli, raddrizzamento, testo, usura dei bordi.
const Vision=(()=>{
const W=1260,H=1760,MM=20; // 63 × 88 mm a 20 px/mm
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=Math.round(w);c.height=Math.round(h);return c};
const ctx=c=>c.getContext('2d',{willReadFrequently:true});
async function load(file,max=3800){const u=URL.createObjectURL(file);try{const im=new Image();im.src=u;await im.decode();const k=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight)),c=canvas(im.naturalWidth*k,im.naturalHeight*k);ctx(c).drawImage(im,0,0,c.width,c.height);return c}finally{URL.revokeObjectURL(u)}}
const med=a=>{a.sort((x,y)=>x-y);return a[a.length>>1]||0};
// Cerca la sagoma più grande diversa dallo sfondo; angoli in frazioni 0..1.
function corners(src){
  const tries=[[1,28],[1,16],[.7,12],[2,45]];let r;for(const[a,b]of tries){r=cornersAt(src,a,b);if(r.ok)return r}return r;
}
function cornersAt(src,mul,min){
  const def={q:[[.1,.1],[.9,.1],[.9,.9],[.1,.9]],ok:false},k=320/Math.max(src.width,src.height),c=canvas(src.width*k,src.height*k),w=c.width,h=c.height,g=ctx(c);g.drawImage(src,0,0,w,h);const d=g.getImageData(0,0,w,h).data;
  const b=[[],[],[]];for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(x<4||y<4||x>=w-4||y>=h-4){const i=(y*w+x)*4;for(let j=0;j<3;j++)b[j].push(d[i+j])}
  const m=b.map(a=>med(a)),dist=i=>Math.hypot(d[i]-m[0],d[i+1]-m[1],d[i+2]-m[2]),noise=[];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(x<4||y<4||x>=w-4||y>=h-4)noise.push(dist((y*w+x)*4));
  noise.sort((a,b)=>a-b);const th=Math.max(min,noise[Math.floor(noise.length*.9)]*1.5*mul),lab=new Int32Array(w*h);let best=null;
  for(let s=0;s<w*h;s++){if(lab[s]||dist(s*4)<th)continue;const st=[s];lab[s]=1;let n=0,q=[[1e9],[-1e9],[-1e9],[1e9]];
    while(st.length){const p=st.pop(),x=p%w,y=(p/w)|0;n++;const a=x+y,e=x-y;if(a<q[0][0])q[0]=[a,x,y];if(e>q[1][0])q[1]=[e,x,y];if(a>q[2][0])q[2]=[a,x,y];if(e<q[3][0])q[3]=[e,x,y];
      for(const[r,t]of[[x+1,y],[x-1,y],[x,y+1],[x,y-1]])if(r>=0&&t>=0&&r<w&&t<h){const o=t*w+r;if(!lab[o]&&dist(o*4)>=th){lab[o]=1;st.push(o)}}}
    if(!best||n>best.n)best={n,q}}
  if(!best||best.n<w*h*.08)return def;
  const p=best.q.map(a=>[a[1],a[2]]),L=(a,b)=>Math.hypot(p[a][0]-p[b][0],p[a][1]-p[b][1]),ww=(L(0,1)+L(2,3))/2,hh=(L(1,2)+L(3,0))/2,r=ww/hh;
  if(r<.58||r>.86)return def;
  return refine(src,p.map(([x,y])=>[(x+.5)/w,(y+.5)/h]),m,th);
}
// Gli angoli veri sono arrotondati: si ricavano incrociando le rette dei quattro lati.
function refine(src,q,m,th){
  const k=Math.min(1,1400/Math.max(src.width,src.height)),c=canvas(src.width*k,src.height*k),w=c.width,h=c.height,g=ctx(c);g.drawImage(src,0,0,w,h);const d=g.getImageData(0,0,w,h).data;
  const p=q.map(([x,y])=>[x*w,y*h]),far=(x,y)=>{x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=w||y>=h)return false;const i=(y*w+x)*4;return Math.hypot(d[i]-m[0],d[i+1]-m[1],d[i+2]-m[2])>=th},lines=[];
  for(let s=0;s<4;s++){const a=p[s],b=p[(s+1)%4],len=Math.hypot(b[0]-a[0],b[1]-a[1]),t=[(b[0]-a[0])/len,(b[1]-a[1])/len],n=[t[1],-t[0]],R=len*.045,pts=[];
    for(let i=0;i<90;i++){const u=len*(.12+.76*i/89),x=a[0]+t[0]*u,y=a[1]+t[1]*u;for(let r=R;r>-R;r-=.5){let ok=true;for(let j=0;j<5&&ok;j++)ok=far(x+n[0]*(r-j),y+n[1]*(r-j));if(ok){if(r<R-1)pts.push([u,r]);break}}}
    if(pts.length<30)return{q,ok:false};
    let sl=0,of=med(pts.map(v=>v[1])),use=pts;
    const S=[];for(let i=0;i<pts.length;i++)for(let j=i+15;j<pts.length;j+=3)S.push((pts[j][1]-pts[i][1])/(pts[j][0]-pts[i][0]));sl=med(S);of=med(pts.map(v=>v[1]-sl*v[0]));
    use=pts.filter(v=>Math.abs(v[1]-sl*v[0]-of)<2);if(use.length>20){const X=use.reduce((z,v)=>z+v[0],0)/use.length,Y=use.reduce((z,v)=>z+v[1],0)/use.length;sl=use.reduce((z,v)=>z+(v[0]-X)*(v[1]-Y),0)/use.reduce((z,v)=>z+(v[0]-X)**2,0);of=Y-sl*X}
    lines.push([[a[0]+n[0]*of,a[1]+n[1]*of],[t[0]+n[0]*sl,t[1]+n[1]*sl]])}
  const out=[0,1,2,3].map(i=>{const[A,u]=lines[(i+3)%4],[B,v]=lines[i],D=u[0]*v[1]-u[1]*v[0],e=((B[0]-A[0])*v[1]-(B[1]-A[1])*v[0])/D;return[(A[0]+u[0]*e+.5)/w,(A[1]+u[1]*e+.5)/h]});
  if(out.some(([x,y],i)=>!isFinite(x+y)||Math.hypot(x-q[i][0],y-q[i][1])>.08))return{q,ok:false};
  return{ok:true,q:out.map(a=>a.map(v=>Math.min(1,Math.max(0,v))))};
}
function solve(A,b){const n=b.length;for(let i=0;i<n;i++){let p=i;for(let r=i+1;r<n;r++)if(Math.abs(A[r][i])>Math.abs(A[p][i]))p=r;[A[i],A[p]]=[A[p],A[i]];[b[i],b[p]]=[b[p],b[i]];for(let r=i+1;r<n;r++){const f=A[r][i]/A[i][i];for(let c=i;c<n;c++)A[r][c]-=f*A[i][c];b[r]-=f*b[i]}}
  const x=Array(n);for(let i=n-1;i>=0;i--){let s=b[i];for(let c=i+1;c<n;c++)s-=A[i][c]*x[c];x[i]=s/A[i][i]}return x}
function warp(src,q){
  const A=[],b=[],to=[[0,0],[W,0],[W,H],[0,H]];q.forEach(([u,v],i)=>{const X=u*src.width,Y=v*src.height,[x,y]=to[i];A.push([x,y,1,0,0,0,-x*X,-y*X]);b.push(X);A.push([0,0,0,x,y,1,-x*Y,-y*Y]);b.push(Y)});
  const h=solve(A,b),s=ctx(src).getImageData(0,0,src.width,src.height).data,sw=src.width,sh=src.height,out=canvas(W,H),g=ctx(out),im=g.createImageData(W,H),o=im.data;
  for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i+=4){const z=h[6]*x+h[7]*y+1,X=Math.max(0,Math.min(sw-1.001,(h[0]*x+h[1]*y+h[2])/z)),Y=Math.max(0,Math.min(sh-1.001,(h[3]*x+h[4]*y+h[5])/z)),a=X|0,c=Y|0,fx=X-a,fy=Y-c,j=(c*sw+a)*4;
    for(let k=0;k<3;k++)o[i+k]=(s[j+k]*(1-fx)+s[j+4+k]*fx)*(1-fy)+(s[j+sw*4+k]*(1-fx)+s[j+sw*4+4+k]*fx)*fy;o[i+3]=255}
  g.putImageData(im,0,0);return out;
}
// Bianco e nero locale: regge riflessi, sfondi illustrati e testo chiaro.
function local(c,invert){const g=ctx(c),w=c.width,h=c.height,im=g.getImageData(0,0,w,h),d=im.data,I=new Float64Array((w+1)*(h+1)),r=Math.max(12,Math.round(h/7));
  for(let y=0;y<h;y++){let s=0;for(let x=0;x<w;x++){s+=d[(y*w+x)*4];I[(y+1)*(w+1)+x+1]=I[y*(w+1)+x+1]+s}}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const a=Math.max(0,x-r),b=Math.min(w,x+r),e=Math.max(0,y-r),f=Math.min(h,y+r),m=(I[f*(w+1)+b]-I[e*(w+1)+b]-I[f*(w+1)+a]+I[e*(w+1)+a])/((b-a)*(f-e)),i=(y*w+x)*4,z=d[i];d[i+1]=(invert?z>m+18:z<m-18)?0:255}
  for(let i=0;i<d.length;i+=4)d[i]=d[i+2]=d[i+1];g.putImageData(im,0,0);return c}
function crop(src,x,y,w,h,k=1,invert=false){
  const c=canvas(src.width*w*k,src.height*h*k),g=ctx(c);g.imageSmoothingQuality='high';g.drawImage(src,src.width*x,src.height*y,src.width*w,src.height*h,0,0,c.width,c.height);
  const im=g.getImageData(0,0,c.width,c.height),d=im.data,hist=new Uint32Array(256);for(let i=0;i<d.length;i+=4){const v=(d[i]*.3+d[i+1]*.59+d[i+2]*.11)|0;d[i]=v;hist[v]++}
  let n=d.length/4,lo=0,hi=255,s=0;while(lo<255&&(s+=hist[lo])<n*.01)lo++;s=0;while(hi>0&&(s+=hist[hi])<n*.01)hi--;
  for(let i=0;i<d.length;i+=4){let v=Math.max(0,Math.min(255,(d[i]-lo)*255/Math.max(1,hi-lo)));if(invert)v=255-v;d[i]=d[i+1]=d[i+2]=v}g.putImageData(im,0,0);return c;
}
let worker=null;
const ocr=()=>worker||=(async()=>{const p=new URL('vendor/',location.href).href;return Tesseract.createWorker('eng',1,{workerPath:p+'worker.min.js',corePath:p,langPath:p,gzip:true})})().catch(e=>{worker=null;throw e});
async function read(c,psm,wl=''){const w=await ocr();await w.setParameters({tessedit_pageseg_mode:String(psm),tessedit_char_whitelist:wl});return(await w.recognize(c)).data.text||''}
const flat=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function lev(a,b){let p=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const c=[i];for(let j=1;j<=b.length;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[b.length]}
// Quanto un nome del catalogo somiglia al testo letto, 0..1.
function similar(text,name){const n=flat(name).replace(/[^a-z0-9]/g,''),t=flat(text).replace(/[^a-z0-9]/g,'');if(!n||!t)return 0;let best=0;for(let i=0;i<=Math.max(0,t.length-n.length);i++)best=Math.max(best,1-lev(t.slice(i,i+n.length),n)/n.length);return best}
const WORDS={it:'debolezza resistenza ritirata allenatore infligge avversario',en:'weakness resistance retreat trainer damage opponent',fr:'faiblesse resistance retraite dresseur degats adversaire',de:'schwache resistenz ruckzug trainer schaden gegners',es:'debilidad resistencia retirada entrenador rival contra',pt:'fraqueza resistencia recuo treinador oponente causa'};
function language(text){const t=flat(text).match(/[a-z]{4,}/g)||[],s=Object.entries(WORDS).map(([l,w])=>[l,w.split(' ').reduce((a,x)=>a+Math.max(0,...t.map(y=>{const d=Math.abs(x.length-y.length)>1?9:lev(x,y);return d===0?1:d===1&&x.length>6?.6:0})),0)]).sort((a,b)=>b[1]-a[1]);
  return s[0][1]<.6?{lang:'xx',sure:false}:{lang:s[0][0],sure:s[0][1]-s[1][1]>=.8}}
// Tutte le letture possibili del numero; "certa" se la barra è stata letta davvero.
function numbers(text){const out=[],t=text.toUpperCase();
  for(const m of t.matchAll(/([A-Z]{0,3}\d{1,3})\s*[\/|]\s*([A-Z]{0,3}\d{2,3})(?!\d)/g)){const n=m[1].match(/(TG|GG|SV|RC|SH|H|SL)?(\d{1,3})$/);if(n)out.push({no:(n[1]||'')+n[2],tot:m[2].match(/\d{2,3}$/)[0],sub:/^(TG|GG|SV|RC|SH|H|SL)\d/.test(m[2]),sure:true})}
  for(const m of t.matchAll(/(?:^|\D)(\d{3})[17IL](\d{3})(?!\d)/g))out.push({no:m[1],tot:m[2],sub:false,sure:false});
  return out}
function sticker(text){const f=s=>{const n=parseFloat(s.replace(',','.'));return n>0&&n<100000?n:null};const m=text.match(/(?:€|EUR)\s*(\d{1,5}(?:[.,]\d{1,2})?)/i)||text.match(/(\d{1,5}(?:[.,]\d{1,2})?)\s*(?:€|EUR|euro)/i)||text.match(/(?:^|\s)(\d{1,4}[.,]\d{2})(?=\s|$)/m);return m?f(m[1]):null}
async function front(card,photo,step){
  const wl='0123456789/ ABCDEGHLMNRSTVW',nums=[],log=[],views=[];
  const pre=(x,y,w,h,k,mode)=>{const c=crop(card,x,y,w,h,k,mode===1);return mode>1?local(c,mode===3):c};
  step('Leggo il numero…');
  search:for(const mode of[0,2,3,1])for(const x of[.02,.5]){const c=pre(x,.918,.48,.067,2,mode);if(!mode)views.push(c);const t=await read(c,11,wl);log.push(t);const n=numbers(t);nums.push(...n);if(n.some(z=>z.sure))break search}
  step('Leggo il nome…');const names=[];for(const mode of[0,2,3]){const c=pre(.04,.025,.74,.085,1.5,mode);if(!mode)views.push(c);const t=(await read(c,6)).replace(/\s+/g,' ').trim();names.push(t)}
  step('Riconosco la lingua…');const body=await read(crop(card,.04,.5,.92,.45,1.3),6);
  step('Cerco un cartellino…');const all=await read(crop(photo,0,0,1,1,Math.min(1,2000/Math.max(photo.width,photo.height))),11);nums.push(...numbers(body),...numbers(all));
  nums.sort((a,b)=>b.sure-a.sure);
  return{num:nums[0]||null,nums,name:names.join(' '),log:[...names.map(t=>'Nome: '+t),...log.map(t=>'Numero: '+t),'Testo: '+body].map(t=>t.replace(/\s+/g,' ').trim().slice(0,220)),views,body,ask:sticker(all),...language(names.join(' ')+' '+body+' '+all)};
}
// Impronta dell'immagine per confrontare la carta con quelle del catalogo.
function print(src){const c=canvas(18,25),g=ctx(c);g.imageSmoothingQuality='high';let s=src,w=src.width,h=src.height;while(w>72){const t=canvas(w/2,h/2);ctx(t).drawImage(s,0,0,t.width,t.height);s=t;w=t.width;h=t.height}g.drawImage(s,0,0,18,25);const d=g.getImageData(0,0,18,25).data,v=[];for(let j=0;j<3;j++){const a=[];for(let y=1;y<24;y++)for(let x=1;x<17;x++)a.push(d[(y*18+x)*4+j]);const m=a.reduce((p,q)=>p+q)/a.length,n=Math.sqrt(a.reduce((p,q)=>p+(q-m)**2,0))||1;v.push(...a.map(q=>(q-m)/n))}return v}
const alike=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)/3;
// Usura: punti chiari sul bordo, confrontati con il colore del bordo stesso.
function wear(card){
  const d=ctx(card).getImageData(0,0,W,H).data,R=3*MM,inset=(x,y)=>{const a=Math.min(x,W-1-x),b=Math.min(y,H-1-y);return a<R&&b<R?R-Math.hypot(R-a,R-b):Math.min(a,b)};
  const lum=i=>d[i]*.3+d[i+1]*.59+d[i+2]*.11,ref=[[[],[],[]],[[],[],[]],[[],[],[]],[[],[],[]]],side=(x,y)=>{const v=[y,W-1-x,H-1-y,x];return v.indexOf(Math.min(...v))},near=(x,y)=>x<60||y<60||x>=W-60||y>=H-60;
  for(let y=0;y<H;y+=3)for(let x=0;x<W;x+=3){if(!near(x,y))continue;const n=inset(x,y);if(n>1.2*MM&&n<2.2*MM){const i=(y*W+x)*4,s=ref[side(x,y)];for(let j=0;j<3;j++)s[j].push(d[i+j])}}
  const m=ref.map(s=>s.map(a=>med(a))),dev=ref.map((s,k)=>med(s[0].map((_,i)=>Math.abs(s[0][i]-m[k][0])+Math.abs(s[1][i]-m[k][1])+Math.abs(s[2][i]-m[k][2])))),ml=m.map(c=>c[0]*.3+c[1]*.59+c[2]*.11);
  const spread=Math.max(...[0,1,2].map(j=>Math.max(...m.map(c=>c[j]))-Math.min(...m.map(c=>c[j]))));
  const map=canvas(W/3,H/3),g=ctx(map);g.drawImage(card,0,0,map.width,map.height);
  if(med([...dev])>45||spread>90||Math.min(...ml)>205)return{ok:false,map};
  let n=0,bad=0;const C=[[0,0],[0,0],[0,0],[0,0]];g.fillStyle='#ff1e00';
  for(let y=0;y<H;y+=2)for(let x=0;x<W;x+=2){if(!near(x,y))continue;const q=inset(x,y);if(q<.4*MM||q>1.2*MM)continue;const i=(y*W+x)*4,s=side(x,y),c=m[s],far=Math.hypot(d[i]-c[0],d[i+1]-c[1],d[i+2]-c[2]),b=far>60&&lum(i)>ml[s]+30;
    n++;const cx=x<6*MM?0:x>W-6*MM?1:-1,cy=y<6*MM?0:y>H-6*MM?1:-1;if(cx>=0&&cy>=0){C[cy*2+cx][0]++;if(b)C[cy*2+cx][1]++}if(b){bad++;g.fillRect(x/3-1,y/3-1,2.5,2.5)}}
  const w=bad/n,c=Math.max(...C.map(a=>a[1]/a[0])),z=Math.max(w,c/3);
  return{ok:true,map,edge:w,corner:c,grade:z<.012?'NM':z<.05?'EX':z<.12?'GD':z<.25?'LP':'PL'};
}
function blurry(card){const c=canvas(315,440),g=ctx(c);g.drawImage(card,0,0,315,440);const d=g.getImageData(0,0,315,440).data,v=(x,y)=>d[(y*315+x)*4+1];let s=0,q=0,n=0;for(let y=1;y<439;y++)for(let x=1;x<314;x++){const l=4*v(x,y)-v(x-1,y)-v(x+1,y)-v(x,y-1)-v(x,y+1);s+=l;q+=l*l;n++}return q/n-(s/n)**2<60}
return{load,print,alike,corners,warp,front,wear,blurry,similar,flat};
})();
