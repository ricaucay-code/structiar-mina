/* Turnos, disparos y equipos: cálculos que usan varias pantallas */
(function () {
  'use strict';
  var MINA = window.MINA;
  var addDays = MINA.addDays,
    arr = MINA.arr,
    cfg = MINA.cfg,
    D = MINA.D,
    num = MINA.num,
    ymd = MINA.ymd,
    z = MINA.z;

  /* ================= turnos ================= */
  function H() {
    return cfg().turnoHoras;
  }
  function INT() {
    return cfg().intervalo;
  }
  function sNames() {
    return H() === 8 ? ['T1', 'T2', 'T3'] : ['Día', 'Noche'];
  }
  function sLabel(i) {
    return 'Turno ' + (sNames()[i] || '');
  }
  function sHours(i) {
    var a = (cfg().inicio + i * H()) % 24,
      b = (a + H()) % 24;
    return z(a) + ':00–' + z(b) + ':00';
  }
  function nowShift() {
    var d = new Date(),
      h = d.getHours() + d.getMinutes() / 60,
      rel = h - cfg().inicio,
      f = ymd(d);
    if (rel < 0) {
      rel += 24;
      var y = new Date(d);
      y.setDate(y.getDate() - 1);
      f = ymd(y);
    }
    var i = Math.floor(rel / H());
    return { fecha: f, idx: i, horas: rel - i * H() };
  }
  function tk(f, i) {
    return f + '_' + i;
  }
  function tGet(f, i) {
    return D.turnos[tk(f, i)] || { id: tk(f, i), fecha: f, i: i, plan: { av: 0, t: 0, dis: 0 }, cierre: '' };
  }
  function ctrlsOf(f, i) {
    return arr('controles')
      .filter(function (c) {
        return c.fecha === f && +c.i === +i;
      })
      .sort(function (a, b) {
        return a.h - b.h;
      });
  }
  function shotsOf(f, i) {
    return arr('disparos').filter(function (d) {
      return d.fecha === f && +d.turno === +i;
    });
  }
  function realOf(f, i) {
    var sh = shotsOf(f, i),
      av = 0;
    sh.forEach(function (d) {
      av += num(d.avance);
    });
    var cs = ctrlsOf(f, i),
      last = cs[cs.length - 1];
    return { av: av, dis: sh.length, t: last ? num(last.t) : 0, shots: sh, ctrls: cs };
  }
  function ratioClass(r) {
    return r >= 0.95 ? 'ok' : r >= 0.8 ? 'warn' : 'bad';
  }
  function prevShift(f, i) {
    return i > 0 ? { f: f, i: i - 1 } : { f: addDays(f, -1), i: 24 / H() - 1 };
  }
  function dayTotals(f) {
    var o = { av: 0, t: 0, dis: 0, pl: 0, effs: [] };
    for (var i = 0; i < 24 / H(); i++) {
      var r = realOf(f, i);
      o.av += r.av;
      o.t += r.t;
      o.dis += r.dis;
      o.pl += num(tGet(f, i).plan.av);
      r.shots.filter(conPerf).forEach(function (d) {
        o.effs.push(calc(d).eff);
      });
    }
    o.eff = o.effs.length ? avg(o.effs) : null;
    return o;
  }
  function avg(a) {
    return (
      a.reduce(function (x, y) {
        return x + y;
      }, 0) / a.length
    );
  }

  /* ================= voladura ================= */
  /* costo de cada disparo con los precios unitarios de la mina (config.costos, opcional). null si no hay precios. */
  var COSTK = [
    ['Exp', 'exp', 'Explosivo'],
    ['Acc', 'acc', 'Accesorios'],
    ['Perf', 'perf', 'Perforación'],
    ['Fijo', 'fijo', 'Mano de obra y equipo']
  ];
  function precios() {
    var C = cfg().costos || {},
      p = {};
    COSTK.forEach(function (k) {
      p[k[1]] = Math.max(0, num(C[k[1]]));
    });
    return p.exp || p.acc || p.perf || p.fijo ? p : null;
  }
  function costoDisp(d, p) {
    p = p || precios();
    if (!p) return null;
    var tal = num(d.tal),
      talc = num(d.talc) || tal;
    var o = { exp: num(d.kg) * p.exp, acc: talc * p.acc, perf: tal * num(d.perf) * p.perf, fijo: p.fijo };
    o.total = o.exp + o.acc + o.perf + o.fijo;
    o.av = num(d.avance);
    o.cpm = o.av > 0 ? o.total / o.av : null;
    return o;
  }
  function costoSum(L) {
    var p = precios();
    if (!p) return null;
    var s = { exp: 0, acc: 0, perf: 0, fijo: 0, total: 0, av: 0, n: 0 };
    L.forEach(function (d) {
      var c = costoDisp(d, p);
      ['exp', 'acc', 'perf', 'fijo', 'total', 'av'].forEach(function (k) {
        s[k] += c[k];
      });
      s.n++;
    });
    s.cpm = s.av > 0 ? s.total / s.av : null;
    return s;
  }
  /* sección: la misma fórmula del diseño (motor Pro, bóveda semicircular) en registro, QAQC e informes; los tajos van rectangulares */
  function secForma(frId) {
    var f = D.frentes && D.frentes[frId];
    return f && f.tipo === 'Tajo' ? 'rect' : 'herradura';
  }
  /* densidad propia del frente (sulfuros masivos, mineral pesado); si no hay, la de la mina */
  function densFr(f) {
    var x = f ? num(f.dens) : 0;
    return x > 0 ? x : cfg().dens;
  }
  function calc(d) {
    var perf = num(d.perf),
      av = num(d.avance),
      area = MINA.secArea(num(d.ancho), num(d.alto), secForma(d.frente)),
      vol = area * av,
      kg = num(d.kg);
    return {
      eff: perf > 0 ? (av / perf) * 100 : 0,
      area: area,
      vol: vol,
      ton: vol * densFr(D.frentes[d.frente]),
      fc: vol > 0 ? kg / vol : 0,
      kgm: av > 0 ? kg / av : 0
    };
  }
  /* sin largo perforado no hay eficiencia: el disparo no entra en promedios ni en alertas */
  function conPerf(d) {
    return num(d.perf) > 0;
  }
  function effClass(e) {
    return e >= 90 ? 'ok' : e >= 85 ? 'warn' : 'bad';
  }
  function effWord(e) {
    return e >= 95 ? 'Bueno' : e >= 90 ? 'Aceptable' : e >= 85 ? 'Revisar' : 'Problema';
  }

  /* ================= equipos ================= */
  /* Indicadores de equipos (7 días, 168 h): las horas de mantenimiento (fallas y mantenimiento programado) bajan la
   disponibilidad física; las esperas operativas (falta de operador, equipo en espera) bajan la utilización. */
  var CAUSA_OPER = ['Falta de operador', 'En espera'];
  function esOper(p) {
    return p.tipo === 'espera' || CAUSA_OPER.indexOf(p.causa) >= 0;
  }
  /* MTBF y MTTR solo con fallas (correctivo): el mantenimiento programado baja la disponibilidad pero no es una falla */
  function esProg(p) {
    return p.causa === 'Mantenimiento programado';
  }
  function eqKpi(eqId) {
    var to = Date.now(),
      from = to - 7 * 864e5,
      HT = 168,
      HM = 0,
      HP = 0,
      HE = 0,
      nF = 0;
    arr('paradas').forEach(function (p) {
      if (p.equipo !== eqId) return;
      var a = Math.max(new Date(p.inicio).getTime(), from),
        b = Math.min(p.fin ? new Date(p.fin).getTime() : to, to);
      if (b <= a) return;
      var hh = (b - a) / 36e5;
      if (esOper(p)) HE += hh;
      else {
        HM += hh;
        if (esProg(p)) HP += hh;
        else nF++;
      }
    });
    HM = Math.min(HT, HM);
    HP = Math.min(HM, HP);
    HE = Math.min(HT - HM, HE);
    var HD = HT - HM,
      HO = HD - HE,
      HC = HM - HP;
    return {
      HT: HT,
      HM: HM,
      HP: HP,
      HC: HC,
      HE: HE,
      HO: HO,
      nF: nF,
      DF: HD / HT,
      UT: HD > 0 ? HO / HD : 0,
      MTTR: nF ? HC / nF : null,
      MTBF: nF ? HO / nF : null
    };
  }
  function downHours(eqId, from, to) {
    var h = 0;
    arr('paradas').forEach(function (p) {
      if (p.equipo !== eqId || esOper(p)) return;
      var a = Math.max(new Date(p.inicio).getTime(), from),
        b = Math.min(p.fin ? new Date(p.fin).getTime() : Date.now(), to);
      if (b > a) h += (b - a) / 3600000;
    });
    return h;
  }
  function availability(eqId) {
    return eqKpi(eqId).DF;
  }
  var EST = { op: ['Operativo', 'ok'], rep: ['Parado', 'bad'], std: ['En espera', 'n'] };

  /* lo que usan otros archivos */
  Object.assign(MINA, {
    availability: availability,
    avg: avg,
    calc: calc,
    conPerf: conPerf,
    COSTK: COSTK,
    costoDisp: costoDisp,
    costoSum: costoSum,
    ctrlsOf: ctrlsOf,
    dayTotals: dayTotals,
    densFr: densFr,
    downHours: downHours,
    effClass: effClass,
    effWord: effWord,
    eqKpi: eqKpi,
    esOper: esOper,
    esProg: esProg,
    EST: EST,
    H: H,
    INT: INT,
    nowShift: nowShift,
    precios: precios,
    prevShift: prevShift,
    ratioClass: ratioClass,
    realOf: realOf,
    secForma: secForma,
    shotsOf: shotsOf,
    sHours: sHours,
    sLabel: sLabel,
    sNames: sNames,
    tGet: tGet,
    tk: tk
  });
})();
