/* Gestión: equipos y paradas */
(function () {
  'use strict';
  var MINA = window.MINA;
  var $ = MINA.$,
    ago = MINA.ago,
    arr = MINA.arr,
    CAUSAEQ = MINA.CAUSAEQ,
    D = MINA.D,
    esc = MINA.esc,
    f0 = MINA.f0,
    f1 = MINA.f1,
    frName = MINA.frName,
    frOpts = MINA.frOpts,
    num = MINA.num,
    opts = MINA.opts,
    TIPOEQ = MINA.TIPOEQ,
    ui = MINA.ui,
    z = MINA.z,
    availability = MINA.availability,
    avg = MINA.avg,
    downHours = MINA.downHours,
    eqKpi = MINA.eqKpi,
    esOper = MINA.esOper,
    esProg = MINA.esProg,
    EST = MINA.EST,
    nowShift = MINA.nowShift,
    mantTxt = MINA.mantTxt;

  /* ================= EQUIPOS ================= */
  function eqMant(e) {
    var m = FOCOS.mant(e, nowShift().fecha),
      r = FOCOS.repite(arr('paradas'), e.id, Date.now(), function (p) {
        return esOper(p) || esProg(p);
      }),
      h = '';
    if (ui.horFor === e.id)
      return (
        '<span class="confirm"><input id="horVal" type="text" inputmode="decimal" maxlength="9" style="width:110px" aria-label="Lectura del horómetro" placeholder="' +
        f0(num(e.hor)) +
        ' h"><button class="btn sm" type="button" data-act="horOk" data-id="' +
        esc(e.id) +
        '">Guardar</button><button class="btn ghost sm" type="button" data-act="noConfirm">Cancelar</button></span>'
      );
    if (m)
      h =
        '<span class="pill ' +
        m.niv +
        '" style="white-space:normal">' +
        mantTxt(m) +
        '</span><br><small class="mute">' +
        f0(num(e.hor)) +
        ' h' +
        (m.edad > 0 ? ', leído hace ' + m.edad + ' día' + (m.edad > 1 ? 's' : '') : '') +
        '</small> <button class="btn ghost sm w" type="button" data-act="horAsk" data-id="' +
        esc(e.id) +
        '">Horómetro</button>';
    else h = '<span class="mute">Sin plan</span>';
    return (
      h +
      r
        .map(function (c) {
          return (
            '<br><small style="color:var(--bad)">Se repite: ' +
            esc(c.causa.toLowerCase()) +
            ' ×' +
            c.n +
            ' en 30 días (' +
            f0(c.h) +
            ' h)</small>'
          );
        })
        .join('')
    );
  }
  function renderEq(full) {
    var eqs = arr('equipos').sort(function (a, b) {
        return a.nombre.localeCompare(b.nombre);
      }),
      op = 0,
      rep = 0,
      av = [];
    eqs.forEach(function (e) {
      if (e.estado === 'op') op++;
      if (e.estado === 'rep') rep++;
      av.push(availability(e.id));
    });
    var since = Date.now() - 7 * 86400000,
      pars = arr('paradas').filter(function (p) {
        return new Date(p.inicio).getTime() >= since;
      }),
      hrs = 0;
    eqs.forEach(function (e) {
      hrs += downHours(e.id, since, Date.now());
    });
    var ma = av.length ? avg(av) : null;
    $('#eKpis').innerHTML =
      '<div class="kpi ' +
      (rep ? 'bad' : 'ok') +
      '"><div class="l">Operativos</div><div class="v">' +
      op +
      '<small>de ' +
      eqs.length +
      '</small></div><div class="s">' +
      rep +
      ' parado' +
      (rep === 1 ? '' : 's') +
      '</div></div>' +
      '<div class="kpi ' +
      (ma == null ? '' : ma >= 0.9 ? 'ok' : ma >= 0.75 ? 'warn' : 'bad') +
      '"><div class="l">Disponibilidad media</div><div class="v">' +
      (ma == null ? '–' : f0(ma * 100)) +
      '<small>%</small></div><div class="s">Últimos 7 días</div></div>' +
      '<div class="kpi"><div class="l">Horas en mantenimiento</div><div class="v">' +
      f1(hrs) +
      '<small>h</small></div><div class="s">' +
      (function () {
        var ab = arr('paradas').filter(function (p) {
          return !p.fin;
        }).length;
        return (
          (pars.length
            ? pars.length +
              ' parada' +
              (pars.length > 1 ? 's' : '') +
              ' nueva' +
              (pars.length > 1 ? 's' : '') +
              ' en 7 días'
            : 'Sin paradas nuevas en 7 días') + (ab ? ' · ' + ab + ' abierta' + (ab > 1 ? 's' : '') : '')
        );
      })() +
      '</div></div>' +
      (function () {
        var ks = eqs.map(function (e) {
            return eqKpi(e.id);
          }),
          ut = ks.length
            ? avg(
                ks.map(function (k) {
                  return k.UT;
                })
              )
            : null;
        return (
          '<div class="kpi ' +
          (ut == null ? '' : ut >= 0.8 ? 'ok' : ut >= 0.6 ? 'warn' : 'bad') +
          '"><div class="l">Utilización media</div><div class="v">' +
          (ut == null ? '–' : f0(ut * 100)) +
          '<small>%</small></div><div class="s">horas operando ÷ horas disponibles</div></div>'
        );
      })();
    $('#eqTbl').innerHTML =
      '<thead><tr><th>Equipo</th><th>Estado</th><th>Frente</th><th>Disponibilidad 7 d</th><th class="n">Utilización</th><th class="n">MTBF / MTTR</th><th>Mantenimiento</th><th class="w">Acción</th></tr></thead><tbody>' +
      (eqs.length
        ? eqs
            .map(function (e) {
              var es = EST[e.estado] || EST.op,
                K = eqKpi(e.id),
                a = K.DF,
                open = arr('paradas').filter(function (p) {
                  return p.equipo === e.id && !p.fin;
                })[0];
              var act;
              if (ui.parFor === e.id)
                act =
                  '<span class="confirm"><select id="parCausa" style="min-width:170px">' +
                  CAUSAEQ.map(function (x) {
                    return '<option>' + x + '</option>';
                  }).join('') +
                  '</select><button class="btn danger sm" data-act="doStop" data-id="' +
                  esc(e.id) +
                  '">Reportar</button><button class="btn ghost sm" data-act="noConfirm">Cancelar</button></span>';
              else if (e.estado === 'rep')
                act = '<button class="btn sm" data-act="eqUp" data-id="' + esc(e.id) + '">Volvió a operar</button>';
              else
                act =
                  '<button class="btn ghost sm" data-act="askStop" data-id="' +
                  esc(e.id) +
                  '">Reportar parada</button>' +
                  (e.estado === 'op'
                    ? ' <button class="btn ghost sm" data-act="eqStd" data-id="' + esc(e.id) + '">En espera</button>'
                    : ' <button class="btn ghost sm" data-act="eqUp" data-id="' + esc(e.id) + '">Operativo</button>');
              return (
                '<tr><td><b>' +
                esc(e.nombre) +
                '</b><br><small class="mute">' +
                esc(e.tipo) +
                '</small></td><td data-l="Estado"><span class="pill ' +
                es[1] +
                '">' +
                es[0] +
                '</span>' +
                (open
                  ? '<br><small class="mute">' +
                    esc(open.causa) +
                    ' · ' +
                    ago(new Date(open.inicio).getTime()) +
                    '</small>'
                  : '') +
                '</td><td data-l="Frente">' +
                esc(e.frente ? frName(e.frente) : '—') +
                '</td><td data-l="Disponibilidad 7 d" style="min-width:150px"><div class="hb"><span class="v">' +
                f0(a * 100) +
                ' %</span><span></span><div class="track"><i class="' +
                (a >= 0.9 ? 'ok' : a >= 0.75 ? 'warn' : 'bad') +
                '" style="width:' +
                (a * 100).toFixed(1) +
                '%"></i></div></div><small class="mute">' +
                f1(K.HM) +
                ' h en mantenimiento</small></td><td class="n" data-l="Utilización">' +
                f0(K.UT * 100) +
                ' %<br><small class="mute">' +
                f1(K.HE) +
                ' h en espera</small></td><td class="n" data-l="MTBF / MTTR">' +
                (K.nF
                  ? f0(K.MTBF) +
                    ' h / ' +
                    f1(K.MTTR) +
                    ' h<br><small class="mute">' +
                    K.nF +
                    ' falla' +
                    (K.nF > 1 ? 's' : '') +
                    (K.HP > 0.05 ? ' · ' + f1(K.HP) + ' h prog.' : '') +
                    '</small>'
                  : '<span class="mute">sin fallas' +
                    (K.HP > 0.05 ? '<br><small>' + f1(K.HP) + ' h de mant. programado</small>' : '') +
                    '</span>') +
                '</td><td data-l="Mantenimiento">' +
                eqMant(e) +
                '</td><td class="w">' +
                act +
                ' <button class="btn ghost sm" data-act="editEq" data-id="' +
                esc(e.id) +
                '">Editar</button></td></tr>'
              );
            })
            .join('')
        : '<tr><td colspan="8" class="mute">Agrega tus equipos: perforadoras, compresora, winche, bomba, locomotora…</td></tr>') +
      '</tbody>';
    var pl = arr('paradas')
      .sort(function (a, b) {
        return new Date(b.inicio) - new Date(a.inicio);
      })
      .slice(0, 15);
    $('#parTbl').innerHTML =
      '<thead><tr><th>Equipo</th><th>Causa</th><th>Inicio</th><th class="n">Duración</th></tr></thead><tbody>' +
      (pl.length
        ? pl
            .map(function (p) {
              var e = D.equipos[p.equipo],
                a = new Date(p.inicio),
                b = p.fin ? new Date(p.fin) : null,
                h = ((b || new Date()) - a) / 3600000;
              return (
                '<tr><td>' +
                esc(e ? e.nombre : 'Equipo borrado') +
                '</td><td>' +
                esc(p.causa) +
                '</td><td>' +
                a.toLocaleDateString('es-EC', { day: 'numeric', month: 'short' }) +
                ' ' +
                z(a.getHours()) +
                ':' +
                z(a.getMinutes()) +
                '</td><td class="n">' +
                f1(h) +
                ' h' +
                (b ? '' : ' <span class="pill bad">abierta</span>') +
                '</td></tr>'
              );
            })
            .join('')
        : '<tr><td colspan="4" class="mute">Sin paradas registradas.</td></tr>') +
      '</tbody>';
    if (full) eqForm();
  }
  function eqForm() {
    var fm = $('#eqForm');
    if (ui.editEq === null) {
      fm.hidden = true;
      fm.innerHTML = '';
      return;
    }
    var e = ui.editEq === 'new' ? { nombre: '', tipo: TIPOEQ[0], frente: '', estado: 'op' } : D.equipos[ui.editEq];
    if (!e) {
      ui.editEq = null;
      fm.hidden = true;
      return;
    }
    fm.hidden = false;
    fm.innerHTML =
      '<div class="ph"><h3>' +
      (ui.editEq === 'new' ? 'Nuevo equipo' : 'Editar equipo') +
      '</h3></div><div class="fields"><label class="f">Nombre o código<input id="eN" required value="' +
      esc(e.nombre) +
      '" placeholder="Ej.: Perforadora JL-03"></label><label class="f">Tipo<select id="eT">' +
      opts(TIPOEQ, e.tipo) +
      '</select></label><label class="f">Frente asignado<select id="eF">' +
      frOpts(e.frente, 'Sin frente fijo') +
      '</select></label>' +
      [
        ['eHor', 'Horómetro hoy (h)', e.hor],
        ['ePmH', 'Mantenimiento cada (h)', e.pmH],
        ['ePmU', 'Horómetro del último mantenimiento (h)', e.pmU]
      ]
        .map(function (q) {
          return (
            '<label class="f">' +
            q[1] +
            '<input id="' +
            q[0] +
            '" type="text" inputmode="decimal" maxlength="9" placeholder="Opcional" value="' +
            (q[2] == null ? '' : String(q[2]).replace('.', ',')) +
            '"></label>'
          );
        })
        .join('') +
      '</div>' +
      '<div class="row" style="margin-top:14px"><button class="btn" type="submit">Guardar equipo</button><button class="btn ghost" type="button" data-act="cancelEq">Cancelar</button>' +
      (ui.editEq !== 'new'
        ? ui.confirm === 'eq'
          ? '<span class="confirm" style="margin-left:auto"><button class="btn danger sm" type="button" data-act="delEq">Sí, borrar</button><button class="btn ghost sm" type="button" data-act="noConfirm">No</button></span>'
          : '<button class="btn ghost" type="button" data-act="askDelEq" style="margin-left:auto">Borrar</button>'
        : '') +
      '</div>';
  }

  /* lo que usan otros archivos */
  Object.assign(MINA, { eqForm: eqForm, renderEq: renderEq });
})();
