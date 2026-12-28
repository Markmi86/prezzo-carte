const V='carte-2';
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(['./','index.html','style.css','app.js','vision.js','manifest.webmanifest','vendor/tesseract.min.js','vendor/worker.min.js','vendor/rubik.woff2'])).then(()=>skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x!=='catalogo').map(x=>caches.delete(x)))).then(()=>clients.claim())));
// I prezzi non passano mai dalla cache; i file dell'app sì, aggiornati quando c'è rete.
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 const big=u.pathname.includes('/vendor/'),net=()=>fetch(e.request).then(r=>{if(r.ok){const c=r.clone();e.waitUntil(caches.open(V).then(x=>x.put(e.request,c)))}return r});
 e.respondWith(big?caches.match(e.request).then(r=>r||net()):net().catch(()=>caches.match(e.request)))});
