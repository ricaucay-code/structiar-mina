const C = 'structiar-f58e1b92';
const SHELL = [
  './',
  'marco.js?v=2e3210bc',
  'config.js?v=2765d2bc',
  'normas.js?v=e06d405e',
  'focos.js?v=297ce648',
  'paquete.js?v=1b683aeb',
  'comparar.js?v=ff0437d7',
  'plan.js?v=33ddb87b',
  'pro/engine.js?v=ac141925',
  'pro/engine-arranque.js?v=919e46a1',
  'pro/engine-edicion.js?v=cc76e5d3',
  'pro/engine-calib.js?v=39718b5c',
  'pro/engine-opt.js?v=862353a8',
  'pro/engine-ciclo.js?v=ef57b6eb',
  'pro/engine-geomec.js?v=1d1d5296',
  'pro/engine-seq.js?v=34675a2e',
  'vendor/supabase-2.121.0.js',
  'sesion.js?v=4cd3596b',
  'escritorio.js?v=2486e29b',
  'modulos/constantes.js?v=7d8d0b63',
  'modulos/datos.js?v=a2740a40',
  'modulos/licencia.js?v=32bbe9c8',
  'modulos/calculos.js?v=341a2a43',
  'modulos/ejemplo.js?v=f20cce33',
  'modulos/marco.js?v=e6aaca94',
  'modulos/tablero.js?v=b59e4398',
  'modulos/planificacion.js?v=ce821567',
  'modulos/gerencia.js?v=083048fa',
  'modulos/turno.js?v=5f5db658',
  'modulos/pervol-registro.js?v=e0ac2bf9',
  'modulos/pervol-diseno.js?v=54cbfe50',
  'modulos/pervol-qaqc.js?v=52569dd3',
  'modulos/informes.js?v=1110885e',
  'modulos/antes-despues.js?v=11005e41',
  'modulos/pervol-ajustes.js?v=16c3e38f',
  'modulos/equipos.js?v=bac61500',
  'modulos/descargar-todo.js?v=a7052bf2',
  'modulos/mina.js?v=27a7ee60',
  'modulos/acciones.js?v=58f0d296',
  'modulos/pizarra.js?v=e86b3786',
  'modulos/habilitacion.js?v=73e28657',
  'modulos/arranque.js?v=351e0687',
  'update.js?v=11be695a',
  'icons/icon-192.png',
  'manifest.webmanifest'
];
self.addEventListener('install', e => {
  e.waitUntil(
    caches
      .open(C)
      .then(c => c.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});
/* Al reemplazar una versión anterior, borra su caché y recarga las pestañas abiertas para que nadie siga con código viejo.
   La recarga va fuera de waitUntil: una navegación dentro de la activación esperaría a la propia activación. */
let hubo = false;
self.addEventListener('activate', e => {
  e.waitUntil(
    caches
      .keys()
      .then(k => {
        const old = k.filter(x => x !== C);
        hubo = old.length > 0;
        return Promise.all(old.map(x => caches.delete(x))).then(() => self.clients.claim());
      })
      .then(() => {
        if (hubo)
          setTimeout(() => {
            self.clients.matchAll({ type: 'window' }).then(cs =>
              cs.forEach(c => {
                try {
                  c.navigate(c.url).catch(() => {});
                } catch (err) {}
              })
            );
          }, 50);
      })
  );
});
self.addEventListener('message', e => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const lib =
    u.hostname === 'cdnjs.cloudflare.com' ||
    u.hostname === 'fonts.googleapis.com' ||
    u.hostname === 'fonts.gstatic.com';
  if (u.origin !== location.origin && !lib) return;
  const fijo = lib || /\/(vendor|icons)\//.test(u.pathname);
  if (fijo) {
    e.respondWith(
      caches.match(r).then(
        h =>
          h ||
          fetch(r).then(x => {
            if (x.ok || x.type === 'opaque') {
              const y = x.clone();
              caches.open(C).then(c => c.put(r, y));
            }
            return x;
          })
      )
    );
    return;
  }
  /* páginas y scripts propios: siempre a la red, revalidando la caché HTTP del navegador; sin señal, la última copia guardada */
  const net =
    r.mode === 'navigate'
      ? fetch(r.url, { cache: 'no-cache', credentials: 'same-origin' }).then(x => (x.redirected ? fetch(r) : x))
      : fetch(r, { cache: 'no-cache' });
  e.respondWith(
    net
      .then(x => {
        if (x.ok) {
          const y = x.clone();
          caches.open(C).then(c => c.put(r, y));
        }
        return x;
      })
      .catch(() => caches.match(r).then(h => h || (r.mode === 'navigate' ? caches.match('./') : Response.error())))
  );
});
