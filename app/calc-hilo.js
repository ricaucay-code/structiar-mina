/* Structiar · hilo de cálculo: carga los motores pedidos (solo de este sitio) y ejecuta una función pura */
'use strict';
var listas = {};
function buferes(v, o, n) {
  if (!v || typeof v !== 'object' || n > 4) return o;
  if (ArrayBuffer.isView(v)) {
    if (o.indexOf(v.buffer) < 0) o.push(v.buffer);
    return o;
  }
  if (Array.isArray(v) && v.length > 50) return o;
  Object.keys(v).forEach(function (k) {
    buferes(v[k], o, n + 1);
  });
  return o;
}
self.onmessage = function (e) {
  var m = e.data;
  try {
    m.l.forEach(function (u) {
      if (listas[u]) return;
      if (new URL(u).origin !== self.location.origin) throw new Error('origen no permitido');
      importScripts(u);
      listas[u] = 1;
    });
    var f = m.f.split('.').reduce(function (o, k) {
      return o && o[k];
    }, self);
    if (typeof f !== 'function') throw new Error('no existe ' + m.f);
    var r = f.apply(null, m.a);
    self.postMessage({ id: m.id, r: r }, buferes(r, [], 0));
  } catch (x) {
    self.postMessage({ id: m.id, e: String((x && x.message) || x) });
  }
};
