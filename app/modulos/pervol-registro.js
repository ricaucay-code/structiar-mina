/* Per&Vol: registro del disparo y polvorín */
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
    frName = MINA.frName,
    frOpts = MINA.frOpts,
    num = MINA.num,
    toast = MINA.toast,
    ui = MINA.ui,
    uid = MINA.uid,
    ymd = MINA.ymd,
    put = MINA.put,
    putCfg = MINA.putCfg,
    calc = MINA.calc,
    effClass = MINA.effClass,
    effWord = MINA.effWord,
    nowShift = MINA.nowShift,
    sNames = MINA.sNames,
    tGet = MINA.tGet;

  /* ================= VOLADURA ================= */
  function vDefault() {
    var n = nowShift(),
      f =
        arr('frentes').filter(function (x) {
          return x.activo;
        })[0] ||
        arr('frentes')[0] ||
        {};
    return {
      fecha: n.fecha,
      turno: n.idx,
      frente: f.id || '',
      barra: 6,
      perf: 1.7,
      tal: 26,
      talc: 26,
      kg: '',
      avance: '',
      ancho: f.ancho || 2,
      alto: f.alto || 2,
      nota: ''
    };
  }
  /* ---------- polvorín: saldo = conteo físico + ingresos − consumo de los disparos desde la fecha del conteo ---------- */
  var POL_PROD = ['Dinamita', 'Emulsión', 'ANFO', 'Otro'];
  function polvorin(conteo, ingresos, disparos, hoy, ventana) {
    var c =
        conteo && isFinite(+conteo.kg) && /^\d{4}-\d{2}-\d{2}$/.test(conteo.fecha || '')
          ? { kg: Math.max(0, +conteo.kg), fecha: conteo.fecha }
          : null,
      desde = c ? c.fecha : ventana,
      d7 = addDays(hoy, -6);
    var ing = 0,
      cons = 0,
      cons7 = 0,
      av7 = 0,
      vol7 = 0,
      n7 = 0;
    /* el conteo físico se toma al cierre de su día: ingresos y disparos de ese día ya están dentro del conteo */
    function en(f) {
      return (c ? f > desde : f >= desde) && f <= hoy;
    }
    ingresos.forEach(function (x) {
      if (en(x.fecha)) ing += x.kg;
    });
    disparos.forEach(function (d) {
      var kg = num(d.kg);
      if (!(kg > 0)) return;
      if (en(d.fecha)) cons += kg;
      if (d.fecha >= d7 && d.fecha <= hoy) {
        var k = calc(d);
        cons7 += kg;
        av7 += num(d.avance);
        vol7 += k.vol;
        n7++;
      }
    });
    var saldo = (c ? c.kg : 0) + ing - cons,
      dia = cons7 / 7;
    return {
      conteo: c,
      desde: desde,
      ing: ing,
      cons: cons,
      saldo: saldo,
      cons7: cons7,
      n7: n7,
      kgm7: av7 > 0 ? cons7 / av7 : null,
      fc7: vol7 > 0 ? cons7 / vol7 : null,
      dias: dia > 0 && saldo > 0 ? saldo / dia : null,
      viejo: !!c && c.fecha < ventana,
      neg: !!c && saldo < -0.05,
      sinBase: !c && saldo < 0
    };
  }
  function polIngresos() {
    var r = [];
    arr('turnos').forEach(function (t) {
      (t.ing || []).forEach(function (x) {
        r.push(Object.assign({ fecha: t.fecha, i: t.i, tid: t.id }, x));
      });
    });
    return r.sort(function (a, b) {
      return (b.fecha + (b.ts || 0)).localeCompare(a.fecha + (a.ts || 0));
    });
  }
  function renderPol(full) {
    var hoy = ymd(new Date()),
      ven = addDays(hoy, -60),
      P = polvorin(cfg().polv, polIngresos(), arr('disparos'), hoy, ven);
    function kp(l, v, u, s, cl) {
      return (
        '<div class="kpi ' +
        (cl || '') +
        '"><div class="l">' +
        l +
        '</div><div class="v">' +
        v +
        '<small>' +
        u +
        '</small></div><div class="s">' +
        s +
        '</div></div>'
      );
    }
    $('#polKpis').innerHTML =
      kp(
        'Saldo estimado',
        (P.conteo || P.ing) && !P.sinBase ? f1(P.saldo) : '–',
        'kg',
        P.conteo
          ? 'desde el conteo al cierre del ' + fDate(P.conteo.fecha)
          : P.sinBase
            ? 'consumo mayor que ingresos: haz un conteo físico'
            : 'sin conteo físico',
        P.neg ? 'bad' : P.dias != null && P.dias < 3 ? 'warn' : ''
      ) +
      kp('Consumo 7 días', f1(P.cons7), 'kg', P.n7 + ' disparo(s)') +
      kp('Explosivo por metro', P.kgm7 != null ? f1(P.kgm7) : '–', 'kg/m', 'últimos 7 días') +
      kp(
        'Alcanza para',
        P.dias != null ? f0(P.dias) : '–',
        'días',
        P.dias != null ? 'al ritmo de la última semana' : 'registra conteo y disparos',
        P.dias != null && P.dias < 3 ? 'warn' : ''
      );
    if (full || !$('#polForm').innerHTML) {
      var adm = MINA.canAdmin,
        c = P.conteo;
      $('#polForm').innerHTML =
        '<div class="ph"><h3>Ingreso al polvorín</h3></div>' +
        (MINA.canWrite
          ? '<div class="fields">' +
            '<label class="f">Fecha<input type="date" id="pgF" value="' +
            hoy +
            '"></label>' +
            '<label class="f">Producto<select id="pgP">' +
            POL_PROD.map(function (p) {
              return '<option>' + p + '</option>';
            }).join('') +
            '</select></label>' +
            '<label class="f">Cantidad (kg)<input type="number" id="pgK" step="0.1" min="0" placeholder="0"></label>' +
            '<label class="f">Guía o remisión<input id="pgG" maxlength="60" placeholder="N.º de guía"></label></div>' +
            '<div class="row" style="margin-top:12px"><button class="btn" type="button" data-act="polIng">Registrar ingreso</button></div>'
          : '<p class="note">Tu acceso es de solo lectura.</p>') +
        '<div class="ph" style="margin-top:18px"><h3>Conteo físico</h3><small>cuenta lo que hay en el polvorín al cierre del día y anótalo: el saldo parte de aquí y descuenta desde el día siguiente</small></div>' +
        (adm
          ? '<div class="fields"><label class="f">Fecha del conteo<input type="date" id="pcF" value="' +
            esc(c ? c.fecha : hoy) +
            '"></label><label class="f">Total en polvorín (kg)<input type="number" id="pcK" step="0.1" min="0" value="' +
            (c ? esc(c.kg) : '') +
            '"></label></div>' +
            '<div class="row" style="margin-top:12px"><button class="btn ghost" type="button" data-act="polConteo">Guardar conteo</button></div>'
          : '<p class="note">' +
            (c ? 'Último conteo: ' + f1(c.kg) + ' kg el ' + fDate(c.fecha) + '.' : 'Aún no hay conteo.') +
            ' Lo registra el administrador de la mina.</p>');
    }
    var al = [];
    if (!P.conteo)
      al.push(
        'Haz un conteo físico del polvorín y anótalo: sin él, el saldo solo suma ingresos menos consumo de los últimos 60 días.'
      );
    if (P.viejo) al.push('El último conteo tiene más de 60 días. Haz uno nuevo para que el saldo sea confiable.');
    if (P.neg) al.push('El saldo dio negativo: falta registrar un ingreso o hay un disparo con kilos mal anotados.');
    if (P.dias != null && P.dias < 3)
      al.push('Quedan menos de 3 días de explosivo al ritmo actual. Programa el pedido.');
    var ls = polIngresos().slice(0, 12);
    $('#polList').innerHTML =
      '<div class="ph"><h3>Movimientos</h3><small>ingresos ' +
      f1(P.ing) +
      ' kg · consumo ' +
      f1(P.cons) +
      ' kg desde ' +
      fDate(P.desde) +
      '</small></div>' +
      (al.length
        ? '<div class="advice warn"><ul>' +
          al
            .map(function (t) {
              return '<li>' + t + '</li>';
            })
            .join('') +
          '</ul></div>'
        : '') +
      '<div class="tbl"><table><thead><tr><th>Fecha</th><th>Producto</th><th class="n">kg</th><th>Guía</th><th class="w"></th></tr></thead><tbody>' +
      (ls.length
        ? ls
            .map(function (x) {
              return (
                '<tr><td>' +
                fDate(x.fecha) +
                '</td><td>' +
                esc(x.prod) +
                '</td><td class="n">' +
                f1(x.kg) +
                '</td><td>' +
                esc(x.guia || '—') +
                '</td><td class="w">' +
                (MINA.canWrite
                  ? '<button class="btn ghost sm" type="button" data-act="polDel" data-id="' +
                    esc(x.tid + '|' + x.id) +
                    '" aria-label="Borrar ingreso">✕</button>'
                  : '') +
                '</td></tr>'
              );
            })
            .join('')
        : '<tr><td colspan="5" class="mute">Aún no hay ingresos registrados.</td></tr>') +
      '</tbody></table></div><p class="note" style="margin:10px 0 0">El consumo sale de los kilos de explosivo de cada disparo registrado.</p>';
  }
  function polIng() {
    var f = $('#pgF').value,
      k = num($('#pgK').value),
      p = $('#pgP').value,
      g = $('#pgG').value.trim().slice(0, 60);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) {
      toast('Elige la fecha');
      return;
    }
    if (!(k > 0)) {
      toast('Escribe los kilos que ingresaron');
      $('#pgK').focus();
      return;
    }
    if (k > 100000) {
      toast('Revisa la cantidad');
      return;
    }
    var i = nowShift().fecha === f ? nowShift().idx : 0,
      t = Object.assign({}, tGet(f, i));
    t.ing = (t.ing || []).concat([
      { id: uid(), kg: k, prod: POL_PROD.indexOf(p) >= 0 ? p : 'Otro', guia: g, ts: Date.now() }
    ]);
    put('turnos', t);
    $('#pgK').value = '';
    $('#pgG').value = '';
    toast('Ingreso de ' + f1(k) + ' kg registrado');
    renderPol(false);
  }
  function polConteo() {
    var f = $('#pcF').value,
      k = $('#pcK').value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) {
      toast('Elige la fecha del conteo');
      return;
    }
    if (k === '' || !(num(k) >= 0)) {
      toast('Escribe el total contado');
      return;
    }
    putCfg({ polv: { kg: num(k), fecha: f } });
    toast('Conteo guardado');
    renderPol(true);
  }
  function polDel(v) {
    var p = String(v).split('|'),
      t = D.turnos[p[0]];
    if (!t || !confirm('¿Borrar este ingreso?')) return;
    var n = Object.assign({}, t);
    n.ing = (t.ing || []).filter(function (x) {
      return x.id !== p[1];
    });
    put('turnos', n);
    renderPol(false);
  }
  function renderReg(full) {
    if (!MINA.vDraft || (MINA.vDraft.frente && !D.frentes[MINA.vDraft.frente])) MINA.vDraft = vDefault();
    if (full || !$('#volForm').innerHTML) volForm();
    renderVolRes();
    renderVolTbl();
  }
  function volForm() {
    var d = MINA.vDraft,
      fa = $('#volForm');
    if (!arr('frentes').length) {
      fa.innerHTML = '<div class="empty">Primero agrega un frente en <a href="#mina">Mina</a>.</div>';
      return;
    }
    fa.innerHTML =
      '<div class="ph"><h3>Nuevo disparo</h3></div><div class="fields">' +
      '<label class="f full">Frente<select id="vFr">' +
      frOpts(d.frente) +
      '</select></label>' +
      '<label class="f">Fecha<input type="date" id="vFecha" value="' +
      esc(d.fecha) +
      '"></label><label class="f">Turno<select id="vTurno">' +
      sNames()
        .map(function (nm, i) {
          return '<option value="' + i + '"' + (i === +d.turno ? ' selected' : '') + '>' + nm + '</option>';
        })
        .join('') +
      '</select></label>' +
      '<label class="f">Barra<select id="vBarra">' +
      [4, 5, 6, 8, 10, 12, 14, 16]
        .map(function (b) {
          return (
            '<option value="' +
            b +
            '"' +
            (b === +d.barra ? ' selected' : '') +
            '>' +
            b +
            ' pies · ' +
            f2(b * 0.3048) +
            ' m</option>'
          );
        })
        .join('') +
      '</select></label>' +
      '<label class="f">Largo perforado (m)<input type="number" id="vPerf" step="0.01" min="0" value="' +
      esc(d.perf) +
      '"></label>' +
      '<label class="f">Taladros perforados<input type="number" id="vTal" step="1" min="0" value="' +
      esc(d.tal) +
      '"></label><label class="f">Taladros cargados<input type="number" id="vTalc" step="1" min="0" value="' +
      esc(d.talc) +
      '"></label>' +
      '<label class="f">Explosivo (kg)<input type="number" id="vKg" step="0.1" min="0" value="' +
      esc(d.kg) +
      '" placeholder="Dinamita + ANFO"></label><label class="f">Avance medido (m)<input type="number" id="vAv" step="0.01" min="0" value="' +
      esc(d.avance) +
      '" placeholder="Tras la limpieza"></label>' +
      '<label class="f">Ancho (m)<input type="number" id="vAn" step="0.1" min="0" value="' +
      esc(d.ancho) +
      '"></label><label class="f">Alto (m)<input type="number" id="vAl" step="0.1" min="0" value="' +
      esc(d.alto) +
      '"></label>' +
      '<label class="f full">Nota<input id="vNota" value="' +
      esc(d.nota) +
      '" placeholder="Ej.: tiros cortados, roca fracturada, arranque soplado"></label></div>' +
      (d.ajustes && d.ajustes.items && d.ajustes.items.length ? MINA.ajHTML(d.ajustes) : '') +
      '<div class="row" style="margin-top:14px"><button class="btn" type="submit">Guardar disparo</button><span class="note">Suma al control del ' +
      'turno ' +
      esc(sNames()[+d.turno] || '') +
      '.</span></div>';
  }
  function readVol() {
    var d = MINA.vDraft;
    if (!$('#vFr')) return;
    d.frente = $('#vFr').value;
    d.fecha = $('#vFecha').value;
    d.turno = +$('#vTurno').value;
    d.barra = +$('#vBarra').value;
    d.perf = $('#vPerf').value;
    d.tal = $('#vTal').value;
    d.talc = $('#vTalc').value;
    d.kg = $('#vKg').value;
    d.avance = $('#vAv').value;
    d.ancho = $('#vAn').value;
    d.alto = $('#vAl').value;
    d.nota = $('#vNota').value;
    if (d.ajustes) d.ajustes.arranque = !!($('#vArr') && $('#vArr').checked);
  }
  function gauge(e, cl) {
    var R = 38,
      C = 2 * Math.PI * R,
      p = Math.max(0, Math.min(1, e / 100));
    return (
      '<svg viewBox="0 0 92 92" aria-hidden="true"><circle class="trk" cx="46" cy="46" r="' +
      R +
      '"/><circle class="val ' +
      cl +
      '" cx="46" cy="46" r="' +
      R +
      '" stroke-dasharray="' +
      (C * p).toFixed(1) +
      ' ' +
      C.toFixed(1) +
      '" transform="rotate(-90 46 46)"/><text x="46" y="53" text-anchor="middle">' +
      f0(e) +
      '%</text></svg>'
    );
  }
  function renderVolRes() {
    var box = $('#volRes');
    if (!MINA.canWrite) {
      box.innerHTML = '<div class="empty">Tu acceso es de solo lectura. Revisa los disparos en la tabla.</div>';
      return;
    }
    var d = MINA.vDraft;
    if (!d || !num(d.perf) || !num(d.avance)) {
      box.innerHTML =
        '<div class="empty">Escribe el largo perforado y el avance medido para ver la eficiencia del disparo.</div>';
      return;
    }
    var c = calc(d),
      cl = effClass(c.eff),
      tips = [];
    if (c.eff < 85)
      tips.push(
        'El arranque no rompió completo. Revisa los taladros de alivio (vacíos), su paralelismo y la carga del arranque.'
      );
    else if (c.eff < 90)
      tips.push(
        'Probable arranque congelado o taladros cortos. Verifica la secuencia de retardos y el largo real de cada taladro.'
      );
    else if (c.eff < 95) tips.push('Disparo aceptable. Controla el paralelismo de la perforación para llegar a 95 %.');
    if (num(d.talc) < num(d.tal))
      tips.push(num(d.tal) - num(d.talc) + ' taladro(s) sin cargar: confirma si son de alivio o quedaron obstruidos.');
    if (c.fc > 3.5)
      tips.push(
        'Factor de carga alto (' +
          f2(c.fc) +
          ' kg/m³): más costo y sobrerotura. Reduce carga en los taladros de contorno.'
      );
    else if (c.fc > 0 && c.fc < 0.9)
      tips.push('Factor de carga bajo (' + f2(c.fc) + ' kg/m³): riesgo de bancos y mala fragmentación.');
    box.innerHTML =
      '<div class="gauge">' +
      gauge(c.eff, cl) +
      '<div><div class="pill ' +
      cl +
      '">' +
      effWord(c.eff) +
      '</div><p style="margin:6px 0 0;font-size:14px">' +
      f2(num(d.avance)) +
      ' m de avance con ' +
      f2(num(d.perf)) +
      ' m perforados.</p></div></div>' +
      '<div class="res"><div><span>Volumen roto</span><b>' +
      f1(c.vol) +
      '</b> m³</div><div><span>Toneladas in situ</span><b>' +
      f1(c.ton) +
      '</b> t</div><div><span>Factor de carga</span><b>' +
      (c.fc ? f2(c.fc) : '–') +
      '</b> kg/m³</div><div><span>Explosivo por metro</span><b>' +
      (c.kgm ? f1(c.kgm) : '–') +
      '</b> kg/m</div></div>' +
      '<div class="advice ' +
      cl +
      '"><b>Qué hacer</b>' +
      (tips.length
        ? '<ul>' +
          tips
            .map(function (t) {
              return '<li>' + t + '</li>';
            })
            .join('') +
          '</ul>'
        : 'Sigue igual: perforación pareja y arranque bien resuelto.') +
      '</div>' +
      '<p class="note" style="margin:10px 0 0">Eficiencia = avance ÷ largo perforado. Bandas: 95 % o más bueno · 90–95 aceptable · 85–90 revisar · bajo 85 problema.</p>';
  }
  function renderVolTbl() {
    $('#vFiltro').innerHTML = frOpts(ui.vFiltro, 'Todos los frentes');
    var ls = arr('disparos')
      .filter(function (d) {
        return !ui.vFiltro || d.frente === ui.vFiltro;
      })
      .sort(function (a, b) {
        return (b.fecha + b.turno).localeCompare(a.fecha + a.turno) || (b.ts || 0) - (a.ts || 0);
      })
      .slice(0, 40);
    $('#volTbl').innerHTML =
      '<thead><tr><th>Fecha</th><th>Frente</th><th class="n">Perforado</th><th class="n">Avance</th><th>Eficiencia</th><th class="n">FC kg/m³</th><th>QAQC</th><th class="w"></th></tr></thead><tbody>' +
      (ls.length
        ? ls
            .map(function (d) {
              var c = calc(d);
              return (
                '<tr><td>' +
                fDate(d.fecha) +
                '<br><small class="mute">' +
                esc(sNames()[d.turno] || '') +
                '</small></td><td>' +
                esc(frName(d.frente)) +
                (d.nota ? '<br><small class="mute">' + esc(d.nota) + '</small>' : '') +
                (d.ajustes && d.ajustes.items && d.ajustes.items.length
                  ? '<br><small class="mute">' +
                    d.ajustes.items.length +
                    ' ajuste' +
                    (d.ajustes.items.length > 1 ? 's' : '') +
                    ' de campo' +
                    (d.ajustes.arranque ? ' · arranque con falla' : '') +
                    '</small>'
                  : '') +
                '</td><td class="n">' +
                (num(d.perf) > 0 ? f2(num(d.perf)) : '–') +
                '</td><td class="n">' +
                f2(num(d.avance)) +
                '</td><td>' +
                (num(d.perf) > 0
                  ? '<span class="pill ' + effClass(c.eff) + '">' + f0(c.eff) + ' %</span>'
                  : '<span class="mute">sin dato</span>') +
                '</td><td class="n">' +
                (c.fc ? f2(c.fc) : '–') +
                '</td><td>' +
                (d.qa
                  ? (function (r) {
                      return (
                        '<span class="pill ' +
                        (r.conforme ? 'ok' : 'bad') +
                        '">' +
                        (r.conforme ? 'Conforme' : 'No conforme') +
                        '</span>'
                      );
                    })(MINA.qaEval(d))
                  : '<button class="btn ghost sm" data-act="qaPick" data-id="' + esc(d.id) + '">Evaluar</button>') +
                '</td><td class="w">' +
                (ui.confirm === 'shot' + d.id
                  ? '<span class="confirm"><button class="btn danger sm" data-act="delShot" data-id="' +
                    esc(d.id) +
                    '">Borrar</button><button class="btn ghost sm" data-act="noConfirm">No</button></span>'
                  : '<button class="btn ghost sm" data-act="askDelShot" data-id="' +
                    esc(d.id) +
                    '" aria-label="Borrar disparo">✕</button>') +
                '</td></tr>'
              );
            })
            .join('')
        : '<tr><td colspan="8" class="mute">Aún no hay disparos registrados.</td></tr>') +
      '</tbody>';
  }

  /* lo que usan otros archivos */
  Object.assign(MINA, {
    polConteo: polConteo,
    polDel: polDel,
    polIng: polIng,
    polIngresos: polIngresos,
    polvorin: polvorin,
    readVol: readVol,
    renderPol: renderPol,
    renderReg: renderReg,
    renderVolRes: renderVolRes,
    renderVolTbl: renderVolTbl,
    vDefault: vDefault,
    volForm: volForm
  });
})();
