/* DieTrack service worker: lets the app open without internet. Data always comes from Supabase (never cached here). */
const CACHE='dietrack-shell-v2';
const SHELL=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL).catch(()=>{})).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
function timeout(ms){return new Promise((_,r)=>setTimeout(()=>r(new Error('timeout')),ms));}
self.addEventListener('fetch',e=>{
  const req=e.request; if(req.method!=='GET') return;
  const u=new URL(req.url);
  const sameOrigin=u.origin===self.location.origin;
  const cdn=u.hostname==='cdn.jsdelivr.net';
  if(!sameOrigin&&!cdn) return; // Supabase API, fonts etc: straight to network
  if(cdn){ // versioned library files: cache first
    e.respondWith(caches.match(req).then(h=>h||fetch(req).then(r=>{if(r&&r.status===200){const c=r.clone();caches.open(CACHE).then(x=>x.put(req,c));}return r;})));
    return;
  }
  if(sameOrigin&&(u.pathname.indexOf('/models/')>=0||u.pathname.endsWith('face-api.js'))){ // big face files: cache first
    e.respondWith(caches.match(req).then(h=>h||fetch(req).then(r=>{if(r&&r.status===200){const c=r.clone();caches.open(CACHE).then(x=>x.put(req,c));}return r;})));
    return;
  }
  // our own files: network first (so updates arrive), fall back to the saved copy
  e.respondWith(Promise.race([fetch(req),timeout(5000)]).then(r=>{
    if(r&&r.status===200){const c=r.clone();caches.open(CACHE).then(x=>x.put(req,c));}
    return r;
  }).catch(()=>caches.match(req,{ignoreSearch:true}).then(h=>h||(req.mode==='navigate'?caches.match('index.html'):undefined)||Response.error())));
});
