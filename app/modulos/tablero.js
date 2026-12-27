/* Gestión: tablero de control y focos de riesgo */
(function () {
  'use strict';
  var MINA = window.MINA;
  var $ = MINA.$,
    addDays = MINA.addDays,
    ago = MINA.ago,
    arr = MINA.arr,
    cfg = MINA.cfg,
    D = MINA.D,
    esc = MINA.esc,
    f0 = MINA.f0,
    f1 = MINA.f1,
    f2 = MINA.f2,
    fDate = MINA.fDate,
    frName = MINA.frName,
    fx = MINA.fx,
    num = MINA.num,
    profs = MINA.profs,
    toast = MINA.toast,
    ui = MINA.ui,
    uid = MINA.uid,
    put = MINA.put,
    availability = MINA.availability,
    avg = MINA.avg,
    calc = MINA.calc,
    conPerf = MINA.conPerf,
    dayTotals = MINA.dayTotals,
    effClass = MINA.effClass,
    EST = MINA.EST,
    H = MINA.H,
    INT = MINA.INT,
    nowShift = MINA.nowShift,
    prevShift = MINA.prevShift,
    ratioClass = MINA.ratioClass,
    realOf = MINA.realOf,
    sHours = MINA.sHours,
    sLabel = MINA.sLabel,
    tGet = MINA.tGet,
    tk = MINA.tk;

  /* ================= CONTROL ================= */
  function spark(vals) {
    var v = vals.map(function (x) {
        return x == null ? 0 : x;
      }),
      mx = Math.max.apply(null, v.concat([0.0001])),
      W = 100,
      Hh = 28,
      n = v.length;
    var pts = v.map(function (x, i) {
      return [(i / (n - 1)) * W, Hh - 3 - (x / mx) * (Hh - 6)];
    });
    var line = pts
      .map(function (p) {
        return p[0].toFixed(1) + ',' + p[1].toFixed(1);
      })
      .join(' ');
    var last = pts[pts.length - 1];
    return (
      '<svg class="spark" viewBox="0 0 ' +
      W +
      ' ' +
      Hh +
      '" preserveAspectRatio="none" aria-hidden="true"><polygon class="a" points="0,' +
      Hh +
      ' ' +
      line +
      ' ' +
      W +
      ',' +
      Hh +
      '"/><polyline class="l2" points="' +
      line +
      '" vector-effect="non-scaling-stroke"/><circle class="d" cx="' +
      last[0].toFixed(1) +
      '" cy="' +
      last[1].toFixed(1) +
      '" r="2.2"/></svg>'
    );
  }
  /* ---------- primeros pasos: una mina nueva ve su primer resultado en 5 minutos ---------- */
  function onbKey() {
    var m = window.__mina && window.__mina.id;
    return 'sm-onb-' + (m || 'local');
  }
  function onbOff() {
    try {
      return localStorage.getItem(onbKey()) === '1';
    } catch (e) {
      return false;
    }
  }
  function onbPasos() {
    var n = nowShift(),
      t = D.turnos[tk(n.fecha, n.idx)],
      metas = arr('turnos').some(function (x) {
        return num(x.plan && x.plan.av) > 0;
      });
    return [
      { k: 'fr', ok: arr('frentes').length > 0 },
      { k: 'meta', ok: metas || !!(t && num(t.plan && t.plan.av) > 0) },
      { k: 'dis', ok: arr('disparos').length > 0 }
    ];
  }
  function renderOnb() {
    var el = $('#cOnb');
    if (!el) return;
    var P = onbPasos(),
      hechos = P.filter(function (p) {
        return p.ok;
      }).length;
    if (!MINA.canWrite || cfg().demo || onbOff() || hechos === 3) {
      el.hidden = true;
      el.innerHTML = '';
      return;
    }
    if (el.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName)) return;
    var fr = arr('frentes')[0],
      n = nowShift();
    function li(i, ok, tit, cuerpo) {
      return (
        '<li class="' +
        (ok ? 'ok' : '') +
        '"><span class="n">' +
        (ok ? '✓' : i) +
        '</span><div><b>' +
        tit +
        '</b>' +
        (ok ? '' : cuerpo) +
        '</div></li>'
      );
    }
    el.hidden = false;
    el.innerHTML =
      '<div class="ph"><h3>Primeros pasos · ' +
      hechos +
      ' de 3</h3><button class="r btn ghost sm" type="button" data-act="onbOff">Ocultar</button></div>' +
      '<p class="note" style="margin:0">Tres pasos y ves el resultado de tu primer turno.</p><ol>' +
      li(
        1,
        P[0].ok,
        'Crea tu primer frente',
        '<div class="row"><input id="onbFrN" maxlength="80" placeholder="Ej.: Galería 2 Norte"><input id="onbFrA" type="number" step="0.1" min="0" placeholder="Ancho m"><input id="onbFrH" type="number" step="0.1" min="0" placeholder="Alto m"><button class="btn sm" type="button" data-act="onbFr">Crear frente</button></div>'
      ) +
      li(
        2,
        P[1].ok,
        'Pon la meta de este turno',
        '<div class="row"><input id="onbMeta" type="number" step="0.1" min="0" placeholder="Avance en m"><button class="btn sm" type="button" data-act="onbMeta">Guardar meta</button><span class="note">' +
          esc(sLabel(n.idx)) +
          ' de hoy</span></div>'
      ) +
      li(
        3,
        P[2].ok,
        'Registra tu primer disparo',
        '<div class="row"><a class="btn sm" href="#voladura"' +
          (fr ? '' : ' aria-disabled="true"') +
          '>Ir a Per&Vol</a><span class="note">largo perforado y avance medido: la app calcula la eficiencia</span></div>'
      ) +
      '</ol>';
  }
  function onbFr() {
    var nm = $('#onbFrN').value.trim(),
      a = num($('#onbFrA').value),
      h = num($('#onbFrH').value);
    if (!nm) {
      toast('Escribe el nombre del frente');
      $('#onbFrN').focus();
      return;
    }
    if (!(a > 0) || !(h > 0) || a > 30 || h > 30) {
      toast('Escribe ancho y alto en metros');
      $('#onbFrA').focus();
      return;
    }
    put('frentes', { id: uid(), nombre: nm.slice(0, 80), tipo: 'Galería', ancho: a, alto: h, activo: true });
    MINA.vDraft = null;
    toast('Frente creado');
    if (document.activeElement) document.activeElement.blur();
    renderOnb();
  }
  function onbMeta() {
    var v = num($('#onbMeta').value);
    if (!(v > 0) || v > 500) {
      toast('Escribe la meta de avance en metros');
      $('#onbMeta').focus();
      return;
    }
    var n = nowShift(),
      t = Object.assign({}, tGet(n.fecha, n.idx));
    t.plan = Object.assign({ av: 0, t: 0, dis: 0 }, t.plan || {}, { av: v });
    put('turnos', t);
    toast('Meta guardada');
    if (document.activeElement) document.activeElement.blur();
    renderOnb();
  }
  /* focos de riesgo: reglas en focos.js */
  function focos() {
    return FOCOS.riesgo(
      {
        frentes: arr('frentes'),
        visitas: arr('visitas'),
        reportes: arr('reportes'),
        disparos: arr('disparos'),
        controles: arr('controles'),
        tareas: arr('tareas'),
        turnos: arr('turnos'),
        unidades: arr('unidades')
      },
      {
        hoy: nowShift().fecha,
        sobre: function (d) {
          return MINA.qaEval(d).fails.some(function (c) {
            return c.k === 'ob';
          });
        },
        gas: function (g) {
          return MINA.gasEval(g).fuera;
        }
      }
    );
  }
  function focoN(k) {
    return k === 'mina'
      ? 'Toda la mina'
      : k.slice(0, 3) === 'fr:'
        ? frName(k.slice(3))
        : (D.unidades[k.slice(3)] || {}).nombre || 'Unidad';
  }
  var FNIV = { bad: 'Atender hoy', warn: 'Se acumula', n: 'Vigilar' };
  function focoTxt(x) {
    return x.tipo + (x.n > 1 ? ' ×' + x.n : '');
  }
  function renderFocos() {
    var L = focos(),
      todo = ui.focoAll,
      M = todo ? L : L.slice(0, 4);
    $('#cFocos').innerHTML = L.length
      ? '<ul class="alerts">' +
        M.map(function (g) {
          var a = g.acc,
            late = a && a.fecha && a.fecha < nowShift().fecha;
          return (
            '<li class="' +
            g.niv +
            '"><div style="flex:1;min-width:0"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b>' +
            esc(focoN(g.k)) +
            '</b><span class="pill ' +
            g.niv +
            '">' +
            FNIV[g.niv] +
            '</span></div>' +
            '<div style="margin-top:3px">' +
            g.sen
              .map(function (x) {
                return (
                  '<div><b style="font-weight:600">' +
                  esc(focoTxt(x)) +
                  '</b>' +
                  (x.txt ? ': ' + esc(x.txt.slice(0, 140)) : '') +
                  ' <span class="mute">· ' +
                  fDate(x.fecha) +
                  '</span></div>'
                );
              })
              .join('') +
            '</div>' +
            (a
              ? '<div style="margin-top:5px">Acción abierta' +
                (a.resp ? ' · ' + esc(a.resp) : ' · <span style="color:var(--bad)">sin responsable</span>') +
                (a.fecha
                  ? ' · <span' +
                    (late ? ' style="color:var(--bad)"' : '') +
                    '>' +
                    (late ? 'vencida ' : 'para ') +
                    fDate(a.fecha) +
                    '</span>'
                  : '') +
                ' <button class="btn ghost sm" type="button" data-act="focoVer" data-id="' +
                esc(a.id) +
                '">Ver</button></div>'
              : MINA.canWrite && g.niv !== 'n'
                ? '<div style="margin-top:6px"><button class="btn sm w" type="button" data-act="focoAcc" data-id="' +
                  esc(g.k) +
                  '">Crear acción</button></div>'
                : '') +
            '</div></li>'
          );
        }).join('') +
        '</ul>' +
        (L.length > 4
          ? '<button class="btn ghost sm" type="button" data-act="focoAll" style="margin-top:8px">' +
            (todo ? 'Ver menos' : 'Ver los ' + L.length) +
            '</button>'
          : '') +
        '<p class="note" style="margin:10px 0 0">Junta hallazgos, tiros fallados, sobrerotura, gases y tareas vencidas. Al marcar la acción como hecha, el foco se cierra. Sin señales no significa sin riesgo: depende de lo que se registre.</p>'
      : '<div class="empty">Sin señales registradas en 7 días. Salen de las visitas, la pizarra, el QAQC y el inicio de turno.</div>';
  }
  function mantTxt(m) {
    if (!m) return '';
    var v = f0(Math.abs(m.falta)) + ' h';
    return m.falta <= 0
      ? 'Vencido hace ' + v
      : 'Faltan ' +
          v +
          (m.dias != null ? ' · unos ' + f0(m.dias) + ' día' + (Math.round(m.dias) === 1 ? '' : 's') : '');
  }
  function renderControl() {
    renderFocos();
    renderOnb();
    var n = nowShift(),
      t = tGet(n.fecha, n.idx),
      r = realOf(n.fecha, n.idx),
      frac = Math.max(n.horas, 0.5) / H();
    $('#cEye').textContent = 'Centro de control · ' + fDate(n.fecha);
    $('#cTitle').textContent = sLabel(n.idx) + ' · ' + sHours(n.idx);
    var days = [];
    for (var d = -6; d <= 0; d++) days.push(dayTotals(addDays(n.fecha, d)));
    function k(lbl, real, plan, unit, dec, sp) {
      var exp = plan * Math.min(1, frac),
        cls = plan > 0 ? ratioClass(exp > 0 ? real / exp : 1) : '';
      return (
        '<div class="kpi ' +
        cls +
        '"><div class="l">' +
        lbl +
        '</div><div class="v">' +
        (dec ? f1(real) : f0(real)) +
        '<small>' +
        unit +
        (plan > 0 ? ' / ' + (dec ? f1(plan) : f0(plan)) : '') +
        '</small></div><div class="s">' +
        (plan > 0 ? 'A esta hora: ' + (dec ? f1(exp) : f0(exp)) + ' ' + unit : 'Sin meta: fíjala en Turno') +
        '</div>' +
        spark(sp) +
        '</div>'
      );
    }
    var effs = r.shots.filter(conPerf).map(function (x) {
        return calc(x).eff;
      }),
      em = effs.length ? avg(effs) : null,
      wk = [].concat.apply(
        [],
        days.map(function (x) {
          return x.effs;
        })
      ),
      wm = wk.length ? avg(wk) : null;
    var eqs = arr('equipos'),
      op = eqs.filter(function (e) {
        return e.estado === 'op';
      }).length,
      rep = eqs.filter(function (e) {
        return e.estado === 'rep';
      }).length;
    $('#cKpis').innerHTML =
      k(
        'Avance',
        r.av,
        num(t.plan.av),
        'm',
        1,
        days.map(function (x) {
          return x.av;
        })
      ) +
      k(
        'Extracción',
        r.t,
        num(t.plan.t),
        't',
        0,
        days.map(function (x) {
          return x.t;
        })
      ) +
      k(
        'Disparos',
        r.dis,
        num(t.plan.dis),
        '',
        0,
        days.map(function (x) {
          return x.dis;
        })
      ) +
      '<div class="kpi ' +
      (em != null ? effClass(em) : '') +
      '"><div class="l">Eficiencia de voladura</div><div class="v">' +
      (em != null ? f0(em) : '–') +
      '<small>%</small></div><div class="s">Promedio semana: ' +
      (wm != null ? f0(wm) + ' %' : '–') +
      '</div>' +
      spark(
        days.map(function (x) {
          return x.eff;
        })
      ) +
      '</div>' +
      '<div class="kpi ' +
      (eqs.length ? (rep ? 'bad' : 'ok') : '') +
      '"><div class="l">Equipos operativos</div><div class="v">' +
      op +
      '<small>de ' +
      eqs.length +
      '</small></div><div class="s">' +
      (rep ? rep + ' parado' + (rep > 1 ? 's' : '') : 'Ninguno parado') +
      '</div></div>';
    /* curva */
    curve('#cCurve', t, r.ctrls, n.horas);
    $('#cCurveSub').textContent =
      num(t.plan.av) > 0 ? f1(r.av) + ' de ' + f1(num(t.plan.av)) + ' m' : 'sin meta de avance';
    /* atención */
    var al = [],
      nextH = Math.floor(n.horas / INT()) * INT();
    if (!num(t.plan.av) && !num(t.plan.t))
      al.push(['warn', 'El turno no tiene meta. <a href="#turno">Fíjala en Turno</a>.']);
    if (
      nextH > 0 &&
      !r.ctrls.some(function (c) {
        return c.h >= nextH;
      })
    )
      al.push(['warn', 'Falta el control de la hora ' + nextH + '. <a href="#turno">Regístralo</a>.']);
    r.ctrls.forEach(function (c) {
      if (c.causa && !c.tareaId)
        al.push(['bad', 'Desvío sin acción a la hora ' + esc(c.h) + ': ' + esc(c.causa) + '.']);
    });
    eqs
      .filter(function (e) {
        return e.estado === 'rep';
      })
      .forEach(function (e) {
        var p = arr('paradas').filter(function (x) {
          return x.equipo === e.id && !x.fin;
        })[0];
        al.push([
          'bad',
          esc(e.nombre) +
            ' parado' +
            (p ? ' desde ' + ago(new Date(p.inicio).getTime()).replace('hace ', 'hace ') + ' · ' + esc(p.causa) : '')
        ]);
      });
    eqs.forEach(function (e) {
      var m = FOCOS.mant(e, n.fecha);
      if (m && m.niv === 'bad')
        al.push([
          'bad',
          'Mantenimiento de ' +
            esc(e.nombre) +
            ': ' +
            mantTxt(m).toLowerCase() +
            '. <a href="#equipos">Ver equipos</a>.'
        ]);
    });
    arr('disparos')
      .filter(function (x) {
        return x.fecha >= addDays(n.fecha, -1) && conPerf(x) && calc(x).eff < 85;
      })
      .forEach(function (x) {
        al.push([
          'bad',
          'Disparo de ' +
            f0(calc(x).eff) +
            ' % en ' +
            esc(frName(x.frente)) +
            ' (' +
            fDate(x.fecha) +
            '). Revisa el arranque.'
        ]);
      });
    arr('tareas')
      .filter(function (x) {
        return x.bloq && x.col !== 'hecho';
      })
      .forEach(function (x) {
        al.push(['bad', 'Bloqueada: ' + esc(x.titulo) + ' · ' + esc(x.bloq)]);
      });
    arr('tareas')
      .filter(function (x) {
        return x.col !== 'hecho' && x.fecha && x.fecha < n.fecha;
      })
      .forEach(function (x) {
        al.push(['warn', 'Atrasada desde ' + fDate(x.fecha) + ': ' + esc(x.titulo)]);
      });
    var pq = arr('disparos').filter(function (x) {
      return !x.qa && x.fecha >= addDays(n.fecha, -2);
    }).length;
    if (pq)
      al.push([
        'warn',
        pq +
          ' disparo' +
          (pq > 1 ? 's' : '') +
          ' sin QAQC en los últimos 3 días. <a href="#voladura" data-act="goQA">Evaluar</a>.'
      ]);
    if (arr('reportes').length) {
      var ps = prevShift(n.fecha, n.idx),
        sinR = MINA.pzFrentes(ps.f).filter(function (fr) {
          return !MINA.repOf(ps.f, ps.i, fr.id);
        }).length;
      if (sinR)
        al.push([
          'warn',
          sinR +
            ' frente' +
            (sinR > 1 ? 's' : '') +
            ' sin reporte del ' +
            esc(sLabel(ps.i).toLowerCase()) +
            ' anterior. <a href="#pizarra">Ver pizarra</a>.'
        ]);
    }
    if (!al.length) al.push(['ok', 'Todo en orden: sin desvíos abiertos, equipos parados ni tareas bloqueadas.']);
    $('#cAlerts').innerHTML =
      al
        .slice(0, 6)
        .map(function (a) {
          return '<li class="' + a[0] + '"><span>' + a[1] + '</span></li>';
        })
        .join('') + (al.length > 6 ? '<li><span class="mute">y ' + (al.length - 6) + ' más</span></li>' : '');
    /* pareto */
    var since = addDays(n.fecha, -6),
      agg = {},
      tot = 0,
      porFr = ui.parBy === 'fr';
    arr('controles').forEach(function (c) {
      if (c.fecha >= since && c.causa && num(c.min) > 0) {
        var kk = porFr ? (c.frente ? frName(c.frente) : 'Sin frente') : c.causa;
        agg[kk] = (agg[kk] || 0) + num(c.min);
        tot += num(c.min);
      }
    });
    var seg = document.getElementById('parSeg');
    if (seg)
      seg.innerHTML =
        '<button type="button" data-act="parBy" data-v="causa" class="' +
        (porFr ? '' : 'on') +
        '">Por causa</button><button type="button" data-act="parBy" data-v="fr" class="' +
        (porFr ? 'on' : '') +
        '">Por frente</button>';
    var ks = Object.keys(agg).sort(function (a, b) {
        return agg[b] - agg[a];
      }),
      mx = ks.length ? agg[ks[0]] : 1,
      cum = 0;
    $('#cPareto').innerHTML = ks.length
      ? '<div class="hbars">' +
        ks
          .slice(0, 7)
          .map(function (k2) {
            cum += agg[k2];
            return (
              '<div class="hb"><span class="t">' +
              esc(k2) +
              '</span><span class="v">' +
              f1(agg[k2] / 60) +
              ' h · ' +
              f0((cum / tot) * 100) +
              ' % acum.</span><div class="track"><i style="width:' +
              ((agg[k2] / mx) * 100).toFixed(1) +
              '%"></i></div></div>'
            );
          })
          .join('') +
        '</div><p class="note" style="margin:12px 0 0">' +
        f1(tot / 60) +
        ' horas perdidas en 7 días. Ataca primero la causa de arriba.</p>'
      : '<div class="empty">Sin demoras registradas en 7 días. Se anotan en cada control del turno.</div>';
    /* equipos */
    $('#cEq').innerHTML = eqs.length
      ? '<div class="hbars">' +
        eqs
          .sort(function (a, b) {
            return availability(a.id) - availability(b.id);
          })
          .slice(0, 7)
          .map(function (e) {
            var a = availability(e.id),
              cl = a >= 0.9 ? 'ok' : a >= 0.75 ? 'warn' : 'bad',
              es = EST[e.estado] || EST.op;
            return (
              '<div class="hb"><span class="t">' +
              esc(e.nombre) +
              ' <span class="pill ' +
              es[1] +
              '">' +
              es[0] +
              '</span></span><span class="v">' +
              f0(a * 100) +
              ' %</span><div class="track"><i class="' +
              cl +
              '" style="width:' +
              (a * 100).toFixed(1) +
              '%"></i></div></div>'
            );
          })
          .join('') +
        '</div>'
      : '<div class="empty">Registra tus equipos para ver su disponibilidad.</div>';
    /* días */
    var mxd = 1;
    days.forEach(function (o) {
      mxd = Math.max(mxd, o.av, o.pl);
    });
    mxd = Math.ceil(mxd / 2) * 2;
    var W = 560,
      Hh = 200,
      L = 34,
      B = 26,
      T = 8,
      bw = (W - L - 6) / 7,
      y = function (v) {
        return T + (Hh - T - B) * (1 - v / mxd);
      },
      g = '';
    for (var s = 0; s <= 4; s++) {
      var v = (mxd * s) / 4;
      g +=
        '<line class="grid" x1="' +
        L +
        '" x2="' +
        (W - 2) +
        '" y1="' +
        y(v) +
        '" y2="' +
        y(v) +
        '"/><text x="' +
        (L - 6) +
        '" y="' +
        (y(v) + 4) +
        '" text-anchor="end">' +
        f1(v) +
        '</text>';
    }
    days.forEach(function (o, j) {
      var f = addDays(n.fecha, j - 6),
        x = L + j * bw + bw * 0.22,
        w = bw * 0.56;
      g +=
        '<rect class="bar' +
        (j === 6 ? ' cur' : '') +
        '" x="' +
        x.toFixed(1) +
        '" y="' +
        y(o.av).toFixed(1) +
        '" width="' +
        w.toFixed(1) +
        '" height="' +
        (Hh - B - y(o.av)).toFixed(1) +
        '" rx="2"><title>' +
        fDate(f) +
        ': ' +
        f1(o.av) +
        ' m de ' +
        f1(o.pl) +
        ' m</title></rect>';
      if (o.pl > 0)
        g +=
          '<line class="plan" x1="' +
          (x - 4).toFixed(1) +
          '" x2="' +
          (x + w + 4).toFixed(1) +
          '" y1="' +
          y(o.pl).toFixed(1) +
          '" y2="' +
          y(o.pl).toFixed(1) +
          '"/>';
      g +=
        '<text x="' +
        (x + w / 2).toFixed(1) +
        '" y="' +
        (Hh - 8) +
        '" text-anchor="middle">' +
        new Date(f + 'T12:00:00').toLocaleDateString('es-EC', { weekday: 'short' }).slice(0, 3) +
        '</text>';
    });
    $('#cDays').innerHTML =
      '<svg viewBox="0 0 ' + W + ' ' + Hh + '" role="img" aria-label="Avance diario real contra plan">' + g + '</svg>';
    renderFeed();
  }
  function curve(sel, t, cs, hNow) {
    var pl = num(t.plan.av),
      mx = Math.max(1, pl);
    cs.forEach(function (c) {
      mx = Math.max(mx, num(c.av));
    });
    if (!pl && !cs.length) {
      $(sel).innerHTML =
        '<div class="empty">Fija la meta de avance del turno para ver la curva plan contra real.</div>';
      return;
    }
    var stp =
        [0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500].filter(function (q) {
          return q * 4 >= mx;
        })[0] || Math.ceil(mx / 4),
      dec = stp % 1 ? ((stp * 2) % 1 ? 2 : 1) : 0;
    mx = stp * 4;
    var W = 560,
      Hh = 210,
      L = 34,
      B = 26,
      T = 10,
      R = 12,
      x = function (h) {
        return L + ((W - L - R) * h) / H();
      },
      y = function (v) {
        return T + (Hh - T - B) * (1 - v / mx);
      },
      g = '';
    for (var s = 0; s <= 4; s++) {
      var v = (mx * s) / 4;
      g +=
        '<line class="grid" x1="' +
        L +
        '" x2="' +
        (W - R) +
        '" y1="' +
        y(v) +
        '" y2="' +
        y(v) +
        '"/><text x="' +
        (L - 6) +
        '" y="' +
        (y(v) + 4) +
        '" text-anchor="end">' +
        fx(v, dec) +
        '</text>';
    }
    for (var h = 0; h <= H(); h += INT())
      g += '<text x="' + x(h) + '" y="' + (Hh - 8) + '" text-anchor="middle">' + h + 'h</text>';
    if (pl > 0) {
      g +=
        '<polygon class="band" points="' +
        x(0) +
        ',' +
        y(0) +
        ' ' +
        x(H()) +
        ',' +
        y(pl * 0.95) +
        ' ' +
        x(H()) +
        ',' +
        y(Math.min(mx, pl * 1.05)) +
        '" opacity=".7"/>';
      g += '<line class="pl" x1="' + x(0) + '" y1="' + y(0) + '" x2="' + x(H()) + '" y2="' + y(pl) + '"/>';
    }
    if (hNow != null && hNow > 0 && hNow < H())
      g +=
        '<line class="now" x1="' +
        x(hNow).toFixed(1) +
        '" x2="' +
        x(hNow).toFixed(1) +
        '" y1="' +
        T +
        '" y2="' +
        (Hh - B) +
        '"/>';
    if (cs.length) {
      var p = 'M' + x(0) + ' ' + y(0);
      cs.forEach(function (c) {
        p += ' L' + x(c.h).toFixed(1) + ' ' + y(num(c.av)).toFixed(1);
      });
      g += '<path class="rl" d="' + p + '"/>';
      cs.forEach(function (c) {
        g +=
          '<circle class="pt" cx="' +
          x(c.h).toFixed(1) +
          '" cy="' +
          y(num(c.av)).toFixed(1) +
          '" r="4.5"><title>' +
          esc(c.h) +
          ' h: ' +
          f1(num(c.av)) +
          ' m</title></circle>';
      });
    }
    $(sel).innerHTML =
      '<svg viewBox="0 0 ' +
      W +
      ' ' +
      Hh +
      '" role="img" aria-label="Avance acumulado del turno contra el plan">' +
      g +
      '</svg>';
  }
  var feedSeq = 0;
  function renderFeed() {
    var it = [];
    arr('disparos').forEach(function (d) {
      it.push({
        ts: d.ts || 0,
        by: d.por,
        demo: d.demo,
        t:
          'registró un disparo en ' +
          frName(d.frente) +
          ': ' +
          f2(num(d.avance)) +
          ' m' +
          (conPerf(d) ? ' · ' + f0(calc(d).eff) + ' %' : '')
      });
    });
    arr('controles').forEach(function (c) {
      it.push({
        ts: c.ts || 0,
        by: c.por,
        demo: c.demo,
        t:
          'control de las ' +
          c.h +
          ' h · ' +
          sLabel(c.i).replace('Turno ', 'turno ') +
          (c.causa ? ' · ' + c.causa + (num(c.min) ? ' (' + f0(num(c.min)) + ' min)' : '') : '')
      });
    });
    arr('tareas').forEach(function (x) {
      it.push({
        ts: x.ts || 0,
        by: x.ed || x.por,
        demo: x.demo,
        t: (x.col === 'hecho' ? 'cerró ' : 'actualizó ') + '«' + x.titulo + '»'
      });
    });
    arr('paradas').forEach(function (p) {
      var e = D.equipos[p.equipo];
      it.push({
        ts: p.ts || 0,
        by: p.por,
        demo: p.demo,
        t: 'reportó parada de ' + (e ? e.nombre : 'un equipo') + ': ' + p.causa
      });
    });
    it.sort(function (a, b) {
      return b.ts - a.ts;
    });
    it = it.slice(0, 8);
    var ul = $('#cFeed');
    if (!it.length) {
      ul.innerHTML =
        '<li style="display:block"><div class="empty">Aquí aparece lo que registra cada persona.</div></li>';
      return;
    }
    $('#cFeedSub').textContent = MINA.mode === 'db' ? 'en vivo' : 'este equipo';
    ul.innerHTML = it
      .map(function (x) {
        return (
          '<li><span class="av" data-u="' +
          esc(x.by || '') +
          '"></span><span><b' +
          (x.by ? ' data-n="' + esc(x.by) + '"' : '') +
          '>' +
          (!x.by ? (x.demo ? 'Ejemplo' : 'Alguien') : MINA.mode === 'db' ? '…' : 'Tú') +
          '</b> ' +
          esc(x.t) +
          '</span><time>' +
          ago(x.ts) +
          '</time></li>'
        );
      })
      .join('');
    if (MINA.mode === 'db' && MINA.U) {
      var seq = ++feedSeq,
        ids = it
          .map(function (x) {
            return x.by;
          })
          .filter(Boolean);
      MINA.U.profiles(ids).then(function (ps) {
        if (seq !== feedSeq) return;
        Object.assign(profs, ps);
        ul.querySelectorAll('[data-n]').forEach(function (b) {
          var p = ps[b.dataset.n];
          b.textContent = p ? (p.isMe ? 'Tú' : p.name || 'Alguien') : 'Alguien';
        });
        ul.querySelectorAll('.av').forEach(function (s) {
          var p = ps[s.dataset.u];
          if (p) {
            var im = document.createElement('img');
            im.alt = '';
            im.src = p.avatarUrl;
            s.replaceWith(im);
          }
        });
      });
    }
  }

  /* lo que usan otros archivos */
  Object.assign(MINA, {
    curve: curve,
    FNIV: FNIV,
    focoN: focoN,
    focos: focos,
    focoTxt: focoTxt,
    mantTxt: mantTxt,
    onbFr: onbFr,
    onbKey: onbKey,
    onbMeta: onbMeta,
    renderControl: renderControl,
    renderFocos: renderFocos,
    renderOnb: renderOnb
  });
})();
