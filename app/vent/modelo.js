/* Structiar · mina modelo. Inventada: ni sus coordenadas, ni sus medidas, ni su avance son de una mina real.
   Tajeo por subniveles transversal con relleno: 8 niveles cada 25 m y cruceros cada 15 m. Dos rampas de acceso gemelas
   meten el aire hasta el caracol y una chimenea en un extremo lo saca a superficie. Pasa por el mismo camino que un diseño importado: ejes → reconocimiento → tajos → plan → ventilación. */
(function (root) {
  'use strict';
  var NIV = [14, 18, 22, 24, 24, 22, 18, 14],
    DZ = 25,
    PASO = 15,
    Z0 = 2900,
    GIRO = 0.35;
  /* azar repetible: la mina sale igual en todos los equipos */
  function dado(s) {
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }
  function ejes() {
    var L = [],
      n = NIV.length,
      xc = 172.5,
      yc = -80,
      r = 28,
      i,
      k,
      a;
    for (i = 0; i < n; i++) {
      var z = Z0 + i * DZ,
        k0 = (24 - NIV[i]) / 2;
      L.push([
        [Math.min(60, k0 * PASO - 12), 0, z],
        [Math.max(285, (k0 + NIV[i] - 1) * PASO + 12), 0, z]
      ]);
      for (k = 0; k < NIV[i]; k++) {
        /* cuerpo en forma de lente: más ancho al centro */
        var x = (k0 + k) * PASO,
          u = (k - (NIV[i] - 1) / 2) / (NIV[i] / 2 + 0.6),
          la = 12 + Math.round((105 * Math.sqrt(1 - u * u) * (0.8 + 0.2 * Math.sin(i * 0.9 + k * 0.35))) / 5) * 5;
        L.push([
          [x, 0, z],
          [x, la, z]
        ]);
        for (var s = la - 5; s > 20; s -= 30)
          L.push([
            [x - 6, s, z],
            [x + 6, s, z]
          ]);
      }
      L.push(
        [
          [xc, yc + r, z],
          [xc, 0, z]
        ],
        [
          [285, 0, z],
          [285, -12, z]
        ],
        [
          [120, 0, z],
          [120, -10, z]
        ]
      );
      if (i) {
        var c = [];
        for (a = 0; a <= 16; a++) {
          var t = (a / 16) * 2 * Math.PI;
          c.push([xc + r * Math.sin(t), yc + r * Math.cos(t), z - DZ + (DZ * a) / 16]);
        }
        L.push(c, [
          [285, -12, z - DZ],
          [285, -12, z]
        ]);
      }
    }
    z = Z0 + (n - 1) * DZ;
    /* rampas gemelas al 14 %, unidas cada tanto: una para camiones y otra para personal y escape */
    var u1 = [
        [xc, yc + r, z],
        [xc + 60, yc + r, z + 8],
        [xc + 170, yc - 30, z + 24],
        [xc + 330, yc - 60, z + 47]
      ],
      u2 = [
        [xc + 60, yc + r, z + 8],
        [xc + 85, yc - 14, z + 10.5],
        [xc + 178, yc - 58, z + 25],
        [xc + 330, yc - 88, z + 47]
      ];
    L.push(
      u1,
      u2,
      [u1[2], u2[2]],
      [
        [285, -12, z],
        [285, -12, z + 60]
      ]
    );
    var g = [];
    L.forEach(function (p) {
      p = p.map(function (q) {
        return [
          500000 + q[0] * Math.cos(GIRO) - q[1] * Math.sin(GIRO),
          4000000 + q[0] * Math.sin(GIRO) + q[1] * Math.cos(GIRO),
          q[2]
        ];
      });
      for (var j = 1; j < p.length; j++) g.push([p[j - 1], p[j], 'EJES']);
    });
    return g;
  }
  /* lo ya excavado, con el desorden de una mina: los cuatro niveles de arriba, algo más anchos y altos que el diseño */
  function excavado(net, T) {
    var CP = root.COMPARA,
      N = {},
      x0 = 1 / 0,
      y0 = 1 / 0,
      al = dado(77),
      zt = Z0 + (NIV.length - 4) * DZ - 1,
      ARC = [
        [-0.5, 0],
        [0.5, 0],
        [0.5, 0.62],
        [0.36, 0.88],
        [0, 1],
        [-0.36, 0.88],
        [-0.5, 0.62]
      ];
    net.nodos.forEach(function (k) {
      N[k.id] = k;
      x0 = Math.min(x0, k.x);
      y0 = Math.min(y0, k.y);
    });
    var K = CP.columnas({ x0: x0 - 200.0371, y0: y0 - 200.0413, paso: 0.3 });
    function prisma(p, q, w, h, F) {
      var l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
        s = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l],
        A = [],
        B = [];
      F.forEach(function (f) {
        A.push([p[0] + s[0] * f[0] * w, p[1] + s[1] * f[0] * w, p[2] + f[1] * h]);
        B.push([q[0] + s[0] * f[0] * w, q[1] + s[1] * f[0] * w, q[2] + f[1] * h]);
      });
      function t(a, b, c) {
        K.tri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      }
      for (var i = 0; i < F.length; i++) {
        var j = (i + 1) % F.length;
        t(A[i], A[j], B[j]);
        t(A[i], B[j], B[i]);
        if (i && i + 1 < F.length) {
          t(A[0], A[i], A[i + 1]);
          t(B[0], B[i], B[i + 1]);
        }
      }
      K.cierra();
    }
    net.ramas.forEach(function (b) {
      var p = N[b.a],
        q = N[b.b],
        d = al(),
        e = al(),
        f = al();
      if (b.tipo === 'chimenea' || Math.min(p.z, q.z) < zt) return;
      if (Math.min(p.z, q.z) < zt + DZ && b.tipo === 'crucero' && d < 0.35) return;
      var c = (e - 0.5) * 0.4;
      prisma(
        [p.x + c, p.y + c, p.z - 0.1],
        [q.x + c, q.y + c, q.z - 0.1],
        b.w * (1.02 + 0.14 * d),
        b.h * (1.02 + 0.1 * f),
        ARC
      );
    });
    /* primeros tajos extraídos: los paneles del fondo de cruceros primarios en el nivel de arranque */
    T.filter(function (t) {
      return t.s === 'P' && t.k === 1 && Math.abs(t.z - Z0 - (NIV.length - 4) * DZ) < 1;
    })
      .slice(3, 8)
      .forEach(function (t) {
        var c = Math.cos((t.az * Math.PI) / 180) * (t.L / 2),
          s = Math.sin((t.az * Math.PI) / 180) * (t.L / 2);
        prisma([t.x - c, t.y - s, t.z], [t.x + c, t.y + s, t.z], t.w * 0.9, t.h, ARC);
      });
    var C = K.lista(),
      r = CP.mide(net, T, C);
    /* la chimenea de ventilación ya está hecha hasta donde llegó la mina */
    net.ramas.forEach(function (b, i) {
      if (b.tipo === 'chimenea' && Math.min(N[b.a].z, N[b.b].z) >= zt) r.ramas[i].av = 1;
    });
    r.ok = true;
    r.st = C.st;
    r.res = CP.resume(net, T, r);
    return r;
  }
  function arma() {
    var X = root.DISENO,
      /* rampas, accesos y galerías llevan todo el aire limpio: van más anchos que los cruceros */
      SEC = Object.assign({}, X.SECCIONES.mediana, {
        rampa: [5, 5.5],
        acceso: [5, 5],
        galeria: [5, 5],
        chimenea: [4, 4]
      }),
      R = X.red(ejes()),
      D = X.reconocer(R),
      bo = X.bocas(R, D)
        .sort(function (a, b) {
          return b.z - a.z;
        })
        .slice(0, 2)
        .map(function (b) {
          return b.nodo;
        }),
      /* cabeza de la chimenea: el punto más alto de la mina */
      ca = R.N.reduce(function (m, p, i) {
        return p[2] > R.N[m][2] ? i : m;
      }, 0),
      r = X.aRed(R, D, { sec: SEC, sin: { slot: 1, nicho: 1 }, bocas: bo.concat([ca]) }),
      T = root.PLANMINA.tajos(D, r, { panel: 30 });
    return {
      nodos: r.nodos,
      ramas: r.ramas,
      tajos: T,
      diseno: { metodo: D.metodo.n, por: D.metodo.por, niveles: D.niveles.length },
      real: excavado(r, T)
    };
  }
  root.MODELO = { ejes: ejes, arma: arma };
  if (typeof module !== 'undefined') module.exports = root.MODELO;
})(typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : globalThis);
