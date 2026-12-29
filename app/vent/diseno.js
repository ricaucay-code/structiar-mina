/* Structiar · entender un diseño de mina a partir de sus líneas centrales. Sin interfaz.
   red()        une los ejes en una red: corta en los cruces y cierra huecos pequeños del dibujo.
   reconocer()  deduce qué es cada labor, en qué nivel está y qué método de minado sugiere el conjunto.
   Todo sale de la geometría: es una propuesta que la persona revisa, no un dato de la mina. */
(function (root) {
  'use strict';

  var TIPOS = {
    rampa: 'Rampas',
    galeria: 'Galerías principales',
    acceso: 'Accesos y conexiones',
    crucero: 'Cruceros de tajo',
    slot: 'Slots y cortes de tajo',
    nicho: 'Nichos y estocadas',
    chimenea: 'Chimeneas'
  };
  /* ancho × alto por tamaño de flota; la chimenea es circular y usa solo el diámetro */
  var SECCIONES = {
    grande: {
      n: 'Grande · cargador de 10 a 14 t',
      rampa: [5, 5.5],
      galeria: [5, 5.5],
      acceso: [5, 5],
      crucero: [5, 5],
      slot: [5, 5],
      nicho: [5, 5],
      chimenea: [3, 3]
    },
    mediana: {
      n: 'Mediana · cargador de 4 a 7 t',
      rampa: [4.5, 4.5],
      galeria: [4.5, 4.5],
      acceso: [4, 4],
      crucero: [4, 4],
      slot: [4, 4],
      nicho: [3.5, 3.5],
      chimenea: [2.1, 2.1]
    },
    pequena: {
      n: 'Pequeña · cargador de hasta 3 t',
      rampa: [3.5, 3.5],
      galeria: [3.5, 3.5],
      acceso: [3, 3],
      crucero: [3, 3],
      slot: [3, 3],
      nicho: [2.5, 2.5],
      chimenea: [1.5, 1.5]
    }
  };

  function dist(a, b) {
    return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  }
  function plano(a, b) {
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  }
  function mediana(v) {
    if (!v.length) return 0;
    var s = v.slice().sort(function (a, b) {
      return a - b;
    });
    return s[Math.floor(s.length / 2)];
  }
  function sobre(A, B, u) {
    return [A[0] + u * (B[0] - A[0]), A[1] + u * (B[1] - A[1]), A[2] + u * (B[2] - A[2])];
  }
  /* posición (0 a 1) del punto de A→B más cercano a p */
  function proyecta(p, A, B) {
    var x = B[0] - A[0],
      y = B[1] - A[1],
      z = B[2] - A[2],
      l = x * x + y * y + z * z;
    return l ? Math.max(0, Math.min(1, ((p[0] - A[0]) * x + (p[1] - A[1]) * y + (p[2] - A[2]) * z) / l)) : 0;
  }
  /* conjuntos que se van uniendo */
  function grupos(n) {
    var p = [];
    for (var i = 0; i < n; i++) p.push(i);
    function de(i) {
      while (p[i] !== i) i = p[i] = p[p[i]];
      return i;
    }
    return {
      de: de,
      une: function (a, b) {
        a = de(a);
        b = de(b);
        if (a === b) return false;
        p[b] = a;
        return true;
      }
    };
  }
  /* cuadrícula en planta para buscar vecinos sin comparar todo con todo */
  function cuadricula(lado) {
    var g = {};
    function cada(A, B, m, f) {
      var x1 = Math.floor((Math.min(A[0], B[0]) - m) / lado),
        x2 = Math.floor((Math.max(A[0], B[0]) + m) / lado),
        y1 = Math.floor((Math.min(A[1], B[1]) - m) / lado),
        y2 = Math.floor((Math.max(A[1], B[1]) + m) / lado);
      for (var x = x1; x <= x2; x++) for (var y = y1; y <= y2; y++) f(x + ',' + y);
    }
    return {
      pon: function (A, B, id) {
        cada(A, B, 0, function (k) {
          (g[k] = g[k] || []).push(id);
        });
      },
      cerca: function (A, B, m) {
        var v = {},
          r = [];
        cada(A, B, m, function (k) {
          (g[k] || []).forEach(function (id) {
            if (!v[id]) {
              v[id] = 1;
              r.push(id);
            }
          });
        });
        return r;
      }
    };
  }

  /* ---------- ejes sueltos → red ----------
     o.tol: extremos que son el mismo punto. o.cota: desnivel máximo para que dos ejes que se cruzan en planta
     sean un cruce real. o.puente: hueco máximo que se cierra entre un extremo suelto y otra labor. */
  function red(seg, o) {
    o = Object.assign({ tol: 0.5, cota: 2.5, puente: 6 }, o);
    var N = [],
      celda = {},
      t = o.tol;
    function nodo(p) {
      var c = [Math.floor(p[0] / t), Math.floor(p[1] / t), Math.floor(p[2] / t)];
      for (var i = -1; i < 2; i++)
        for (var j = -1; j < 2; j++)
          for (var k = -1; k < 2; k++) {
            var g = celda[c[0] + i + ',' + (c[1] + j) + ',' + (c[2] + k)] || [];
            for (var w = 0; w < g.length; w++) if (dist(N[g[w]], p) <= t) return g[w];
          }
      N.push(p);
      (celda[c.join()] = celda[c.join()] || []).push(N.length - 1);
      return N.length - 1;
    }
    var S = seg
      .map(function (s) {
        return { a: nodo(s[0]), b: nodo(s[1]), capa: s[2], cortes: [] };
      })
      .filter(function (s) {
        return s.a !== s.b;
      });
    var cruces = corta(S, N, nodo, o),
      T = unicos(trozos(S)),
      huecos = cierra(T, N, o.puente);
    return { N: N, S: T, cruces: cruces, huecos: huecos };
  }
  /* anota en cada segmento dónde lo tocan o cruzan los demás */
  function corta(S, N, nodo, o) {
    var G = cuadricula(20),
      n = 0;
    S.forEach(function (s, i) {
      G.pon(N[s.a], N[s.b], i);
    });
    function toca(s, k) {
      if (k === s.a || k === s.b) return true;
      var u = proyecta(N[k], N[s.a], N[s.b]);
      if (u <= 0 || u >= 1 || dist(N[k], sobre(N[s.a], N[s.b], u)) > o.tol) return false;
      s.cortes.push([u, k]);
      return true;
    }
    S.forEach(function (s, i) {
      G.cerca(N[s.a], N[s.b], o.tol).forEach(function (j) {
        if (j <= i) return;
        var r = S[j],
          junto = [toca(s, r.a), toca(s, r.b), toca(r, s.a), toca(r, s.b)].some(Boolean);
        if (junto) return;
        var A = N[s.a],
          B = N[s.b],
          C = N[r.a],
          D = N[r.b],
          ux = B[0] - A[0],
          uy = B[1] - A[1],
          vx = D[0] - C[0],
          vy = D[1] - C[1],
          det = ux * vy - uy * vx;
        if (Math.abs(det) < 0.05 * Math.hypot(ux, uy) * Math.hypot(vx, vy) || !det) return;
        var u = ((C[0] - A[0]) * vy - (C[1] - A[1]) * vx) / det,
          v = ((C[0] - A[0]) * uy - (C[1] - A[1]) * ux) / det;
        if (u <= 0 || u >= 1 || v <= 0 || v >= 1) return;
        var P = sobre(A, B, u);
        if (Math.abs(P[2] - sobre(C, D, v)[2]) > o.cota) return;
        var k = nodo(P);
        s.cortes.push([u, k]);
        r.cortes.push([v, k]);
        n++;
      });
    });
    return n;
  }
  function trozos(S) {
    var r = [];
    S.forEach(function (s) {
      var a = s.a;
      s.cortes
        .sort(function (x, y) {
          return x[0] - y[0];
        })
        .concat([[1, s.b]])
        .forEach(function (c) {
          if (c[1] !== a) r.push({ a: a, b: c[1], capa: s.capa });
          a = c[1];
        });
    });
    return r;
  }
  function unicos(S) {
    var v = {};
    return S.filter(function (s) {
      var k = Math.min(s.a, s.b) + '-' + Math.max(s.a, s.b);
      if (s.a === s.b || v[k]) return false;
      return (v[k] = true);
    });
  }
  /* une cada trozo suelto con la labor más cercana, de menor a mayor hueco y solo si aún no estaban unidos */
  function cierra(S, N, max) {
    if (!max) return [];
    var U = grupos(N.length),
      grado = {},
      G = cuadricula(20),
      C = [];
    S.forEach(function (s, i) {
      U.une(s.a, s.b);
      grado[s.a] = (grado[s.a] || 0) + 1;
      grado[s.b] = (grado[s.b] || 0) + 1;
      G.pon(N[s.a], N[s.b], i);
    });
    Object.keys(grado).forEach(function (k) {
      k = +k;
      if (grado[k] !== 1) return;
      G.cerca(N[k], N[k], max).forEach(function (i) {
        var s = S[i];
        if (U.de(s.a) === U.de(k)) return;
        var u = proyecta(N[k], N[s.a], N[s.b]),
          d = dist(N[k], sobre(N[s.a], N[s.b], u));
        if (d <= max) C.push({ k: k, i: i, d: d });
      });
    });
    C.sort(function (a, b) {
      return a.d - b.d;
    });
    var parte = {},
      hechos = [];
    C.forEach(function (c) {
      var s = S[c.i];
      if (!U.une(s.a, c.k)) return;
      var u = proyecta(N[c.k], N[s.a], N[s.b]),
        l = dist(N[s.a], N[s.b]),
        m = u * l < 1 ? s.a : (1 - u) * l < 1 ? s.b : N.push(sobre(N[s.a], N[s.b], u)) - 1;
      if (m !== s.a && m !== s.b) (parte[c.i] = parte[c.i] || []).push([u, m]);
      hechos.push({ a: c.k, b: m, capa: s.capa, puente: true });
    });
    Object.keys(parte).forEach(function (i) {
      S[i].cortes = parte[i];
    });
    var T = [];
    S.forEach(function (s) {
      if (s.cortes) T = T.concat(trozos([s]));
      else T.push(s);
    });
    S.length = 0;
    unicos(T.concat(hechos)).forEach(function (s) {
      S.push(s);
    });
    return hechos.map(function (h) {
      return dist(N[h.a], N[h.b]);
    });
  }

  /* ---------- red → labores reconocidas ---------- */
  function reconocer(R) {
    var N = R.N,
      S = R.S;
    S.forEach(function (s) {
      s.L = dist(N[s.a], N[s.b]);
      s.pte = Math.abs(N[s.a][2] - N[s.b][2]) / Math.max(plano(N[s.a], N[s.b]), 1e-6);
      s.cls = s.pte >= 1 ? 'v' : s.pte >= 0.065 ? 'r' : 'h';
    });
    var L = trazos(N, S);
    rampas(L);
    var F = familias(L);
    detalle(L, F);
    var niv = niveles(L, N, S),
      T = tajos(L, niv, F),
      out = { trazos: L, familias: F, niveles: niv, tajos: T, tipos: resumen(L) };
    out.metodo = metodo(out);
    out.partes = partes(N, S);
    return out;
  }
  /* trazo: la labor tal como se excava, que sigue recta a través de los cruces */
  function trazos(N, S) {
    var de = {},
      sig = {};
    S.forEach(function (s, i) {
      (de[s.a] = de[s.a] || []).push(i);
      (de[s.b] = de[s.b] || []).push(i);
    });
    function rumbo(i, k) {
      var s = S[i],
        o = N[s.a === k ? s.b : s.a],
        p = N[k],
        l = dist(o, p);
      return [(o[0] - p[0]) / l, (o[1] - p[1]) / l, (o[2] - p[2]) / l];
    }
    /* un tramo corto con otra pendiente que sus dos vecinos es un detalle del dibujo, no otra labor */
    function vecino(i, k) {
      var r = rumbo(i, k),
        m = null,
        mc = 0.8;
      de[k].forEach(function (j) {
        if (j === i) return;
        var q = rumbo(j, k),
          cs = -(r[0] * q[0] + r[1] * q[1] + r[2] * q[2]);
        if (cs > mc) {
          mc = cs;
          m = S[j].cls;
        }
      });
      return m;
    }
    S.map(function (s, i) {
      var v = s.L < 12 ? vecino(i, s.a) : null;
      return v && v === vecino(i, s.b) ? v : s.cls;
    }).forEach(function (c, i) {
      S[i].cls = c;
    });
    Object.keys(de).forEach(function (k) {
      k = +k;
      var g = de[k],
        c = [];
      for (var i = 0; i < g.length; i++)
        for (var j = i + 1; j < g.length; j++) {
          var a = rumbo(g[i], k),
            b = rumbo(g[j], k),
            cs = -(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]),
            distinta = S[g[i]].cls !== S[g[j]].cls;
          if (cs > (g.length === 2 ? 0.8 : 0.94) && !distinta) c.push([cs, g[i], g[j]]);
        }
      c.sort(function (x, y) {
        return y[0] - x[0];
      });
      var u = {};
      c.forEach(function (x) {
        if (u[x[1]] || u[x[2]]) return;
        u[x[1]] = u[x[2]] = 1;
        sig[x[1] + '|' + k] = x[2];
        sig[x[2] + '|' + k] = x[1];
      });
    });
    var visto = {},
      L = [];
    S.forEach(function (s, i0) {
      if (visto[i0]) return;
      var pts = [s.a, s.b],
        ss = [i0];
      visto[i0] = 1;
      [1, 0].forEach(function (fin) {
        for (;;) {
          var k = fin ? pts[pts.length - 1] : pts[0],
            i = sig[(fin ? ss[ss.length - 1] : ss[0]) + '|' + k];
          if (i == null || visto[i]) return;
          visto[i] = 1;
          var o = S[i].a === k ? S[i].b : S[i].a;
          if (fin) {
            pts.push(o);
            ss.push(i);
          } else {
            pts.unshift(o);
            ss.unshift(i);
          }
        }
      });
      L.push(mide({ id: L.length, pts: pts, seg: ss }, N, S, de));
    });
    L.forEach(function (l) {
      l.seg.forEach(function (i) {
        S[i].trazo = l.id;
      });
    });
    L.forEach(function (l) {
      var v = {};
      l.pts.forEach(function (k) {
        de[k].forEach(function (i) {
          if (S[i].trazo !== l.id) v[S[i].trazo] = 1;
        });
      });
      l.toca = Object.keys(v).map(Number);
    });
    return L;
  }
  function mide(l, N, S, de) {
    var A = N[l.pts[0]],
      B = N[l.pts[l.pts.length - 1]],
      h = 0;
    l.L = 0;
    l.seg.forEach(function (i) {
      l.L += S[i].L;
      h += plano(N[S[i].a], N[S[i].b]);
    });
    l.A = A;
    l.B = B;
    l.dz = Math.abs(A[2] - B[2]);
    l.pte = l.dz / Math.max(h, 1e-6);
    l.recto = plano(A, B) / Math.max(h, 1e-6);
    l.az = ((Math.atan2(B[1] - A[1], B[0] - A[0]) * 180) / Math.PI + 360) % 180;
    l.sueltos = [l.pts[0], l.pts[l.pts.length - 1]].filter(function (k) {
      return de[k].length === 1;
    }).length;
    l.z =
      l.pts.reduce(function (s, k) {
        return s + N[k][2];
      }, 0) / l.pts.length;
    return l;
  }
  function rampas(L) {
    L.forEach(function (l) {
      if (l.pte >= 1) l.t = 'chimenea';
      else if (l.pte >= 0.065 && l.L >= 25) l.t = 'rampa';
    });
    function sigueRampa(l, k) {
      return l.toca.some(function (i) {
        var r = L[i];
        return r.t === 'rampa' && (r.pts[0] === k || r.pts[r.pts.length - 1] === k);
      });
    }
    /* un tramo corto que continúa una rampa es de la rampa si también baja, o si es un descanso entre dos */
    for (var hubo = true; hubo;) {
      hubo = false;
      L.forEach(function (l) {
        if (l.t || l.L > 60) return;
        var a = sigueRampa(l, l.pts[0]),
          b = sigueRampa(l, l.pts[l.pts.length - 1]);
        if ((a && b) || ((a || b) && l.pte >= 0.065)) {
          l.t = 'rampa';
          hubo = true;
        }
      });
    }
  }
  function giro(a, b) {
    var d = Math.abs(a - b) % 180;
    return Math.min(d, 180 - d);
  }
  /* familia: labores rectas, paralelas y separadas a intervalos parecidos; así se dibujan los cruceros de tajo */
  function familias(L) {
    var c = L.filter(function (l) {
        return !l.t && l.L >= 15 && l.L <= 250 && l.recto > 0.97;
      }),
      F = [];
    var hist = {};
    c.forEach(function (l) {
      for (var d = -3; d <= 3; d++) {
        var k = (Math.round(l.az) + d + 180) % 180;
        hist[k] = (hist[k] || 0) + l.L;
      }
    });
    for (var v = 0; v < 2; v++) {
      var az = -1;
      Object.keys(hist).forEach(function (k) {
        if (
          (az < 0 || hist[k] > hist[az]) &&
          F.every(function (f) {
            return giro(f.az, +k) > 30;
          })
        )
          az = +k;
      });
      if (az < 0) break;
      /* el histograma va por grados enteros; el rumbo de la familia es la media de sus labores */
      var cu = c.filter(function (l) {
          return giro(l.az, az) <= 4;
        }),
        sx = 0,
        sy = 0;
      cu.forEach(function (l) {
        var d = ((l.az - az + 270) % 180) - 90;
        sx += l.L;
        sy += l.L * d;
      });
      az = (az + (sx ? sy / sx : 0) + 180) % 180;
      var f = familia(
        cu.filter(function (l) {
          return giro(l.az, az) <= 4;
        }),
        az
      );
      if (f.m.length < 5) {
        if (v) break;
      }
      F.push(f);
    }
    F = F.filter(function (f) {
      return f.m.length >= 5;
    });
    if (F[1]) F[1].malla = enMalla(F[0], F[1]);
    return F;
  }
  function familia(c, az) {
    var r = (az * Math.PI) / 180,
      ux = Math.cos(r),
      uy = Math.sin(r);
    c = c.map(function (l) {
      var a = l.A[0] * ux + l.A[1] * uy,
        b = l.B[0] * ux + l.B[1] * uy;
      return {
        l: l,
        z: (l.A[2] + l.B[2]) / 2,
        p: (-(l.A[0] + l.B[0]) * uy + (l.A[1] + l.B[1]) * ux) / 2,
        a: Math.min(a, b),
        b: Math.max(a, b)
      };
    });
    c.sort(function (x, y) {
      return x.p - y.p;
    });
    var d = [];
    c.forEach(function (x, i) {
      x.v = [];
      for (var j = i + 1; j < c.length && c[j].p - x.p <= 40; j++) {
        var y = c[j],
          s = y.p - x.p;
        if (s < 6 || Math.abs(y.z - x.z) > 6) continue;
        if (Math.min(x.b, y.b) - Math.max(x.a, y.a) < 0.4 * Math.min(x.b - x.a, y.b - y.a)) continue;
        x.v.push([s, y]);
        d.push(s);
        break;
      }
    });
    /* separación más repetida, con ventana de ±1,5 m */
    var paso = 0,
      mejor = 0;
    d.forEach(function (s) {
      var n = d.filter(function (q) {
        return Math.abs(q - s) <= 1.5;
      });
      if (n.length > mejor) {
        mejor = n.length;
        paso = mediana(n);
      }
    });
    var m = {};
    c.forEach(function (x) {
      x.v.forEach(function (v) {
        if (Math.abs(v[0] - paso) <= Math.max(2, 0.25 * paso) || Math.abs(v[0] - 2 * paso) <= 2) {
          m[x.l.id] = x;
          m[v[1].l.id] = v[1];
        }
      });
    });
    return {
      az: az,
      ux: ux,
      uy: uy,
      paso: paso,
      regular: d.length ? mejor / d.length : 0,
      m: Object.keys(m).map(function (k) {
        return m[k];
      })
    };
  }
  /* hay malla (cámaras y pilares) si la segunda familia atraviesa a la primera; los slots solo cortan un crucero */
  function enMalla(f, g) {
    var es = {};
    f.m.forEach(function (x) {
      es[x.l.id] = 1;
    });
    g.m = g.m.filter(function (x) {
      return (
        x.l.toca.filter(function (i) {
          return es[i];
        }).length >= 3
      );
    });
    return g.m.length >= 0.5 * f.m.length;
  }
  function detalle(L, F) {
    if (F[0])
      F[0].m.forEach(function (x) {
        x.l.t = 'crucero';
      });
    /* la segunda familia solo son tajos si forma malla con la primera (cámaras y pilares) */
    if (F[1] && F[1].malla)
      F[1].m.forEach(function (x) {
        x.l.t = 'crucero';
      });
    L.forEach(function (l) {
      if (l.t) return;
      var cr = l.toca.filter(function (i) {
        return L[i].t === 'crucero' && giro(L[i].az, l.az) > 60;
      });
      if (l.L <= 30 && l.sueltos && cr.length === 1 && l.recto > 0.97) l.t = 'slot';
      else if (l.L <= 30 && l.sueltos) l.t = 'nicho';
      else if (l.L >= 80) l.t = 'galeria';
      else l.t = 'acceso';
    });
  }
  /* nivel: labores llanas cercanas en planta y a la misma cota local, aunque el nivel tenga pendiente de drenaje */
  function niveles(L, N, S) {
    var H = L.filter(function (l) {
        return l.t !== 'rampa' && l.t !== 'chimenea';
      }),
      U = grupos(L.length),
      G = cuadricula(40);
    H.forEach(function (l) {
      l.toca.forEach(function (i) {
        if (L[i].t !== 'rampa' && L[i].t !== 'chimenea') U.une(l.id, i);
      });
    });
    var Z = [];
    H.forEach(function (l) {
      l.seg.forEach(function (i) {
        Z.push([l.id, N[S[i].a], N[S[i].b]]);
        G.pon(N[S[i].a], N[S[i].b], Z.length - 1);
      });
    });
    Z.forEach(function (z) {
      G.cerca(z[1], z[2], 30).forEach(function (j) {
        var y = Z[j];
        if (U.de(y[0]) === U.de(z[0])) return;
        var u = proyecta(z[1], y[1], y[2]),
          p = sobre(y[1], y[2], u);
        if (plano(p, z[1]) < 45 && Math.abs(p[2] - z[1][2]) < 3) U.une(z[0], y[0]);
      });
    });
    var g = {};
    H.forEach(function (l) {
      (g[U.de(l.id)] = g[U.de(l.id)] || []).push(l);
    });
    return Object.keys(g)
      .map(function (k) {
        var m = 0,
          s = 0;
        g[k].forEach(function (l) {
          m += l.L;
          s += l.L * l.z;
        });
        return { z: s / m, m: m, l: g[k] };
      })
      .filter(function (n) {
        return n.m >= 150;
      })
      .sort(function (a, b) {
        return b.z - a.z;
      })
      .map(function (n, i) {
        n.n = 'Nivel ' + Math.round(n.z);
        n.l.forEach(function (l) {
          l.nivel = i;
        });
        n.cruceros = n.l.filter(function (l) {
          return l.t === 'crucero';
        }).length;
        return n;
      });
  }
  /* tajo: bloque entre un crucero y el que tiene encima, uno o más metros de la misma vertical */
  function tajos(L, niv, F) {
    var f = F[0],
      T = [];
    if (!f || (F[1] && F[1].malla)) return T;
    f.m.forEach(function (x) {
      var arriba = null;
      f.m.forEach(function (y) {
        var h = y.z - x.z;
        if (h < 10 || h > 60 || Math.abs(y.p - x.p) > 0.3 * f.paso) return;
        if (Math.min(x.b, y.b) - Math.max(x.a, y.a) < 10) return;
        if (!arriba || h < arriba.z - x.z) arriba = y;
      });
      if (!arriba) return;
      var s = x.l.toca
        .filter(function (i) {
          return L[i].t === 'slot';
        })
        .map(function (i) {
          var l = L[i];
          return ((l.A[0] + l.B[0]) * f.ux + (l.A[1] + l.B[1]) * f.uy) / 2;
        });
      var a = Math.max(x.a, arriba.a),
        b = Math.min(x.b, arriba.b),
        conSlots = s.length >= 2 && Math.max.apply(0, s) - Math.min.apply(0, s) >= 10;
      if (conSlots) {
        a = Math.min.apply(0, s);
        b = Math.max.apply(0, s);
      }
      T.push({
        id: x.l.id,
        sube: arriba.l.id,
        nivel: x.l.nivel,
        p: x.p,
        a: a,
        b: b,
        L: b - a,
        h: arriba.z - x.z,
        w: f.paso,
        slots: conSlots
      });
    });
    return T;
  }
  function resumen(L) {
    var r = {};
    Object.keys(TIPOS).forEach(function (t) {
      r[t] = { n: 0, m: 0 };
    });
    L.forEach(function (l) {
      r[l.t].n++;
      r[l.t].m += l.L;
    });
    return r;
  }
  function metodo(o) {
    var f = o.familias[0],
      g = o.familias[1],
      T = o.tajos;
    if (!f)
      return {
        id: '',
        n: 'Sin patrón de tajeo reconocible',
        por: ['No hay labores paralelas y repetidas a intervalos iguales']
      };
    var paso = Math.round(f.paso * 10) / 10,
      base = f.m.length + ' labores paralelas cada ' + String(paso).replace('.', ',') + ' m';
    if (g && g.malla)
      return {
        id: 'cp',
        n: 'Cámaras y pilares',
        paso: paso,
        por: [base, 'Otra familia de ' + g.m.length + ' labores las cruza y forma una malla']
      };
    var h = mediana(
        T.map(function (t) {
          return t.h;
        })
      ),
      apila = T.length / f.m.length;
    if (apila >= 0.4 && h >= 12)
      return {
        id: 'sls',
        n: 'Tajeo por subniveles transversal (taladros largos)',
        paso: paso,
        h: h,
        por: [
          base,
          'El ' +
            Math.round(apila * 100) +
            ' % tiene otro crucero en la misma vertical, ' +
            String(Math.round(h * 10) / 10).replace('.', ',') +
            ' m más arriba'
        ]
      };
    return { id: 'par', n: 'Labores paralelas en un solo nivel: método por confirmar', paso: paso, por: [base] };
  }
  /* trozos de red que no llegan a conectarse, de mayor a menor */
  function partes(N, S) {
    var U = grupos(N.length),
      g = {};
    S.forEach(function (s) {
      U.une(s.a, s.b);
    });
    S.forEach(function (s) {
      var k = U.de(s.a);
      g[k] = (g[k] || 0) + s.L;
      s.parte = k;
    });
    return Object.keys(g)
      .map(function (k) {
        return { k: +k, m: g[k] };
      })
      .sort(function (a, b) {
        return b.m - a.m;
      });
  }

  /* extremos libres de rampas y galerías largas: los únicos que podrían salir a superficie. Una boca da al aire libre: la
     labor sube (o va a nivel) hacia ella y no tiene otra encima. El extremo bajo de una rampa es un frente en avance, no
     una boca. Primero los más altos y alejados. */
  function bocas(R, D) {
    var N = R.N,
      g = {},
      c = [0, 0],
      m = 0;
    R.S.forEach(function (s) {
      g[s.a] = (g[s.a] || 0) + 1;
      g[s.b] = (g[s.b] || 0) + 1;
      c[0] += N[s.a][0] * s.L;
      c[1] += N[s.a][1] * s.L;
      m += s.L;
    });
    c = [c[0] / m, c[1] / m];
    /* metros de labor continua desde el extremo k, aunque cambie de pendiente por el camino */
    function continua(l, k, van) {
      var fin = l.pts[0] === k ? l.pts[l.pts.length - 1] : l.pts[0],
        m = van + l.L,
        s = null;
      if (m >= 80 || g[fin] !== 2) return m;
      l.toca.forEach(function (i) {
        var o = D.trazos[i];
        if (o.pts[0] === fin || o.pts[o.pts.length - 1] === fin) s = o;
      });
      return s && s !== l && s.t !== 'chimenea' ? continua(s, fin, m) : m;
    }
    /* cota de la labor unos 60 m antes de llegar al extremo k */
    function antes(l, k) {
      var p = l.pts[0] === k ? l.pts : l.pts.slice().reverse(),
        m = 0,
        i = 1;
      for (; i < p.length - 1 && m < 60; i++) m += dist(N[p[i - 1]], N[p[i]]);
      return N[p[Math.min(i, p.length - 1)]][2];
    }
    function tapado(k, rad) {
      return N.some(function (p, i) {
        return g[i] && p[2] > N[k][2] + 8 && plano(p, N[k]) < rad;
      });
    }
    var r = [];
    D.trazos.forEach(function (l) {
      if (l.t === 'crucero' || l.t === 'slot' || l.t === 'chimenea') return;
      [l.pts[0], l.pts[l.pts.length - 1]].forEach(function (k) {
        if (g[k] !== 1 || continua(l, k, 0) < 80) return;
        var ra = l.pte >= 0.065;
        if (N[k][2] < antes(l, k) - 1.5 || tapado(k, ra ? 100 : 40)) return;
        r.push({ nodo: k, z: N[k][2], lejos: plano(N[k], c), t: l.pte >= 0.065 ? 'rampa' : 'galeria', L: l.L });
      });
    });
    return r.sort(function (a, b) {
      return b.lejos + 2 * b.z - (a.lejos + 2 * a.z);
    });
  }

  /* labores de un tipo descartado que son el único paso entre dos partes de la mina: esas se conservan */
  function conectores(R, D, sin) {
    var U = grupos(R.N.length),
      m = {},
      deja = {},
      T = {};
    R.S.forEach(function (s) {
      if (sin[D.trazos[s.trazo].t]) (T[s.trazo] = T[s.trazo] || []).push(s);
      else U.une(s.a, s.b);
    });
    R.S.forEach(function (s) {
      if (sin[D.trazos[s.trazo].t]) return;
      var k = U.de(s.a);
      m[k] = (m[k] || 0) + s.L;
    });
    Object.keys(T).forEach(function (t) {
      var g = {},
        M = 0;
      T[t].forEach(function (s) {
        [s.a, s.b].forEach(function (k) {
          var c = U.de(k);
          if (m[c] >= 50) g[c] = m[c];
        });
      });
      var ks = Object.keys(g);
      if (ks.length < 2) return;
      deja[t] = 1;
      ks.forEach(function (k) {
        M += g[k];
      });
      T[t].forEach(function (s) {
        U.une(s.a, s.b);
      });
      ks.forEach(function (k) {
        U.une(+ks[0], +k);
      });
      m[U.de(+ks[0])] = M;
    });
    return deja;
  }

  /* ---------- labores reconocidas → red de la app ----------
     o.sec: secciones por tipo; o.sin: tipos que no se cargan; o.bocas: nodos en superficie. Funde los puntos intermedios
     casi rectos y conserva las curvas. */
  function aRed(R, D, o) {
    o = Object.assign({ sec: SECCIONES.mediana, sin: {}, bocas: [] }, o);
    var N = R.N,
      deja = conectores(R, D, o.sin),
      S = R.S.filter(function (s) {
        return !o.sin[D.trazos[s.trazo].t] || deja[s.trazo];
      }).map(function (s) {
        return { a: s.a, b: s.b, L: s.L, l: D.trazos[s.trazo], u: s.puente };
      }),
      de = {},
      fijo = {};
    o.bocas.forEach(function (k) {
      fijo[k] = 1;
    });
    S.forEach(function (s) {
      (de[s.a] = de[s.a] || []).push(s);
      (de[s.b] = de[s.b] || []).push(s);
    });
    Object.keys(de).forEach(function (k) {
      k = +k;
      var g = de[k];
      if (fijo[k] || g.length !== 2 || g[0] === g[1] || g[0].l.t !== g[1].l.t || g[0].l.nivel !== g[1].l.nivel) return;
      var x = g[0],
        y = g[1],
        p = x.a === k ? x.b : x.a,
        q = y.a === k ? y.b : y.a;
      if (p === q || dist(N[p], N[q]) < 0.985 * (x.L + y.L)) return;
      x.a = p;
      x.b = q;
      x.L += y.L;
      x.u = x.u || y.u;
      y.fuera = 1;
      de[q] = de[q].map(function (w) {
        return w === y ? x : w;
      });
    });
    var id = {},
      tr = {},
      nodos = [],
      n = {},
      nom = {
        rampa: 'Rampa',
        galeria: 'Galería',
        acceso: 'Acceso',
        crucero: 'Crucero',
        slot: 'Slot',
        nicho: 'Nicho',
        chimenea: 'Chimenea'
      };
    /* dos bocas a la misma cota: la segunda lleva una letra */
    var vis = {};
    function boca(k) {
      var z = Math.round(N[k][2]);
      vis[z] = (vis[z] || 0) + 1;
      return 'Boca ' + z + (vis[z] > 1 ? ' ' + String.fromCharCode(64 + vis[z]) : '');
    }
    function nodo(k) {
      if (!id[k]) {
        id[k] = 'n' + (nodos.length + 1);
        nodos.push({
          id: id[k],
          n: fijo[k] ? boca(k) : 'N' + (nodos.length + 1),
          x: +N[k][0].toFixed(1),
          y: +N[k][1].toFixed(1),
          z: +N[k][2].toFixed(1),
          sup: !!fijo[k]
        });
      }
      return id[k];
    }
    var ramas = S.filter(function (s) {
      return !s.fuera;
    }).map(function (s, i) {
      var t = s.l.t,
        c = o.sec[t],
        b = {
          id: 'r' + (i + 1),
          n: nom[t] + ' ' + (n[t] = (n[t] || 0) + 1),
          a: nodo(s.a),
          b: nodo(s.b),
          forma: t === 'chimenea' ? 'circ' : 'arco',
          w: c[0],
          h: c[1],
          L: +Math.max(s.L, 0.1).toFixed(1),
          sup: t === 'chimenea' ? 'rb' : 'tip',
          tipo: t
        };
      if (s.l.nivel != null) b.zona = D.niveles[s.l.nivel].n;
      (tr[s.l.id] = tr[s.l.id] || []).push(b.id);
      return b;
    });
    /* tr: tramos en que quedó cada labor del dibujo */
    return { nodos: nodos, ramas: ramas, tr: tr };
  }

  /* metros de cada tramo que ya excavó otra labor en el cruce: la que llega entra media sección en la que pasa.
     Sin este descuento, metros × sección infla el volumen. */
  function solapes(nodos, ramas) {
    var P = {},
      en = {},
      r = {};
    nodos.forEach(function (n) {
      P[n.id] = [+n.x || 0, +n.y || 0, +n.z || 0];
    });
    ramas.forEach(function (b) {
      r[b.id] = 0;
      [b.a, b.b].forEach(function (k) {
        (en[k] = en[k] || []).push(b);
      });
    });
    Object.keys(en).forEach(function (k) {
      var g = en[k];
      if (g.length < 3) return;
      var u = g.map(function (b) {
          var o = P[b.a === k ? b.b : b.a],
            l = dist(o, P[k]) || 1;
          return [(o[0] - P[k][0]) / l, (o[1] - P[k][1]) / l, (o[2] - P[k][2]) / l];
        }),
        mejor = [-2];
      /* pasa de largo la pareja más alineada y, a igualdad, la más ancha */
      for (var i = 0; i < g.length; i++)
        for (var j = i + 1; j < g.length; j++) {
          var c = -coseno(u[i], u[j]) + 0.01 * Math.min(+g[i].w || 0, +g[j].w || 0);
          if (c > mejor[0]) mejor = [c, i, j];
        }
      var pasa = u[mejor[1]],
        w = Math.max(+g[mejor[1]].w || 0, +g[mejor[2]].w || 0) / 2;
      g.forEach(function (b, i) {
        if (i === mejor[1] || i === mejor[2]) return;
        var cs = coseno(u[i], pasa);
        r[b.id] += w / Math.max(0.5, Math.sqrt(Math.max(0, 1 - cs * cs)));
      });
    });
    return r;
  }
  function coseno(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  }

  /* todo en una llamada, para el hilo de cálculo */
  function leer(txt) {
    var R = red(root.VENT.segmentosDXF(txt));
    if (!R.S.length) return null;
    var D = reconocer(R);
    return { R: R, D: D, bocas: bocas(R, D) };
  }

  root.DISENO = {
    TIPOS: TIPOS,
    SECCIONES: SECCIONES,
    red: red,
    reconocer: reconocer,
    bocas: bocas,
    aRed: aRed,
    solapes: solapes,
    leer: leer
  };
  if (typeof module !== 'undefined') module.exports = root.DISENO;
})(typeof window !== 'undefined' ? window : globalThis);
