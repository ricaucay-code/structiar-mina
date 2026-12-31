/* Structiar · antes y después. Funciones puras: comparan dos periodos de la mina y no guardan nada.
   Los periodos pueden durar distinto, así que nada se compara en totales: todo va por turno con registro, por disparo
   o como razón (avance entre perforado, kilos entre metros).
   Un cambio solo se da por claro si supera la variación normal de los datos (prueba t de Welch, |t| de 2 o más) y hay al
   menos 10 registros en cada periodo. El aire se compara en las vías medidas en los dos periodos y usa un 5 %, que es
   lo que puede variar un aforo con anemómetro. La comparación mide el cambio; no prueba qué lo causó. */
(function (root) {
  'use strict';
  var MIN = 10,
    VIAS = 3,
    AFORO = 0.05;
  function n(v) {
    v = +v;
    return isFinite(v) ? v : 0;
  }
  function suma(L, f) {
    return L.reduce(function (a, x) {
      return a + f(x);
    }, 0);
  }
  function mas(f, k) {
    return new Date(Date.parse(f + 'T12:00:00Z') + k * 864e5).toISOString().slice(0, 10);
  }
  function dias(a, b) {
    return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5) + 1;
  }
  function dentro(L, p) {
    return (L || []).filter(function (x) {
      return x.fecha >= p.ini && x.fecha <= p.fin;
    });
  }
  function turno(fecha, i) {
    return fecha + '_' + n(i);
  }

  /* dos periodos para empezar: 30 días contra los 30 anteriores o, con menos historia, las dos mitades de lo que hay */
  function propuesta(primera, hoy) {
    var total = primera && primera < hoy ? dias(primera, hoy) : 0,
      largo = total >= 60 || total < 2 ? 30 : Math.floor(total / 2),
      corte = mas(hoy, -largo);
    return { antes: { ini: mas(corte, 1 - largo), fin: corte }, despues: { ini: mas(corte, 1), fin: hoy } };
  }
  /* devuelve el problema en palabras o '' */
  function revisa(antes, despues) {
    function mal(p) {
      return !/^\d{4}-\d{2}-\d{2}$/.test(p.ini || '') || !/^\d{4}-\d{2}-\d{2}$/.test(p.fin || '');
    }
    if (mal(antes) || mal(despues)) return 'Completa las cuatro fechas.';
    if (antes.ini > antes.fin || despues.ini > despues.fin) return 'Cada periodo debe empezar antes de terminar.';
    if (antes.fin >= despues.ini) return 'El periodo «Después» debe empezar cuando ya terminó «Antes».';
    if (dias(antes.ini, antes.fin) > 366 || dias(despues.ini, despues.fin) > 366)
      return 'Cada periodo puede durar hasta un año.';
    return '';
  }

  /* media y varianza de una muestra */
  function muestra(L) {
    var N = L.length,
      m = N
        ? suma(L, function (x) {
            return x;
          }) / N
        : 0;
    return {
      n: N,
      m: m,
      v:
        N > 1
          ? suma(L, function (x) {
              return (x - m) * (x - m);
            }) /
            (N - 1)
          : 0
    };
  }
  /* 1 sube, -1 baja, 0 no se distingue de la variación normal, null pocos datos */
  function cambioClaro(A, B) {
    var a = muestra(A),
      b = muestra(B);
    if (a.n < MIN || b.n < MIN) return null;
    var dif = b.m - a.m,
      error = Math.sqrt(a.v / a.n + b.v / b.n);
    if (Math.abs(dif) < 1e-9 || Math.abs(dif) < 2 * error) return 0;
    return dif > 0 ? 1 : -1;
  }

  /* d: {disparos, controles}; o: {esTajo(frente), costo(disparo) -> USD o null} */
  function resumen(d, p, o) {
    var todos = dentro(d.disparos, p),
      dis = todos.filter(function (x) {
        return !o.esTajo(x.frente);
      }),
      ctl = dentro(d.controles, p),
      porTurno = {},
      horas = {},
      toneladas = {},
      causas = {};
    todos.concat(ctl).forEach(function (x) {
      porTurno[turno(x.fecha, x.turno != null ? x.turno : x.i)] = 0;
    });
    dis.forEach(function (x) {
      porTurno[turno(x.fecha, x.turno)] += n(x.avance);
    });
    ctl
      .slice()
      .sort(function (a, b) {
        return n(a.h) - n(b.h);
      })
      .forEach(function (c) {
        var k = turno(c.fecha, c.i),
          h = c.causa ? Math.max(0, n(c.min)) / 60 : 0;
        horas[k] = (horas[k] || 0) + h;
        toneladas[k] = n(c.t);
        if (h) causas[c.causa] = (causas[c.causa] || 0) + h;
      });
    function valores(m) {
      return Object.keys(m).map(function (k) {
        return m[k];
      });
    }
    var perf = dis.filter(function (x) {
        return n(x.perf) > 0;
      }),
      kg = dis.filter(function (x) {
        return n(x.kg) > 0 && n(x.avance) > 0;
      }),
      costo = dis
        .map(function (x) {
          return { c: o.costo(x), av: n(x.avance) };
        })
        .filter(function (x) {
          return x.c != null && x.av > 0;
        });
    function razon(L, arriba, abajo, por) {
      var b = suma(L, abajo);
      return {
        v: b > 0 ? (suma(L, arriba) / b) * por : null,
        M: L.map(function (x) {
          return (arriba(x) / abajo(x)) * por;
        })
      };
    }
    function media(L) {
      return { v: L.length ? muestra(L).m : null, M: L };
    }
    function avance(x) {
      return n(x.avance);
    }
    return {
      turnos: Object.keys(porTurno).length,
      conControl: Object.keys(horas).length,
      disparos: dis.length,
      metros: suma(dis, avance),
      causas: causas,
      datos: {
        avTurno: media(valores(porTurno)),
        eff: razon(
          perf,
          avance,
          function (x) {
            return n(x.perf);
          },
          100
        ),
        avDisparo: media(dis.map(avance)),
        horas: media(valores(horas)),
        ton: media(valores(toneladas)),
        kgm: razon(
          kg,
          function (x) {
            return n(x.kg);
          },
          avance,
          1
        ),
        costo: razon(
          costo,
          function (x) {
            return x.c;
          },
          function (x) {
            return x.av;
          },
          1
        )
      }
    };
  }

  /* mejor: 1 si conviene que suba, -1 si conviene que baje, 0 si depende de la roca o del plan */
  var FILAS = [
    { k: 'avTurno', l: 'Avance de desarrollo', u: 'm por turno', d: 2, mejor: 1 },
    { k: 'eff', l: 'Eficiencia de avance', u: '%', d: 1, mejor: 1 },
    { k: 'avDisparo', l: 'Avance por disparo', u: 'm', d: 2, mejor: 1 },
    { k: 'horas', l: 'Horas perdidas', u: 'h por turno', d: 2, mejor: -1 },
    { k: 'ton', l: 'Extracción', u: 't por turno', d: 1, mejor: 1 },
    { k: 'kgm', l: 'Explosivo por metro', u: 'kg/m', d: 1, mejor: 0 },
    { k: 'costo', l: 'Costo directo por metro', u: 'USD/m', d: 0, mejor: -1 }
  ];
  function lectura(signo, mejor) {
    if (signo == null) return 'pocos';
    if (!signo) return 'igual';
    if (!mejor) return 'cambia';
    return signo === mejor ? 'mejora' : 'empeora';
  }
  function fila(f, a, b) {
    var signo = cambioClaro(a.M, b.M),
      dif = b.v - a.v;
    /* si el total y el promedio por registro no van hacia el mismo lado, no hay un cambio que afirmar */
    if (signo && dif * signo <= 0) signo = 0;
    return {
      k: f.k,
      l: f.l,
      u: f.u,
      d: f.d,
      a: a.v,
      b: b.v,
      dif: dif,
      pct: a.v > 0 ? (dif / a.v) * 100 : null,
      nA: a.M.length,
      nB: b.M.length,
      est: lectura(signo, f.mejor)
    };
  }

  function caudal(m) {
    if (m.q != null && m.q !== '') return n(m.q);
    return m.v != null && m.v !== '' && n(m.A) > 0 ? n(m.v) * n(m.A) : null;
  }
  /* por vía: caudal medio del periodo y si la última medición llegó a lo requerido ese día */
  function vias(aforos, p) {
    var V = {};
    dentro(aforos, p).forEach(function (m) {
      var q = caudal(m);
      if (m.anul || !m.est || q == null) return;
      var v = (V[m.est] = V[m.est] || { q: [], fecha: '', ts: 0, cumple: null });
      v.q.push(q);
      if (m.fecha < v.fecha || (m.fecha === v.fecha && n(m.ts) < v.ts)) return;
      v.fecha = m.fecha;
      v.ts = n(m.ts);
      v.cumple = m.plan && n(m.plan.q) > 0 ? q >= n(m.plan.q) * 0.995 : null;
    });
    return V;
  }
  function aire(aforos, antes, despues) {
    var A = vias(aforos, antes),
      B = vias(aforos, despues),
      iguales = Object.keys(A).filter(function (k) {
        return B[k];
      }),
      conPlan = iguales.filter(function (k) {
        return A[k].cumple != null && B[k].cumple != null;
      }),
      R = [];
    function total(V) {
      return suma(iguales, function (k) {
        return muestra(V[k].q).m;
      });
    }
    function cumplen(V) {
      return conPlan.filter(function (k) {
        return V[k].cumple;
      }).length;
    }
    function agrega(l, u, a, b, N, signo, mejor) {
      R.push({
        l: l,
        u: u,
        d: 0,
        a: a,
        b: b,
        dif: b - a,
        pct: a > 0 ? ((b - a) / a) * 100 : null,
        nA: N,
        nB: N,
        est: lectura(N < VIAS ? null : signo, mejor)
      });
    }
    if (iguales.length) {
      var qa = total(A),
        qb = total(B),
        r = qa > 0 ? qb / qa - 1 : 0;
      agrega('Aire en las mismas vías', 'm³/min', qa, qb, iguales.length, Math.abs(r) < AFORO ? 0 : r > 0 ? 1 : -1, 0);
    }
    if (conPlan.length) {
      var ca = (cumplen(A) / conPlan.length) * 100,
        cb = (cumplen(B) / conPlan.length) * 100;
      agrega('Vías con el aire requerido', '%', ca, cb, conPlan.length, cb > ca ? 1 : cb < ca ? -1 : 0, 1);
    }
    return { filas: R, vias: iguales.length, antes: Object.keys(A).length, despues: Object.keys(B).length };
  }

  /* d: {disparos, controles, aforos} de los dos periodos */
  function compara(d, antes, despues, o) {
    var A = resumen(d, antes, o),
      B = resumen(d, despues, o),
      W = aire(d.aforos, antes, despues),
      filas = FILAS.filter(function (f) {
        var a = A.datos[f.k].v,
          b = B.datos[f.k].v;
        return a != null && b != null && !(f.k === 'ton' && !a && !b);
      }).map(function (f) {
        return fila(f, A.datos[f.k], B.datos[f.k]);
      });
    var nombres = {};
    Object.keys(A.causas)
      .concat(Object.keys(B.causas))
      .forEach(function (k) {
        nombres[k] = 1;
      });
    return {
      antes: A,
      despues: B,
      aire: W,
      filas: filas.concat(W.filas),
      causas: Object.keys(nombres)
        .map(function (k) {
          return {
            causa: k,
            a: A.conControl ? n(A.causas[k]) / A.conControl : null,
            b: B.conControl ? n(B.causas[k]) / B.conControl : null
          };
        })
        .sort(function (x, y) {
          return Math.max(n(y.a), n(y.b)) - Math.max(n(x.a), n(x.b));
        })
    };
  }
  root.COMPARA = {
    MIN: MIN,
    dias: dias,
    propuesta: propuesta,
    revisa: revisa,
    compara: compara
  };
})(typeof window !== 'undefined' ? window : globalThis);
