// Versione indipendente: salva tutto su questo dispositivo (IndexedDB) e scarica gli abstract da PubMed e Crossref.
(()=>{
const apri=new Promise((ok,no)=>{const r=indexedDB.open('articoli',1);r.onupgradeneeded=()=>['stato','aggiunti','abs'].forEach(s=>r.result.createObjectStore(s));r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=async(s,m,f)=>{const d=await apri;return new Promise((ok,no)=>{const t=d.transaction(s,m),q=f(t.objectStore(s));t.oncomplete=()=>ok(q&&q.result);t.onerror=t.onabort=()=>no(t.error||{})})};
const tutti=async s=>{const[k,v]=await Promise.all([tx(s,'readonly',o=>o.getAllKeys()),tx(s,'readonly',o=>o.getAll())]);return new Map(k.map((x,i)=>[x,v[i]]))};
const asc={};
const avvisa=(c,ids)=>(asc[c]||[]).forEach(f=>f(ids));
function doc(c,i){return{id:i,set:async v=>{await tx(c,'readwrite',o=>o.put(JSON.parse(JSON.stringify(v)),i));avvisa(c,[[i,v]])},delete:async()=>{await tx(c,'readwrite',o=>o.delete(i));avvisa(c,[[i,null]])}}}
const db={doc:p=>{const k=p.indexOf('/');return doc(p.slice(0,k),p.slice(k+1))},
 collection:c=>({doc:i=>doc(c,i||'x'+Date.now().toString(36)+Math.random().toString(36).slice(2,8)),
  onSnapshot:(f,err)=>{let M;const mk=(i,v)=>({id:i,exists:!!v,data:()=>v});const manda=ids=>{for(const[i,v]of ids)v?M.set(i,v):M.delete(i);f({docs:[...M].map(([i,v])=>mk(i,v)),docChanges:()=>ids.map(([i,v])=>({doc:mk(i,v)})),metadata:{fromCache:false}})};
   tutti(c).then(m=>{M=new Map();manda([...m]);(asc[c]??=[]).push(manda)}).catch(e=>err&&err(e))}})};
const downloads={save:async({filename,data})=>{const tipo=filename.endsWith('.json')?'application/json':'text/csv',file=new File([data],filename,{type:tipo});
 if(navigator.maxTouchPoints>0&&navigator.canShare?.({files:[file]})){await navigator.share({files:[file]});return}
 const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}};
window.claude={use:async n=>n==='db'?(await apri,db):n==='downloads'?downloads:null};
navigator.storage?.persist?.().catch(()=>{});

const pul=s=>new DOMParser().parseFromString(String(s||'').replace(/<[^>]+>/g,' '),'text/html').body.textContent.replace(/\s+/g,' ').trim().replace(/^abstract:? /i,'');
// Crossref limita le richieste ravvicinate e rifiuta senza dettagli: si riprova con attese crescenti
async function prendi(u,volte){for(let i=0;;i++){try{const r=await fetch(u);if(!r.ok)throw Error(r.status);return r}catch(e){if(i>=volte||navigator.onLine===false)throw e;await new Promise(r=>setTimeout(r,1500*2**i))}}}
// restituisce {id: testo}; '' = cercato e non disponibile
async function scarica(L,volte=1){const out={},P=L.filter(a=>a.pm);
 if(P.length){const r=await prendi('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&retmode=xml&id='+P.map(a=>a.pm).join(','),volte);
  const x=new DOMParser().parseFromString(await r.text(),'text/xml');if(x.querySelector('parsererror'))throw Error('PubMed');const m={};
  x.querySelectorAll('PubmedArticle').forEach(e=>{m[e.querySelector('MedlineCitation > PMID').textContent]=[...e.querySelectorAll('Abstract > AbstractText')].map(t=>(t.getAttribute('Label')?t.getAttribute('Label')+': ':'')+t.textContent).join('\n')});
  P.forEach(a=>{if(a.pm in m)out[a.id]=m[a.pm]})}
 const D=L.filter(a=>!out[a.id]&&(!a.pm||a.doi?.startsWith('10.1111/'))&&/^10\.[^,\s]+$/.test(a.doi||''));
 for(let i=0;i<D.length;i+=40){if(i)await new Promise(r=>setTimeout(r,1000));const G=D.slice(i,i+40),r=await prendi('https://api.crossref.org/works?rows=100&select=DOI,abstract&filter='+encodeURIComponent(G.map(a=>'doi:'+a.doi).join(',')),volte);
  const m={};(await r.json()).message.items.forEach(x=>m[x.DOI.toLowerCase()]=pul(x.abstract));G.forEach(a=>out[a.id]=m[a.doi.toLowerCase()]||'')}
 L.forEach(a=>out[a.id]??='');return out}
const salvaAbs=async o=>tx('abs','readwrite',s=>{for(const[k,v]of Object.entries(o))s.put(v,k)});
window.LOCALE={abs:async a=>{const t=await tx('abs','readonly',s=>s.get(a.id));if(t!==undefined)return t;const o=await scarica([a]);await salvaAbs(o);return o[a.id]},
 pannello:(el,base)=>{ultimo_=base.reduce((m,a)=>a.nu>m?a.nu:m,'');el.innerHTML='<h2>Versione</h2><p id="vers"></p><div class="acts"><button class="act" id="agg">Cerca aggiornamenti</button></div><h2>Uso senza internet</h2><p>L\'app e i tuoi dati funzionano già offline. Scarica anche gli abstract per leggerli senza connessione (circa 3 MB).</p><div class="acts"><button class="act go" id="scab">Scarica tutti gli abstract</button></div><p id="scam" role="status"></p>';
  el.querySelector('#vers').textContent='Versione in uso: '+VERS+'.';el.querySelector('#agg').onclick=async e=>{const g=e.currentTarget,v=el.querySelector('#vers');g.disabled=true;v.textContent='Controllo…';try{const n=await online();if(n===VERS)v.textContent='Hai la versione più recente ('+VERS+').';else{v.textContent='Aggiorno alla versione '+n+'…';await aggiorna()}}catch{v.textContent='Controllo non riuscito. Serve internet: riprova tra poco.'}g.disabled=false};
  const b=el.querySelector('#scab'),m=el.querySelector('#scam');
  const conta=async()=>{const h=await tutti('abs'),n=base.filter(a=>h.has(a.id)).length;m.textContent=n+' abstract di '+base.length+' già controllati e salvati su questo dispositivo.';b.hidden=n>=base.length;return h};conta();
  b.onclick=async()=>{b.disabled=true;try{const h=await conta(),L=base.filter(a=>!h.has(a.id));for(let i=0;i<L.length;i+=150){m.textContent='Scarico: '+i+' di '+L.length;await salvaAbs(await scarica(L.slice(i,i+150),4));await new Promise(r=>setTimeout(r,1000))}await conta()}catch{m.textContent='Scaricamento interrotto. Controlla la connessione e riprova: riparte da dove era arrivato.'}b.disabled=false}}};
// Aggiornamenti: l'iPad riprende l'app dalla memoria senza ricaricarla, quindi si controlla a ogni ritorno
const VERS='31/12/2026 16:22',FILE=['./','index.html','locale.js','articoli.json','manifest.webmanifest','archivo.woff2','icona-180.png','icona-512.png','versione.json'];
const online=async()=>{const r=await fetch('versione.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw 0;const o=await r.json();lotti=o.lotti||{};return o.v};let lotti={},ultimo_=null;
const arrivi=()=>ultimo_===null?0:Object.entries(lotti).reduce((n,[d,k])=>n+(d>ultimo_?k:0),0);
async function aggiorna(){const R=await Promise.all(FILE.map(async f=>{const r=await fetch(f,{cache:'reload'});if(!r.ok)throw 0;return[f,r]}));
 for(const n of await caches.keys())if(n.startsWith('articoli-')){const c=await caches.open(n);for(const[f,r]of R)await c.put(new URL(f,location.href).href,r.clone())}
 location.reload()}
let ultimo=0;async function controlla(){if(document.hidden||Date.now()-ultimo<60000)return;ultimo=Date.now();let n;try{n=await online()}catch{return}
 if(n===VERS||document.getElementById('nuova'))return;const d=document.createElement('div');d.id='nuova';d.setAttribute('role','status');
 d.style.cssText='background:var(--ok);color:var(--onok);padding:8px 16px;display:flex;gap:12px;align-items:center;justify-content:center;font-weight:600';
 const k=arrivi();d.innerHTML='<span>'+(k?(k===1?'C\'è 1 articolo nuovo':'Ci sono '+k+' articoli nuovi')+' per te.':'È pronta una versione nuova dell\'app.')+'</span><button class="act" style="color:var(--ink)">Aggiorna</button>';
 d.lastChild.onclick=async e=>{const g=e.currentTarget;g.disabled=true;g.textContent='Aggiorno…';try{await aggiorna()}catch{g.disabled=false;g.textContent='Riprova'}};document.body.prepend(d)}
addEventListener('visibilitychange',controlla);addEventListener('pageshow',controlla);addEventListener('load',controlla);
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
