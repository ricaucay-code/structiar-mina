/* Per&Vol: ajustes */
(function () {
  'use strict';
  var MINA = window.MINA;
  var $ = MINA.$,
    esc = MINA.esc,
    num = MINA.num,
    eqp = MINA.eqp,
    EQP = MINA.EQP,
    paseLimpio = MINA.paseLimpio,
    pro = MINA.pro,
    PRO_DEF = MINA.PRO_DEF,
    ROCA = MINA.ROCA;

  /* ---- Ajustes ---- */
  function ajRangos(P) {
    var q = eqp(P),
      w = [];
    if (P.broca < q.broca[0] || P.broca > q.broca[1])
      w.push('broca de ' + P.broca + ' mm (usual ' + q.broca[0] + '–' + q.broca[1] + ' mm)');
    if (P.rim < q.rim[0] || P.rim > q.rim[1])
      w.push('alivio de ' + P.rim + ' mm (usual ' + q.rim[0] + '–' + q.rim[1] + ' mm)');
    return w.length
      ? '<b style="color:var(--warn,#c80)">Revisa: ' +
          w.join(' y ') +
          ' no es lo habitual con ' +
          q.n.toLowerCase() +
          '.</b> '
      : '';
  }
  function ajLeer() {
    var std = {};
    ROCA.forEach(function (r) {
      std[r[0]] = $('#pStd' + r[0]).value.trim() || PRO_DEF.std[r[0]];
    });
    var eq = $('#pEq') ? $('#pEq').value : 'manual',
      bs = EQP[eq].barras,
      b = +$('#pBarra').value;
    if (bs.indexOf(b) < 0) b = eq === 'jumbo' ? 12 : 6;
    return {
      eq: eq,
      barra: b,
      broca: num($('#pBroca').value) || 38,
      rim: num($('#pRim').value) || 64,
      nAliv: Math.max(1, Math.round(num($('#pNal').value)) || 1),
      exp: $('#pExp') ? $('#pExp').value : 'emul-cart',
      qlin: pro().qlin,
      cart: pro().cart,
      tolN: num($('#pTolN').value) || 5,
      tolL: num($('#pTolL').value) || 95,
      tolEff: num($('#pTolEff').value) || 90,
      tolOB: num($('#pTolOB').value) || 10,
      tolOB2: num($('#pTolOB2').value) || 15,
      tolFC: num($('#pTolFC').value) || 15,
      metaConf: Math.min(100, Math.max(1, num($('#pMetaConf').value) || 85)),
      std: std,
      pase: paseLimpio(
        (function () {
          var o = {};
          ROCA.forEach(function (r) {
            var i = $('#pPase' + r[0]);
            if (i) o[r[0]] = i.value;
          });
          return o;
        })()
      )
    };
  }
  function renderAj(full) {
    if (!full && $('#proForm').innerHTML) return;
    var P = pro(),
      dis = !(MINA.canAdmin || MINA.mode !== 'db');
    function n(id, l, v, st, mn) {
      return (
        '<label class="f">' +
        l +
        '<input type="number" id="' +
        id +
        '" step="' +
        st +
        '" min="' +
        (mn || 0) +
        '" value="' +
        esc(v) +
        '"' +
        (dis ? ' disabled' : '') +
        '></label>'
      );
    }
    $('#proForm').innerHTML =
      '<div class="ph"><h3>Equipo y explosivo</h3>' +
      (dis ? '<small>Solo un administrador puede cambiar estos datos</small>' : '') +
      '</div><div class="fields">' +
      '<label class="f">Equipo de perforación<select id="pEq"' +
      (dis ? ' disabled' : '') +
      '>' +
      Object.keys(EQP)
        .map(function (k) {
          return '<option value="' + k + '"' + (k === P.eq ? ' selected' : '') + '>' + EQP[k].n + '</option>';
        })
        .join('') +
      '</select></label>' +
      '<label class="f">Barra estándar<select id="pBarra"' +
      (dis ? ' disabled' : '') +
      '>' +
      eqp(P)
        .barras.map(function (b) {
          return '<option value="' + b + '"' + (b === +P.barra ? ' selected' : '') + '>' + b + ' pies</option>';
        })
        .join('') +
      '</select></label>' +
      n('pBroca', 'Diámetro de broca (mm)', P.broca, 1, 20) +
      n('pRim', 'Diámetro del alivio (mm)', P.rim, 1, 20) +
      n('pNal', 'Taladros de alivio', P.nAliv, 1, 1) +
      '<label class="f">Explosivo de columna<select id="pExp"' +
      (dis ? ' disabled' : '') +
      '>' +
      (window.SVE ? SVE.CATALOGO : [])
        .map(function (x) {
          return (
            '<option value="' +
            x.id +
            '"' +
            (x.id === (P.exp || 'emul-cart') ? ' selected' : '') +
            '>' +
            esc(x.nombre) +
            '</option>'
          );
        })
        .join('') +
      '</select></label>' +
      '</div>' +
      '<p class="note" style="margin:8px 0 0">' +
      ajRangos(P) +
      'El Diseño calcula burden, espaciamiento y carga con el motor de Per&Vol según la roca y este explosivo.' +
      (dis ? '' : ' Los cambios se guardan solos.') +
      '</p>' +
      '<div class="ph" style="margin-top:18px"><h3>Tolerancias de QAQC</h3></div><div class="fields">' +
      n('pTolN', 'Taladros ± (%)', P.tolN, 1) +
      n('pTolL', 'Longitud mínima (%)', P.tolL, 1) +
      n('pTolEff', 'Eficiencia mínima (%)', P.tolEff, 1) +
      n('pTolOB', 'Sobrerotura máxima (%)', P.tolOB, 1) +
      n('pTolOB2', 'Sobrerotura crítica (%)', P.tolOB2, 1) +
      n('pTolFC', 'Factor de carga ± (%)', P.tolFC, 1) +
      n('pMetaConf', 'Meta de conformidad semanal (%)', P.metaConf, 1) +
      '</div>' +
      '<div class="ph" style="margin-top:18px"><h3>Avance máximo por disparo (pase)</h3><small>por clase de roca · m</small></div><div class="fields">' +
      ROCA.map(function (r) {
        var ref = window.SVE && SVE.PASE ? SVE.PASE[r[0]] : null;
        return (
          '<label class="f">Clase ' +
          r[0] +
          ' · ' +
          r[1] +
          '<input type="number" id="pPase' +
          r[0] +
          '" step="0.1" min="0.5" max="8" inputmode="decimal" value="' +
          (P.pase[r[0]] != null ? esc(P.pase[r[0]]) : '') +
          '" placeholder="' +
          (ref ? 'ref. ' + String(ref).replace('.', ',') : 'sin límite') +
          '"' +
          (dis ? ' disabled' : '') +
          '></label>'
        );
      }).join('') +
      '</div>' +
      '<p class="note" style="margin:8px 0 0">Si el avance esperado supera este valor, el motor acorta la perforación (en Diseño y en el diseño avanzado). Vacío = referencia de autosoporte (Bieniawski): ' +
      (window.SVE && SVE.PASE
        ? Object.keys(SVE.PASE)
            .map(function (k) {
              return 'clase ' + k + ' ' + String(SVE.PASE[k]).replace('.', ',') + ' m';
            })
            .join(', ')
        : '') +
      '; las demás clases sin límite. Valores válidos de 0,5 a 8 m.</p>' +
      '<div class="ph" style="margin-top:18px"><h3>Estándar de sostenimiento</h3><small>lo que manda la mina para cada clase de roca</small></div><div class="stack" style="gap:8px">' +
      ROCA.map(function (r) {
        return (
          '<label class="f">Clase ' +
          r[0] +
          ' · ' +
          r[1] +
          '<input id="pStd' +
          r[0] +
          '" value="' +
          esc(P.std[r[0]]) +
          '"' +
          (dis ? ' disabled' : '') +
          '></label>'
        );
      }).join('') +
      '</div>' +
      (dis
        ? ''
        : '<div class="row" style="margin-top:16px"><button class="btn" type="submit">Guardar ajustes</button></div>');
  }

  /* lo que usan otros archivos */
  Object.assign(MINA, { ajLeer: ajLeer, ajRangos: ajRangos, renderAj: renderAj });
})();
