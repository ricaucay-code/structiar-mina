/* Informes de voladura y de gerencia */
(function () {
  'use strict';
  var MINA = window.MINA;
  var $ = MINA.$,
    addDays = MINA.addDays,
    arr = MINA.arr,
    cfg = MINA.cfg,
    D = MINA.D,
    esc = MINA.esc,
    f0 = MINA.f0,
    f1 = MINA.f1,
    f2 = MINA.f2,
    fDate = MINA.fDate,
    frente = MINA.frente,
    frName = MINA.frName,
    frOpts = MINA.frOpts,
    fx = MINA.fx,
    num = MINA.num,
    profs = MINA.profs,
    toast = MINA.toast,
    ui = MINA.ui,
    avg = MINA.avg,
    calc = MINA.calc,
    conPerf = MINA.conPerf,
    costoDisp = MINA.costoDisp,
    costoSum = MINA.costoSum,
    effClass = MINA.effClass,
    eqKpi = MINA.eqKpi,
    nowShift = MINA.nowShift,
    realOf = MINA.realOf,
    sHours = MINA.sHours,
    sLabel = MINA.sLabel,
    sNames = MINA.sNames,
    tGet = MINA.tGet,
    tk = MINA.tk,
    FNIV = MINA.FNIV,
    focoN = MINA.focoN,
    focos = MINA.focos,
    focoTxt = MINA.focoTxt,
    pmDias = MINA.pmDias,
    pmFr = MINA.pmFr,
    resTxt = MINA.resTxt,
    semRes = MINA.semRes,
    curT = MINA.curT,
    fCant = MINA.fCant,
    SEG = MINA.SEG,
    segCur = MINA.segCur,
    segEstado = MINA.segEstado,
    VEQ = MINA.VEQ,
    vEst = MINA.vEst,
    vFind = MINA.vFind,
    visOf = MINA.visOf,
    VSEV = MINA.VSEV,
    polIngresos = MINA.polIngresos,
    polvorin = MINA.polvorin,
    pro = MINA.pro,
    QACT = MINA.QACT,
    qaEval = MINA.qaEval,
    qaList = MINA.qaList;

  /* ---- Informe ---- */
  function infData() {
    var days = ui.infPer === '7' ? 7 : ui.infPer === 'mes' ? +nowShift().fecha.slice(8) : 30,
      L = qaList(days, ui.infFr),
      ev = L.map(function (d) {
        return qaEval(d);
      });
    var keys = ['tal', 'L', 'eff', 'ob', 'fc', 'fall', 'par', 'frag'],
      byK = {};
    keys.forEach(function (k) {
      byK[k] = { l: '', n: 0, ok: 0, warn: 0, fail: 0, t: '' };
    });
    ev.forEach(function (r) {
      r.crit.forEach(function (c) {
        var o = byK[c.k];
        o.l = c.l.replace('Subexcavación', 'Sobrerotura');
        o.t = c.t || o.t;
        if (c.st === 'na') return;
        o.n++;
        o[c.st]++;
      });
    });
    var byF = {};
    L.forEach(function (d, i) {
      var o = (byF[d.frente] = byF[d.frente] || { n: 0, conf: 0, eff: [], ob: [], fall: 0 });
      o.n++;
      if (ev[i].conforme) o.conf++;
      if (conPerf(d)) o.eff.push(calc(d).eff);
      var c = ev[i].crit.filter(function (x) {
        return x.k === 'ob' && x.st !== 'na';
      })[0];
      if (c) o.ob.push(parseFloat(c.v.replace(',', '.')));
      o.fall += num(d.qa.fall);
    });
    var conf = ev.filter(function (r) {
        return r.conforme;
      }).length,
      ncs = [];
    L.forEach(function (d, i) {
      ev[i].fails.forEach(function (c) {
        ncs.push({ d: d, c: c });
      });
    });
    var cnt = {};
    ncs.forEach(function (x) {
      cnt[x.c.k] = (cnt[x.c.k] || 0) + 1;
    });
    return {
      days: days,
      L: L,
      ev: ev,
      byK: byK,
      keys: keys,
      byF: byF,
      conf: conf,
      ncs: ncs,
      cnt: cnt,
      total: arr('disparos').filter(function (d) {
        return d.fecha >= addDays(nowShift().fecha, -(days - 1)) && (!ui.infFr || d.frente === ui.infFr);
      }).length
    };
  }
  function perLabel() {
    return ui.infPer === '7' ? 'Últimos 7 días' : ui.infPer === 'mes' ? 'Mes en curso' : 'Últimos 30 días';
  }
  function renderInf() {
    var X = infData(),
      box = $('#vt-inf'),
      pc = X.L.length ? (X.conf / X.L.length) * 100 : null,
      em = X.L.some(conPerf)
        ? avg(
            X.L.filter(conPerf).map(function (d) {
              return calc(d).eff;
            })
          )
        : null;
    var obs = [];
    X.ev.forEach(function (r) {
      r.crit.forEach(function (c) {
        if (c.k === 'ob' && c.st !== 'na') obs.push(parseFloat(c.v.replace(',', '.')));
      });
    });
    var top = Object.keys(X.cnt).sort(function (a, b) {
      return X.cnt[b] - X.cnt[a];
    });
    box.innerHTML =
      '<div class="row" style="margin-bottom:14px"><div class="chips" role="group" aria-label="Periodo">' +
      [
        ['7', '7 días'],
        ['30', '30 días'],
        ['mes', 'Este mes']
      ]
        .map(function (p) {
          return (
            '<button type="button" data-act="infPer" data-v="' +
            p[0] +
            '"' +
            (ui.infPer === p[0] ? ' class="on"' : '') +
            '>' +
            p[1] +
            '</button>'
          );
        })
        .join('') +
      '</div>' +
      '<label class="f" style="min-width:200px;flex:0 1 240px"><select id="infFr" aria-label="Frente">' +
      frOpts(ui.infFr, 'Todos los frentes') +
      '</select></label>' +
      '<span style="margin-left:auto" class="row"><button class="btn" data-act="pdfQA">Descargar PDF</button><button class="btn ghost" data-act="csvQA">CSV</button><button class="btn ghost" data-act="copyQA">Copiar resumen</button></span></div>' +
      '<div class="stack"><div class="kpis">' +
      '<div class="kpi ' +
      (pc == null ? '' : pc >= 85 ? 'ok' : pc >= 70 ? 'warn' : 'bad') +
      '"><div class="l">Conformidad</div><div class="v">' +
      (pc == null ? '–' : f0(pc)) +
      '<small>%</small></div><div class="s">' +
      X.conf +
      ' de ' +
      X.L.length +
      ' disparos evaluados</div></div>' +
      '<div class="kpi ' +
      (X.total && X.L.length / X.total < 0.8 ? 'warn' : 'ok') +
      '"><div class="l">Cobertura QAQC</div><div class="v">' +
      (X.total ? f0((X.L.length / X.total) * 100) : '–') +
      '<small>%</small></div><div class="s">' +
      X.L.length +
      ' de ' +
      X.total +
      ' disparos</div></div>' +
      '<div class="kpi ' +
      (em == null ? '' : effClass(em)) +
      '"><div class="l">Eficiencia media</div><div class="v">' +
      (em == null ? '–' : f0(em)) +
      '<small>%</small></div><div class="s">' +
      perLabel() +
      '</div></div>' +
      '<div class="kpi ' +
      (obs.length ? (avg(obs) <= pro().tolOB ? 'ok' : avg(obs) <= pro().tolOB2 ? 'warn' : 'bad') : '') +
      '"><div class="l">Sobrerotura media</div><div class="v">' +
      (obs.length ? fx(avg(obs), 1) : '–') +
      '<small>%</small></div><div class="s">' +
      obs.length +
      ' medidos</div></div></div>' +
      '<div class="g2"><div class="panel"><div class="ph"><h3>Cumplimiento por criterio</h3></div>' +
      (X.L.length
        ? '<div class="hbars">' +
          X.keys
            .map(function (k) {
              var o = X.byK[k],
                p = o.n ? (o.ok / o.n) * 100 : null;
              return (
                '<div class="hb"><span class="t">' +
                esc(o.l) +
                ' <small class="mute">' +
                esc(o.t) +
                '</small></span><span class="v">' +
                (p == null ? 'sin datos' : f0(p) + ' % · ' + o.ok + '/' + o.n) +
                '</span><div class="track"><i class="' +
                (p == null ? '' : p >= 85 ? 'ok' : p >= 70 ? 'warn' : 'bad') +
                '" style="width:' +
                (p || 0).toFixed(1) +
                '%"></i></div></div>'
              );
            })
            .join('') +
          '</div>'
        : '<div class="empty">Sin disparos evaluados en el periodo.</div>') +
      '</div>' +
      '<div class="panel"><div class="ph"><h3>No conformidades</h3><small>' +
      X.ncs.length +
      ' en el periodo</small></div>' +
      (top.length
        ? '<div class="nc" style="margin-top:0">' +
          top
            .map(function (k) {
              var any = X.ncs.filter(function (x) {
                return x.c.k === k;
              })[0];
              return '<div><b>' + esc(any.c.l) + ' · ' + X.cnt[k] + ' vez/veces</b>' + esc(QACT[k]) + '</div>';
            })
            .join('') +
          '</div>'
        : '<div class="empty">Sin no conformidades.</div>') +
      '</div></div>' +
      qaTrendPanel() +
      '<div class="panel"><div class="ph"><h3>Por frente</h3></div><div class="tbl"><table><thead><tr><th>Frente</th><th class="n">Evaluados</th><th>Conformidad</th><th class="n">Eficiencia</th><th class="n">Sobrerotura</th><th class="n">Fallados</th></tr></thead><tbody>' +
      (Object.keys(X.byF).length
        ? Object.keys(X.byF)
            .map(function (k) {
              var o = X.byF[k],
                p = (o.conf / o.n) * 100;
              return (
                '<tr><td>' +
                esc(frName(k)) +
                '</td><td class="n">' +
                o.n +
                '</td><td><span class="pill ' +
                (p >= 85 ? 'ok' : p >= 70 ? 'warn' : 'bad') +
                '">' +
                f0(p) +
                ' %</span></td><td class="n">' +
                (o.eff.length ? f0(avg(o.eff)) + ' %' : '–') +
                '</td><td class="n">' +
                (o.ob.length ? fx(avg(o.ob), 1) + ' %' : '—') +
                '</td><td class="n">' +
                o.fall +
                '</td></tr>'
              );
            })
            .join('')
        : '<tr><td colspan="6" class="mute">Sin datos.</td></tr>') +
      '</tbody></table></div></div></div>';
  }
  /* tendencia semanal de QAQC: últimas 8 semanas (lunes a domingo), conformidad contra la meta y sobrerotura contra la tolerancia */
  function qaWeeks(fr) {
    var P = pro(),
      hoy = nowShift().fecha,
      d0 = new Date(hoy + 'T12:00:00'),
      dow = (d0.getDay() + 6) % 7,
      lunes = addDays(hoy, -dow),
      W = [];
    for (var k = 7; k >= 0; k--) {
      var ini = addDays(lunes, -7 * k),
        fin = addDays(ini, 6),
        L = arr('disparos').filter(function (d) {
          return d.qa && d.fecha >= ini && d.fecha <= fin && (!fr || d.frente === fr);
        }),
        ev = L.map(function (d) {
          return qaEval(d);
        }),
        conf = ev.filter(function (e) {
          return e.conforme;
        }).length,
        obs = [];
      ev.forEach(function (e) {
        e.crit.forEach(function (c) {
          if (c.k === 'ob' && c.st !== 'na') {
            var v = parseFloat(String(c.v).replace(',', '.'));
            if (isFinite(v)) obs.push(v);
          }
        });
      });
      W.push({
        ini: ini,
        n: L.length,
        conf: L.length ? (conf / L.length) * 100 : null,
        ob: obs.length ? avg(obs) : null
      });
    }
    var con = W.filter(function (w) {
        return w.conf != null;
      }),
      ok = con.filter(function (w) {
        return w.conf >= P.metaConf;
      }).length,
      racha = 0;
    for (var i = W.length - 1; i >= 0; i--) {
      if (W[i].conf == null) continue;
      if (W[i].conf >= P.metaConf) racha++;
      else break;
    }
    var a = con.slice(-4),
      b = con.slice(-8, -4),
      tend =
        a.length && b.length
          ? avg(
              a.map(function (w) {
                return w.conf;
              })
            ) -
            avg(
              b.map(function (w) {
                return w.conf;
              })
            )
          : null;
    return { W: W, meta: P.metaConf, tolOB: P.tolOB, semOk: ok, semCon: con.length, racha: racha, tend: tend };
  }
  function qaTrendPanel() {
    var T = qaWeeks(ui.infFr),
      W = T.W;
    if (!T.semCon)
      return (
        '<div class="panel"><div class="ph"><h3>Tendencia semanal</h3></div><div class="empty">Evalúa disparos con QAQC para ver la tendencia de las últimas 8 semanas contra la meta de ' +
        f0(T.meta) +
        ' %.</div></div>'
      );
    var Wd = 560,
      H = 170,
      pl = 34,
      pr = 34,
      pt = 12,
      pb = 26,
      bw = (Wd - pl - pr) / W.length;
    function Y(v) {
      return pt + ((100 - v) / 100) * (H - pt - pb);
    }
    var obMax = Math.max(
      T.tolOB * 2,
      Math.max.apply(
        null,
        W.map(function (w) {
          return w.ob || 0;
        })
      ) * 1.1,
      10
    );
    function Y2(v) {
      return pt + (1 - v / obMax) * (H - pt - pb);
    }
    var s =
      '<svg viewBox="0 0 ' +
      Wd +
      ' ' +
      H +
      '" style="width:100%;height:auto;display:block" role="img" aria-label="Conformidad QAQC por semana contra la meta y sobrerotura media"><g font-size="10" fill="currentColor" opacity=".65">';
    [0, 50, 100].forEach(function (v) {
      s +=
        '<line x1="' +
        pl +
        '" x2="' +
        (Wd - pr) +
        '" y1="' +
        Y(v) +
        '" y2="' +
        Y(v) +
        '" stroke="currentColor" stroke-opacity=".15"/><text x="' +
        (pl - 4) +
        '" y="' +
        (Y(v) + 3) +
        '" text-anchor="end">' +
        v +
        '%</text>';
    });
    s += '</g>';
    W.forEach(function (w, i) {
      var x = pl + i * bw + bw * 0.18,
        bwi = bw * 0.64;
      if (w.conf != null)
        s +=
          '<rect x="' +
          x.toFixed(1) +
          '" y="' +
          Y(w.conf).toFixed(1) +
          '" width="' +
          bwi.toFixed(1) +
          '" height="' +
          (Y(0) - Y(w.conf)).toFixed(1) +
          '" rx="3" fill="' +
          (w.conf >= T.meta ? 'var(--ok)' : w.conf >= T.meta - 15 ? 'var(--warn)' : 'var(--bad)') +
          '"><title>Semana del ' +
          w.ini +
          ': ' +
          f0(w.conf) +
          ' % · ' +
          w.n +
          ' disparos</title></rect>';
      s +=
        '<text x="' +
        (x + bwi / 2).toFixed(1) +
        '" y="' +
        (H - 8) +
        '" text-anchor="middle" font-size="10" fill="currentColor" opacity=".7">' +
        w.ini.slice(8) +
        '/' +
        w.ini.slice(5, 7) +
        '</text>';
    });
    s +=
      '<line x1="' +
      pl +
      '" x2="' +
      (Wd - pr) +
      '" y1="' +
      Y(T.meta) +
      '" y2="' +
      Y(T.meta) +
      '" stroke="currentColor" stroke-dasharray="5 4" stroke-width="1.5"/><text x="' +
      (pl + 4) +
      '" y="' +
      (Y(T.meta) - 4) +
      '" font-size="10" fill="currentColor">meta ' +
      f0(T.meta) +
      ' %</text>';
    var pts = W.map(function (w, i) {
      return w.ob == null ? null : [pl + i * bw + bw / 2, Y2(w.ob)];
    }).filter(Boolean);
    if (pts.length > 1)
      s +=
        '<polyline fill="none" stroke="var(--warm,#E07B22)" stroke-width="2.2" points="' +
        pts
          .map(function (p) {
            return p[0].toFixed(1) + ',' + p[1].toFixed(1);
          })
          .join(' ') +
        '"/>';
    pts.forEach(function (p) {
      s += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.5" fill="var(--warm,#E07B22)"/>';
    });
    [0, T.tolOB, Math.round(obMax)].forEach(function (v) {
      s +=
        '<text x="' +
        (Wd - pr + 3) +
        '" y="' +
        (Y2(v) + 3).toFixed(1) +
        '" font-size="10" fill="var(--warm,#E07B22)">' +
        v +
        '%</text>';
    });
    s += '</svg>';
    return (
      '<div class="panel"><div class="ph"><h3>Tendencia semanal</h3><small>últimas 8 semanas' +
      (ui.infFr ? ' · ' + esc(frName(ui.infFr)) : '') +
      '</small></div>' +
      s +
      '<div class="mute" style="font-size:12px;display:flex;gap:12px;flex-wrap:wrap;margin:4px 0 8px"><span>Barras: conformidad (verde = cumple la meta de ' +
      f0(T.meta) +
      ' %)</span><span>Línea naranja: sobrerotura media (tolerancia ' +
      f0(T.tolOB) +
      ' %)</span></div>' +
      '<div class="kpis"><div class="kpi ' +
      (T.semOk / T.semCon >= 0.75 ? 'ok' : T.semOk / T.semCon >= 0.5 ? 'warn' : 'bad') +
      '"><div class="l">Semanas en meta</div><div class="v">' +
      T.semOk +
      '<small>/' +
      T.semCon +
      '</small></div><div class="s">meta ' +
      f0(T.meta) +
      ' % · se cambia en Ajustes</div></div>' +
      '<div class="kpi"><div class="l">Racha actual</div><div class="v">' +
      T.racha +
      '<small> sem.</small></div><div class="s">semanas seguidas en meta</div></div>' +
      '<div class="kpi ' +
      (T.tend == null ? '' : T.tend >= 0 ? 'ok' : 'warn') +
      '"><div class="l">Tendencia</div><div class="v">' +
      (T.tend == null ? '–' : (T.tend > 0 ? '+' : '') + f0(T.tend)) +
      '<small>' +
      (T.tend == null ? '' : ' pts') +
      '</small></div><div class="s">últimas 4 semanas contra las 4 anteriores</div></div></div></div>'
    );
  }
  function qaSummaryText(X) {
    var pc = X.L.length ? (X.conf / X.L.length) * 100 : 0,
      L = [
        '*Informe QAQC · ' + cfg().nombre + '*',
        perLabel() + (ui.infFr ? ' · ' + frName(ui.infFr) : ''),
        'Disparos evaluados: ' + X.L.length + ' de ' + X.total + ' · conformes ' + f0(pc) + ' %'
      ];
    X.keys.forEach(function (k) {
      var o = X.byK[k];
      if (o.n) L.push('· ' + o.l + ': ' + f0((o.ok / o.n) * 100) + ' % cumple');
    });
    var top = Object.keys(X.cnt).sort(function (a, b) {
      return X.cnt[b] - X.cnt[a];
    });
    if (top.length) {
      L.push('Acciones:');
      top.slice(0, 3).forEach(function (k) {
        L.push('· ' + QACT[k]);
      });
    }
    return L.join('\n');
  }
  function pdfTxt(s) {
    return String(s == null ? '' : s)
      .replace(/[₀-₉]/g, function (c) {
        return String(c.charCodeAt(0) - 0x2080);
      })
      .replace(/[≥]/g, '>=')
      .replace(/[≤]/g, '<=')
      .replace(/[–—]/g, '-')
      .replace(/[≈]/g, '~')
      .replace(/[✓]/g, 'OK')
      .replace(/[✕]/g, 'X')
      .replace(/[“”]/g, '"')
      .replace(/[^\x00-\xFF]/g, '');
  }
  function loadJsPDF() {
    return new Promise(function (res, rej) {
      if (window.jspdf && window.jspdf.jsPDF) return res(window.jspdf.jsPDF);
      var s = document.createElement('script');
      s.src = 'vendor/jspdf-4.2.1.umd.min.js';
      s.onload = function () {
        window.jspdf ? res(window.jspdf.jsPDF) : rej(new Error('jspdf'));
      };
      s.onerror = function () {
        rej(new Error('jspdf'));
      };
      document.head.appendChild(s);
    });
  }
  async function saveFile(name, data) {
    var dl = null;
    try {
      dl = window.claude && (await window.claude.use('downloads'));
    } catch (e) {}
    if (!dl) {
      toast('La descarga no está disponible en esta vista. Usa Copiar resumen.');
      return false;
    }
    try {
      await dl.save({ filename: name, data: data });
      toast('Archivo listo: ' + name);
      return true;
    } catch (e) {
      if (e && e.code !== 'declined') toast('No se pudo descargar (' + (e.code || 'error') + ').');
      return false;
    }
  }
  function csvCell(c) {
    if (typeof c === 'number') c = isFinite(c) ? String(c).replace('.', ',') : '';
    c = String(c == null ? '' : c);
    if (/^[=+\-@\t\r]/.test(c) && !/^-?\d+([.,]\d+)?$/.test(c)) c = "'" + c;
    return /[;"\n\r]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c;
  }
  function csvFH(v) {
    var t = Date.parse(v);
    if (!v || !isFinite(t)) return '';
    var d = new Date(t),
      z = function (n) {
        return (n < 10 ? '0' : '') + n;
      };
    return (
      d.getFullYear() +
      '-' +
      z(d.getMonth() + 1) +
      '-' +
      z(d.getDate()) +
      ' ' +
      z(d.getHours()) +
      ':' +
      z(d.getMinutes())
    );
  }
  function csvQuien(k) {
    var L = arr(k === 'disparos' ? 'disparos' : k === 'controles' ? 'controles' : 'paradas'),
      ids = [];
    L.forEach(function (x) {
      [x.por, x.ed].forEach(function (u) {
        if (u && ids.indexOf(u) < 0) ids.push(u);
      });
    });
    var nm = function (ps) {
      return function (x, u) {
        if (!u) return x.demo || x.sim ? 'Ejemplo' : '';
        var p = ps[u];
        return p ? p.name || (p.isMe ? 'Tú' : '') : MINA.mode === 'db' ? '' : 'Este equipo';
      };
    };
    if (MINA.mode === 'db' && MINA.U && ids.length)
      return MINA.U.profiles(ids)
        .then(function (ps) {
          Object.assign(profs, ps || {});
          return nm(ps || {});
        })
        .catch(function () {
          return nm(profs);
        });
    return Promise.resolve(nm(profs));
  }
  function csvData(k) {
    csvQuien(k).then(function (qn) {
      csvData2(k, qn);
    });
  }
  function csvTraz(x, qn) {
    return [qn(x, x.por), csvFH(x.ts ? new Date(+x.ts).toISOString() : ''), qn(x, x.ed || x.por), x.id || ''];
  }
  function csvData2(k, qn) {
    var rows = [],
      TZ = ['registrado_por', 'ultima_modificacion', 'modificado_por', 'id_registro'];
    if (k === 'disparos') {
      rows.push(
        [
          'fecha',
          'turno',
          'frente',
          'tipo_frente',
          'ancho_m',
          'alto_m',
          'barra_pies',
          'perforado_m',
          'taladros',
          'taladros_cargados',
          'explosivo_kg',
          'avance_m',
          'eficiencia_pct',
          'volumen_m3',
          'toneladas',
          'factor_carga_kg_m3',
          'kg_por_m',
          'qaqc_resultado',
          'nota',
          'costo_usd',
          'costo_usd_por_m'
        ].concat(TZ)
      );
      arr('disparos')
        .sort(function (a, b) {
          return String(a.fecha).localeCompare(String(b.fecha)) || num(a.turno) - num(b.turno);
        })
        .forEach(function (d) {
          var c = calc(d),
            fr = frente(d.frente) || {},
            q = d.qa
              ? (function () {
                  var r = qaEval(d);
                  return (r.conforme ? 'Conforme' : 'No conforme') + ' ' + Math.round(r.score) + ' %';
                })()
              : '';
          rows.push(
            [
              d.fecha,
              sNames()[d.turno] || '',
              frName(d.frente),
              fr.tipo || '',
              num(d.ancho),
              num(d.alto),
              num(d.barra),
              num(d.perf),
              num(d.tal),
              num(d.talc),
              num(d.kg),
              num(d.avance),
              conPerf(d) ? Math.round(c.eff * 10) / 10 : '',
              Math.round(c.vol * 100) / 100,
              Math.round(c.ton * 10) / 10,
              Math.round(c.fc * 100) / 100,
              Math.round(c.kgm * 100) / 100,
              q || '',
              d.nota || '',
              (function () {
                var k = costoDisp(d);
                return k
                  ? [Math.round(k.total * 100) / 100, k.cpm != null ? Math.round(k.cpm * 100) / 100 : '']
                  : ['', ''];
              })()
            ]
              .flat()
              .concat(csvTraz(d, qn))
          );
        });
    } else if (k === 'controles') {
      rows.push(
        [
          'fecha',
          'turno',
          'hora_control',
          'avance_acum_m',
          'extraccion_acum_t',
          'disparos_acum',
          'causa_demora',
          'minutos_perdidos',
          'nota'
        ].concat(TZ)
      );
      arr('controles')
        .sort(function (a, b) {
          return String(a.fecha).localeCompare(String(b.fecha)) || num(a.i) - num(b.i) || num(a.h) - num(b.h);
        })
        .forEach(function (c) {
          rows.push(
            [
              c.fecha,
              sNames()[c.i] || '',
              num(c.h),
              num(c.av),
              num(c.t),
              num(c.dis),
              c.causa || '',
              num(c.min),
              c.nota || ''
            ].concat(csvTraz(c, qn))
          );
        });
    } else {
      rows.push(['equipo', 'tipo', 'inicio', 'fin', 'horas', 'causa', 'nota'].concat(TZ));
      arr('paradas')
        .sort(function (a, b) {
          return String(a.inicio).localeCompare(String(b.inicio));
        })
        .forEach(function (x) {
          var e = D.equipos[x.equipo] || {},
            a = Date.parse(x.inicio),
            b = x.fin ? Date.parse(x.fin) : Date.now();
          rows.push(
            [
              e.nombre || '',
              e.tipo || '',
              csvFH(x.inicio),
              csvFH(x.fin),
              isFinite(b - a) ? Math.round((b - a) / 36e4) / 10 : '',
              x.causa || '',
              x.nota || ''
            ].concat(csvTraz(x, qn))
          );
        });
    }
    if (rows.length < 2) {
      toast('Todavía no hay datos para exportar.');
      return;
    }
    saveFile(
      'Structiar-' + k + '-' + nowShift().fecha + '.csv',
      '\ufeff' +
        rows
          .map(function (r) {
            return r.map(csvCell).join(';');
          })
          .join('\n')
    );
  }
  /* ---------- informe semanal de gerencia: los últimos 7 días en una sola hoja ---------- */
  function semanaData(hoy) {
    var ini = addDays(hoy, -6),
      P = pro(),
      dias = [];
    for (var k = 0; k < 7; k++) dias.push(addDays(ini, k));
    var sh = arr('disparos').filter(function (d) {
        return d.fecha >= ini && d.fecha <= hoy;
      }),
      perf = 0,
      av = 0,
      avP = 0,
      avK = 0,
      kg = 0,
      vol = 0,
      bajo = 0,
      porFr = {};
    sh.forEach(function (d) {
      var c = calc(d);
      av += num(d.avance);
      if (conPerf(d)) {
        perf += num(d.perf);
        avP += num(d.avance);
      }
      if (num(d.kg) > 0) {
        kg += num(d.kg);
        vol += c.vol;
        avK += num(d.avance);
      }
      if (num(d.perf) > 0 && c.eff < 85) bajo++;
      var r = porFr[d.frente] || (porFr[d.frente] = { fr: d.frente, n: 0, av: 0, avP: 0, perf: 0, kg: 0 });
      r.n++;
      r.av += num(d.avance);
      if (conPerf(d)) r.avP += num(d.avance);
      r.perf += num(d.perf);
      r.kg += num(d.kg);
    });
    var metaAv = 0,
      metaT = 0,
      ext = 0,
      turnos = 0,
      segOk = 0,
      segReg = 0;
    dias.forEach(function (f) {
      sNames().forEach(function (_, i) {
        var t = D.turnos[tk(f, i)],
          r = realOf(f, i);
        if (t) {
          metaAv += num(t.plan && t.plan.av);
          metaT += num(t.plan && t.plan.t);
          var e = segEstado(t);
          if (e.n > 0) {
            segReg++;
            if (e.n === e.N) segOk++;
          }
        }
        if (t || r.dis || r.ctrls.length) turnos++;
        ext += r.t;
      });
    });
    var agg = {},
      hp = 0;
    arr('controles').forEach(function (c) {
      if (c.fecha >= ini && c.fecha <= hoy && c.causa && num(c.min) > 0) {
        agg[c.causa] = (agg[c.causa] || 0) + num(c.min);
        hp += num(c.min);
      }
    });
    var causas = Object.keys(agg)
      .sort(function (a, b) {
        return agg[b] - agg[a];
      })
      .slice(0, 3)
      .map(function (k) {
        return { causa: k, h: agg[k] / 60, pct: hp ? (agg[k] / hp) * 100 : 0 };
      });
    var ks = arr('equipos').map(function (e) {
        return { nombre: e.nombre, k: eqKpi(e.id), estado: e.estado };
      }),
      df = ks.length
        ? avg(
            ks.map(function (x) {
              return x.k.DF;
            })
          )
        : null,
      ut = ks.length
        ? avg(
            ks.map(function (x) {
              return x.k.UT;
            })
          )
        : null;
    var tar = arr('tareas'),
      cerr = tar.filter(function (x) {
        return x.col === 'hecho' && x.hechoTs && x.hechoTs >= new Date(ini + 'T00:00:00').getTime();
      }),
      bloq = tar.filter(function (x) {
        return x.bloq && x.col !== 'hecho';
      });
    var qw = (qaWeeks(null).W || []).slice(-1)[0] || {},
      pol = polvorin(cfg().polv, polIngresos(), arr('disparos'), hoy, addDays(hoy, -60));
    return {
      ini: ini,
      fin: hoy,
      P: P,
      n: sh.length,
      perf: perf,
      av: av,
      kg: kg,
      vol: vol,
      eff: perf > 0 ? (avP / perf) * 100 : null,
      fc: vol > 0 ? kg / vol : null,
      kgm: avK > 0 ? kg / avK : null,
      bajo: bajo,
      metaAv: metaAv,
      metaT: metaT,
      ext: ext,
      turnos: turnos,
      segOk: segOk,
      segReg: segReg,
      hp: hp / 60,
      causas: causas,
      df: df,
      ut: ut,
      eqRep: ks
        .filter(function (x) {
          return x.estado === 'rep';
        })
        .map(function (x) {
          return x.nombre;
        }),
      nEq: ks.length,
      cs: costoSum(sh),
      pm: (function () {
        var mes = hoy.slice(0, 7),
          L = arr('frentes')
            .filter(function (f) {
              return f.activo !== false && f.tipo !== 'Tajo';
            })
            .map(function (f) {
              return pmFr(f, mes);
            })
            .filter(function (r) {
              return r.meta > 0;
            });
        return {
          L: L,
          meta: L.reduce(function (a, r) {
            return a + r.meta;
          }, 0),
          dm: pmDias(mes)
        };
      })(),
      cerr: cerr.length,
      bloq: bloq,
      qconf: qw.n ? qw.conf : null,
      qn: qw.n || 0,
      pol: pol,
      frentes: Object.keys(porFr)
        .map(function (k) {
          return porFr[k];
        })
        .sort(function (a, b) {
          return b.av - a.av;
        })
    };
  }
  async function pdfSemana() {
    var hoy = nowShift().fecha,
      S = semanaData(hoy);
    toast('Preparando el informe…');
    var J;
    try {
      J = await loadJsPDF();
    } catch (e) {
      toast('No se pudo cargar el generador de PDF. Revisa la conexión.');
      return;
    }
    var doc = new J({ unit: 'mm', format: 'a4' }),
      W = 210,
      M = 16,
      y = 32;
    doc.setFillColor(11, 42, 64);
    doc.rect(0, 0, W, 22, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text('STRUCT', M, 13);
    doc.setTextColor(0, 171, 181);
    doc.text('IAR', M + doc.getTextWidth('STRUCT'), 13);
    doc.setTextColor(200, 222, 228);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(pdfTxt('Gestión de mina · Informe semanal de gerencia'), M, 18);
    doc.text(pdfTxt(cfg().nombre), W - M, 13, { align: 'right' });
    doc.setTextColor(12, 30, 42);
    function h2(x) {
      if (y > 262) {
        doc.addPage();
        y = 20;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text(pdfTxt(x), M, y);
      y += 2;
      doc.setDrawColor(0, 124, 133);
      doc.setLineWidth(0.5);
      doc.line(M, y, W - M, y);
      y += 6;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
    }
    function ln(x, b) {
      doc.splitTextToSize(pdfTxt(x), W - 2 * M).forEach(function (q) {
        if (y > 280) {
          doc.addPage();
          y = 20;
        }
        doc.setFont('helvetica', b ? 'bold' : 'normal');
        doc.text(q, M, y);
        y += 5.2;
      });
    }
    function row(cols, ws, b) {
      if (y > 280) {
        doc.addPage();
        y = 20;
      }
      var x = M;
      doc.setFont('helvetica', b ? 'bold' : 'normal');
      doc.setFontSize(9.5);
      cols.forEach(function (q, i) {
        doc.text(pdfTxt(String(q)).slice(0, Math.floor(ws[i] / 1.7)), x, y);
        x += ws[i];
      });
      y += 5.4;
      if (b) {
        doc.setDrawColor(200, 210, 215);
        doc.setLineWidth(0.2);
        doc.line(M, y - 3.6, W - M, y - 3.6);
      }
    }
    function pc(a, b) {
      return b > 0 ? f0((a / b) * 100) + ' %' : '-';
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(pdfTxt('Semana del ' + fDate(S.ini) + ' al ' + fDate(S.fin)), M, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(90, 110, 120);
    doc.text(
      pdfTxt(
        S.turnos +
          ' turnos con registro · ' +
          S.n +
          ' disparos' +
          (MINA.meProf && MINA.meProf.name ? ' · Descargado por ' + MINA.meProf.name : '')
      ),
      M,
      y
    );
    doc.setTextColor(12, 30, 42);
    y += 10;
    if (S.pm.meta) {
      S.metaAv = (S.pm.meta / S.pm.dm) * 7;
      S.metaSrc = 'plan del mes';
    } else S.metaSrc = 'metas de turno';
    h2('Indicadores clave');
    var ws = [70, 38, 38, 32];
    row(['Indicador', 'Real', 'Meta', 'Cumplimiento'], ws, 1);
    row(['Avance (m), meta: ' + S.metaSrc, f1(S.av), S.metaAv ? f1(S.metaAv) : '-', pc(S.av, S.metaAv)], ws);
    row(['Extracción (t)', f0(S.ext), S.metaT ? f0(S.metaT) : '-', pc(S.ext, S.metaT)], ws);
    row(
      [
        'Eficiencia de avance',
        S.eff != null ? f0(S.eff) + ' %' : '-',
        f0(S.P.tolEff) + ' %',
        S.eff != null ? (S.eff >= S.P.tolEff ? 'En meta' : 'Bajo meta') : '-'
      ],
      ws
    );
    row(['Disparos bajo 85 %', S.bajo + ' de ' + S.n, '0', '-'], ws);
    row(['Factor de carga (kg/m3)', S.fc != null ? f2(S.fc) : '-', '-', '-'], ws);
    row(['Explosivo por metro (kg/m)', S.kgm != null ? f1(S.kgm) : '-', '-', '-'], ws);
    row(
      [
        'Costo directo por metro (USD/m, perforación y voladura)',
        S.cs && S.cs.cpm != null ? f0(S.cs.cpm) : '-',
        '-',
        S.cs ? f0(S.cs.total) + ' USD semana' : 'sin precios'
      ],
      ws
    );
    row(['Horas perdidas', f1(S.hp), '-', '-'], ws);
    row(
      [
        'Disponibilidad de equipos',
        S.df != null ? f0(S.df * 100) + ' %' : '-',
        '90 %',
        S.df != null ? (S.df * 100 >= 90 ? 'En meta' : 'Bajo meta') : '-'
      ],
      ws
    );
    row(
      [
        'Seguridad al inicio del turno',
        S.segReg ? S.segOk + ' de ' + S.segReg + ' completos' : 'sin registro',
        '100 %',
        S.segReg ? pc(S.segOk, S.segReg) : '-'
      ],
      ws
    );
    row(
      [
        'Conformidad QAQC',
        S.qconf != null ? f0(S.qconf) + ' %' : '-',
        f0(S.P.metaConf) + ' %',
        S.qn ? S.qn + ' evaluados' : '-'
      ],
      ws
    );
    y += 4;
    h2('Avance por frente');
    if (S.frentes.length) {
      var w2 = [70, 24, 30, 30, 28];
      row(['Frente', 'Disparos', 'Avance m', 'Eficiencia', 'Explosivo kg'], w2, 1);
      S.frentes.forEach(function (r) {
        row([frName(r.fr), r.n, f1(r.av), r.perf > 0 ? f0((r.avP / r.perf) * 100) + ' %' : '-', f1(r.kg)], w2);
      });
    } else ln('Sin disparos registrados en la semana.');
    y += 4;
    if (S.pm.L.length) {
      h2('Frentes contra la meta del mes');
      var w3 = [62, 30, 30, 30, 26];
      row(['Frente', 'Real m', 'Meta m', 'Cierre esperado', 'Estado'], w3, 1);
      S.pm.L.forEach(function (r) {
        row(
          [
            r.fr.nombre,
            f1(r.real),
            f0(r.meta),
            f0(r.fc.p50) + ' m',
            { ok: 'Llega', warn: 'En riesgo', bad: 'No llega' }[r.estado] || '-'
          ],
          w3
        );
      });
      y += 4;
    }
    h2('Demoras: las 3 causas mayores');
    if (S.causas.length) {
      S.causas.forEach(function (c, i) {
        ln(i + 1 + '. ' + c.causa + ': ' + f1(c.h) + ' h (' + f0(c.pct) + ' % del tiempo perdido)');
      });
    } else ln('Sin demoras registradas.');
    y += 4;
    h2('Polvorín');
    var P = S.pol;
    ln(
      'Consumo de la semana: ' +
        f1(P.cons7) +
        ' kg.' +
        ((P.conteo || P.ing) && !P.sinBase
          ? ' Saldo estimado: ' +
            f1(P.saldo) +
            ' kg' +
            (P.dias != null ? ' (alcanza para unos ' + f0(P.dias) + ' días).' : '.')
          : ' Sin conteo físico registrado.')
    );
    if (P.neg) ln('Atención: el saldo dio negativo; falta registrar un ingreso o hay kilos mal anotados.', 1);
    y += 4;
    h2('Equipos y acciones');
    ln(
      !S.nEq
        ? 'Sin equipos registrados.'
        : S.eqRep.length
          ? 'Parados ahora: ' + S.eqRep.join(', ') + '.'
          : 'Todos los equipos operativos.'
    );
    ln('Tareas cerradas en la semana: ' + S.cerr + '.');
    if (S.bloq.length) {
      ln('Bloqueos abiertos:', 1);
      S.bloq.slice(0, 8).forEach(function (x) {
        ln('- ' + x.titulo + ' (' + frName(x.frente) + '): ' + x.bloq);
      });
    }
    y += 4;
    var FO = focos().filter(function (g) {
      return g.niv !== 'n';
    });
    h2('Focos de riesgo');
    if (FO.length)
      FO.slice(0, 6).forEach(function (g) {
        ln(
          '- ' +
            focoN(g.k) +
            ' (' +
            FNIV[g.niv].toLowerCase() +
            '): ' +
            g.sen.map(focoTxt).join(', ') +
            '. ' +
            (g.acc
              ? 'Acción abierta' + (g.acc.resp ? ', ' + g.acc.resp : ', sin responsable') + '.'
              : 'Sin acción asignada.')
        );
      });
    else ln('Ningún frente acumula señales de riesgo registradas.');
    y += 4;
    var SR = semRes();
    if (SR.total) {
      h2('Próximos 7 días');
      ln(SR.listos + ' de ' + SR.total + ' jornadas programadas sin nada que las frene.');
      SR.res.slice(0, 6).forEach(function (x) {
        var t = resTxt(x);
        ln('- ' + t[0] + '. ' + t[1]);
      });
      y += 4;
    }
    h2('Lectura rápida');
    var L = [];
    if (S.metaAv)
      L.push(
        S.av >= S.metaAv
          ? 'El avance cumplió la meta de la semana.'
          : 'El avance quedó en ' + pc(S.av, S.metaAv) + ' de la meta.'
      );
    if (S.bajo) L.push(S.bajo + ' disparo(s) bajo 85 % de eficiencia: revisar arranque y paralelismo.');
    if (S.causas[0]) L.push('La mayor pérdida fue "' + S.causas[0].causa + '": asignar responsable y fecha.');
    if (S.segReg && S.segOk < S.segReg) L.push('Hubo turnos sin la verificación de seguridad completa.');
    if (!L.length) L.push('Sin alertas en la semana.');
    L.forEach(function (x) {
      ln('- ' + x);
    });
    doc.setFontSize(8);
    doc.setTextColor(90, 110, 120);
    doc.text(pdfTxt('Generado con Structiar Mina · ' + new Date().toLocaleString('es-EC')), M, 290);
    saveFile('Informe-semanal-' + S.ini + '-a-' + S.fin + '.pdf', doc.output('blob'));
  }
  async function pdfTurno() {
    var c = curT(),
      t = tGet(c.f, c.i),
      r = realOf(c.f, c.i);
    toast('Preparando el PDF…');
    var J;
    try {
      J = await loadJsPDF();
    } catch (e) {
      toast('No se pudo cargar el generador de PDF. Revisa la conexión.');
      return;
    }
    var doc = new J({ unit: 'mm', format: 'a4' }),
      W = 210,
      M = 16,
      y = 32;
    doc.setFillColor(11, 42, 64);
    doc.rect(0, 0, W, 22, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text('STRUCT', M, 13);
    doc.setTextColor(0, 171, 181);
    doc.text('IAR', M + doc.getTextWidth('STRUCT'), 13);
    doc.setTextColor(200, 222, 228);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(pdfTxt('Gestión de mina · Parte de turno'), M, 18);
    doc.text(pdfTxt(cfg().nombre), W - M, 13, { align: 'right' });
    doc.setTextColor(12, 30, 42);
    function h2(x) {
      if (y > 262) {
        doc.addPage();
        y = 20;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text(pdfTxt(x), M, y);
      y += 2;
      doc.setDrawColor(0, 124, 133);
      doc.setLineWidth(0.5);
      doc.line(M, y, W - M, y);
      y += 6;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
    }
    function ln(x, b) {
      var parts = doc.splitTextToSize(pdfTxt(x), W - 2 * M);
      parts.forEach(function (q) {
        if (y > 280) {
          doc.addPage();
          y = 20;
        }
        doc.setFont('helvetica', b ? 'bold' : 'normal');
        doc.text(q, M, y);
        y += 5.2;
      });
    }
    function row(cols, ws, b) {
      if (y > 280) {
        doc.addPage();
        y = 20;
      }
      var x = M;
      doc.setFont('helvetica', b ? 'bold' : 'normal');
      doc.setFontSize(9.5);
      cols.forEach(function (q, i) {
        doc.text(pdfTxt(String(q)).slice(0, Math.floor(ws[i] / 1.7)), x, y);
        x += ws[i];
      });
      y += 5.4;
      if (b) {
        doc.setDrawColor(200, 210, 215);
        doc.setLineWidth(0.2);
        doc.line(M, y - 3.6, W - M, y - 3.6);
      }
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(pdfTxt(sLabel(c.i) + ' · ' + fDate(c.f)), M, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(90, 110, 120);
    doc.text(
      pdfTxt(sHours(c.i) + (MINA.meProf && MINA.meProf.name ? ' · Descargado por ' + MINA.meProf.name : '')),
      M,
      y
    );
    doc.setTextColor(12, 30, 42);
    y += 10;
    var sgP = segEstado(t);
    h2('Inicio de turno: seguridad (' + sgP.n + ' de ' + sgP.N + ')');
    var sgo = (segCur(t) && segCur(t).ok) || {};
    SEG.forEach(function (x) {
      ln((sgo[x[0]] === true ? '[x] ' : '[  ] ') + x[1]);
    });
    if (sgP.obs) ln('Observación: ' + sgP.obs, 1);
    if (sgP.por) ln('Verificado por ' + sgP.por);
    y += 4;
    h2('Plan contra real');
    var ws = [58, 34, 34, 34];
    row(['Indicador', 'Meta', 'Real', 'Cumplimiento'], ws, 1);
    [
      ['Avance (m)', num(t.plan.av), r.av, 1],
      ['Extracción (t)', num(t.plan.t), r.t, 0],
      ['Disparos', num(t.plan.dis), r.dis, 0]
    ].forEach(function (k) {
      row(
        [k[0], k[3] ? f1(k[1]) : f0(k[1]), k[3] ? f1(k[2]) : f0(k[2]), k[1] ? f0((k[2] / k[1]) * 100) + ' %' : '-'],
        ws
      );
    });
    y += 4;
    h2('Voladuras del turno');
    if (r.shots.length) {
      var w2 = [52, 22, 22, 22, 24, 22, 14];
      row(['Frente', 'Perf. m', 'Avance m', 'Efic. %', 'Explos. kg', 'FC kg/m3', 'Tal.'], w2, 1);
      r.shots.forEach(function (d) {
        var k = calc(d);
        row(
          [
            frName(d.frente),
            num(d.perf) > 0 ? f2(num(d.perf)) : '-',
            f2(num(d.avance)),
            num(d.perf) > 0 ? f0(k.eff) : '-',
            num(d.kg) > 0 ? f1(num(d.kg)) : '-',
            num(d.kg) > 0 ? f2(k.fc) : '-',
            f0(num(d.tal))
          ],
          w2
        );
      });
    } else ln('Sin disparos registrados en el turno.');
    y += 4;
    h2('Controles y demoras');
    if (r.ctrls.length) {
      var w3 = [16, 24, 24, 44, 18, 52];
      row(['Hora', 'Avance m', 'Extr. t', 'Causa de demora', 'Min', 'Nota'], w3, 1);
      var tm = 0;
      r.ctrls.forEach(function (x) {
        tm += num(x.min);
        row(
          [
            f0(num(x.h)) + ' h',
            f1(num(x.av)),
            f0(num(x.t)),
            x.causa || '-',
            num(x.min) ? f0(num(x.min)) : '-',
            x.nota || ''
          ],
          w3
        );
      });
      y += 1;
      ln('Minutos perdidos en el turno: ' + f0(tm), 1);
    } else ln('Sin controles registrados.');
    y += 4;
    var VV = visOf(c.f, c.i);
    if (VV.length) {
      h2('Visitas a frentes (' + VV.length + ')');
      var w5 = [13, 30, 26, 24, 20, 14, 51];
      row(['Hora', 'Frente', 'Supervisor', 'Actividad', 'Estado', 'Cant.', 'Causa / obs.'], w5, 1);
      VV.forEach(function (v) {
        row(
          [
            v.hora,
            frName(v.frente),
            v.pn || '-',
            v.act || '-',
            vEst(v.est)[1],
            fCant(v) || '-',
            [v.causa, v.obs].filter(Boolean).join(' · ') || '-'
          ],
          w5
        );
      });
      y += 2;
      var vs = VV.filter(function (v) {
        return v.sev;
      });
      if (vs.length) {
        ln('Hallazgos de seguridad', 1);
        vs.forEach(function (v) {
          ln('- ' + vFind(VSEV, v.sev, VSEV[2])[1] + ' · ' + frName(v.frente) + ' (' + v.hora + '): ' + v.sdesc);
        });
      }
      var vq = VV.filter(function (v) {
        return v.req;
      });
      if (vq.length) {
        ln('Requerimientos', 1);
        vq.forEach(function (v) {
          ln('- ' + (v.area || 'Otro') + ' · ' + frName(v.frente) + ': ' + v.req);
        });
      }
      var ve = VV.filter(function (v) {
        return v.equipo && v.eqe && v.eqe !== 'op';
      });
      if (ve.length) {
        ln('Equipos observados en visitas', 1);
        ve.forEach(function (v) {
          var e = D.equipos[v.equipo];
          ln(
            '- ' +
              (e ? e.nombre : 'Equipo') +
              ': ' +
              vFind(VEQ, v.eqe, VEQ[1])[1].toLowerCase() +
              ' en ' +
              frName(v.frente) +
              ' (' +
              v.hora +
              ')'
          );
        });
      }
      y += 4;
    }
    var eq = arr('equipos').filter(function (e) {
      return e.estado === 'rep';
    });
    h2('Equipos');
    ln(
      eq.length
        ? 'Parados al cierre: ' +
            eq
              .map(function (e) {
                return e.nombre;
              })
              .join(', ')
        : 'Todos los equipos operativos al cierre.'
    );
    y += 4;
    var bq = arr('tareas').filter(function (x) {
      return x.bloq && x.col !== 'hecho';
    });
    if (bq.length) {
      h2('Bloqueos abiertos');
      bq.forEach(function (x) {
        ln('- ' + x.titulo + ' (' + frName(x.frente) + '): ' + x.bloq);
      });
      y += 4;
    }
    h2('Novedades y traspaso');
    ln(t.cierre || 'Sin novedades registradas.');
    y += 14;
    if (y > 250) {
      doc.addPage();
      y = 30;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(12, 30, 42);
      doc.text(pdfTxt('Parte de turno (continuación) · firmas'), M, y);
      y += 22;
    }
    doc.setDrawColor(120, 140, 150);
    doc.setLineWidth(0.3);
    doc.line(M, y, M + 70, y);
    doc.line(W - M - 70, y, W - M, y);
    y += 5;
    doc.setFontSize(9);
    doc.setTextColor(90, 110, 120);
    doc.text('Entrega el turno', M, y);
    doc.text('Recibe el turno', W - M - 70, y);
    doc.setFontSize(8);
    doc.text(pdfTxt('Generado con Structiar Mina · ' + new Date().toLocaleString('es-EC')), M, 290);
    saveFile(
      'Parte-de-turno-' + c.f + '-' + pdfTxt(sNames()[c.i] || '').replace(/[^\w\-]+/g, '-') + '.pdf',
      doc.output('blob')
    );
  }
  async function pdfQA() {
    var X = infData();
    toast('Preparando el PDF…');
    var J;
    try {
      J = await loadJsPDF();
    } catch (e) {
      toast('No se pudo cargar el generador de PDF. Revisa la conexión.');
      return;
    }
    var doc = new J({ unit: 'mm', format: 'a4' }),
      W = 210,
      M = 16,
      y = 0,
      page = 1;
    function head() {
      doc.setFillColor(11, 42, 64);
      doc.rect(0, 0, W, 22, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(15);
      doc.text('STRUCT', M, 13);
      doc.setTextColor(0, 171, 181);
      doc.text('IAR', M + doc.getTextWidth('STRUCT'), 13);
      doc.setTextColor(200, 222, 228);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.text(pdfTxt('Gestión de mina · Informe QAQC de perforación y voladura'), M, 18);
      doc.text(pdfTxt(cfg().nombre), W - M, 13, { align: 'right' });
      y = 32;
      doc.setTextColor(12, 30, 42);
    }
    function foot() {
      doc.setFontSize(8);
      doc.setTextColor(120, 140, 150);
      doc.text(pdfTxt('Generado con Structiar Mina · ' + new Date().toLocaleString('es-EC')), M, 290);
      doc.text('Página ' + page, W - M, 290, { align: 'right' });
      doc.setTextColor(12, 30, 42);
    }
    function need(h) {
      if (y + h > 280) {
        foot();
        doc.addPage();
        page++;
        head();
      }
    }
    function h2(t) {
      need(14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text(pdfTxt(t), M, y);
      y += 2;
      doc.setDrawColor(0, 124, 133);
      doc.setLineWidth(0.5);
      doc.line(M, y, W - M, y);
      y += 6;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
    }
    function table(cols, rows, ws) {
      var x0 = M;
      need(9);
      doc.setFillColor(241, 244, 245);
      doc.rect(M, y - 4.5, W - 2 * M, 7, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      var x = x0;
      cols.forEach(function (c, i) {
        doc.text(
          pdfTxt(c),
          i && ws[i] < 0 ? x + Math.abs(ws[i]) - 2 : x + 1,
          y,
          i && ws[i] < 0 ? { align: 'right' } : undefined
        );
        x += Math.abs(ws[i]);
      });
      y += 6;
      doc.setFont('helvetica', 'normal');
      rows.forEach(function (r) {
        need(6.5);
        x = x0;
        r.forEach(function (c, i) {
          var t = pdfTxt(c);
          var maxw = Math.abs(ws[i]) - 3;
          while (doc.getTextWidth(t) > maxw && t.length > 3) t = t.slice(0, -2);
          doc.text(t, ws[i] < 0 ? x + Math.abs(ws[i]) - 2 : x + 1, y, ws[i] < 0 ? { align: 'right' } : undefined);
          x += Math.abs(ws[i]);
        });
        doc.setDrawColor(225, 232, 235);
        doc.setLineWidth(0.2);
        doc.line(M, y + 2, W - M, y + 2);
        y += 6;
      });
      y += 4;
    }
    head();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.text('Informe QAQC', M, y);
    y += 7;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(
      pdfTxt(
        perLabel() +
          ' · ' +
          (ui.infFr ? frName(ui.infFr) : 'Todos los frentes') +
          ' · emitido ' +
          fDate(nowShift().fecha)
      ),
      M,
      y
    );
    y += 10;
    var pc = X.L.length ? (X.conf / X.L.length) * 100 : 0,
      em = X.L.some(conPerf)
        ? avg(
            X.L.filter(conPerf).map(function (d) {
              return calc(d).eff;
            })
          )
        : 0,
      obs = [];
    X.ev.forEach(function (r) {
      r.crit.forEach(function (c) {
        if (c.k === 'ob' && c.st !== 'na') obs.push(parseFloat(c.v.replace(',', '.')));
      });
    });
    var cards = [
        ['Conformidad', f0(pc) + ' %', X.conf + ' de ' + X.L.length + ' disparos'],
        [
          'Cobertura QAQC',
          (X.total ? f0((X.L.length / X.total) * 100) : '0') + ' %',
          X.L.length + ' de ' + X.total + ' disparos'
        ],
        ['Eficiencia media', f0(em) + ' %', 'avance / perforado'],
        ['Sobrerotura media', obs.length ? fx(avg(obs), 1) + ' %' : '-', obs.length + ' medidos']
      ],
      cw = (W - 2 * M - 9) / 4;
    cards.forEach(function (c, i) {
      var x = M + i * (cw + 3);
      doc.setDrawColor(212, 222, 226);
      doc.setLineWidth(0.3);
      doc.roundedRect(x, y, cw, 22, 1.5, 1.5, 'S');
      doc.setFontSize(7.5);
      doc.setTextColor(85, 112, 122);
      doc.text(pdfTxt(c[0].toUpperCase()), x + 3, y + 5.5);
      doc.setTextColor(12, 30, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(15);
      doc.text(pdfTxt(c[1]), x + 3, y + 13.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(85, 112, 122);
      doc.text(pdfTxt(c[2]), x + 3, y + 18.5);
      doc.setTextColor(12, 30, 42);
    });
    y += 31;
    h2('Cumplimiento por criterio');
    table(
      ['Criterio', 'Meta', 'Evaluados', 'Cumple', 'Alerta', 'No cumple', '% cumple'],
      X.keys.map(function (k) {
        var o = X.byK[k];
        return [o.l, o.t, o.n, o.ok, o.warn, o.fail, o.n ? f0((o.ok / o.n) * 100) + ' %' : '-'];
      }),
      [50, 26, -20, -18, -18, -22, -24]
    );
    h2('Por frente');
    table(
      ['Frente', 'Evaluados', 'Conformidad', 'Eficiencia', 'Sobrerotura', 'Fallados'],
      Object.keys(X.byF).map(function (k) {
        var o = X.byF[k];
        return [
          frName(k),
          o.n,
          f0((o.conf / o.n) * 100) + ' %',
          o.eff.length ? f0(avg(o.eff)) + ' %' : '–',
          o.ob.length ? fx(avg(o.ob), 1) + ' %' : '-',
          o.fall
        ];
      }),
      [62, -20, -26, -24, -24, -22]
    );
    h2('Detalle de disparos');
    table(
      ['Fecha', 'Frente', 'Avance', 'Efic.', 'Sobrerot.', 'Fallados', 'Resultado'],
      X.L.map(function (d, i) {
        var r = X.ev[i],
          ob = r.crit.filter(function (c) {
            return c.k === 'ob';
          })[0];
        return [
          fDate(d.fecha) + ' ' + (sNames()[d.turno] || ''),
          frName(d.frente),
          f2(num(d.avance)) + ' m',
          f0(calc(d).eff) + ' %',
          ob.st === 'na' ? '-' : ob.v,
          num(d.qa.fall),
          (r.conforme ? 'Conforme' : 'No conforme') + ' ' + f0(r.score) + ' %'
        ];
      }),
      [30, 50, -18, -14, -18, -16, -32]
    );
    h2('No conformidades y acciones');
    var top = Object.keys(X.cnt).sort(function (a, b) {
      return X.cnt[b] - X.cnt[a];
    });
    if (!top.length) {
      doc.text('Sin no conformidades en el periodo.', M, y);
      y += 6;
    }
    top.forEach(function (k) {
      var any = X.ncs.filter(function (x) {
          return x.c.k === k;
        })[0],
        lines = doc.splitTextToSize(pdfTxt('Acción: ' + QACT[k]), W - 2 * M - 4);
      need(8 + lines.length * 4.5);
      doc.setFont('helvetica', 'bold');
      doc.text(pdfTxt(any.c.l + ' - ' + X.cnt[k] + ' caso(s)'), M, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      doc.text(lines, M + 2, y);
      y += lines.length * 4.5 + 3;
    });
    need(20);
    y += 4;
    doc.setFontSize(8.5);
    doc.setTextColor(85, 112, 122);
    doc.text(
      doc.splitTextToSize(
        pdfTxt(
          'Criterios: taladros ±' +
            pro().tolN +
            ' % del diseño; longitud perforada >= ' +
            pro().tolL +
            ' %; eficiencia >= ' +
            pro().tolEff +
            ' %; sobrerotura <= ' +
            pro().tolOB +
            ' % (crítico > ' +
            pro().tolOB2 +
            ' %); factor de carga ±' +
            pro().tolFC +
            ' % del diseño; 0 tiros fallados; paralelismo bien; fragmentación sin bancos. Un disparo es conforme si ningún criterio queda fuera de tolerancia crítica.'
        ),
        W - 2 * M
      ),
      M,
      y
    );
    foot();
    saveFile(
      'Informe-QAQC-' +
        cfg()
          .nombre.replace(/[^\w\-]+/g, '-')
          .slice(0, 40) +
        '-' +
        nowShift().fecha +
        '.pdf',
      doc.output('blob')
    );
  }
  function csvQA() {
    var X = infData(),
      rows = [
        [
          'fecha',
          'turno',
          'frente',
          'perforado_m',
          'avance_m',
          'eficiencia_pct',
          'taladros',
          'taladros_diseno',
          'kg',
          'fc_kg_m3',
          'sobrerotura_pct',
          'fallados',
          'paralelismo',
          'fragmentacion',
          'resultado',
          'puntaje_pct'
        ]
      ];
    X.L.forEach(function (d, i) {
      var r = X.ev[i],
        ob = r.crit.filter(function (c) {
          return c.k === 'ob';
        })[0],
        q = d.qa;
      rows.push([
        d.fecha,
        sNames()[d.turno] || '',
        frName(d.frente),
        num(d.perf),
        num(d.avance),
        Math.round(calc(d).eff),
        q.tal || '',
        r.dis ? r.dis.N : '',
        num(d.kg),
        Math.round(calc(d).fc * 100) / 100,
        ob.st === 'na' ? '' : parseFloat(ob.v.replace(' %', '').replace(',', '.')),
        q.fall || 0,
        q.par || '',
        q.frag || '',
        r.conforme ? 'Conforme' : 'No conforme',
        Math.round(r.score)
      ]);
    });
    saveFile(
      'QAQC-' + nowShift().fecha + '.csv',
      '\ufeff' +
        rows
          .map(function (r) {
            return r.map(csvCell).join(';');
          })
          .join('\n')
    );
  }

  /* lo que usan otros archivos */
  Object.assign(MINA, {
    csvData: csvData,
    csvQA: csvQA,
    infData: infData,
    loadJsPDF: loadJsPDF,
    pdfQA: pdfQA,
    pdfSemana: pdfSemana,
    pdfTurno: pdfTurno,
    pdfTxt: pdfTxt,
    qaSummaryText: qaSummaryText,
    qaWeeks: qaWeeks,
    renderInf: renderInf,
    saveFile: saveFile
  });
})();
