/* Structiar · del diseño al plan de mina. Sin interfaz.
   tajos()     bloques de mineral entre cruceros, partidos en paneles, con tonelaje y orden primario o secundario.
   sugiere()   capacidades de partida según el tamaño de la mina (regla de Taylor).
   programa()  qué se excava, extrae y rellena cada mes, respetando accesos, relleno y capacidades.
   ventilar()  por dónde entra y sale el aire, ventiladores, reguladores y chimeneas que faltan.
   frentes()   los tajos y labores de los próximos meses, listos para Planificación.
   Todo es una propuesta calculada sobre la geometría: la persona la revisa y la ajusta. */
(function (root) {
  'use strict';
  var E = root.VENT;
  function n(x, d) {
    x = +x;
    return isFinite(x) && x > 0 ? x : d;
  }
  function red1(x, k) {
    k = Math.pow(10, k || 0);
    return Math.round(x * k) / k;
  }
  /* dos cifras significativas: una capacidad sugerida no tiene más precisión que esa */
  function redondo(x) {
    var k = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, x))) - 1));
    return Math.round(x / k) * k;
  }
  function indice(l) {
    var o = {};
    l.forEach(function (x) {
      o[x.id] = x;
    });
    return o;
  }
  function largo(b, N) {
    if (+b.L > 0) return +b.L;
    var p = N[b.a],
      q = N[b.b];
    return p && q ? Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) : 0;
  }

  /* ---------- tajos ----------
     red: lo que devuelve DISENO.aRed (con tr). o.panel: largo máximo de cada panel; o.pilar: metros que se dejan entre paneles */
  function tajos(D, red, o) {
    o = Object.assign({ panel: 30, pilar: 0 }, o);
    var f = D.familias[0],
      T = [];
    if (!f || !D.tajos.length) return T;
    var g = {},
      B = indice(red.ramas),
      N = indice(red.nodos),
      p0 = Math.min.apply(
        null,
        D.tajos.map(function (t) {
          return t.p;
        })
      );
    red.ramas.forEach(function (b) {
      g[b.a] = (g[b.a] || 0) + 1;
      g[b.b] = (g[b.b] || 0) + 1;
    });
    /* dos cruceros en la misma columna y nivel (uno a cada lado de la galería) llevan letra */
    var par = {};
    D.tajos.forEach(function (t) {
      var k = t.nivel + '|' + Math.round((t.p - p0) / f.paso);
      (par[k] = par[k] || []).push(t);
    });
    Object.keys(par).forEach(function (k) {
      par[k].sort(function (a, b) {
        return a.a - b.a;
      });
    });
    D.tajos.forEach(function (t) {
      var ig = par[t.nivel + '|' + Math.round((t.p - p0) / f.paso)],
        letra = ig.length > 1 ? String.fromCharCode(65 + (ig.indexOf(t) % 26)) : '',
        rs = red.tr[t.id] || [],
        r2 = red.tr[t.sube] || [],
        col = Math.round((t.p - p0) / f.paso) + 1,
        zona = D.niveles[t.nivel] ? D.niveles[t.nivel].n : '',
        lo = null,
        hi = null;
      if (!rs.length || !r2.length || t.L < 8) return;
      /* extremo libre del crucero: por ahí se empieza, retirándose hacia el acceso */
      rs.forEach(function (id) {
        [B[id].a, B[id].b].forEach(function (k) {
          var a = N[k].x * f.ux + N[k].y * f.uy;
          if (!lo || a < lo[0]) lo = [a, k];
          if (!hi || a > hi[0]) hi = [a, k];
        });
      });
      var desdeB = g[hi[1]] <= 1 || g[lo[1]] > 1,
        np = Math.max(1, Math.ceil(t.L / o.panel - 0.15)),
        Lp = (t.L - o.pilar * (np - 1)) / np,
        z = (N[lo[1]].z + N[hi[1]].z) / 2;
      for (var k = 0; k < np; k++) {
        var i = desdeB ? np - 1 - k : k,
          c = t.a + (Lp + o.pilar) * i + Lp / 2;
        T.push({
          id: 't' + (T.length + 1),
          n:
            'T' +
            (zona.replace(/\D/g, '') || Math.round(z)) +
            '-' +
            (col < 10 ? '0' : '') +
            col +
            letra +
            (np > 1 ? '-' + (k + 1) : ''),
          zona: zona,
          col: col,
          k: k + 1,
          s: col % 2 ? 'P' : 'S',
          x: red1(c * f.ux - t.p * f.uy, 1),
          y: red1(c * f.uy + t.p * f.ux, 1),
          z: red1(z, 1),
          az: red1(f.az, 1),
          w: red1(f.paso, 1),
          h: red1(t.h, 1),
          L: red1(Lp, 1),
          r: rs,
          r2: r2
        });
      }
    });
    return T;
  }
  /* o.forma: parte de la caja ancho × alto × largo que se saca de verdad (las esquinas y el arco quedan); o.recup y o.dil en % */
  var DEF = {
    forma: 75,
    recup: 95,
    dil: 10,
    dens: 2.8,
    densEst: 2.7,
    avance: 80,
    prep: 1,
    cura: 1,
    bloque: 4,
    meses: 360
  };
  function toneladas(t, o) {
    o = Object.assign({}, DEF, o);
    var min = (((t.w * t.h * t.L * n(o.forma, 75)) / 100) * n(o.dens, 2.8) * n(o.recup, 95)) / 100,
      dil = Math.min(60, Math.max(0, +o.dil || 0)) / 100;
    return { min: min, est: (min * dil) / (1 - dil), tot: min / (1 - dil), hueco: (t.w * t.h * t.L * o.forma) / 100 };
  }
  /* Taylor: t/día = 0,014 · reservas^0,75, con 350 días al año. El desarrollo se reparte en tres cuartos de la vida */
  function sugiere(net, T, o) {
    var N = indice(net.nodos),
      R = T.reduce(function (s, t) {
        return s + toneladas(t, o).tot;
      }, 0),
      m = net.ramas.reduce(function (s, b) {
        return s + (b.hecho ? 0 : largo(b, N));
      }, 0),
      mes = redondo((0.014 * Math.pow(R, 0.75) * 350) / 12),
      vida = mes ? R / mes : m / 300,
      hueco = T.reduce(function (s, t) {
        return s + toneladas(t, o).hueco;
      }, 0);
    return {
      reservas: R,
      ton: mes,
      dev: Math.max(60, redondo(m / Math.max(6, 0.75 * vida))),
      ritmo: Math.max(500, redondo(Math.min(mes / 2, R / Math.max(1, T.length)))),
      rell: redondo((1.25 * hueco) / Math.max(1, vida)),
      vida: vida
    };
  }

  /* camino más corto desde las bocas (o desde lo ya excavado) a cada nudo; las chimeneas no son acceso */
  function caminos(net, N, semillas) {
    var en = {},
      d = {},
      por = {},
      q = [];
    net.ramas.forEach(function (b) {
      if (b.tipo === 'chimenea' || b.forma === 'circ') return;
      (en[b.a] = en[b.a] || []).push(b);
      (en[b.b] = en[b.b] || []).push(b);
    });
    function pon(k, v) {
      var i = q.length;
      q.push([v, k]);
      while (i > 0) {
        var p = (i - 1) >> 1;
        if (q[p][0] <= q[i][0]) break;
        var t = q[p];
        q[p] = q[i];
        q[i] = t;
        i = p;
      }
    }
    function saca() {
      var r = q[0],
        u = q.pop();
      if (q.length) {
        q[0] = u;
        for (var i = 0; ;) {
          var a = 2 * i + 1,
            m = i;
          if (a < q.length && q[a][0] < q[m][0]) m = a;
          if (a + 1 < q.length && q[a + 1][0] < q[m][0]) m = a + 1;
          if (m === i) break;
          var t = q[m];
          q[m] = q[i];
          q[i] = t;
          i = m;
        }
      }
      return r;
    }
    semillas.forEach(function (k) {
      d[k] = 0;
      pon(k, 0);
    });
    while (q.length) {
      var x = saca(),
        k = x[1];
      if (x[0] > d[k]) continue;
      (en[k] || []).forEach(function (b) {
        var w = b.a === k ? b.b : b.a,
          v = x[0] + (b.hecho ? 0.001 : 1) * largo(b, N);
        if (d[w] == null || v < d[w]) {
          d[w] = v;
          por[w] = b;
          pon(w, v);
        }
      });
    }
    return { d: d, por: por };
  }
  function mediana(v) {
    v = v.slice().sort(function (a, b) {
      return a - b;
    });
    return v[v.length >> 1];
  }

  /* ---------- accesos que faltan ----------
     Partes de la mina a las que no se llega caminando desde una boca. Propone la rampa más corta que las une, a 1 en 7. */
  function accesos(net) {
    var p = {},
      N = indice(net.nodos),
      g = {},
      R = [],
      util = {};
    function de(k) {
      while (p[k] !== k) k = p[k] = p[p[k]];
      return k;
    }
    net.nodos.forEach(function (k) {
      p[k.id] = k.id;
    });
    var V = net.ramas.filter(function (b) {
      return b.tipo !== 'chimenea' && b.forma !== 'circ';
    });
    V.forEach(function (b) {
      p[de(b.a)] = de(b.b);
      if (b.tipo !== 'crucero' && b.tipo !== 'slot') util[b.a] = util[b.b] = 1;
    });
    V.forEach(function (b) {
      var k = de(b.a);
      g[k] = g[k] || { m: 0, sup: false, zonas: {}, nodos: [] };
      g[k].m += largo(b, N);
      if (b.zona) g[k].zonas[b.zona] = (g[k].zonas[b.zona] || 0) + largo(b, N);
    });
    net.nodos.forEach(function (k) {
      var x = g[de(k.id)];
      if (!x) return;
      if (util[k.id]) x.nodos.push(k);
      if (k.sup) x.sup = true;
    });
    var P = Object.keys(g).map(function (k) {
        return g[k];
      }),
      con = P.filter(function (x) {
        return x.sup;
      }),
      sin = P.filter(function (x) {
        return !x.sup && x.m >= 60;
      });
    if (!con.length) return R;
    var ya = [];
    con.forEach(function (x) {
      ya = ya.concat(x.nodos);
    });
    /* lo más cercano que falta por unir, medido como largo de rampa */
    sin.forEach(function (x) {
      x.mejor = null;
    });
    function mira(x, L) {
      x.nodos.forEach(function (a) {
        L.forEach(function (b) {
          var d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z),
            v = Math.max(d, Math.abs(a.z - b.z) * 7.1);
          if (!x.mejor || v < x.mejor[0]) x.mejor = [v, a, b];
        });
      });
    }
    sin.forEach(function (x) {
      mira(x, ya);
    });
    while (sin.length) {
      sin.sort(function (a, b) {
        return (a.mejor ? a.mejor[0] : 1e9) - (b.mejor ? b.mejor[0] : 1e9);
      });
      var x = sin.shift();
      if (!x.mejor) break;
      R.push({
        a: x.mejor[2].id,
        b: x.mejor[1].id,
        L: red1(x.mejor[0], 1),
        m: x.m,
        zonas: Object.keys(x.zonas)
          .sort(function (a, b) {
            return x.zonas[b] - x.zonas[a];
          })
          .slice(0, 6)
      });
      sin.forEach(function (y) {
        mira(y, x.nodos);
      });
    }
    return R;
  }

  /* ---------- programa ----------
     Avanza por cuartos de mes. Reglas: una labor empieza cuando otra llegó a uno de sus extremos (una chimenea, cuando
     llegaron a los dos); un tajo empieza con sus dos cruceros listos, el de abajo relleno y fraguado, el panel anterior
     relleno y, si es secundario, sus vecinos primarios rellenos. Sube desde la base de cada bloque de niveles. */
  function programa(net, T, o) {
    var su = sugiere(net, T, o);
    o = Object.assign({}, DEF, { ton: su.ton, dev: su.dev, ritmo: su.ritmo, rell: su.rell }, limpio(o));
    var K = 4,
      N = indice(net.nodos),
      B = net.ramas.map(function (b) {
        var L = largo(b, N),
          h = b.hecho ? 1 : Math.min(1, Math.max(0, +b.av || 0));
        return {
          b: b,
          L: L,
          falta: h >= 0.98 ? 0 : L * (1 - h),
          ch: b.tipo === 'chimenea' || b.forma === 'circ',
          pr: 1e9,
          ini: null,
          fin: null
        };
      }),
      IB = {},
      en = {},
      lleg = {},
      sem = [];
    B.forEach(function (x) {
      IB[x.b.id] = x;
      [x.b.a, x.b.b].forEach(function (k) {
        (en[k] = en[k] || []).push(x);
      });
      if (!x.falta) {
        x.fin = 0;
        lleg[x.b.a] = lleg[x.b.b] = true;
      }
    });
    net.nodos.forEach(function (k) {
      if (k.sup) lleg[k.id] = true;
    });
    sem = Object.keys(lleg);
    if (!sem.length) return { ok: false, err: 'Marca primero qué bocas salen a superficie' };

    /* niveles con tajos, en bloques: dentro de cada bloque se sube; los bloques van de arriba abajo */
    var zN = {};
    T.forEach(function (t) {
      (zN[t.zona] = zN[t.zona] || []).push(t.z);
    });
    var niv = Object.keys(zN).sort(function (a, b) {
        return mediana(zN[b]) - mediana(zN[a]);
      }),
      ord = {},
      nb = Math.max(1, Math.round(n(o.bloque, 4)));
    niv.forEach(function (z, i) {
      var q = Math.floor(i / nb),
        ult = Math.min(niv.length, (q + 1) * nb) - 1;
      ord[z] = { q: q, i: ult - i };
    });
    var J = T.map(function (t) {
        var w = toneladas(t, o);
        return {
          t: t,
          w: w,
          q: ord[t.zona].q,
          i: ord[t.zona].i,
          falta: w.tot * (1 - Math.min(1, Math.max(0, +t.av || 0))),
          rell: w.hueco,
          est: t.hecho ? 'fin' : 'espera',
          lib: t.hecho ? 0 : null,
          ini: null,
          ext: null,
          fin: t.hecho ? 0 : null,
          dep: []
        };
      }),
      col = {};
    J.sort(function (a, b) {
      return (
        a.q - b.q || a.i - b.i || (a.t.s === 'S') - (b.t.s === 'S') || a.t.k - b.t.k || Math.abs(a.t.col) - b.t.col
      );
    });
    function cruza(a, b) {
      var c = Math.cos((a.az * Math.PI) / 180),
        s = Math.sin((a.az * Math.PI) / 180);
      return Math.abs((a.x - b.x) * c + (a.y - b.y) * s) < (a.L + b.L) / 2 - 2;
    }
    J.forEach(function (j) {
      (col[j.t.col] = col[j.t.col] || []).push(j);
    });
    J.forEach(function (j) {
      var t = j.t;
      [t.col - 1, t.col, t.col + 1].forEach(function (c) {
        (col[c] || []).forEach(function (y) {
          var u = y.t;
          if (y === j) return;
          if (c === t.col) {
            /* panel anterior del mismo bloque, o tajo inmediatamente debajo */
            if (u.zona === t.zona && u.k === t.k - 1 && u.r[0] === t.r[0]) j.dep.push(y);
            else if (y.q === j.q && t.z - u.z > 5 && Math.abs(t.z - u.z - u.h) < 8 && cruza(t, u)) j.dep.push(y);
          } else if (t.s === 'S' && u.zona === t.zona && cruza(t, u)) j.dep.push(y);
        });
      });
    });
    /* prioridad de cada labor: la del primer tajo que la necesita. Lo demás del nivel va justo antes de su primer tajo */
    var C = caminos(net, N, sem),
      sin = [],
      pz = {};
    J.forEach(function (j, i) {
      if (j.est === 'fin') return;
      var mal = false;
      j.t.r.concat(j.t.r2).forEach(function (id) {
        var x = IB[id];
        if (!x) return;
        x.pr = Math.min(x.pr, i);
        [x.b.a, x.b.b].forEach(function (k) {
          if (C.d[k] == null) {
            mal = true;
            return;
          }
          for (var g = 0, b = C.por[k]; b && g < 1e5; g++) {
            var y = IB[b.id];
            if (y.pr <= i) break;
            y.pr = i;
            k = b.a === k ? b.b : b.a;
            b = C.por[k];
          }
        });
        if (x.b.zona && pz[x.b.zona] == null) pz[x.b.zona] = i;
      });
      if (mal) {
        j.est = 'sin';
        sin.push(j.t);
      }
    });
    B.forEach(function (x) {
      if (x.pr < 1e9) return;
      var p = pz[x.b.zona];
      if (p == null)
        [x.b.a, x.b.b].forEach(function (k) {
          (en[k] || []).forEach(function (y) {
            var v = pz[y.b.zona];
            if (v != null) p = p == null ? v : Math.min(p, v);
          });
        });
      x.pr = p == null ? 1e8 : p + 0.5;
    });

    var act = [],
      vis = {},
      M = [],
      vivos = J.filter(function (j) {
        return j.est === 'espera';
      }).length;
    function abre(x) {
      if (vis[x.b.id] || !x.falta) return;
      if (x.ch ? !(lleg[x.b.a] && lleg[x.b.b]) : !(lleg[x.b.a] || lleg[x.b.b])) return;
      vis[x.b.id] = 1;
      act.push(x);
    }
    B.forEach(abre);
    var paso = 0,
      nMax = Math.min(600, n(o.meses, 360)) * K,
      quieto = 0;
    function mes() {
      var m = Math.floor(paso / K);
      while (M.length <= m)
        M.push({ m: 0, tipos: {}, estM: 0, ton: 0, min: 0, rell: 0, fr: 0, taj: 0, tajos: [], ramas: [] });
      return M[m];
    }
    for (; paso < nMax; paso++) {
      var R = mes(),
        cap = o.dev / K,
        hizo = false;
      /* desarrollo */
      act.sort(function (a, b) {
        return a.pr - b.pr;
      });
      var q = act.map(function (x) {
          return [x, 1];
        }),
        nf = 0;
      for (var i = 0; i < q.length && cap > 1e-6; i++) {
        var x = q[i][0],
          v = Math.min(x.falta, (o.avance / K) * q[i][1], cap);
        if (v <= 0) continue;
        hizo = true;
        nf++;
        if (x.ini == null) x.ini = paso / K;
        x.falta -= v;
        cap -= v;
        R.m += v;
        R.tipos[x.b.tipo || 'otro'] = (R.tipos[x.b.tipo || 'otro'] || 0) + v;
        R.estM += v * E.area(x.b) * n(o.densEst, 2.7);
        if (R.ramas.indexOf(x.b.id) < 0) R.ramas.push(x.b.id);
        if (x.falta < 1e-6) {
          x.falta = 0;
          x.fin = (paso + 1) / K;
          var resta = q[i][1] - v / (o.avance / K);
          [x.b.a, x.b.b].forEach(function (k) {
            if (lleg[k]) return;
            lleg[k] = true;
            en[k].forEach(function (y) {
              var a = act.length;
              abre(y);
              if (act.length > a && resta > 0.02) q.push([y, resta]);
            });
          });
        }
      }
      act = act.filter(function (x) {
        return x.falta > 0;
      });
      R.fr = Math.max(R.fr, nf);
      /* tajos */
      var ct = o.ton / K,
        cr = o.rell > 0 ? o.rell / K : Infinity,
        nt = 0,
        f = paso / K;
      J.forEach(function (j) {
        if (j.est === 'rell' && cr > 0) {
          var r = Math.min(j.rell, cr);
          j.rell -= r;
          cr -= r;
          R.rell += r;
          hizo = true;
          if (j.rell < 1e-6) {
            j.est = 'fin';
            j.fin = f + 1 / K;
            j.lib = j.fin + (+o.cura || 0);
            vivos--;
          }
        }
      });
      J.forEach(function (j) {
        if (j.est !== 'espera') return;
        if (
          j.dep.some(function (y) {
            return y.est !== 'sin' && (y.lib == null || y.lib > f + 1e-9);
          })
        ) {
          if (
            j.dep.some(function (y) {
              return y.est === 'fin' && y.lib > f;
            })
          )
            hizo = true;
          return;
        }
        if (
          j.t.r.concat(j.t.r2).some(function (id) {
            var y = IB[id];
            return y && !(y.fin != null && y.fin <= f + 1e-9);
          })
        )
          return;
        /* no se preparan muchos más tajos de los que la extracción puede atender */
        if (
          J.reduce(function (s, y) {
            return s + (y.est === 'prep' || y.est === 'ext' ? o.ritmo : 0);
          }, 0) >=
          1.5 * o.ton + o.ritmo
        )
          return;
        j.est = 'prep';
        j.ini = f;
        j.prep = f + (+o.prep || 0);
        hizo = true;
      });
      J.forEach(function (j) {
        if (j.est === 'prep') {
          hizo = true;
          if (f >= j.prep - 1e-9) j.est = 'ext';
        }
        if (j.est !== 'ext' || ct <= 1e-6) return;
        var v = Math.min(j.falta, o.ritmo / K, ct);
        if (v <= 0) return;
        hizo = true;
        nt++;
        ct -= v;
        j.falta -= v;
        R.ton += v;
        R.min += (v * j.w.min) / j.w.tot;
        if (R.tajos.indexOf(j.t.id) < 0) R.tajos.push(j.t.id);
        if (j.falta < 1e-6) {
          j.falta = 0;
          j.ext = f + 1 / K;
          j.est = 'rell';
        }
      });
      R.taj = Math.max(R.taj, nt);
      if (!act.length && !vivos) break;
      quieto = hizo ? 0 : quieto + 1;
      if (quieto > 2 * K) break;
    }
    while (M.length && !M[M.length - 1].m && !M[M.length - 1].ton && !M[M.length - 1].rell) M.pop();
    var ton = 0,
      m = 0,
      pri = null,
      pico = 0;
    M.forEach(function (x, i) {
      ton += x.ton;
      m += x.m;
      if (pri == null && x.ton > 0) pri = i;
      pico = Math.max(pico, x.ton);
    });
    var prod = M.filter(function (x) {
      return x.ton >= 0.9 * o.ton;
    }).length;
    return {
      ok: true,
      o: o,
      sug: su,
      meses: M,
      tajos: J.map(function (j) {
        return {
          id: j.t.id,
          ini: j.ini,
          ext: j.ext,
          fin: j.fin,
          est: j.est,
          ton: j.w.tot,
          min: j.w.min,
          antes: j.dep
            .filter(function (y) {
              return y.fin != null;
            })
            .sort(function (a, b) {
              return b.fin - a.fin;
            })
            .map(function (y) {
              return y.t.id;
            })
        };
      }),
      ramas: B.filter(function (x) {
        return x.L > 0;
      }).map(function (x) {
        return { id: x.b.id, ini: x.ini, fin: x.fin, falta: x.falta };
      }),
      total: { ton: ton, m: m, primera: pri, pico: pico, plenos: prod, vida: M.length },
      sinAcceso: sin,
      pendientes: J.filter(function (j) {
        return j.est !== 'fin' && j.est !== 'sin';
      }).length
    };
  }
  /* cuántos niveles por bloque: prueba de 3 a 6 y se queda con el que termina antes. Menos niveles por bloque dan más
     frentes a la vez, pero dejan más pisos que minar bajo relleno */
  function mejor(net, T, o) {
    if (o && +o.bloque > 0) return programa(net, T, o);
    var r = null,
      v = [];
    for (var b = 3; b <= 6; b++) {
      var x = programa(net, T, Object.assign({}, o, { bloque: b }));
      if (!x.ok) return x;
      v.push([b, x.total.vida]);
      if (!r || x.total.vida < r.total.vida) r = x;
    }
    r.bloques = v;
    return r;
  }
  function limpio(o) {
    var r = {};
    Object.keys(o || {}).forEach(function (k) {
      if (o[k] != null && o[k] !== '' && (typeof o[k] !== 'number' || isFinite(o[k]))) r[k] = o[k];
    });
    return r;
  }

  /* ---------- para Planificación ----------
     tajos que arrancan y labores que avanzan entre los meses a y b del programa, con los campos que ya usa la app */
  var TF = {
    rampa: 'Rampa',
    galeria: 'Galería',
    acceso: 'Galería',
    crucero: 'Crucero',
    slot: 'Crucero',
    nicho: 'Galería',
    chimenea: 'Chimenea'
  };
  function frentes(net, T, plan, a, b) {
    var B = indice(net.ramas),
      IT = indice(T),
      R = [],
      g = {},
      si = {};
    plan.tajos.forEach(function (x) {
      if (x.ini == null || x.ini >= b || (x.ext != null && x.ext <= a)) return;
      si[x.id] = 1;
    });
    plan.tajos.forEach(function (x) {
      if (!si[x.id]) return;
      var t = IT[x.id],
        c = B[t.r[0]] || { w: 4, h: 4 },
        an = x.antes.filter(function (k) {
          return si[k];
        })[0];
      R.push({
        clave: 'tajo:' + t.n,
        nombre: 'Tajo ' + t.n,
        tipo: 'Tajo',
        ancho: t.w,
        alto: t.h,
        dens: plan.o.dens,
        seq: {
          largo: t.L,
          manteo: 90,
          relleno: 'si',
          dilp: plan.o.dil,
          forma: red1((plan.o.forma * plan.o.recup) / 1e4, 4),
          densEst: plan.o.densEst,
          gw: c.w,
          gh: c.h,
          antes: an ? 'tajo:' + IT[an].n : null
        },
        ton: x.ton,
        ini: x.ini
      });
    });
    /* una sola ficha por labor continua del mismo tipo y nivel: así se nombran los frentes en la guardia */
    plan.meses.slice(a, b).forEach(function (m, i) {
      m.ramas.forEach(function (id) {
        var r = B[id],
          k = (r.tipo || 'galeria') + '|' + (r.zona || '') + '|' + r.w + '|' + r.h;
        if (!g[k]) {
          g[k] = {
            clave: 'labor:' + k,
            nombre: (TF[r.tipo] || 'Galería') + (r.tipo === 'nicho' ? ' (nichos)' : '') + (r.zona ? ' ' + r.zona : ''),
            tipo: TF[r.tipo] || 'Galería',
            ancho: +r.w,
            alto: +(r.forma === 'circ' ? r.w : r.h),
            m: 0,
            ini: a + i,
            ids: {}
          };
          if (r.tipo === 'acceso') g[k].nombre = 'Accesos' + (r.zona ? ' ' + r.zona : '');
          if (r.tipo === 'slot') g[k].nombre = 'Slots' + (r.zona ? ' ' + r.zona : '');
        }
        g[k].ids[id] = 1;
      });
    });
    var N = indice(net.nodos);
    Object.keys(g).forEach(function (k) {
      Object.keys(g[k].ids).forEach(function (id) {
        g[k].m += largo(B[id], N);
      });
      delete g[k].ids;
      R.push(g[k]);
    });
    return R.sort(function (x, y) {
      return x.ini - y.ini;
    });
  }

  root.PLANMINA = {
    DEF: DEF,
    tajos: tajos,
    toneladas: toneladas,
    sugiere: sugiere,
    programa: programa,
    mejor: mejor,
    frentes: frentes,
    accesos: accesos
  };
  if (typeof module !== 'undefined') module.exports = root.PLANMINA;
})(typeof window !== 'undefined' ? window : globalThis);
