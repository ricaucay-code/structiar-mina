/* Marco de la pantalla: menú, cabecera y navegación */
(function () {
  'use strict';
  var MINA = window.MINA;
  var $ = MINA.$,
    arr = MINA.arr,
    cfg = MINA.cfg,
    esc = MINA.esc,
    GRUPOS = MINA.GRUPOS,
    toast = MINA.toast,
    ui = MINA.ui,
    VIEWS = MINA.VIEWS,
    licBanner = MINA.licBanner,
    locked = MINA.locked,
    uso = MINA.uso,
    H = MINA.H,
    nowShift = MINA.nowShift,
    sHours = MINA.sHours,
    sLabel = MINA.sLabel;

  /* ================= marco ================= */
  function navHTML(lado) {
    return VIEWS.filter(function (v) {
      return v[0] !== 'gerencia';
    })
      .map(function (v) {
        var on = ui.view === v[0] || (v[0] === 'control' && ui.view === 'gerencia');
        return (
          (lado && GRUPOS[v[0]] ? '<h6>' + GRUPOS[v[0]] + '</h6>' : '') +
          (lado && v[0] === 'mina' ? '<h6>Configuración</h6>' : '') +
          '<a href="#' +
          v[0] +
          '" data-v="' +
          v[0] +
          '"' +
          (on ? ' class="on" aria-current="page"' : '') +
          '><svg viewBox="0 0 24 24" aria-hidden="true">' +
          v[2] +
          '</svg><span>' +
          v[1] +
          '</span></a>' +
          (v[0] === 'voladura'
            ? '<a class="hostedOnly" href="vent/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h8a2.500 2.500 0 1 1-2.500 2.500"/></svg><span>' +
              (lado ? 'Ventilación <i>beta</i>' : 'Ventil.') +
              '</span></a>'
            : '')
        );
      })
      .join('');
  }
  function setView(v) {
    if (
      !VIEWS.some(function (x) {
        return x[0] === v;
      })
    )
      v = 'control';
    if (ui.view !== v || MINA.ready) uso(v);
    ui.view = v;
    ui.confirm = null;
    document.querySelectorAll('section.view').forEach(function (s) {
      s.hidden = !MINA.ready || s.id !== 'v-' + v;
    });
    render(true);
    window.scrollTo(0, 0);
  }
  function render(full) {
    $('#sNav').innerHTML = navHTML(1);
    $('#bNav').innerHTML = navHTML();
    $('#loading').hidden = MINA.ready;
    document.querySelectorAll('section.view').forEach(function (s) {
      s.hidden = !MINA.ready || s.id !== 'v-' + ui.view;
    });
    document.body.classList.toggle('ro', !MINA.canWrite || locked());
    renderFrame();
    if (!MINA.ready) return;
    var v = ui.view;
    try {
      if (v === 'gerencia') MINA.renderGer();
      else if (v === 'control') MINA.renderControl();
      else if (v === 'pizarra') MINA.renderPz(full);
      else if (v === 'plan') MINA.renderPlan(full);
      else if (v === 'turno') MINA.renderTurno(full);
      else if (v === 'voladura') MINA.renderVol(full);
      else if (v === 'equipos') MINA.renderEq(full);
      else MINA.renderMina(full);
    } catch (e) {
      console.error(e);
      toast('Un registro dañado impidió mostrar esta sección. Avisa al administrador.');
    }
  }
  ['structiar-pend', 'online', 'offline'].forEach(function (ev) {
    window.addEventListener(ev, function () {
      if (MINA.ready)
        try {
          renderFrame();
        } catch (e) {}
    });
  });
  function renderFrame() {
    var c = cfg(),
      n = nowShift(),
      p = Math.min(100, (n.horas / H()) * 100);
    var chip =
      esc(sLabel(n.idx)) +
      ' · h ' +
      Math.min(H(), Math.floor(n.horas) + 1) +
      '/' +
      H() +
      '<i style="--p:' +
      p.toFixed(0) +
      '%"></i>';
    $('#mChip').innerHTML = chip;
    $('#mMina').textContent = c.nombre;
    $('#sMina').innerHTML = esc(c.nombre) + '<small>' + esc(sLabel(n.idx)) + ' · ' + sHours(n.idx) + '</small>';
    var s = $('#sSync');
    /* estado de la conexión, visible también en el celular: registros guardados en el equipo que aún no llegan a la base */
    var pend = MINA.mode === 'db' && window.__structiarPend ? window.__structiarPend() : 0,
      sinRed = MINA.offline || !navigator.onLine,
      nb = $('#netBar'),
      pl = pend === 1 ? '1 registro' : pend + ' registros';
    if (nb) {
      var nt =
        MINA.mode !== 'db'
          ? ''
          : sinRed
            ? '<span><b>Sin señal.</b> ' +
              (pend
                ? pl +
                  ' guardado' +
                  (pend > 1 ? 's' : '') +
                  ' en este equipo; se envía' +
                  (pend > 1 ? 'n' : '') +
                  ' solo' +
                  (pend > 1 ? 's' : '') +
                  ' al volver la conexión. No cierres sesión.'
                : 'Puedes seguir registrando: se guarda en este equipo y se envía al volver la conexión.') +
              '</span>'
            : pend
              ? '<span><b>Enviando ' + pl + '…</b> No cierres sesión hasta que termine.</span>'
              : '';
      nb.hidden = !nt;
      nb.className = 'netbar' + (!sinRed && pend ? ' send' : '');
      if (nb.innerHTML !== nt) nb.innerHTML = nt;
    }
    if (MINA.mode === 'db') {
      s.className = 'sync ' + (sinRed || pend ? 'off' : 'live');
      s.textContent = sinRed
        ? 'Sin conexión' + (pend ? ' · ' + pl + ' por enviar' : ': mostrando lo último guardado')
        : pend
          ? 'Enviando ' + pl + '…'
          : 'Compartido en tiempo real';
    } else if (MINA.mode === 'local') {
      s.className = 'sync off';
      s.textContent = 'Solo en este equipo';
    } else {
      s.className = 'sync';
      s.textContent = 'Conectando…';
    }
    var w = $('#sWho');
    if (MINA.meProf) {
      w.innerHTML = '<img alt="" src="' + esc(MINA.meProf.avatarUrl) + '"><span></span>';
      w.querySelector('span').textContent =
        (MINA.meProf.name || 'Tú') +
        (MINA.canAdmin ? ' · Administrador' : MINA.canWrite ? ' · Colaborador' : ' · Lector');
    } else w.textContent = '';
    var b = '';
    if (MINA.ready && cfg().demo)
      b =
        '<div class="banner"><span><b>Datos de ejemplo.</b> Así se ve una mina con una semana de trabajo.' +
        (MINA.mode === 'db' ? ' Todos los que abren esta página los ven.' : '') +
        '</span>' +
        (MINA.mode !== 'db' || MINA.canAdmin
          ? ui.confirm === 'demo'
            ? '<span class="confirm"><span>¿Borrar el ejemplo?</span><button class="btn danger sm" data-act="doClearDemo">Sí, borrar</button><button class="btn ghost sm" data-act="noConfirm">No</button></span>'
            : '<button class="btn sm" data-act="askClearDemo">Empezar con mi mina</button>'
          : '') +
        '</div>';
    else if (MINA.ready && MINA.mode === 'db' && !arr('frentes').length && !arr('disparos').length)
      b =
        '<div class="banner"><span><b>Mina nueva.</b> Agrega tus frentes y equipos en Mina' +
        (MINA.canAdmin && !window.__mina ? ', o carga una semana de ejemplo para ver cómo funciona' : '') +
        '.</span><a class="btn sm" href="#mina">Configurar mina</a>' +
        (MINA.canAdmin && !window.__mina
          ? '<button class="btn ghost sm" data-act="loadDemo">Cargar ejemplo</button>'
          : '') +
        '</div>';
    if (MINA.ready && MINA.mode === 'local' && window.__noteLocal)
      b += '<div class="banner warn"><span>' + esc(window.__noteLocal) + '</span></div>';
    if (MINA.ready && MINA.offline && MINA.mode === 'db')
      b +=
        '<div class="banner warn"><span>No hay conexión con la base. Lo que registres se guarda y se envía al volver la señal.</span></div>';
    b = licBanner() + b;
    $('#banner').innerHTML = b;
  }

  /* lo que usan otros archivos */
  Object.assign(MINA, { render: render, setView: setView });
})();
