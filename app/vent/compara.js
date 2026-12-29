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

  /* ---------- labores excavadas que no están en el diseño ----------
     Los ejes de un diseño suelen traer solo lo que falta por hacer: las rampas de acceso y las chimeneas que ya existen
     quedan fuera, y son justo por donde entra y sale el aire. Lo que sobra al descontar el diseño se agrupa, se le saca
     el eje por distancia recorrida y se une a la red. */
  var Q = 2;
  function fuera(net, T, C) {
    var usa = new Uint8Array(C.c.length),
      N = {},
      i,
      k;
    net.nodos.forEach(function (n) {
      N[n.id] = n;
    });
    function marca(x, y, z) {
      var c = celda(C, x, y);
      for (var j = primera(C, c); j < C.c.length && C.c[j] === c; j++) if (C.a[j] <= z + 2 && C.b[j] >= z) usa[j] = 1;
    }
    net.ramas.forEach(function (b) {
      if (b.prop) return;
      var p = N[b.a],
        q = N[b.b],
        L = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z),
        n = Math.max(1, Math.ceil(L / C.h)),
        r = (+b.w || 4) * 0.7 + 1.5;
      for (var s = 0; s <= n; s++) {
        var x = p.x + ((q.x - p.x) * s) / n,
          y = p.y + ((q.y - p.y) * s) / n,
          z = p.z + ((q.z - p.z) * s) / n;
        if (s % 2 && n > 4) continue;
        for (var u = -r; u <= r; u += C.h)
          for (var v = -r; v <= r; v += C.h) if (u * u + v * v <= r * r) marca(x + u, y + v, z);
      }
    });
    (T || []).forEach(function (t) {
      var c = Math.cos((t.az * Math.PI) / 180),
        s = Math.sin((t.az * Math.PI) / 180);
      for (var u = -t.L / 2 - 4; u <= t.L / 2 + 4; u += C.h * 0.7)
        for (var v = -t.w / 2 - 2; v <= t.w / 2 + 2; v += C.h * 0.7) {
          var e = celda(C, t.x + u * c - v * s, t.y + u * s + v * c);
          for (var j = primera(C, e); j < C.c.length && C.c[j] === e; j++)
            if (C.b[j] > t.z && C.a[j] < t.z + t.h) usa[j] = 1;
        }
    });
    /* celdas de 2 m: piso y techo medios de lo que quedó sin explicar */
    var G = {},
      V = {},
      f = C.h / Q;
    for (i = 0; i < C.c.length; i++) {
      var al = C.b[i] - C.a[i];
      if (al < 2) continue;
      if (usa[i] && al < 12) continue;
      var cy = Math.floor(C.c[i] / LADO),
        gx = Math.floor((C.c[i] % LADO) * f),
        gy = Math.floor(cy * f),
        M = al >= 12 ? V : G,
        ll = M[gx + ';' + gy] || (M[gx + ';' + gy] = []),
        o = null;
      if (al >= 9 && al < 12) continue;
      for (k = 0; k < ll.length; k++)
        if (Math.abs(ll[k].a / ll[k].n - C.a[i]) < (al >= 12 ? 8 : 1.5)) {
          o = ll[k];
          break;
        }
      if (!o) ll.push((o = { a: 0, b: 0, n: 0, x: gx, y: gy, lo: 1e9, hi: -1e9 }));
      o.a += C.a[i];
      o.b += C.b[i];
      o.n++;
      o.lo = Math.min(o.lo, C.a[i]);
      o.hi = Math.max(o.hi, C.b[i]);
    }
    function grupos(M, junto) {
      var L = [];
      Object.keys(M).forEach(function (q) {
        M[q].forEach(function (o) {
          o.z = o.a / o.n;
          o.t = o.b / o.n;
          o.v = [];
          L.push(o);
        });
      });
      L.forEach(function (o) {
        for (var dx = -1; dx <= 1; dx++)
          for (var dy = -1; dy <= 1; dy++)
            (M[o.x + dx + ';' + (o.y + dy)] || []).forEach(function (w) {
              if (w !== o && junto(o, w)) o.v.push(w);
            });
      });
      var R = [];
      L.forEach(function (o) {
        if (o.g) return;
        var g = [o];
        o.g = 1;
        for (var j = 0; j < g.length; j++)
          g[j].v.forEach(function (w) {
            if (!w.g) {
              w.g = 1;
              g.push(w);
            }
          });
        R.push(g);
      });
      return R;
    }
    var nodos = [],
      ramas = [];
    function pto(x, y, z) {
      nodos.push({ id: 'e' + (nodos.length + 1), x: +x.toFixed(1), y: +y.toFixed(1), z: +z.toFixed(1) });
      return nodos[nodos.length - 1];
    }
    /* distancia recorrida desde una celda */
    function lejos(g, o) {
      g.forEach(function (w) {
        w.d = 1 / 0;
      });
      o.d = 0;
      var c = [o],
        u = o;
      for (var j = 0; j < c.length; j++) {
        var w = c[j];
        if (w.d > u.d) u = w;
        w.v.forEach(function (y) {
          var d = w.d + Q * Math.hypot(y.x - w.x, y.y - w.y);
          if (d < y.d - 1e-6) {
            y.d = d;
            c.push(y);
          }
        });
      }
      return u;
    }
    var BA = 14;
    grupos(G, function (o, w) {
      return Math.abs(o.z - w.z) < 1.3;
    }).forEach(function (g) {
      if (g.length < 12) return;
      var u = lejos(g, g[0]),
        fin = lejos(g, u);
      if (fin.d < 25) return;
      /* cada banda de 14 m recorridos da un punto del eje por cada labor que la atraviesa */
      var ban = {},
        P = [];
      g.forEach(function (o) {
        o.k = Math.floor(o.d / BA);
        o.p = 0;
        (ban[o.k] = ban[o.k] || []).push(o);
      });
      Object.keys(ban)
        .map(Number)
        .sort(function (x, y) {
          return x - y;
        })
        .forEach(function (kk) {
          ban[kk].forEach(function (o) {
            if (o.p) return;
            var c = [o],
              p = { x: 0, y: 0, z: 0, t: 0, n: 0, k: kk, v: {} };
            o.p = p;
            for (var j = 0; j < c.length; j++)
              c[j].v.forEach(function (w) {
                if (!w.p && w.k === kk) {
                  w.p = p;
                  c.push(w);
                }
              });
            c.forEach(function (w) {
              /* peso: columnas llenas de la celda */
              p.x += (w.x + 0.5) * w.n;
              p.y += (w.y + 0.5) * w.n;
              p.z += w.z * w.n;
              p.t += (w.t - w.z) * w.n;
              p.n += w.n;
            });
            P.push(p);
          });
        });
      P.forEach(function (p, j) {
        p.i = j;
        p.x = C.x0 + (p.x / p.n) * Q;
        p.y = C.y0 + (p.y / p.n) * Q;
        p.z /= p.n;
        p.t /= p.n;
        p.w = (p.n * C.h * C.h) / BA;
      });
      g.forEach(function (o) {
        o.v.forEach(function (w) {
          if (w.p !== o.p) {
            o.p.v[w.p.i] = w.p;
            w.p.v[o.p.i] = o.p;
          }
        });
      });
      function gr(p) {
        return Object.keys(p.v).length;
      }
      /* ramales de una sola banda: cámaras y nichos, no labores */
      P.forEach(function (p) {
        if (gr(p) !== 1 || p.n * C.h * C.h > 25) return;
        var q = p.v[Object.keys(p.v)[0]];
        if (gr(q) > 2) {
          delete q.v[p.i];
          p.v = {};
        }
      });
      if (
        !P.some(function (p) {
          return gr(p);
        })
      )
        return;
      /* puntos intermedios de un tramo recto: fuera */
      P.forEach(function (p) {
        var v = Object.keys(p.v).map(function (q) {
          return p.v[q];
        });
        if (v.length !== 2 || v[0].v[v[1].i]) return;
        var a = v[0],
          b = v[1],
          l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z),
          t = l ? ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y) + (p.z - a.z) * (b.z - a.z)) / (l * l) : 0,
          e = Math.hypot(a.x + t * (b.x - a.x) - p.x, a.y + t * (b.y - a.y) - p.y, a.z + t * (b.z - a.z) - p.z);
        if (e > 1.2 || l > 120) return;
        delete a.v[p.i];
        delete b.v[p.i];
        a.v[b.i] = b;
        b.v[a.i] = a;
        p.v = {};
      });
      P.forEach(function (p) {
        if (gr(p)) p.id = pto(p.x, p.y, p.z).id;
      });
      P.forEach(function (p) {
        Object.keys(p.v).forEach(function (q) {
          q = p.v[q];
          if (q.i < p.i) return;
          var l = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z),
            pe = Math.abs(q.z - p.z) / Math.max(1, l);
          ramas.push({
            a: p.id,
            b: q.id,
            L: l,
            w: Math.min(8, Math.max(2.5, med([p.w, q.w]))),
            h: Math.min(8, Math.max(2.5, (p.t + q.t) / 2)),
            tipo: pe >= 0.065 ? 'rampa' : 'galeria'
          });
        });
      });
    });
    /* huecos altos y de poca planta: chimeneas */
    grupos(V, function (o, w) {
      return o.lo < w.hi && w.lo < o.hi;
    }).forEach(function (g) {
      var n = 0,
        lo = 1e9,
        hi = -1e9,
        x = 0,
        y = 0;
      g.forEach(function (o) {
        n += o.n;
        x += (o.x + 0.5) * Q * o.n;
        y += (o.y + 0.5) * Q * o.n;
        lo = Math.min(lo, o.lo);
        hi = Math.max(hi, o.hi);
      });
      var A = n * C.h * C.h;
      if (A < 2 || A > 45 || hi - lo < 12 || hi - lo < 1.8 * Math.sqrt(A)) return;
      x = C.x0 + x / n;
      y = C.y0 + y / n;
      /* ya dibujada en el diseño */
      if (
        net.ramas.some(function (b) {
          if (b.tipo !== 'chimenea') return false;
          var p = N[b.a],
            q = N[b.b];
          return (
            Math.hypot((p.x + q.x) / 2 - x, (p.y + q.y) / 2 - y) < 8 &&
            Math.min(p.z, q.z) < hi &&
            Math.max(p.z, q.z) > lo
          );
        })
      )
        return;
      var d = Math.min(6, Math.max(1, 2 * Math.sqrt(A / Math.PI)));
      ramas.push({ a: pto(x, y, lo).id, b: pto(x, y, hi).id, L: hi - lo, w: d, h: d, tipo: 'chimenea' });
    });
    return { nodos: nodos, ramas: ramas };
  }
  /* une a la red lo que se encontró. Devuelve lo que hay que añadir y los tramos que hay que partir */
  function une(net, T, F) {
    var N = {},
      E = {},
      ata = {},
      nodos = [],
      ramas = [],
      corta = [],
      g = {},
      cab = [],
      num = 0;
    net.nodos.forEach(function (n) {
      N[n.id] = n;
    });
    (T || []).forEach(function (t) {
      (t.r || []).concat(t.r2 || []).forEach(function (r) {
        ata[r] = 1;
      });
    });
    F.nodos.forEach(function (n) {
      E[n.id] = n;
    });
    F.ramas.forEach(function (b) {
      (g[b.a] = g[b.a] || []).push(b);
      (g[b.b] = g[b.b] || []).push(b);
    });
    /* partes conectadas de lo encontrado; una chimenea se une aparte, por sus dos extremos */
    var de = {},
      G = [];
    F.nodos.forEach(function (n) {
      if (de[n.id] || !g[n.id]) return;
      var c = [n.id],
        k = G.length;
      de[n.id] = 1;
      for (var i = 0; i < c.length; i++)
        g[c[i]].forEach(function (b) {
          [b.a, b.b].forEach(function (q) {
            if (!de[q]) {
              de[q] = 1;
              c.push(q);
            }
          });
        });
      G[k] = c;
    });
    /* punto de la red más cercano: {d, b, t} */
    var viva = net.ramas.filter(function (b) {
      return !b.prop;
    });
    function cerca(p, dz, ch) {
      var m = null;
      viva.forEach(function (b) {
        if (ch && b.tipo === 'chimenea') return;
        var a = N[b.a],
          q = N[b.b],
          x = q.x - a.x,
          y = q.y - a.y,
          l = x * x + y * y,
          t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.y - a.y) * y) / l)) : 0,
          h = Math.hypot(a.x + t * x - p.x, a.y + t * y - p.y),
          v = Math.abs(a.z + t * (q.z - a.z) - p.z);
        if (v > dz) return;
        var d = Math.hypot(h, 2 * v);
        if (!m || d < m.d) m = { d: d, h: h, b: b, t: t };
      });
      return m;
    }
    /* una boca da al aire libre: no puede haber otra labor encima */
    function tapado(p) {
      return Object.keys(N).some(function (k) {
        return N[k].z > p.z + 8 && Math.hypot(N[k].x - p.x, N[k].y - p.y) < 100;
      });
    }
    function nudo(m) {
      var b = m.b,
        a = N[b.a],
        q = N[b.b],
        L = +b.L || 1;
      if (m.t * L < 8) return a.id;
      if ((1 - m.t) * L < 8) return q.id;
      if (ata[b.id]) return m.t < 0.5 ? a.id : q.id;
      num++;
      var n = {
          id: 'xu' + num,
          x: a.x + m.t * (q.x - a.x),
          y: a.y + m.t * (q.y - a.y),
          z: a.z + m.t * (q.z - a.z)
        },
        c = Object.assign({}, b, { id: 'xc' + num, a: n.id, L: L * (1 - m.t) });
      N[n.id] = n;
      corta.push({ id: b.id, n: n, r: c.id, L: L * m.t, L2: L * (1 - m.t) });
      b.b = n.id;
      b.L = L * m.t;
      viva.push(c);
      return n.id;
    }
    function lazo(e, m, tipo) {
      var k = nudo(m),
        n = N[k],
        p = E[e];
      ramas.push({
        a: e,
        b: k,
        L: Math.max(1, Math.hypot(n.x - p.x, n.y - p.y, n.z - p.z)),
        w: g[e][0].w,
        h: g[e][0].h,
        tipo: tipo || 'acceso',
        lazo: 1
      });
    }
    net = null;
    viva = viva.map(function (b) {
      return Object.assign({}, b);
    });
    G.map(function (c) {
      return {
        c: c,
        ch: g[c[0]][0].tipo === 'chimenea',
        m: c.reduce(function (s, k) {
          return (
            s +
            g[k].reduce(function (x, b) {
              return x + b.L / 2;
            }, 0)
          );
        }, 0)
      };
    })
      .sort(function (a, b) {
        return a.ch - b.ch || b.m - a.m;
      })
      .forEach(function (x) {
        var L = [],
          pasa = {};
        x.c.forEach(function (e) {
          var m = cerca(E[e], x.ch ? 9 : 4, x.ch);
          if (m && m.h <= (x.ch ? 18 : g[e].length === 1 ? 16 : 7)) L.push({ e: e, m: m, h: m.h });
          else if (m && m.h < 30) pasa[e] = m;
        });
        if (!L.length && !x.ch) {
          /* ninguno toca: el más cercano, si está a menos de 30 m */
          var u = null;
          Object.keys(pasa).forEach(function (e) {
            if (!u || pasa[e].h < u.h) u = { e: e, m: pasa[e], h: pasa[e].h };
          });
          if (u) L = [u];
        }
        /* suelto y corto: no aporta a la red */
        if (!L.length && (x.ch || x.m < 80)) return;
        /* una unión cada 30 m como máximo */
        var ya = [];
        L.sort(function (a, b) {
          return a.h - b.h;
        }).forEach(function (l) {
          var p = E[l.e];
          if (
            !x.ch &&
            ya.some(function (q) {
              return Math.hypot(q.x - p.x, q.y - p.y) < 30;
            })
          )
            return;
          ya.push(p);
          l.si = 1;
          lazo(l.e, cerca(p, x.ch ? 9 : 4, x.ch), x.ch ? 'acceso' : null);
        });
        /* la labor viene subiendo hacia ese extremo y está lejos de donde se une a la mina */
        function sube(n) {
          var p = n,
            v = null,
            m = 0;
          while (p && m < 60) {
            var b = g[p.id].filter(function (y) {
              return y !== v;
            })[0];
            if (!b || (v && g[p.id].length !== 2)) break;
            v = b;
            m += b.L;
            p = E[b.a === p.id ? b.b : b.a];
          }
          return (
            n.z > p.z + 2 &&
            ya.every(function (q) {
              return Math.hypot(q.x - n.x, q.y - n.y) > 30;
            })
          );
        }
        var alto = Math.max.apply(
          null,
          x.c.map(function (e) {
            return E[e].z;
          })
        );
        x.c.forEach(function (e) {
          var n = E[e];
          nodos.push(n);
          N[e] = n;
          /* boca: extremo libre, en lo más alto de una labor larga que sube desde la mina */
          if (!x.ch && x.m >= 80 && g[e].length === 1 && n.z > alto - 25 && ya.length && sube(n) && !tapado(n))
            n.sup = true;
        });
        /* chimenea con la cabeza libre y nada encima: puede ser la que sale a superficie. Lo confirma la persona */
        if (x.ch) {
          var ca = x.c.slice().sort(function (a, b) {
            return E[b].z - E[a].z;
          })[0];
          if (
            !tapado(E[ca]) &&
            !L.some(function (l) {
              return l.si && l.e === ca;
            })
          )
            cab.push({ id: ca, z: E[ca].z, L: x.m, d: g[ca][0].w });
        }
        x.c.forEach(function (e) {
          g[e].forEach(function (b) {
            if (b.ya) return;
            b.ya = 1;
            ramas.push(b);
            /* lo encontrado también sirve de apoyo a lo que venga después */
            viva.push(Object.assign({ id: 'z' + ramas.length }, b));
            ata['z' + ramas.length] = 1;
          });
        });
      });
    ramas.forEach(function (b, i) {
      b.id = 'xr' + (i + 1);
      delete b.ya;
    });
    return {
      nodos: nodos,
      ramas: ramas,
      corta: corta,
      cabezas: cab.sort(function (a, b) {
        return b.L - a.L;
      }),
      m: ramas.reduce(function (s, b) {
        return s + b.L;
      }, 0),
      bocas: nodos.filter(function (n) {
        return n.sup;
      }).length,
      chimeneas: ramas.filter(function (b) {
        return b.tipo === 'chimenea';
      }).length
    };
  }

  /* añade a la red p lo que devolvió une(). Lo añadido lleva «real»: ya está excavado y no es parte del diseño */
  function suma(p, U, pre) {
    pre = pre || '';
    /* los extremos pueden ser nudos nuevos o ya de la red */
    var B = {},
      nue = {},
      c = {},
      nom = { rampa: 'Rampa', galeria: 'Galería', acceso: 'Unión', chimenea: 'Chimenea' };
    function r1(v) {
      return +(+v).toFixed(1);
    }
    function una(k) {
      return nue[k] ? pre + k : k;
    }
    function nodo(n, i) {
      nue[n.id] = 1;
      p.nodos.push({
        id: pre + n.id,
        n: n.sup
          ? 'Boca ' + Math.round(n.z) + (i ? ' ' + String.fromCharCode(65 + i) : '')
          : 'E' + n.id.replace(/\D/g, ''),
        x: r1(n.x),
        y: r1(n.y),
        z: r1(n.z),
        sup: !!n.sup,
        real: 1
      });
    }
    p.ramas.forEach(function (b) {
      B[b.id] = b;
    });
    U.corta.forEach(function (k) {
      /* un tramo se puede partir dos veces: el segundo corte cae sobre un trozo nuevo */
      var b = B[k.id] || B[pre + k.id],
        d = Object.assign({}, b, { id: pre + k.r, a: pre + k.n.id, L: r1(k.L2), n: b.n + ' bis' });
      b.b = pre + k.n.id;
      b.L = r1(k.L);
      B[d.id] = d;
      p.ramas.push(d);
      nodo(k.n);
    });
    var v = {};
    U.nodos.forEach(function (n) {
      var z = Math.round(n.z);
      nodo(n, n.sup ? (v[z] = (v[z] || 0) + 1) - 1 : 0);
    });
    U.ramas.forEach(function (b) {
      var ch = b.tipo === 'chimenea';
      p.ramas.push({
        id: pre + b.id,
        n: nom[b.tipo] + ' existente ' + (c[b.tipo] = (c[b.tipo] || 0) + 1),
        a: una(b.a),
        b: una(b.b),
        forma: ch ? 'circ' : 'arco',
        w: r1(b.w),
        h: r1(b.h),
        L: r1(Math.max(1, b.L)),
        sup: ch ? 'rb' : 'tip',
        tipo: b.tipo,
        av: 1,
        real: 1
      });
    });
    return p;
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
    /* margen amplio: las rampas de acceso salen lejos de la mina */
    var K = columnas({ x0: x0 - 3000.0371, y0: y0 - 3000.0413, paso: (o && o.paso) || (m > 25000 ? 0.4 : 0.25) }),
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
    r.mas = une(net, T, fuera(net, T, C));
    return r;
  }

  root.COMPARA = {
    corre: corre,
    columnas: columnas,
    mide: mide,
    fuera: fuera,
    une: une,
    suma: suma,
    resume: resume,
    estadoT: estadoT
  };
  if (typeof module !== 'undefined') module.exports = root.COMPARA;
})(typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : globalThis);
