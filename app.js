{
const $=i=>document.getElementById(i),API='https://api.tcgdex.net/v2/';
// nome, id lingua Cardmarket, codice TCGdex
const LANG={it:['Italiano',5,'it'],en:['Inglese',1,'en'],fr:['Francese',2,'fr'],de:['Tedesco',3,'de'],es:['Spagnolo',4,'es'],pt:['Portoghese',8,'pt'],ja:['Giapponese',7,'ja'],ko:['Coreano',10,'ko'],'zh-s':['Cinese semplificato',6,'zh-cn'],'zh-t':['Cinese tradizionale',11,'zh-tw'],xx:['Altra o incerta',0,'en']};
const COND={MT:['Mint',1],NM:['Near Mint',1],EX:['Excellent',.8],GD:['Good',.6],LP:['Light Played',.45],PL:['Played',.3],PO:['Poor',.2]},ORDER=Object.keys(COND);
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}};
const fac=Object.fromEntries(ORDER.map(k=>[k,COND[k][1]]));{const o=store.get('fac',{});for(const k in fac)if(o[k]>0&&o[k]<=2)fac[k]=o[k]}
let photo={},quad={},S={},rows=store.get('rows',[]),removed=null,run=0;if(!Array.isArray(rows))rows=[];
const opts=(id,o)=>$(id).replaceChildren(...o.map(([v,t])=>new Option(t,v)));
opts('lang',Object.entries(LANG).map(([k,v])=>[k,v[0]]));opts('cond',ORDER.map(k=>[k,`${k} · ${COND[k][0]}`]));
$('facs').innerHTML=ORDER.map(k=>`<label>${k} (%)<input id="fac-${k}" inputmode="numeric" value="${Math.round(fac[k]*100)}"></label>`).join('');
const num=v=>{if(typeof v==='number')return isFinite(v)&&v>0?v:null;let s=String(v??'').replace(/[^\d.,]/g,'');if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');const n=parseFloat(s);return n>0?n:null};
const eur=n=>n.toLocaleString('it-IT',{style:'currency',currency:'EUR'}),inp=n=>n?n.toFixed(2).replace('.',','):'',say=t=>$('status').textContent=t;

async function api(path,ms=20000){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);try{const r=await fetch(API+path,{signal:c.signal});if(r.status===404)return null;if(!r.ok)throw Error('TCGdex '+r.status);return await r.json()}finally{clearTimeout(t)}}
const cache={},sets=l=>cache[l]||=api(l+'/sets').then(r=>r||[]).catch(e=>{delete cache[l];throw e});
// Prima i set con lo stesso totale stampato, poi il numero dentro ciascuno; infine per nome.
async function search(l,n,name){
  const m=n.toUpperCase().match(/([A-Z]*\d+)\s*(?:\/\s*([A-Z]*)(\d+))?/),strip=v=>String(v).toUpperCase().replace(/^0+(?=\d)/,''),no=m&&strip(m[1]);let out=[];
  if(m&&m[3]&&!m[2]){const tot=+m[3],hit=(await sets(l)).filter(s=>s.cardCount?.official===tot);
    out=await Promise.allSettled(hit.map(async s=>{const d=await api(`${l}/sets/${encodeURIComponent(s.id)}`),c=d?.cards?.find(c=>strip(c.localId)===no);return c&&{...c,set:{name:s.name}}}));if(out.every(r=>r.status==='rejected')&&out.length)throw out[0].reason;out=out.map(r=>r.value).filter(c=>c?.id)}
  if(!out.length&&name.trim().length>2){const list=await api(`${l}/cards?name=${encodeURIComponent(name.trim())}`)||[];const same=no?list.filter(c=>strip(c.localId)===no):[];out=(same.length?same:list).slice(-40).reverse()}
  return out;
}
// Elenco completo delle carte di una lingua: si scarica una volta alla settimana.
async function catalog(l){return cache['c'+l]||=(async()=>{const url=API+l+'/cards',c=self.caches&&await caches.open('catalogo').catch(()=>null),old=await c?.match(url),age=old?Date.now()-(+old.headers.get('x-at')||0):Infinity;
  if(age<6048e5)return old.json();
  try{const d=await api(l+'/cards',60000)||[];if(d.length)c?.put(url,new Response(JSON.stringify(d),{headers:{'x-at':String(Date.now())}})).catch(()=>{});return d}catch(e){if(old)return old.json();throw e}})().catch(e=>{delete cache['c'+l];throw e})}
// Somma gli indizi: nome simile, numero uguale, totale del set uguale. Nessuno è obbligatorio.
async function guess(l,r){
  const[cards,ss]=await Promise.all([catalog(l),sets(l)]),tot=Object.fromEntries(ss.map(s=>[s.id,s])),strip=v=>String(v).toUpperCase().replace(/^0+(?=\d)/,''),sim={},of=n=>sim[n]??=Vision.similar(r.name,n);
  const nums=r.nums.map(n=>({...n,k:strip(n.no)})),out=[];
  for(const c of cards){if(!c.name)continue;const s=tot[c.id.slice(0,c.id.lastIndexOf('-'))],len=Vision.flat(c.name).replace(/[^a-z0-9]/g,'').length;let n=0;const id=strip(c.localId);for(const x of nums)if(x.k===id)n=Math.max(n,s?.cardCount?.official===+x.tot&&!x.sub?(x.sure?1.3:1):.35);
    const w=len?of(c.name)*(len<4?.5:1):0,score=n+(w>=.6?w*1.1+Math.min(len,14)*.01:0);if(n>=1||w>=.7||(n&&w>=.6))out.push({c:{...c,set:{name:s?.name||''}},score,w,n})}
  return out.sort((a,b)=>b.score-a.score);
}
const image=c=>new Promise(r=>{if(!/^https:\/\/assets\.tcgdex\.net\//.test(c.image||''))return r(null);const i=new Image(),t=setTimeout(()=>r(null),9000);i.crossOrigin='anonymous';i.onload=()=>{clearTimeout(t);try{r(Vision.print(i))}catch{r(null)}};i.onerror=()=>{clearTimeout(t);r(null)};i.src=c.image+'/low.webp'});
async function identify(r,me){
  const l=LANG[$('lang').value][2];say('Cerco la carta nel catalogo, la prima volta ci mette un po’…');
  let g=await guess(l,r);if(!g.length&&l!=='en')g=await guess('en',r);if(me!==run)return;
  g=g.filter(x=>x.score>=g[0].score-.5).slice(0,60);if(!g.length)return false;
  let seen=false;if(g.length>1||g[0].score<1.6){say('Confronto le illustrazioni…');const mine=Vision.print(photo.Fw);for(let i=0;i<g.length;i+=10){await Promise.all(g.slice(i,i+10).map(async x=>{const p=await image(x.c);if(p){x.v=Vision.alike(mine,p);seen=true}}));if(me!==run)return}
    for(const x of g)x.score+=(x.v||0)*1.5;g.sort((a,b)=>b.score-a.score)}
  S.log.push('Migliori: '+g.slice(0,4).map(x=>`${x.c.name} ${x.c.id} (nome ${x.w.toFixed(2)}, numero ${x.n}, immagine ${x.v?.toFixed(2)??'—'})`).join('; '));
  S.cands=g.slice(0,12).map(x=>x.c);const a=g[0],b=g[1],strong=(a.n>=1&&a.w>=.6)||(a.v||0)>=.6;
  if(strong&&(!b||a.score-b.score>=.25))await choose(a.c,me);else{say('Scegli la tua carta tra le più probabili.');draw();$('candBox').scrollIntoView({block:'start'})}
  return true;
}
async function find(auto,ocrName){
  const me=++run,l=LANG[$('lang').value][2],n=$('number').value,name=$('name').value;
  if(!n.trim()&&!name.trim()){say('Scrivi il numero o il nome della carta, poi cerca.');return}
  say('Cerco la carta…');$('find').disabled=true;S.card=null;S.p={};S.cands=[];$('set').value='';$('ref').value='';S.user=false;opts('variant',[]);draw();
  try{let c=await search(l,n,name);if(!c.length&&l!=='en')c=await search('en',n,name);if(me!==run)return;
    const t=ocrName||name;c=c.map(x=>({c:x,s:t?Vision.similar(t,x.name):0})).sort((a,b)=>b.s-a.s);S.cands=c.map(x=>x.c);
    if(!c.length){say('Nessuna carta trovata. Controlla numero, nome e lingua, poi cerca di nuovo.');draw();return}
    const sure=c.length===1?(!t||c[0].s>=.45||!auto):c[0].s>=.65&&c[0].s-c[1].s>=.2;
    if(sure)await choose(c[0].c,me);else{say('Scegli la tua carta tra quelle trovate.');draw();$('candBox').scrollIntoView({block:'start'})}
  }catch(e){console.warn(e);if(me===run)say('Il servizio prezzi non risponde. Controlla la connessione e riprova.')}finally{if(me===run)$('find').disabled=false}
}
async function choose(c,me=++run){
  $('find').disabled=false;say('Leggo il prezzo…');
  try{const l=LANG[$('lang').value][2];let f=c.pricing?c:await api(`${l}/cards/${encodeURIComponent(c.id)}`)||await api(`en/cards/${encodeURIComponent(c.id)}`);if(me!==run)return;if(!f)throw Error('vuota');
    S.card=f;S.user=false;$('name').value=f.name||'';$('set').value=f.set?.name||'';const of=f.set?.cardCount?.official;if(!$('number').value.includes('/'))$('number').value=f.localId+(of?'/'+of:'');
    S.vars=variants(f);opts('variant',S.vars.map((v,i)=>[i,v.label]));pricing();
    say(S.vars.length>1?'Carta trovata. Controlla che la versione sia giusta.':'Carta trovata.');draw();
  }catch(e){console.warn(e);if(me===run)say('Non riesco a leggere questa carta. Riprova.')}
}
const TYPE={normal:'Normale',holo:'Holo',reverse:'Reverse holo'},STAMP={'1st-edition':'prima edizione','pre-release':'prerelease','set-logo':'logo del set',staff:'staff','pokemon-center':'Pokémon Center',snowflake:'fiocco di neve'};
function variants(f){
  const cm=f.pricing?.cardmarket||null,out=[];
  for(const v of f.variants_detailed||[]){const p=v.pricing?.cardmarket||(v.thirdParty?null:cm),pair=(f.variants_detailed||[]).some(o=>o!==v&&o.type!=='reverse'&&!o.stamp&&o.thirdParty?.cardmarket&&o.thirdParty.cardmarket===v.thirdParty?.cardmarket);
    out.push({label:[TYPE[v.type]||v.type,v.subtype,v.foil&&'foil '+v.foil,...[].concat(v.stamp||[]).map(s=>STAMP[s]||s),v.size&&v.size!=='standard'&&v.size].filter(Boolean).join(', '),p,foil:v.type==='reverse'&&(pair||!v.thirdParty)})}
  if(!out.length){const v=f.variants||{};for(const k of['normal','holo','reverse'])if(v[k])out.push({label:TYPE[k],p:cm,foil:k==='reverse'});if(v.firstEdition)out.push({label:'Prima edizione (prezzo non distinto)',p:cm})}
  return out.length?out:[{label:'Unica',p:cm}];
}
function pricing(){const v=S.vars?.[+$('variant').value||0],p=v?.p,g=k=>p?num(v.foil?p[k+'-holo']:p[k]):null;
  S.p={trend:g('trend'),avg30:g('avg30'),low:g('low')};S.date=p?.updated;S.id=p?.idProduct||S.card?.variants_detailed?.find(x=>x.thirdParty?.cardmarket)?.thirdParty.cardmarket;
  const[k,r]=S.p.trend?['tendenza Cardmarket',S.p.trend]:S.p.avg30?['media 30 giorni Cardmarket',S.p.avg30]:S.p.low?['minimo Cardmarket, qualsiasi condizione',S.p.low]:['',null];S.kind=k;S.low=!S.p.trend&&!S.p.avg30;$('ref').value=inp(r);S.user=false}
function calc(){
  const ref=num($('ref').value),ask=num($('ask').value),c=$('cond').value,flat=S.low&&!S.user,v=ref?ref*(flat?1:fac[c]):null;$('val').textContent=v?eur(v):'—';
  $('how').textContent=v?(flat?`${S.kind}: prendilo come riferimento minimo.`:`${eur(ref)} (${S.user?'inserito da te':S.kind}) × ${Math.round(fac[c]*100)}% per condizione ${c}. La lingua non è compensata.`):S.card?'Per questa versione non c’è un prezzo Cardmarket. Puoi scriverlo tu.':'Trova la carta per vedere il prezzo.';
  let t='',col='';if(v&&ask){const d=Math.round((ask/v-1)*100);if(d>15){t=`Caro: chiedono il ${d}% in più del valore stimato.`;col='var(--bad)'}else if(d<-15){t=`Conveniente: costa il ${-d}% in meno del valore stimato.`;col='var(--ok)'}else t=`In linea con il mercato (${d>0?'+':''}${d}%).`}else if(v)t='Nessun cartellino letto. Scrivi il prezzo richiesto per confrontarlo.';
  $('verdict').textContent=t;$('verdict').style.color=col;return v}
function debug(){$('dbg').hidden=!S.log?.length;$('dbgV').replaceChildren(...(S.views||[]));$('dbgT').textContent=[...(S.log||[]),`App 2 · foto ${photo.F?.width}×${photo.F?.height} · angoli ${(quad.F||[]).flat().map(v=>v.toFixed(2)).join(' ')}`].join('\n')}
function draw(){
  debug();
  $('res').hidden=!S.on;$('reset').hidden=!S.on&&!photo.F;if(!S.on)return;
  const cs=S.cands||[];$('candBox').hidden=!cs.length||(cs.length===1&&!!S.card);$('candT').textContent=S.card?'Se non è lei, scegline un’altra':'Quale di queste è la tua?';
  $('cands').replaceChildren(...cs.map(c=>{const b=document.createElement('button');b.setAttribute('aria-pressed',S.card?.id===c.id);if(/^https:\/\/assets\.tcgdex\.net\//.test(c.image||'')){const i=new Image();i.loading='lazy';i.alt='';i.src=c.image+'/low.webp';i.onerror=()=>i.remove();b.append(i)}const t=document.createElement('span');t.textContent=[c.name,c.set?.name||c.id.replace(/-[^-]*$/,''),'n. '+c.localId].join(' · ');b.append(t);b.onclick=()=>choose(c);return b}));
  $('nums').replaceChildren(...[['Tendenza',S.p?.trend],['Media 30 giorni',S.p?.avg30],['Da',S.p?.low]].map(([a,b])=>{const d=document.createElement('div'),t=document.createElement('dt'),x=document.createElement('dd');t.textContent=a;x.textContent=b?eur(b):'—';d.append(t,x);return d}));
  const dt=S.date&&new Date(S.date);$('pnote').textContent=dt&&!isNaN(dt)?`Listino aggiornato il ${dt.toLocaleDateString('it-IT')}.`:'';
  const u=new URL('https://www.cardmarket.com/it/Pokemon/Products'+(S.id?'':'/Search'));if(S.id)u.searchParams.set('idProduct',S.id);else u.searchParams.set('searchString',$('name').value);$('cm').href=u.href;calc();
}

// Foto e angoli
const handles=[0,1,2,3].map(i=>{const b=document.createElement('button');b.className='h';b.setAttribute('aria-label','Angolo '+['in alto a sinistra','in alto a destra','in basso a destra','in basso a sinistra'][i]);$('stage').append(b);
  const move=(x,y)=>{quad[S.side][i]=[Math.min(1,Math.max(0,x)),Math.min(1,Math.max(0,y))];place()};let off=null;
  b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);const r=b.getBoundingClientRect();off=[e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2]};b.onpointermove=e=>{if(!off)return;const r=$('ph').getBoundingClientRect();move((e.clientX-off[0]-r.left)/r.width,(e.clientY-off[1]-r.top)/r.height)};b.onpointerup=b.onpointercancel=()=>off=null;
  b.onkeydown=e=>{const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(d){e.preventDefault();const p=quad[S.side][i];move(p[0]+d[0]*.003,p[1]+d[1]*.003)}};return b});
function place(){const q=quad[S.side];q.forEach(([x,y],i)=>{handles[i].style.left=x*100+'%';handles[i].style.top=y*100+'%'});$('poly').setAttribute('points',q.map(p=>p.map(v=>v*100).join()).join(' '))}
async function pick(side,input){const f=input.files[0];input.value='';if(!f)return;const me=++run;say('Apro la foto…');let c;try{c=await Vision.load(f)}catch{say('Non riesco ad aprire questa foto. Provane un’altra.');return}if(me!==run)return;
  photo[side]=c;setup(side)}
function setup(side){const c=photo[side];S.side=side;const r=Vision.corners(c);quad[side]=r.q;const k=Math.min(1,1040/c.width);$('ph').width=c.width*k;$('ph').height=c.height*k;$('ph').getContext('2d').drawImage(c,0,0,$('ph').width,$('ph').height);
  $('alT').textContent=side==='F'?'Fronte: controlla i quattro angoli':'Retro: controlla i quattro angoli';$('align').hidden=false;$('go').disabled=true;place();say(r.ok?'Ho trovato i bordi: correggi i cerchi se serve.':'Non trovo bene i bordi: porta i cerchi sugli angoli.');$('align').scrollIntoView({block:'start'})}
for(const s of['F','B'])for(const k of['cam','gal'])$(k+s).addEventListener('change',e=>pick(s,e.target));
$('rot').onclick=()=>{const s=S.side,o=photo[s],c=document.createElement('canvas');c.width=o.height;c.height=o.width;const g=c.getContext('2d');g.translate(c.width,0);g.rotate(Math.PI/2);g.drawImage(o,0,0);photo[s]=c;setup(s)};
$('alOk').onclick=()=>{const s=S.side,q=quad[s];let sign=q.map((p,i)=>{const a=q[(i+1)%4],b=q[(i+2)%4];return(a[0]-p[0])*(b[1]-a[1])-(a[1]-p[1])*(b[0]-a[0])});if(!sign.every(v=>v>.002)){say('I cerchi non formano un rettangolo: rimettili in ordine.');$('scan').scrollIntoView();return}
  const w=Vision.warp(photo[s],q);photo[s+'w']=w;$('img'+s).src=w.toDataURL('image/jpeg',.8);$('img'+s).hidden=false;$('align').hidden=true;$('go').disabled=!photo.Fw;$('reset').hidden=false;
  if(S.on&&s==='B'){quality();draw()}say(!photo.Fw?'Retro pronto. Ora fotografa il fronte.':photo.Bw?'Pronto: avvia il riconoscimento.':'Fronte pronto. Aggiungi il retro o avvia il riconoscimento.');$('scan').scrollIntoView()};
function quality(){
  const b=photo.Bw&&Vision.wear(photo.Bw),f=photo.Fw&&Vision.wear(photo.Fw),use=[b,f].filter(x=>x?.ok);$('maps').replaceChildren(...[f,b].filter(x=>x?.ok).map(x=>x.map));
  if(!use.length){$('cond').value='EX';$('condText').textContent='Da questa foto non riesco a stimarla. Ho messo EX per prudenza: scegli tu quella giusta.'+(b?'':' Con il retro è più facile.');return}
  const w=use.reduce((a,x)=>ORDER.indexOf(x.grade)>ORDER.indexOf(a.grade)?x:a);$('cond').value=w.grade;
  $('condText').textContent=`Stima automatica: ${w.grade}, sicurezza ${b?.ok?'media':'bassa'}. Punti chiari sul ${(w.edge*100).toLocaleString('it-IT',{maximumFractionDigits:1})}% del bordo ${w===b?'del retro':'del fronte'}, segnati in rosso. Riflessi e angoli imprecisi possono falsarla. Pieghe, graffi e macchie non vengono rilevati: se ci sono, abbassa tu la condizione.`}
$('go').onclick=async()=>{const me=++run;$('go').disabled=true;$('find').disabled=false;S={...S,on:true,log:[],views:[],card:null,cands:[],p:{},vars:[],date:null,id:null,user:false};for(const k of['name','number','set','ask','ref'])$(k).value='';opts('variant',[]);
  try{say('Preparo il lettore, la prima volta ci mette un po’…');const r=await Vision.front(photo.Fw,photo.F,say);if(me!==run)return;
    quality();$('lang').value=r.lang==='xx'?'it':r.lang;$('langNote').textContent=r.lang==='xx'?'Lingua non riconosciuta: sceglila e cerca di nuovo. Per giapponese, coreano e cinese va scelta a mano.':r.sure?'':'Lingua incerta: controllala.';
    if(r.num)$('number').value=`${r.num.no}/${r.num.sub?r.num.no.replace(/\d+/,''):''}${r.num.tot}`;$('ask').value=inp(r.ask);S.log=r.log;S.views=r.views;S.cands=[];draw();
    let ok;try{ok=await identify(r,me)}catch(e){console.warn(e);S.log.push('Errore catalogo: '+(e?.message||e));if(me===run){draw();say('Ho letto la foto, ma il catalogo delle carte non risponde. Controlla la connessione e riprova.')}return}
    if(me!==run)return;if(ok===false){draw();$('res').scrollIntoView({block:'start'});say(Vision.blurry(photo.Fw)?'La foto sembra mossa: non riconosco la carta. Riprova più vicino e con più luce.':'Non riconosco la carta. Controlla che i cerchi fossero sugli angoli, oppure scrivi nome o numero.')}else debug();
  }catch(e){console.warn(e);if(me===run){(S.log||=[]).push('Errore: '+(e?.message||e));draw();say('Il riconoscimento non è riuscito. In fondo alla scheda trovi i dettagli da mandarmi.')}}finally{if(me===run||!photo.Fw)$('go').disabled=!photo.Fw;else $('go').disabled=!$('align').hidden}};
$('manual').onclick=()=>{S.on=true;if(!$('condText').textContent){$('cond').value='NM';$('condText').textContent='Condizione scelta a mano.'}draw();$('name').focus()};
$('find').onclick=()=>find(false);$('reset').onclick=()=>{run++;photo={};quad={};S={};for(const s of['F','B']){$('img'+s).hidden=true;$('img'+s).removeAttribute('src')}for(const k of['name','number','set','ask','ref'])$(k).value='';$('langNote').textContent=$('condText').textContent='';$('maps').replaceChildren();$('align').hidden=true;$('go').disabled=true;$('find').disabled=false;say('');draw();$('scan').scrollIntoView()};
$('variant').onchange=()=>{pricing();draw()};$('cond').onchange=()=>{$('condText').textContent='Condizione scelta a mano.';calc()};$('lang').onchange=()=>$('langNote').textContent='Se la carta non è quella giusta, cerca di nuovo in questa lingua.';
$('ask').oninput=calc;$('ref').oninput=()=>{S.user=true;calc()};for(const k in fac)$('fac-'+k).oninput=e=>{const n=num(e.target.value);if(!n||n>200)return;fac[k]=n/100;store.set('fac',fac);calc()};

// Elenco
function list(){const t=rows.reduce((a,r)=>a+(num(r.value)||0),0);$('tot').textContent=rows.length?`${rows.length} ${rows.length===1?'carta':'carte'}, valore stimato ${eur(t)}.`:'Le carte che salvi compaiono qui, con il valore totale.';$('exp').hidden=!rows.length;
  $('cards').replaceChildren(...rows.map(r=>{const li=document.createElement('li'),i=r.img&&/^data:image\/jpeg/.test(r.img)?new Image():document.createElement('span'),a=document.createElement('div'),b=document.createElement('b'),s=document.createElement('span'),v=document.createElement('span'),x=document.createElement('button');if(i.tagName==='IMG'){i.src=r.img;i.alt=''}b.textContent=r.name||'Carta';s.className='small';s.textContent=[r.set,r.number,r.variant,LANG[r.lang]?.[0],r.cond,num(r.ask)&&`richiesti ${eur(num(r.ask))}`,r.at&&new Date(r.at).toLocaleDateString('it-IT')].filter(Boolean).join(' · ');v.className='v';v.textContent=num(r.value)?eur(num(r.value)):'—';x.textContent='Rimuovi';x.setAttribute('aria-label','Rimuovi '+b.textContent);x.onclick=()=>{removed=r;keep(rows.filter(o=>o!==r));$('undo').hidden=false};a.append(b,s);li.append(i,a,v,x);return li}))}
function keep(n){if(!store.set('rows',n)){say('Memoria del telefono piena o non disponibile: non ho salvato.');return false}rows=n;list();return true}
$('undo').onclick=()=>{if(keep([removed,...rows].sort((a,b)=>b.at-a.at)))$('undo').hidden=true};
$('save').onclick=()=>{if(!$('name').value.trim()){say('Trova la carta o scrivi il nome prima di salvarla.');$('scan').scrollIntoView();return}let img='';if(photo.Fw){const c=document.createElement('canvas');c.width=88;c.height=123;c.getContext('2d').drawImage(photo.Fw,0,0,88,123);img=c.toDataURL('image/jpeg',.7)}
  if(keep([{at:Date.now(),name:$('name').value,set:$('set').value,number:$('number').value,variant:$('variant').selectedOptions[0]?.text||'',lang:$('lang').value,cond:$('cond').value,ask:num($('ask').value),ref:num($('ref').value),value:calc(),img},...rows])){$('save').textContent='Salvata';setTimeout(()=>$('save').textContent='Salva nell’elenco',2000)}else $('scan').scrollIntoView()};
$('exp').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(rows)],{type:'application/json'}));a.download='prezzo-carte.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)};
$('imp').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const n=JSON.parse(await f.text());if(!Array.isArray(n))throw 0;const have=new Set(rows.map(r=>r.at));keep([...rows,...n.filter(r=>r&&typeof r==='object'&&r.at&&!have.has(r.at))].sort((a,b)=>b.at-a.at))}catch{say('Questo file non è una copia valida.');$('scan').scrollIntoView()}};
list();if('serviceWorker'in navigator&&isSecureContext)navigator.serviceWorker.register('sw.js').catch(()=>{});
}
