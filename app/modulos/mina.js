/* Configuración de la mina y geomecánica */
(function () {
  'use strict';
  var MINA = window.MINA;
  var $ = MINA.$,
    arr = MINA.arr,
    cfg = MINA.cfg,
    COLL = MINA.COLL,
    D = MINA.D,
    esc = MINA.esc,
    f0 = MINA.f0,
    f1 = MINA.f1,
    f2 = MINA.f2,
    num = MINA.num,
    opts = MINA.opts,
    TIPOFR = MINA.TIPOFR,
    toast = MINA.toast,
    ui = MINA.ui,
    clean = MINA.clean,
    norm = MINA.norm,
    putCfg = MINA.putCfg,
    wErr = MINA.wErr,
    saveLocal = MINA.saveLocal,
    schedule = MINA.schedule,
    calc = MINA.calc,
    conPerf = MINA.conPerf,
    COSTK = MINA.COSTK,
    effClass = MINA.effClass,
    libres = MINA.libres,
    pro = MINA.pro,
    putPro = MINA.putPro;

  /* ================= MINA ================= */
  function growTa() {
    document.querySelectorAll('textarea.grow').forEach(function (t) {
      t.style.height = 'auto';
      t.style.height = t.scrollHeight + 2 + 'px';
    });
  }
  document.addEventListener('input', function (e) {
    if (e.target && e.target.classList && e.target.classList.contains('grow')) {
      e.target.style.height = 'auto';
      e.target.style.height = e.target.scrollHeight + 2 + 'px';
    }
  });
  function renderMina(full) {
    setTimeout(growTa, 0);
    var c = cfg(),
      dis = !(MINA.canAdmin || MINA.mode !== 'db');
    [
      ['mNombre', c.nombre],
      ['mInicio', c.inicio],
      ['mDens', c.dens]
    ].forEach(function (p) {
      var el = $('#' + p[0]);
      el.disabled = dis;
      if (document.activeElement !== el) el.value = p[1];
    });
    var ce = $('#mCiclo');
    if (ce) {
      ce.disabled = dis;
      if (document.activeElement !== ce) ce.value = MINA.ciclo().join('\n');
    }
    var ht = MINA.habCfgTxt();
    [
      ['mHabCod', ht.cod],
      ['mHabTip', ht.tip],
      ['mHabPlan', MINA.habCfg().planv]
    ].forEach(function (p) {
      var el = $('#' + p[0]);
      if (!el) return;
      el.disabled = dis;
      if (document.activeElement !== el) el.value = p[1];
    });
    $('#mHoras').value = String(c.turnoHoras);
    $('#mInt').value = String(c.intervalo);
    var mlb = $('#mLibres');
    if (mlb) {
      mlb.value = libres().slice().sort().join(',');
      if (mlb.selectedIndex < 0) mlb.value = '';
      mlb.disabled = dis;
    }
    $('#mHoras').disabled = dis;
    $('#mInt').disabled = dis;
    var cu = c.costos || {};
    COSTK.forEach(function (k) {
      var el = $('#c' + k[0]);
      el.disabled = dis;
      if (document.activeElement !== el) el.value = num(cu[k[1]]) > 0 ? num(cu[k[1]]) : '';
    });
    $('#cfgNote').textContent = dis
      ? window.__mina
        ? 'Solo un administrador de la mina puede cambiar estos datos'
        : 'Solo un administrador puede cambiar estos datos'
      : '';
    var st = {};
    arr('disparos').forEach(function (d) {
      var o = (st[d.frente] = st[d.frente] || { n: 0, av: 0, e: 0 });
      o.n++;
      o.av += num(d.avance);
      if (conPerf(d)) {
        o.e += calc(d).eff;
        o.p = (o.p || 0) + 1;
      }
    });
    $('#frTbl').innerHTML =
      '<thead><tr><th>Frente</th><th>Tipo</th><th class="n">Sección m</th><th class="n">Disparos</th><th class="n">Avance m</th><th>Eficiencia</th><th>Roca</th><th>Estado</th><th class="w"></th></tr></thead><tbody>' +
      (arr('frentes').length
        ? arr('frentes')
            .sort(function (a, b) {
              return a.nombre.localeCompare(b.nombre);
            })
            .map(function (f) {
              var o = st[f.id],
                e = o && o.p ? o.e / o.p : 0;
              return (
                '<tr><td><b>' +
                esc(f.nombre) +
                '</b></td><td data-l="Tipo">' +
                esc(f.tipo) +
                '</td><td class="n" data-l="Sección m">' +
                f1(num(f.ancho)) +
                ' × ' +
                f1(num(f.alto)) +
                '</td><td class="n" data-l="Disparos">' +
                (o ? o.n : 0) +
                '</td><td class="n" data-l="Avance m">' +
                (o ? f1(o.av) : '0,0') +
                '</td><td data-l="Eficiencia">' +
                (o && o.p
                  ? '<span class="pill ' + effClass(e) + '">' + f0(e) + ' %</span>'
                  : '<span class="mute">—</span>') +
                '</td><td data-l="Roca">' +
                (f.roca ? 'Clase ' + esc(f.roca) : '<span class="mute">—</span>') +
                (f.geo && f.geo.res
                  ? '<br><small class="mute">Q ' + f2(f.geo.res.q) + ' · RMR ' + f0(f.geo.res.rmr) + '</small>'
                  : '') +
                '</td><td data-l="Estado"><span class="pill ' +
                (f.activo ? 'ok' : 'n') +
                '">' +
                (f.activo ? 'Activo' : 'Pausado') +
                '</span></td><td class="w">' +
                (MINA.canAdmin
                  ? '<button class="btn ghost sm" data-act="geoFr" data-id="' +
                    esc(f.id) +
                    '">Geomecánica</button> <button class="btn ghost sm" data-act="editFr" data-id="' +
                    esc(f.id) +
                    '">Editar</button>'
                  : '') +
                '</td></tr>'
              );
            })
            .join('')
        : '<tr><td colspan="9" class="mute">Agrega tu primer frente para empezar.</td></tr>') +
      '</tbody>';
    if (full) frForm();
    if (window.__structiarTeam) window.__structiarTeam();
    $('#roleNote').textContent =
      MINA.mode === 'db'
        ? 'Tu acceso: ' + (MINA.canAdmin ? 'Administrador' : MINA.canWrite ? 'Colaborador' : 'Lector') + '.'
        : 'Ahora mismo los datos se guardan solo en este equipo. Abre la página con tu cuenta de Claude para compartirlos.';
    var b =
      '<button class="btn sm" data-act="csvDisp">Disparos (CSV)</button><button class="btn sm" data-act="csvCtrl">Controles de turno (CSV)</button><button class="btn sm" data-act="csvPar">Paradas de equipos (CSV)</button><button class="btn ghost sm" data-act="copyBackup">' +
      (MINA.mode === 'db' ? 'Respaldo de 60 días' : 'Descargar respaldo') +
      '</button>';
    if (MINA.mode !== 'db' || MINA.canAdmin)
      b += '<button class="btn ghost sm" data-act="restore">Restaurar desde el texto</button>';
    if (cfg().demo && (MINA.mode !== 'db' || MINA.canAdmin))
      b +=
        ui.confirm === 'demo'
          ? ''
          : '<button class="btn ghost sm" data-act="askClearDemo">Borrar datos de ejemplo</button>';
    else if (MINA.mode === 'db' && MINA.canAdmin && !window.__mina && !arr('frentes').length)
      b += '<button class="btn ghost sm" data-act="loadDemo">Cargar ejemplo</button>';
    $('#dataBtns').innerHTML = b;
    MINA.renderTodo();
  }
  /* ================= GEOMECÁNICA (módulo 4): una ficha por frente =================
   Q de Barton, RMR (medido o desde la Q), clase I–V que alimenta al resto de la app, claro máximo sin
   sostener y largo de perno (Barton), estándar de sostenimiento de la mina y N′ para tajos. */
  var GEOF = [
    ['rqd', 'RQD (%)', 1],
    ['jn', 'Jn · familias de juntas', 0.5],
    ['jr', 'Jr · rugosidad', 0.5],
    ['ja', 'Ja · alteración', 0.25],
    ['jw', 'Jw · agua', 0.05],
    ['srf', 'SRF · esfuerzos', 0.5],
    ['rmr', 'RMR medido (opcional)', 1],
    ['ucs', 'UCS (MPa)', 5]
  ];
  function geoLeer() {
    var g = {};
    GEOF.forEach(function (k) {
      var v = $('#g_' + k[0]);
      if (v && v.value !== '') g[k[0]] = num(v.value);
    });
    var p = $('#g_perm');
    g.perm = p ? p.value : 'perm';
    ['A', 'B', 'C'].forEach(function (k) {
      var v = $('#g_' + k);
      if (v && v.value !== '') g[k] = num(v.value);
    });
    return g;
  }
  function geoRes(fr, g) {
    if (!window.SVE || !SVE.GM) return null;
    return SVE.GM.evaluar(g, fr);
  }
  function geoResHTML(fr, r) {
    if (!r) return '<p class="note">Completa RQD, Jn, Jr y Ja (o el RMR medido) para calcular.</p>';
    var P = pro(),
      std = P.std[r.clase] || '';
    return (
      '<div class="kpis" style="margin-top:12px"><div class="kpi a"><div class="l">Calidad de roca</div><div class="v">Clase ' +
      r.clase +
      '</div><div class="s">' +
      r.claseNombre +
      ' · RMR ' +
      f0(r.rmr) +
      (r.rmrMedido != null ? ' medido' : ' desde la Q') +
      '</div></div>' +
      '<div class="kpi"><div class="l">Q de Barton</div><div class="v">' +
      f2(r.q) +
      '</div><div class="s">equivale a RMR ' +
      f0(r.rmrDeQ) +
      (r.difRmr != null ? ' · diferencia ' + f0(r.difRmr) : '') +
      '</div></div>' +
      '<div class="kpi ' +
      (r.necesitaSost ? 'warn' : 'ok') +
      '"><div class="l">Claro máximo sin sostener</div><div class="v">' +
      f1(r.spanMax) +
      '<small>m</small></div><div class="s">ancho del frente ' +
      f1(num(fr.ancho)) +
      ' m · ESR ' +
      f1(r.esr) +
      '</div></div>' +
      '<div class="kpi"><div class="l">Largo de perno</div><div class="v">' +
      f1(r.perno) +
      '<small>m</small></div><div class="s">L = 2 + 0,15 · ancho / ESR</div></div>' +
      (r.Np != null
        ? '<div class="kpi"><div class="l">N′ de estabilidad (tajo)</div><div class="v">' +
          f1(r.Np) +
          '</div><div class="s">Q′ ' +
          f2(r.qp) +
          ' · A · B · C</div></div>'
        : '') +
      '</div>' +
      '<div class="banner ' +
      (r.necesitaSost ? 'warn' : 'info') +
      '" style="margin-top:10px"><span><b>Sostenimiento:</b> ' +
      (r.necesitaSost
        ? 'sistemático. '
        : 'el frente es estable sin sostenimiento sistemático según Barton; aplica igual el estándar de la mina. ') +
      'Estándar de la mina para clase ' +
      r.clase +
      ': ' +
      esc(std) +
      '.</span></div>' +
      (r.alertas.length
        ? '<ul style="margin:8px 0 0;padding-left:18px">' +
          r.alertas
            .map(function (a) {
              return '<li>' + esc(a) + '</li>';
            })
            .join('') +
          '</ul>'
        : '')
    );
  }
  function geoForm() {
    var fm = $('#geoForm');
    if (!fm) return;
    var fr = ui.geoFr && D.frentes[ui.geoFr];
    if (!fr) {
      fm.hidden = true;
      fm.innerHTML = '';
      return;
    }
    var g = (fr.geo && fr.geo.in) || {},
      tajo = fr.tipo === 'Tajo',
      dis = !MINA.canWrite;
    function nf(k) {
      return (
        '<label class="f">' +
        k[1] +
        '<input type="number" min="0" step="' +
        k[2] +
        '" id="g_' +
        k[0] +
        '" value="' +
        esc(g[k[0]] != null ? g[k[0]] : '') +
        '"' +
        (dis ? ' disabled' : '') +
        '></label>'
      );
    }
    fm.hidden = false;
    fm.innerHTML =
      '<div class="ph"><h3>Ficha geomecánica · ' +
      esc(fr.nombre) +
      '</h3><small>una sola ficha por frente: la usan el diseño de voladura, el sostenimiento y la dilución</small></div>' +
      '<div class="fields">' +
      GEOF.map(nf).join('') +
      '<label class="f">Tipo de labor<select id="g_perm"' +
      (dis ? ' disabled' : '') +
      '>' +
      opts(
        [
          ['perm', 'Permanente · galería, rampa, crucero (ESR 1,6)'],
          ['temp', 'Temporal · tajo, subnivel (ESR 3,0)']
        ],
        g.perm || (tajo ? 'temp' : 'perm')
      ) +
      '</select></label>' +
      (tajo
        ? ['A', 'B', 'C']
            .map(function (k) {
              return (
                '<label class="f">Factor ' +
                k +
                ' (Mathews)<input type="number" min="0" step="0.05" id="g_' +
                k +
                '" value="' +
                esc(g[k] != null ? g[k] : '') +
                '"' +
                (dis ? ' disabled' : '') +
                '></label>'
              );
            })
            .join('')
        : '') +
      '</div>' +
      '<div id="geoRes">' +
      geoResHTML(fr, geoRes(fr, g)) +
      '</div>' +
      '<p class="note">Q = (RQD/Jn)·(Jr/Ja)·(Jw/SRF), Barton et al. (1974). RMR = 9·ln Q + 44, Bieniawski (1976). Claro máximo sin sostener = 2·ESR·Q^0,4. Al guardar, la clase de roca del frente se actualiza en voladura, QAQC y el diseño avanzado.</p>' +
      '<div class="row" style="margin-top:10px">' +
      (dis ? '' : '<button class="btn" type="submit">Guardar ficha</button>') +
      '<button class="btn ghost" type="button" data-act="geoCancel">Cerrar</button></div>';
  }
  document.addEventListener('input', function (e) {
    if (!e.target || !e.target.id || e.target.id.indexOf('g_') !== 0) return;
    var fr = ui.geoFr && D.frentes[ui.geoFr];
    if (!fr) return;
    $('#geoRes').innerHTML = geoResHTML(fr, geoRes(fr, geoLeer()));
  });
  document.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'g_perm') {
      var fr = ui.geoFr && D.frentes[ui.geoFr];
      if (fr) $('#geoRes').innerHTML = geoResHTML(fr, geoRes(fr, geoLeer()));
    }
  });
  function frForm() {
    var fm = $('#frForm');
    if (ui.editFr === null) {
      fm.hidden = true;
      fm.innerHTML = '';
      return;
    }
    var f =
      ui.editFr === 'new' ? { nombre: '', tipo: 'Galería', ancho: 2, alto: 2.2, activo: true } : D.frentes[ui.editFr];
    if (!f) {
      ui.editFr = null;
      fm.hidden = true;
      return;
    }
    fm.hidden = false;
    fm.innerHTML =
      '<div class="fields"><label class="f full">Nombre del frente<input id="frN" required value="' +
      esc(f.nombre) +
      '" placeholder="Ej.: Galería 3 Veta Norte"></label><label class="f">Tipo<select id="frT">' +
      opts(TIPOFR, f.tipo) +
      '</select></label><label class="f">Ancho (m)<input type="number" id="frA" step="0.1" min="0" value="' +
      esc(f.ancho) +
      '"></label><label class="f">Alto (m)<input type="number" id="frH" step="0.1" min="0" value="' +
      esc(f.alto) +
      '"></label><label class="f">Estado<select id="frE"><option value="1"' +
      (f.activo ? ' selected' : '') +
      '>Activo</option><option value="0"' +
      (!f.activo ? ' selected' : '') +
      '>Pausado</option></select></label><label class="f">Prioridad<select id="frP">' +
      opts(
        [
          ['', 'Sin prioridad'],
          ['1', '1 · alta'],
          ['2', '2 · media'],
          ['3', '3 · baja']
        ],
        f.prior ? String(f.prior) : ''
      ) +
      '</select></label><label class="f">Geología<input id="frG" maxlength="60" value="' +
      esc(f.geol || '') +
      '" placeholder="Ej.: mineral, estéril, zona 5"></label><label class="f">Densidad (t/m³)<input type="number" id="frD" step="0.01" min="0" max="8" value="' +
      esc(num(f.dens) > 0 ? f.dens : '') +
      '" placeholder="la de la mina: ' +
      cfg().dens +
      '"></label><label class="f full">Sostenimiento indicado<input id="frS" maxlength="80" value="' +
      esc(f.sost || '') +
      '" placeholder="Ej.: pernos 2,1 m + malla + shotcrete 2&quot;"></label></div>' +
      '<div class="row" style="margin-top:12px"><button class="btn" type="submit">Guardar frente</button><button class="btn ghost" type="button" data-act="cancelFr">Cancelar</button>' +
      (ui.editFr !== 'new'
        ? ui.confirm === 'fr'
          ? '<span class="confirm" style="margin-left:auto"><button class="btn danger sm" type="button" data-act="delFr">Sí, borrar</button><button class="btn ghost sm" type="button" data-act="noConfirm">No</button></span>'
          : '<button class="btn ghost" type="button" data-act="askDelFr" style="margin-left:auto">Borrar</button>'
        : '') +
      '</div>';
  }
  function backupText() {
    var o = { app: 'structiar-mina', version: 2, exportado: new Date().toISOString(), config: cfg(), pro: pro() };
    COLL.forEach(function (c) {
      o[c] = arr(c);
    });
    return JSON.stringify(o);
  }
  async function restore(txt) {
    if (String(txt || '').length > 5e6) {
      toast('El respaldo es demasiado grande.');
      return;
    }
    var o;
    try {
      o = JSON.parse(txt);
      if (!o || !Array.isArray(o.frentes)) throw 0;
    } catch (e) {
      toast('Ese texto no es un respaldo de Structiar Mina. Copia el respaldo completo e inténtalo otra vez.');
      return;
    }
    if (MINA.mode === 'db') {
      var jobs = [];
      COLL.forEach(function (c) {
        (o[c] || []).forEach(function (x) {
          x = x && norm(c, x, x.id);
          if (x) jobs.push([c, x]);
        });
      });
      putCfg(o.config || {});
      if (o.pro) putPro(o.pro);
      toast('Restaurando ' + jobs.length + ' registros…');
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
    } else {
      D.config = o.config || null;
      D.pro = o.pro || null;
      COLL.forEach(function (c) {
        D[c] = {};
        (o[c] || []).forEach(function (x) {
          x = x && norm(c, x, x.id);
          if (x) D[c][x.id] = x;
        });
      });
      saveLocal();
    }
    ui.tF = null;
    MINA.vDraft = null;
    schedule(true);
    toast('Respaldo restaurado: ' + (o.frentes || []).length + ' frentes, ' + (o.disparos || []).length + ' disparos');
  }

  /* lo que usan otros archivos */
  Object.assign(MINA, {
    backupText: backupText,
    frForm: frForm,
    geoForm: geoForm,
    geoLeer: geoLeer,
    geoRes: geoRes,
    renderMina: renderMina,
    restore: restore
  });
})();
