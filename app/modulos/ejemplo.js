/* Datos de la mina de ejemplo */
(function () {
  'use strict';
  var MINA = window.MINA;
  var addDays = MINA.addDays,
    arr = MINA.arr,
    cfg = MINA.cfg,
    COLL = MINA.COLL,
    D = MINA.D,
    toast = MINA.toast,
    ui = MINA.ui,
    ymd = MINA.ymd,
    clean = MINA.clean,
    putCfg = MINA.putCfg,
    wErr = MINA.wErr,
    saveLocal = MINA.saveLocal,
    schedule = MINA.schedule,
    nowShift = MINA.nowShift,
    tk = MINA.tk;

  /* ================= datos de ejemplo ================= */
  function genDemo() {
    var out = {
      config: {
        nombre: 'Mina ejemplo · Veta Esperanza',
        turnoHoras: 12,
        inicio: 7,
        intervalo: 2,
        dens: 2.7,
        demo: true,
        costos: { exp: 4.5, acc: 2.5, perf: 3, fijo: 120 }
      }
    };
    COLL.forEach(function (c) {
      out[c] = [];
    });
    var savedCfg = D.config;
    D.config = out.config;
    var now = nowShift(),
      today = now.fecha;
    D.config = savedCfg;
    out.config.polv = { kg: 300, fecha: addDays(today, -6) };
    var fr = [
      ['Galería 2 Veta Esperanza N', 'Galería', 2.0, 2.2],
      ['Crucero 120 Sur', 'Crucero', 2.4, 2.4],
      ['Chimenea 3', 'Chimenea', 1.5, 1.5],
      ['Tajo 1 Veta María', 'Tajo', 1.2, 1.8]
    ];
    var RK = ['III', 'II', 'IV', 'III'],
      MT = [40, 40, 15, 0],
      mes = today.slice(0, 7);
    var PZX = [
      [1, 'Mineral', 'Pernos 1,8 m + malla'],
      [1, 'Estéril', 'Pernos 1,8 m'],
      [2, 'Mineral', 'Puntales + enrejado'],
      [3, 'Mineral', 'Puntales']
    ];
    var F = fr.map(function (x, j) {
      var o = {
        id: 'demo-fr' + j,
        nombre: x[0],
        tipo: x[1],
        ancho: x[2],
        alto: x[3],
        activo: true,
        roca: RK[j],
        prior: PZX[j][0],
        geol: PZX[j][1],
        sost: PZX[j][2],
        demo: true
      };
      if (MT[j]) {
        o.metas = {};
        o.metas[mes] = MT[j];
      }
      var eg = MINA.engine(o, RK[j], Object.assign({}, MINA.PRO_DEF, { barra: x[1] === 'Chimenea' ? 5 : 6 }));
      o.diseno = MINA.designSnap(eg);
      out.frentes.push(o);
      return o;
    });
    var pat = [
      [0, 1.8, 1.7, 14],
      [1, 1.8, 1.64, 17],
      [2, 1.5, 1.4, 6],
      [0, 1.8, 1.68, 14],
      [1, 1.8, 1.6, 17]
    ];
    var causes = [
      'Falta de aire comprimido',
      'Equipo parado',
      'Acarreo / volquetes',
      'Falta de agua',
      'Ventilación / gases',
      'Equipo parado',
      'Personal incompleto'
    ];
    var t0 = Date.now(),
      n = 0;
    for (var d = -6; d <= 0; d++) {
      var f = addDays(today, d);
      for (var i = 0; i < 2; i++) {
        if (d === 0 && i > now.idx) continue;
        var tt = { id: tk(f, i), fecha: f, i: i, plan: { av: 3.4, t: 36, dis: 2 }, cierre: '', demo: true };
        /* polvorín: conteo físico al inicio de la semana y dos ingresos con guía */
        if (i === 0 && (d === -5 || d === -2))
          tt.ing = [
            {
              id: 'demo-ing' + d,
              kg: d === -5 ? 400 : 350,
              prod: d === -5 ? 'Emulsión' : 'Dinamita',
              guia: d === -5 ? 'GR-0412' : 'GR-0418',
              ts: t0 - -d * 24 * 3600000
            }
          ];
        out.turnos.push(tt);
        if (d === 0 && i === now.idx) continue;
        var picks =
            ((d + 6) * 2 + i) % 3 === 0
              ? [pat[(d + 6) % 5], pat[(d + 7) % 5], pat[(d + 8) % 5]]
              : [pat[(d + 6 + i) % 5], pat[(d + 8 + i) % 5]],
          av = 0;
        picks.forEach(function (p, j) {
          var fz = F[p[0]],
            jit = (((d * 7 + i * 3 + j * 5) % 5) - 2) * 0.03,
            a = Math.max(0.9, +(p[2] + jit).toFixed(2));
          av += a;
          n++;
          var ds = fz.diseno,
            tal = ds.N + ((n % 3) - 1),
            kgv = +(ds.kg * (0.95 + (n % 5) * 0.06)).toFixed(1),
            shot = {
              id: 'demo-d' + n,
              fecha: f,
              turno: i,
              frente: fz.id,
              barra: ds.barra,
              perf: p[1],
              tal: tal,
              talc: ds.carg + ((n % 3) - 1),
              kg: kgv,
              avance: a,
              ancho: fz.ancho,
              alto: fz.alto,
              nota: '',
              ts: t0 - (-d * 24 + (1 - i) * 12) * 3600000 + j * 600000,
              demo: true
            };
          if (n % 4 !== 0) {
            var ob = 0.04 + (n % 5) * 0.03;
            shot.qa = {
              tal: tal,
              Lm: +(p[1] - (n % 5 === 0 ? 0.12 : 0)).toFixed(2),
              fall: n % 7 === 0 ? 1 : n % 11 === 0 ? 2 : 0,
              anchoR: +(fz.ancho * Math.sqrt(1 + ob)).toFixed(2),
              altoR: +(fz.alto * Math.sqrt(1 + ob)).toFixed(2),
              par: n % 6 === 0 ? 'Regular' : 'Bien',
              frag: n % 9 === 0 ? 'Bancos' : n % 4 === 1 ? 'Regular' : 'Buena',
              obs: '',
              dis: ds,
              tsq: shot.ts + 3600000
            };
          }
          out.disparos.push(shot);
        });
        var cz = causes[(d + 6 + i) % causes.length];
        out.controles.push({
          id: 'demo-c' + f + i,
          fecha: f,
          i: i,
          h: 12,
          av: +av.toFixed(2),
          t: 30 + ((d + i + 8) % 4) * 3,
          dis: picks.length,
          causa: cz,
          min: 30 + (((d + 6) * 7 + i * 11) % 5) * 15,
          nota: '',
          ts: t0 - (-d * 24 + (1 - i) * 12 - 12) * 3600000,
          demo: true
        });
      }
    }
    var shot = {
      id: 'demo-dnow',
      fecha: today,
      turno: now.idx,
      frente: F[1].id,
      barra: 6,
      perf: 1.8,
      tal: 26,
      talc: 24,
      kg: 17,
      avance: 1.42,
      ancho: 2.4,
      alto: 2.4,
      nota: 'Arranque quedó con 10 cm sin romper',
      ts: t0 - 40 * 60000,
      demo: true
    };
    out.disparos.push(shot);
    /* programa semanal (como lo deja «Programar semana»): días pasados cerrados y hoy en curso.
     La chimenea no tiene programa: sus disparos salen como «fuera de programa» en la adherencia. */
    [
      [0, 3.4, 2],
      [1, 3.2, 2]
    ].forEach(function (q) {
      var fz = F[q[0]];
      for (var dd = -6; dd <= 4; dd++) {
        var fd = addDays(today, dd),
          ts = t0 - Math.max(0, -dd) * 864e5;
        out.tareas.push({
          id: 'pl-' + fz.id + '-' + fd,
          titulo: 'Avance ' + fz.nombre + ' · ' + q[2] + ' disparos',
          frente: fz.id,
          tipo: 'Avance',
          fecha: fd,
          plan: { m: q[1], n: q[2] },
          col: dd < 0 ? 'hecho' : dd ? 'prog' : 'curso',
          resp: 'Jefe de guardia',
          prio: 'P2',
          bloq: '',
          origen: 'Plan del mes: meta ' + MT[q[0]] + ' m · ciclo perforar, cargar, ventilar, limpiar, sostener',
          ts: ts,
          creado: ts - 864e5,
          hechoTs: dd < 0 ? ts : undefined,
          demo: true
        });
      }
    });
    /* pizarra de frentes: ayer completo y hoy hasta el turno actual; el turno actual con dos frentes reportados */
    (function () {
      var CY = ['Perforar', 'Cargar', 'Disparar', 'Rezagar', 'Sostener'],
        EJ = {
          Perforar: '1,8 m perforados, 28 taladros',
          Cargar: '17 kg cargados',
          Disparar: 'Disparo de 1,6 m',
          Rezagar: 'Rezaga completa',
          Sostener: '6 pernos y malla'
        },
        Q = {
          Perforar: 'Queda perforado, listo para cargar',
          Cargar: 'Cargado y amarrado',
          Disparar: 'Ventilando',
          Rezagar: 'Frente limpio',
          Sostener: 'Falta un paño de malla'
        };
      var nt = 2,
        k = 0;
      for (var dd = -1; dd <= 0; dd++) {
        var fd = addDays(today, dd);
        for (var ii = 0; ii < nt; ii++) {
          if (dd === 0 && ii > now.idx) continue;
          F.forEach(function (fz, j) {
            if (dd === 0 && ii === now.idx && j > 1) return;
            var st = (k + ii + j * 2 + (dd + 1) * nt) % 5,
              act = CY[st],
              par = j === 2 && dd === -1 && ii === 1,
              pc = act === 'Sostener' && j === 3 ? 60 : 100;
            out.reportes.push({
              id: fd + '_' + ii + '_' + fz.id,
              fecha: fd,
              i: ii,
              frente: fz.id,
              act: par ? 'Parado' : act,
              pct: par ? 100 : pc,
              ej: par ? '' : EJ[act],
              queda: par ? 'Sin agua para perforar' : Q[act],
              sig: par ? act : pc < 100 ? act : CY[(st + 1) % 5],
              causa: par ? 'Falta de agua' : '',
              seg: j === 0 && dd === 0 && ii === 0 ? 'Roca suelta en la corona, se desató' : '',
              ts: t0 - (-dd * 24 + (nt - ii)) * 3600000,
              demo: true
            });
          });
        }
      }
    })();
    out.controles.push({
      id: 'demo-cn2',
      fecha: today,
      i: now.idx,
      h: 2,
      av: 0,
      t: 5,
      dis: 0,
      causa: '',
      min: 0,
      nota: '',
      ts: t0 - 3 * 3600000,
      demo: true
    });
    out.controles.push({
      id: 'demo-cn4',
      fecha: today,
      i: now.idx,
      h: 4,
      av: 1.42,
      t: 9,
      dis: 1,
      causa: 'Falta de agua',
      min: 60,
      nota: 'Bomba del nivel 120 parada',
      tareaId: 'demo-t8',
      ts: t0 - 90 * 60000,
      demo: true
    });
    function T(id, t, fr, tipo, col, resp, dd, prio, ex) {
      var o = {
        id: 'demo-' + id,
        titulo: t,
        frente: fr,
        tipo: tipo,
        col: col,
        resp: resp,
        fecha: addDays(today, dd),
        prio: prio,
        bloq: '',
        origen: '',
        ts: t0 - dd * 3600000,
        demo: true
      };
      Object.assign(o, ex || {});
      out.tareas.push(o);
    }
    T('t1', 'Perforar y volar Galería 2 (2 disparos)', F[0].id, 'Avance', 'curso', 'Perforista J. Rivera', 0, 'P1');
    T('t2', 'Volar Crucero 120 y desatar', F[1].id, 'Avance', 'curso', 'Perforista M. Tapia', 0, 'P1');
    T('t3', 'Sostener con puntales Tajo 1', F[3].id, 'Sostenimiento', 'prog', 'Enmaderador', 1, 'P2');
    T('t4', 'Cambiar manguera de aire en Chimenea 3', F[2].id, 'Mantenimiento', 'hacer', 'Mecánico', 1, 'P2');
    T('t5', 'Reponer explosivo en polvorín', null, 'Producción', 'hacer', 'Jefe de mina', 0, 'P1', {
      bloq: 'Proveedor entrega el viernes'
    });
    T('t6', 'Revisar desatado en Chimenea 3', F[2].id, 'Seguridad', 'prog', 'Supervisor', 0, 'P1');
    T('t7', 'Limpieza de mineral Tajo 1 a tolva', F[3].id, 'Producción', 'hecho', 'Carretilleros', -1, 'P2');
    T('t8', 'Reparar bomba de agua nivel 120', F[1].id, 'Acción', 'hacer', 'Mecánico', 0, 'P1', {
      origen: 'Desvío del control de las 4 h: Falta de agua'
    });
    var wk = (function () {
        var d = new Date(today + 'T12:00:00');
        return addDays(today, 6 - ((d.getDay() + 6) % 7));
      })(),
      wd = Math.round((new Date(wk + 'T12:00:00') - new Date(today + 'T12:00:00')) / 864e5);
    [
      [0, 5, 8.5],
      [1, 4, 6.4],
      [2, 3, 4.2]
    ].forEach(function (w) {
      T('tw' + w[0], 'Avance de la semana ' + F[w[0]].nombre, F[w[0]].id, 'Avance', 'prog', '', wd, 'P2', {
        plan: { n: w[1], m: w[2] }
      });
    });
    T('t9', 'Retirar barricada vieja', F[3].id, 'Acción', 'hacer', 'Supervisor', -4, 'P2', {
      origen: 'Pizarra de frentes',
      creado: t0 - 4 * 864e5
    });
    /* habilitación de producción: tres tipos distintos, una rezaga adicional por roca mala y una unidad S/M */
    (function () {
      var y = addDays(today, -1),
        ni = now.idx,
        pI = ni > 0 ? ni - 1 : 1,
        pF = ni > 0 ? today : y;
      function L(c, f, i, e, x) {
        return { f: f, i: i, c: c, e: e || 'ok', x: x ? 1 : 0 };
      }
      out.unidades.push({
        id: 'demo-u1',
        nombre: 'Cámara 3 Nv 2',
        tipo: 'Cámara',
        zona: 'Nivel 2',
        N: 10,
        prior: 1,
        activo: true,
        k: 4,
        n: 3,
        seqP: [],
        sm: {},
        demo: true,
        cur: {
          seq: ['T', 'P', 'C', 'V', 'VE', 'D', 'R', 'S'],
          ini: y,
          st: {
            0: { e: 'ok', nota: '', f: y, i: 0 },
            1: { e: 'ok', nota: '', f: y, i: 0 },
            2: { e: 'ok', nota: '', f: y, i: 1 },
            3: { e: 'ok', nota: '', f: y, i: 1 },
            4: { e: 'ok', nota: '', f: pF, i: pI },
            5: { e: 'ok', nota: '', f: pF, i: pI },
            6: { e: 'ok', nota: 'Rezaga completa', f: today, i: ni }
          },
          ex: [
            {
              c: 'R',
              tras: 6,
              mot: 'Roca de mala calidad / caída',
              e: 'p',
              nota: 'Cayó material de la corona, entra el scoop otra vez',
              f: today,
              i: ni
            }
          ]
        },
        log: [
          L('T', y, 0),
          L('P', y, 0),
          L('C', y, 1),
          L('V', y, 1),
          L('VE', pF, pI),
          L('D', pF, pI),
          L('R', today, ni),
          L('R', today, ni, 'p', 1)
        ]
      });
      out.unidades.push({
        id: 'demo-u2',
        nombre: 'Veta Norte T2',
        tipo: 'Veta (corte y relleno)',
        zona: 'Nivel 3',
        N: 8,
        prior: 1,
        activo: true,
        k: 2,
        n: 1,
        seqP: [],
        sm: {},
        demo: true,
        cur: {
          seq: ['P', 'C', 'V', 'VE', 'D', 'R', 'S', 'RL'],
          ini: pF,
          st: {
            0: { e: 'ok', nota: '26 taladros', f: pF, i: pI },
            1: { e: 'p', nota: 'Falta cargar el arranque', f: today, i: ni }
          },
          ex: []
        },
        log: [L('P', pF, pI), L('C', today, ni, 'p')]
      });
      var smk = {};
      smk[pF + '_' + pI] = { c: 'Falta de aire comprimido', nota: '' };
      smk[today + '_' + ni] = { c: 'Falta de aire comprimido', nota: 'Compresora en reparación' };
      out.unidades.push({
        id: 'demo-u3',
        nombre: 'BL 210 Nv 1',
        tipo: 'Barrenos largos',
        zona: 'Nivel 1',
        N: 12,
        prior: 2,
        activo: true,
        k: 6,
        n: 5,
        seqP: [],
        sm: smk,
        demo: true,
        cur: {
          seq: ['T', 'PBL', 'C', 'V', 'VE', 'R'],
          ini: y,
          st: {
            0: { e: 'ok', nota: 'Fila 6 marcada', f: y, i: 0 },
            1: { e: 'x', nota: 'Sin aire para la perforadora', f: y, i: 1 }
          },
          ex: []
        },
        log: [L('T', y, 0), L('PBL', y, 1, 'x')]
      });
      out.unidades.push({
        id: 'demo-u4',
        nombre: 'Banco 1 Nv 4',
        tipo: 'Banco / rebaje',
        zona: 'Nivel 4',
        N: 0,
        prior: 3,
        activo: true,
        k: 1,
        n: 0,
        seqP: ['P', 'C', 'V', 'R'],
        sm: {},
        demo: true,
        cur: null,
        log: []
      });
      out.habil.push({
        id: 'demo-u1_3',
        unidad: 'demo-u1',
        k: 3,
        fecha: addDays(today, -3),
        ini: addDays(today, -5),
        seq: ['T', 'P', 'C', 'V', 'VE', 'D', 'R', 'S'],
        st: {
          0: { e: 'ok', nota: '', f: addDays(today, -5), i: 0 },
          1: { e: 'ok', nota: '', f: addDays(today, -5), i: 0 },
          2: { e: 'ok', nota: '', f: addDays(today, -5), i: 1 },
          3: { e: 'ok', nota: '', f: addDays(today, -5), i: 1 },
          4: { e: 'ok', nota: '', f: addDays(today, -4), i: 0 },
          5: { e: 'ok', nota: '', f: addDays(today, -4), i: 0 },
          6: { e: 'ok', nota: '', f: addDays(today, -4), i: 1 },
          7: { e: 'na', nota: 'Roca II, sin sostenimiento', f: addDays(today, -3), i: 0 }
        },
        ex: [],
        demo: true
      });
    })();
    var E = [
      ['Perforadora JL-01', 'Perforadora (jackleg)', 'op', F[0].id],
      ['Perforadora JL-02', 'Perforadora (jackleg)', 'op', F[1].id],
      ['Compresora 375 cfm', 'Compresora', 'op', null],
      ['Winche Chimenea 3', 'Winche', 'op', F[2].id],
      ['Bomba nivel 120', 'Bomba de agua', 'rep', F[1].id],
      ['Locomotora L-1', 'Locomotora', 'std', null]
    ];
    E.forEach(function (e, j) {
      out.equipos.push({
        id: 'demo-e' + j,
        nombre: e[0],
        tipo: e[1],
        estado: e[2],
        frente: e[3],
        nota: '',
        ts: t0 - j * 1000,
        demo: true
      });
    });
    [
      [2, 4825, 250, 4590, 9],
      [3, 1310, 500, 1100, 5]
    ].forEach(function (q) {
      Object.assign(out.equipos[q[0]], {
        hor: q[1],
        pmH: q[2],
        pmU: q[3],
        horL: [-12, -8, -4, 0].map(function (k) {
          return [addDays(today, k), q[1] + k * q[4]];
        })
      });
    });
    function P(id, eq, hAgo, dur, causa) {
      var a = new Date(t0 - hAgo * 3600000);
      out.paradas.push({
        id: 'demo-p' + id,
        equipo: 'demo-e' + eq,
        inicio: a.toISOString(),
        fin: dur == null ? null : new Date(a.getTime() + dur * 3600000).toISOString(),
        causa: causa,
        fecha: ymd(a),
        ts: a.getTime(),
        demo: true
      });
    }
    P(1, 2, 130, 5, 'Falla mecánica');
    P(2, 0, 80, 3, 'Mantenimiento programado');
    P(3, 3, 50, 7, 'Falta de repuesto');
    P(4, 1, 30, 2, 'Falla mecánica');
    P(5, 4, 2.5, null, 'Falla eléctrica');
    P(6, 2, 20, 4, 'Falla eléctrica');
    return out;
  }
  function applyLocal(o) {
    D.config = o.config;
    COLL.forEach(function (c) {
      D[c] = {};
      (o[c] || []).forEach(function (x) {
        D[c][x.id] = x;
      });
    });
  }
  async function writeDemoDb() {
    var o = genDemo(),
      jobs = [];
    COLL.forEach(function (c) {
      o[c].forEach(function (x) {
        jobs.push([c, x]);
      });
    });
    toast('Cargando ejemplo: ' + jobs.length + ' registros…');
    putCfg(o.config);
    for (var k = 0; k < jobs.length; k += 6) {
      await Promise.all(
        jobs.slice(k, k + 6).map(function (j) {
          var b = clean(j[1]);
          delete b.id;
          D[j[0]][j[1].id] = j[1];
          return MINA.db
            .doc(j[0] + '/' + j[1].id)
            .set(b)
            .catch(wErr);
        })
      );
      schedule();
    }
    toast('Ejemplo cargado. Bórralo cuando empieces con tus datos.');
  }
  async function clearDemo() {
    var jobs = [];
    COLL.forEach(function (c) {
      arr(c).forEach(function (x) {
        if (x.demo) jobs.push([c, x.id]);
      });
    });
    jobs.forEach(function (j) {
      delete D[j[0]][j[1]];
    });
    if (MINA.mode === 'db') {
      for (var k = 0; k < jobs.length; k += 6) {
        await Promise.all(
          jobs.slice(k, k + 6).map(function (j) {
            return MINA.db
              .doc(j[0] + '/' + j[1])
              .delete()
              .catch(wErr);
          })
        );
      }
    }
    var c = cfg();
    if (c.demo) {
      c.demo = false;
      if (/ejemplo/i.test(c.nombre)) c.nombre = 'Mi mina';
      putCfg(c);
    } else if (MINA.mode !== 'db') saveLocal();
    ui.tF = null;
    MINA.vDraft = null;
    schedule(true);
    toast('Datos de ejemplo borrados. Agrega tus frentes en Mina.');
  }

  /* lo que usan otros archivos */
  Object.assign(MINA, { applyLocal: applyLocal, clearDemo: clearDemo, genDemo: genDemo, writeDemoDb: writeDemoDb });
})();
