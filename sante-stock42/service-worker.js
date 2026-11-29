const CACHE='stock42-sante-clone-v10';
const LOCAL=['./','./index.html','./health-rules.js','./health-ui.js','./health-containers.js?v=sante-2-0-1','./health-scan-codes.js','./health-scanner.js','./health-backup.js?v=sante-backup-1','./vendor/zxing-browser-0.2.1.min.js','./manifest.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png'];

self.addEventListener('install',e=>{
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(LOCAL)));
});

self.addEventListener('activate',e=>{
  e.waitUntil(Promise.all([
    self.clients.claim(),
    caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('stock42-sante-clone-')&&k!==CACHE).map(k=>caches.delete(k))))
  ]));
});

self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const url=new URL(e.request.url);

  if(e.request.mode==='navigate'){
    e.respondWith(
      fetch(e.request,{cache:'no-store'}).then(resp=>{
        const copy=resp.clone();
        caches.open(CACHE).then(c=>c.put('./index.html',copy));
        return resp;
      }).catch(()=>caches.open(CACHE).then(c=>c.match('./index.html')).then(r=>r||caches.open(CACHE).then(c=>c.match('./'))))
    );
    return;
  }

  // Public scanner and Excel libraries are cached after the first online load.
  // An offline launch can then reuse those exact previously loaded resources.
  const libraryOrigins=['https://unpkg.com','https://cdn.sheetjs.com'];
  if(libraryOrigins.includes(url.origin)){
    e.respondWith(
      fetch(e.request).then(resp=>{
        if(resp.ok||resp.type==='opaque'){
          const copy=resp.clone();
          e.waitUntil(caches.open(CACHE).then(c=>c.put(e.request,copy)).catch(()=>{}));
        }
        return resp;
      }).catch(async()=>await caches.open(CACHE).then(c=>c.match(e.request))||Response.error())
    );
    return;
  }
  if(url.origin===location.origin){
    e.respondWith(
      fetch(e.request,{cache:'no-store'}).then(resp=>{
        const copy=resp.clone();
        caches.open(CACHE).then(c=>c.put(e.request,copy));
        return resp;
      }).catch(()=>caches.open(CACHE).then(c=>c.match(e.request)))
    );
  }
});


