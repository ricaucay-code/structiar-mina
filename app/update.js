/* Structiar: detecta una versión nueva publicada y actualiza la app sola.
   Compara la ETag/Last-Modified de la página con la que había al abrirla. Si hay datos sin guardar o alguien
   está escribiendo, muestra un aviso con el botón Actualizar en vez de recargar. */
(function () {
  'use strict';
  var base = null,
    shown = false,
    KEY = 'structiar-upd-' + location.pathname;
  function sig() {
    return fetch(location.pathname, { method: 'HEAD', cache: 'no-store', credentials: 'same-origin' })
      .then(function (r) {
        if (!r.ok) return null;
        return r.headers.get('etag') || r.headers.get('last-modified');
      })
      .catch(function () {
        return null;
      });
  }
  function busy() {
    var a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'button' && a.type !== 'submit') return true;
    try {
      return !!(window.__structiarBusy && window.__structiarBusy());
    } catch (e) {
      return false;
    }
  }
  function hard() {
    var go = function () {
      var u = new URL(location.href);
      u.searchParams.set('u', Date.now().toString(36));
      location.replace(u.toString());
    };
    var p = [];
    try {
      if (navigator.serviceWorker)
        p.push(
          navigator.serviceWorker.getRegistrations().then(function (rs) {
            return Promise.all(
              rs.map(function (r) {
                return r.unregister();
              })
            );
          })
        );
    } catch (e) {}
    try {
      if (window.caches)
        p.push(
          caches.keys().then(function (k) {
            return Promise.all(
              k.map(function (x) {
                return caches.delete(x);
              })
            );
          })
        );
    } catch (e) {}
    Promise.all(p).then(go, go);
    setTimeout(go, 3000);
  }
  window.structiarRefresh = hard;
  function banner() {
    if (shown) return;
    shown = true;
    var d = document.createElement('div');
    d.setAttribute('role', 'status');
    d.style.cssText =
      'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(76px + env(safe-area-inset-bottom,0px));z-index:9999;width:max-content;max-width:calc(100vw - 32px);display:flex;gap:12px;align-items:center;padding:10px 14px;border-radius:12px;background:#0f2a33;color:#e8f4f6;box-shadow:0 6px 24px rgba(0,0,0,.35);font:14px/1.35 system-ui,sans-serif';
    d.innerHTML = '<span>Hay una versión nueva de la app.</span>';
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Actualizar';
    b.style.cssText =
      'border:0;border-radius:8px;padding:8px 12px;background:#2ab3c0;color:#06222a;font-weight:700;cursor:pointer;flex:none';
    b.onclick = hard;
    d.appendChild(b);
    document.body.appendChild(d);
  }
  function check() {
    if (!navigator.onLine) return;
    try {
      navigator.serviceWorker &&
        navigator.serviceWorker.getRegistration().then(function (r) {
          r && r.update().catch(function () {});
        });
    } catch (e) {}
    sig().then(function (s) {
      if (!s) return;
      if (base == null) {
        base = s;
        return;
      }
      if (s === base) return;
      setTimeout(function () {
        sig().then(function (s2) {
          if (!s2 || s2 !== s) return;
          var n = +(sessionStorage.getItem(KEY) || 0);
          if (busy() || n >= 2) {
            banner();
            return;
          }
          try {
            sessionStorage.setItem(KEY, String(n + 1));
          } catch (e) {}
          hard();
        });
      }, 5000);
    });
  }
  check();
  setInterval(check, 10 * 60 * 1000);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') check();
  });
  window.addEventListener('online', check);
  setTimeout(function () {
    try {
      sessionStorage.removeItem(KEY);
    } catch (e) {}
  }, 60000);
})();
