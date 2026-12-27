/* Per&Vol: control de calidad del disparo */
(function () {
  'use strict';
  var MINA = window.MINA;
  var $ = MINA.$,
    addDays = MINA.addDays,
    arr = MINA.arr,
    D = MINA.D,
    esc = MINA.esc,
    f0 = MINA.f0,
    f1 = MINA.f1,
    f2 = MINA.f2,
    fDate = MINA.fDate,
    frName = MINA.frName,
    fx = MINA.fx,
    num = MINA.num,
    ui = MINA.ui,
    avg = MINA.avg,
    calc = MINA.calc,
    conPerf = MINA.conPerf,
    effClass = MINA.effClass,
    nowShift = MINA.nowShift,
    secForma = MINA.secForma,
    sLabel = MINA.sLabel,
    sNames = MINA.sNames,
    pro = MINA.pro,
    secArea = MINA.secArea;

  /* ---- QAQC ---- */
  var QACT = {
    tal: 'Marcar la malla con plantilla y verificar el número de taladros antes de cargar.',
    L: 'Perforar a la longitud completa de la barra; revisar desgaste de broca y empates.',
    eff: 'Revisar el arranque: alivios, paralelismo y carga del arranque.',
    ob: 'Bajar la carga del contorno (cartuchos espaciados) y mejorar el paralelismo de la periferia.',
    fc: 'Cargar según el diseño: controlar cartuchos por taladro y entregar el explosivo por disparo.',
    fall: 'Revisar mecha y fulminantes, limpiar taladros antes de cargar y eliminar tiros cortados con procedimiento seguro.',
    par: 'Usar guiadores de paralelismo y reforzar la capacitación del perforista.',
    frag: 'Revisar el burden de las ayudas y la secuencia de salida; si hay bancos, ajustar la carga de producción.'
  };
  function qaEval(d, q) {
    q = q || d.qa || {};
    var P = pro(),
      fr = D.frentes[d.frente],
      dis = q.dis || (fr && fr.diseno) || null,
      out = [];
    function add(k, l, st, v, t) {
      out.push({ k: k, l: l, st: st, v: v, t: t });
    }
    if (dis && num(q.tal) > 0) {
      var dv = ((num(q.tal) - dis.N) / dis.N) * 100,
        ad = Math.abs(dv);
      add(
        'tal',
        'Taladros perforados',
        ad <= P.tolN ? 'ok' : ad <= 2 * P.tolN ? 'warn' : 'fail',
        f0(num(q.tal)) + ' de ' + dis.N,
        '±' + P.tolN + ' %'
      );
    } else add('tal', 'Taladros perforados', 'na', dis ? 'sin dato' : 'sin diseño', '');
    var Ld = dis ? dis.L : num(d.barra) * 0.3048 - 0.12,
      Lm = num(q.Lm) || num(d.perf),
      rl = Ld > 0 ? (Lm / Ld) * 100 : 0;
    add(
      'L',
      'Longitud perforada',
      rl >= P.tolL ? 'ok' : rl >= P.tolL - 5 ? 'warn' : 'fail',
      f2(Lm) + ' m · ' + f0(rl) + ' %',
      '≥ ' + P.tolL + ' %'
    );
    var e = calc(d).eff;
    if (!conPerf(d)) add('eff', 'Eficiencia del disparo', 'na', 'sin largo perforado', '≥ ' + P.tolEff + ' %');
    else
      add(
        'eff',
        'Eficiencia del disparo',
        e >= P.tolEff ? 'ok' : e >= P.tolEff - 5 ? 'warn' : 'fail',
        f0(e) + ' %',
        '≥ ' + P.tolEff + ' %'
      );
    if (num(q.anchoR) && num(q.altoR)) {
      var fo = secForma(d.frente),
        Sd = secArea(num(d.ancho), num(d.alto), fo),
        Sr = secArea(num(q.anchoR), num(q.altoR), fo),
        ob = (Sr / Sd - 1) * 100;
      add(
        'ob',
        ob < 0 ? 'Subexcavación' : 'Sobrerotura',
        ob < -5 ? 'warn' : ob <= P.tolOB ? 'ok' : ob <= P.tolOB2 ? 'warn' : 'fail',
        fx(ob, 1) + ' %',
        '≤ ' + P.tolOB + ' %'
      );
    } else add('ob', 'Sobrerotura', 'na', 'sin medir', '');
    if (dis && dis.fc && num(d.kg) > 0) {
      /* misma sección que el diseño: así solo compara la carga, no la forma */ var fcr =
          +dis.S > 0 && num(d.avance) > 0 ? num(d.kg) / (dis.S * num(d.avance)) : calc(d).fc,
        dfc = (fcr / dis.fc - 1) * 100;
      add(
        'fc',
        'Factor de carga',
        Math.abs(dfc) <= P.tolFC ? 'ok' : Math.abs(dfc) <= 2 * P.tolFC ? 'warn' : 'fail',
        f2(fcr) + ' · ' + (dfc > 0 ? '+' : '') + f0(dfc) + ' %',
        '±' + P.tolFC + ' %'
      );
    } else add('fc', 'Factor de carga', 'na', num(d.kg) ? 'sin diseño' : 'sin kg', '');
    if (q.fall != null && q.fall !== '') {
      var fl = num(q.fall);
      add('fall', 'Tiros fallados o soplados', fl === 0 ? 'ok' : fl === 1 ? 'warn' : 'fail', f0(fl), '0');
    } else add('fall', 'Tiros fallados o soplados', 'na', 'sin evaluar', '0');
    add(
      'par',
      'Paralelismo',
      q.par ? (q.par === 'Bien' ? 'ok' : q.par === 'Regular' ? 'warn' : 'fail') : 'na',
      q.par || 'sin evaluar',
      'Bien'
    );
    add(
      'frag',
      'Fragmentación',
      q.frag ? (q.frag === 'Buena' ? 'ok' : q.frag === 'Regular' ? 'warn' : 'fail') : 'na',
      q.frag || 'sin evaluar',
      'Buena'
    );
    var ev = out.filter(function (c) {
        return c.st !== 'na';
      }),
      ok = ev.filter(function (c) {
        return c.st === 'ok';
      }).length;
    return {
      crit: out,
      score: ev.length ? (ok / ev.length) * 100 : 0,
      n: ev.length,
      conforme: !out.some(function (c) {
        return c.st === 'fail';
      }),
      fails: out.filter(function (c) {
        return c.st === 'fail';
      }),
      warns: out.filter(function (c) {
        return c.st === 'warn';
      }),
      dis: dis
    };
  }
  MINA.qaDraft = null;

  function qaPending() {
    var since = addDays(nowShift().fecha, -14);
    return arr('disparos')
      .filter(function (d) {
        return !d.qa && d.fecha >= since;
      })
      .sort(function (a, b) {
        return (b.fecha + b.turno).localeCompare(a.fecha + a.turno);
      });
  }
  function qaList(days, fr) {
    var since = addDays(nowShift().fecha, -(days - 1));
    return arr('disparos')
      .filter(function (d) {
        return d.qa && d.fecha >= since && (!fr || d.frente === fr);
      })
      .sort(function (a, b) {
        return (b.fecha + b.turno).localeCompare(a.fecha + a.turno);
      });
  }
  function critIcon(st) {
    return st === 'ok' ? '✓' : st === 'warn' ? '!' : st === 'fail' ? '✕' : '–';
  }
  function renderQA(full) {
    var L = qaList(30, ''),
      ev = L.map(function (d) {
        return qaEval(d);
      }),
      conf = ev.filter(function (x) {
        return x.conforme;
      }).length,
      obs = [],
      fall = 0;
    L.forEach(function (d, i) {
      var c = ev[i].crit.filter(function (x) {
        return x.k === 'ob' && x.st !== 'na';
      })[0];
      if (c) obs.push(parseFloat(c.v.replace(',', '.')));
      fall += num(d.qa.fall);
    });
    var pend = qaPending(),
      em = L.some(conPerf)
        ? avg(
            L.filter(conPerf).map(function (d) {
              return calc(d).eff;
            })
          )
        : null,
      pc = L.length ? (conf / L.length) * 100 : null;
    $('#qaKpis').innerHTML =
      '<div class="kpi ' +
      (pc == null ? '' : pc >= 85 ? 'ok' : pc >= 70 ? 'warn' : 'bad') +
      '"><div class="l">Disparos conformes</div><div class="v">' +
      (pc == null ? '–' : f0(pc)) +
      '<small>%</small></div><div class="s">' +
      conf +
      ' de ' +
      L.length +
      ' evaluados · 30 días</div></div>' +
      '<div class="kpi ' +
      (pend.length ? 'warn' : 'ok') +
      '"><div class="l">Sin evaluar</div><div class="v">' +
      pend.length +
      '</div><div class="s">Disparos de los últimos 14 días</div></div>' +
      '<div class="kpi ' +
      (em == null ? '' : effClass(em)) +
      '"><div class="l">Eficiencia media</div><div class="v">' +
      (em == null ? '–' : f0(em)) +
      '<small>%</small></div><div class="s">Disparos evaluados</div></div>' +
      '<div class="kpi ' +
      (obs.length ? (avg(obs) <= pro().tolOB ? 'ok' : avg(obs) <= pro().tolOB2 ? 'warn' : 'bad') : '') +
      '"><div class="l">Sobrerotura media</div><div class="v">' +
      (obs.length ? fx(avg(obs), 1) : '–') +
      '<small>%</small></div><div class="s">' +
      obs.length +
      ' disparos medidos</div></div>' +
      '<div class="kpi ' +
      (fall ? 'bad' : 'ok') +
      '"><div class="l">Tiros fallados</div><div class="v">' +
      f0(fall) +
      '</div><div class="s">En 30 días</div></div>';
    if (ui.qaId && !D.disparos[ui.qaId]) {
      ui.qaId = null;
      MINA.qaDraft = null;
    }
    if (full || !$('#qaForm').innerHTML) qaFormRender();
    qaResRender();
    $('#qaTbl').innerHTML =
      '<thead><tr><th>Fecha</th><th>Frente</th><th>Resultado</th><th>Fuera de meta</th><th class="w"></th></tr></thead><tbody>' +
      (L.length
        ? L.map(function (d, i) {
            var r = ev[i];
            return (
              '<tr><td>' +
              fDate(d.fecha) +
              '<br><small class="mute">' +
              esc(sNames()[d.turno] || '') +
              '</small></td><td>' +
              esc(frName(d.frente)) +
              '</td><td><span class="pill ' +
              (r.conforme ? (r.warns.length ? 'warn' : 'ok') : 'bad') +
              '">' +
              (r.conforme ? (r.warns.length ? 'Con observaciones' : 'Conforme') : 'No conforme') +
              '</span></td><td>' +
              (r.fails
                .concat(r.warns)
                .map(function (c) {
                  return esc(c.l);
                })
                .join(', ') || '<span class="mute">—</span>') +
              '</td><td class="w"><button class="btn ghost sm" data-act="qaPick" data-id="' +
              esc(d.id) +
              '">Revisar</button></td></tr>'
            );
          }).join('')
        : '<tr><td colspan="5" class="mute">Aún no hay disparos evaluados.</td></tr>') +
      '</tbody>';
  }
  function qaFormRender() {
    var box = $('#qaForm');
    if (!ui.qaId) {
      var pend = qaPending();
      box.innerHTML =
        '<div class="ph"><h3>Disparos por evaluar</h3><small>últimos 14 días</small></div>' +
        (pend.length
          ? '<div class="stack" style="gap:8px">' +
            pend
              .slice(0, 12)
              .map(function (d) {
                var c = calc(d);
                return (
                  '<div class="row" style="justify-content:space-between;border:1px solid var(--line2);border-radius:6px;padding:8px 10px"><span><b>' +
                  esc(frName(d.frente)) +
                  '</b><br><small class="mute">' +
                  fDate(d.fecha) +
                  ' · ' +
                  esc(sNames()[d.turno] || '') +
                  ' · ' +
                  f2(num(d.avance)) +
                  ' m' +
                  (num(d.perf) > 0 ? ' · ' + f0(c.eff) + ' %' : '') +
                  '</small></span><button class="btn sm w" data-act="qaPick" data-id="' +
                  esc(d.id) +
                  '">Evaluar</button></div>'
                );
              })
              .join('') +
            '</div>'
          : '<div class="empty">Todos los disparos recientes están evaluados.</div>');
      return;
    }
    var d = D.disparos[ui.qaId],
      q = MINA.qaDraft,
      fr = D.frentes[d.frente],
      dis = (d.qa && d.qa.dis) || (fr && fr.diseno);
    function chips(id, vals, sel) {
      return (
        '<div class="chips" role="group">' +
        vals
          .map(function (v) {
            return (
              '<button type="button" data-act="qaChip" data-k="' +
              id +
              '" data-v="' +
              v +
              '"' +
              (sel === v ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') +
              '>' +
              v +
              '</button>'
            );
          })
          .join('') +
        '</div>'
      );
    }
    box.innerHTML =
      '<div class="ph"><h3>' +
      esc(frName(d.frente)) +
      '</h3><small>' +
      fDate(d.fecha) +
      ' · ' +
      esc(sLabel(d.turno)) +
      '</small><button class="r btn ghost sm" type="button" data-act="qaClose">Volver</button></div>' +
      '<p class="note" style="margin:-4px 0 12px">' +
      (dis
        ? 'Diseño: ' +
          esc(dis.N) +
          ' taladros, ' +
          f2(dis.L) +
          ' m perforados, FC ' +
          f2(dis.fc) +
          ' kg/m³ (clase ' +
          esc(dis.cls) +
          ').'
        : 'Este frente no tiene diseño guardado: guárdalo en <b>Diseño</b> para comparar taladros y carga.') +
      '</p>' +
      '<form id="qaF"><div class="fields">' +
      '<label class="f">Taladros perforados<input type="number" id="qTal" min="0" step="1" value="' +
      esc(q.tal) +
      '"></label>' +
      '<label class="f">Largo medido promedio (m)<input type="number" id="qLm" min="0" step="0.01" value="' +
      esc(q.Lm) +
      '"></label>' +
      '<label class="f">Tiros fallados o soplados<input type="number" id="qFall" min="0" step="1" value="' +
      esc(q.fall) +
      '"></label>' +
      '<label class="f">Ancho real tras el disparo (m)<input type="number" id="qAn" min="0" step="0.05" value="' +
      esc(q.anchoR) +
      '" placeholder="Diseño ' +
      f1(num(d.ancho)) +
      '"></label>' +
      '<label class="f">Alto real tras el disparo (m)<input type="number" id="qAl" min="0" step="0.05" value="' +
      esc(q.altoR) +
      '" placeholder="Diseño ' +
      f1(num(d.alto)) +
      '"></label></div>' +
      '<div class="fields" style="margin-top:12px"><div><div class="f" style="margin-bottom:6px">Paralelismo</div>' +
      chips('par', ['Bien', 'Regular', 'Mal'], q.par) +
      '</div><div><div class="f" style="margin-bottom:6px">Fragmentación</div>' +
      chips('frag', ['Buena', 'Regular', 'Bancos'], q.frag) +
      '</div></div>' +
      '<label class="f" style="margin-top:12px">Observaciones<input id="qObs" value="' +
      esc(q.obs) +
      '" placeholder="Ej.: tacos de 15 cm en el hastial derecho"></label>' +
      '<div class="row w" style="margin-top:14px"><button class="btn" type="submit">Guardar evaluación</button><span class="note">La ve todo el equipo y entra al informe.</span></div></form>';
  }
  function qaRead() {
    if (!$('#qTal')) return;
    var q = MINA.qaDraft;
    q.tal = $('#qTal').value;
    q.Lm = $('#qLm').value;
    q.fall = $('#qFall').value;
    q.anchoR = $('#qAn').value;
    q.altoR = $('#qAl').value;
    q.obs = $('#qObs').value;
  }
  function qaResRender() {
    var box = $('#qaRes');
    if (!ui.qaId) {
      box.innerHTML =
        '<div class="ph"><h3>Criterios de calidad</h3></div><div class="crit">' +
        [
          ['Taladros perforados', '±' + pro().tolN + ' % del diseño'],
          ['Longitud perforada', '≥ ' + pro().tolL + ' % del diseño'],
          ['Eficiencia del disparo', '≥ ' + pro().tolEff + ' %'],
          ['Sobrerotura', '≤ ' + pro().tolOB + ' % (crítico > ' + pro().tolOB2 + ' %)'],
          ['Factor de carga', '±' + pro().tolFC + ' % del diseño'],
          ['Tiros fallados o soplados', '0'],
          ['Paralelismo', 'Bien'],
          ['Fragmentación', 'Buena (sin bancos)']
        ]
          .map(function (c) {
            return '<div class="na"><i>·</i><span>' + c[0] + '</span><span class="v">' + c[1] + '</span></div>';
          })
          .join('') +
        '</div><p class="note" style="margin-top:12px">Un disparo es <b>conforme</b> si ningún criterio queda en rojo. Elige un disparo para evaluarlo.</p>';
      return;
    }
    var d = D.disparos[ui.qaId],
      r = qaEval(d, Object.assign({}, MINA.qaDraft, { dis: (d.qa && d.qa.dis) || null }));
    var R = 38,
      C = 2 * Math.PI * R,
      cl = r.conforme ? (r.warns.length ? 'warn' : 'ok') : 'bad';
    box.innerHTML =
      '<div class="score"><div class="gauge" style="margin:0"><svg viewBox="0 0 92 92" aria-hidden="true"><circle class="trk" cx="46" cy="46" r="' +
      R +
      '"/><circle class="val ' +
      cl +
      '" cx="46" cy="46" r="' +
      R +
      '" stroke-dasharray="' +
      ((C * r.score) / 100).toFixed(1) +
      ' ' +
      C.toFixed(1) +
      '" transform="rotate(-90 46 46)"/><text x="46" y="53" text-anchor="middle">' +
      f0(r.score) +
      '%</text></svg></div><div><span class="pill ' +
      cl +
      '">' +
      (r.conforme ? 'Conforme' : 'No conforme') +
      '</span><p style="margin:6px 0 0;font-size:14px">' +
      r.n +
      ' de 8 criterios evaluados.</p></div></div>' +
      '<div class="crit">' +
      r.crit
        .map(function (c) {
          return (
            '<div class="' +
            c.st +
            '"><i>' +
            critIcon(c.st) +
            '</i><span>' +
            esc(c.l) +
            (c.t ? '<small>meta ' + esc(c.t) + '</small>' : '') +
            '</span><span class="v">' +
            esc(c.v) +
            '</span></div>'
          );
        })
        .join('') +
      '</div>' +
      (r.fails.length || r.warns.length
        ? '<div class="nc">' +
          r.fails
            .concat(r.warns)
            .map(function (c) {
              return (
                '<div class="' +
                (c.st === 'warn' ? 'warn' : '') +
                '"><b>' +
                esc(c.l) +
                ': ' +
                esc(c.v) +
                '</b>' +
                esc(QACT[c.k]) +
                '</div>'
              );
            })
            .join('') +
          '</div>' +
          (r.fails.length
            ? '<div class="row w" style="margin-top:10px"><button class="btn ghost sm" type="button" data-act="qaAction">Crear acción en el tablero</button></div>'
            : '')
        : '');
  }

  /* lo que usan otros archivos */
  Object.assign(MINA, {
    QACT: QACT,
    qaEval: qaEval,
    qaList: qaList,
    qaRead: qaRead,
    qaResRender: qaResRender,
    renderQA: renderQA
  });
})();
