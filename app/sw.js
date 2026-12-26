const C='structiar-v53-modulos1226';const SHELL=['./','marco.js?v=20261223s','config.js?v=20261223s','normas.js?v=20261226b','focos.js?v=20261222d','plan.js?v=20261223a','pro/engine.js?v=20261226b','pro/engine-calib.js?v=20261226b','pro/engine-opt.js?v=20261226b','pro/engine-ciclo.js?v=20261223b','pro/engine-geomec.js?v=20261226b','pro/engine-seq.js?v=20261222g','vendor/supabase-2.121.0.js','sesion.js?v=20261226b','escritorio.js?v=20261225a','app.js?v=20261226b','update.js?v=20261207a','icons/icon-192.png','manifest.webmanifest'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
/* Al reemplazar una versión anterior, borra su caché y recarga las pestañas abiertas para que nadie siga con código viejo.
   La recarga va fuera de waitUntil: una navegación dentro de la activación esperaría a la propia activación. */
let hubo=false;
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>{const old=k.filter(x=>x!==C);hubo=old.length>0;return Promise.all(old.map(x=>caches.delete(x))).then(()=>self.clients.claim())}).then(()=>{
  if(hubo)setTimeout(()=>{self.clients.matchAll({type:'window'}).then(cs=>cs.forEach(c=>{try{c.navigate(c.url).catch(()=>{})}catch(err){}}))},50)}))});
self.addEventListener('message',e=>{if(e.data==='skipWaiting')self.skipWaiting()});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
  const lib=u.hostname==='cdnjs.cloudflare.com'||u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com';
  if(u.origin!==location.origin&&!lib)return;
  const fijo=lib||/\/(vendor|icons)\//.test(u.pathname);
  if(fijo){e.respondWith(caches.match(r).then(h=>h||fetch(r).then(x=>{if(x.ok||x.type==='opaque'){const y=x.clone();caches.open(C).then(c=>c.put(r,y))}return x})));return}
  /* páginas y scripts propios: siempre a la red, revalidando la caché HTTP del navegador; sin señal, la última copia guardada */
  const net=r.mode==='navigate'?fetch(r.url,{cache:'no-cache',credentials:'same-origin'}).then(x=>x.redirected?fetch(r):x):fetch(r,{cache:'no-cache'});
  e.respondWith(net.then(x=>{if(x.ok){const y=x.clone();caches.open(C).then(c=>c.put(r,y))}return x}).catch(()=>caches.match(r).then(h=>h||(r.mode==='navigate'?caches.match('./'):Response.error()))))});
