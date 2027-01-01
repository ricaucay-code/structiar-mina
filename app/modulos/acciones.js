/* Respuesta a botones, formularios y arrastres */
(function () {
  'use strict';
  var MINA = window.MINA;
  var $ = MINA.$,
    addDays = MINA.addDays,
    arr = MINA.arr,
    cfg = MINA.cfg,
    COLS = MINA.COLS,
    copy = MINA.copy,
    D = MINA.D,
    f0 = MINA.f0,
    f2 = MINA.f2,
    fDate = MINA.fDate,
    frente = MINA.frente,
    frName = MINA.frName,
    num = MINA.num,
    toast = MINA.toast,
    ui = MINA.ui,
    uid = MINA.uid,
    ymd = MINA.ymd,
    clean = MINA.clean,
    del = MINA.del,
    patch = MINA.patch,
    put = MINA.put,
    putCfg = MINA.putCfg,
    locked = MINA.locked,
    lockToast = MINA.lockToast,
    saveLocal = MINA.saveLocal,
    schedule = MINA.schedule,
    calc = MINA.calc,
    COSTK = MINA.COSTK,
    ctrlsOf = MINA.ctrlsOf,
    esProg = MINA.esProg,
    nowShift = MINA.nowShift,
    prevShift = MINA.prevShift,
    sNames = MINA.sNames,
    tGet = MINA.tGet,
    tk = MINA.tk,
    applyLocal = MINA.applyLocal,
    clearDemo = MINA.clearDemo,
    genDemo = MINA.genDemo,
    writeDemoDb = MINA.writeDemoDb,
    focoN = MINA.focoN,
    focos = MINA.focos,
    onbFr = MINA.onbFr,
    onbKey = MINA.onbKey,
    onbMeta = MINA.onbMeta,
    renderFocos = MINA.renderFocos,
    renderOnb = MINA.renderOnb,
    pmFr = MINA.pmFr,
    progSemana = MINA.progSemana,
    renderPlan = MINA.renderPlan,
    moveCard = MINA.moveCard,
    renderCardForm = MINA.renderCardForm,
    resId = MINA.resId,
    resTxt = MINA.resTxt,
    semRes = MINA.semRes,
    curT = MINA.curT,
    gasNum = MINA.gasNum,
    mkAction = MINA.mkAction,
    resumen = MINA.resumen,
    saveCierre = MINA.saveCierre,
    savePlan = MINA.savePlan,
    polConteo = MINA.polConteo,
    polDel = MINA.polDel,
    polIng = MINA.polIng,
    readVol = MINA.readVol,
    renderVolRes = MINA.renderVolRes,
    renderVolTbl = MINA.renderVolTbl,
    vDefault = MINA.vDefault,
    volForm = MINA.volForm,
    disCargar = MINA.disCargar,
    disFrente = MINA.disFrente,
    disGuardar = MINA.disGuardar,
    engine = MINA.engine,
    pro = MINA.pro,
    probAjustes = MINA.probAjustes,
    probLeer = MINA.probLeer,
    probTexto = MINA.probTexto,
    putPro = MINA.putPro,
    renderDis = MINA.renderDis,
    renderVol = MINA.renderVol,
    QACT = MINA.QACT,
    qaEval = MINA.qaEval,
    qaRead = MINA.qaRead,
    qaResRender = MINA.qaResRender,
    csvData = MINA.csvData,
    csvQA = MINA.csvQA,
    infData = MINA.infData,
    pdfQA = MINA.pdfQA,
    pdfSemana = MINA.pdfSemana,
    pdfTurno = MINA.pdfTurno,
    qaSummaryText = MINA.qaSummaryText,
    renderInf = MINA.renderInf,
    saveFile = MINA.saveFile,
    ajLeer = MINA.ajLeer,
    ajRangos = MINA.ajRangos,
    renderAj = MINA.renderAj,
    eqForm = MINA.eqForm,
    renderEq = MINA.renderEq,
    backupText = MINA.backupText,
    frForm = MINA.frForm,
    geoForm = MINA.geoForm,
    geoLeer = MINA.geoLeer,
    geoRes = MINA.geoRes,
    restore = MINA.restore;

  /* ================= eventos ================= */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (!b) return;
    var a = b.dataset.act,
      id = b.dataset.id;
    switch (a) {
      case 'noConfirm':
        ui.confirm = null;
        ui.parFor = null;
        ui.horFor = null;
        schedule(true);
        return;
      case 'polIng':
        polIng();
        return;
      case 'polConteo':
        polConteo();
        return;
      case 'polDel':
        polDel(id);
        return;
      case 'vtab':
        ui.vTab = b.dataset.t;
        if (ui.view !== 'voladura') location.hash = '#voladura';
        else renderVol(true);
        return;
      case 'goQA':
        ui.vTab = 'qa';
        ui.qaId = null;
        if (ui.view === 'voladura') {
          e.preventDefault();
          renderVol(true);
        }
        return;
      case 'roca':
        ui.disRoca = b.dataset.r;
        renderDis(true);
        return;
      case 'disOrig':
        ui.disOrig = !ui.disOrig;
        renderDis(false);
        return;
      case 'saveDis':
        disGuardar();
        return;
      case 'disSeq':
        ui.disSeq = !ui.disSeq;
        renderDis(false);
        return;
      case 'disHole':
        ui.disSel = +b.dataset.i;
        ui.disDraft = { tipo: (ui.disDraft && ui.disDraft.tipo) || 'corto' };
        renderDis(false);
        var pz = document.querySelector('#disOut .panel:last-child');
        if (pz) pz.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        return;
      case 'probT':
        probLeer();
        ui.disDraft.tipo = b.dataset.t;
        ui.disDraft.v = '';
        renderDis(false);
        return;
      case 'probX':
        ui.disSel = null;
        ui.disDraft = null;
        renderDis(false);
        return;
      case 'probAdd':
        probLeer();
        var dq = ui.disDraft;
        if ((dq.tipo === 'corto' || dq.tipo === 'desv') && !(num(dq.v) > 0)) {
          toast(dq.tipo === 'corto' ? 'Escribe el largo real' : 'Escribe la desviación');
          return;
        }
        ui.disProb = (ui.disProb || []).filter(function (x) {
          return x.i !== ui.disSel;
        });
        ui.disProb.push({ i: ui.disSel, tipo: dq.tipo, v: dq.v, dir: dq.dir });
        ui.disSel = null;
        ui.disDraft = null;
        renderDis(false);
        return;
      case 'probReg':
        var aj = probAjustes();
        if (!aj) {
          toast('Evalúa al menos un barreno con problema');
          return;
        }
        if (!MINA.canWrite) {
          toast('Tu acceso es de solo lectura');
          return;
        }
        if (!MINA.vDraft || (MINA.vDraft.frente && !D.frentes[MINA.vDraft.frente])) MINA.vDraft = vDefault();
        if ($('#vFr')) readVol();
        MINA.vDraft.frente = aj.frente;
        MINA.vDraft.barra = aj.diseno.barra;
        MINA.vDraft.ajustes = aj;
        if (!num(MINA.vDraft.kg)) MINA.vDraft.kg = String(aj.kgAj);
        ui.vTab = 'reg';
        $('#volForm').innerHTML = '';
        renderVol(true);
        window.scrollTo(0, 0);
        toast('Ajustes listos en el registro: completa el avance medido y guarda el disparo.');
        return;
      case 'volAjX':
        if (MINA.vDraft) {
          readVol();
          MINA.vDraft.ajustes = null;
        }
        $('#volForm').innerHTML = '';
        renderVol(true);
        return;
      case 'probDel':
        (ui.disProb || []).splice(+b.dataset.k, 1);
        renderDis(false);
        return;
      case 'probCopy':
        copy(probTexto(engine(disFrente(), ui.disRoca, pro(), +ui.disBarra, ui.disLito)));
        return;
      case 'qaPick':
        var dd = D.disparos[id];
        if (!dd) return;
        ui.qaId = id;
        var q0 = dd.qa || {};
        MINA.qaDraft = {
          tal: q0.tal != null ? q0.tal : dd.tal,
          Lm: q0.Lm != null ? q0.Lm : dd.perf,
          fall: q0.fall != null ? q0.fall : 0,
          anchoR: q0.anchoR || '',
          altoR: q0.altoR || '',
          par: q0.par || '',
          frag: q0.frag || '',
          obs: q0.obs || ''
        };
        ui.vTab = 'qa';
        if (ui.view !== 'voladura') location.hash = '#voladura';
        else {
          renderVol(true);
          $('#qaForm').scrollIntoView({ block: 'start', behavior: 'smooth' });
        }
        return;
      case 'qaClose':
        ui.qaId = null;
        MINA.qaDraft = null;
        renderVol(true);
        return;
      case 'qaChip':
        qaRead();
        MINA.qaDraft[b.dataset.k] = MINA.qaDraft[b.dataset.k] === b.dataset.v ? '' : b.dataset.v;
        b.parentNode.querySelectorAll('button').forEach(function (x) {
          var on = x.dataset.v === MINA.qaDraft[b.dataset.k];
          x.classList.toggle('on', on);
          x.setAttribute('aria-pressed', on);
        });
        qaResRender();
        return;
      case 'qaAction':
        var dq = D.disparos[ui.qaId];
        if (!dq) return;
        qaRead();
        var rq2 = qaEval(dq, MINA.qaDraft),
          tid2 = uid();
        put('tareas', {
          id: tid2,
          titulo:
            'QAQC ' +
            frName(dq.frente) +
            ': ' +
            rq2.fails
              .map(function (c) {
                return c.l.toLowerCase();
              })
              .join(', '),
          frente: dq.frente,
          tipo: 'Acción',
          col: 'hacer',
          resp: '',
          fecha: nowShift().fecha,
          prio: 'P1',
          bloq: '',
          origen:
            'No conformidad QAQC del disparo del ' +
            fDate(dq.fecha) +
            ' · ' +
            rq2.fails
              .map(function (c) {
                return QACT[c.k];
              })
              .join(' ')
        });
        toast('Acción creada en el tablero');
        return;
      case 'infPer':
        ui.infPer = b.dataset.v;
        renderInf();
        return;
      case 'pdfQA':
        pdfQA();
        return;
      case 'pdfTurno':
        pdfTurno();
        return;
      case 'pdfSemana':
        pdfSemana();
        return;
      case 'pdfComparacion':
        MINA.pdfComparacion();
        return;
      case 'cmpReintenta':
        MINA.reintentaComparacion();
        return;
      case 'csvDisp':
        csvData('disparos');
        return;
      case 'csvCtrl':
        csvData('controles');
        return;
      case 'csvPar':
        csvData('paradas');
        return;
      case 'csvQA':
        csvQA();
        return;
      case 'copyQA':
        copy(qaSummaryText(infData()), null);
        return;
      case 'askClearDemo':
        if (window.__demoSinCuenta) {
          location.href = location.pathname + '?alta=1';
          return;
        }
        ui.confirm = 'demo';
        schedule(true);
        return;
      case 'doClearDemo':
        ui.confirm = null;
        clearDemo();
        return;
      case 'loadDemo':
        if (MINA.mode === 'db') writeDemoDb();
        else {
          applyLocal(genDemo());
          saveLocal();
          schedule(true);
        }
        return;
      case 'newCard':
        ui.editCard = 'new';
        ui.confirm = null;
        renderCardForm();
        $('#cTit').focus();
        return;
      case 'editCard':
        ui.editCard = id;
        ui.cardBase = D.tareas[id] ? clean(D.tareas[id]) : null;
        ui.confirm = null;
        if (ui.view !== 'plan') location.hash = '#plan';
        else {
          renderCardForm();
          $('#cardForm').scrollIntoView({ block: 'start', behavior: 'smooth' });
        }
        return;
      case 'cancelCard':
        ui.editCard = null;
        ui.confirm = null;
        renderCardForm();
        return;
      case 'askDelCard':
        ui.confirm = 'card';
        renderCardForm();
        return;
      case 'delCard':
        del('tareas', ui.editCard);
        ui.editCard = null;
        ui.confirm = null;
        renderCardForm();
        toast('Tarea borrada');
        return;
      case 'usarMeta':
        $('#pAv').value = id;
        savePlan();
        return;
      case 'resTarea':
        var rx = semRes().res.filter(function (x) {
          return resId(x) === id;
        })[0];
        if (!rx || D.tareas[id]) return;
        var rt = resTxt(rx),
          ru = nowShift().fecha;
        put('tareas', {
          id: id,
          titulo: rt[0].slice(0, 160),
          frente: rx.frente || null,
          tipo: rx.tipo === 'mant' || rx.tipo === 'parado' ? 'Mantenimiento' : 'Acción',
          col: 'hacer',
          resp: '',
          fecha: rx.tipo === 'mant' ? (rx.vencido ? ru : rx.sug) : rx.fecha > ru ? addDays(rx.fecha, -1) : ru,
          prio: rx.niv === 'bad' ? 'P1' : 'P2',
          bloq: '',
          origen: 'Revisión de la semana: ' + rt[1]
        });
        toast('Tarea creada. Asígnale un responsable.');
        return;
      case 'progSem':
        var rp = pmFr(D.frentes[id], nowShift().fecha.slice(0, 7));
        progSemana(rp);
        return;
      case 'parBy':
        ui.parBy = b.dataset.v === 'fr' ? 'fr' : 'causa';
        schedule(true);
        return;
      case 'geoFr':
        ui.geoFr = ui.geoFr === id ? null : id;
        geoForm();
        if (ui.geoFr) $('#geoForm').scrollIntoView({ block: 'start', behavior: 'smooth' });
        return;
      case 'geoCancel':
        ui.geoFr = null;
        geoForm();
        return;
      case 'mv':
        var x = D.tareas[id];
        if (!x) return;
        var ci =
          COLS.map(function (c) {
            return c[0];
          }).indexOf(x.col) + +b.dataset.d;
        if (ci >= 0 && ci < 4) moveCard(id, COLS[ci][0]);
        return;
      case 'copyPlan':
        var c = curT(),
          p = prevShift(c.f, c.i),
          pt = tGet(p.f, p.i),
          t = Object.assign({}, tGet(c.f, c.i));
        t.plan = Object.assign({}, pt.plan);
        put('turnos', t);
        toast('Meta copiada del turno anterior');
        return;
      case 'mkAction':
        var ct = D.controles[id];
        if (ct) {
          var tid = mkAction(ct.fecha, ct.i, ct);
          patch('controles', id, { tareaId: tid });
          toast('Acción creada en el tablero');
        }
        return;
      case 'askDelCtrl':
        ui.confirm = 'ctrl' + id;
        schedule();
        return;
      case 'delCtrl':
        del('controles', id);
        ui.confirm = null;
        return;
      case 'copyCierre':
        copy($('#tResumen').value, $('#tResumen'));
        return;
      case 'askDelShot':
        ui.confirm = 'shot' + id;
        schedule();
        return;
      case 'delShot':
        del('disparos', id);
        ui.confirm = null;
        toast('Disparo borrado');
        return;
      case 'onbFr':
        onbFr();
        return;
      case 'onbMeta':
        onbMeta();
        return;
      case 'onbOff':
        try {
          localStorage.setItem(onbKey(), '1');
        } catch (e) {}
        renderOnb();
        return;
      case 'newFrente':
        ui.editFr = 'new';
        ui.confirm = null;
        frForm();
        $('#frN').focus();
        return;
      case 'editFr':
        ui.editFr = id;
        ui.confirm = null;
        frForm();
        $('#frForm').scrollIntoView({ block: 'center', behavior: 'smooth' });
        return;
      case 'cancelFr':
        ui.editFr = null;
        ui.confirm = null;
        frForm();
        return;
      case 'askDelFr':
        ui.confirm = 'fr';
        frForm();
        return;
      case 'delFr':
        var fid = ui.editFr;
        del('frentes', fid);
        arr('tareas').forEach(function (t2) {
          if (t2.frente === fid) patch('tareas', t2.id, { frente: null });
        });
        ui.editFr = null;
        ui.confirm = null;
        MINA.vDraft = null;
        frForm();
        toast('Frente borrado. Sus disparos quedan en el historial.');
        return;
      case 'newEq':
        ui.editEq = 'new';
        ui.confirm = null;
        eqForm();
        $('#eN').focus();
        return;
      case 'editEq':
        ui.editEq = id;
        ui.confirm = null;
        eqForm();
        $('#eqForm').scrollIntoView({ block: 'start', behavior: 'smooth' });
        return;
      case 'cancelEq':
        ui.editEq = null;
        ui.confirm = null;
        eqForm();
        return;
      case 'askDelEq':
        ui.confirm = 'eq';
        eqForm();
        return;
      case 'delEq':
        del('equipos', ui.editEq);
        ui.editEq = null;
        ui.confirm = null;
        eqForm();
        toast('Equipo borrado');
        return;
      case 'horAsk':
        ui.horFor = id;
        renderEq();
        var hi = $('#horVal');
        if (hi) hi.focus();
        return;
      case 'horOk':
        var hq = D.equipos[id],
          hn = gasNum($('#horVal').value.replace(/\s/g, ''));
        if (!hq) return;
        if (hn == null) {
          toast('Escribe la lectura del horómetro');
          return;
        }
        var hl = FOCOS.lectura(hq, nowShift().fecha, hn);
        if (!hl) {
          toast(
            'La lectura es menor que la anterior (' +
              f0(num(hq.hor)) +
              ' h). Si cambiaste el horómetro, corrígelo en Editar.'
          );
          return;
        }
        ui.horFor = null;
        patch('equipos', id, hl);
        toast('Horómetro guardado');
        return;
      case 'focoAll':
        ui.focoAll = !ui.focoAll;
        renderFocos();
        return;
      case 'focoVer':
        ui.editCard = id;
        location.hash = '#plan';
        schedule(true);
        return;
      case 'focoAcc':
        var fg = focos().filter(function (g) {
          return g.k === id;
        })[0];
        if (!fg || fg.acc) return;
        var fh = nowShift().fecha;
        put('tareas', {
          id: uid(),
          titulo: (
            'Controlar riesgo: ' +
            fg.sen
              .filter(function (x) {
                return x.niv >= 2;
              })
              .map(function (x) {
                return x.tipo.toLowerCase();
              })
              .join(', ')
          ).slice(0, 160),
          frente: id.slice(0, 3) === 'fr:' ? id.slice(3) : null,
          tipo: 'Seguridad',
          col: 'hacer',
          resp: '',
          fecha: fh,
          prio: fg.niv === 'bad' ? 'P1' : 'P2',
          bloq: '',
          foco: id,
          origen: 'Foco de riesgo · ' + focoN(id)
        });
        toast('Acción creada en Plan. Asígnale un responsable.');
        return;
      case 'askStop':
        ui.parFor = id;
        schedule();
        return;
      case 'doStop':
        var cz = $('#parCausa').value,
          nw = new Date();
        arr('paradas')
          .filter(function (p) {
            return p.equipo === id && !p.fin;
          })
          .forEach(function (p) {
            patch('paradas', p.id, { fin: nw.toISOString() });
          });
        put('paradas', { id: uid(), equipo: id, inicio: nw.toISOString(), fin: null, causa: cz, fecha: ymd(nw) });
        patch('equipos', id, { estado: 'rep' });
        ui.parFor = null;
        toast('Parada reportada: ' + cz);
        return;
      case 'eqUp':
        var eu = D.equipos[id],
          pmc = arr('paradas').some(function (p) {
            return p.equipo === id && !p.fin && esProg(p);
          }),
          che = { estado: 'op' };
        if (pmc && eu && num(eu.pmH) > 0 && eu.hor != null) {
          var em = FOCOS.mant(eu, nowShift().fecha);
          che.pmU = Math.round(em.est);
        }
        arr('paradas')
          .filter(function (p) {
            return p.equipo === id && !p.fin;
          })
          .forEach(function (p) {
            patch('paradas', p.id, { fin: new Date().toISOString() });
          });
        patch('equipos', id, che);
        toast(
          che.pmU != null
            ? 'Equipo operativo. El próximo mantenimiento cuenta desde ' + f0(che.pmU) + ' h'
            : 'Equipo operativo'
        );
        return;
      case 'eqStd':
        var nw2 = new Date();
        put('paradas', {
          id: uid(),
          equipo: id,
          inicio: nw2.toISOString(),
          fin: null,
          causa: 'En espera',
          tipo: 'espera',
          fecha: ymd(nw2)
        });
        patch('equipos', id, { estado: 'std' });
        toast('Equipo en espera: el tiempo cuenta como utilización, no como falla');
        return;
      case 'copyBackup':
        var bt = backupText();
        saveFile(
          'Respaldo-' +
            cfg()
              .nombre.replace(/[^\w\-]+/g, '-')
              .slice(0, 40) +
            '-' +
            nowShift().fecha +
            '.json',
          bt
        ).then(function (ok) {
          if (!ok) copy(bt, $('#bkTxt'));
        });
        return;
      case 'descargarTodo':
        MINA.descargarTodo();
        return;
      case 'restore':
        restore($('#bkTxt').value);
        return;
    }
  });
  document.addEventListener('submit', function (e) {
    var f = e.target;
    e.preventDefault();
    if (f.id === 'cf') {
      var o = ui.editCard === 'new' ? { id: uid(), origen: '' } : Object.assign({}, D.tareas[ui.editCard]);
      o.titulo = $('#cTit').value.trim();
      if (!o.titulo) {
        $('#cTit').focus();
        return;
      }
      o.frente = $('#cFr').value || null;
      o.tipo = $('#cTipo').value;
      o.col = $('#cCol').value;
      o.prio = $('#cPrio').value;
      o.resp = $('#cResp').value.trim();
      o.fecha = $('#cFecha').value;
      o.bloq = $('#cBloq').value.trim();
      put('tareas', o, ui.editCard === 'new' ? null : ui.cardBase);
      ui.editCard = null;
      ui.cardBase = null;
      ui.confirm = null;
      renderCardForm();
      toast('Tarea guardada');
      return;
    }
    if (f.id === 'ctrlForm') {
      var c = curT(),
        h = +$('#cH').value;
      var cid = ('c' + c.f + '_' + c.i + '_' + h).replace(/[^A-Za-z0-9_-]/g, '');
      ctrlsOf(c.f, c.i)
        .filter(function (x) {
          return x.h === h && x.id !== cid;
        })
        .forEach(function (x) {
          del('controles', x.id);
        });
      var ct = {
        id: cid,
        fecha: c.f,
        i: +c.i,
        h: h,
        av: num($('#cAv').value),
        t: num($('#cT').value),
        dis: num($('#cDis').value),
        causa: $('#cCausa').value,
        min: num($('#cMin').value),
        nota: $('#cNota').value.trim(),
        frente: $('#cFrD') ? $('#cFrD').value || null : null
      };
      var made = false;
      if (ct.causa && $('#cMk').checked) {
        ct.tareaId = mkAction(c.f, c.i, ct);
        made = true;
      }
      put('controles', ct);
      if (!D.turnos[tk(c.f, c.i)]) put('turnos', tGet(c.f, c.i));
      $('#ctrlForm').innerHTML = '';
      schedule();
      toast('Control de las ' + h + ' h guardado' + (made ? ' y acción creada en el tablero' : ''));
      return;
    }
    if (f.id === 'volForm') {
      readVol();
      var d = MINA.vDraft;
      if (!d.frente) {
        toast('Elige el frente');
        return;
      }
      if (!num(d.perf) || !num(d.avance)) {
        toast('Falta el largo perforado o el avance medido');
        $('#' + (!num(d.perf) ? 'vPerf' : 'vAv')).focus();
        return;
      }
      var s = {
          id: uid(),
          fecha: d.fecha,
          turno: +d.turno,
          frente: d.frente,
          barra: +d.barra,
          perf: num(d.perf),
          tal: num(d.tal),
          talc: num(d.talc),
          kg: num(d.kg),
          avance: num(d.avance),
          ancho: num(d.ancho),
          alto: num(d.alto),
          nota: d.nota.trim()
        },
        ajNo = false;
      if (d.ajustes && d.ajustes.items && d.ajustes.items.length) {
        if (d.ajustes.frente === s.frente) {
          s.ajustes = JSON.parse(JSON.stringify(d.ajustes));
          if (
            !s.ajustes.items.some(function (q) {
              return q.cut;
            })
          )
            s.ajustes.arranque = false;
        } else ajNo = true;
      }
      put('disparos', s);
      if (s.ajustes && ui.disFr === s.frente) {
        ui.disProb = [];
        ui.disSel = null;
      }
      if (!D.turnos[tk(s.fecha, s.turno)]) put('turnos', tGet(s.fecha, s.turno));
      var cc = calc(s),
        tk2 = arr('tareas').filter(function (t) {
          return t.frente === s.frente && t.tipo === 'Avance' && t.col === 'curso';
        })[0];
      MINA.vDraft = Object.assign({}, d, { kg: '', avance: '', nota: '', ajustes: ajNo ? d.ajustes : null });
      $('#volForm').innerHTML = '';
      schedule();
      toast(
        'Disparo guardado: ' +
          f2(s.avance) +
          ' m, ' +
          f0(cc.eff) +
          ' %. Suma al turno ' +
          (sNames()[s.turno] || '') +
          '.' +
          (s.ajustes
            ? ' Con ' + s.ajustes.items.length + ' ajuste' + (s.ajustes.items.length > 1 ? 's' : '') + ' de campo.'
            : '') +
          (ajNo ? ' Los ajustes de campo son de otro frente: no se guardaron.' : '') +
          (tk2 ? ' Tarea en curso: ' + tk2.titulo : '')
      );
      return;
    }
    if (f.id === 'geoForm') {
      var frg = ui.geoFr && D.frentes[ui.geoFr];
      if (!frg || !MINA.canWrite) return;
      var gi = geoLeer(),
        rg = geoRes(frg, gi);
      if (!rg) {
        toast('Faltan datos: RQD, Jn, Jr y Ja, o el RMR medido');
        return;
      }
      patch('frentes', frg.id, {
        geo: {
          in: gi,
          res: {
            q: +rg.q.toFixed(3),
            qp: rg.qp != null ? +rg.qp.toFixed(3) : null,
            rmr: +rg.rmr.toFixed(1),
            clase: rg.clase,
            spanMax: +rg.spanMax.toFixed(2),
            perno: +rg.perno.toFixed(2),
            Np: rg.Np != null ? +rg.Np.toFixed(2) : null,
            ucs: rg.ucs
          },
          fecha: nowShift().fecha
        },
        roca: rg.clase
      });
      ui.geoFr = null;
      geoForm();
      toast('Ficha guardada: clase ' + rg.clase + ' para ' + frg.nombre);
      return;
    }
    if (f.id === 'frForm') {
      var nm = $('#frN').value.trim();
      if (!nm) {
        $('#frN').focus();
        return;
      }
      var fr = ui.editFr === 'new' ? { id: uid() } : Object.assign({}, D.frentes[ui.editFr]);
      fr.nombre = nm;
      fr.tipo = $('#frT').value;
      fr.ancho = num($('#frA').value);
      fr.alto = num($('#frH').value);
      fr.activo = $('#frE').value === '1';
      fr.prior = num($('#frP').value) || null;
      fr.dens = Math.min(8, num($('#frD').value)) || null;
      fr.geol = $('#frG').value.trim().slice(0, 60);
      fr.sost = $('#frS').value.trim().slice(0, 80);
      put('frentes', fr);
      ui.editFr = null;
      ui.confirm = null;
      MINA.vDraft = null;
      frForm();
      toast('Frente guardado');
      return;
    }
    if (f.id === 'qaF') {
      qaRead();
      var dq = D.disparos[ui.qaId];
      if (!dq) return;
      var fr0 = D.frentes[dq.frente],
        q = Object.assign({}, MINA.qaDraft, {
          tal: num(MINA.qaDraft.tal),
          Lm: num(MINA.qaDraft.Lm),
          fall: num(MINA.qaDraft.fall),
          anchoR: num(MINA.qaDraft.anchoR) || null,
          altoR: num(MINA.qaDraft.altoR) || null,
          dis: (dq.qa && dq.qa.dis) || (fr0 && fr0.diseno) || null,
          por: MINA.me || null,
          tsq: Date.now()
        });
      if (dq.qa && dq.qa.ia) q.ia = dq.qa.ia;
      var r = qaEval(dq, q);
      q.score = Math.round(r.score);
      q.ok = r.conforme;
      patch('disparos', dq.id, { qa: q });
      toast(
        'Evaluación guardada: ' +
          (r.conforme
            ? r.warns.length
              ? 'conforme con ' + r.warns.length + ' observaci' + (r.warns.length > 1 ? 'ones' : 'ón')
              : 'conforme'
            : 'no conforme · ' + r.fails.length + ' fuera de criterio')
      );
      ui.qaId = null;
      MINA.qaDraft = null;
      renderVol(true);
      return;
    }
    if (f.id === 'proForm') {
      putPro(ajLeer());
      ui.disBarra = null;
      toast('Ajustes guardados');
      return;
    }
    if (f.id === 'eqForm') {
      var en = $('#eN').value.trim();
      if (!en) {
        $('#eN').focus();
        return;
      }
      var eq = ui.editEq === 'new' ? { id: uid(), estado: 'op' } : Object.assign({}, D.equipos[ui.editEq]);
      eq.nombre = en;
      eq.tipo = $('#eT').value;
      eq.frente = $('#eF').value || null;
      var hv = gasNum($('#eHor').value.replace(/\s/g, '')),
        pv = gasNum($('#ePmH').value),
        uv = gasNum($('#ePmU').value),
        hy = nowShift().fecha;
      if (pv > 0 && hv == null) {
        toast('Escribe la lectura del horómetro para calcular el mantenimiento');
        $('#eHor').focus();
        return;
      }
      if (uv != null && hv != null && uv > hv) {
        toast('El último mantenimiento no puede pasar de la lectura de hoy');
        $('#ePmU').focus();
        return;
      }
      if (hv == null) {
        delete eq.hor;
        delete eq.horL;
      } else if (eq.hor == null || hv !== num(eq.hor)) {
        var lc = FOCOS.lectura(eq, hy, hv);
        Object.assign(eq, lc || { hor: hv, horL: [[hy, hv]] });
      }
      if (pv > 0) {
        eq.pmH = pv;
        eq.pmU = uv == null ? hv : uv;
      } else {
        delete eq.pmH;
        delete eq.pmU;
      }
      put('equipos', eq);
      ui.editEq = null;
      ui.confirm = null;
      eqForm();
      toast('Equipo guardado');
      return;
    }
  });
  var cfgTm = {};
  function cfgLater(k, fn, ms) {
    clearTimeout(cfgTm[k]);
    cfgTm[k] = setTimeout(fn, ms);
  }
  document.addEventListener('input', function (e) {
    var id = e.target.id;
    if (id === 'pAv' || id === 'pT' || id === 'pDis') {
      savePlan();
      return;
    }
    if (id === 'tCierre') {
      var c = curT();
      var t = Object.assign({}, tGet(c.f, c.i), { cierre: e.target.value });
      $('#tResumen').value =
        resumen(c.f, c.i).replace(/\n+Novedades:.*$/s, '') + (e.target.value ? '\n\nNovedades: ' + e.target.value : '');
      saveCierre();
      return;
    }
    if (e.target.closest && e.target.closest('#volForm')) {
      readVol();
      renderVolRes();
      return;
    }
    if (e.target.closest && e.target.closest('#qaF') && e.target.id !== 'qFotos') {
      qaRead();
      qaResRender();
      return;
    }
    if (/^c(Exp|Acc|Perf|Fijo)$/.test(id)) {
      cfgLater(
        id,
        function () {
          var o = Object.assign({}, cfg().costos || {});
          COSTK.forEach(function (k) {
            var el = $('#c' + k[0]);
            if (el) o[k[1]] = Math.max(0, Math.round(num(el.value) * 100) / 100);
          });
          putCfg({ costos: o });
        },
        600
      );
      return;
    }
    if (id === 'mHabCod' || id === 'mHabTip' || id === 'mHabPlan') {
      cfgLater(id, MINA.habCfgSave, 900);
      return;
    }
    if (id === 'mCiclo') {
      var vc = e.target.value;
      cfgLater(
        id,
        function () {
          var l = vc
            .split('\n')
            .map(function (x) {
              return x.trim().slice(0, 40);
            })
            .filter(Boolean)
            .slice(0, 20);
          putCfg({ ciclo: l.length ? l : MINA.CICLO_DEF });
        },
        800
      );
      return;
    }
    if (id === 'mNombre' || id === 'mInicio' || id === 'mDens') {
      var v = e.target.value;
      cfgLater(
        id,
        function () {
          var ch = {};
          if (id === 'mNombre') ch.nombre = v.trim() || 'Mi mina';
          if (id === 'mInicio') ch.inicio = Math.max(0, Math.min(23, Math.round(num(v))));
          if (id === 'mDens') ch.dens = num(v) || 2.7;
          putCfg(ch);
        },
        600
      );
    }
  });
  /* al volver a la app (desde Voladura Pro u otra app) se recargan los diseños: lo guardado en Pro se ve al instante */
  function disRefrescar() {
    if (window.__mina && ui.disenos && ui.vTab === 'dis') disCargar(true, true);
  }
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) disRefrescar();
  });
  window.addEventListener('pageshow', function (ev) {
    if (ev.persisted) disRefrescar();
  });
  document.addEventListener('change', function (e) {
    var pf = e.target.closest && e.target.closest('#proForm');
    if (pf && !e.target.disabled) {
      if (locked()) {
        lockToast();
        return;
      }
      var eqc = e.target.id === 'pEq';
      putPro(ajLeer());
      ui.disBarra = null;
      if (eqc) renderAj(true);
      else {
        var nt = pf.querySelector('.note');
        if (nt)
          nt.innerHTML =
            ajRangos(pro()) +
            'El Diseño calcula burden, espaciamiento y carga con el motor de Per&Vol según la roca y este explosivo. Los cambios se guardan solos.';
      }
      toast('Ajuste guardado');
      return;
    }
  });
  document.addEventListener('change', function (e) {
    var id = e.target.id;
    if (id === 'fFrente') {
      ui.fFrente = e.target.value;
      renderPlan();
    } else if (id === 'fTipo') {
      ui.fTipo = e.target.value;
      renderPlan();
    } else if (id === 'fResp') {
      ui.fResp = e.target.value;
      renderPlan();
    } else if (id === 'tFecha') {
      if (e.target.value) {
        ui.tF = e.target.value;
        ui.confirm = null;
        $('#ctrlForm').innerHTML = '';
        schedule();
      }
    } else if (id === 'tIdx') {
      ui.tI = +e.target.value;
      ui.confirm = null;
      $('#ctrlForm').innerHTML = '';
      schedule();
    } else if (id === 'vFr') {
      readVol();
      var f = frente(MINA.vDraft.frente);
      if (f) {
        MINA.vDraft.ancho = f.ancho;
        MINA.vDraft.alto = f.alto;
      }
      volForm();
      renderVolRes();
    } else if (id === 'vBarra') {
      readVol();
      MINA.vDraft.perf = (Math.round((MINA.vDraft.barra * 0.3048 - 0.12) * 20) / 20).toFixed(2);
      volForm();
      renderVolRes();
    } else if (id === 'vTurno' || id === 'vFecha') {
      readVol();
    } else if (id === 'vFiltro') {
      ui.vFiltro = e.target.value;
      renderVolTbl();
    } else if (id === 'dFr') {
      ui.disFr = e.target.value;
      var fz = D.frentes[ui.disFr];
      ui.disRoca = (fz && fz.roca) || 'III';
      renderDis(true);
    } else if (id === 'dBarra') {
      ui.disBarra = +e.target.value;
      renderDis(false);
    } else if (id === 'dLito') {
      ui.disLito = e.target.value;
      renderDis(true);
    } else if (/^cmp[AD]/.test(id)) {
      MINA.eligeComparacion(id, e.target.value);
    } else if (id === 'infFr') {
      ui.infFr = e.target.value;
      renderInf();
    } else if (id === 'mHoras') {
      var hh = +e.target.value;
      putCfg({ turnoHoras: hh, intervalo: Math.min(cfg().intervalo, hh) });
      ui.tF = null;
      toast('Turnos de ' + hh + ' horas');
    } else if (id === 'mInt') {
      putCfg({ intervalo: +e.target.value });
    } else if (id === 'mLibres') {
      var lv = e.target.value;
      putCfg({ libres: lv ? lv.split(',').map(Number) : [] });
      toast(
        lv ? 'Metas y programa sin ' + (lv === '0' ? 'domingos' : 'sábados ni domingos') : 'Se trabaja todos los días'
      );
    }
  });
  var dragId = null;
  document.addEventListener('dragstart', function (e) {
    var c = e.target.closest && e.target.closest('#board .card');
    if (!c) return;
    dragId = c.dataset.id;
    c.classList.add('dragging');
    try {
      e.dataTransfer.setData('text/plain', dragId);
      e.dataTransfer.effectAllowed = 'move';
    } catch (x) {}
  });
  document.addEventListener('dragend', function () {
    dragId = null;
    document.querySelectorAll('.dragging,.col.over').forEach(function (x) {
      x.classList.remove('dragging', 'over');
    });
  });
  document.addEventListener('dragover', function (e) {
    var col = e.target.closest && e.target.closest('.col');
    if (!col || !dragId) return;
    e.preventDefault();
    document.querySelectorAll('.col.over').forEach(function (x) {
      if (x !== col) x.classList.remove('over');
    });
    col.classList.add('over');
  });
  document.addEventListener('drop', function (e) {
    var col = e.target.closest && e.target.closest('.col');
    if (!col || !dragId) return;
    e.preventDefault();
    var id = dragId;
    dragId = null;
    moveCard(id, col.dataset.col);
  });
})();
