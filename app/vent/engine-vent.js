/* Structiar · Ventilación (beta) · motor de cálculo. Implementación propia, sin interfaz.
   Unidades internas: m³/s, Pa, m, kg/m³. La interfaz muestra m³/min.
   Red: ley cuadrática p = R·Q², R = k·P·(L+Le)/A³ (Atkinson), resuelta por el método del gradiente (Newton sobre nodos). */
(function (root) {
  'use strict';
  var G = 9.81,
    LMIN = 60,
    CFM = 35.3147;

  /* ---------- criterios ----------
   Salen de app/normas.js: referencia internacional y piso de cada país. base 'int' usa el más exigente de los dos; 'pais' usa solo el piso (y la referencia donde el país no fija valor). */
  var NM = root.NORMAS_MINA || (typeof require === 'function' ? (require('../normas.js'), root.NORMAS_MINA) : null),
    NORMAS = NM.PAIS;
  var ESCALARES = [
    'hp',
    'hpn',
    'vmin',
    'vanfo',
    'vmax',
    'fugas',
    'tC',
    'vtemp',
    'bh',
    'o2',
    'co',
    'no2',
    'co2',
    'h2s',
    'dpm',
    'balance'
  ];
  function criterios(pais, aj, base) {
    var cod = NORMAS[pais] ? pais : 'PE',
      n = NORMAS[cod],
      o = { cod: cod, pais: n.n, ref: n.ref, base: base === 'int' ? 'int' : 'pais', est: {}, f: {}, de: {}, bajo: {} };
    ESCALARES.forEach(function (k) {
      var p = NM.piso(cod, k, 0),
        e =
          o.base === 'int'
            ? NM.efectivo(k, cod, 0)
            : p
              ? { v: p.v, f: p.f, est: p.est, de: 'pais' }
              : NM.efectivo(k, 'INT', 0);
      if (k === 'hpn' && o.base === 'pais' && NM.piso(cod, 'hp', 0)) e = null;
      if (!e) e = { v: 0, f: 'No aplica', est: 'practica', de: 'no' };
      var a = aj && aj[k],
        ok = a != null && a !== '' && isFinite(+a) && +a >= 0;
      o[k] = ok ? +a : e.v;
      o.est[k] = ok ? 'mina' : e.est;
      o.f[k] = e.f;
      o.de[k] = ok ? 'mina' : e.de;
      if (ok) {
        var b = NM.bajoPiso(k, a, cod, 0);
        if (b) o.bajo[k] = b;
      }
    });
    var t = n.p.pers,
      i = NM.C.pers.int;
    o.persT = t ? t.t : [[99999, i.v]];
    o.persAj = aj && aj.pers != null && aj.pers !== '' && +aj.pers > 0 ? +aj.pers : null;
    o.est.pers = o.persAj ? 'mina' : t ? t.est : i.est;
    o.de.pers = o.persAj ? 'mina' : t ? 'pais' : 'int';
    o.f.pers = t ? t.f : i.f;
    o.maderaT = n.madera ? n.madera.v : [[101, 0]];
    o.est.madera = n.madera ? n.madera.est : 'practica';
    return o;
  }
  function tramo(t, x) {
    for (var i = 0; i < t.length; i++) if (x <= t[i][0]) return t[i][1];
    return t[t.length - 1][1];
  }
  function porPersona(c, msnm) {
    return c.persAj || tramo(c.persT, +msnm || 0);
  }
  /* <20 → 0; 20-40; 41-70; >70 */
  function factorMadera(c, p) {
    p = +p || 0;
    var t = c.maderaT;
    if (t.length === 1) return t[0][1];
    if (p < 20) return 0;
    return p <= 40 ? t[1][1] : p <= 70 ? t[2][1] : t[3][1];
  }

  /* densidad del aire (kg/m³) por altitud y temperatura: presión de atmósfera estándar + gas ideal */
  function presion(z) {
    return 101325 * Math.pow(1 - 2.25577e-5 * (+z || 0), 5.25588);
  }
  function densidad(z, t) {
    return presion(z) / (287.05 * (273.15 + (t == null || t === '' ? 20 : +t)));
  }

  function area(b) {
    return +b.Am > 0 ? +b.Am : areaF(b);
  }
  /* sección medida en campo: si falta el perímetro, se escala el de la forma */
  function perim(b) {
    if (+b.Pm > 0) return +b.Pm;
    var p = perimF(b),
      a = areaF(b);
    return +b.Am > 0 ? (a > 0 ? p * Math.sqrt(+b.Am / a) : 4 * Math.sqrt(+b.Am)) : p;
  }
  function areaF(b) {
    if (+b.A > 0) return +b.A;
    var w = +b.w || 0,
      h = +b.h || 0;
    return b.forma === 'circ' ? (Math.PI * w * w) / 4 : b.forma === 'rect' ? w * h : w * h * 0.92;
  }
  function perimF(b) {
    if (+b.P > 0) return +b.P;
    var w = +b.w || 0,
      h = +b.h || 0;
    return b.forma === 'circ' ? Math.PI * w : b.forma === 'rect' ? 2 * (w + h) : 3.82 * Math.sqrt(w * h * 0.92);
  }

  /* ---------- 1. requerimiento ---------- */
  /* HP de placa de los equipos en la labor, sin disponibilidad ni utilización */
  function hpPl(l) {
    return (l.eq || []).reduce(function (s, e) {
      return s + (+e.hp || 0) * (+e.n || 1);
    }, 0);
  }
  function hpEf(l) {
    return (l.eq || []).reduce(function (s, e) {
      return (
        s +
        ((((+e.hp || 0) * (+e.n || 1) * (e.dm == null || e.dm === '' ? 100 : +e.dm)) / 100) *
          (e.fu == null || e.fu === '' ? 100 : +e.fu)) /
          100
      );
    }, 0);
  }
  /* requerimiento de una labor (m³/min): el aire de personas y diésel se suma; velocidad y temperatura son mínimos de barrido */
  function reqLabor(l, c, msnm) {
    var A = area(l),
      qp = (+l.pers || 0) * porPersona(c, msnm),
      hp = hpEf(l),
      hpn = hpPl(l),
      qe = hp * c.hp,
      qn = hpn * (c.hpn || 0),
      qd = Math.max(qe, qn),
      anfo = l.exp === 'anfo',
      vm = l.exp && l.exp !== 'no' && anfo ? c.vanfo : c.vmin,
      qv = vm * A,
      cal = +l.temp >= c.tC,
      qt = cal ? c.vtemp * A : 0,
      q = Math.max(qp + qd, qv, qt),
      man = qp + qd >= q - 1e-9 ? 'personas y diésel' : qt >= q - 1e-9 && cal ? 'temperatura' : 'velocidad mínima';
    return {
      A: A,
      qp: qp,
      hp: hp,
      hpn: hpn,
      qe: qe,
      qn: qn,
      qd: qd,
      qv: qv,
      qt: qt,
      q: q,
      v: A > 0 ? q / A : 0,
      manda: man,
      excede: A > 0 && q / A > c.vmax,
      cal: cal
    };
  }
  /* requerimiento de toda la mina (m³/min), estructura del Anexo 38 */
  function reqMina(p, c) {
    var ls = (p.labores || []).filter(function (l) {
        return l.act !== false;
      }),
      F = porPersona(c, p.msnm),
      N =
        +p.guardia ||
        ls.reduce(function (s, l) {
          return s + (+l.pers || 0);
        }, 0),
      r = {
        porLabor: ls.map(function (l) {
          return Object.assign({ id: l.id, n: l.n }, reqLabor(l, c, p.msnm));
        }),
        F: F,
        N: N
      };
    r.QTr = F * N;
    r.QMa = (+p.tGuardia || 0) * factorMadera(c, p.madera);
    r.QTe = r.porLabor.reduce(function (s, x) {
      return s + x.qt;
    }, 0);
    r.hp = r.porLabor.reduce(function (s, x) {
      return s + x.hp;
    }, 0);
    r.hpn = r.porLabor.reduce(function (s, x) {
      return s + x.hpn;
    }, 0);
    r.QEqE = r.hp * c.hp;
    r.QEqN = r.hpn * (c.hpn || 0);
    r.QEq = Math.max(r.QEqE, r.QEqN);
    r.QEx = ls.reduce(function (s, l) {
      return s + (l.exp && l.exp !== 'no' ? (l.exp === 'anfo' ? c.vanfo : c.vmin) * area(l) : 0);
    }, 0);
    var s = r.QTr + r.QMa + r.QTe + r.QEq;
    r.suma = s;
    r.usaEx = r.hp <= 0 && r.QEx > s;
    r.QT1 = r.usaEx ? r.QEx : s;
    r.QFu = (r.QT1 * c.fugas) / 100;
    /* comprobación: la suma de lo que piden las labores a la vez no puede quedar por encima del total */
    r.sumLab = r.porLabor.reduce(function (a, x) {
      return a + x.q;
    }, 0);
    r.porLabores = r.sumLab * (1 + c.fugas / 100);
    r.Qnorma = r.QT1 + r.QFu;
    r.Q = Math.max(r.Qnorma, r.porLabores);
    r.mandaLab = r.porLabores > r.Qnorma + 1e-6;
    return r;
  }

  /* ---------- 2. red principal ---------- */
  var KS = [
    ['conc', 'Concreto liso', 0.004],
    ['shot', 'Shotcrete', 0.0055],
    ['rb', 'Chimenea raise borer', 0.005],
    ['roca', 'Roca, irregularidad menor', 0.009],
    ['malla', 'Pernos y malla', 0.01],
    ['tip', 'Roca, condición típica', 0.012],
    ['irr', 'Roca muy irregular o rampa', 0.016],
    ['mad', 'Con cuadros de madera', 0.019]
  ];
  function kDe(id) {
    for (var i = 0; i < KS.length; i++) if (KS[i][0] === id) return KS[i][2];
    return 0.012;
  }
  /* R (N·s²/m⁸): Atkinson corregido por densidad + pérdidas de choque X + resistencia de una puerta o regulador */
  function resistencia(b, rho) {
    var A = area(b),
      P = perim(b),
      k = +b.k > 0 ? +b.k : kDe(b.sup);
    if (!(A > 0)) return Infinity;
    return (((k * P * (+b.L || 0)) / (A * A * A)) * rho) / 1.2 + ((+b.X || 0) * rho) / (2 * A * A) + (+b.Rx || 0);
  }
  /* curva de ventilador: p = p0·(1-(Q/Qm)²); fuera de rango se extiende para que el método no se corte */
  function curvaDe(q, p, mult) {
    var m = mult || 1.5;
    return { p0: p * m, qm: q / Math.sqrt(1 - 1 / m) };
  }
  /* curva de catálogo por puntos [[m³/s, Pa]…]: entre puntos p = a - b·q², que pasa exacto por cada uno. Se usa solo el tramo descendente. */
  function puntosDe(l) {
    var v = (l || [])
        .map(function (x) {
          return [+x[0], +x[1]];
        })
        .filter(function (x) {
          return x[0] >= 0 && isFinite(x[0]) && isFinite(x[1]);
        })
        .sort(function (a, b) {
          return a[0] - b[0];
        }),
      k = 0;
    v.forEach(function (x, i) {
      if (x[1] > v[k][1]) k = i;
    });
    return v.slice(k).reduce(function (o, x) {
      if (!o.length || (x[0] > o[o.length - 1][0] + 1e-9 && x[1] < o[o.length - 1][1] - 1e-9)) o.push(x);
      return o;
    }, []);
  }
  function hayPts(f) {
    return !!(f && f.pts && puntosDe(f.pts).length > 1 && puntosDe(f.pts)[0][1] > 0);
  }
  function tramoV(f, q) {
    var S = f.seg,
      i = 0;
    while (i < S.length - 1 && q > S[i].q) i++;
    return S[i];
  }
  /* pendiente local dp/d(q²) de la curva */
  function pend(f, q) {
    return f.seg ? tramoV(f, q).b : f.p0 / (f.qm * f.qm);
  }
  function pVent(f, q) {
    if (f.seg) {
      var t = tramoV(f, q);
      return t.a - t.b * q * Math.abs(q);
    }
    return q >= 0 ? f.p0 * (1 - (q * q) / (f.qm * f.qm)) : f.p0 * (1 + (q * q) / (f.qm * f.qm));
  }
  /* leyes de afinidad: a velocidad s, el caudal cambia con s y la presión con s². La curva de catálogo viene a densidad rc (1.2): la presión se corrige a la densidad de la mina. */
  function afin(f, rho) {
    var s = f.s == null || f.s === '' ? 1 : Math.max(0.05, +f.s / 100);
    if (hayPts(f)) {
      var c = s * s * (+rho > 0 ? +rho / (+f.rc > 0 ? +f.rc : 1.2) : 1),
        v = puntosDe(f.pts).map(function (x) {
          return [x[0] * s, x[1] * c];
        }),
        S = [];
      for (var i = 0; i < v.length - 1; i++) {
        var b = (v[i][1] - v[i + 1][1]) / (v[i + 1][0] * v[i + 1][0] - v[i][0] * v[i][0]);
        S.push({ q: v[i + 1][0], a: v[i][1] + b * v[i][0] * v[i][0], b: b });
      }
      var u = S[S.length - 1];
      return { p0: v[0][1], q0: v[0][0], qf: v[v.length - 1][0], qm: Math.sqrt(Math.max(u.a / u.b, 1e-9)), seg: S };
    }
    return { p0: +f.p0 * s * s, qm: +f.qm * s };
  }
  /* red: {nodos:[{id,z,sup}],ramas:[{id,a,b,...,fan:{tipo:'fijo',q}|{tipo:'curva',p0,qm},cerr}]}  caudales en m³/s
   Tiro natural: g·(ρ_rama-ρ_ext)·(za-zb) en el sentido a→b; así todas las bocas quedan a presión relativa 0. */
  function resolver(net, op) {
    op = op || {};
    var N = net.nodos || [],
      B = (net.ramas || []).filter(function (b) {
        return !b.cerr;
      }),
      err = [],
      ix = {},
      i,
      j,
      z0 = +op.msnm || 0,
      rhoE = densidad(z0, op.tExt);
    N.forEach(function (n, k) {
      ix[n.id] = k;
    });
    B = B.filter(function (b) {
      return ix[b.a] != null && ix[b.b] != null && b.a !== b.b;
    });
    if (!B.length) return { ok: false, err: ['La red no tiene ramas'] };
    if (
      !N.some(function (n) {
        return n.sup;
      })
    )
      return { ok: false, err: ['Marca al menos una boca en superficie'] };
    var br = B.map(function (b) {
      var rho = densidad(z0, b.t == null || b.t === '' ? op.tInt : b.t),
        R = resistencia(b, rho),
        fijo = b.fan && b.fan.tipo === 'fijo';
      if (!isFinite(R) && !fijo) err.push('La rama «' + (b.n || b.id) + '» no tiene sección');
      return {
        b: b,
        a: ix[b.a],
        z: ix[b.b],
        R: Math.max(R, 1e-7),
        rho: rho,
        fijo: fijo,
        q: fijo ? +b.fan.q || 0 : null,
        nat: G * (rho - rhoE) * ((+N[ix[b.a]].z || 0) - (+N[ix[b.b]].z || 0)),
        f:
          b.fan && b.fan.tipo === 'curva' && (hayPts(b.fan) || (+b.fan.p0 > 0 && +b.fan.qm > 0))
            ? afin(b.fan, rho)
            : null
      };
    });
    if (err.length) return { ok: false, err: err };
    /* conexión: cada nodo necesita camino a superficie sin pasar por ramas de caudal fijo */
    var vis = N.map(function (n) {
        return !!n.sup;
      }),
      ch = true;
    while (ch) {
      ch = false;
      br.forEach(function (r) {
        if (!r.fijo && vis[r.a] !== vis[r.z]) {
          vis[r.a] = vis[r.z] = true;
          ch = true;
        }
      });
    }
    /* isla unida solo por ramas de caudal fijo: se resuelve con una referencia de presión propia si el balance cierra */
    var usado = N.map(function () {
      return false;
    });
    br.forEach(function (r) {
      usado[r.a] = usado[r.z] = true;
    });
    var isla = N.filter(function (n, k) {
      return usado[k] && !vis[k];
    });
    var sueltas = [];
    if (isla.length) {
      var mala = br.filter(function (r) {
        return (r.fijo || r.f) && (!vis[r.a] || !vis[r.z]);
      })[0];
      if (mala)
        return {
          ok: false,
          err: [
            'El ventilador «' +
              (mala.b.n || mala.b.id) +
              '» no tiene retorno a superficie. Conecta el tramo o cambia el ventilador a curva.'
          ]
        };
      br = br.filter(function (r) {
        if (vis[r.a]) return true;
        sueltas.push(r);
        return false;
      });
      usado = N.map(function (n, k) {
        return usado[k] && vis[k];
      });
      if (!br.length) return { ok: false, err: ['Ningún tramo llega a superficie'] };
    }
    /* anillos y fondos de saco unidos al resto por un solo punto: sin ventilador ni otra temperatura no circula aire; llevan cero y no entran al sistema */
    var quietas = br.some(function (r) {
      return r.fijo;
    })
      ? []
      : br.some(function (r) {
            return r.f || Math.abs(r.rho - rhoE) > 1e-12;
          })
        ? colgadas(br, N)
        : br.slice();
    if (quietas.length) {
      var qt = new Set(quietas);
      br = br.filter(function (r) {
        return !qt.has(r);
      });
      usado = N.map(function () {
        return false;
      });
      br.forEach(function (r) {
        usado[r.a] = usado[r.z] = true;
      });
    }
    var lib = [],
      col = {};
    N.forEach(function (n, k) {
      if (!n.sup && usado[k]) {
        col[k] = lib.length;
        lib.push(k);
      }
    });
    var H = N.map(function () {
        return 0;
      }),
      L = br.filter(function (r) {
        return !r.fijo;
      });
    L.forEach(function (r, k) {
      r.q = k % 2 ? 1 : 1.1;
    });
    var it = 0,
      conv = false,
      m = lib.length;
    var rel = 1;
    for (; it < 400; it++) {
      var M = [],
        y = [];
      for (i = 0; i < m; i++) {
        M.push(new Map([[i, 0]]));
        y.push(0);
      }
      br.forEach(function (r) {
        if (r.fijo) {
          if (col[r.a] != null) y[col[r.a]] -= r.q;
          if (col[r.z] != null) y[col[r.z]] += r.q;
        }
      });
      /* Ha-Hb + E(q) - R q|q| = 0 → linealizar: q' = q + (Ha-Hb+E-Rq|q|)/D */
      L.forEach(function (r) {
        var e = r.nat + (r.f ? pVent(r.f, r.q) : 0),
          D = (r.R + (r.f ? pend(r.f, r.q) : 0)) * (2 * Math.abs(r.q) + (it ? Math.abs(rel * r.dq) : 0));
        D = Math.max(D, 1e-5);
        r.D = D;
        r.c = r.q + (e - r.R * r.q * Math.abs(r.q)) / D;
        var a = col[r.a],
          z = col[r.z],
          g = 1 / D;
        if (a != null) {
          M[a].set(a, M[a].get(a) + g);
          y[a] -= r.c;
          if (z != null) M[a].set(z, (M[a].get(z) || 0) - g);
        }
        if (z != null) {
          M[z].set(z, M[z].get(z) + g);
          y[z] += r.c;
          if (a != null) M[z].set(a, (M[z].get(a) || 0) - g);
        }
      });
      var h = m ? resolverSim(M, y) : [];
      if (!h) return { ok: false, err: ['La red no se puede resolver: revisa las conexiones'] };
      lib.forEach(function (k, w) {
        H[k] = h[w];
      });
      var dm = 0,
        qm = 1e-6;
      L.forEach(function (r) {
        var qn = r.c + (H[r.a] - H[r.z]) / r.D,
          dq = qn - r.q;
        dm = Math.max(dm, Math.abs(dq));
        r.dq = dq;
        qm = Math.max(qm, Math.abs(r.q));
      });
      /* el problema es convexo: tras el primer paso el caudal ya cumple la masa y se busca el tramo óptimo del paso (bisección) */
      rel = 1;
      if (it > 0) {
        var fi = function (u) {
          var s = 0;
          L.forEach(function (r) {
            var x = u * r.dq,
              q = r.q,
              z = q + x,
              K = r.R + (r.f && !r.f.seg ? r.f.p0 / (r.f.qm * r.f.qm) : 0),
              dg =
                q >= 0 && z >= 0
                  ? (2 * q + x) * x
                  : q <= 0 && z <= 0
                    ? -(2 * q + x) * x
                    : z * Math.abs(z) - q * Math.abs(q);
            s += (K * dg + (r.f && r.f.seg ? pVent(r.f, q) - pVent(r.f, z) : 0) - r.D * r.dq) * r.dq;
          });
          return s;
        };
        if (fi(1) > 0) {
          var lo = 0,
            hi = 1;
          for (i = 0; i < 30; i++) {
            rel = (lo + hi) / 2;
            if (fi(rel) > 0) hi = rel;
            else lo = rel;
          }
        }
      }
      L.forEach(function (r) {
        r.q += rel * r.dq;
      });
      if (dm < 1e-7 * Math.max(1, qm)) {
        conv = true;
        break;
      }
    }
    if (!conv) return { ok: false, err: ['El cálculo no convergió: revisa resistencias y ventiladores'], it: it };
    /* donde no circula aire la presión sale directa: la del punto de unión más el tiro y la presión a caudal cero */
    if (quietas.length) {
      var hv = N.map(function (n, k) {
          return !!n.sup || usado[k];
        }),
        qa = N.map(function () {
          return [];
        });
      quietas.forEach(function (r) {
        qa[r.a].push([r, 1]);
        qa[r.z].push([r, -1]);
      });
      var co = [];
      hv.forEach(function (v, k) {
        if (v && qa[k].length) co.push(k);
      });
      while (co.length) {
        var u = co.pop();
        qa[u].forEach(function (e) {
          var r = e[0],
            w = e[1] > 0 ? r.z : r.a;
          if (hv[w]) return;
          hv[w] = true;
          H[w] = H[u] + e[1] * (r.nat + (r.f ? pVent(r.f, 0) : 0));
          co.push(w);
        });
      }
    }
    var out = { ok: true, it: it + 1, ramas: {}, nodos: {}, err: [], entra: 0, sale: 0 };
    br.forEach(function (r) {
      var dp = r.R * r.q * Math.abs(r.q),
        A = area(r.b),
        pf = r.f ? pVent(r.f, r.q) : r.fijo ? dp - r.nat - (H[r.a] - H[r.z]) : 0;
      out.ramas[r.b.id] = {
        q: r.q,
        qmin: r.q * LMIN,
        v: A > 0 ? (Math.abs(r.q) / A) * LMIN : 0,
        R: r.R,
        dp: dp,
        nat: r.nat,
        A: A,
        fan: pf,
        rho: r.rho
      };
      var sa = N[r.a].sup,
        sb = N[r.z].sup;
      if (sa && !sb) {
        if (r.q >= 0) out.entra += r.q;
        else out.sale -= r.q;
      } else if (sb && !sa) {
        if (r.q >= 0) out.sale += r.q;
        else out.entra -= r.q;
      }
    });
    quietas.forEach(function (r) {
      out.ramas[r.b.id] = {
        q: 0,
        qmin: 0,
        v: 0,
        R: r.R,
        dp: 0,
        nat: r.nat,
        A: area(r.b),
        fan: r.f ? pVent(r.f, 0) : 0,
        rho: r.rho
      };
    });
    sueltas.forEach(function (r) {
      out.ramas[r.b.id] = {
        q: 0,
        qmin: 0,
        v: 0,
        R: r.R,
        dp: 0,
        nat: 0,
        A: area(r.b),
        fan: 0,
        rho: r.rho,
        suelta: true
      };
    });
    out.sueltas = sueltas.length;
    N.forEach(function (n, k) {
      out.nodos[n.id] = { h: H[k] };
    });
    /* residuo de masa y energía, para mostrar que la solución cierra */
    var res = N.map(function () {
      return 0;
    });
    br.forEach(function (r) {
      res[r.a] -= r.q;
      res[r.z] += r.q;
    });
    out.resQ = N.reduce(function (s, n, k) {
      return n.sup ? s : Math.max(s, Math.abs(res[k]));
    }, 0);
    out.resP = L.reduce(function (s, r) {
      return Math.max(s, Math.abs(H[r.a] - H[r.z] + r.nat + (r.f ? pVent(r.f, r.q) : 0) - r.R * r.q * Math.abs(r.q)));
    }, 0);
    return out;
  }
  /* bloques de la red (Tarjan) con todas las bocas unidas en un solo nodo: devuelve los tramos de los bloques que no tocan superficie y no tienen quien mueva el aire */
  function colgadas(br, N) {
    var n = N.length,
      ad = [],
      i;
    for (i = 0; i <= n; i++) ad.push([]);
    function v(k) {
      return N[k].sup ? n : k;
    }
    br.forEach(function (r, k) {
      var a = v(r.a),
        z = v(r.z);
      if (a === z) return;
      ad[a].push([z, k]);
      ad[z].push([a, k]);
    });
    var num = new Int32Array(n + 1),
      low = new Int32Array(n + 1),
      ac = new Uint8Array(n + 1),
      c = 0,
      pila = [],
      out = [],
      st = [[n, -1, 0]];
    num[n] = low[n] = ++c;
    while (st.length) {
      var t = st[st.length - 1],
        u = t[0];
      if (t[2] < ad[u].length) {
        var e = ad[u][t[2]++],
          w = e[0];
        if (e[1] === t[1]) continue;
        if (!num[w]) {
          pila.push(e[1]);
          num[w] = low[w] = ++c;
          st.push([w, e[1], 0]);
        } else if (num[w] < num[u]) {
          pila.push(e[1]);
          low[u] = Math.min(low[u], num[w]);
        }
      } else {
        st.pop();
        if (!st.length) break;
        var p = st[st.length - 1][0];
        low[p] = Math.min(low[p], low[u]);
        if (low[u] >= num[p]) {
          var bl = [],
            k;
          do {
            k = pila.pop();
            bl.push(br[k]);
          } while (k !== t[1]);
          /* un puente no lleva aire; un anillo solo si tiene ventilador u otra temperatura. Lo que une un anillo así con la superficie se conserva */
          if (
            ac[u] ||
            (bl.length > 1 &&
              bl.some(function (r) {
                return r.f || Math.abs(r.rho - bl[0].rho) > 1e-12;
              }))
          )
            ac[p] = 1;
          else if (bl.length === 1 || p !== n) out = out.concat(bl);
        } else if (ac[u]) ac[p] = 1;
      }
    }
    return out;
  }
  /* sistema simétrico disperso: eliminación con orden de grado mínimo. M: arreglo de Map(col→valor), con diagonal */
  function resolverSim(M, y) {
    var n = y.length,
      hecho = new Uint8Array(n),
      ord = [],
      i,
      cub = [];
    for (i = 0; i < n; i++) {
      var g = M[i].size;
      (cub[g] = cub[g] || []).push(i);
    }
    for (var t = 0; t < n; t++) {
      var p = -1;
      for (var g = 0; g < cub.length && p < 0; g++) {
        var c = cub[g];
        while (c && c.length) {
          var x = c.pop();
          if (!hecho[x] && M[x].size === g) {
            p = x;
            break;
          }
        }
      }
      if (p < 0) return null;
      var R = M[p],
        d = R.get(p);
      if (!(Math.abs(d) > 1e-300)) return null;
      hecho[p] = 1;
      R.delete(p);
      ord.push([p, d]);
      var v = Array.from(R);
      for (var a = 0; a < v.length; a++) {
        var ia = v[a][0],
          f = v[a][1] / d,
          Ma = M[ia];
        Ma.delete(p);
        y[ia] -= f * y[p];
        for (var b = 0; b < v.length; b++) {
          var ib = v[b][0];
          Ma.set(ib, (Ma.get(ib) || 0) - f * v[b][1]);
        }
        (cub[Ma.size] = cub[Ma.size] || []).push(ia);
      }
    }
    var h = new Float64Array(n);
    for (i = n - 1; i >= 0; i--) {
      var q = ord[i][0],
        s = y[q];
      M[q].forEach(function (w, k) {
        s -= w * h[k];
      });
      h[q] = s / ord[i][1];
    }
    return h;
  }
  /* qué aire lleva cada rama: 'fresco' si solo recibe aire de superficie, 'viciado' si pasó por una labor. Sigue el sentido real del flujo. */
  function calidad(net, sol, conLabor) {
    var v = {},
      ch = true,
      g = 0,
      B = (net.ramas || []).filter(function (b) {
        return sol.ramas[b.id];
      });
    var nod = {};
    while (ch && g++ < 500) {
      ch = false;
      B.forEach(function (b) {
        var q = sol.ramas[b.id].q,
          o = q >= 0 ? b.a : b.b,
          d = q >= 0 ? b.b : b.a;
        if (Math.abs(q) < 1e-6) return;
        var ent = !!nod[o],
          sal = ent || !!conLabor[b.id];
        if (!!v[b.id] !== ent) {
          v[b.id] = ent;
          ch = true;
        }
        var dn = (net.nodos || []).filter(function (n) {
          return n.id === d;
        })[0];
        if (sal && !nod[d] && !(dn && dn.sup)) {
          nod[d] = true;
          ch = true;
        }
      });
    }
    return v;
  }

  /* ---------- 3. ventilación auxiliar ---------- */
  var DUCTOS = [
    ['lona', 'Manga lisa flexible (impelente)', 0.0037],
    ['espiral', 'Manga con espiral (aspirante)', 0.011],
    ['fibra', 'Ducto de fibra de vidrio', 0.0024],
    ['acero', 'Ducto de acero', 0.0021]
  ];
  var MOTORES = [
    1, 1.5, 2, 3, 5, 7.5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 100, 125, 150, 200, 250, 300, 350, 400, 500, 600, 700,
    800, 1000
  ];
  function motor(kw) {
    var hp = (kw / 0.7457) * 1.15;
    for (var i = 0; i < MOTORES.length; i++) if (MOTORES[i] >= hp) return MOTORES[i];
    return Math.ceil(hp / 100) * 100;
  }
  /* qf: caudal en el frente (m³/s). Fuga exponencial: pérdida % por cada 100 m. */
  function ducto(o) {
    var D = +o.D || 0,
      L = +o.L || 0,
      k =
        +o.k > 0
          ? +o.k
          : (DUCTOS.filter(function (x) {
              return x[0] === o.tipo;
            })[0] || DUCTOS[0])[2],
      rho = +o.rho || 1.2,
      p = Math.min(60, Math.max(0, +o.fuga || 0)) / 100,
      np = Math.max(1, +o.par || 1),
      eta = Math.min(0.9, Math.max(0.2, (+o.eta || 65) / 100)),
      qf = (+o.qf || 0) / np;
    if (!(D > 0) || !(qf > 0)) return null;
    var A = (Math.PI * D * D) / 4,
      r = (((k * Math.PI * D) / (A * A * A)) * rho) / 1.2,
      a = L > 0 ? -Math.log(1 - p) / 100 : 0,
      qv = qf * Math.exp(a * L),
      dpf = a > 1e-9 ? (r * qf * qf * (Math.exp(2 * a * L) - 1)) / (2 * a) : r * qf * qf * L,
      X = (+o.codos || 0) * 0.5 + 1,
      dps = (X * rho * Math.pow(qv / A, 2)) / 2,
      dp = dpf + dps,
      kw = (dp * qv) / eta / 1000;
    return {
      qf: qf * np,
      qv: qv * np,
      qvu: qv,
      perd: 100 * (1 - qf / qv),
      v: qv / A,
      vf: qf / A,
      dpf: dpf,
      dps: dps,
      dp: dp,
      kw: kw,
      hp: motor(kw),
      n: np,
      A: A,
      sobre: qv / A > 20,
      alta: dp > 3000
    };
  }
  var DIAM = [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.2, 1.4, 1.6];
  /* menor diámetro con velocidad ≤ 20 m/s y presión ≤ 3000 Pa que cabe en la labor */
  function elegirDucto(o) {
    var lim = Math.min(+o.wL || 9, +o.hL || 9) * 0.4;
    for (var n = 1; n <= 2; n++)
      for (var i = 0; i < DIAM.length; i++) {
        if (DIAM[i] > lim) break;
        var d = ducto(Object.assign({}, o, { D: DIAM[i], par: n }));
        if (d && !d.sobre && !d.alta) return Object.assign({ D: DIAM[i] }, d);
      }
    return null;
  }
  /* sistema auxiliar: reglas de práctica, con el porqué */
  function sistemaAux(o) {
    var L = +o.L || 0,
      A = +o.A || 0,
      s = { difusion: 0, impelente: 0, aspirante: 0, mixto: 0 },
      w = { difusion: [], impelente: [], aspirante: [], mixto: [] };
    function p(k, n, t) {
      s[k] += n;
      w[k].push([n, t]);
    }
    if (L <= 10 && !(o.hp > 0) && !o.gas) {
      p('difusion', 6, 'Avance de hasta 10 m sin diésel ni gas');
    } else p('difusion', -20, L > 10 ? 'El avance supera 10 m' : 'Hay diésel o gas en la labor');
    p('impelente', 3, 'El chorro barre el frente y admite manga flexible, la opción más barata');
    p('aspirante', -1, 'Barre mal el frente y exige ducto rígido o con espiral');
    p('mixto', -1, 'Dos ventiladores y dos líneas de ducto que mantener');
    if (o.gas) {
      p('impelente', 3, 'El chorro rompe las acumulaciones de gas');
      p('aspirante', -4, 'El gas pasaría por el ventilador: exige equipo a prueba de explosión');
    }
    if (+o.temp >= 24) {
      p('impelente', 2, 'La velocidad en el frente refresca al personal');
    }
    if (L > 300 && o.exp && o.exp !== 'no') {
      p('impelente', -3, 'Los gases del disparo recorren toda la labor antes de salir');
      p('mixto', 3, 'Extrae los gases del disparo sin llenar la labor');
      p('aspirante', 2, 'La labor queda con aire fresco tras el disparo');
    }
    if (o.polvo) {
      p('aspirante', 3, 'Captura el polvo cerca de la fuente');
      p('mixto', 3, 'Captura el polvo y mantiene el barrido');
      p('impelente', -2, 'Empuja el polvo por toda la labor');
    }
    if (A > 0 && A < 6) {
      p('mixto', -4, 'La sección no da espacio para dos ductos');
    }
    if (A >= 16 && L > 500) p('mixto', 2, 'Sección amplia y avance largo');
    var k = Object.keys(s).sort(function (a, b) {
      return s[b] - s[a];
    })[0];
    return { sis: k, puntos: s, por: w, dImp: 5 * Math.sqrt(A), dAsp: 1.5 * Math.sqrt(A) };
  }
  /* sistema principal: reglas con el porqué */
  function sistemaMain(o) {
    var r = [],
      s;
    if ((+o.Q || 0) <= 600 && (+o.dz || 0) >= 60 && !(o.hp > 0)) {
      s = 'natural';
      r.push(
        'Caudal bajo, sin diésel y con desnivel entre bocas: el tiro natural puede ayudar, pero se invierte con el clima. Deja un ventilador de respaldo.'
      );
    } else if ((+o.nBocas || 0) < 2) {
      s = 'una';
      r.push(
        'Con una sola boca no hay circuito principal. Hace falta una segunda salida de aire antes de elegir el ventilador.'
      );
    } else if (o.gasRoca) {
      s = 'soplante';
      r.push('Mantener la mina en sobrepresión frena la entrada de gas desde la roca o labores antiguas.');
    } else if (o.frio) {
      s = 'soplante';
      r.push('El ventilador trabaja con aire limpio y se puede calentar el ingreso.');
    } else {
      s = 'aspirante';
      r.push('El aire viciado sale por una sola vía y los accesos y rampas quedan con aire fresco y sin puertas.');
    }
    if ((+o.dp || 0) > 3500)
      r.push(
        'La presión pasa de 3500 Pa: conviene repartirla con un refuerzo interior o bajar la resistencia con otra chimenea.'
      );
    if ((+o.nNiv || 0) > 1)
      r.push('Con varios niveles, ventílalos en paralelo: cada uno recibe aire fresco y baja la resistencia total.');
    return { sis: s, por: r };
  }
  /* reingreso tras disparo, impelente: dilución de la zona de gases + salida por la labor.
   qf m³/s; A m²; L m; kg; lkg: litros de CO equivalente por kg; lim ppm */
  function reingreso(o) {
    var A = +o.A || 0,
      q = +o.qf || 0,
      kg = +o.kg || 0,
      L = +o.L || 0,
      lkg = +o.lkg || 40,
      lim = +o.lim || 25;
    if (!(A > 0 && q > 0 && kg > 0)) return null;
    var V0 = A * Math.max(15, Math.min(Math.max(L, 15), +o.zona || 30)),
      gas = (kg * lkg) / 1000,
      c0 = (gas / V0) * 1e6,
      t1 = c0 > lim ? (V0 / q) * Math.log(c0 / lim) : 0,
      t2 = (Math.max(0, L - V0 / A) * A) / q;
    return { V0: V0, c0: c0, tDil: t1 / 60, tSal: t2 / 60, t: ((t1 + t2) / 60) * 1.25 };
  }

  /* ---------- 4. control diario ---------- */
  /* lectura: {v (m/min), A (m²), o2, co, no2, co2, h2s, temp, vent:'on'|'off'}; plan: {q (m³/min), vmin} */
  function evalua(l, plan, c) {
    var C = function (x) {
        return String(x).replace('.', ',');
      },
      al = [],
      q = l.q != null && l.q !== '' ? +l.q : l.v != null && l.v !== '' && +l.A > 0 ? +l.v * +l.A : null,
      niv = 'ok';
    function add(n, t) {
      al.push({ n: n, t: t });
      if (n === 'error') niv = 'error';
      else if (niv === 'ok') niv = 'aviso';
    }
    function num(k) {
      return l[k] == null || l[k] === '' || !isFinite(+l[k]) ? null : +l[k];
    }
    var o2 = num('o2');
    if (o2 != null && o2 < c.o2) add('error', 'O₂ en ' + C(o2) + ' %, mínimo ' + C(c.o2) + ' %');
    if (o2 != null && o2 > 23.5) add('error', 'O₂ en ' + C(o2) + ' %: riesgo de incendio');
    [
      ['co', 'CO'],
      ['no2', 'NO₂'],
      ['co2', 'CO₂'],
      ['h2s', 'H₂S']
    ].forEach(function (g) {
      var x = num(g[0]);
      if (x == null) return;
      if (x > c[g[0]]) add('error', g[1] + ' en ' + C(x) + ' ppm, límite ' + C(c[g[0]]) + ' ppm');
      else if (x > c[g[0]] * 0.5 && x > 0) add('aviso', g[1] + ' en ' + C(x) + ' ppm, pasa la mitad del límite');
    });
    var hum = num('bh'),
      sec = num('temp'),
      pm = num('dpm');
    if (pm != null) {
      if (pm > c.dpm) add('error', 'Hollín diésel en ' + C(pm) + ' mg/m³, límite ' + C(c.dpm) + ' mg/m³');
      else if (pm > c.dpm * 0.5) add('aviso', 'Hollín diésel en ' + C(pm) + ' mg/m³, pasa la mitad del límite');
    }
    if (hum != null && hum > c.bh)
      add('aviso', 'Bulbo húmedo en ' + C(hum) + ' °C: aplica el plan de calor (más de ' + C(c.bh) + ' °C)');
    /* Colombia, Decreto 1886, art. 217 y 218: temperatura efectiva y horas de permanencia */
    if (c.cod === 'CO' && hum != null && sec != null && l.v != null && l.v !== '') {
      var te = 0.7 * hum + 0.3 * sec - +l.v / 60;
      if (te > 28)
        add(
          te > 31 ? 'error' : 'aviso',
          'Temperatura efectiva de ' +
            C(te.toFixed(1)) +
            ' °C: ' +
            (te > 31
              ? 'solo cuadrillas de salvamento'
              : 'permanencia de hasta ' + (te <= 29 ? 6 : te <= 30 ? 4 : 2) + ' horas')
        );
    }
    if (l.vent === 'off') add('error', 'Ventilador apagado');
    if (q != null && plan && plan.q > 0) {
      var p = q / plan.q;
      if (p < 0.8) add('error', 'Caudal al ' + Math.round(p * 100) + ' % del requerido');
      else if (p < 0.995) add('aviso', 'Caudal al ' + Math.round(p * 100) + ' % del requerido');
    }
    var v = l.v != null && l.v !== '' ? +l.v : null;
    if (v != null) {
      if (plan && plan.vmin && v < plan.vmin) add('aviso', 'Velocidad de ' + C(v) + ' m/min, mínimo ' + C(plan.vmin));
      var vx = plan && plan.vmax != null ? plan.vmax : c.vmax;
      if (v > vx) add('aviso', 'Velocidad de ' + C(v) + ' m/min, máximo ' + C(vx));
    }
    var hay =
      q != null ||
      o2 != null ||
      num('co') != null ||
      num('no2') != null ||
      num('co2') != null ||
      num('h2s') != null ||
      hum != null ||
      pm != null;
    return {
      q: q,
      al: al,
      niv: hay || l.vent === 'off' ? niv : 'n',
      cob: q != null && plan && plan.q > 0 ? q / plan.q : null
    };
  }

  /* ---------- gases en el tiempo ----------
   Cada rama se divide en celdas y el gas avanza con el aire; en los nodos se mezcla. Esquema implícito aguas arriba, estable a cualquier paso.
   fuentes: [{rama, m3s:función(t)}] en m³/s de gas puro. Devuelve muestras de ppm por rama (promedio y salida). */
  function gases(net, sol, fuentes, o) {
    o = o || {};
    var T = +o.T || 3600,
      dt = +o.dt || 2,
      cada = Math.max(1, Math.round((+o.muestra || 15) / dt)),
      lim = +o.lim || 25,
      B = (net.ramas || []).filter(function (b) {
        return sol.ramas[b.id] && Math.abs(sol.ramas[b.id].q) > 1e-4;
      }),
      sup = {},
      nod = {};
    (net.nodos || []).forEach(function (n) {
      sup[n.id] = !!n.sup;
      nod[n.id] = 0;
    });
    var br = B.map(function (b) {
        var x = sol.ramas[b.id],
          q = Math.abs(x.q),
          V = Math.max(0.5, x.A * (+b.L || 1)),
          n = Math.max(1, Math.min(80, Math.floor(V / (q * dt))));
        return {
          id: b.id,
          o: x.q >= 0 ? b.a : b.b,
          d: x.q >= 0 ? b.b : b.a,
          q: q,
          V: V,
          n: n,
          cf: (q * dt) / (V / n),
          c: new Float64Array(n),
          f: 0,
          max: 0,
          ini: null,
          fin: null
        };
      }),
      ix = {};
    br.forEach(function (r) {
      ix[r.id] = r;
    });
    var m = [],
      em = 0,
      sal = 0,
      pasos = Math.round(T / dt),
      t = 0;
    for (var k = 0; k <= pasos; k++) {
      t = k * dt;
      if (k % cada === 0) {
        var fr = { t: t, c: {} };
        br.forEach(function (r) {
          var s = 0;
          for (var i = 0; i < r.n; i++) s += r.c[i];
          fr.c[r.id] = (s / r.n) * 1e6;
        });
        m.push(fr);
      }
      br.forEach(function (r) {
        var mx = 0;
        for (var i = 0; i < r.n; i++) if (r.c[i] > mx) mx = r.c[i];
        mx *= 1e6;
        if (mx > r.max) r.max = mx;
        if (mx > lim) {
          if (r.ini == null) r.ini = t;
          r.fin = t;
        }
      });
      if (k === pasos) break;
      br.forEach(function (r) {
        r.f = 0;
      });
      fuentes.forEach(function (f) {
        var r = ix[f.rama];
        if (!r) return;
        var g = Math.max(0, f.m3s(t + dt / 2)) * dt;
        r.f += g;
        em += g;
      });
      var num = {},
        den = {};
      br.forEach(function (r) {
        var up = sup[r.o] ? 0 : nod[r.o],
          vc = r.V / r.n;
        r.c[0] += r.f / vc;
        for (var i = 0; i < r.n; i++) {
          r.c[i] = (r.c[i] + r.cf * up) / (1 + r.cf);
          up = r.c[i];
        }
        num[r.d] = (num[r.d] || 0) + r.q * up;
        den[r.d] = (den[r.d] || 0) + r.q;
        if (sup[r.d]) sal += r.q * up * dt;
      });
      for (var id in num) nod[id] = num[id] / den[id];
    }
    var den2 = {},
      que = 0;
    br.forEach(function (r) {
      for (var i = 0; i < r.n; i++) que += (r.c[i] * r.V) / r.n;
      den2[r.d] = (den2[r.d] || 0) + r.q;
    });
    for (var id2 in den2) if (!sup[id2]) que += nod[id2] * den2[id2] * dt;
    var res = {};
    br.forEach(function (r) {
      res[r.id] = { max: r.max, ini: r.ini, fin: r.fin, limpio: r.fin == null || r.fin < T - dt };
    });
    return { t: m, ramas: res, emitido: em, salido: sal, queda: que, T: T };
  }
  /* gas de un disparo que sale de un frente ciego a la vía principal: dilución en la zona de gases y recorrido por la labor */
  function fuenteDisparo(o) {
    var A = +o.A || 9,
      q = +o.qf || 1,
      L = +o.L || 15,
      zona = Math.max(15, Math.min(Math.max(L, 15), +o.zona || 30)),
      V = A * zona,
      g = ((+o.kg || 0) * (+o.lkg || 40)) / 1000,
      t0 = (Math.max(0, L - zona) * A) / q;
    return function (t) {
      return t < t0 ? 0 : ((g * q) / V) * Math.exp((-(t - t0) * q) / V);
    };
  }

  /* ---------- economía ---------- */
  /* tendencia de una serie [[día,valor]]: pendiente de Theil-Sen y prueba de Mann-Kendall (una cola, 95 %).
   dir -1: preocupa que baje hasta lim; +1: que suba. Devuelve días hasta el límite desde la última lectura, o null */
  function tendencia(p, lim, dir) {
    var n = p.length,
      m = [],
      S = 0,
      i,
      j;
    if (n < 5) return null;
    p = p.slice().sort(function (a, b) {
      return a[0] - b[0];
    });
    if (p[n - 1][0] - p[0][0] < 4) return null;
    function med(a) {
      a = a.slice().sort(function (x, y) {
        return x - y;
      });
      var k = a.length >> 1;
      return a.length % 2 ? a[k] : (a[k - 1] + a[k]) / 2;
    }
    for (i = 0; i < n; i++)
      for (j = i + 1; j < n; j++) {
        var d = p[j][0] - p[i][0];
        if (d > 0) {
          m.push((p[j][1] - p[i][1]) / d);
          S += Math.sign(p[j][1] - p[i][1]);
        }
      }
    var b = med(m),
      z = (Math.abs(S) - 1) / Math.sqrt((n * (n - 1) * (2 * n + 5)) / 18);
    if (z < 1.645 || S * dir <= 0 || b * dir <= 0) return null;
    var u = p[n - 1][0],
      h = med(
        p.map(function (q) {
          return q[1] + b * (u - q[0]);
        })
      ),
      dd = (lim - h) / b;
    return { b: b, hoy: h, dias: Math.max(0, dd) };
  }
  /* menor velocidad (%) de los ventiladores de curva que cumple; cumple(s) debe ser creciente con s */
  function velMin(cumple, lo, hi) {
    lo = lo || 40;
    hi = hi || 110;
    if (!cumple(hi)) return null;
    for (var s = lo; s < hi; s += 10)
      if (cumple(s)) {
        hi = s;
        break;
      } else lo = s;
    if (hi <= (lo || 0)) return hi;
    while (hi - lo > 1) {
      var m = Math.floor((lo + hi) / 2);
      if (cumple(m)) hi = m;
      else lo = m;
    }
    return hi;
  }
  function energia(pq, o) {
    var kw = Math.max(0, pq) / ((+o.eta || 70) / 100) / 1000;
    return { kw: kw, usd: kw * (+o.horas || 8000) * (+o.kwh || 0.12) };
  }
  /* diámetro económico de una vía circular con caudal q (m³/s): inversión + energía en valor presente */
  function diamEcon(o) {
    var q = Math.abs(+o.q || 0),
      L = +o.L || 0,
      k = +o.k || 0.005,
      rho = +o.rho || 1.2,
      an = Math.max(1, +o.anos || 10),
      i = (+o.tasa == null ? 10 : +o.tasa) / 100,
      vp = i > 0 ? (1 - Math.pow(1 + i, -an)) / i : an,
      m2 = +o.usdM3 || 120,
      r = [];
    for (var D = 0.9; D <= 5.01; D += 0.3) {
      var A = (Math.PI * D * D) / 4,
        R = (((k * Math.PI * D * L) / (A * A * A)) * rho) / 1.2,
        e = energia(R * q * q * q, o),
        inv = A * L * m2;
      r.push({ D: +D.toFixed(1), v: q / A, dp: R * q * q, kw: e.kw, ener: e.usd, inv: inv, total: inv + e.usd * vp });
    }
    return {
      tabla: r,
      mejor: r.reduce(function (a, b) {
        return b.total < a.total ? b : a;
      })
    };
  }

  /* ---------- importar ejes DXF (LINE, LWPOLYLINE, POLYLINE) ---------- */
  function leerDXF(txt, tol) {
    return ejesARed(segmentosDXF(txt), +tol || 0.5);
  }
  /* cada segmento: [inicio, fin, capa, número de línea a la que pertenece] */
  function segmentosDXF(txt) {
    var ls = String(txt).split(/\r\n|\r|\n/),
      seg = [],
      i = 0,
      sec = false,
      e = null,
      pl = null,
      eje = 0;
    function pt(x, y, z) {
      return [+x || 0, +y || 0, +z || 0];
    }
    function fin() {
      if (!e) return;
      if (e.t === 'LINE' && e[10] != null && e[11] != null)
        seg.push([pt(e[10], e[20], e[30]), pt(e[11], e[21], e[31]), e.l, eje++]);
      else if (e.t === 'LWPOLYLINE')
        poli(
          e.p.map(function (p) {
            return pt(p[0], p[1], e.z);
          }),
          e.c,
          e.l
        );
      else if (e.t === 'VERTEX' && pl) pl.p.push(pt(e[10], e[20], e[30]));
      else if (e.t === 'POLYLINE') pl = { p: [], c: e.c, l: e.l };
      else if (e.t === 'SEQEND' && pl) {
        poli(pl.p, pl.c, pl.l);
        pl = null;
      }
      e = null;
    }
    function poli(p, c, l) {
      for (var k = 1; k < p.length; k++) seg.push([p[k - 1], p[k], l, eje]);
      if (c && p.length > 2) seg.push([p[p.length - 1], p[0], l, eje]);
      eje++;
    }
    for (; i + 1 < ls.length; i += 2) {
      var c = parseInt(ls[i], 10),
        v = ls[i + 1].trim();
      if (c === 0) {
        fin();
        if (v === 'SECTION') {
          sec = ls[i + 3] && ls[i + 3].trim() === 'ENTITIES';
        } else if (v === 'ENDSEC') sec = false;
        else if (sec && /^(LINE|LWPOLYLINE|POLYLINE|VERTEX|SEQEND)$/.test(v)) e = { t: v, p: [], l: '' };
      } else if (e) {
        if (c === 8) e.l = v;
        else if (e.t === 'LWPOLYLINE' && c === 10) e.p.push([+v, 0]);
        else if (e.t === 'LWPOLYLINE' && c === 20) {
          if (e.p.length) e.p[e.p.length - 1][1] = +v;
        } else if (c === 38) e.z = +v;
        else if (c === 70) e.c = (+v & 1) === 1;
        else e[c] = v;
      }
    }
    fin();
    return seg;
  }
  /* segmentos → nodos y ramas: une extremos a menos de tol, parte un tramo donde otro lo toca y funde los vértices intermedios de un mismo eje */
  function ejesARed(seg, tol) {
    var N = [],
      B = [],
      rej = {},
      t = tol;
    function cl(p) {
      return Math.floor(p[0] / t) + ',' + Math.floor(p[1] / t) + ',' + Math.floor(p[2] / t);
    }
    function d3(a, b) {
      return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    }
    function nodo(p) {
      var c = [Math.floor(p[0] / t), Math.floor(p[1] / t), Math.floor(p[2] / t)];
      for (var i = -1; i < 2; i++)
        for (var j = -1; j < 2; j++)
          for (var k = -1; k < 2; k++) {
            var g = rej[c[0] + i + ',' + (c[1] + j) + ',' + (c[2] + k)];
            if (g) for (var w = 0; w < g.length; w++) if (d3(N[g[w]].p, p) <= t) return g[w];
          }
      N.push({ p: p });
      (rej[cl(p)] = rej[cl(p)] || []).push(N.length - 1);
      return N.length - 1;
    }
    var s = seg
      .map(function (x) {
        return { a: nodo(x[0]), b: nodo(x[1]), l: x[2] };
      })
      .filter(function (x) {
        return x.a !== x.b;
      });
    if (s.length * N.length < 4e7)
      s = [].concat.apply(
        [],
        s.map(function (x) {
          var A = N[x.a].p,
            Z = N[x.b].p,
            L = d3(A, Z),
            c = [];
          N.forEach(function (n, k) {
            if (k === x.a || k === x.b) return;
            var u =
              ((n.p[0] - A[0]) * (Z[0] - A[0]) + (n.p[1] - A[1]) * (Z[1] - A[1]) + (n.p[2] - A[2]) * (Z[2] - A[2])) /
              (L * L);
            if (u <= 0 || u >= 1) return;
            if (d3(n.p, [A[0] + u * (Z[0] - A[0]), A[1] + u * (Z[1] - A[1]), A[2] + u * (Z[2] - A[2])]) <= t)
              c.push([u, k]);
          });
          if (!c.length) return [x];
          c.sort(function (a, b) {
            return a[0] - b[0];
          });
          var r = [],
            u = x.a;
          c.forEach(function (y) {
            r.push({ a: u, b: y[1], l: x.l });
            u = y[1];
          });
          r.push({ a: u, b: x.b, l: x.l });
          return r;
        })
      );
    var vi = {};
    s = s.filter(function (x) {
      var k = Math.min(x.a, x.b) + '-' + Math.max(x.a, x.b);
      if (x.a === x.b || vi[k]) return false;
      vi[k] = 1;
      return true;
    });
    s.forEach(function (x) {
      x.L = d3(N[x.a].p, N[x.b].p);
    });
    var gr = {};
    s.forEach(function (x) {
      (gr[x.a] = gr[x.a] || []).push(x);
      (gr[x.b] = gr[x.b] || []).push(x);
    });
    Object.keys(gr).forEach(function (k) {
      var g = gr[k];
      k = +k;
      if (g.length !== 2 || g[0] === g[1] || g[0].l !== g[1].l) return;
      var x = g[0],
        y = g[1],
        p = x.a === k ? x.b : x.a,
        q = y.a === k ? y.b : y.a;
      if (p === q) return;
      /* solo funde si sigue casi recto: así el dibujo conserva las curvas grandes */
      var P = N[p].p,
        K = N[k].p,
        Q = N[q].p,
        cs =
          ((K[0] - P[0]) * (Q[0] - K[0]) + (K[1] - P[1]) * (Q[1] - K[1]) + (K[2] - P[2]) * (Q[2] - K[2])) /
          (d3(P, K) * d3(K, Q) || 1);
      if (cs < 0.94) return;
      x.a = p;
      x.b = q;
      x.L += y.L;
      y.rm = 1;
      gr[q] = gr[q].map(function (w) {
        return w === y ? x : w;
      });
    });
    s = s.filter(function (x) {
      return !x.rm;
    });
    var us = {};
    s.forEach(function (x) {
      us[x.a] = us[x.b] = 1;
    });
    var id = {},
      n = 0;
    var nodos = N.map(function (x, k) {
      if (!us[k]) return null;
      id[k] = 'n' + ++n;
      return { id: id[k], n: 'N' + n, x: +x.p[0].toFixed(2), y: +x.p[1].toFixed(2), z: +x.p[2].toFixed(2) };
    }).filter(Boolean);
    s.forEach(function (x, k) {
      B.push({
        id: 'r' + (k + 1),
        n: (x.l && x.l !== '0' ? x.l + ' ' : 'Tramo ') + (k + 1),
        a: id[x.a],
        b: id[x.b],
        L: +x.L.toFixed(1)
      });
    });
    return { nodos: nodos, ramas: B };
  }

  /* ---------- generador: una red completa desde seis datos ---------- */
  function generar(o) {
    var nv = Math.max(1, Math.min(8, Math.round(+o.niveles || 2))),
      dz = +o.dz || 50,
      L = +o.largo || 300,
      w = +o.w || 3.5,
      h = +o.h || 3.5,
      D = +o.D || 1.8,
      pr = +o.prof || 0 || dz,
      N = [],
      B = [],
      z = 0,
      pte = 0.12,
      sup = { forma: 'arco', w: w, h: h, sup: 'tip' },
      n = 0;
    function nod(id, nm, x, y, z, s) {
      N.push({ id: id, n: nm, x: Math.round(x), y: Math.round(y), z: Math.round(z), sup: !!s });
    }
    function ram(id, nm, a, b, x) {
      var p = N.filter(function (k) {
          return k.id === a;
        })[0],
        q = N.filter(function (k) {
          return k.id === b;
        })[0];
      B.push(
        Object.assign({ id: id, n: nm, a: a, b: b, L: Math.round(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z)) }, x)
      );
    }
    nod('boca', 'Bocamina', 0, 0, 0, 1);
    nod('cres', 'Chimenea en superficie', L + 80, 0, 20, 1);
    var prev = 'boca',
      cab = 'cres',
      rx = 0,
      ry = 0;
    for (var i = 1; i <= nv; i++) {
      z = -(pr + (i - 1) * dz);
      var run = (i === 1 ? pr : dz) / pte,
        lz = Math.min(run / 2, 170),
        dir = i % 2 ? -1 : 1,
        m = 'c' + i;
      nod(m, 'Curva ' + i, rx + dir * 0 + 20, -lz, z + (i === 1 ? pr : dz) / 2);
      nod('a' + i, 'Acceso Nv ' + i, 60, 0, z);
      nod('f' + i, 'Fondo Nv ' + i, L + 80, 0, z);
      ram('ra' + i, 'Rampa ' + i + 'A', prev, m, Object.assign({}, sup, { L: Math.round(run / 2) }));
      ram('rb' + i, 'Rampa ' + i + 'B', m, 'a' + i, Object.assign({}, sup, { L: Math.round(run / 2) }));
      ram('nv' + i, 'Galería Nv ' + i, 'a' + i, 'f' + i, Object.assign({}, sup, { X: 0.5 }));
      ram('ch' + i, i === 1 ? 'Chimenea principal' : 'Chimenea Nv ' + i + '–' + (i - 1), 'f' + i, cab, {
        forma: 'circ',
        w: D,
        sup: 'rb',
        X: 1
      });
      cab = 'f' + i;
      prev = 'a' + i;
      rx = 60;
    }
    return { nodos: N, ramas: B };
  }

  /* Redes grandes: la base admite 60 kB por registro. A partir de 25 kB los nodos y ramas viajan comprimidos en `gz`; nombre, fecha y criterios quedan a la vista. */
  function columnas(F) {
    var C = {};
    F.forEach(function (f, i) {
      Object.keys(f).forEach(function (k) {
        if (f[k] === undefined) return;
        /* v: valores seguidos; i: a qué filas pertenecen, solo si no están en todas */
        var c = (C[k] = C[k] || { v: [], i: [] });
        c.v.push(f[k]);
        c.i.push(i);
      });
    });
    Object.keys(C).forEach(function (k) {
      if (C[k].i.length === F.length) delete C[k].i;
      C[k] = breve(C[k]);
    });
    return { n: F.length, c: C };
  }
  /* números y textos acabados en número (N12, Crucero 4) se guardan como diferencia con el anterior; si algo no
     vuelve idéntico, la columna viaja tal cual */
  function breve(c) {
    var num = c.v.every(function (x) {
        return typeof x === 'number' && isFinite(x) && Math.abs(x) < 1e9;
      }),
      txt =
        !num &&
        c.v.every(function (x) {
          return typeof x === 'string' && /[0-9]$/.test(x);
        }),
      r = { d: [] },
      ant = 0;
    if (!num && !txt) return c;
    if (c.i) r.i = c.i;
    if (num)
      r.e = c.v.every(function (x) {
        return x === Math.round(x * 10) / 10;
      })
        ? 10
        : 100;
    else r.t = [];
    c.v.forEach(function (x) {
      var m = txt && /^(.*?)([0-9]+)$/.exec(x),
        n = num ? Math.round(x * r.e) : +m[2];
      if (txt) r.t.push(m[1]);
      r.d.push(n - ant);
      ant = n;
    });
    return extensa(r).v.every(function (x, i) {
      return x === c.v[i];
    })
      ? r
      : c;
  }
  function extensa(c) {
    if (!c.d) return c;
    var n = 0;
    return {
      i: c.i,
      v: c.d.map(function (d, i) {
        n += d;
        return c.t ? c.t[i] + n : n / c.e;
      })
    };
  }
  function filas(T) {
    var F = [];
    for (var i = 0; i < T.n; i++) F.push({});
    Object.keys(T.c).forEach(function (k) {
      var c = extensa(T.c[k]);
      c.v.forEach(function (v, j) {
        F[c.i ? c.i[j] : j][k] = v;
      });
    });
    return F;
  }
  async function empaca(P) {
    var j = JSON.stringify({ nodos: P.nodos, ramas: P.ramas, labores: P.labores, tajos: P.tajos });
    if (j.length < 25000 || typeof CompressionStream === 'undefined') return P;
    /* las muy grandes van por columnas: los mismos datos ocupan menos de la mitad */
    if (j.length > 300000)
      j = JSON.stringify({
        nodosC: columnas(P.nodos),
        ramasC: columnas(P.ramas),
        labores: P.labores,
        tajosC: P.tajos && P.tajos.length ? columnas(P.tajos) : undefined
      });
    var b = new Uint8Array(
        await new Response(new Blob([j]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()
      ),
      t = '';
    for (var i = 0; i < b.length; i += 8192) t += String.fromCharCode.apply(null, b.subarray(i, i + 8192));
    var o = Object.assign({}, P, { gz: btoa(t) });
    delete o.nodos;
    delete o.ramas;
    delete o.labores;
    delete o.tajos;
    return o;
  }
  async function desempaca(d) {
    if (!d || !d.gz) return d;
    var t = atob(d.gz),
      b = new Uint8Array(t.length);
    for (var i = 0; i < t.length; i++) b[i] = t.charCodeAt(i);
    var rd = new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(),
      dec = new TextDecoder(),
      s = '';
    for (;;) {
      var x = await rd.read();
      if (x.done) break;
      s += dec.decode(x.value, { stream: true });
      if (s.length > 8e6) throw new Error('red demasiado grande');
    }
    var o = Object.assign({}, d, JSON.parse(s + dec.decode()));
    if (o.nodosC) o.nodos = filas(o.nodosC);
    if (o.ramasC) o.ramas = filas(o.ramasC);
    if (o.tajosC) o.tajos = filas(o.tajosC);
    delete o.tajosC;
    delete o.nodosC;
    delete o.ramasC;
    delete o.gz;
    return o;
  }
  /* ---------- aforos desde archivo ----------
   Lee un CSV (Excel, instrumento o la propia descarga de la app). est: estaciones {k,n,A}; hoy: AAAA-MM-DD.
   Devuelve filas listas para revisar y, aparte, lo que no se pudo usar con su motivo. */
  function llano(s) {
    return String(s == null ? '' : s)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/\s+/g, ' ');
  }
  function celdas(txt, sep) {
    var R = [],
      r = [],
      c = '',
      q = false;
    for (var i = 0; i < txt.length; i++) {
      var x = txt[i];
      if (q) {
        if (x === '"') {
          if (txt[i + 1] === '"') {
            c += '"';
            i++;
          } else q = false;
        } else c += x;
      } else if (x === '"') q = true;
      else if (x === sep) {
        r.push(c);
        c = '';
      } else if (x === '\n') {
        r.push(c);
        R.push(r);
        r = [];
        c = '';
      } else if (x !== '\r') c += x;
    }
    if (c || r.length) {
      r.push(c);
      R.push(r);
    }
    return R;
  }
  function cifra(s) {
    s = String(s == null ? '' : s)
      .trim()
      .replace(/^'/, '')
      .replace(/[\s\u00a0]/g, '');
    if (!s || s === '-' || s === '—') return null;
    var a = s.lastIndexOf(','),
      b = s.lastIndexOf('.');
    if (a >= 0 && b >= 0) s = a > b ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else s = s.replace(',', '.');
    return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(s) ? +s : NaN;
  }
  function diaDe(s) {
    s = String(s || '')
      .trim()
      .split(/[ T]/)[0];
    var m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})$/.exec(s),
      y,
      o,
      d;
    if (m) {
      y = +m[1];
      o = +m[2];
      d = +m[3];
    } else {
      m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/.exec(s);
      if (!m) return null;
      y = +m[3];
      o = +m[2];
      d = +m[1];
    }
    var t = new Date(Date.UTC(y, o - 1, d));
    if (t.getUTCMonth() !== o - 1 || t.getUTCDate() !== d) return null;
    return t.toISOString().slice(0, 10);
  }
  var COLS = [
    ['fecha', /^(fecha|date|dia)/],
    ['turno', /^(turno|guardia|shift)/],
    ['est', /^(estacion|station|punto|via|labor)/],
    ['q', /^(caudal|flow|q\b)/],
    ['v', /^(velocidad|vel\b|velocity|v\b)/],
    ['A', /^(seccion|area)/],
    ['o2', /^(o2|oxigeno)/],
    ['co2', /^co2/],
    ['co', /^(co\b|co_|monoxido)/],
    ['no2', /^no2/],
    ['h2s', /^h2s/],
    ['temp', /^(temp|bulbo seco)/],
    ['bh', /^bulbo.?humedo/],
    ['dpm', /^(hollin|dpm)/],
    ['vent', /^ventilador/],
    ['acc', /^accion/],
    ['quien', /^(midio|quien|responsable|medido por)/],
    ['anul', /^anulado/],
    ['id', /^id$/]
  ];
  function leerAforos(txt, est, hoy) {
    var r = { filas: [], mal: [], vacias: 0, anuladas: 0, err: '' };
    txt = String(txt || '')
      .replace(/^\ufeff/, '')
      .replace(/\r\n?/g, '\n');
    var l1 = '',
      ls = txt.split('\n');
    for (var i = 0; i < ls.length && !l1; i++) l1 = ls[i].trim();
    var sep = [';', '\t', ',']
      .map(function (s) {
        return [s, l1.split(s).length];
      })
      .sort(function (a, b) {
        return b[1] - a[1];
      })[0];
    if (!l1 || sep[1] < 2) {
      r.err = 'El archivo no tiene columnas separadas';
      return r;
    }
    var T = celdas(txt, sep[0]).filter(function (x) {
        return x.some(function (c) {
          return c.trim();
        });
      }),
      H = T.shift().map(llano),
      ix = {};
    COLS.forEach(function (c) {
      H.forEach(function (h, j) {
        if (ix[c[0]] == null && c[1].test(h.replace(/^co_ppm/, 'co '))) ix[c[0]] = j;
      });
    });
    if (ix.fecha == null || ix.est == null) {
      r.err = 'Faltan las columnas fecha y estación';
      return r;
    }
    if (ix.v == null && ix.q == null && ix.co == null && ix.o2 == null && ix.no2 == null) {
      r.err = 'No hay ninguna columna de medición';
      return r;
    }
    if (T.length > 3000) {
      r.err = 'El archivo pasa de 3000 filas: divídelo';
      return r;
    }
    var hu = function (k) {
        return ix[k] == null ? '' : H[ix[k]].replace(/³/g, '3').replace(/[\s_\/().\[\]-]+/g, '');
      },
      uv = /ms$/.test(hu('v')) ? 60 : /(ftmin|fpm|piemin)/.test(hu('v')) ? 0.3048 : 1,
      uq = /m3s$/.test(hu('q')) ? 60 : /(cfm|ft3min)/.test(hu('q')) ? 1 / CFM : 1;
    r.unidad = { v: uv, q: uq };
    /* «1.200» en un archivo en español puede ser 1,2 o 1200: no se adivina */
    var mil =
      sep[0] === ';' ? /^[1-9]\d{0,2}\.\d{3}$/ : sep[0] === ',' ? /^[1-9]\d{0,2},\d{3}$/ : /^[1-9]\d{0,2}[.,]\d{3}$/;
    var N = {};
    est.forEach(function (e) {
      var k = llano(e.n);
      N[k] = N[k] ? 'rep' : e;
    });
    T.forEach(function (c, j) {
      var g = function (k) {
          return ix[k] == null
            ? ''
            : String(c[ix[k]] == null ? '' : c[ix[k]])
                .trim()
                .replace(/^'(?=[=+\-@])/, '');
        },
        no = function (t) {
          r.mal.push({ f: j + 2, n: g('est'), t: t });
        },
        o = {},
        mala = '',
        ambi = '';
      if (g('anul')) {
        r.anuladas++;
        return;
      }
      ['q', 'v', 'A', 'o2', 'co', 'no2', 'co2', 'h2s', 'temp', 'bh', 'dpm'].forEach(function (k) {
        var x = cifra(g(k));
        if (x !== x || (x != null && x < 0 && k !== 'temp' && k !== 'bh')) mala = mala || g(k);
        if (mil.test(g(k))) ambi = ambi || g(k);
        o[k] = x == null || x !== x ? '' : x;
      });
      if (mala) {
        no('«' + mala.slice(0, 20) + '» no es un número válido');
        return;
      }
      if (ambi) {
        no('«' + ambi + '» puede leerse de dos formas: escríbelo sin separador de miles');
        return;
      }
      if (
        ['q', 'v', 'o2', 'co', 'no2', 'co2', 'h2s', 'temp', 'bh', 'dpm'].every(function (k) {
          return o[k] === '';
        })
      ) {
        r.vacias++;
        return;
      }
      var e = N[llano(g('est'))];
      if (!e) {
        no('esa estación no está en el modelo');
        return;
      }
      if (e === 'rep') {
        no('hay varias estaciones con ese nombre');
        return;
      }
      o.fecha = diaDe(g('fecha'));
      if (!o.fecha) {
        no('fecha no válida; usa día/mes/año');
        return;
      }
      if (o.fecha > hoy) {
        no('la fecha es futura');
        return;
      }
      if (!(o.A > 0)) o.A = +(+e.A).toFixed(2);
      if (o.v !== '') o.v = +(o.v * uv).toFixed(3);
      else if (o.q !== '' && o.A > 0) o.v = +((o.q * uq) / o.A).toFixed(3);
      delete o.q;
      if (o.v !== '' && o.v > 1800) {
        no('la velocidad pasa de 30 m/s: revisa la unidad');
        return;
      }
      if (o.o2 !== '' && o.o2 > 25) {
        no('el oxígeno pasa de 25 %');
        return;
      }
      o.est = e.k;
      o.estN = e.n;
      o.turno = /^(n|2)/.test(llano(g('turno'))) ? 'Noche' : 'Día';
      o.acc = g('acc').slice(0, 200);
      o.quien = g('quien').slice(0, 60);
      var ve = llano(g('vent'));
      if (ve) o.vent = /^(off|apag|no)/.test(ve) ? 'off' : 'on';
      if (g('id')) o.idA = g('id');
      r.filas.push(o);
    });
    r.filas.sort(function (a, b) {
      return a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : a.turno === b.turno ? 0 : a.turno === 'Día' ? -1 : 1;
    });
    return r;
  }
  /* qué tan bien representa el modelo a la mina: pares {q: medido, m: modelo} */
  function ajuste(f) {
    if (!f.length) return null;
    var s = 0,
      a = 0,
      d = 0,
      x = 0;
    f.forEach(function (p) {
      var e = ((p.q - p.m) / p.m) * 100;
      s += e;
      a += Math.abs(e);
      if (Math.abs(e) <= 15) d++;
      x = Math.max(x, Math.abs(e));
    });
    return { n: f.length, medio: a / f.length, sesgo: s / f.length, dentro: d, max: x };
  }
  root.VENT = {
    leerAforos: leerAforos,
    ajuste: ajuste,
    empaca: empaca,
    desempaca: desempaca,
    velMin: velMin,
    tendencia: tendencia,
    gases: gases,
    fuenteDisparo: fuenteDisparo,
    energia: energia,
    diamEcon: diamEcon,
    leerDXF: leerDXF,
    segmentosDXF: segmentosDXF,
    ejesARed: ejesARed,
    generar: generar,
    afin: afin,
    puntosDe: puntosDe,
    hayPts: hayPts,
    NORMAS: NORMAS,
    ESCALARES: ESCALARES,
    criterios: criterios,
    porPersona: porPersona,
    factorMadera: factorMadera,
    densidad: densidad,
    area: area,
    perim: perim,
    hpEf: hpEf,
    reqLabor: reqLabor,
    reqMina: reqMina,
    KS: KS,
    kDe: kDe,
    resistencia: resistencia,
    curvaDe: curvaDe,
    pVent: pVent,
    resolver: resolver,
    calidad: calidad,
    DUCTOS: DUCTOS,
    DIAM: DIAM,
    ducto: ducto,
    elegirDucto: elegirDucto,
    motor: motor,
    sistemaAux: sistemaAux,
    sistemaMain: sistemaMain,
    reingreso: reingreso,
    evalua: evalua,
    CFM: CFM
  };
})(typeof window !== 'undefined' ? window : globalThis);
