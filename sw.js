const V='habla-v21';
const FILES=['./','./index.html','./content.js','./audio/list.js','./watch/lib.js','./watch/dict.json','./watch/ex.json','./manifest.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);
  if(u.origin!==location.origin&&!/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))return;
  if(u.pathname.endsWith('/watch/pool.json')){
    e.respondWith(fetch(r).then(res=>{const c=res.clone();if(res.ok)caches.open(V).then(x=>x.put(r,c));return res;}).catch(()=>caches.match(r)));
    return;
  }
  if(u.origin===location.origin&&r.mode==='navigate'){
    // network first for the page so updates arrive, cache when offline
    e.respondWith(fetch(r).then(res=>{const c=res.clone();caches.open(V).then(x=>x.put('./',c));return res;}).catch(()=>caches.match('./')));
    return;
  }
  e.respondWith(caches.match(r).then(hit=>hit||fetch(r).then(res=>{
    if(u.origin===location.origin||/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)){const c=res.clone();caches.open(V).then(x=>x.put(r,c));}
    return res;
  })));
});
