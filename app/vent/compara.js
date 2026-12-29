/* Structiar · diseño contra real. Sin interfaz.
   Lee los sólidos levantados (DXF: caras 3D y mallas) y los mide contra las labores y tajos del diseño.
   Cada sólido se convierte al vuelo en columnas verticales: solo se guarda dónde empieza y dónde acaba el vacío, así
   un archivo de cientos de MB cabe en memoria y no importa hacia dónde miren las caras de la malla. */
(function (root) {
  'use strict';
  var LADO = 65536;
  function crece(T, n) {
    var a = new T(1 << 12),
      k = 0;
    return {
      pon: function (x) {
        if (k === a.length) {
          var b = new T(a.length * 2);
          b.set(a);
          a = b;
        }
        a[k++] = x;
      },
      n: function () {
        return k;
      },
      v: function () {
        return a.subarray(0, k);
      },
      cero: function () {
        k = 0;
      }
    };
  }
  /* o: {x0, y0, paso}. Las celdas se cuentan desde x0, y0 */
  function columnas(o) {
    var h = o.paso,
      Cc = crece(Float64Array),
      Ca = crece(Float32Array),
      Cb = crece(Float32Array),
      hit = [],
      st = { solidos: 0, caras: 0, malas: 0, buenas: 0, vol: 0 };
    function tri(ax, ay, az, bx, by, bz, cx, cy, cz) {
      st.caras++;
      ax = (ax - o.x0) / h;
      ay = (ay - o.y0) / h;
      bx = (bx - o.x0) / h;
      by = (by - o.y0) / h;
      cx = (cx - o.x0) / h;
      cy = (cy - o.y0) / h;
      var D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (!D) return;
      var u0 = Math.ceil(Math.min(ax, bx, cx)),
        u1 = Math.floor(Math.max(ax, bx, cx)),
        v0 = Math.ceil(Math.min(ay, by, cy)),
        v1 = Math.floor(Math.max(ay, by, cy));
      if (u0 < 0 || v0 < 0 || u1 >= LADO || v1 >= LADO) return;
      for (var v = v0; v <= v1; v++)
        for (var u = u0; u <= u1; u++) {
          /* regla semiabierta: un punto sobre una arista cuenta en una sola de las dos caras vecinas */
          var d = false;
          if (ay > v !== by > v && u < corte(ax, ay, bx, by, v)) d = !d;
          if (by > v !== cy > v && u < corte(bx, by, cx, cy, v)) d = !d;
          if (cy > v !== ay > v && u < corte(cx, cy, ax, ay, v)) d = !d;
          if (!d) continue;
          var w1 = ((u - ax) * (cy - ay) - (cx - ax) * (v - ay)) / D,
            w2 = ((bx - ax) * (v - ay) - (u - ax) * (by - ay)) / D;
          hit.push([v * LADO + u, az + w1 * (bz - az) + w2 * (cz - az)]);
        }
    }
    /* mismo resultado para las dos caras que comparten la arista */
    function corte(ax, ay, bx, by, v) {
      if (ay > by || (ay === by && ax > bx)) {
        var t = ax;
        ax = bx;
        bx = t;
        t = ay;
        ay = by;
        by = t;
      }
      return ax + ((v - ay) * (bx - ax)) / (by - ay);
    }
    function cierra() {
      if (!hit.length) return;
      st.solidos++;
      hit.sort(function (a, b) {
        return a[0] - b[0] || a[1] - b[1];
      });
      for (var i = 0; i < hit.length;) {
        var j = i;
        while (j < hit.length && hit[j][0] === hit[i][0]) j++;
        if ((j - i) % 2) st.malas++;
        else {
          st.buenas++;
          for (var q = i; q < j; q += 2)
            if (hit[q + 1][1] - hit[q][1] > 0.02) {
              Cc.pon(hit[q][0]);
              Ca.pon(hit[q][1]);
              Cb.pon(hit[q + 1][1]);
            }
        }
        i = j;
      }
      hit = [];
    }
    /* une lo que se superpone y ordena por celda */
    function lista() {
      cierra();
      var n = Cc.n(),
        c = Cc.v(),
        a = Ca.v(),
        b = Cb.v(),
        K = new Float64Array(n),
        i;
      /* clave = celda y cota en cm, para ordenar con el orden nativo de números; el índice va aparte */
      var ix = new Uint32Array(n);
      for (i = 0; i < n; i++) ix[i] = i;
      if (n < 2 << 20) {
        for (i = 0; i < n; i++) K[i] = c[i] * (1 << 21) + i;
        K.sort();
        for (i = 0; i < n; i++) ix[i] = K[i] % (1 << 21);
      } else
        ix = ix.sort(function (p, q) {
          return c[p] - c[q];
        });
      var rc = crece(Float64Array),
        ra = crece(Float32Array),
        rb = crece(Float32Array);
      for (i = 0; i < n;) {
        var j = i,
          g = [];
        while (j < n && c[ix[j]] === c[ix[i]]) {
          g.push([a[ix[j]], b[ix[j]]]);
          j++;
        }
        g.sort(function (p, q) {
          return p[0] - q[0];
        });
        var A = g[0][0],
          B = g[0][1];
        for (var k = 1; k <= g.length; k++) {
          if (k < g.length && g[k][0] <= B + 0.01) {
            B = Math.max(B, g[k][1]);
            continue;
          }
          rc.pon(c[ix[i]]);
          ra.pon(A);
          rb.pon(B);
          st.vol += (B - A) * h * h;
          if (k < g.length) {
            A = g[k][0];
            B = g[k][1];
          }
        }
        i = j;
      }
      return { c: rc.v(), a: ra.v(), b: rb.v(), h: h, x0: o.x0, y0: o.y0, st: st };
    }
    return { tri: tri, cierra: cierra, lista: lista, st: st };
  }
  function primera(C, c) {
    var a = 0,
      b = C.c.length;
    while (a < b) {
      var m = (a + b) >> 1;
      if (C.c[m] < c) a = m + 1;
      else b = m;
    }
    return a;
  }
  function celda(C, x, y) {
    return Math.round((y - C.y0) / C.h) * LADO + Math.round((x - C.x0) / C.h);
  }
  /* índice del vacío que contiene la cota z en ese punto, o -1 */
  function vacio(C, x, y, z) {
    var c = celda(C, x, y);
    for (var i = primera(C, c); i < C.c.length && C.c[i] === c; i++) if (C.a[i] <= z && C.b[i] >= z) return i;
    return -1;
  }

  /* ---------- DXF por trozos ----------
     da: función que devuelve el siguiente texto o ''. Entiende 3DFACE y POLYLINE de malla (poliedro y rejilla) */
  function lee(da, K) {
    var resto = '',
      cod = null,
      t = '',
      ent = false,
      sec = false,
      en = false,
      fl = 0,
      p = [0, 0, 0],
      f = [0, 0, 0, 0],
      q = [],
      V = crece(Float64Array),
      F = crece(Int32Array),
      otros = {},
      caras3 = 0;
    function vert() {
      if (t !== 'VERTEX' || !en) return;
      if (fl & 128 && !(fl & 64)) {
        for (var i = 0; i < 4; i++) F.pon(Math.abs(f[i]) - 1);
      } else if (fl & 64) {
        V.pon(p[0]);
        V.pon(p[1]);
        V.pon(p[2]);
      }
    }
    /* caras sueltas: cuando todas las aristas abiertas se cierran, ahí termina un sólido y empieza el siguiente */
    var abiertas = {},
      nab = 0,
      sigue = true;
    function arista(a, b) {
      if (a === b) return;
      var k = a < b ? a + ';' + b : b + ';' + a;
      if (abiertas[k]) {
        delete abiertas[k];
        nab--;
      } else {
        abiertas[k] = 1;
        nab++;
      }
    }
    function cara() {
      if (t !== '3DFACE' || !q[2]) return;
      caras3++;
      if (sigue) {
        var e = q.map(function (x) {
          return x.join();
        });
        for (var i = 0; i < e.length; i++) arista(e[i], e[(i + 1) % e.length]);
        if (nab > 3e6) {
          sigue = false;
          abiertas = {};
        }
      }
      K.tri(q[0][0], q[0][1], q[0][2], q[1][0], q[1][1], q[1][2], q[2][0], q[2][1], q[2][2]);
      if (q[3] && (q[3][0] !== q[2][0] || q[3][1] !== q[2][1] || q[3][2] !== q[2][2]))
        K.tri(q[0][0], q[0][1], q[0][2], q[2][0], q[2][1], q[2][2], q[3][0], q[3][1], q[3][2]);
      if (sigue && !nab) {
        K.cierra();
        abiertas = {};
      }
    }
    function malla() {
      if (!en) return;
      en = false;
      if (caras3) K.cierra();
      caras3 = 0;
      var v = V.v(),
        c = F.v(),
        n = v.length / 3;
      function pon(a, b, d) {
        if (a < 0 || b < 0 || d < 0 || a >= n || b >= n || d >= n) return;
        a *= 3;
        b *= 3;
        d *= 3;
        K.tri(v[a], v[a + 1], v[a + 2], v[b], v[b + 1], v[b + 2], v[d], v[d + 1], v[d + 2]);
      }
      for (var i = 0; i < c.length; i += 4) {
        pon(c[i], c[i + 1], c[i + 2]);
        if (c[i + 3] >= 0) pon(c[i], c[i + 2], c[i + 3]);
      }
      K.cierra();
      V.cero();
      F.cero();
    }
    function par(g, x) {
      if (g === 0) {
        vert();
        cara();
        if (x === 'SECTION') sec = true;
        else if (x === 'ENDSEC') {
          malla();
          ent = false;
        } else if (ent) {
          if (x === 'POLYLINE') {
            malla();
            en = true;
          } else if (x !== 'VERTEX' && x !== 'SEQEND') {
            malla();
            if (x !== '3DFACE') otros[x] = (otros[x] || 0) + 1;
          }
        }
        t = x;
        fl = 0;
        f = [0, 0, 0, 0];
        q = [];
        return;
      }
      if (sec && g === 2) {
        ent = x === 'ENTITIES';
        sec = false;
        return;
      }
      if (!ent) return;
      if (t === 'VERTEX') {
        if (g === 10) p[0] = +x;
        else if (g === 20) p[1] = +x;
        else if (g === 30) p[2] = +x;
        else if (g === 70) fl = +x;
        else if (g >= 71 && g <= 74) f[g - 71] = +x;
      } else if (t === '3DFACE') {
        var i = g % 10,
          e = (g - i) / 10;
        if (e >= 1 && e <= 3 && i < 4) (q[i] = q[i] || [0, 0, 0])[e - 1] = +x;
      }
    }
    for (var s = da(); s; s = da()) {
      s = resto + s;
      var i = 0,
        j;
      while ((j = s.indexOf('\n', i)) >= 0) {
        var l = s.slice(i, j).trim();
        i = j + 1;
        if (cod === null) cod = +l;
        else {
          par(cod, l);
          cod = null;
        }
      }
      resto = s.slice(i);
    }
    if (cod !== null) par(cod, resto.trim());
    vert();
    cara();
    malla();
    K.cierra();
    return otros;
  }

  /* ---------- medir ----------
     net: {nodos, ramas}; T: tajos del plan; C: columnas ya ordenadas */
  function mide(net, T, C) {
    var N = {},
      g = {},
      ancho = {},
      R = [],
      dz = [];
    net.nodos.forEach(function (n) {
      N[n.id] = n;
    });
    net.ramas.forEach(function (b) {
      [b.a, b.b].forEach(function (k) {
        g[k] = (g[k] || 0) + 1;
        ancho[k] = Math.max(ancho[k] || 0, +b.w || 0);
      });
    });
    net.ramas.forEach(function (b) {
      var p = N[b.a],
        q = N[b.b],
        dx = q.x - p.x,
        dy = q.y - p.y,
        dd = q.z - p.z,
        L = Math.hypot(dx, dy, dd),
        pl = Math.hypot(dx, dy),
        n = Math.max(1, Math.round(L / 2.5)),
        ch = b.tipo === 'chimenea' || b.forma === 'circ' || pl < 0.5 * Math.abs(dd),
        si = 0,
        A = [],
        W = [],
        H = [],
        E = [],
        Z = [],
        Ad = root.VENT.area(b);
      if (b.prop || !(L > 0)) return;
      for (var i = 0; i < n; i++) {
        var s = (i + 0.5) / n,
          x = p.x + s * dx,
          y = p.y + s * dy,
          z = p.z + s * dd,
          k = vacio(C, x, y, z + (ch ? 0 : 1.5));
        if (k < 0) continue;
        si++;
        /* cerca de un cruce la sección no es la de una sola labor */
        if (ch || (g[b.a] > 1 && s * L < ancho[b.a] * 0.8 + 1) || (g[b.b] > 1 && (1 - s) * L < ancho[b.b] * 0.8 + 1))
          continue;
        var nx = -dy / pl,
          ny = dx / pl,
          a = 0,
          hm = 0,
          pi = 1e9,
          lim = false,
          lado = [0, 0],
          st = C.h / 2,
          mx = Math.max(6, 1.4 * b.w);
        for (var u = 0; u < 2 && !lim; u++)
          for (var e = 0; ; e++) {
            var t = (u ? -1 : 1) * (e + 0.5) * st;
            if (Math.abs(t) > mx) {
              lim = true;
              break;
            }
            k = vacio(C, x + nx * t, y + ny * t, z + 1.5);
            if (k < 0) break;
            a += (C.b[k] - C.a[k]) * st;
            lado[u] = (e + 1) * st;
            hm = Math.max(hm, C.b[k] - C.a[k]);
            if (Math.abs(t) < 1) pi = Math.min(pi, C.a[k] - z);
          }
        if (lim || hm > 2.2 * b.h) continue;
        A.push(a);
        W.push(lado[0] + lado[1]);
        H.push(hm);
        E.push((lado[0] - lado[1]) / 2);
        if (pi < 1e8) Z.push(pi);
      }
      var r = { id: b.id, av: si / n };
      if (A.length) {
        r.Ad = Ad;
        r.A = med(A);
        r.w = med(W);
        r.h = med(H);
        r.eje = med(E.map(Math.abs));
        r.piso = med(Z);
        r.n = A.length;
        r.sobre = (r.A / Ad - 1) * 100;
        dz.push(r.piso);
      }
      R.push(r);
    });
    var TJ = (T || []).map(function (t) {
      var c = Math.cos((t.az * Math.PI) / 180),
        s = Math.sin((t.az * Math.PI) / 180),
        v = 0,
        pas = 1;
      for (var i = -t.L / 2 + pas / 2; i < t.L / 2; i += pas)
        for (var j = -t.w / 2 + pas / 2; j < t.w / 2; j += pas) {
          var e = celda(C, t.x + i * c - j * s, t.y + i * s + j * c);
          for (var k = primera(C, e); k < C.c.length && C.c[k] === e; k++)
            v += Math.max(0, Math.min(C.b[k], t.z + t.h) - Math.max(C.a[k], t.z));
        }
      /* el crucero de abajo y el de arriba ya dejan un hueco antes de tajear */
      return { id: t.id, vol: v, frac: v / (t.w * t.h * t.L) };
    });
    return { ramas: R, tajos: TJ };
  }
  function med(a) {
    if (!a.length) return null;
    a = a.slice().sort(function (x, y) {
      return x - y;
    });
    return a[a.length >> 1];
  }
  function pct(a, u) {
    a = a.slice().sort(function (x, y) {
      return x - y;
    });
    return a.length ? a[Math.min(a.length - 1, Math.round(u * (a.length - 1)))] : null;
  }

  /* resumen por tipo y nivel, ponderado por metros */
  function resume(net, T, m) {
    var B = {},
      por = {},
      tot = nuevo(''),
      desv = [],
      N = {};
    function nuevo(n) {
      return { n: n, m: 0, hecho: 0, Ad: 0, A: 0, mSec: 0 };
    }
    net.nodos.forEach(function (n) {
      N[n.id] = n;
    });
    net.ramas.forEach(function (b) {
      B[b.id] = b;
    });
    m.ramas.forEach(function (r) {
      var b = B[r.id],
        L = +b.L || 0,
        k = b.zona || (b.tipo === 'chimenea' ? 'Chimeneas' : 'Rampas y accesos');
      [tot, (por[k] = por[k] || nuevo(k))].forEach(function (x) {
        x.m += L;
        x.hecho += L * r.av;
        if (r.A) {
          var l = L * r.av;
          x.mSec += l;
          x.A += r.A * l;
          x.Ad += r.Ad * l;
        }
      });
      if (r.A) desv.push(r);
    });
    [tot]
      .concat(
        Object.keys(por).map(function (k) {
          return por[k];
        })
      )
      .forEach(function (x) {
        x.av = x.m ? (x.hecho / x.m) * 100 : 0;
        x.sobre = x.Ad ? (x.A / x.Ad - 1) * 100 : null;
        /* volumen que se sacó de más en lo ya excavado */
        x.extra = x.mSec ? ((x.A - x.Ad) / x.mSec) * x.hecho : 0;
      });
    function de(k) {
      return desv.map(function (r) {
        return r[k];
      });
    }
    return {
      total: tot,
      niveles: Object.keys(por)
        .map(function (k) {
          return por[k];
        })
        .sort(function (a, b) {
          return (parseFloat(b.n.replace(/\D/g, '')) || 0) - (parseFloat(a.n.replace(/\D/g, '')) || 0);
        }),
      sobre: [pct(de('sobre'), 0.1), pct(de('sobre'), 0.5), pct(de('sobre'), 0.9)],
      eje: [pct(de('eje'), 0.5), pct(de('eje'), 0.9)],
      piso: pct(de('piso'), 0.5),
      peores: desv
        .filter(function (r) {
          return r.n >= 2;
        })
        .sort(function (a, b) {
          return (b.A - b.Ad) * B[b.id].L * b.av - (a.A - a.Ad) * B[a.id].L * a.av;
        })
        .slice(0, 12)
        .map(function (r) {
          return r.id;
        }),
      tajos: {
        n: m.tajos.length,
        hechos: m.tajos.filter(function (t) {
          return estadoT(t) === 2;
        }).length,
        parcial: m.tajos.filter(function (t) {
          return estadoT(t) === 1;
        }).length,
        vol: m.tajos.reduce(function (s, t) {
          return s + (estadoT(t) ? t.vol : 0);
        }, 0)
      }
    };
  }
  /* 0 sin extraer (solo los cruceros), 1 en parte, 2 extraído */
  function estadoT(t) {
    return t.frac >= 0.5 ? 2 : t.frac >= 0.28 ? 1 : 0;
  }

  /* todo junto, para el hilo de cálculo. L: archivos (File) o textos */
  function corre(L, net, T, o) {
    var x0 = 1e18,
      y0 = 1e18,
      m = 0;
    net.nodos.forEach(function (n) {
      x0 = Math.min(x0, n.x);
      y0 = Math.min(y0, n.y);
    });
    net.ramas.forEach(function (b) {
      m += +b.L || 0;
    });
    var K = columnas({ x0: x0 - 200.0371, y0: y0 - 200.0413, paso: (o && o.paso) || (m > 25000 ? 0.4 : 0.25) }),
      otros = {};
    L.forEach(function (f) {
      var i = 0,
        TR = 1 << 23,
        fr = typeof f === 'string' ? null : new root.FileReaderSync();
      var x = lee(function () {
        var s = fr ? (i < f.size ? fr.readAsText(f.slice(i, i + TR), 'latin1') : '') : f.slice(i, i + TR);
        i += TR;
        return s;
      }, K);
      Object.keys(x).forEach(function (k) {
        otros[k] = (otros[k] || 0) + x[k];
      });
    });
    var C = K.lista();
    if (!C.c.length)
      return {
        ok: false,
        err: otros['3DSOLID']
          ? 'El archivo trae sólidos ACIS (3DSOLID), que solo abre AutoCAD. Expórtalos como malla (3DFACE o polyface).'
          : 'No encontré sólidos en el archivo. Exporta las mallas como 3DFACE o polyface.'
      };
    var r = mide(net, T, C);
    if (
      !r.ramas.some(function (x) {
        return x.av > 0;
      })
    )
      return {
        ok: false,
        err: 'Los sólidos no coinciden con el diseño: revisa que los dos usen las mismas coordenadas.'
      };
    r.ok = true;
    r.st = C.st;
    r.paso = C.h;
    r.res = resume(net, T, r);
    return r;
  }

  root.COMPARA = { corre: corre, columnas: columnas, mide: mide, resume: resume, estadoT: estadoT };
  if (typeof module !== 'undefined') module.exports = root.COMPARA;
})(typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : globalThis);
