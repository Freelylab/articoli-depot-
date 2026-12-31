// Tiene una copia dell'app per l'uso offline. Con la rete prende sempre la versione piu' recente.
const V='articoli-1',F=['./','index.html','locale.js','articoli.json','manifest.webmanifest','archivo.woff2','icona-180.png','icona-512.png','versione.json'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('articoli-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||e.request.cache==='no-store'||e.request.cache==='reload')return;
 e.respondWith((async()=>{const c=await caches.open(V),t=new AbortController(),k=setTimeout(()=>t.abort(),4000);
  try{const r=await fetch(e.request.url,{signal:t.signal,cache:'no-cache'});clearTimeout(k);if(r.ok)await c.put(e.request.url,r.clone());return r}
  catch{clearTimeout(k);return await c.match(e.request.url,{ignoreSearch:true})||await c.match('index.html')||Response.error()}})())});
