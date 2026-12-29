/* Structiar · sólidos del diseño: cada tramo con su sección real y cada tajo como bloque. Sin interfaz.
   Devuelve arreglos listos para la tarjeta gráfica: posición, normal, dueño de cada vértice y sus meses. */
(function (root) {
  'use strict';
  /* arco de labor en unidades de ancho y alto; el piso va en el eje */
  var ARCO = [
      [-0.5, 0],
      [0.5, 0],
      [0.5, 0.62],
      [0.36, 0.88],
      [0, 1],
      [-0.36, 0.88],
      [-0.5, 0.62]
    ],
    CIRC = [],
    RECT = [
      [-0.5, 0],
      [0.5, 0],
      [0.5, 1],
      [-0.5, 1]
    ];
  for (var i = 0; i < 10; i++) CIRC.push([Math.cos((i * Math.PI) / 5) / 2, Math.sin((i * Math.PI) / 5) / 2]);

  function lista() {
    var v = [],
      n = [],
      d = [],
      t = [];
    return {
      v: v,
      n: n,
      d: d,
      t: t,
      cara: function (a, b, c, m, id, w) {
        [a, b, c].forEach(function (p) {
          v.push(p[0], p[1], p[2]);
          n.push(m[0], m[1], m[2]);
          d.push(id);
          t.push(w[0], w[1], w[2], w[3]);
        });
      },
      punto: function (p, id, w) {
        v.push(p[0], p[1], p[2]);
        d.push(id);
        t.push(w[0], w[1], w[2], w[3]);
      },
      fin: function () {
        return {
          v: new Float32Array(v),
          n: new Float32Array(n),
          d: new Uint32Array(d),
          t: new Float32Array(t)
        };
      }
    };
  }
  function resta(a, b) {
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  }
  function cruz(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
  function uni(a) {
    var l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  }
  /* mes(f): 'AAAA-MM' → número de mes de la línea de tiempo, o 0 si no tiene */
  function arma(P, mes, zonas) {
    var N = {},
      g = {},
      K = [1 / 0, 1 / 0, 1 / 0, -1 / 0, -1 / 0, -1 / 0],
      G = lista(),
      B = lista(),
      A = lista();
    P.nodos.forEach(function (k) {
      N[k.id] = k;
    });
    P.ramas.forEach(function (b) {
      g[b.a] = (g[b.a] || 0) + 1;
      g[b.b] = (g[b.b] || 0) + 1;
    });
    function crece(p, r) {
      for (var j = 0; j < 3; j++) {
        K[j] = Math.min(K[j], p[j] - r);
        K[j + 3] = Math.max(K[j + 3], p[j] + r);
      }
    }
    P.ramas.forEach(function (b) {
      if (N[b.a] && N[b.b])
        [N[b.a], N[b.b]].forEach(function (k) {
          crece([+k.x, +k.y, +k.z || 0], 6);
        });
    });
    (P.tajos || []).forEach(function (t) {
      crece([t.x, t.y, t.z], Math.max(t.L, t.w) / 2);
      crece([t.x, t.y, t.z + t.h], 0);
    });
    if (!(K[3] > K[0])) return null;
    var c = [(K[0] + K[3]) / 2, (K[1] + K[4]) / 2, (K[2] + K[5]) / 2];
    function zona(z) {
      return z ? zonas.indexOf(z) + 1 : 0;
    }
    P.ramas.forEach(function (b, ix) {
      var p = N[b.a],
        q = N[b.b];
      if (!p || !q) return;
      var a = [p.x - c[0], p.y - c[1], (+p.z || 0) - c[2]],
        e = [q.x - c[0], q.y - c[1], (+q.z || 0) - c[2]],
        u = uni(resta(e, a)),
        l = Math.hypot(e[0] - a[0], e[1] - a[1], e[2] - a[2]);
      if (!(l > 0.05)) return;
      var w = Math.max(0.6, +b.w || 3),
        ci = b.forma === 'circ',
        h = ci ? w : Math.max(0.6, +b.h || w),
        F = ci ? CIRC : b.forma === 'rect' ? RECT : ARCO,
        ver = Math.abs(u[2]) > 0.98,
        s = ver ? [1, 0, 0] : uni(cruz(u, [0, 0, 1])),
        r = uni(cruz(s, u)),
        /* en los codos cada tramo entra un poco en el siguiente para que no quede una rendija */
        x0 = g[b.a] > 1 && !ci ? Math.min(w * 0.3, l) : 0,
        x1 = g[b.b] > 1 && !ci ? Math.min(w * 0.3, l) : 0,
        m = [mes(b.ini), 0, mes(b.fin), zona(b.zona)],
        P0 = [],
        P1 = [];
      F.forEach(function (f) {
        var y = f[0] * w,
          z = f[1] * h;
        P0.push([
          a[0] - u[0] * x0 + s[0] * y + r[0] * z,
          a[1] - u[1] * x0 + s[1] * y + r[1] * z,
          a[2] - u[2] * x0 + s[2] * y + r[2] * z
        ]);
        P1.push([
          e[0] + u[0] * x1 + s[0] * y + r[0] * z,
          e[1] + u[1] * x1 + s[1] * y + r[1] * z,
          e[2] + u[2] * x1 + s[2] * y + r[2] * z
        ]);
      });
      for (var i = 0; i < F.length; i++) {
        var j = (i + 1) % F.length,
          f = [F[j][0] - F[i][0], F[j][1] - F[i][1]],
          no = uni([
            s[0] * f[1] * h - r[0] * f[0] * w,
            s[1] * f[1] * h - r[1] * f[0] * w,
            s[2] * f[1] * h - r[2] * f[0] * w
          ]);
        G.cara(P0[i], P0[j], P1[j], no, ix, m);
        G.cara(P0[i], P1[j], P1[i], no, ix, m);
      }
      for (i = 1; i + 1 < F.length; i++) {
        if (g[b.a] < 2) G.cara(P0[0], P0[i], P0[i + 1], [-u[0], -u[1], -u[2]], ix, m);
        if (g[b.b] < 2) G.cara(P1[0], P1[i], P1[i + 1], u, ix, m);
      }
    });
    (P.tajos || []).forEach(function (t, ix) {
      var cs = Math.cos((t.az * Math.PI) / 180),
        sn = Math.sin((t.az * Math.PI) / 180),
        L = t.L / 2 - 0.25,
        w = t.w / 2 - 0.25,
        /* lo ya extraído no tiene fechas del plan: está así desde el primer mes */
        m = t.hecho ? [0, 1, 0, zona(t.zona)] : [mes(t.ini), mes(t.ext), mes(t.fin), zona(t.zona)],
        q = [];
      [t.z + 0.1, t.z + t.h - 0.4].forEach(function (z) {
        [
          [-L, -w],
          [L, -w],
          [L, w],
          [-L, w]
        ].forEach(function (k) {
          q.push([t.x - c[0] + k[0] * cs - k[1] * sn, t.y - c[1] + k[0] * sn + k[1] * cs, z - c[2]]);
        });
      });
      [
        [0, 1, 5, 4],
        [1, 2, 6, 5],
        [2, 3, 7, 6],
        [3, 0, 4, 7],
        [4, 5, 6, 7],
        [3, 2, 1, 0]
      ].forEach(function (k) {
        var no = uni(cruz(resta(q[k[1]], q[k[0]]), resta(q[k[3]], q[k[0]])));
        B.cara(q[k[0]], q[k[1]], q[k[2]], no, ix, m);
        B.cara(q[k[0]], q[k[2]], q[k[3]], no, ix, m);
        for (var j = 0; j < 4; j++)
          if (k[j] < k[(j + 1) % 4]) {
            A.punto(q[k[j]], ix, m);
            A.punto(q[k[(j + 1) % 4]], ix, m);
          }
      });
    });
    return { c: c, caja: K, galerias: G.fin(), tajos: B.fin(), aristas: A.fin() };
  }
  root.CUERPO = { arma: arma };
  if (typeof module !== 'undefined') module.exports = root.CUERPO;
})(typeof window !== 'undefined' ? window : globalThis);
