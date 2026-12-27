/* Structiar · topografía 3D: contornos levantados de labores y pilares → galerías sólidas (las dibuja motor3d.js) */
(function (root) {
  'use strict';
  var PIL = /pil|remn/i;
  /* DXF de texto → contornos con cota y caras 3D */
  function leer(txt) {
    var ls = String(txt).split(/\r\n|\r|\n/),
      i = 0,
      sec = false,
      e = null,
      pl = null,
      P = [],
      T = [];
    function n(v) {
      return +v || 0;
    }
    function fin() {
      if (!e) return;
      if (e.t === 'LWPOLYLINE')
        P.push({
          l: e.l,
          c: e.c,
          p: e.p.map(function (q) {
            return [q[0], q[1], n(e.z)];
          })
        });
      else if (e.t === 'POLYLINE') pl = { l: e.l, c: e.c, p: [], m: e.m };
      else if (e.t === 'VERTEX' && pl) {
        if (e[10] != null) pl.p.push([n(e[10]), n(e[20]), n(e[30])]);
      } else if (e.t === 'SEQEND' && pl) {
        if (!pl.m) P.push(pl);
        pl = null;
      } else if (e.t === '3DFACE' && e[12] != null) {
        var a = [n(e[10]), n(e[20]), n(e[30])],
          b = [n(e[11]), n(e[21]), n(e[31])],
          c = [n(e[12]), n(e[22]), n(e[32])];
        T.push([a, b, c]);
        if (e[13] != null) {
          var d = [n(e[13]), n(e[23]), n(e[33])];
          if (d[0] !== c[0] || d[1] !== c[1] || d[2] !== c[2]) T.push([a, c, d]);
        }
      }
      e = null;
    }
    for (; i + 1 < ls.length; i += 2) {
      var c = parseInt(ls[i], 10),
        v = ls[i + 1].trim();
      if (c === 0) {
        fin();
        if (v === 'SECTION') sec = !!ls[i + 3] && ls[i + 3].trim() === 'ENTITIES';
        else if (v === 'ENDSEC') sec = false;
        else if (sec && /^(LWPOLYLINE|POLYLINE|VERTEX|SEQEND|3DFACE)$/.test(v)) e = { t: v, p: [], l: '' };
      } else if (e) {
        if (c === 8) e.l = v;
        else if (e.t === 'LWPOLYLINE' && c === 10) e.p.push([+v, 0]);
        else if (e.t === 'LWPOLYLINE' && c === 20) {
          if (e.p.length) e.p[e.p.length - 1][1] = +v;
        } else if (c === 38) e.z = +v;
        else if (c === 70) {
          e.c = (+v & 1) === 1;
          e.m = (+v & 80) > 0;
        } else e[c] = v;
      }
    }
    fin();
    return limpiar(P, T);
  }
  function med(a) {
    a = a.slice().sort(function (x, y) {
      return x - y;
    });
    return a.length ? a[a.length >> 1] : 0;
  }
  /* quita puntos con cota imposible y cose las líneas abiertas que siguen unas a otras */
  function limpiar(P, T) {
    var z = [],
      mal = 0;
    P.forEach(function (q) {
      for (var i = 0; i < q.p.length; i += 7) z.push(q.p[i][2]);
    });
    var m = med(z),
      d = Math.max(
        300,
        4 *
          med(
            z.map(function (v) {
              return Math.abs(v - m);
            })
          )
      );
    P.forEach(function (q) {
      var k = q.p.length;
      q.p = q.p.filter(function (p) {
        return isFinite(p[0] + p[1] + p[2]) && Math.abs(p[2] - m) <= d;
      });
      mal += k - q.p.length;
    });
    P = P.filter(function (q) {
      return q.p.length > 2;
    });
    P.forEach(function (q) {
      mal += picos(q);
    });
    return { polis: coser(P), caras: T, mal: mal };
  }
  /* un punto cuya cota salta más de 6 m, y más que la distancia a sus vecinos, toma la cota mediana de los que lo rodean */
  function picos(q) {
    var p = q.p,
      n = p.length,
      m = 0,
      z;
    if (n < 7) return 0;
    z = p.map(function (a) {
      return a[2];
    });
    for (var i = 0; i < n; i++) {
      var w = [],
        d = 0;
      for (var j = -4; j <= 4; j++) {
        var k = i + j;
        if (q.c) k = (k + n) % n;
        if (k < 0 || k >= n) continue;
        w.push(z[k]);
        if (j === 1 || j === -1) d = Math.max(d, Math.hypot(p[k][0] - p[i][0], p[k][1] - p[i][1]));
      }
      var c = med(w);
      if (Math.abs(z[i] - c) > Math.max(6, d)) {
        p[i] = [p[i][0], p[i][1], c];
        m++;
      }
    }
    return m;
  }
  function coser(P) {
    var A = P.filter(function (q) {
        return !q.c;
      }),
      R = P.filter(function (q) {
        return q.c;
      }),
      C = [],
      M = {},
      us = {};
    if (A.length > 1500) return P;
    function ex(i, s) {
      var p = A[i].p;
      return p[s ? p.length - 1 : 0];
    }
    function k(i, s) {
      return i * 2 + s;
    }
    for (var i = 0; i < A.length; i++)
      for (var j = i; j < A.length; j++) {
        if (A[i].l !== A[j].l) continue;
        for (var s = 0; s < 2; s++)
          for (var t = 0; t < 2; t++) {
            if (i === j && !(s === 0 && t === 1)) continue;
            var a = ex(i, s),
              b = ex(j, t),
              d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
            if (d < 17.5) C.push([d, k(i, s), k(j, t)]);
          }
      }
    C.sort(function (a, b) {
      return a[0] - b[0];
    }).forEach(function (c) {
      if (M[c[1]] == null && M[c[2]] == null) {
        M[c[1]] = c[2];
        M[c[2]] = c[1];
      }
    });
    A.forEach(function (q, i) {
      if (us[i]) return;
      var ini = k(i, 0),
        g = 0;
      while (M[ini] != null && M[ini] >> 1 !== i && g++ < A.length) ini = M[ini] ^ 1;
      var n = ini,
        p = [],
        cer = false;
      while (!us[n >> 1]) {
        us[n >> 1] = 1;
        var w = A[n >> 1].p;
        p = p.concat(n & 1 ? w.slice().reverse() : w);
        var f = n ^ 1;
        if (M[f] == null) break;
        n = M[f];
        if (n === ini) {
          cer = true;
          break;
        }
      }
      R.push({ l: q.l, c: cer, p: p });
    });
    return R;
  }
  function area(p) {
    var s = 0;
    for (var i = 0, j = p.length - 1; i < p.length; j = i++) s += (p[j][0] - p[i][0]) * (p[j][1] + p[i][1]);
    return s / 2;
  }
  function dentro(x, y, p) {
    var r = false;
    for (var i = 0, j = p.length - 1; i < p.length; j = i++) {
      var a = p[i],
        b = p[j];
      if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) r = !r;
    }
    return r;
  }
  function caja(p) {
    var b = [1 / 0, 1 / 0, -1 / 0, -1 / 0, 1 / 0, -1 / 0];
    p.forEach(function (q) {
      b[0] = Math.min(b[0], q[0]);
      b[1] = Math.min(b[1], q[1]);
      b[2] = Math.max(b[2], q[0]);
      b[3] = Math.max(b[3], q[1]);
      b[4] = Math.min(b[4], q[2]);
      b[5] = Math.max(b[5], q[2]);
    });
    return b;
  }
  /* contornos → malla. alto: altura de la labor; rel: posición de la línea levantada entre el piso (0) y el techo (1) */
  function malla(g, o) {
    var H = +o.alto || 4.5,
      rel = o.rel == null ? 0.45 : +o.rel,
      ab = H * rel,
      ar = H - ab,
      V = [],
      N = [],
      C = [],
      E = [],
      K = [1 / 0, 1 / 0, 1 / 0, -1 / 0, -1 / 0, -1 / 0],
      lab = 0,
      pil = 0,
      aL = 0,
      aP = 0;
    var L = g.polis
      .map(function (q) {
        return { q: q, b: caja(q.p), pil: PIL.test(q.l), a: Math.abs(area(q.p)), h: [] };
      })
      .filter(function (x) {
        return x.a > 1;
      });
    /* pilar: por nombre de capa o, si ninguna capa lo dice, porque su contorno cae entero dentro de otro a la misma cota */
    var nom = L.some(function (x) {
      return x.pil;
    });
    L.sort(function (a, b) {
      return b.a - a.a;
    });
    L.forEach(function (x, i) {
      var m = [];
      x.q.p.forEach(function (p, k) {
        if (k % Math.ceil(x.q.p.length / 9) === 0) m.push(p);
      });
      for (var j = i - 1; j >= 0; j--) {
        var y = L[j];
        if (
          y.pil ||
          !y.q.c ||
          x.b[0] < y.b[0] ||
          x.b[1] < y.b[1] ||
          x.b[2] > y.b[2] ||
          x.b[3] > y.b[3] ||
          x.b[4] > y.b[5] + 3 ||
          x.b[5] < y.b[4] - 3
        )
          continue;
        if (
          m.every(function (p) {
            return dentro(p[0], p[1], y.q.p) && Math.abs(cota(y.q.p, p) - p[2]) < H;
          })
        ) {
          x.pil = x.pil || (!nom && x.q.c);
          if (x.pil) {
            y.h.push(x);
            break;
          }
        }
      }
    });
    function cota(p, q) {
      var d = 1 / 0,
        z = 0;
      for (var i = 0; i < p.length; i++) {
        var e = (p[i][0] - q[0]) * (p[i][0] - q[0]) + (p[i][1] - q[1]) * (p[i][1] - q[1]);
        if (e < d) {
          d = e;
          z = p[i][2];
        }
      }
      return z;
    }
    function tri(a, b, c, k, nn) {
      var ux = b[0] - a[0],
        uy = b[1] - a[1],
        uz = b[2] - a[2],
        vx = c[0] - a[0],
        vy = c[1] - a[1],
        vz = c[2] - a[2],
        x = uy * vz - uz * vy,
        y = uz * vx - ux * vz,
        z = ux * vy - uy * vx,
        l = Math.hypot(x, y, z);
      if (!l) return;
      if (nn) {
        /* piso con más de 45° entre dos cotas del levantamiento: no es piso */ if (
          l > 60 &&
          Math.abs(z) < l * 0.7 &&
          Math.max(a[2], b[2], c[2]) - Math.min(a[2], b[2], c[2]) > 6
        )
          return;
        x = y = 0;
        z = l;
      }
      [a, b, c].forEach(function (p) {
        V.push(p[0], p[1], p[2]);
        N.push(x / l, y / l, z / l);
        C.push(k);
        for (var i = 0; i < 3; i++) {
          K[i] = Math.min(K[i], p[i]);
          K[i + 3] = Math.max(K[i + 3], p[i]);
        }
      });
    }
    function up(p, d) {
      return [p[0], p[1], p[2] + d];
    }
    function losa(x, hs, dz, k) {
      var d = [],
        z = [],
        H0 = [];
      [x].concat(hs).forEach(function (y, i) {
        if (i) H0.push(z.length);
        y.q.p.forEach(function (p) {
          d.push(p[0], p[1]);
          z.push(p[2] + dz);
        });
      });
      var t = root.earcut.default ? root.earcut.default(d, H0, 2) : root.earcut(d, H0, 2);
      /* Delaunay: la cota del piso sale de los puntos levantados más cercanos */ if (root.earcut.refine)
        root.earcut.refine(t, d);
      for (var i = 0; i < t.length; i += 3)
        tri(
          [d[t[i] * 2], d[t[i] * 2 + 1], z[t[i]]],
          [d[t[i + 1] * 2], d[t[i + 1] * 2 + 1], z[t[i + 1]]],
          [d[t[i + 2] * 2], d[t[i + 2] * 2 + 1], z[t[i + 2]]],
          k,
          true
        );
    }
    L.forEach(function (x) {
      var p = x.q.p,
        n = p.length,
        k = x.pil ? 2 : 1;
      for (var i = 0; i < n - (x.q.c ? 0 : 1); i++) {
        var a = p[i],
          b = p[(i + 1) % n];
        if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.02) continue;
        tri(up(a, -ab), up(b, -ab), up(b, ar), k);
        tri(up(a, -ab), up(b, ar), up(a, ar), k);
        E.push(a[0], a[1], a[2] + ar + 0.05, b[0], b[1], b[2] + ar + 0.05);
      }
      if (x.pil) {
        pil++;
        aP += x.a;
        if (x.q.c) losa(x, [], ar, 3);
      } else {
        lab++;
        aL += x.a;
        if (x.q.c || Math.hypot(p[0][0] - p[n - 1][0], p[0][1] - p[n - 1][1]) < 45) losa(x, x.h, -ab, 0);
      }
    });
    g.caras.forEach(function (t) {
      tri(t[0], t[1], t[2], 1);
    });
    if (!V.length) return null;
    var c = [(K[0] + K[3]) / 2, (K[1] + K[4]) / 2, (K[2] + K[5]) / 2],
      f = new Float32Array(V.length);
    for (var i = 0; i < V.length; i++) f[i] = V[i] - c[i % 3];
    var fe = new Float32Array(E.length);
    for (i = 0; i < E.length; i++) fe[i] = E[i] - c[i % 3];
    return {
      e: fe,
      v: f,
      n: new Float32Array(N),
      k: new Float32Array(C),
      c: c,
      caja: K,
      lab: lab,
      pil: pil,
      aL: aL,
      aP: aP,
      tri: V.length / 9
    };
  }
  /* copia compacta: centímetros en diferencias */
  function empacar(g, o) {
    var r = g.polis.length
      ? g.polis[0].p[0].map(Math.round)
      : g.caras.length
        ? g.caras[0][0].map(Math.round)
        : [0, 0, 0];
    function s(p) {
      var u = [0, 0, 0],
        a = [];
      p.forEach(function (q) {
        for (var i = 0; i < 3; i++) {
          var w = Math.round((q[i] - r[i]) * 100);
          a.push(w - u[i]);
          u[i] = w;
        }
      });
      return a;
    }
    var r0 = {
      f: 1,
      n: o.n || '',
      alto: +o.alto || 4.5,
      rel: o.rel == null ? 0.45 : +o.rel,
      r: r,
      polis: g.polis.map(function (q) {
        return [q.l, q.c ? 1 : 0, s(q.p)];
      }),
      caras: g.caras.map(s)
    };
    if (o.t) r0.t = o.t;
    return r0;
  }
  function abrir(o) {
    if (!o || o.f !== 1 || !Array.isArray(o.polis) || !Array.isArray(o.r)) throw new Error('formato');
    function s(a) {
      var p = [],
        u = [0, 0, 0];
      for (var i = 0; i + 2 < a.length; i += 3) {
        for (var j = 0; j < 3; j++) u[j] += +a[i + j] || 0;
        p.push([o.r[0] + u[0] / 100, o.r[1] + u[1] / 100, o.r[2] + u[2] / 100]);
      }
      return p;
    }
    return {
      polis: o.polis
        .map(function (q) {
          return { l: String(q[0]).slice(0, 60), c: !!q[1], p: s(q[2]) };
        })
        .filter(function (q) {
          return q.p.length > 2;
        }),
      caras: (o.caras || []).map(s).filter(function (t) {
        return t.length === 3;
      }),
      mal: 0
    };
  }
  /* guardado en el equipo (no viaja a la nube) */
  function bd(f) {
    return new Promise(function (ok, no) {
      try {
        var r = indexedDB.open('structiar-topo', 1);
        r.onupgradeneeded = function () {
          r.result.createObjectStore('t');
        };
        r.onerror = function () {
          no(r.error);
        };
        r.onsuccess = function () {
          var d = r.result,
            t = d.transaction('t', 'readwrite'),
            q = f(t.objectStore('t'));
          t.oncomplete = function () {
            d.close();
            ok(q && q.result);
          };
          t.onerror = function () {
            d.close();
            no(t.error);
          };
        };
      } catch (e) {
        no(e);
      }
    });
  }
  root.SOLIDO = {
    leer: leer,
    malla: malla,
    empacar: empacar,
    abrir: abrir,
    guardar: function (k, o) {
      return bd(function (s) {
        return s.put(o, k);
      });
    },
    traer: function (k) {
      return bd(function (s) {
        return s.get(k);
      });
    },
    quitar: function (k) {
      return bd(function (s) {
        return s.delete(k);
      });
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
