'use strict';
const CACHE='damcard-jp-'+new URL(self.registration.scope).pathname+'-20261214-r1';
const ASSETS=['./','./index.html','./app.js','./dams.json','./manifest.webmanifest','./icon.png','./icon-512.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('damcard-jp-'+new URL(self.registration.scope).pathname+'-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>clients.claim())));
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url),scope=new URL(self.registration.scope);
 if(req.method!=='GET'||u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;
 if(req.mode!=='navigate'&&!ASSETS.some(x=>new URL(x,scope).pathname===u.pathname))return;
 event.respondWith(fetch(req).then(resp=>{if(!resp.ok)throw Error('offline');
 const copy=resp.clone();caches.open(CACHE).then(c=>c.put(req,copy)).catch(()=>{});return resp;
 }).catch(async()=>{const c=await caches.open(CACHE);return (await c.match(req,{ignoreSearch:true}))||(req.mode==='navigate'?await c.match('./index.html'):null)||Response.error()}));
});
