/* Gestión: inicio y cierre de turno, seguridad y visitas a frentes */
(function () {
  'use strict';
  var MINA = window.MINA;
  var $ = MINA.$,
    arr = MINA.arr,
    CAUSAS = MINA.CAUSAS,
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
    uid = MINA.uid,
    z = MINA.z,
    del = MINA.del,
    put = MINA.put,
    schedule = MINA.schedule,
    calc = MINA.calc,
    effWord = MINA.effWord,
    H = MINA.H,
    INT = MINA.INT,
    nowShift = MINA.nowShift,
    ratioClass = MINA.ratioClass,
    realOf = MINA.realOf,
    shotsOf = MINA.shotsOf,
    sHours = MINA.sHours,
    sLabel = MINA.sLabel,
    sNames = MINA.sNames,
    tGet = MINA.tGet,
    curve = MINA.curve,
    metaTurno = MINA.metaTurno;

  /* ================= TURNO ================= */
  function curT() {
    if (ui.tF === null) {
      var n = nowShift();
      ui.tF = n.fecha;
      ui.tI = n.idx;
    }
    return { f: ui.tF, i: ui.tI };
  }
  function renderTurno(full) {
    var c = curT(),
      t = tGet(c.f, c.i),
      r = realOf(c.f, c.i),
      n = nowShift();
    $('#intLbl').textContent = INT();
    if (document.activeElement !== $('#tFecha')) $('#tFecha').value = c.f;
    $('#tIdx').innerHTML = sNames()
      .map(function (nm, i) {
        return (
          '<option value="' + i + '"' + (i === +c.i ? ' selected' : '') + '>' + nm + ' · ' + sHours(i) + '</option>'
        );
      })
      .join('');
    [
      ['pAv', 'av'],
      ['pT', 't'],
      ['pDis', 'dis']
    ].forEach(function (p) {
      var el = $('#' + p[0]);
      el.disabled = !MINA.canWrite;
      if (document.activeElement !== el) el.value = num(t.plan[p[1]]) || '';
    });
    var mt = c.f >= n.fecha && MINA.canWrite ? metaTurno(c.f) : null;
    $('#pAvS').innerHTML =
      mt && mt.m >= 0.05 && Math.abs(num(t.plan.av) - mt.m) >= 0.05
        ? '<button class="lnk" type="button" data-act="usarMeta" data-id="' +
          Math.round(mt.m * 10) / 10 +
          '">Usar ' +
          f1(mt.m) +
          ' m del ' +
          (mt.src === 'programa' ? 'programa' : 'plan del mes') +
          '</button>'
        : '';
    var isNow = c.f === n.fecha && +c.i === n.idx,
      isPast = c.f < n.fecha || (c.f === n.fecha && +c.i < n.idx),
      frac = isNow ? Math.max(n.horas, 0.5) / H() : isPast ? 1 : 0;
    function k(lbl, real, plan, unit, dec) {
      var exp = plan * frac,
        cls = plan > 0 && frac > 0 ? ratioClass(exp > 0 ? real / exp : 1) : '';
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
        (plan > 0
          ? f0((real / plan) * 100) + ' % de la meta' + (isNow ? ' · esperado ahora ' + (dec ? f1(exp) : f0(exp)) : '')
          : 'Sin meta') +
        '</div></div>'
      );
    }
    var lost = 0;
    r.ctrls.forEach(function (x) {
      lost += num(x.min);
    });
    $('#tKpis').innerHTML =
      k('Avance', r.av, num(t.plan.av), 'm', 1) +
      k('Extracción', r.t, num(t.plan.t), 't', 0) +
      k('Disparos', r.dis, num(t.plan.dis), '', 0) +
      '<div class="kpi ' +
      (lost > 60 ? 'bad' : lost > 0 ? 'warn' : 'ok') +
      '"><div class="l">Tiempo perdido</div><div class="v">' +
      f1(lost / 60) +
      '<small>h</small></div><div class="s">' +
      r.ctrls.filter(function (x) {
        return x.causa;
      }).length +
      ' desvío(s) registrados</div></div>';
    segRender(c, t);
    curve('#tChart', t, r.ctrls, isNow ? n.horas : null);
    var cs = r.ctrls;
    $('#tCtrl').innerHTML =
      '<thead><tr><th>Hora</th><th class="n">Avance</th><th class="n">Extr.</th><th>Estado</th><th>Demora y acción</th><th class="w"></th></tr></thead><tbody>' +
      (cs.length
        ? cs
            .map(function (x) {
              var fr = x.h / H(),
                ra = [];
              if (num(t.plan.av) > 0) ra.push(num(x.av) / (num(t.plan.av) * fr));
              if (num(t.plan.t) > 0) ra.push(num(x.t) / (num(t.plan.t) * fr));
              var rr = ra.length ? Math.min.apply(null, ra) : null,
                cl = rr == null ? 'n' : ratioClass(rr),
                ta = x.tareaId ? D.tareas[x.tareaId] : null;
              return (
                '<tr><td class="mono">' +
                esc(x.h) +
                ' h</td><td class="n" data-l="Avance">' +
                f1(num(x.av)) +
                ' m</td><td class="n" data-l="Extracción">' +
                f0(num(x.t)) +
                ' t</td><td data-l="Estado"><span class="pill ' +
                cl +
                '">' +
                (rr == null ? 'Sin meta' : f0(rr * 100) + ' %') +
                '</span></td><td data-l="Demora y acción">' +
                (x.causa
                  ? '<b>' + esc(x.causa) + '</b>' + (num(x.min) ? ' · ' + f0(num(x.min)) + ' min' : '')
                  : '<span class="mute">—</span>') +
                (x.nota ? '<br><small class="mute">' + esc(x.nota) + '</small>' : '') +
                (ta
                  ? '<br><small>Acción: ' +
                    esc(ta.titulo) +
                    ' (' +
                    COLS.filter(function (cc) {
                      return cc[0] === ta.col;
                    })[0][1].toLowerCase() +
                    ')</small>'
                  : x.causa
                    ? '<br><button class="btn ghost sm w" type="button" data-act="mkAction" data-id="' +
                      esc(x.id) +
                      '" style="margin-top:4px">Crear acción en el tablero</button>'
                    : '') +
                '</td>' +
                '<td class="w">' +
                (ui.confirm === 'ctrl' + x.id
                  ? '<span class="confirm"><button class="btn danger sm" type="button" data-act="delCtrl" data-id="' +
                    esc(x.id) +
                    '">Borrar</button><button class="btn ghost sm" type="button" data-act="noConfirm">No</button></span>'
                  : MINA.canAdmin || !x.por || x.por === MINA.me
                    ? '<button class="btn ghost sm" type="button" data-act="askDelCtrl" data-id="' +
                      esc(x.id) +
                      '" aria-label="Borrar control">✕</button>'
                    : '') +
                '</td></tr>'
              );
            })
            .join('')
        : '<tr><td colspan="6" class="mute">Aún no hay controles en este turno.</td></tr>') +
      '</tbody>';
    if (full || !$('#ctrlForm').innerHTML) ctrlForm(c, r, cs, isNow, n);
    if (document.activeElement !== $('#tCierre')) {
      $('#tCierre').value = t.cierre || '';
      $('#tCierre').disabled = !MINA.canWrite;
    }
    visRender(c, full, isNow, isPast);
    $('#tResumen').value = resumen(c.f, c.i);
  }
  function ctrlForm(c, r, cs, isNow, n) {
    var used = {};
    cs.forEach(function (x) {
      used[x.h] = 1;
    });
    var hs = [];
    for (var h = INT(); h <= H(); h += INT()) hs.push(h);
    var sug =
      hs.filter(function (h) {
        return !used[h];
      })[0] || H();
    if (isNow) {
      var hn = Math.floor(n.horas / INT()) * INT();
      if (hn > 0) sug = hn;
      var lim = Math.max(INT(), Math.ceil(n.horas / INT()) * INT());
      hs = hs.filter(function (h) {
        return h <= lim || used[h];
      });
      if (sug > lim) sug = hs[hs.length - 1];
    }
    var last = cs[cs.length - 1];
    $('#ctrlForm').innerHTML =
      '<h3 style="font-size:16px;margin-bottom:10px">Registrar control</h3><div class="fields">' +
      '<label class="f">Hora del turno<select id="cH">' +
      hs
        .map(function (h) {
          return (
            '<option value="' +
            h +
            '"' +
            (h === sug ? ' selected' : '') +
            '>' +
            h +
            ' h' +
            (used[h] ? ' (reemplaza)' : '') +
            '</option>'
          );
        })
        .join('') +
      '</select></label>' +
      '<label class="f">Avance acumulado (m)<input type="number" id="cAv" step="0.01" min="0" value="' +
      Math.round(r.av * 100) / 100 +
      '"></label>' +
      '<label class="f">Extracción acumulada (t)<input type="number" id="cT" step="1" min="0" value="' +
      (last ? num(last.t) : '') +
      '"></label>' +
      '<label class="f">Disparos<input type="number" id="cDis" step="1" min="0" value="' +
      r.dis +
      '"></label>' +
      '<label class="f">Frente de la demora<select id="cFrD">' +
      frOpts((shotsOf(c.f, c.i).slice(-1)[0] || {}).frente || '', 'Sin frente') +
      '</select></label>' +
      '<label class="f">Causa de demora<select id="cCausa"><option value="">Sin demora</option>' +
      CAUSAS.map(function (x) {
        return '<option>' + x + '</option>';
      }).join('') +
      '</select></label>' +
      '<label class="f">Minutos perdidos<input type="number" id="cMin" step="5" min="0" placeholder="0"></label>' +
      '<label class="f full">Nota<input id="cNota" placeholder="Qué pasó y dónde"></label></div>' +
      '<label class="row" style="margin-top:10px;font-size:14px;gap:8px"><input type="checkbox" id="cMk" checked style="width:18px;min-height:18px"> Si hay causa, crear la acción en el tablero</label>' +
      '<p class="note" style="margin:6px 0 10px">Avance y disparos vienen de las voladuras registradas en este turno.</p><button class="btn" type="submit">Guardar control</button>';
  }
  /* ---------- inicio de turno: verificación de seguridad (se guarda dentro del turno, campo opcional seg) ---------- */
  var SEG = [
    ['gas', 'Gases y ventilación medidos en los frentes (O₂, CO, NO₂, CO₂, H₂S)'],
    ['desat', 'Desatado de rocas: techo y hastiales revisados antes de entrar'],
    ['sost', 'Sostenimiento revisado (pernos, malla, cuadros)'],
    ['tiros', 'Frentes revisados por tiros fallados del turno anterior'],
    ['epp', 'Personal con EPP completo y lámpara cargada'],
    ['eq', 'Inspección de pre-uso de equipos hecha'],
    ['exp', 'Explosivos y accesorios separados; polvorín cerrado con llave'],
    ['ruta', 'Rutas de escape, refugio y extintores libres'],
    ['com', 'Comunicación con superficie probada']
  ];
  var segLoc = {};
  function segCur(t) {
    var a = t && t.seg,
      l = t && segLoc[t.id];
    return l && (!a || (+a.ts || 0) <= l.ts) ? l : a;
  }
  function segEstado(t) {
    t = t ? Object.assign({}, t, { seg: segCur(t) }) : t;
    var o = (t && t.seg && t.seg.ok) || {},
      n = SEG.filter(function (x) {
        return o[x[0]] === true;
      }).length;
    return {
      n: n,
      N: SEG.length,
      falta: SEG.filter(function (x) {
        return o[x[0]] !== true;
      }),
      obs: (t && t.seg && t.seg.obs) || '',
      por: (t && t.seg && t.seg.por) || '',
      ts: (t && t.seg && t.seg.ts) || null
    };
  }
  function segRender(c, t) {
    var el = $('#tSeg');
    if (!el) return;
    var e = segEstado(t),
      sc = segCur(t),
      o = (sc && sc.ok) || {},
      cls = e.n === e.N ? 'ok' : e.n === 0 ? 'bad' : 'warn';
    var ae = document.activeElement && document.activeElement.id === 'segObs';
    var head =
      '<div class="ph"><h3>Inicio de turno · seguridad</h3><span class="r pill ' +
      cls +
      '">' +
      (e.n === e.N ? 'Completo ' : '') +
      e.n +
      ' de ' +
      e.N +
      '</span></div>';
    var lista =
      '<div class="segl">' +
      SEG.map(function (x) {
        return (
          '<label class="segi"><input type="checkbox" data-seg="' +
          x[0] +
          '"' +
          (o[x[0]] === true ? ' checked' : '') +
          (MINA.canWrite ? '' : ' disabled') +
          '><span>' +
          x[1] +
          '</span></label>'
        );
      }).join('') +
      '</div>';
    var pie =
      '<label class="f" style="margin-top:10px">Condición insegura u observación<input id="segObs" maxlength="300" placeholder="Ej.: Techo suelto en Galería 2, se señalizó y se desató"' +
      (MINA.canWrite ? '' : ' disabled') +
      '></label>' +
      '<p class="note" style="margin:6px 0 0">' +
      (e.por
        ? 'Verificado por ' +
          esc(e.por) +
          (e.ts ? ' · ' + new Date(e.ts).toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' }) : '') +
          ' · '
        : '') +
      (e.n < e.N
        ? 'No se ingresa a un frente con un punto pendiente sin corregirlo o señalizarlo.'
        : 'Todo verificado: buen turno.') +
      '</p>';
    var gz = gasEval(sc && sc.gas),
      gasH =
        '<div class="grid3" style="margin-top:10px">' +
        GASL.map(function (g) {
          return (
            '<label class="f">' +
            g[1] +
            ' (' +
            g[2] +
            ')<input type="text" inputmode="decimal" maxlength="8" autocomplete="off" data-gasf="' +
            g[0] +
            '" id="segG_' +
            g[0] +
            '" placeholder="' +
            g[5] +
            '"' +
            (MINA.canWrite ? '' : ' disabled') +
            '></label>'
          );
        }).join('') +
        '</div>' +
        '<p class="note" id="segGasN" style="margin:4px 0 0">' +
        gasNota(gz) +
        '</p>';
    var hh = head + lista + gasH + pie;
    if (el._k !== hh) {
      el._k = hh;
      el.innerHTML = hh;
    }
    var ob = $('#segObs');
    if (ob && !ae && ob.value !== e.obs) ob.value = e.obs;
    GASL.forEach(function (g) {
      var ip = $('#segG_' + g[0]),
        v = sc && sc.gas && sc.gas[g[0]];
      if (ip && document.activeElement !== ip) {
        var sv = v == null ? '' : String(v).replace('.', ',');
        if (gasNum(ip.value) !== gasNum(sv)) ip.value = sv;
      }
    });
  }
  /* lecturas de gases al inicio de turno (campo opcional seg.gas); límites de normas.js: referencia internacional */
  var GASL = [
    ['o2', 'O₂', '%', 'min', '20,9'],
    ['co', 'CO', 'ppm', 'max', '0'],
    ['no2', 'NO₂', 'ppm', 'max', '0'],
    ['co2', 'CO₂', 'ppm', 'max', '400'],
    ['h2s', 'H₂S', 'ppm', 'max', '0']
  ].map(function (g) {
    return [g[0], g[1], g[2], g[3], NORMAS_MINA.C[g[0]].int.v, g[4]];
  });
  var GASR =
    GASL.map(function (g) {
      return g[1] + (g[3] === 'min' ? ' ≥ ' : ' ≤ ') + String(g[4]).replace('.', ',') + ' ' + g[2];
    }).join(', ') +
    '. Referencia internacional (30 CFR 57.5015 y TLV de ACGIH). <a href="normas/">Ver fuentes y mínimos de tu país</a>';
  function gasNum(v) {
    if (v === '' || v == null) return null;
    var n = parseFloat(String(v).replace(',', '.'));
    return isFinite(n) && n >= 0 && n <= 1e5 ? n : null;
  }
  function gasEval(g) {
    g = g || {};
    var fuera = [],
      n = 0;
    GASL.forEach(function (x) {
      var v = g[x[0]];
      if (v == null) return;
      n++;
      if ((x[3] === 'min' ? v < x[4] : v > x[4]) || (x[0] === 'o2' && v > 23.5))
        fuera.push(x[1] + ' ' + String(v).replace('.', ',') + ' ' + x[2]);
    });
    return { n: n, fuera: fuera };
  }
  function gasNota(z) {
    return z.fuera.length
      ? '<b style="color:var(--bad)">Fuera de límite: ' +
          esc(z.fuera.join(' · ')) +
          '.</b> Ventila y vuelve a medir antes de ingresar.'
      : z.n
        ? 'Lecturas dentro de referencia: ' + GASR
        : 'Anota las lecturas del detector en el frente más crítico. ' + GASR;
  }
  function segGuardar(campo, val) {
    var c = curT(),
      t = Object.assign({}, tGet(c.f, c.i)),
      sg = Object.assign({ ok: {} }, segCur(t) || {});
    sg.ok = Object.assign({}, sg.ok);
    if (campo === 'obs') sg.obs = String(val || '').slice(0, 300);
    else if (campo.indexOf('gas:') === 0) {
      sg.gas = Object.assign({}, sg.gas);
      var gk = campo.slice(4),
        gv = gasNum(val);
      if (gv == null) delete sg.gas[gk];
      else sg.gas[gk] = gv;
    } else sg.ok[campo] = !!val;
    sg.por = (typeof MINA.meProf !== 'undefined' && MINA.meProf && MINA.meProf.name) || sg.por || '';
    sg.ts = Date.now();
    segLoc[t.id] = sg;
    t.seg = sg;
    put('turnos', t);
  }
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (!el || !el.dataset || !el.dataset.seg || !MINA.canWrite) return;
    segGuardar(el.dataset.seg, el.checked);
    var c = curT();
    segRender(c, tGet(c.f, c.i));
  });
  var gasT = {};
  document.addEventListener('input', function (e) {
    var el = e.target;
    if (!el || !el.dataset || !el.dataset.gasf || !MINA.canWrite) return;
    var k = el.dataset.gasf,
      v = el.value;
    var n = $('#segGasN');
    if (n) {
      var c0 = curT(),
        sc0 = segCur(tGet(c0.f, c0.i)),
        g0 = Object.assign({}, sc0 && sc0.gas),
        gv = gasNum(v);
      if (gv == null) delete g0[k];
      else g0[k] = gv;
      n.innerHTML = gasNota(gasEval(g0));
    }
    clearTimeout(gasT[k]);
    gasT[k] = setTimeout(function () {
      segGuardar('gas:' + k, v);
    }, 800);
  });
  var segT;
  document.addEventListener('input', function (e) {
    if (!e.target || e.target.id !== 'segObs' || !MINA.canWrite) return;
    var v = e.target.value;
    clearTimeout(segT);
    segT = setTimeout(function () {
      segGuardar('obs', v);
    }, 800);
  });
  /* ---------- visitas a frentes: cada supervisor registra lo que encuentra al llegar (colección visitas) ---------- */
  var VEST = [
    ['ok', 'Completo', 'ok'],
    ['curso', 'En curso', 'n'],
    ['pend', 'Pendiente', 'warn'],
    ['no', 'No realizado', 'bad']
  ];
  var VSEV = [
    ['alto', 'Alto', 'bad'],
    ['medio', 'Medio', 'warn'],
    ['bajo', 'Bajo', 'n']
  ];
  var VEQ = [
    ['op', 'Operativo', 'ok'],
    ['obs', 'Con observación', 'warn'],
    ['par', 'Parado', 'bad']
  ];
  var VAREA = [
    'Mantenimiento',
    'Logística / almacén',
    'Geomecánica',
    'Topografía',
    'Ventilación',
    'Seguridad',
    'Servicios',
    'Otro'
  ];
  var VUND = ['m', 't', 'taladros', 'pernos', 'm³', '%'];
  function vFind(L, k, d) {
    return (
      L.filter(function (x) {
        return x[0] === k;
      })[0] || d
    );
  }
  function vEst(k) {
    return vFind(VEST, k, ['', 'Sin estado', 'n']);
  }
  function hmNow() {
    var d = new Date();
    return z(d.getHours()) + ':' + z(d.getMinutes());
  }
  function vKey(v) {
    var m = String(v.hora || '').match(/^(\d{1,2}):(\d{2})$/),
      st = ((cfg().inicio + (+v.i || 0) * H()) % 24) * 60;
    if (!m) return 9999 + ((v.ts || 0) % 1e6) / 1e6;
    return (((+m[1] * 60 + +m[2] - st) % 1440) + 1440) % 1440;
  }
  function visOf(f, i) {
    return arr('visitas')
      .filter(function (v) {
        return v.fecha === f && +v.i === +i && v.frente;
      })
      .sort(function (a, b) {
        return vKey(a) - vKey(b) || (a.ts || 0) - (b.ts || 0);
      });
  }
  function visLast(f, i, fr) {
    var l = visOf(f, i).filter(function (v) {
      return v.frente === fr;
    });
    return l[l.length - 1] || null;
  }
  function visQuien(v) {
    return (MINA.me && v.por === MINA.me) || (MINA.mode !== 'db' && !v.pn) ? 'Tú' : v.pn || 'Supervisor';
  }
  function fCant(v) {
    var c = num(v.cant);
    return c ? (c % 1 ? f1(c) : f0(c)) + (v.und ? ' ' + v.und : '') : '';
  }
  function visTxt(v) {
    return (v.act || 'Visita') + ' · ' + vEst(v.est)[1].toLowerCase() + (fCant(v) ? ' · ' + fCant(v) : '');
  }
  function visPill(v) {
    var e = vEst(v.est);
    return (
      '<span class="pill ' +
      (MINA.esPar(v.act) ? 'bad' : e[2]) +
      '">' +
      esc((v.act || 'Visita') + ' · ' + e[1].toLowerCase()) +
      '</span>'
    );
  }
  var visD = null;
  function visNew(fr) {
    visD = {
      frente: fr || '',
      hora: hmNow(),
      act: '',
      est: '',
      cant: '',
      und: 'm',
      causa: '',
      obs: '',
      sev: '',
      sdesc: '',
      equipo: '',
      eqe: '',
      req: '',
      area: '',
      mas: false
    };
  }
  function visChips(k, list, sel, lbl) {
    return (
      '<div class="chips" role="group" aria-label="' +
      esc(lbl) +
      '">' +
      list
        .map(function (x) {
          var v = Array.isArray(x) ? x[0] : x,
            l = Array.isArray(x) ? x[1] : x,
            on = String(sel) === String(v);
          return (
            '<button type="button" data-visc="' +
            k +
            '" data-v="' +
            esc(v) +
            '" aria-pressed="' +
            on +
            '"' +
            (on ? ' class="on"' : '') +
            '>' +
            esc(l) +
            '</button>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function visFrOpts(f, sel) {
    var act = MINA.pzFrentes(f),
      ids = {};
    act.forEach(function (x) {
      ids[x.id] = 1;
    });
    var otros = arr('frentes')
      .filter(function (x) {
        return !ids[x.id];
      })
      .sort(function (a, b) {
        return a.nombre.localeCompare(b.nombre);
      });
    function o(x) {
      return (
        '<option value="' + esc(x.id) + '"' + (x.id === sel ? ' selected' : '') + '>' + esc(x.nombre) + '</option>'
      );
    }
    return (
      '<option value="">Elige el frente</option>' +
      (act.length ? '<optgroup label="Frentes activos">' + act.map(o).join('') + '</optgroup>' : '') +
      (otros.length ? '<optgroup label="Otros frentes">' + otros.map(o).join('') + '</optgroup>' : '')
    );
  }
  function visForm(c, isFut) {
    var fm = $('#visForm');
    if (!fm) return;
    if (!MINA.canWrite) {
      fm.hidden = true;
      fm.innerHTML = '';
      return;
    }
    fm.hidden = false;
    if (isFut) {
      fm.innerHTML = '<p class="note">Este turno todavía no empieza. Las visitas se registran durante el turno.</p>';
      return;
    }
    if (!arr('frentes').length) {
      fm.innerHTML = '<div class="empty">Agrega tus frentes en <a href="#mina">Mina</a> para registrar visitas.</div>';
      return;
    }
    if (!visD) visNew('');
    var d = visD,
      falta = d.est === 'pend' || d.est === 'no',
      eqs = arr('equipos').sort(function (a, b) {
        return String(a.nombre).localeCompare(String(b.nombre));
      });
    fm.innerHTML =
      '<h3 style="font-size:16px;margin-bottom:10px">Registrar visita</h3><div class="fields">' +
      '<label class="f">Frente<select id="visFr" data-vis="frente">' +
      visFrOpts(c.f, d.frente) +
      '</select></label>' +
      '<label class="f">Hora de llegada<input type="time" id="visHora" data-vis="hora" value="' +
      esc(d.hora) +
      '"></label></div>' +
      '<div class="f" style="margin:12px 0 6px">Actividad que encuentras</div>' +
      visChips('act', MINA.ciclo(), d.act, 'Actividad') +
      '<div class="f" style="margin:12px 0 6px">Estado</div>' +
      visChips('est', VEST, d.est, 'Estado') +
      '<div class="fields" style="margin-top:12px">' +
      '<label class="f">Cantidad<input type="number" id="visCant" data-vis="cant" step="0.1" min="0" inputmode="decimal" value="' +
      esc(d.cant) +
      '" placeholder="Opcional"></label>' +
      '<label class="f">Unidad<select data-vis="und">' +
      opts(VUND, d.und) +
      '</select></label>' +
      (falta
        ? '<label class="f">Causa<select id="visCausa" data-vis="causa"><option value="">Elige la causa</option>' +
          opts(CAUSAS, d.causa) +
          '</select></label>'
        : '') +
      '<label class="f full">Observación<input data-vis="obs" maxlength="300" value="' +
      esc(d.obs) +
      '" placeholder="Lo que viste y lo que se acordó en el frente"></label></div>' +
      '<details id="visMas" style="margin-top:12px"' +
      (d.mas ? ' open' : '') +
      '><summary style="cursor:pointer;font-weight:600">Seguridad, equipo o requerimiento</summary>' +
      '<div class="f" style="margin:12px 0 6px">Hallazgo de seguridad · severidad</div>' +
      visChips('sev', VSEV, d.sev, 'Severidad') +
      '<label class="f" style="margin-top:8px">Descripción del hallazgo<input id="visSd" data-vis="sdesc" maxlength="300" value="' +
      esc(d.sdesc) +
      '" placeholder="Qué condición, dónde y qué se hizo"></label>' +
      '<div class="fields" style="margin-top:12px"><label class="f">Equipo en el frente<select id="visEq" data-vis="equipo"><option value="">Ninguno</option>' +
      eqs
        .map(function (e) {
          return (
            '<option value="' +
            esc(e.id) +
            '"' +
            (e.id === d.equipo ? ' selected' : '') +
            '>' +
            esc(e.nombre) +
            '</option>'
          );
        })
        .join('') +
      '</select></label></div>' +
      (eqs.length
        ? '<div style="margin-top:8px">' + visChips('eqe', VEQ, d.eqe, 'Estado del equipo') + '</div>'
        : '<p class="note">Registra los equipos en Equipos para elegirlos aquí.</p>') +
      '<div class="fields" style="margin-top:12px"><label class="f full">Requerimiento<input data-vis="req" maxlength="300" value="' +
      esc(d.req) +
      '" placeholder="Ej.: 20 pernos y una malla para el frente"></label>' +
      '<label class="f">Área que atiende<select data-vis="area"><option value="">Elige el área</option>' +
      opts(VAREA, d.area) +
      '</select></label></div></details>' +
      '<div class="row w" style="margin-top:14px"><button class="btn" type="submit">Guardar visita</button><span class="note">Se guarda sin señal y se envía al volver la conexión.</span></div>';
  }
  document.addEventListener('input', function (e) {
    var el = e.target;
    if (!el || !el.dataset || !el.dataset.vis || !visD) return;
    visD[el.dataset.vis] = el.value;
  });
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (!el || !el.dataset || !el.dataset.vis || !visD) return;
    visD[el.dataset.vis] = el.value;
    if (el.dataset.vis === 'equipo' && el.value && !visD.eqe) {
      visD.eqe = 'op';
      visForm(curT(), false);
    }
  });
  document.addEventListener(
    'toggle',
    function (e) {
      if (e.target && e.target.id === 'visMas' && visD) visD.mas = e.target.open;
    },
    true
  );
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-visc]');
    if (!b || !visD) return;
    var k = b.dataset.visc,
      v = b.dataset.v;
    visD[k] = visD[k] === v && k !== 'act' && k !== 'est' ? '' : v;
    if (k === 'est' && v !== 'pend' && v !== 'no') visD.causa = '';
    visForm(curT(), false);
    var nb = document.querySelector(
      '[data-visc="' + k + '"][data-v="' + (window.CSS && CSS.escape ? CSS.escape(v) : v) + '"]'
    );
    if (nb) nb.focus();
  });
  document.addEventListener(
    'submit',
    function (e) {
      if (!e.target || e.target.id !== 'visForm') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!visD || !MINA.canWrite) return;
      var d = visD,
        c = curT();
      if (!d.frente) {
        toast('Elige el frente que estás visitando');
        $('#visFr').focus();
        return;
      }
      if (!/^\d{1,2}:\d{2}$/.test(d.hora || '')) {
        toast('Indica la hora de llegada');
        $('#visHora').focus();
        return;
      }
      if (!d.act) {
        toast('Elige la actividad que encuentras en el frente');
        return;
      }
      if (!d.est) {
        toast('Elige el estado de la actividad');
        return;
      }
      if ((d.est === 'pend' || d.est === 'no') && !d.causa) {
        toast('Indica la causa: queda ' + vEst(d.est)[1].toLowerCase());
        var cs = $('#visCausa');
        if (cs) cs.focus();
        return;
      }
      if (d.sev && String(d.sdesc || '').trim().length < 5) {
        visD.mas = true;
        visForm(c, false);
        toast('Describe el hallazgo de seguridad');
        var sd = $('#visSd');
        if (sd) sd.focus();
        return;
      }
      if (String(d.sdesc || '').trim() && !d.sev) {
        visD.mas = true;
        visForm(c, false);
        toast('Marca la severidad del hallazgo: alto, medio o bajo');
        return;
      }
      if (d.eqe && !d.equipo) {
        visD.mas = true;
        visForm(c, false);
        toast('Elige el equipo');
        var se = $('#visEq');
        if (se) se.focus();
        return;
      }
      var o = {
        id: uid(),
        fecha: c.f,
        i: +c.i,
        frente: d.frente,
        hora: d.hora,
        act: d.act,
        est: d.est,
        pn: (MINA.meProf && MINA.meProf.name) || ''
      };
      if (num(d.cant) > 0) {
        o.cant = num(d.cant);
        o.und = d.und || '';
      }
      ['causa', 'obs', 'sev', 'sdesc', 'equipo', 'eqe', 'req'].forEach(function (k) {
        var v = String(d[k] || '').trim();
        if (v) o[k] = v.slice(0, 300);
      });
      if (o.req) o.area = d.area || 'Otro';
      put('visitas', o);
      var nm = frName(o.frente);
      visNew('');
      visForm(c, false);
      schedule();
      toast('Visita a ' + nm + ' guardada (' + o.hora + ')');
    },
    true
  );
  function visRender(c, full, isNow, isPast) {
    var el = $('#visRes');
    if (!el) return;
    var isFut = !isNow && !isPast;
    if (full || !$('#visForm').innerHTML || (visD && !MINA.canWrite)) visForm(c, isFut);
    var V = visOf(c.f, c.i),
      F = MINA.pzFrentes(c.f),
      vis = {},
      sup = {};
    V.forEach(function (v) {
      vis[v.frente] = v;
      var k = v.por || v.pn || '?';
      var s = sup[k] || (sup[k] = { q: visQuien(v), n: 0, fr: {}, last: v, me: MINA.me && v.por === MINA.me });
      s.n++;
      s.fr[v.frente] = 1;
      s.last = v;
    });
    var nV = Object.keys(vis).length,
      sin = F.filter(function (fr) {
        return !vis[fr.id];
      });
    $('#visSub').textContent = V.length
      ? V.length +
        ' visita' +
        (V.length > 1 ? 's' : '') +
        ' · ' +
        nV +
        ' frente' +
        (nV > 1 ? 's' : '') +
        (F.length ? ' de ' + F.length + ' activos' : '')
      : '';
    if (!V.length) {
      var eh = isFut
        ? ''
        : '<div style="margin-top:14px;border-top:1px dashed var(--line);padding-top:12px"><p class="note" style="margin:0 0 8px">Aún no hay visitas en este turno.' +
          (sin.length ? ' Frentes activos por visitar (' + sin.length + '):' : '') +
          '</p>' +
          (sin.length && MINA.canWrite
            ? '<div class="chips" role="group" aria-label="Frentes por visitar">' +
              sin
                .map(function (x) {
                  return (
                    '<button type="button" data-act="visOtra" data-id="' +
                    esc(x.id) +
                    '">' +
                    esc(x.nombre) +
                    '</button>'
                  );
                })
                .join('') +
              '</div>'
            : sin.length
              ? '<p>' +
                sin
                  .map(function (x) {
                    return '<span class="pill warn" style="margin:0 4px 4px 0">' + esc(x.nombre) + '</span>';
                  })
                  .join('') +
                '</p>'
              : '') +
          '</div>';
      if (el._k !== eh) {
        el._k = eh;
        el.innerHTML = eh;
      }
      return;
    }
    var h =
      '<div class="g2" style="margin-top:16px"><div><h4 class="vis-h">Supervisores</h4><ul class="vis-l">' +
      Object.keys(sup)
        .map(function (k) {
          var s = sup[k];
          return (
            '<li><b>' +
            esc(s.q) +
            '</b> · ' +
            Object.keys(s.fr).length +
            ' frente' +
            (Object.keys(s.fr).length > 1 ? 's' : '') +
            ' · ' +
            s.n +
            ' visita' +
            (s.n > 1 ? 's' : '') +
            ' · última ' +
            esc(s.last.hora) +
            ' en ' +
            esc(frName(s.last.frente)) +
            (s.me && MINA.canWrite && !isFut
              ? '<div class="chips" style="margin-top:6px" role="group" aria-label="Volver a un frente">' +
                Object.keys(s.fr)
                  .map(function (fr) {
                    return (
                      '<button type="button" data-act="visOtra" data-id="' +
                      esc(fr) +
                      '">+ ' +
                      esc(frName(fr)) +
                      '</button>'
                    );
                  })
                  .join('') +
                '</div>'
              : '') +
            '</li>'
          );
        })
        .join('') +
      '</ul>' +
      (sin.length
        ? '<h4 class="vis-h">Frentes activos sin visita</h4><p>' +
          sin
            .map(function (x) {
              return '<span class="pill warn" style="margin:0 4px 4px 0">' + esc(x.nombre) + '</span>';
            })
            .join('') +
          '</p>'
        : '<p class="note">Todos los frentes activos tienen visita.</p>') +
      '</div>';
    var sg = V.filter(function (v) {
      return v.sev;
    }).sort(function (a, b) {
      return VSEV.indexOf(vFind(VSEV, a.sev)) - VSEV.indexOf(vFind(VSEV, b.sev)) || vKey(a) - vKey(b);
    });
    var eq = V.filter(function (v) {
        return v.equipo && v.eqe && v.eqe !== 'op';
      }),
      rq = V.filter(function (v) {
        return v.req;
      });
    h +=
      '<div><h4 class="vis-h">Seguridad</h4>' +
      (sg.length
        ? '<ul class="vis-l">' +
          sg
            .map(function (v) {
              var s = vFind(VSEV, v.sev, VSEV[2]);
              return (
                '<li><span class="pill ' +
                s[2] +
                '">' +
                s[1] +
                '</span> <b>' +
                esc(frName(v.frente)) +
                '</b> · ' +
                esc(v.sdesc || '') +
                '<small class="mute"> · ' +
                esc(v.hora) +
                ' · ' +
                esc(visQuien(v)) +
                '</small></li>'
              );
            })
            .join('') +
          '</ul>'
        : '<p class="note">Sin hallazgos registrados.</p>') +
      (eq.length
        ? '<h4 class="vis-h">Equipos</h4><ul class="vis-l">' +
          eq
            .map(function (v) {
              var e = D.equipos[v.equipo],
                s = vFind(VEQ, v.eqe, VEQ[1]);
              return (
                '<li><span class="pill ' +
                s[2] +
                '">' +
                s[1] +
                '</span> <b>' +
                esc(e ? e.nombre : 'Equipo') +
                '</b> en ' +
                esc(frName(v.frente)) +
                '<small class="mute"> · ' +
                esc(v.hora) +
                '</small></li>'
              );
            })
            .join('') +
          '</ul>'
        : '') +
      (rq.length
        ? '<h4 class="vis-h">Requerimientos</h4><ul class="vis-l">' +
          rq
            .slice()
            .sort(function (a, b) {
              return String(a.area).localeCompare(String(b.area));
            })
            .map(function (v) {
              return (
                '<li><b>' +
                esc(v.area || 'Otro') +
                '</b> · ' +
                esc(frName(v.frente)) +
                ': ' +
                esc(v.req) +
                '<small class="mute"> · ' +
                esc(visQuien(v)) +
                '</small></li>'
              );
            })
            .join('') +
          '</ul>'
        : '') +
      '</div></div>';
    h +=
      '<h4 class="vis-h" style="margin-top:16px">Recorrido del turno</h4><ul class="vis-l vis-r">' +
      V.slice()
        .reverse()
        .map(function (v) {
          var det = [];
          if (fCant(v)) det.push(fCant(v));
          if (v.causa) det.push('<b>' + esc(v.causa) + '</b>');
          if (v.obs) det.push(esc(v.obs));
          var own = MINA.canAdmin || (MINA.me && v.por === MINA.me) || (!MINA.me && MINA.mode !== 'db');
          return (
            '<li><span class="mono">' +
            esc(v.hora) +
            '</span><div><b>' +
            esc(frName(v.frente)) +
            '</b> ' +
            visPill(v) +
            (det.length ? '<br><small>' + det.join(' · ') + '</small>' : '') +
            '<br><small class="mute">' +
            esc(visQuien(v)) +
            '</small></div>' +
            '<span>' +
            (!MINA.canWrite
              ? ''
              : ui.confirm === 'vis' + v.id
                ? '<span class="confirm"><button class="btn danger sm" type="button" data-act="delVis" data-id="' +
                  esc(v.id) +
                  '">Borrar</button><button class="btn ghost sm" type="button" data-act="noConfirm">No</button></span>'
                : own
                  ? '<button class="btn ghost sm" type="button" data-act="askDelVis" data-id="' +
                    esc(v.id) +
                    '" aria-label="Borrar visita">✕</button>'
                  : '') +
            '</span></li>'
          );
        })
        .join('') +
      '</ul>';
    if (el._k !== h) {
      el._k = h;
      el.innerHTML = h;
    }
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (!b) return;
    var a = b.dataset.act,
      id = b.dataset.id;
    if (a === 'askDelVis') {
      ui.confirm = 'vis' + id;
      schedule();
    } else if (a === 'delVis') {
      del('visitas', id);
      ui.confirm = null;
      toast('Visita borrada');
    } else if (a === 'visOtra') {
      visNew(id);
      visForm(curT(), false);
      var fm = $('#visForm');
      if (fm) {
        fm.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }
    }
  });
  /* texto del turno: estado de cada frente según la última visita */
  function visResumen(f, i) {
    var V = visOf(f, i),
      L = [];
    if (!V.length) return L;
    var last = {};
    V.forEach(function (v) {
      last[v.frente] = v;
    });
    var nS = {};
    V.forEach(function (v) {
      nS[v.por || v.pn] = 1;
    });
    L.push(
      'Visitas a frentes: ' +
        V.length +
        ' (' +
        Object.keys(last).length +
        ' frentes, ' +
        Object.keys(nS).length +
        ' supervisor' +
        (Object.keys(nS).length > 1 ? 'es' : '') +
        ')'
    );
    Object.keys(last)
      .map(function (k) {
        return last[k];
      })
      .sort(function (a, b) {
        return frName(a.frente).localeCompare(frName(b.frente));
      })
      .forEach(function (v) {
        L.push(
          '· ' +
            frName(v.frente) +
            ': ' +
            visTxt(v) +
            (v.causa ? ' (' + v.causa + ')' : '') +
            ' · ' +
            v.hora +
            (v.pn ? ' ' + v.pn : '')
        );
      });
    var sg = V.filter(function (v) {
      return v.sev;
    });
    if (sg.length) {
      L.push('Hallazgos de seguridad:');
      sg.forEach(function (v) {
        L.push('· ' + vFind(VSEV, v.sev, VSEV[2])[1] + ' · ' + frName(v.frente) + ': ' + v.sdesc);
      });
    }
    var eq = V.filter(function (v) {
      return v.equipo && v.eqe && v.eqe !== 'op';
    });
    if (eq.length)
      L.push(
        'Equipos en visitas: ' +
          eq
            .map(function (v) {
              var e = D.equipos[v.equipo];
              return (
                (e ? e.nombre : 'Equipo') +
                ' ' +
                vFind(VEQ, v.eqe, VEQ[1])[1].toLowerCase() +
                ' (' +
                frName(v.frente) +
                ')'
              );
            })
            .join(', ')
      );
    var rq = V.filter(function (v) {
      return v.req;
    });
    if (rq.length) {
      L.push('Requerimientos:');
      rq.forEach(function (v) {
        L.push('· ' + (v.area || 'Otro') + ' · ' + frName(v.frente) + ': ' + v.req);
      });
    }
    return L;
  }
  function resumen(f, i) {
    var t = tGet(f, i),
      r = realOf(f, i),
      L = [];
    L.push('*' + cfg().nombre + '*');
    L.push(sLabel(i) + ' · ' + fDate(f) + ' (' + sHours(i) + ')');
    function ln(nm, re, pl, u, d) {
      return (
        nm +
        ': ' +
        (d ? f1(re) : f0(re)) +
        (pl ? ' de ' + (d ? f1(pl) : f0(pl)) : '') +
        (u ? ' ' + u : '') +
        (pl ? ' (' + f0((re / pl) * 100) + ' %)' : '')
      );
    }
    var sgE = segEstado(t);
    if (sgE.n > 0 || sgE.obs)
      L.push(
        'Seguridad al inicio: ' +
          sgE.n +
          ' de ' +
          sgE.N +
          (sgE.n < sgE.N && sgE.falta.length <= 3
            ? ' (pendiente: ' +
              sgE.falta
                .map(function (x) {
                  return x[1].split(/[:(]/)[0].trim().toLowerCase();
                })
                .join(', ') +
              ')'
            : '') +
          (sgE.obs ? ' · ' + sgE.obs : '')
      );
    L.push(ln('Avance', r.av, num(t.plan.av), 'm', 1));
    L.push(ln('Extracción', r.t, num(t.plan.t), 't', 0));
    L.push(ln('Disparos', r.dis, num(t.plan.dis), '', 0));
    if (r.shots.length) {
      L.push('Voladuras:');
      r.shots.forEach(function (d) {
        var c = calc(d);
        L.push(
          '· ' +
            frName(d.frente) +
            ': ' +
            f2(num(d.avance)) +
            ' m, ' +
            f0(c.eff) +
            ' % (' +
            effWord(c.eff).toLowerCase() +
            ')'
        );
      });
    }
    visResumen(f, i).forEach(function (x) {
      L.push(x);
    });
    var ds = r.ctrls.filter(function (c) {
      return c.causa;
    });
    if (ds.length) {
      L.push('Demoras:');
      ds.forEach(function (c) {
        L.push(
          '· ' +
            c.h +
            ' h: ' +
            c.causa +
            (num(c.min) ? ' (' + f0(num(c.min)) + ' min)' : '') +
            (c.nota ? ' · ' + c.nota : '')
        );
      });
    }
    var eq = arr('equipos').filter(function (e) {
      return e.estado === 'rep';
    });
    if (eq.length)
      L.push(
        'Equipos parados: ' +
          eq
            .map(function (e) {
              return e.nombre;
            })
            .join(', ')
      );
    var bq = arr('tareas').filter(function (x) {
      return x.bloq && x.col !== 'hecho';
    });
    if (bq.length) {
      L.push('Bloqueos:');
      bq.forEach(function (x) {
        L.push('· ' + x.titulo + ': ' + x.bloq);
      });
    }
    var ft = MINA.frentesTxt(f, i);
    if (ft) L.push('\n' + ft);
    if (t.cierre) L.push('\nNovedades: ' + t.cierre);
    return L.join('\n');
  }
  function mkAction(f, i, ctrl) {
    var id = ctrl.id ? ('a' + ctrl.id).slice(0, 64) : uid(),
      sh = shotsOf(f, i),
      fr = ctrl.frente || (sh.length ? sh[sh.length - 1].frente : null);
    put('tareas', {
      id: id,
      titulo: 'Resolver: ' + ctrl.causa + (ctrl.nota ? ' (' + ctrl.nota + ')' : ''),
      frente: fr,
      tipo: 'Acción',
      col: 'hacer',
      resp: '',
      fecha: f,
      prio: 'P1',
      bloq: '',
      origen: 'Desvío del control de las ' + ctrl.h + ' h · ' + sLabel(i) + ' ' + fDate(f)
    });
    return id;
  }
  var planT;
  function savePlan() {
    clearTimeout(planT);
    planT = setTimeout(function () {
      var c = curT(),
        t = Object.assign({}, tGet(c.f, c.i));
      t.plan = { av: num($('#pAv').value), t: num($('#pT').value), dis: num($('#pDis').value) };
      put('turnos', t).then(function (ok) {
        if (ok) toast('Meta del turno guardada');
      });
    }, 600);
  }
  var cierreT;
  function saveCierre() {
    clearTimeout(cierreT);
    cierreT = setTimeout(function () {
      var c = curT(),
        t = Object.assign({}, tGet(c.f, c.i));
      t.cierre = $('#tCierre').value;
      put('turnos', t);
    }, 800);
  }

  /* lo que usan otros archivos */
  Object.assign(MINA, {
    curT: curT,
    fCant: fCant,
    gasEval: gasEval,
    gasNum: gasNum,
    mkAction: mkAction,
    renderTurno: renderTurno,
    resumen: resumen,
    saveCierre: saveCierre,
    savePlan: savePlan,
    SEG: SEG,
    segCur: segCur,
    segEstado: segEstado,
    VEQ: VEQ,
    vEst: vEst,
    vFind: vFind,
    visLast: visLast,
    visOf: visOf,
    visPill: visPill,
    visQuien: visQuien,
    VSEV: VSEV
  });
})();
