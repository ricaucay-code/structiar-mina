/* Planificación: plan del mes, programa semanal y secuencia de tajos */
(function () {
  'use strict';
  var MINA = window.MINA;
  var $ = MINA.$,
    addDays = MINA.addDays,
    arr = MINA.arr,
    cfg = MINA.cfg,
    COLS = MINA.COLS,
    D = MINA.D,
    esc = MINA.esc,
    f0 = MINA.f0,
    f1 = MINA.f1,
    f2 = MINA.f2,
    fDate = MINA.fDate,
    frName = MINA.frName,
    frOpts = MINA.frOpts,
    num = MINA.num,
    opts = MINA.opts,
    TIPOS = MINA.TIPOS,
    toast = MINA.toast,
    ui = MINA.ui,
    patch = MINA.patch,
    put = MINA.put,
    putCfg = MINA.putCfg,
    densFr = MINA.densFr,
    nowShift = MINA.nowShift;

  /* ================= PLAN ================= */
  function respList() {
    var o = {};
    arr('tareas').forEach(function (x) {
      if (x.resp) o[x.resp] = 1;
    });
    return Object.keys(o).sort();
  }
  function tipoOpts(sel, all) {
    return opts(
      TIPOS.map(function (t) {
        return [t, t === 'Acción' ? 'Acción correctiva' : t];
      }),
      sel,
      all
    );
  }
  function cardHTML(x, actions) {
    var ci = COLS.map(function (c) {
        return c[0];
      }).indexOf(x.col),
      late = x.col !== 'hecho' && x.fecha && x.fecha < nowShift().fecha;
    return (
      '<article class="card ty-' +
      esc(x.tipo) +
      (x.bloq ? ' blk' : '') +
      '"' +
      (actions && MINA.canWrite ? ' draggable="true"' : '') +
      ' data-id="' +
      esc(x.id) +
      '">' +
      '<div class="ct"><span class="tag">' +
      esc(x.tipo === 'Acción' ? 'Acción correctiva' : x.tipo) +
      '</span><span class="prio ' +
      (x.prio === 'P1' ? 'p1' : '') +
      '">' +
      esc(x.prio || 'P2') +
      '</span></div>' +
      '<h4>' +
      esc(x.titulo) +
      '</h4><div class="meta">' +
      esc(x.frente ? frName(x.frente) : 'General') +
      (x.resp ? ' · ' + esc(x.resp) : '') +
      (x.fecha
        ? ' · <span class="' + (late ? 'late' : '') + '">' + (late ? 'atrasada, ' : '') + fDate(x.fecha) + '</span>'
        : '') +
      '</div>' +
      (x.origen ? '<div class="meta">' + esc(x.origen) + '</div>' : '') +
      (x.bloq
        ? '<div class="why">Bloqueada: ' +
          esc(x.bloq) +
          (x.bloqDesde ? ' · hace ' + f0((Date.now() - x.bloqDesde) / 36e5) + ' h' : '') +
          '</div>'
        : '') +
      planCardHTML(x) +
      (actions
        ? '<div class="acts w">' +
          (ci > 0
            ? '<button type="button" data-act="mv" data-d="-1" data-id="' +
              esc(x.id) +
              '" aria-label="Mover a la columna anterior">◀</button>'
            : '') +
          (ci < 3
            ? '<button type="button" data-act="mv" data-d="1" data-id="' +
              esc(x.id) +
              '" aria-label="Mover a la columna siguiente">▶</button>'
            : '') +
          '<button type="button" data-act="editCard" data-id="' +
          esc(x.id) +
          '">Editar</button></div>'
        : '') +
      '</article>'
    );
  }
  /* programa de los últimos 7 días (sin hoy). Adherencia: metros hechos donde y cuando se programó, hasta lo programado
   (Σ mín(real, plan) ÷ Σ plan). Cumplimiento: metros de los frentes programados en el período (cualquier día) ÷ lo programado.
   Fuera de programa: disparos de desarrollo en un frente y día sin programa. */
  function planAdh(list) {
    var hoy = nowShift().fecha,
      d0 = addDays(hoy, -7),
      pl = list.filter(function (x) {
        return x.plan && x.frente && x.fecha < hoy && x.fecha >= d0;
      }),
      k = {},
      fs = {},
      pM = 0,
      aM = 0,
      ok = 0;
    pl.forEach(function (x) {
      var r = planReal(x) || { m: 0 },
        pm = num(x.plan.m);
      k[x.frente + '|' + x.fecha] = 1;
      fs[x.frente] = 1;
      pM += pm;
      aM += Math.min(r.m, pm);
      if (r.m >= pm * 0.95) ok++;
    });
    var rM = 0,
      fuera = 0,
      fM = 0;
    arr('disparos').forEach(function (d) {
      if (!(d.fecha < hoy && d.fecha >= d0)) return;
      var f = D.frentes[d.frente];
      if (f && f.tipo === 'Tajo') return;
      var m = num(d.avance);
      if (fs[d.frente]) rM += m;
      if (!k[d.frente + '|' + d.fecha]) {
        fuera++;
        fM += m;
      }
    });
    return {
      n: pl.length,
      ok: ok,
      planM: pM,
      adh: pM > 0 ? (aM / pM) * 100 : null,
      cump: pM > 0 ? (rM / pM) * 100 : null,
      fuera: fuera,
      fueraM: fM
    };
  }
  function adhTxt(A) {
    return (
      'cumplimiento ' +
      f0(A.cump) +
      ' % · ' +
      A.ok +
      ' de ' +
      A.n +
      ' días' +
      (A.fuera
        ? ' · ' + A.fuera + ' disparo' + (A.fuera > 1 ? 's' : '') + ' fuera de programa (' + f1(A.fueraM) + ' m)'
        : '')
    );
  }
  function planReal(x) {
    if (!x.plan || !x.frente || !x.fecha) return null;
    var sh = arr('disparos').filter(function (d) {
      return d.frente === x.frente && d.fecha === x.fecha;
    });
    return {
      m: sh.reduce(function (a, d) {
        return a + num(d.avance);
      }, 0),
      n: sh.length
    };
  }
  function planCardHTML(x) {
    var r = planReal(x);
    if (!r) return '';
    var pm = num(x.plan.m),
      ok = pm > 0 && r.m >= pm * 0.95,
      pas = x.fecha < nowShift().fecha;
    return (
      '<div class="meta" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><span>Programado ' +
      f1(pm) +
      ' m · real ' +
      f1(r.m) +
      ' m (' +
      r.n +
      ' disparos)</span>' +
      (ok
        ? '<span class="pill ok">Cumplido' + (x.col !== 'hecho' ? ': pásala a Hecho' : '') + '</span>'
        : pas
          ? '<span class="pill bad">No cumplido</span>'
          : '') +
      '</div>'
    );
  }
  var WIP = 2;
  function kbAtencion(list) {
    var hoy = nowShift().fecha,
      act = list.filter(function (x) {
        return x.col !== 'hecho';
      }),
      bq = act.filter(function (x) {
        return x.bloq;
      }),
      at = act.filter(function (x) {
        return x.fecha && x.fecha < hoy;
      }),
      cur = act
        .filter(function (x) {
          return x.col === 'curso' && x.frente;
        })
        .reduce(function (o, x) {
          o[x.frente] = (o[x.frente] || 0) + 1;
          return o;
        }, {}),
      sobre = Object.keys(cur).filter(function (k) {
        return cur[k] > WIP;
      }),
      sin = list.filter(function (x) {
        if (!x.plan || x.fecha !== hoy) return false;
        var r = planReal(x);
        return r && r.n === 0;
      }),
      sem = Date.now() - 7 * 864e5,
      hechas = list.filter(function (x) {
        return x.hechoTs && x.hechoTs >= sem;
      }),
      lead = hechas
        .filter(function (x) {
          return x.creado;
        })
        .map(function (x) {
          return (x.hechoTs - x.creado) / 864e5;
        }),
      hb = list.reduce(function (a, x) {
        return a + (+x.bloqHoras || 0) + (x.bloqDesde ? (Date.now() - x.bloqDesde) / 36e5 : 0);
      }, 0),
      A = planAdh(list);
    var it = [];
    if (bq.length) it.push(['bad', bq.length + ' bloqueada' + (bq.length > 1 ? 's' : '')]);
    if (at.length) it.push(['warn', at.length + ' atrasada' + (at.length > 1 ? 's' : '')]);
    sobre.forEach(function (k) {
      it.push(['warn', frName(k) + ': ' + cur[k] + ' tareas en curso (límite ' + WIP + ')']);
    });
    if (sin.length)
      it.push([
        'warn',
        sin.length +
          ' frente' +
          (sin.length > 1 ? 's' : '') +
          ' programado' +
          (sin.length > 1 ? 's' : '') +
          ' hoy sin disparo aún'
      ]);
    var h =
      '<div class="kpis"><div class="kpi"><div class="l">Tareas cerradas (7 días)</div><div class="v">' +
      hechas.length +
      '</div><div class="s">' +
      (lead.length
        ? 'días por tarea: ' +
          f1(
            lead.reduce(function (a, b) {
              return a + b;
            }, 0) / lead.length
          )
        : 'sin historial aún') +
      '</div></div>' +
      '<div class="kpi ' +
      (hb > 24 ? 'warn' : '') +
      '"><div class="l">Horas bloqueadas</div><div class="v">' +
      f0(hb) +
      '<small>h</small></div><div class="s">' +
      bq.length +
      ' bloqueada' +
      (bq.length === 1 ? '' : 's') +
      ' ahora</div></div>' +
      '<div class="kpi ' +
      (A.adh != null ? (A.adh >= 90 ? 'ok' : A.adh >= 70 ? 'warn' : 'bad') : '') +
      '"><div class="l">Adherencia al programa (7 días)</div><div class="v">' +
      (A.adh != null ? f0(A.adh) + '<small>%</small>' : '—') +
      '</div><div class="s">' +
      (A.adh != null ? adhTxt(A) : 'sin días programados') +
      '</div></div></div>';
    h += it.length
      ? '<div class="panel" style="margin-top:10px;padding:10px 14px;display:flex;gap:8px;flex-wrap:wrap;align-items:center"><b style="font-size:13px">Necesita atención</b>' +
        it
          .map(function (x) {
            return '<span class="pill ' + x[0] + '" style="white-space:normal;max-width:100%">' + esc(x[1]) + '</span>';
          })
          .join('') +
        '</div>'
      : '';
    return h;
  }
  function renderPlan(full) {
    $('#fFrente').innerHTML = frOpts(ui.fFrente, 'Todos los frentes');
    $('#fTipo').innerHTML = tipoOpts(ui.fTipo, 'Todos los tipos');
    $('#fResp').innerHTML = opts(respList(), ui.fResp, 'Todos');
    var list = arr('tareas').filter(function (x) {
        return (
          (!ui.fFrente || x.frente === ui.fFrente) &&
          (!ui.fTipo || x.tipo === ui.fTipo) &&
          (!ui.fResp || x.resp === ui.fResp)
        );
      }),
      po = { P1: 0, P2: 1, P3: 2 };
    $('#kbAten').innerHTML = kbAtencion(list);
    $('#board').innerHTML = COLS.map(function (c) {
      var cs = list
        .filter(function (x) {
          return x.col === c[0];
        })
        .sort(function (a, b) {
          return (
            (b.bloq ? 1 : 0) - (a.bloq ? 1 : 0) ||
            (po[a.prio] || 1) - (po[b.prio] || 1) ||
            String(a.fecha).localeCompare(String(b.fecha))
          );
        });
      if (c[0] === 'hecho')
        cs = cs
          .sort(function (a, b) {
            return (b.ts || 0) - (a.ts || 0);
          })
          .slice(0, 15);
      return (
        '<div class="col" data-col="' +
        c[0] +
        '" style="--c:' +
        c[2] +
        '"><header><h3>' +
        c[1] +
        '</h3><span class="cnt">' +
        cs.length +
        '</span></header>' +
        (cs.length
          ? cs
              .map(function (x) {
                return cardHTML(x, true);
              })
              .join('')
          : '<div class="empty" style="padding:12px;font-size:13px">Sin tareas</div>') +
        '</div>'
      );
    }).join('');
    if (full) MINA.renderCardForm();
    MINA.renderPlanMes();
    MINA.renderSemRes();
    renderSeq();
  }
  /* ================= plan del mes (módulo Planificación) =================
   Meta de metros por frente (se guarda en el frente: metas['AAAA-MM']), avance real desde los disparos y
   cierre de mes esperado con Monte Carlo del ciclo con turnos (Vargas et al., TUST 2014; validado 1 %). */
  var PM_OPS = [
      ['Perforación', 195, 38],
      ['Carguío y voladura', 56, 12],
      ['Ventilación', 90, 0],
      ['Desatado', 26, 7],
      ['Limpieza', 70, 20],
      ['Sostenimiento', 0, 0]
    ],
    pmCache = {};
  function pmLimpiar() {
    if (Object.keys(pmCache).length > 150) pmCache = {};
  }
  function pmMes() {
    return ui.pmMes || nowShift().fecha.slice(0, 7);
  }
  function pmDias(mes) {
    var y = +mes.slice(0, 4),
      m = +mes.slice(5, 7);
    return new Date(y, m, 0).getDate();
  }
  /* días sin operación de la mina (config.libres: días de la semana, 0 = domingo). Sin configurar, todos los días operan. */
  function libres() {
    var l = cfg().libres;
    return Array.isArray(l)
      ? l.map(Number).filter(function (x) {
          return x >= 0 && x <= 6;
        })
      : [];
  }
  function esOp(f) {
    var L = libres();
    return !L.length || L.indexOf(new Date(f + 'T12:00:00').getDay()) < 0;
  }
  function opDias(mes, d0, d1) {
    var n = 0;
    for (var d = d0; d <= d1; d++) if (esOp(mes + '-' + (d < 10 ? '0' : '') + d)) n++;
    return n;
  }
  function pmFr(fr, mes) {
    var c = cfg(),
      td = Math.max(1, Math.round(24 / c.turnoHoras)),
      meta = num((fr.metas || {})[mes]),
      sh = arr('disparos').filter(function (d) {
        return d.frente === fr.id;
      }),
      del = sh.filter(function (d) {
        return String(d.fecha).slice(0, 7) === mes;
      }),
      real = del.reduce(function (a, d) {
        return a + num(d.avance);
      }, 0),
      rec = sh
        .filter(function (d) {
          return num(d.avance) > 0;
        })
        .sort(function (a, b) {
          return String(b.fecha).localeCompare(String(a.fecha));
        })
        .slice(0, 30),
      avs = rec.map(function (d) {
        return num(d.avance);
      }),
      mAv = avs.length
        ? avs.reduce(function (a, b) {
            return a + b;
          }, 0) / avs.length
        : 0,
      sdAv =
        avs.length > 2
          ? Math.sqrt(
              avs.reduce(function (a, b) {
                return a + (b - mAv) * (b - mAv);
              }, 0) /
                (avs.length - 1)
            )
          : 0;
    /* días y turnos contados solo en días de operación (sin domingos u otros días libres, si la mina los configuró) */
    var hoy = nowShift(),
      dm = pmDias(mes),
      dmOp = Math.max(1, opDias(mes, 1, dm)),
      mesHoy = hoy.fecha.slice(0, 7),
      dHoy = +hoy.fecha.slice(8, 10),
      hoyOp = esOp(hoy.fecha),
      turnosRest =
        mes < mesHoy
          ? 0
          : mes > mesHoy
            ? dmOp * td
            : Math.max(0, opDias(mes, dHoy + 1, dm) * td + (hoyOp ? td - 1 - hoy.idx : 0)),
      diasPas =
        mes < mesHoy
          ? dmOp
          : mes > mesHoy
            ? 0
            : opDias(mes, 1, dHoy - 1) + (hoyOp ? Math.min(1, (hoy.idx + hoy.horas / c.turnoHoras) / td) : 0);
    var cic = fr.ciclo && fr.ciclo.ops ? fr.ciclo : null,
      ops = (cic ? cic.ops : PM_OPS)
        .filter(function (o) {
          return +o[1] > 0;
        })
        .map(function (o) {
          return { media: +o[1], desv: +o[2] || 0, min: Math.max(1, +o[1] * 0.35) };
        }),
      L = mAv || 1.8 * 0.9,
      turno = cic && cic.turno ? +cic.turno : Math.round(c.turnoHoras * 60 * 0.75);
    /* calibración con el ritmo real: si el frente ya tiene historia en el mes, se escalan los tiempos del ciclo
     para que el modelo reproduzca los disparos por turno observados */
    var cal = null;
    if (window.SVE && SVE.CIC && ops.length && del.length >= 8 && diasPas >= 5) {
      var obs = del.length / (diasPas * td),
        kc = JSON.stringify(['cps', ops, turno]),
        cps =
          pmCache[kc] ||
          (pmCache[kc] =
            SVE.CIC.metrosEnTurnos(
              { ops: ops, turno: turno, tol: 60, reinicio: 30, L: 1, eff: 100, sims: 300, seed: 3 },
              40
            ).media / 40);
      if (cps > 0 && obs > 0) {
        var k = Math.max(0.4, Math.min(3, cps / obs));
        ops = ops.map(function (o) {
          return { media: o.media * k, desv: o.desv * k, min: o.min * k };
        });
        cal = { obs: obs * td, k: k, tope: cps / obs > 3 };
      }
    }
    var r = {
      fr: fr,
      meta: meta,
      real: real,
      n: del.length,
      mAv: mAv,
      nAv: avs.length,
      turnosRest: turnosRest,
      td: td,
      diasPas: diasPas,
      dm: dm,
      dmOp: dmOp,
      ops: ops,
      L: L,
      turno: turno,
      cic: !!cic,
      cal: cal
    };
    r.esperadoHoy = (meta * diasPas) / dmOp;
    r.ritmoReal = diasPas > 0 ? real / diasPas : 0;
    r.ritmoNec = meta > real && turnosRest > 0 ? (meta - real) / (turnosRest / td) : 0;
    if (window.SVE && SVE.CIC && turnosRest > 0 && ops.length) {
      var p = {
          ops: ops,
          turno: turno,
          tol: 60,
          reinicio: 30,
          L: L,
          eff: 100,
          effDesv: mAv > 0 ? (sdAv / mAv) * 100 : 5,
          sims: 700,
          seed: 7
        },
        key = JSON.stringify([p, turnosRest]);
      var M = pmCache[key] || (pmCache[key] = SVE.CIC.metrosEnTurnos(p, turnosRest));
      r.fc = { p10: real + M.p10, p50: real + M.p50, p90: real + M.p90 };
      if (meta > real) {
        var k2 = JSON.stringify([p, 'L', meta - real]),
          S2 =
            pmCache[k2] ||
            (pmCache[k2] = SVE.CIC.simular(Object.assign({}, p, { largo: meta - real, turnosDia: td, sims: 400 })));
        r.diasMeta = S2 ? (S2.dias.p50 * 7) / Math.max(1, 7 - libres().length) : null;
      }
    } else r.fc = { p10: real, p50: real, p90: real };
    /* sin calibración, el modelo supone que se dispara en todos los turnos que quedan; si el ritmo real del mes es menor, manda el ritmo real */
    /* al inicio del mes (menos de 3 días) manda el ritmo del mes anterior; si tampoco hay, queda solo el modelo y se avisa.
     Si el ajuste del ciclo llegó a su tope (frente que dispara en menos de un turno de cada tres), también manda el ritmo real. */
    var base = null;
    if ((!cal || cal.tope) && turnosRest > 0 && r.fc.p50 > real) {
      if (diasPas >= 3) base = r.ritmoReal;
      else {
        var mA = String(addDays(mes + '-01', -1)).slice(0, 7),
          dA = pmDias(mA),
          shA = sh.filter(function (d) {
            return String(d.fecha).slice(0, 7) === mA;
          }),
          d0A = shA.reduce(function (a, d) {
            return Math.min(a, +String(d.fecha).slice(8, 10) || 1);
          }, dA),
          opA = opDias(mA, d0A, dA),
          mPrev = shA.reduce(function (a, d) {
            return a + num(d.avance);
          }, 0);
        if (mPrev > 0 && opA > 0 && mes <= mesHoy) {
          base = mPrev / opA;
          r.ritmoAnt = true;
        } else r.soloModelo = true;
      }
    }
    if (base != null) {
      var rest = turnosRest / td,
        mod = (r.fc.p50 - real) / rest,
        sR = mod > 0 ? Math.min(1, base / mod) : 1;
      if (sR < 1) {
        r.fc = {
          p10: real + (r.fc.p10 - real) * sR,
          p50: real + (r.fc.p50 - real) * sR,
          p90: real + (r.fc.p90 - real) * sR
        };
        r.porRitmo = base;
        if (r.diasMeta) r.diasMeta = sR > 0.05 ? r.diasMeta / sR : null;
      }
    }
    /* rango con la irregularidad real de los últimos 60 días del frente (disparos por semana) */
    if (window.SVE && SVE.CIC && SVE.CIC.rango && turnosRest > 0 && r.fc.p50 > real && L > 0) {
      var d60 = addDays(hoy.fecha, -59),
        hs = sh.filter(function (d) {
          var f = String(d.fecha).slice(0, 10);
          return f >= d60 && f <= hoy.fecha && num(d.avance) > 0;
        }),
        sem = [];
      if (hs.length) {
        var ini = hs.reduce(function (a, d) {
            var f = String(d.fecha).slice(0, 10);
            return f < a ? f : a;
          }, hoy.fecha),
          nd = Math.round((Date.parse(hoy.fecha + 'T12:00:00Z') - Date.parse(ini + 'T12:00:00Z')) / 864e5) + 1;
        for (var ks = 0; ks < Math.max(1, Math.floor(nd / 7)); ks++) sem.push(0);
        hs.forEach(function (d) {
          var g = Math.floor(
            (Date.parse(hoy.fecha + 'T12:00:00Z') - Date.parse(String(d.fecha).slice(0, 10) + 'T12:00:00Z')) / 864e5 / 7
          );
          if (g < sem.length) sem[g]++;
        });
      }
      var rg = SVE.CIC.rango({
        m: (r.fc.p50 - real) / L,
        A: L,
        sA: sdAv,
        n: hs.length,
        semanas: sem,
        tope: turnosRest
      });
      r.fc = { p10: real + rg.p10, p50: real + rg.p50, p90: real + rg.p90 };
      r.disp = rg.D;
    }
    r.estado = !meta ? 'n' : r.fc.p10 >= meta ? 'ok' : r.fc.p50 >= meta ? 'warn' : 'bad';
    return r;
  }
  /* crea o actualiza una tarjeta por día (próximos 7 días, dentro del mes) con los disparos y metros que pide la meta */
  /* capacidad física: un disparo por turno en cada frente y, si hay equipos de perforación registrados, un frente por equipo
   operativo y por turno, descontando lo ya programado en otros frentes ese día */
  function eqPerf() {
    return arr('equipos').filter(function (e) {
      return (
        /perfor|jumbo|jackleg/i.test((e.tipo || '') + ' ' + (e.nombre || '')) &&
        !/simba|largo/i.test(e.tipo || '') &&
        (e.estado || 'op') !== 'rep'
      );
    }).length;
  }
  function capDia(frId, f, td) {
    var c = td,
      nE = eqPerf();
    if (nE > 0) {
      var otros = arr('tareas')
        .filter(function (t) {
          return t.fecha === f && t.frente !== frId && t.plan && /^pl-/.test(t.id);
        })
        .reduce(function (a, t) {
          return a + num(t.plan.n);
        }, 0);
      c = Math.min(c, Math.max(0, nE * td - otros));
    }
    return c;
  }
  function progSemana(r) {
    if (!r || !r.meta || !MINA.canWrite) return;
    var hoy = nowShift().fecha,
      falta = Math.max(0, r.meta - r.real),
      ritmo = falta > 0 ? r.ritmoNec : 0,
      mDis = r.mAv || 1.6,
      n = 0,
      acc = 0,
      prev = 0,
      pide = 0,
      da = 0,
      tope = false;
    if (!falta) {
      toast('La meta del mes ya está cumplida');
      return;
    }
    for (var k = 0; k < 7; k++) {
      var f = addDays(hoy, k);
      if (f.slice(0, 7) !== hoy.slice(0, 7)) break;
      if (!esOp(f)) continue;
      acc += ritmo / mDis;
      var want = Math.round(acc) - prev,
        cap = capDia(r.fr.id, f, r.td || 2),
        nd = Math.min(want, cap);
      prev += nd;
      da += Math.max(0, nd);
      if (nd <= 0) continue;
      var id = 'pl-' + r.fr.id + '-' + f,
        ex = D.tareas[id];
      if (ex && ex.col === 'hecho') continue;
      var o = Object.assign({}, ex || { id: id, col: 'prog', resp: '', prio: 'P2', bloq: '' }, {
        titulo: 'Avance ' + r.fr.nombre + ' · ' + nd + ' disparo' + (nd > 1 ? 's' : ''),
        frente: r.fr.id,
        tipo: 'Avance',
        fecha: f,
        plan: { m: Math.round(nd * mDis * 10) / 10, n: nd },
        origen: 'Plan del mes: meta ' + f0(r.meta) + ' m · ciclo perforar, cargar, ventilar, limpiar, sostener'
      });
      put('tareas', o);
      n++;
    }
    pide = Math.round(acc);
    tope = da < pide;
    toast(
      tope
        ? 'Programado lo posible: ' +
            f1(da * mDis) +
            ' m de ' +
            f1(pide * mDis) +
            ' m que pide la meta. Con un disparo por turno' +
            (eqPerf() ? ' y los equipos de perforación operativos' : '') +
            ' no se llega: revisa la meta de ' +
            r.fr.nombre
        : n
          ? n + ' días programados para ' + r.fr.nombre
          : 'Nada que programar esta semana'
    );
  }
  /* ================= SECUENCIA DE TAJOS (módulo 5) =================
   Para minas con o sin secuencia establecida: dimensiones, ley y orden mínimo por tajo; capacidades del mes.
   Dilución por ELOS (medido, desde N′ de la ficha geomecánica, o típico 0,5 m), validado con Gómez (2015). */
  function seqCap() {
    var c = cfg().seq || {};
    return {
      ton: num(c.ton) || 0,
      perf: num(c.perf) || 0,
      relleno: num(c.relleno) || 0,
      meses: num(c.meses) || 6,
      costo: num(c.costo) || 0,
      precio: num(c.precio) || 0,
      rec: num(c.rec) || 0,
      metal: PLANC.metalDe(c.metal),
      pag: num(c.pag) || 0
    };
  }
  function seqTajos() {
    return arr('frentes')
      .filter(function (f) {
        return f.tipo === 'Tajo' && f.activo !== false;
      })
      .sort(function (a, b) {
        return a.nombre.localeCompare(b.nombre);
      });
  }
  function seqIn(f) {
    var q = f.seq || {},
      d = cfg().dens;
    return {
      id: f.id,
      nombre: f.nombre,
      ancho: num(f.ancho),
      alto: num(f.alto),
      largo: num(q.largo),
      manteo: num(q.manteo) || 75,
      ley: num(q.ley),
      antes: q.antes || null,
      relleno: q.relleno || 'si',
      elos: num(q.elos) || null,
      np: f.geo && f.geo.res && f.geo.res.Np ? num(f.geo.res.Np) : null,
      dilp: num(q.dilp) || null,
      forma: num(q.forma) || null,
      corte: PLANC.corte(num(q.costo) > 0 ? Object.assign(seqCap(), { costo: num(q.costo) }) : seqCap()) || 0,
      densMin: densFr(f),
      densEst: num(q.densEst) || d,
      tpm: num(q.tpm) || 10
    };
  }
  function mesLbl(k) {
    var d = new Date(nowShift().fecha + 'T12:00:00');
    d.setDate(1);
    d.setMonth(d.getMonth() + k - 1);
    return d.toLocaleDateString('es-EC', { month: 'short', year: 'numeric' });
  }
  function renderSeq(force) {
    var box = $('#seqTajos');
    if (!box || !window.SVE || !SVE.SEQ) return;
    if (!force && box.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName)) return;
    var tj = seqTajos(),
      cap = seqCap(),
      mt = PLANC.METAL[cap.metal],
      uL = mt[1],
      dis = !MINA.canWrite,
      disA = !MINA.canAdmin;
    var h =
      '<div class="ph"><h3>Secuencia de tajos</h3><small>qué tajo explotar cada mes, con relleno, perforación y dilución</small></div>';
    if (!tj.length) {
      box.innerHTML =
        h +
        '<p class="empty">Aún no hay tajos. En la pestaña Mina agrega frentes de tipo <b>Tajo</b> con su ancho de veta y altura entre niveles: con eso ya puedes armar una secuencia, aunque tu mina nunca haya tenido una.</p><p>¿Tienes el diseño en DXF? <a href="vent/?ir=plan">Tráelo al plan de mina</a>: reconozco los tajos, propongo el orden y los traigo aquí con sus medidas.</p>';
      return;
    }
    function ci(k, l, u) {
      return (
        '<label class="f">' +
        l +
        '<input type="number" min="0" step="1" data-seqc="' +
        k +
        '" value="' +
        (cap[k] || '') +
        '" placeholder="sin límite"' +
        (disA ? ' disabled' : '') +
        '><small class="mute">' +
        u +
        '</small></label>'
      );
    }
    h +=
      '<div class="fields">' +
      ci('ton', 'Capacidad de extracción', 't por mes') +
      ci('perf', 'Perforación disponible', 'm por mes') +
      ci('relleno', 'Relleno disponible', 'm³ por mes') +
      '<label class="f">Horizonte<select data-seqc="meses"' +
      (disA ? ' disabled' : '') +
      '>' +
      opts(
        [
          ['3', '3 meses'],
          ['6', '6 meses'],
          ['12', '12 meses'],
          ['24', '24 meses'],
          ['36', '36 meses']
        ],
        String(cap.meses)
      ) +
      '</select></label></div>' +
      '<div class="fields" style="margin-top:10px"><label class="f">Metal<select data-seqc="metal"' +
      (disA ? ' disabled' : '') +
      '>' +
      opts(
        Object.keys(PLANC.METAL).map(function (k) {
          return [k, PLANC.METAL[k].join(' (') + ')'];
        }),
        cap.metal
      ) +
      '</select><small class="mute">si hay subproductos, usa ley equivalente</small></label>' +
      [
        ['costo', 'Costo total', 'USD por tonelada: mina, planta y acarreo'],
        [
          'precio',
          'Precio ' + (cap.metal === 'ag' ? 'de la plata' : 'del ' + mt[0].toLowerCase()),
          uL === '%' ? 'USD por libra' : 'USD por onza'
        ],
        ['rec', 'Recuperación', '% en planta'],
        ['pag', 'Pagable', '% que cobras tras fundición, refinación y flete. Vacío = 100']
      ]
        .map(function (q) {
          return (
            '<label class="f">' +
            q[1] +
            '<input type="number" min="0" step="any" data-seqc="' +
            q[0] +
            '" value="' +
            (cap[q[0]] || '') +
            '" placeholder="opcional"' +
            (disA ? ' disabled' : '') +
            '><small class="mute">' +
            q[2] +
            '</small></label>'
          );
        })
        .join('') +
      '</div>';
    var lc = PLANC.corte(cap),
      lcT = function (f) {
        var c = num((f.seq || {}).costo);
        return c > 0 ? PLANC.corte(Object.assign({}, cap, { costo: c })) : lc;
      };
    if (lc)
      h +=
        '<p style="margin:10px 0 0">Ley de corte: <b>' +
        f2(lc) +
        ' ' +
        uL +
        '</b> <span class="mute">ya diluida. Por debajo, el tajo no paga su costo.</span></p>';
    var ins = tj.map(seqIn),
      R = SVE.SEQ.secuenciar(
        ins.filter(function (x) {
          return x.largo > 0 && x.ancho > 0 && x.alto > 0;
        }),
        { ton: cap.ton, perf: cap.perf, relleno: cap.relleno },
        cap.meses
      ),
      byId = {};
    R.tajos.forEach(function (x) {
      byId[x.id] = x;
    });
    function ti(f, k, st, ph) {
      var v = (f.seq || {})[k];
      return (
        '<input type="number" min="0" step="' +
        st +
        '" style="width:88px;padding-left:8px;padding-right:4px" data-seq="' +
        esc(f.id) +
        '" data-k="' +
        k +
        '" value="' +
        esc(v != null ? v : '') +
        '" placeholder="' +
        esc(ph || '') +
        '"' +
        (dis ? ' disabled' : '') +
        '>'
      );
    }
    h +=
      '<div class="tbl" style="margin-top:10px"><table><thead><tr><th>Tajo</th><th class="n">Largo (m)</th><th class="n">Manteo (°)</th><th class="n">Ley (' +
      uL +
      ')</th><th>Va después de</th><th>Relleno</th><th class="n">ELOS o dilución medidos</th><th class="n">Toneladas</th><th class="n">Dilución</th><th class="n">Ley diluida</th></tr></thead><tbody>' +
      tj
        .map(function (f) {
          var x = byId[f.id],
            q = f.seq || {},
            lc = lcT(f),
            cT = num(q.costo) || cap.costo;
          return (
            '<tr><td data-l="Tajo" style="min-width:150px"><b>' +
            esc(f.nombre) +
            '</b><div class="mute" style="font-size:12px">' +
            f1(num(f.ancho)) +
            ' m de veta × ' +
            f1(num(f.alto)) +
            ' m' +
            (x
              ? ' · ' +
                (x.fuenteElos === 'dilución medida'
                  ? x.fuenteElos
                  : 'ELOS ' + f2(x.elosHW) + ' m (' + x.fuenteElos + ')')
              : '') +
            '</div>' +
            (x && lc && x.leyDil > 0
              ? '<div><span class="pill ' +
                (x.leyDil < lc ? 'bad">no paga su costo' : x.leyDil < lc * 1.15 ? 'warn">margen justo' : 'ok">paga') +
                '</span></div><div class="mute" style="font-size:12px">' +
                (x.leyDil < lc ? '−' : '+') +
                f0((Math.abs(x.leyDil - lc) * cT) / lc) +
                ' USD/t</div>'
              : '') +
            '</td>' +
            '<td class="n" data-l="Largo (m)">' +
            ti(f, 'largo', 1) +
            '</td><td class="n" data-l="Manteo (°)">' +
            ti(f, 'manteo', 1, '75') +
            '</td><td class="n" data-l="Ley (' +
            uL +
            ')">' +
            ti(f, 'ley', 0.1) +
            (cap.costo
              ? '<div class="mute" style="font-size:12px">USD/t<br>' + ti(f, 'costo', 1, f0(cap.costo)) + '</div>'
              : '') +
            '</td>' +
            '<td data-l="Va después de"><select data-seq="' +
            esc(f.id) +
            '" data-k="antes"' +
            (dis ? ' disabled' : '') +
            '><option value="">Libre</option>' +
            tj
              .filter(function (o) {
                return o.id !== f.id;
              })
              .map(function (o) {
                return (
                  '<option value="' +
                  esc(o.id) +
                  '"' +
                  (q.antes === o.id ? ' selected' : '') +
                  '>' +
                  esc(o.nombre) +
                  '</option>'
                );
              })
              .join('') +
            '</select></td>' +
            '<td data-l="Relleno"><select style="min-width:68px" data-seq="' +
            esc(f.id) +
            '" data-k="relleno"' +
            (dis ? ' disabled' : '') +
            '>' +
            opts(
              [
                ['si', 'Sí'],
                ['no', 'No']
              ],
              q.relleno || 'si'
            ) +
            '</select></td>' +
            '<td class="n" data-l="ELOS medido (m)">' +
            ti(f, 'elos', 0.05, x && x.fuenteElos !== 'medido' ? f2(x.elosHW) : '') +
            '<div class="mute" style="font-size:12px">o dilución %<br>' +
            ti(f, 'dilp', 1, '') +
            '</div></td>' +
            (x
              ? '<td class="n" data-l="Toneladas">' +
                f0(x.tonTot) +
                '<div class="mute" style="font-size:12px">' +
                f0(x.tonMin) +
                ' mineral + ' +
                f0(x.tonEst) +
                ' estéril</div></td><td class="n" data-l="Dilución">' +
                f0(x.dil) +
                ' %</td><td class="n" data-l="Ley diluida">' +
                f2(x.leyDil) +
                '</td>'
              : '<td colspan="3" class="mute" data-l="Resultado">Falta el largo</td>') +
            '</tr>'
          );
        })
        .join('') +
      '</tbody></table></div>';
    var tip = R.tajos.filter(function (x) {
      return x.fuenteElos === 'típico';
    });
    if (tip.length)
      h +=
        '<div class="banner warn" style="margin-top:10px"><span><b>Dilución sin medir en ' +
        tip.length +
        ' tajo' +
        (tip.length > 1 ? 's' : '') +
        '.</b> Se usa un valor típico de 0,5 m por caja. En hundimiento por subniveles o en corte y relleno la dilución real puede ser varias veces mayor: escribe la que mide tu mina debajo del ELOS.</span></div>';
    var ociosos = R.plan.filter(function (p) {
        return cap.ton && p.ton < cap.ton * 0.98 && (p.esperan || []).length;
      }),
      porRell = ociosos.filter(function (p) {
        return p.esperan.some(function (e) {
          return e.falta === 'relleno';
        });
      }).length,
      tTot = R.plan.reduce(function (a, p) {
        return a + p.ton;
      }, 0),
      mTot = R.plan.reduce(function (a, p) {
        return a + p.ton * p.leyDil;
      }, 0);
    if (tTot > 0)
      h +=
        '<div class="kpis" style="margin-top:12px"><div class="kpi"><div class="l">Extracción en ' +
        cap.meses +
        ' meses</div><div class="v">' +
        f0(tTot) +
        '<small>t</small></div><div class="s">ley diluida media ' +
        f2(mTot / tTot) +
        '</div></div>' +
        '<div class="kpi ' +
        (ociosos.length ? 'warn' : 'ok') +
        '"><div class="l">Cuello de botella</div><div class="v" style="font-size:20px">' +
        (ociosos.length ? (porRell >= ociosos.length / 2 ? 'Relleno' : 'Orden de tajos') : 'Ninguno') +
        '</div><div class="s">' +
        (ociosos.length
          ? ociosos.length + ' mes' + (ociosos.length > 1 ? 'es' : '') + ' con capacidad de extracción sin usar'
          : 'la capacidad se usa completa') +
        '</div></div></div>';
    if (
      R.plan.some(function (p) {
        return p.items.length || p.relleno.length;
      })
    ) {
      h +=
        '<div class="tbl" style="margin-top:12px"><table><thead><tr><th>Mes</th><th>Extracción</th><th>Relleno</th><th class="n">Toneladas</th><th class="n">Ley diluida</th><th class="n">Uso de capacidad</th><th>Nota</th></tr></thead><tbody>' +
        R.plan
          .map(function (p) {
            var u = p.uso,
              us =
                [
                  ['ton', 'extracción'],
                  ['perf', 'perforación'],
                  ['rell', 'relleno']
                ]
                  .filter(function (k) {
                    return u[k[0]] != null;
                  })
                  .map(function (k) {
                    return k[1] + ' ' + f0(u[k[0]] * 100) + ' %';
                  })
                  .join(' · ') || 'sin límites';
            var esp = p.esperan || [],
              sobra =
                cap.ton && p.ton < cap.ton * 0.98 && esp.length
                  ? f0(cap.ton - p.ton) +
                    ' t de capacidad sin usar: ' +
                    esp
                      .map(function (x) {
                        return (
                          x.nombre +
                          ' espera ' +
                          (x.falta === 'relleno' ? 'el relleno de ' : 'la extracción de ') +
                          x.antes
                        );
                      })
                      .join('; ')
                  : '';
            return (
              '<tr><td data-l="Mes"><b>' +
              mesLbl(p.mes) +
              '</b></td><td data-l="Extracción">' +
              (p.items
                .map(function (i) {
                  return esc(i.nombre) + ' ' + f0(i.ton) + ' t';
                })
                .join('<br>') || '—') +
              '</td><td data-l="Relleno">' +
              (p.relleno
                .map(function (r) {
                  return esc(r.nombre) + ' ' + f0(r.m3) + ' m³';
                })
                .join('<br>') || '—') +
              '</td>' +
              '<td class="n" data-l="Toneladas">' +
              f0(p.ton) +
              '</td><td class="n" data-l="Ley diluida">' +
              (p.ton ? f2(p.leyDil) : '—') +
              '</td><td class="n" data-l="Uso de capacidad">' +
              us +
              '</td><td data-l="Nota">' +
              (p.limita.length
                ? '<span class="pill warn">limita ' +
                  p.limita
                    .map(function (k) {
                      return { ton: 'extracción', perf: 'perforación', rell: 'relleno' }[k];
                    })
                    .join(' y ') +
                  '</span> '
                : '') +
              (sobra ? '<div class="mute" style="font-size:12px">' + esc(sobra) + '</div>' : '') +
              '</td></tr>'
            );
          })
          .join('') +
        '</tbody></table></div>';
    }
    if (R.pendientes.length)
      h +=
        '<div class="banner warn" style="margin-top:10px"><span><b>Fuera del horizonte:</b> ' +
        R.pendientes
          .map(function (p) {
            return esc(p.nombre) + ' (' + f0(p.ton) + ' t · ' + esc(p.motivo) + ')';
          })
          .join('; ') +
        '. Si el motivo es el relleno o la perforación, súbela o alarga el horizonte.</span></div>';
    h +=
      '<p class="note" style="margin-top:8px">Reglas: un tajo empezado se termina primero; un tajo solo empieza cuando el que va antes está extraído y rellenado; el relleno se hace el mes siguiente; entre los disponibles va primero el que deja más margen por tonelada (ley diluida menos su ley de corte). Estéril = ELOS de cada caja × área de la caja × densidad (Gómez, U. de Chile, 2015). Si no hay ELOS medido se usa el N′ de la ficha geomecánica, y si tampoco, 0,5 m típico. Si la mina ya mide la dilución (hundimiento, corte y relleno), escríbela en % del total extraído: manda sobre el ELOS.</p>';
    box.innerHTML = h;
  }
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (!el || !el.dataset) return;
    if (el.dataset.seqc) {
      if (!MINA.canAdmin) return;
      var c = Object.assign({}, cfg().seq || {});
      c[el.dataset.seqc] =
        el.dataset.seqc === 'metal' ? PLANC.metalDe(el.value) : el.value === '' ? null : num(el.value);
      putCfg({ seq: c });
      setTimeout(function () {
        renderSeq(true);
      }, 50);
      return;
    }
    if (el.dataset.seq) {
      if (!MINA.canWrite) return;
      var f = D.frentes[el.dataset.seq];
      if (!f) return;
      var q = Object.assign({}, f.seq || {}),
        k = el.dataset.k;
      q[k] = k === 'antes' || k === 'relleno' ? el.value || null : el.value === '' ? null : Math.max(0, num(el.value));
      if (k === 'antes' && q.antes) {
        var cur = q.antes,
          guard = 0;
        while (cur && guard++ < 50) {
          if (cur === f.id) {
            toast('Ese orden forma un círculo: elige otro tajo');
            setTimeout(function () {
              renderSeq(true);
            }, 50);
            return;
          }
          var fx = D.frentes[cur];
          cur = fx && fx.seq ? fx.seq.antes : null;
        }
      }
      patch('frentes', f.id, { seq: q });
      setTimeout(function () {
        renderSeq(true);
      }, 50);
    }
  });

  /* lo que usan otros archivos */
  Object.assign(MINA, {
    adhTxt: adhTxt,
    esOp: esOp,
    libres: libres,
    opDias: opDias,
    planAdh: planAdh,
    pmDias: pmDias,
    pmFr: pmFr,
    pmLimpiar: pmLimpiar,
    pmMes: pmMes,
    progSemana: progSemana,
    renderPlan: renderPlan,
    respList: respList,
    seqCap: seqCap,
    seqIn: seqIn,
    seqTajos: seqTajos,
    tipoOpts: tipoOpts
  });
})();
