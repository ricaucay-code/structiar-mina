/* Structiar · la mina en el tiempo: qué labor existe, cuál produce y cuál ya está rellena en cada mes. Sin interfaz.
   Campos opcionales. Tramo: ini y fin ('AAAA-MM', abre y se rellena o cierra) y zona. Labor: ini y fin; et: 'diseno' = frente que solo cuenta sin fecha; otro valor ('real', 'inferido') = solo cuenta al elegir fecha.
   Sin fecha elegida todo se comporta como siempre: el diseño completo a la vez. */
(function (root) {
  'use strict';
  var RE = /^\d{4}-(0[1-9]|1[0-2])$/,
    MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function num(f) {
    return RE.test(f || '') ? +f.slice(0, 4) * 12 + +f.slice(5) - 1 : null;
  }
  function fecha(n) {
    return Math.floor(n / 12) + '-' + ('0' + ((n % 12) + 1)).slice(-2);
  }
  function texto(f) {
    return RE.test(f || '') ? MES[+f.slice(5) - 1] + ' ' + f.slice(0, 4) : '';
  }
  function abierto(o, f) {
    return !f || (!(RE.test(o.ini || '') && o.ini > f) && !(RE.test(o.fin || '') && o.fin <= f));
  }
  /* un frente trabaja si está activo, le toca por fecha y su tramo está abierto */
  function existe(l, f) {
    return f ? l.et !== 'diseno' && abierto(l, f) : !l.et || l.et === 'diseno';
  }
  function trabaja(l, b, f) {
    return l.act !== false && existe(l, f) && (!f || !b || abierto(b, f));
  }
  /* meses que cubre el modelo, o null si nada tiene fecha */
  function rango(P, C) {
    var a = 1 / 0,
      b = -1 / 0;
    function v(f) {
      var n = num(f);
      if (n != null) {
        a = Math.min(a, n);
        b = Math.max(b, n);
      }
    }
    P.ramas.forEach(function (r) {
      v(r.ini);
      v(r.fin);
    });
    P.labores.forEach(function (l) {
      v(l.ini);
      v(l.fin);
    });
    if (C) {
      a = Math.min(a, C.m0 + C.min);
      b = Math.max(b, C.m0 + C.max);
    }
    return a <= b ? [a, b] : null;
  }
  /* etapa de un tramo: plan → avance (3 meses) → abierto o producción → fraguado → relleno */
  var EST = {
    plan: ['Planificado', '#33475A'],
    avance: ['En avance', '#F08A3C'],
    prod: ['En producción', '#E9C46A'],
    abierto: ['Abierto', '#4FA3C7'],
    fragua: ['Relleno fraguando', '#A58BD6'],
    relleno: ['Relleno y cerrado', '#6C5B7F'],
    fijo: ['Obra permanente', '#9FB4C1']
  };
  function estado(b, f, frente, cura) {
    if (!f) return 'fijo';
    var t = num(f),
      i = num(b.ini),
      c = num(b.fin);
    if (i != null && i > t) return 'plan';
    if (c != null && c <= t) return (t - c) * 30 < (cura == null ? 28 : +cura) ? 'fragua' : 'relleno';
    if (frente) return 'prod';
    if (i == null) return 'fijo';
    return t - i < 3 ? 'avance' : 'abierto';
  }
  /* tabla de fechas en planta: [largo,valor,…] → una celda = 4 bytes (apertura, relleno, zona, 0). Valor = mes desde m0 + 1; 0 = fuera */
  function abreCampo(o) {
    if (!o || typeof o !== 'object') return null;
    var w = o.w | 0,
      h = o.h | 0,
      d = +o.d,
      m0 = num(o.m0),
      n = w * h;
    if (!(w > 0 && h > 0 && n <= 4e6 && d > 0 && d <= 100 && m0 != null && isFinite(o.x) && isFinite(o.y))) return null;
    var D = new Uint8Array(n * 4),
      mn = 255,
      mx = 0;
    function pon(a, k) {
      if (!Array.isArray(a)) return k === 2;
      var p = 0;
      for (var i = 0; i + 1 < a.length; i += 2) {
        var l = a[i] | 0,
          v = a[i + 1] | 0;
        if (l < 0 || v < 0 || v > 255 || p + l > n) return false;
        if (v) {
          if (k < 2) {
            mn = Math.min(mn, v);
            mx = Math.max(mx, v);
          }
          for (var j = p; j < p + l; j++) D[j * 4 + k] = v;
        }
        p += l;
      }
      return true;
    }
    if (!pon(o.a, 0) || !pon(o.c, 1) || !pon(o.z, 2) || !mx) return null;
    return {
      x: +o.x,
      y: +o.y,
      d: d,
      w: w,
      h: h,
      m0: m0,
      min: mn - 1,
      max: mx - 1,
      datos: D,
      zonas: (Array.isArray(o.zonas) ? o.zonas : []).slice(0, 254).map(function (z) {
        return String(z).slice(0, 60);
      }),
      src: o
    };
  }
  /* sin tabla: se arma con las fechas de los tramos; cada celda toma el tramo más cercano a menos de 16 m */
  function campoDe(P, K) {
    var N = {},
      R = [],
      r = rango(P);
    if (!r) return null;
    P.nodos.forEach(function (n) {
      N[n.id] = n;
    });
    P.ramas.forEach(function (b) {
      if (N[b.a] && N[b.b]) R.push(b);
    });
    var zs = [];
    R.forEach(function (b) {
      if (b.zona && zs.indexOf(b.zona) < 0) zs.push(b.zona);
    });
    var d = Math.max(4, Math.max(K[3] - K[0], K[4] - K[1]) / 700),
      w = Math.ceil((K[3] - K[0]) / d) + 4,
      h = Math.ceil((K[4] - K[1]) / d) + 4,
      x0 = K[0] - 2 * d,
      y0 = K[1] - 2 * d,
      D = new Uint8Array(w * h * 4),
      Q = new Float32Array(w * h).fill(1e9),
      m0 = Math.max(r[0] - 1, r[1] - 253),
      RA = Math.max(16, 2.5 * d);
    function cod(f) {
      var n = num(f);
      return n == null ? 0 : Math.max(1, Math.min(254, n - m0 + 1));
    }
    R.forEach(function (b) {
      var a = N[b.a],
        z = N[b.b],
        i0 = Math.max(0, Math.floor((Math.min(a.x, z.x) - RA - x0) / d)),
        i1 = Math.min(w - 1, Math.ceil((Math.max(a.x, z.x) + RA - x0) / d)),
        j0 = Math.max(0, Math.floor((Math.min(a.y, z.y) - RA - y0) / d)),
        j1 = Math.min(h - 1, Math.ceil((Math.max(a.y, z.y) + RA - y0) / d)),
        dx = z.x - a.x,
        dy = z.y - a.y,
        l = dx * dx + dy * dy || 1,
        A = cod(b.ini) || 1,
        C = cod(b.fin),
        Z = b.zona ? zs.indexOf(b.zona) + 1 : 0;
      for (var j = j0; j <= j1; j++)
        for (var i = i0; i <= i1; i++) {
          var px = x0 + (i + 0.5) * d - a.x,
            py = y0 + (j + 0.5) * d - a.y,
            u = Math.max(0, Math.min(1, (px * dx + py * dy) / l)),
            q = Math.hypot(px - u * dx, py - u * dy),
            k = j * w + i;
          if (q < RA && q < Q[k]) {
            Q[k] = q;
            D[k * 4] = A;
            D[k * 4 + 1] = C;
            D[k * 4 + 2] = Math.min(255, Z);
          }
        }
    });
    return { x: x0, y: y0, d: d, w: w, h: h, m0: m0, min: 0, max: r[1] - m0, datos: D, zonas: zs };
  }
  function mesCampo(C, f) {
    return f ? Math.max(0, Math.min(254, num(f) - C.m0 + 1)) : -1;
  }
  /* resumen por zona en una fecha. Con tabla de fechas, por área; si no, por metros de galería */
  function zonas(P, C, f) {
    var Z = {},
      O = [];
    function z(n) {
      if (!Z[n]) {
        Z[n] = {
          n: n,
          plan: 0,
          abierto: 0,
          relleno: 0,
          avance: 0,
          frentes: 0,
          ini: 1 / 0,
          fin: -1 / 0,
          caja: [1 / 0, 1 / 0, 1 / 0, -1 / 0, -1 / 0, -1 / 0]
        };
        O.push(Z[n]);
      }
      return Z[n];
    }
    var N = {},
      B = {},
      t = f ? num(f) : null;
    P.nodos.forEach(function (n) {
      N[n.id] = n;
    });
    P.ramas.forEach(function (b) {
      B[b.id] = b;
      if (!b.zona || !N[b.a] || !N[b.b]) return;
      var q = z(b.zona),
        i = num(b.ini),
        c = num(b.fin);
      [N[b.a], N[b.b]].forEach(function (p) {
        [p.x, p.y, +p.z || 0].forEach(function (v, k) {
          q.caja[k] = Math.min(q.caja[k], v);
          q.caja[k + 3] = Math.max(q.caja[k + 3], v);
        });
      });
      if (i != null) q.ini = Math.min(q.ini, i);
      if (c != null) q.fin = Math.max(q.fin, c);
      if (!C || !C.zonas.length) {
        var L = Math.hypot(N[b.a].x - N[b.b].x, N[b.a].y - N[b.b].y),
          e = f ? estado(b, f) : 'abierto';
        q[e === 'plan' ? 'plan' : e === 'relleno' || e === 'fragua' ? 'relleno' : 'abierto'] += L;
        if (e === 'avance') q.avance += L;
      }
    });
    if (C && C.zonas.length) {
      var T = t == null ? 1 / 0 : t - C.m0 + 1,
        D = C.datos,
        a = (C.d * C.d) / 1e4,
        q = C.zonas.map(z);
      q.forEach(function (k) {
        k.ini = 1 / 0;
        k.fin = -1 / 0;
      });
      for (var k = 0; k < D.length; k += 4) {
        if (!D[k] || !D[k + 2]) continue;
        var s = q[D[k + 2] - 1];
        if (!s) continue;
        s.ini = Math.min(s.ini, C.m0 + D[k] - 1);
        if (D[k + 1]) s.fin = Math.max(s.fin, C.m0 + D[k + 1] - 1);
        if (D[k] > T) s.plan += a;
        else if (D[k + 1] && D[k + 1] <= T && t != null) s.relleno += a;
        else {
          s.abierto += a;
          if (T - D[k] < 3) s.avance += a;
        }
      }
    }
    P.labores.forEach(function (l) {
      var b = B[l.rama];
      if (b && b.zona && trabaja(l, b, f)) Z[b.zona].frentes++;
    });
    O.forEach(function (q) {
      var s = q.plan + q.abierto + q.relleno;
      q.tot = s;
      q.est = !f
        ? ''
        : q.plan >= s * 0.995
          ? 'plan'
          : q.frentes
            ? 'prod'
            : q.avance > 0
              ? 'avance'
              : q.relleno >= s * 0.9
                ? 'relleno'
                : q.relleno > 0 && q.abierto < s * 0.02
                  ? 'relleno'
                  : 'abierto';
    });
    return O.filter(function (q) {
      return q.tot > 0;
    }).sort(function (a, b) {
      return b.tot - a.tot;
    });
  }
  /* fallas del programa: lo que la secuencia no permite */
  function revisa(P, f) {
    var h = [],
      B = {},
      N = {},
      A = {};
    function add(n, t, s) {
      h.push({ n: n, t: t, s: s });
    }
    P.nodos.forEach(function (n) {
      N[n.id] = n;
    });
    P.ramas.forEach(function (b) {
      B[b.id] = b;
      var i = num(b.ini),
        c = num(b.fin);
      if (i != null && c != null && c <= i) add('error', b.n + ': se rellena antes de abrirse', { t: 'r', id: b.id });
    });
    P.labores.forEach(function (l) {
      if (l.act === false) return;
      var b = B[l.rama],
        s = { t: 'l', id: l.id },
        i = num(l.ini),
        c = num(l.fin);
      if (i != null && c != null && c <= i) add('error', l.n + ': termina antes de empezar', s);
      if (!b) return;
      var bi = num(b.ini),
        bc = num(b.fin);
      if (i != null && bi != null && bi > i)
        add('error', l.n + ': empieza en ' + texto(l.ini) + ' y su acceso abre en ' + texto(b.ini), s);
      if (bc != null && i != null && (c == null || c > bc))
        add('error', l.n + ': sigue activo cuando su tramo ya está relleno (' + texto(b.fin) + ')', s);
    });
    if (!f) return h;
    P.ramas.forEach(function (b) {
      if (!abierto(b, f) || !N[b.a] || !N[b.b]) return;
      (A[b.a] = A[b.a] || []).push(b.b);
      (A[b.b] = A[b.b] || []).push(b.a);
    });
    var v = {},
      q = P.nodos
        .filter(function (n) {
          return n.sup;
        })
        .map(function (n) {
          v[n.id] = 1;
          return n.id;
        });
    while (q.length)
      (A[q.pop()] || []).forEach(function (k) {
        if (!v[k]) {
          v[k] = 1;
          q.push(k);
        }
      });
    P.labores.forEach(function (l) {
      var b = B[l.rama];
      if (!b || !trabaja(l, b, f)) return;
      var s = { t: 'l', id: l.id };
      if (!v[b.a]) add('error', l.n + ': su acceso quedó cerrado por el relleno', s);
      P.ramas.forEach(function (k) {
        if (
          k !== b &&
          estado(k, f, false, P.cura) === 'fragua' &&
          (k.a === b.a || k.a === b.b || k.b === b.a || k.b === b.b)
        )
          add(
            'aviso',
            l.n +
              ': trabaja junto a ' +
              k.n +
              ', con relleno aún fraguando. Espera ' +
              (P.cura == null ? 28 : P.cura) +
              ' días antes de disparar al lado',
            s
          );
      });
    });
    return h;
  }
  /* balance de aire en varios meses; se puede repartir entre núcleos */
  function serie(P, fs) {
    var E = root.VENT,
      cr = E.criterios(P.pais, P.crit, P.base === 'pais' ? 'pais' : 'int'),
      N = {},
      B = {};
    P.nodos.forEach(function (n) {
      N[n.id] = n;
    });
    P.ramas.forEach(function (b) {
      B[b.id] = b;
    });
    function largo(b) {
      var a = N[b.a],
        z = N[b.b];
      return +b.L > 0 ? +b.L : a && z ? Math.hypot(a.x - z.x, a.y - z.y, (+a.z || 0) - (+z.z || 0)) : 0;
    }
    return fs.map(function (f) {
      var rs = P.ramas
          .filter(function (b) {
            return abierto(b, f);
          })
          .map(function (b) {
            return Object.assign({}, b, { L: largo(b) });
          }),
        ls = P.labores
          .filter(function (l) {
            return trabaja(l, B[l.rama], f);
          })
          .map(function (l) {
            return Object.assign({}, l, { A: E.area({ forma: 'arco', w: l.w, h: l.h }) });
          }),
        q = E.reqMina(Object.assign({}, P, { labores: ls }), cr),
        s = rs.length
          ? E.resolver({ nodos: P.nodos, ramas: rs }, { msnm: P.msnm, tExt: P.tExt, tInt: P.tInt })
          : { ok: false },
        kw = 0;
      if (s.ok)
        rs.forEach(function (b) {
          var x = s.ramas[b.id];
          if (b.fan && x && x.fan > 0) kw += E.energia(x.fan * Math.abs(x.q), { eta: P.eta }).kw;
        });
      return {
        f: f,
        req: q.Q,
        ent: s.ok ? s.entra * 60 : null,
        n: ls.length,
        tr: rs.length,
        kw: kw,
        sin: s.ok
          ? ls.filter(function (l) {
              var x = s.ramas[l.rama];
              return !x || Math.abs(x.qmin) < E.reqLabor(l, cr, P.msnm).q;
            }).length
          : ls.length
      };
    });
  }
  root.ETAPAS = {
    RE: RE,
    EST: EST,
    num: num,
    fecha: fecha,
    texto: texto,
    abierto: abierto,
    existe: existe,
    trabaja: trabaja,
    rango: rango,
    estado: estado,
    abreCampo: abreCampo,
    campoDe: campoDe,
    mesCampo: mesCampo,
    zonas: zonas,
    revisa: revisa,
    serie: serie
  };
  if (typeof module !== 'undefined') module.exports = root.ETAPAS;
})(typeof window !== 'undefined' ? window : globalThis);
