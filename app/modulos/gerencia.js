/* Planificación y gestión: indicadores de gerencia y control del plan */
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
    toast = MINA.toast,
    ui = MINA.ui,
    ymd = MINA.ymd,
    patch = MINA.patch,
    avg = MINA.avg,
    calc = MINA.calc,
    conPerf = MINA.conPerf,
    COSTK = MINA.COSTK,
    costoSum = MINA.costoSum,
    eqKpi = MINA.eqKpi,
    nowShift = MINA.nowShift,
    precios = MINA.precios,
    focos = MINA.focos,
    adhTxt = MINA.adhTxt,
    esOp = MINA.esOp,
    libres = MINA.libres,
    opDias = MINA.opDias,
    planAdh = MINA.planAdh,
    pmDias = MINA.pmDias,
    pmFr = MINA.pmFr,
    pmLimpiar = MINA.pmLimpiar,
    pmMes = MINA.pmMes,
    respList = MINA.respList,
    seqCap = MINA.seqCap,
    seqIn = MINA.seqIn,
    seqTajos = MINA.seqTajos,
    tipoOpts = MINA.tipoOpts;

  /* ================= GERENCIA (módulo 6): indicadores clave, todo calculado desde los módulos 1 a 5 ================= */
  function gSemanas(n) {
    var hoy = nowShift().fecha,
      d0 = new Date(hoy + 'T12:00:00'),
      dow = (d0.getDay() + 6) % 7,
      lun = addDays(hoy, -dow),
      W = [];
    for (var k = n - 1; k >= 0; k--) {
      var ini = addDays(lun, -7 * k),
        fin = addDays(ini, 6),
        o = { ini: ini, av: 0, avP: 0, perf: 0, kg: 0, vol: 0, n: 0 };
      arr('disparos').forEach(function (d) {
        if (d.fecha >= ini && d.fecha <= fin) {
          var c = calc(d);
          o.av += num(d.avance);
          if (conPerf(d)) {
            o.avP += num(d.avance);
            o.perf += num(d.perf);
          }
          if (num(d.kg) > 0) {
            o.kg += num(d.kg);
            o.vol += c.vol;
          }
          o.n++;
        }
      });
      W.push(o);
    }
    return W;
  }
  function gSpark(vals, col) {
    if (vals.length < 2) return '';
    var mn = Math.min.apply(null, vals),
      mx0 = Math.max.apply(null, vals);
    vals = vals.map(function (v) {
      return v - mn + (mx0 - mn) * 0.25;
    });
    var mx = Math.max.apply(null, vals.concat([0.0001])),
      w = 100,
      h = 26,
      st = w / Math.max(1, vals.length - 1);
    return (
      '<svg viewBox="0 0 ' +
      w +
      ' ' +
      h +
      '" preserveAspectRatio="none" style="width:100%;height:26px" aria-hidden="true"><polyline fill="none" stroke="' +
      col +
      '" stroke-width="2" vector-effect="non-scaling-stroke" points="' +
      vals
        .map(function (v, i) {
          return (i * st).toFixed(1) + ',' + (h - 2 - (v / mx) * (h - 4)).toFixed(1);
        })
        .join(' ') +
      '"/></svg>'
    );
  }
  var GST = { ok: 'en meta', warn: 'en alerta', bad: 'crítico' };
  function gTile(o) {
    return (
      '<a class="gt ' +
      (o.st || '') +
      (o.lead ? ' lead' : '') +
      '" href="#' +
      o.go +
      '"><span class="l">' +
      (o.st ? '<i class="gdot" role="img" aria-label="' + GST[o.st] + '"></i>' : '') +
      o.l +
      '</span><span class="v">' +
      o.v +
      '</span><span class="s">' +
      o.s +
      '</span>' +
      (o.lead && o.bar != null
        ? '<span class="gbar"><i style="width:' + Math.max(0, Math.min(100, o.bar)).toFixed(1) + '%"></i></span>'
        : '') +
      '</a>'
    );
  }
  function renderGer() {
    var hoy = nowShift().fecha,
      mes = hoy.slice(0, 7),
      P = MINA.pro();
    var frs = arr('frentes').filter(function (f) {
        return f.activo !== false && f.tipo !== 'Tajo';
      }),
      R = frs.map(function (f) {
        return pmFr(f, mes);
      }),
      con = R.filter(function (r) {
        return r.meta > 0;
      }),
      meta = con.reduce(function (a, r) {
        return a + r.meta;
      }, 0),
      real = con.reduce(function (a, r) {
        return a + r.real;
      }, 0),
      fc = con.reduce(function (a, r) {
        return a + r.fc.p50;
      }, 0),
      realTot = R.reduce(function (a, r) {
        return a + r.real;
      }, 0);
    var dm = arr('disparos').filter(function (d) {
        return String(d.fecha).slice(0, 7) === mes;
      }),
      perf = dm.reduce(function (a, d) {
        return a + num(d.perf);
      }, 0),
      av = dm.filter(conPerf).reduce(function (a, d) {
        return a + num(d.avance);
      }, 0),
      dk = dm.filter(function (d) {
        return num(d.kg) > 0;
      }),
      kg = dk.reduce(function (a, d) {
        return a + num(d.kg);
      }, 0),
      avK = dk.reduce(function (a, d) {
        return a + num(d.avance);
      }, 0),
      vol = dk.reduce(function (a, d) {
        return a + calc(d).vol;
      }, 0),
      eff = perf > 0 ? (av / perf) * 100 : null,
      fcar = vol > 0 && kg > 0 ? kg / vol : null;
    var W = gSemanas(8),
      tar = arr('tareas'),
      A = planAdh(tar),
      eqs = arr('equipos'),
      ks = eqs.map(function (e) {
        return eqKpi(e.id);
      }),
      df = ks.length
        ? avg(
            ks.map(function (k) {
              return k.DF;
            })
          )
        : null,
      ut = ks.length
        ? avg(
            ks.map(function (k) {
              return k.UT;
            })
          )
        : null,
      since = addDays(hoy, -6),
      agg = {},
      hp = 0;
    arr('controles').forEach(function (c) {
      if (c.fecha >= since && c.causa && num(c.min) > 0) {
        agg[c.causa] = (agg[c.causa] || 0) + num(c.min);
        hp += num(c.min);
      }
    });
    var top = Object.keys(agg).sort(function (a, b) {
        return agg[b] - agg[a];
      })[0],
      qw = MINA.qaWeeks(null).W || [],
      qs = qw.slice(-1)[0] || {},
      qconf = qs.n ? qs.conf : null;
    var seq = null;
    if (window.SVE && SVE.SEQ) {
      var cap = seqCap(),
        ins = seqTajos()
          .map(seqIn)
          .filter(function (x) {
            return x.largo > 0 && x.ancho > 0 && x.alto > 0;
          });
      if (ins.length) {
        var SR = SVE.SEQ.secuenciar(ins, cap, Math.max(3, cap.meses)),
          t3 = SR.plan.slice(0, 3).reduce(function (a, p) {
            return a + p.ton;
          }, 0),
          oc = SR.plan.filter(function (p) {
            return cap.ton && p.ton < cap.ton * 0.98 && (p.esperan || []).length;
          });
        seq = {
          t3: t3,
          cap3: cap.ton ? cap.ton * 3 : null,
          cuello: oc.length
            ? oc.filter(function (p) {
                return p.esperan.some(function (e) {
                  return e.falta === 'relleno';
                });
              }).length >=
              oc.length / 2
              ? 'relleno'
              : 'orden'
            : null,
          oc: oc.length
        };
      }
    }
    function st3(v, ok, wa, inv) {
      if (v == null) return '';
      return inv ? (v <= ok ? 'ok' : v <= wa ? 'warn' : 'bad') : v >= ok ? 'ok' : v >= wa ? 'warn' : 'bad';
    }
    var T = [
      {
        lead: 1,
        l: 'Avance del mes',
        v: meta ? f0(real) + '<small>/ ' + f0(meta) + ' m</small>' : f1(realTot) + '<small>m</small>',
        s: meta ? 'desarrollo, sin tajos · cierre esperado ' + f0(fc) + ' m' : 'pon metas por frente en Plan',
        st: meta ? (fc >= meta ? 'ok' : fc >= meta * 0.9 ? 'warn' : 'bad') : '',
        bar: meta ? (real / meta) * 100 : null,
        go: 'plan'
      },
      {
        l: 'Eficiencia de avance',
        v: eff != null ? f0(eff) + '<small>%</small>' : '—',
        s: 'avance ÷ perforado · meta ' + f0(P.tolEff) + ' %',
        st: st3(eff, P.tolEff, P.tolEff - 5),
        bar: eff,
        go: 'voladura',
        sp: gSpark(
          W.filter(function (w) {
            return w.perf > 0;
          }).map(function (w) {
            return (w.avP / w.perf) * 100;
          }),
          'var(--accent)'
        )
      },
      {
        l: 'Factor de carga',
        v: fcar != null ? f2(fcar) + '<small>kg/m³</small>' : '—',
        s:
          fcar != null ? f1(kg / Math.max(avK, 0.01)) + ' kg por metro de avance' : 'sin explosivo registrado este mes',
        st: '',
        go: 'voladura',
        sp: gSpark(
          W.filter(function (w) {
            return w.vol > 0;
          }).map(function (w) {
            return w.kg / w.vol;
          }),
          'var(--mute)'
        )
      },
      (function () {
        var cs = costoSum(dm);
        if (!cs)
          return { l: 'Costo directo por metro', v: '—', s: 'pon tus precios unitarios en Mina', st: '', go: 'mina' };
        var top = COSTK.slice().sort(function (a, b) {
            return cs[b[1]] - cs[a[1]];
          })[0],
          sp = gSpark(
            W.map(function (w) {
              return costoSum(
                arr('disparos').filter(function (d) {
                  return d.fecha >= w.ini && d.fecha <= addDays(w.ini, 6);
                })
              );
            })
              .filter(function (x) {
                return x.cpm != null;
              })
              .map(function (x) {
                return x.cpm;
              }),
            'var(--mute)'
          );
        return {
          l: 'Costo directo por metro',
          v: cs.cpm != null ? '$' + f0(cs.cpm) + '<small>USD/m</small>' : '—',
          s:
            cs.cpm != null
              ? 'perforación y voladura · mes · ' +
                f0(cs.total) +
                ' USD · mayor rubro: ' +
                top[2].toLowerCase() +
                ' (' +
                f0((cs[top[1]] / Math.max(cs.total, 0.01)) * 100) +
                ' %)'
              : 'sin avance registrado este mes',
          st: '',
          go: 'gerencia',
          sp: sp
        };
      })(),
      {
        l: 'Adherencia al programa',
        v: A.adh != null ? f0(A.adh) + '<small>%</small>' : '—',
        s: A.adh != null ? adhTxt(A) + ' · 7 días' : 'programa la semana desde Plan',
        st: A.adh != null ? st3(A.adh, 90, 70) : '',
        bar: A.adh,
        go: 'plan'
      },
      {
        l: 'Disponibilidad de equipos',
        v: df != null ? f0(df * 100) + '<small>%</small>' : '—',
        s: ut != null ? 'utilización ' + f0(ut * 100) + ' % · 7 días' : 'registra tus equipos',
        st: df != null ? st3(df * 100, 90, 75) : '',
        bar: df != null ? df * 100 : null,
        go: 'equipos'
      },
      {
        l: 'Horas perdidas',
        v: f1(hp / 60) + '<small>h</small>',
        s: top ? '1.ª causa: ' + esc(top) + ' (' + f0((agg[top] / hp) * 100) + ' %)' : 'sin demoras en 7 días',
        st: hp / 60 <= 6 ? 'ok' : hp / 60 <= 12 ? 'warn' : 'bad',
        go: 'control'
      },
      {
        l: 'Conformidad QAQC',
        v: qconf != null ? f0(qconf) + '<small>%</small>' : '—',
        s: qs.n ? qs.n + ' disparos evaluados · meta ' + f0(P.metaConf) + ' %' : 'sin evaluaciones esta semana',
        st: qconf != null ? st3(qconf, P.metaConf, P.metaConf - 15) : '',
        bar: qconf,
        go: 'voladura'
      },
      {
        l: 'Tajos · próximos 3 meses',
        v: seq ? f0(seq.t3) + '<small>t</small>' : '—',
        s: seq
          ? seq.cuello
            ? 'cuello de botella: ' + seq.cuello + ' (' + seq.oc + ' meses)'
            : 'capacidad usada completa'
          : 'arma la secuencia en Plan',
        st: seq ? (seq.cuello ? 'warn' : 'ok') : '',
        bar: seq && seq.cap3 ? (seq.t3 / seq.cap3) * 100 : null,
        go: 'plan'
      }
    ];
    var nOk = T.filter(function (t) {
        return t.st === 'ok';
      }).length,
      nW = T.filter(function (t) {
        return t.st === 'warn';
      }).length,
      nB = T.filter(function (t) {
        return t.st === 'bad';
      }).length;
    $('#gTit').textContent =
      'Resumen · ' + new Date(hoy + 'T12:00:00').toLocaleDateString('es-EC', { month: 'long', year: 'numeric' });
    $('#gSem').innerHTML =
      '<span class="gsum"><span class="ok"><i class="gdot"></i>' +
      nOk +
      ' en meta</span><span class="warn"><i class="gdot"></i>' +
      nW +
      ' en alerta</span><span class="bad"><i class="gdot"></i>' +
      nB +
      ' crítico' +
      (nB === 1 ? '' : 's') +
      '</span></span>';
    $('#gKpis').innerHTML = T.map(gTile).join('');
    /* avance semanal: barras con la meta semanal implícita */
    var mw = meta ? (meta / pmDias(mes)) * 7 : null,
      mx =
        Math.max.apply(
          null,
          W.map(function (w) {
            return w.av;
          }).concat([mw || 0, 1])
        ) * 1.12;
    $('#gSem8').innerHTML =
      (mw
        ? '<div class="mute" style="font-size:12px;margin-bottom:4px"><span style="display:inline-block;width:16px;border-top:2px dashed var(--warn);vertical-align:middle"></span> meta ' +
          f0(mw) +
          ' m por semana</div>'
        : '') +
      '<svg viewBox="0 0 320 150" style="width:100%;height:auto" role="img" aria-label="Avance semanal de las últimas 8 semanas">' +
      W.map(function (w, i) {
        var x = 12 + i * 38,
          h = (w.av / mx) * 110;
        var cur = i === W.length - 1;
        return (
          '<rect x="' +
          x +
          '" y="' +
          (122 - h).toFixed(1) +
          '" width="26" height="' +
          h.toFixed(1) +
          '" rx="2" fill="' +
          (cur ? 'var(--accent)' : 'var(--gbar-n)') +
          '"><title>' +
          f1(w.av) +
          ' m</title></rect><text x="' +
          (x + 13) +
          '" y="' +
          (116 - h).toFixed(1) +
          '" text-anchor="middle" class="gv' +
          (cur ? ' cur' : '') +
          '">' +
          (w.av ? f0(w.av) : '') +
          '</text><text x="' +
          (x + 13) +
          '" y="138" text-anchor="middle" class="gx">' +
          fDate(w.ini).replace(/^\S+\s/, '') +
          '</text>'
        );
      }).join('') +
      '<line x1="6" x2="314" y1="122.5" y2="122.5" stroke="var(--line)"/>' +
      (mw
        ? '<line x1="6" x2="314" y1="' +
          (122 - (mw / mx) * 110).toFixed(1) +
          '" y2="' +
          (122 - (mw / mx) * 110).toFixed(1) +
          '" stroke="var(--warn)" stroke-dasharray="4 3"/>'
        : '') +
      '</svg>';
    /* costo por metro por frente */
    (function () {
      var p = precios();
      if (!p) {
        $('#gCost').innerHTML =
          '<p class="empty">Pon los precios unitarios (explosivo, accesorios, perforación y mano de obra) en Mina para ver el costo por metro.</p>';
        return;
      }
      var by = {};
      dm.forEach(function (d) {
        (by[d.frente] = by[d.frente] || []).push(d);
      });
      var R2 = Object.keys(by)
        .map(function (k) {
          return { n: frName(k), c: costoSum(by[k]) };
        })
        .filter(function (r) {
          return r.c.av > 0;
        })
        .sort(function (a, b) {
          return b.c.cpm - a.c.cpm;
        });
      if (!R2.length) {
        $('#gCost').innerHTML = '<p class="empty">Sin disparos con avance este mes.</p>';
        return;
      }
      var col = { exp: 'var(--accent)', acc: 'var(--warn)', perf: 'var(--ok)', fijo: 'var(--mute)' },
        mx = R2[0].c.cpm || 1;
      $('#gCost').innerHTML =
        '<div class="mute" style="font-size:12px;display:flex;flex-wrap:wrap;gap:10px;margin-bottom:8px">' +
        COSTK.map(function (k) {
          return (
            '<span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:' +
            col[k[1]] +
            ';vertical-align:middle"></i> ' +
            k[2] +
            '</span>'
          );
        }).join('') +
        '</div><div style="display:grid;gap:10px">' +
        R2.map(function (r) {
          var c = r.c;
          return (
            '<div><div style="display:flex;justify-content:space-between;gap:8px;font-size:13px"><b style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
            esc(r.n) +
            '</b><span><b>$' +
            f0(c.cpm) +
            '</b> /m</span></div>' +
            '<div style="display:flex;height:10px;border-radius:5px;overflow:hidden;background:var(--line);margin-top:5px;width:' +
            Math.max(8, (c.cpm / mx) * 100).toFixed(1) +
            '%">' +
            COSTK.map(function (k) {
              return c.total > 0
                ? '<i title="' +
                    k[2] +
                    '" style="width:' +
                    ((c[k[1]] / c.total) * 100).toFixed(1) +
                    '%;background:' +
                    col[k[1]] +
                    '"></i>'
                : '';
            }).join('') +
            '</div>' +
            '<div class="mute" style="font-size:12px;margin-top:3px">' +
            f1(c.av) +
            ' m · ' +
            c.n +
            ' disparo' +
            (c.n === 1 ? '' : 's') +
            ' · ' +
            f0(c.total) +
            ' USD</div></div>'
          );
        }).join('') +
        '</div>';
    })();
    /* frentes contra su meta */
    var lbl = { ok: 'Llega', warn: 'En riesgo', bad: 'No llega' };
    $('#gFr').innerHTML = con.length
      ? '<div style="display:grid;gap:12px">' +
        con
          .sort(function (a, b) {
            return a.fc.p50 / a.meta - b.fc.p50 / b.meta;
          })
          .map(function (r) {
            var pc = Math.min(100, (r.real / r.meta) * 100),
              pe = Math.min(100, (r.esperadoHoy / r.meta) * 100),
              pf = Math.min(100, (r.fc.p50 / r.meta) * 100);
            return (
              '<div><div style="display:flex;justify-content:space-between;gap:8px;font-size:13px"><b style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
              esc(r.fr.nombre) +
              '</b><span class="pill ' +
              r.estado +
              '">' +
              lbl[r.estado] +
              '</span></div>' +
              '<div style="position:relative;height:12px;border-radius:6px;background:var(--line);margin-top:5px"><div style="position:absolute;inset:0 auto 0 0;width:' +
              pf +
              '%;border-radius:6px;background:var(--' +
              r.estado +
              ');opacity:.25"></div><div style="position:absolute;inset:0 auto 0 0;width:' +
              pc +
              '%;border-radius:6px;background:var(--' +
              r.estado +
              ')"></div><div title="esperado a hoy" style="position:absolute;top:-3px;bottom:-3px;left:calc(' +
              pe +
              '% - 1px);width:2px;background:var(--ink)"></div></div>' +
              '<div class="mute" style="font-size:12px;margin-top:3px">' +
              f1(r.real) +
              ' de ' +
              f0(r.meta) +
              ' m · cierre ' +
              f0(r.fc.p50) +
              ' m</div></div>'
            );
          })
          .join('') +
        '</div>'
      : '<p class="empty">Pon la meta del mes de cada frente en Plan.</p>';
    MINA.renderComparacion();
  }
  /* control del plan (reglas en plan.js) */
  function pmVar(r, mes) {
    if (!r.meta || r.fr.tipo === 'Tajo' || mes + '-01' < addDays(nowShift().fecha, -60)) return null;
    var P = MINA.pro(),
      S = arr('disparos').filter(function (d) {
        return d.frente === r.fr.id;
      }),
      pf = S.filter(function (d) {
        return num(d.perf) > 0;
      }),
      v = PLANC.varianza(
        r.esperadoHoy,
        S.filter(function (d) {
          return String(d.fecha).slice(0, 7) === mes;
        }),
        (P.tolEff || 90) / 100,
        pf.length
          ? pf.reduce(function (a, d) {
              return a + num(d.perf);
            }, 0) / pf.length
          : 0
      );
    if (v && r.turnosRest > 0 && r.diasPas >= 1)
      v.ysi = PLANC.ysi(
        v,
        ((v.n / r.diasPas) * r.turnosRest) / r.td,
        r.turnosRest / r.td / Math.max(1, 7 - libres().length)
      );
    return v;
  }
  function pmVarTxt(v) {
    var L = [],
      k = Math.round(Math.abs(v.n - v.nPlan));
    if (v.porDisparos <= -0.1)
      L.push(
        '−' +
          f1(-v.porDisparos) +
          ' m por disparos que no se hicieron (van ' +
          v.n +
          ', el plan pedía ' +
          f0(v.nPlan) +
          ')'
      );
    else if (v.porDisparos >= 0.1)
      L.push('+' + f1(v.porDisparos) + ' m por más disparos (' + v.n + ' contra ' + f0(v.nPlan) + ')');
    if (v.porRend <= -0.1)
      L.push('−' + f1(-v.porRend) + ' m por bajo avance: se logra el ' + f0(v.ef * 100) + ' % de lo perforado');
    else if (v.porRend >= 0.1)
      L.push('+' + f1(v.porRend) + ' m por buen avance: ' + f0(v.ef * 100) + ' % de lo perforado');
    return L;
  }
  function pmVarHTML(R, mes) {
    var V = R.map(function (r) {
      return { r: r, v: pmVar(r, mes) };
    }).filter(function (x) {
      return x.v;
    });
    if (!V.length) return '';
    var ag = {},
      tot = 0,
      hoy = nowShift().fecha;
    arr('controles').forEach(function (c) {
      if (String(c.fecha).slice(0, 7) === mes && c.fecha <= hoy && c.causa && num(c.min) > 0) {
        ag[c.causa] = (ag[c.causa] || 0) + num(c.min);
        tot += num(c.min);
      }
    });
    var cs = Object.keys(ag)
      .sort(function (a, b) {
        return ag[b] - ag[a];
      })
      .slice(0, 3);
    return (
      '<h4 style="margin:16px 0 8px">Por qué vamos así</h4><ul class="alerts">' +
      V.sort(function (a, b) {
        return a.v.dif - b.v.dif;
      })
        .map(function (x) {
          var v = x.v,
            t = pmVarTxt(v),
            q = v.ysi,
            al = Math.abs(v.dif) < 0.5,
            Y = [];
          if (q && v.dif < 0) {
            if (q.rend >= 0.5)
              Y.push('llegar al ' + f0(MINA.pro().tolEff || 90) + ' % de avance daría ' + f1(q.rend) + ' m más');
            if (q.disparo >= 0.5) Y.push('un disparo más por semana, ' + f1(q.disparo) + ' m más');
          }
          return (
            '<li class="' +
            (v.dif < -0.5 ? (v.dif < -0.1 * x.r.esperadoHoy ? 'bad' : 'warn') : 'ok') +
            '"><div><b>' +
            esc(x.r.fr.nombre) +
            ': ' +
            (al
              ? 'al día con el plan'
              : v.dif < 0
                ? 'faltan ' + f1(-v.dif) + ' m a la fecha'
                : 'adelantado ' + f1(v.dif) + ' m') +
            '</b>' +
            t
              .map(function (s) {
                return '<div>' + s + '</div>';
              })
              .join('') +
            (Y.length ? '<div class="mute">Hasta fin de mes: ' + Y.join('; ') + '.</div>' : '') +
            '</div></li>'
          );
        })
        .join('') +
      '</ul>' +
      (tot
        ? '<p class="note" style="margin:8px 0 0">Tiempo perdido en el mes: ' +
          f1(tot / 60) +
          ' h. Primero ' +
          cs
            .map(function (c) {
              return esc(c.toLowerCase()) + ' (' + f1(ag[c] / 60) + ' h)';
            })
            .join(', ') +
          '.</p>'
        : '')
    );
  }
  /* ¿se puede cumplir la semana programada? */
  function semRes() {
    var hoy = nowShift().fecha,
      td = Math.max(1, Math.round(24 / cfg().turnoHoras)),
      sh = arr('disparos'),
      kg = {},
      fo = {};
    arr('frentes').forEach(function (f) {
      var S = sh
        .filter(function (d) {
          return d.frente === f.id && num(d.kg) > 0;
        })
        .sort(function (a, b) {
          return a.fecha < b.fecha ? 1 : -1;
        })
        .slice(0, 10);
      if (S.length)
        kg[f.id] =
          S.reduce(function (a, d) {
            return a + num(d.kg);
          }, 0) / S.length;
    });
    focos().forEach(function (g) {
      if (g.niv === 'bad' && !g.acc && g.k.slice(0, 3) === 'fr:') fo[g.k.slice(3)] = true;
    });
    var h0 = ymd(new Date()),
      P = MINA.polvorin(cfg().polv, MINA.polIngresos(), sh, h0, addDays(h0, -60));
    return PLANC.semana({
      hoy: hoy,
      td: td,
      kg: kg,
      focos: fo,
      opera: esOp,
      saldo: P.conteo && !P.viejo && !P.neg ? Math.max(0, P.saldo) : null,
      plan: arr('tareas')
        .filter(function (t) {
          return /^pl-/.test(t.id) && t.plan && t.col !== 'hecho' && t.fecha;
        })
        .map(function (t) {
          return {
            frente: t.frente,
            fecha: t.fecha,
            n:
              num(t.plan.n) -
              (t.fecha === hoy
                ? sh.filter(function (d) {
                    return d.frente === t.frente && d.fecha === hoy;
                  }).length
                : 0)
          };
        }),
      bloqueos: arr('tareas')
        .filter(function (t) {
          return t.bloq && t.frente && t.col !== 'hecho';
        })
        .map(function (t) {
          return { frente: t.frente, txt: t.titulo + ': ' + t.bloq };
        }),
      equipos: arr('equipos').map(function (e) {
        var m = FOCOS.mant(e, hoy);
        return {
          nombre: e.nombre,
          frente: e.frente || null,
          estado: e.estado || 'op',
          perf:
            /perfor|jumbo|jackleg/i.test((e.tipo || '') + ' ' + (e.nombre || '')) && !/simba|largo/i.test(e.tipo || ''),
          dias: m ? (m.falta <= 0 ? 0 : m.dias) : null
        };
      })
    });
  }
  function resTxt(x) {
    var d = fDate(x.fecha);
    return x.tipo === 'bloqueo'
      ? ['Tarea bloqueada en ' + frName(x.frente), x.txt]
      : x.tipo === 'foco'
        ? [
            'Foco de riesgo sin acción en ' + frName(x.frente),
            'Crea la acción en el Tablero antes de seguir con el avance.'
          ]
        : x.tipo === 'parado'
          ? [
              'Equipo parado: ' + x.equipo,
              'Trabaja en ' +
                frName(x.frente) +
                ', con ' +
                x.nd +
                ' día' +
                (x.nd > 1 ? 's' : '') +
                ' programado' +
                (x.nd > 1 ? 's' : '') +
                '.'
            ]
          : x.tipo === 'mant'
            ? [
                'Mantenimiento de ' + x.equipo + (x.vencido ? ' vencido' : ' hacia el ' + fDate(x.vence)),
                x.vencido
                  ? 'Hay disparos programados hoy: haz el mantenimiento antes de seguir.'
                  : x.sug !== x.vence
                    ? 'Ese día hay disparos. Mejor adelantarlo al ' + fDate(x.sug) + ', con menos programa.'
                    : 'Ese día hay disparos: reserva las horas del mantenimiento.'
              ]
            : x.tipo === 'capacidad'
              ? [
                  'Demasiados disparos el ' + d,
                  'Se programaron ' + x.pide + ' y las perforadoras operativas alcanzan para ' + x.cap + '.'
                ]
              : x.tipo === 'libre'
                ? ['Disparos en día sin operación: ' + d, 'Muévelos a un día de trabajo.']
                : [
                    'El explosivo no alcanza desde el ' + d,
                    'La semana pide ' +
                      f0(x.kg) +
                      ' kg y hay ' +
                      f0(x.saldo) +
                      ' kg: faltan unos ' +
                      f0(x.faltan) +
                      ' kg.'
                  ];
  }
  function resId(x) {
    return ('rs-' + x.tipo + '-' + (x.frente || '') + '-' + (x.equipo || '') + '-' + (x.vence || x.fecha))
      .replace(/[^A-Za-z0-9_-]/g, '_')
      .slice(0, 64);
  }
  function renderSemRes() {
    var box = $('#semRes');
    if (!box) return;
    var S = semRes(),
      h = '<div class="ph"><h3>¿Se puede cumplir la semana?</h3><small>próximos 7 días</small></div>';
    if (!S.total) {
      box.innerHTML =
        h +
        '<div class="empty">Pon la meta de un frente y toca «Programar 7 días». Aquí verás qué impide cumplirlo: equipos, mantenimiento, explosivo o seguridad.</div>';
      return;
    }
    h +=
      '<p style="margin:0 0 10px"><span class="pill ' +
      (S.listos === S.total ? 'ok' : S.listos >= S.total * 0.7 ? 'warn' : 'bad') +
      '">' +
      S.listos +
      ' de ' +
      S.total +
      ' jornadas listas</span> ' +
      (S.res.length
        ? 'Resuelve esto antes de empezar cada jornada.'
        : 'Nada registrado impide cumplir lo programado.') +
      (S.kg ? ' <span class="mute">Explosivo para la semana: unos ' + f0(S.kg) + ' kg.</span>' : '') +
      '</p>';
    if (S.res.length)
      h +=
        '<ul class="alerts">' +
        S.res
          .map(function (x) {
            var t = resTxt(x),
              ta = D.tareas[resId(x)];
            return (
              '<li class="' +
              x.niv +
              '"><div style="flex:1;min-width:0"><b>' +
              esc(t[0]) +
              '</b><div>' +
              esc(t[1]) +
              '</div>' +
              (x.tipo === 'bloqueo'
                ? ''
                : x.tipo === 'foco'
                  ? '<a href="#control">Ver el foco</a>'
                  : ta
                    ? '<span class="mute">Tarea creada' + (ta.col === 'hecho' ? ' y hecha' : '') + '</span>'
                    : MINA.canWrite
                      ? '<button class="btn ghost sm" type="button" data-act="resTarea" data-id="' +
                        esc(resId(x)) +
                        '" style="margin-top:6px">Crear tarea</button>'
                      : '') +
              '</div></li>'
            );
          })
          .join('') +
        '</ul>';
    box.innerHTML = h;
  }
  /* meta del turno que pide el plan: lo programado ese día o, si no hay, el ritmo que falta para la meta del mes */
  function metaTurno(f) {
    var td = Math.max(1, Math.round(24 / cfg().turnoHoras)),
      T = arr('tareas').filter(function (t) {
        return /^pl-/.test(t.id) && t.plan && t.fecha === f;
      });
    if (T.length)
      return {
        m:
          T.reduce(function (a, t) {
            return a + num(t.plan.m);
          }, 0) / td,
        src: 'programa'
      };
    if (!esOp(f)) return null;
    var mes = f.slice(0, 7),
      q = opDias(mes, +f.slice(8, 10), pmDias(mes)),
      s = 0;
    arr('frentes').forEach(function (x) {
      var g = x.activo !== false && x.tipo !== 'Tajo' ? num((x.metas || {})[mes]) : 0;
      if (g > 0)
        s += Math.max(
          0,
          g -
            arr('disparos')
              .filter(function (d) {
                return d.frente === x.id && String(d.fecha).slice(0, 7) === mes && d.fecha < f;
              })
              .reduce(function (a, d) {
                return a + num(d.avance);
              }, 0)
        );
    });
    return s > 0 && q > 0 ? { m: s / q / td, src: 'meta del mes' } : null;
  }
  function renderPlanMes(force) {
    var box = $('#planMes');
    if (!box) return;
    pmLimpiar();
    var mes = pmMes(),
      frs = arr('frentes')
        .filter(function (f) {
          return f.activo !== false;
        })
        .sort(function (a, b) {
          return a.nombre.localeCompare(b.nombre);
        });
    if (!force && box.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
    var R = frs.map(function (f) {
        return pmFr(f, mes);
      }),
      con = R.filter(function (r) {
        return r.meta > 0;
      }),
      tM = con.reduce(function (a, r) {
        return a + r.meta;
      }, 0),
      tR = con.reduce(function (a, r) {
        return a + r.real;
      }, 0),
      tP = con.reduce(function (a, r) {
        return a + r.fc.p50;
      }, 0);
    var lbl = { ok: 'Llega', warn: 'En riesgo', bad: 'No llega', n: 'Sin meta' };
    var h =
      '<div class="ph"><h3>Plan del mes</h3><label class="r" style="display:flex;gap:6px;align-items:center;font-size:13px">Mes<input type="month" id="pmMes" value="' +
      mes +
      '" style="width:auto"></label></div>';
    if (!frs.length) {
      box.innerHTML = h + '<p class="empty">Crea tus frentes en la pestaña Mina para planificar el mes.</p>';
      return;
    }
    h +=
      '<div class="kpis" style="margin-bottom:12px"><div class="kpi"><div class="l">Meta del mes</div><div class="v">' +
      f0(tM) +
      '<small>m</small></div><div class="s">' +
      con.length +
      ' de ' +
      frs.length +
      ' frentes con meta</div></div>' +
      '<div class="kpi ' +
      (tM ? (tR >= tM * 0.98 ? 'ok' : '') : '') +
      '"><div class="l">Real acumulado</div><div class="v">' +
      f1(tR) +
      '<small>m</small></div><div class="s">' +
      (tM ? f0((tR / tM) * 100) + ' % de la meta' : '—') +
      '</div></div>' +
      '<div class="kpi ' +
      (tM ? (tP >= tM ? 'ok' : tP >= tM * 0.9 ? 'warn' : 'bad') : '') +
      '"><div class="l">Cierre esperado</div><div class="v">' +
      f0(tP) +
      '<small>m</small></div><div class="s">' +
      (tM ? (tP >= tM ? 'cumple la meta' : 'faltan ' + f0(tM - tP) + ' m') : 'pon una meta por frente') +
      '</div></div></div>';
    h +=
      '<div class="tbl"><table><thead><tr><th>Frente</th><th class="n">Meta (m)</th><th class="n">Real</th><th style="min-width:140px">Avance contra el plan</th><th class="n">Ritmo real / necesario</th><th class="n">Cierre esperado</th><th>Estado</th></tr></thead><tbody>' +
      R.map(function (r) {
        var pc = r.meta ? Math.min(100, (r.real / r.meta) * 100) : 0,
          pe = r.meta ? Math.min(100, (r.esperadoHoy / r.meta) * 100) : 0;
        return (
          '<tr><td><b>' +
          esc(r.fr.nombre) +
          '</b><div class="mute" style="font-size:12px">' +
          (r.nAv ? f2(r.mAv) + ' m por disparo (' + r.nAv + ' disparos)' : 'sin disparos: se asume 1,6 m por disparo') +
          (r.cal
            ? ' · ritmo real ' +
              f1(r.cal.obs) +
              ' disparos/día' +
              (r.cal.tope && r.porRitmo != null
                ? ' (muy bajo: cierre según ritmo real, ' + f1(r.porRitmo) + ' m/día)'
                : '')
            : r.meta && r.porRitmo != null
              ? (r.ritmoAnt
                  ? ' · inicio de mes: cierre según ritmo del mes anterior, '
                  : ' · cierre según ritmo real: ') +
                f1(r.porRitmo) +
                ' m/día'
              : r.meta && r.soloModelo
                ? ' · sin historia: cierre solo con el modelo del ciclo, puede ser optimista'
                : '') +
          '</div></td>' +
          '<td class="n" data-l="Meta del mes (m)"><input type="number" min="0" step="1" style="width:76px" data-pmeta="' +
          esc(r.fr.id) +
          '" value="' +
          (r.meta || '') +
          '"' +
          (MINA.canWrite ? '' : ' disabled') +
          '>' +
          (function (o) {
            return o && o.de !== r.meta
              ? '<div class="mute" style="font-size:12px">original ' +
                  f0(o.de) +
                  ' m, cambiada el ' +
                  fDate(o.f) +
                  '</div>'
              : '';
          })(PLANC.metaOriginal(r.fr.metasH, mes)) +
          '</td>' +
          '<td class="n" data-l="Real">' +
          f1(r.real) +
          ' m<div class="mute" style="font-size:12px">' +
          r.n +
          ' disparos</div></td>' +
          '<td data-l="Avance contra el plan">' +
          (r.meta
            ? '<div style="position:relative;height:10px;border-radius:5px;background:var(--line)"><div style="position:absolute;inset:0 auto 0 0;width:' +
              pc +
              '%;border-radius:5px;background:var(--' +
              (r.real >= r.esperadoHoy * 0.98 ? 'ok' : 'warn') +
              ')"></div><div title="Lo esperado a hoy" style="position:absolute;top:-3px;bottom:-3px;left:calc(' +
              pe +
              '% - 1px);width:2px;background:var(--ink)"></div></div><div class="mute" style="font-size:12px;margin-top:3px">a hoy se esperaban ' +
              f1(r.esperadoHoy) +
              ' m</div>'
            : '<span class="mute">—</span>') +
          '</td>' +
          '<td class="n" data-l="Ritmo real / necesario">' +
          f1(r.ritmoReal) +
          ' / ' +
          (r.meta ? f1(r.ritmoNec) : '—') +
          '<div class="mute" style="font-size:12px">m/día</div></td>' +
          '<td class="n" data-l="Cierre esperado"><b>' +
          f0(r.fc.p50) +
          ' m</b><div class="mute" style="font-size:12px">' +
          f0(r.fc.p10) +
          '–' +
          f0(r.fc.p90) +
          ' m</div></td>' +
          '<td data-l="Estado"><span class="pill ' +
          r.estado +
          '">' +
          lbl[r.estado] +
          '</span>' +
          (r.meta && MINA.canWrite && mes === nowShift().fecha.slice(0, 7)
            ? '<div><button type="button" class="btn g sm" style="margin-top:6px" data-act="progSem" data-id="' +
              esc(r.fr.id) +
              '">Programar 7 días</button></div>'
            : '') +
          (r.estado === 'bad' && r.diasMeta
            ? '<div class="mute" style="font-size:12px">necesita ' + f0(r.diasMeta) + ' días más</div>'
            : '') +
          '</td></tr>'
        );
      }).join('') +
      '</tbody></table></div><p class="note" style="margin-top:8px">Cierre esperado: el valor central se cumple 1 de cada 2 meses; el rango va del pesimista (se supera 9 de cada 10 veces) al optimista. Se calcula simulando el ciclo de cada frente en los turnos que quedan, con su avance real por disparo. El rango suma la irregularidad real de los disparos por semana: con pocas semanas de historia sale más ancho. Supone que el frente sigue activo; si se va a detener, baja su meta. Tiempos del ciclo: Mina San Pedro, Chile (Vargas et al., 2014). Cuando el frente ya tiene 8 disparos en el mes, el ciclo se ajusta a su ritmo real de disparos por día.</p>';
    h += pmVarHTML(R, mes);
    box.innerHTML = h;
  }
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (!el || !el.dataset) return;
    if (el.id === 'pmMes') {
      ui.pmMes = /^\d{4}-\d{2}$/.test(el.value) ? el.value : null;
      renderPlanMes(true);
      return;
    }
    if (el.dataset.pmeta != null) {
      if (!MINA.canWrite) return;
      var fr = D.frentes[el.dataset.pmeta];
      if (!fr) return;
      var v = Math.max(0, Math.min(100000, num(el.value))),
        m = Object.assign({}, fr.metas || {});
      if (v > 0) m[pmMes()] = Math.round(v * 10) / 10;
      else delete m[pmMes()];
      var ch = { metas: m },
        mh = PLANC.cambioMeta(
          fr.metasH,
          pmMes(),
          num((fr.metas || {})[pmMes()]),
          num(m[pmMes()]),
          nowShift().fecha,
          MINA.me
        );
      if (mh.length) ch.metasH = mh;
      patch('frentes', fr.id, ch);
      toast('Meta guardada');
      setTimeout(function () {
        renderPlanMes(true);
      }, 50);
    }
  });
  function renderCardForm() {
    var box = $('#cardForm');
    if (ui.editCard === null) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    var x =
      ui.editCard === 'new'
        ? {
            titulo: '',
            frente: '',
            tipo: 'Avance',
            col: 'hacer',
            resp: '',
            fecha: nowShift().fecha,
            prio: 'P2',
            bloq: ''
          }
        : D.tareas[ui.editCard];
    if (!x) {
      ui.editCard = null;
      box.hidden = true;
      return;
    }
    box.hidden = false;
    box.innerHTML =
      '<form id="cf"><div class="ph"><h3>' +
      (ui.editCard === 'new' ? 'Nueva tarea' : 'Editar tarea') +
      '</h3></div><div class="fields">' +
      '<label class="f full">Qué hay que hacer<input id="cTit" required value="' +
      esc(x.titulo) +
      '" placeholder="Ej.: Perforar y volar Galería 2"></label>' +
      '<label class="f">Frente<select id="cFr">' +
      frOpts(x.frente, 'General (sin frente)') +
      '</select></label><label class="f">Tipo<select id="cTipo">' +
      tipoOpts(x.tipo) +
      '</select></label>' +
      '<label class="f">Columna<select id="cCol">' +
      opts(
        COLS.map(function (c) {
          return [c[0], c[1]];
        }),
        x.col
      ) +
      '</select></label><label class="f">Prioridad<select id="cPrio">' +
      opts(
        [
          ['P1', 'P1 · urgente'],
          ['P2', 'P2 · normal'],
          ['P3', 'P3 · cuando se pueda']
        ],
        x.prio
      ) +
      '</select></label>' +
      '<label class="f">Responsable<input id="cResp" value="' +
      esc(x.resp) +
      '" list="respL"><datalist id="respL">' +
      respList()
        .map(function (r) {
          return '<option value="' + esc(r) + '">';
        })
        .join('') +
      '</datalist></label><label class="f">Fecha<input type="date" id="cFecha" value="' +
      esc(x.fecha) +
      '"></label>' +
      '<label class="f full">Bloqueada por (vacío si no lo está)<input id="cBloq" value="' +
      esc(x.bloq) +
      '" placeholder="Ej.: Sin explosivo hasta el viernes"></label></div>' +
      '<div class="row" style="margin-top:14px"><button class="btn" type="submit">Guardar</button><button class="btn ghost" type="button" data-act="cancelCard">Cancelar</button>' +
      (ui.editCard !== 'new'
        ? ui.confirm === 'card'
          ? '<span class="confirm" style="margin-left:auto"><button class="btn danger sm" type="button" data-act="delCard">Sí, borrar</button><button class="btn ghost sm" type="button" data-act="noConfirm">No</button></span>'
          : '<button class="btn ghost" type="button" data-act="askDelCard" style="margin-left:auto">Borrar</button>'
        : '') +
      '</div></form>';
  }
  function moveCard(id, col) {
    var x = D.tareas[id];
    if (!x || x.col === col) return;
    patch('tareas', id, { col: col });
    toast(
      'Movida a ' +
        COLS.filter(function (c) {
          return c[0] === col;
        })[0][1]
    );
  }

  /* lo que usan otros archivos */
  Object.assign(MINA, {
    metaTurno: metaTurno,
    moveCard: moveCard,
    renderCardForm: renderCardForm,
    renderGer: renderGer,
    renderPlanMes: renderPlanMes,
    renderSemRes: renderSemRes,
    resId: resId,
    resTxt: resTxt,
    semRes: semRes
  });
})();
