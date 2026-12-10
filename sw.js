const CACHE = 'sistema-v4';

self.addEventListener('install', e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.add('./')));
  self.skipWaiting();
});

self.addEventListener('activate', e=>{
  e.waitUntil(
    caches.keys()
      .then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k))))
      .then(()=>self.clients.claim())
  );
});

/* Todo lo propio va por red primero: con cache-first, un archivo viejo queda
   servido para siempre y el navegador nunca ve los cambios (así se rompió la
   instalación en Android). Cada respuesta buena se copia al caché, que queda
   solo como respaldo offline; ahí viven también css/ y los módulos de js/. */
self.addEventListener('fetch', e=>{
  const req = e.request;
  if(req.method!=='GET' || new URL(req.url).origin!==location.origin) return;
  e.respondWith(
    fetch(req)
      .then(r=>{
        if(r.ok){ const copy=r.clone(); caches.open(CACHE).then(c=>c.put(req, copy)); }
        return r;
      })
      .catch(()=>caches.match(req, {ignoreSearch:true})
        .then(r=>r || (req.mode==='navigate' ? caches.match('./') : undefined)))
  );
});
