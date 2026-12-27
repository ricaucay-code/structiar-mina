/* Structiar · cálculo en varios núcleos. CALC.corre(librerías, 'OBJ.funcion', argumentos) y CALC.mapa(…, lista) devuelven promesas.
   Si el equipo no permite hilos, calcula igual en la página: mismo motor, mismo resultado. */
(function () {
  'use strict';
  var yo = document.currentScript.src,
    base = yo.replace(/[^\/]*$/, ''),
    ver = (yo.match(/\?.*$/) || [''])[0],
    N = Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 2) - 1)),
    H = [],
    cola = [],
    id = 0,
    sinHilos = typeof Worker === 'undefined';
  /* la misma versión del motor que ya cargó la página */
  function url(l) {
    var u = base + l,
      s = Array.prototype.filter.call(document.scripts, function (x) {
        return x.src.split('?')[0] === u;
      })[0];
    return s ? s.src : u + ver;
  }
  function aqui(t) {
    try {
      var p = t.f.split('.'),
        k = p.pop(),
        o = p.reduce(function (o, k) {
          return o && o[k];
        }, window);
      if (!o || typeof o[k] !== 'function') throw new Error('no existe ' + t.f);
      t.ok(o[k].apply(null, t.a));
    } catch (e) {
      t.no(e);
    }
  }
  function hilo() {
    var h = { w: new Worker(base + 'calc-hilo.js' + ver), t: null };
    h.w.onmessage = function (e) {
      var t = h.t;
      h.t = null;
      if (t) {
        if (e.data.e != null) t.no(new Error(e.data.e));
        else t.ok(e.data.r);
      }
      sigue();
    };
    /* el hilo no arrancó: se sigue en la página */
    h.w.onerror = function (e) {
      if (e.preventDefault) e.preventDefault();
      sinHilos = true;
      var t = H.map(function (x) {
        try {
          x.w.terminate();
        } catch (z) {}
        return x.t;
      })
        .filter(Boolean)
        .concat(cola);
      H = [];
      cola = [];
      t.forEach(function (x) {
        setTimeout(function () {
          aqui(x);
        }, 0);
      });
    };
    H.push(h);
    return h;
  }
  function sigue() {
    while (cola.length) {
      var h = H.filter(function (x) {
        return !x.t;
      })[0];
      if (!h) {
        if (H.length >= N) return;
        try {
          h = hilo();
        } catch (e) {
          sinHilos = true;
          var c = cola;
          cola = [];
          c.forEach(aqui);
          return;
        }
      }
      var t = cola.shift();
      h.t = t;
      try {
        h.w.postMessage({ id: ++id, l: t.l.map(url), f: t.f, a: t.a });
      } catch (e) {
        h.t = null;
        t.no(e);
      }
    }
  }
  function corre(l, f, a) {
    return new Promise(function (ok, no) {
      var t = { l: l, f: f, a: a || [], ok: ok, no: no };
      if (sinHilos)
        setTimeout(function () {
          aqui(t);
        }, 0);
      else {
        cola.push(t);
        sigue();
      }
    });
  }
  /* lista de argumentos → resultados en el mismo orden; avance(hechos,total) */
  function mapa(l, f, lista, avance) {
    var n = 0;
    return Promise.all(
      lista.map(function (a) {
        return corre(l, f, a).then(function (r) {
          n++;
          if (avance) avance(n, lista.length);
          return r;
        });
      })
    );
  }
  window.CALC = {
    corre: corre,
    mapa: mapa,
    nucleos: N,
    hilos: function () {
      return sinHilos ? 0 : H.length;
    }
  };
})();
