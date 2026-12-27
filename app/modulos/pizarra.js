/* Gestión: pizarra de frentes */
(function () {
  'use strict';
  var MINA = window.MINA;
  var $ = MINA.$,
    addDays = MINA.addDays,
    arr = MINA.arr,
    CAUSAS = MINA.CAUSAS,
    cfg = MINA.cfg,
    copy = MINA.copy,
    D = MINA.D,
    esc = MINA.esc,
    f1 = MINA.f1,
    fDate = MINA.fDate,
    num = MINA.num,
    opts = MINA.opts,
    toast = MINA.toast,
    ui = MINA.ui,
    uid = MINA.uid,
    del = MINA.del,
    patch = MINA.patch,
    put = MINA.put,
    schedule = MINA.schedule,
    H = MINA.H,
    nowShift = MINA.nowShift,
    prevShift = MINA.prevShift,
    sLabel = MINA.sLabel,
    sNames = MINA.sNames,
    fCant = MINA.fCant,
    resumen = MINA.resumen,
    vEst = MINA.vEst,
    vFind = MINA.vFind,
    visLast = MINA.visLast,
    visPill = MINA.visPill,
    visQuien = MINA.visQuien,
    VSEV = MINA.VSEV;

  /* ================= PIZARRA DE FRENTES ================= */
  /* Estado de cada frente por turno: qué se hizo, en qué quedó y qué toca al siguiente turno.
   Reemplaza la pizarra escrita a mano y el reporte armado a mano en WhatsApp: el supervisor llena una ficha
   corta por frente, la pizarra del día se arma sola contra el plan de la semana y el texto para WhatsApp sale listo.
   Los pendientes son tareas del tablero (no se reescriben cada turno) y muestran su edad. */
  var CICLO_DEF = [
    'Perforar',
    'Cargar',
    'Disparar',
    'Ventilar',
    'Desatar',
    'Rezagar',
    'Sostener',
    'Lanzar shotcrete',
    'Servicios',
    'Parado'
  ];
  function ciclo() {
    var c = cfg().ciclo;
    var l = Array.isArray(c)
      ? c
          .map(function (x) {
            return String(x == null ? '' : x)
              .trim()
              .slice(0, 40);
          })
          .filter(Boolean)
          .slice(0, 20)
      : [];
    return l.length ? l : CICLO_DEF;
  }
  function esPar(a) {
    return /^parad/i.test(String(a || ''));
  }
  function esDis(a) {
    return /dispar|volad|volar/i.test(String(a || ''));
  }
  function nT() {
    return Math.max(1, Math.round(24 / H()));
  }
  function rid(f, i, fr) {
    return f + '_' + i + '_' + fr;
  }
  function repOf(f, i, fr) {
    return D.reportes[rid(f, i, fr)] || null;
  }
  function prevRep(f, i, fr) {
    var p = prevShift(f, i);
    return repOf(p.f, p.i, fr);
  }
  function cmpT(f, i) {
    var n = nowShift();
    return f < n.fecha ? -1 : f > n.fecha ? 1 : i < n.idx ? -1 : i > n.idx ? 1 : 0;
  }
  function pct(r) {
    var p = num(r && r.pct);
    return p > 0 && p < 100 ? Math.round(p) : 100;
  }
  function actTxt(r) {
    return r ? r.act + (pct(r) < 100 ? ' ' + pct(r) + ' %' : '') : '';
  }
  function pzFrentes(f) {
    var used = {};
    arr('reportes').forEach(function (r) {
      if (r.fecha === f) used[r.frente] = 1;
    });
    return arr('frentes')
      .filter(function (x) {
        return x.activo || used[x.id];
      })
      .sort(function (a, b) {
        return (num(a.prior) || 9) - (num(b.prior) || 9) || a.nombre.localeCompare(b.nombre);
      });
  }
  function semana(f) {
    var d = new Date(f + 'T12:00:00'),
      w = (d.getDay() + 6) % 7,
      a = addDays(f, -w);
    return { a: a, b: addDays(a, 6) };
  }
  /* plan de la semana: tarjetas de Avance generadas desde Plan (plan.n disparos, plan.m metros); si no hay, la meta del mes prorrateada */
  function pzSem(fr, f) {
    var s = semana(f),
      o = { pn: 0, pm: 0, rn: 0, rm: 0, hoyN: 0, hoyT: [], conPlan: false };
    arr('tareas').forEach(function (t) {
      if (t.frente !== fr.id || !t.plan || !t.fecha || t.fecha < s.a || t.fecha > s.b) return;
      o.conPlan = true;
      o.pn += num(t.plan.n);
      o.pm += num(t.plan.m);
      if (t.fecha === f) o.hoyN += num(t.plan.n);
    });
    if (!o.conPlan) {
      var mes = f.slice(0, 7),
        meta = num((fr.metas || {})[mes]);
      if (meta > 0) {
        var dm = new Date(+mes.slice(0, 4), +mes.slice(5, 7), 0).getDate();
        o.pm = Math.round(((meta * 7) / dm) * 10) / 10;
      }
    }
    arr('disparos').forEach(function (d) {
      if (d.frente !== fr.id || d.fecha < s.a || d.fecha > s.b) return;
      o.rn++;
      o.rm += num(d.avance);
      if (d.fecha === f && o.hoyT.indexOf(+d.turno) < 0) o.hoyT.push(+d.turno);
    });
    for (var i = 0; i < nT(); i++) {
      var r = repOf(f, i, fr.id);
      if (r && esDis(r.act) && pct(r) === 100 && o.hoyT.indexOf(i) < 0) o.hoyT.push(i);
    }
    o.hoyT.sort();
    return o;
  }
  function pendFr(frId) {
    var now = Date.now();
    return arr('tareas')
      .filter(function (t) {
        return t.frente === frId && t.col !== 'hecho' && t.tipo !== 'Avance';
      })
      .map(function (t) {
        return {
          id: t.id,
          titulo: t.titulo,
          bloq: t.bloq,
          dias: Math.max(0, Math.floor((now - (num(t.creado) || num(t.ts) || now)) / 864e5))
        };
      })
      .sort(function (a, b) {
        return b.dias - a.dias;
      });
  }
  function sN(i) {
    return sNames()[i] || String(i + 1);
  }

  /* ---------- fotos: se guardan solo en este teléfono (IndexedDB) y se adjuntan al compartir ---------- */
  var PH = {},
    PHU = {};
  function idb() {
    return new Promise(function (res, rej) {
      try {
        var r = indexedDB.open('structiar-fotos', 1);
        r.onupgradeneeded = function () {
          r.result.createObjectStore('f');
        };
        r.onsuccess = function () {
          res(r.result);
        };
        r.onerror = function () {
          rej(r.error);
        };
      } catch (e) {
        rej(e);
      }
    });
  }
  function phPut(k, b) {
    PH[k] = b;
    if (PHU[k]) {
      URL.revokeObjectURL(PHU[k]);
      delete PHU[k];
    }
    idb()
      .then(function (d) {
        d.transaction('f', 'readwrite').objectStore('f').put({ b: b, ts: Date.now() }, k);
      })
      .catch(function () {});
  }
  function phDel(k) {
    delete PH[k];
    if (PHU[k]) {
      URL.revokeObjectURL(PHU[k]);
      delete PHU[k];
    }
    idb()
      .then(function (d) {
        d.transaction('f', 'readwrite').objectStore('f').delete(k);
      })
      .catch(function () {});
  }
  function phUrl(k) {
    if (!PH[k]) return '';
    if (!PHU[k]) PHU[k] = URL.createObjectURL(PH[k]);
    return PHU[k];
  }
  var phLoaded = false;
  function phLoad() {
    if (phLoaded) return;
    phLoaded = true;
    idb()
      .then(function (d) {
        var st = d.transaction('f', 'readwrite').objectStore('f'),
          rq = st.openCursor();
        rq.onsuccess = function () {
          var c = rq.result;
          if (!c) {
            schedule();
            return;
          }
          if (!c.value || Date.now() - c.value.ts > 5 * 864e5) c.delete();
          else PH[c.key] = c.value.b;
          c.continue();
        };
      })
      .catch(function () {});
  }
  function shrinkImg(file) {
    return new Promise(function (res, rej) {
      var u = URL.createObjectURL(file),
        im = new Image();
      im.onload = function () {
        var s = Math.min(1, 1280 / Math.max(im.width, im.height)),
          c = document.createElement('canvas');
        c.width = Math.round(im.width * s);
        c.height = Math.round(im.height * s);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u);
        c.toBlob(
          function (b) {
            b ? res(b) : rej(new Error('foto'));
          },
          'image/jpeg',
          0.72
        );
      };
      im.onerror = function () {
        URL.revokeObjectURL(u);
        rej(new Error('foto'));
      };
      im.src = u;
    });
  }
  function fotosDe(pref) {
    return Object.keys(PH)
      .filter(function (k) {
        return k.indexOf(pref) === 0;
      })
      .map(function (k) {
        var fr = D.frentes[k.slice(pref.length)];
        return new File(
          [PH[k]],
          ((fr ? fr.nombre : 'frente') + ' ' + k.slice(0, pref.length - 1))
            .replace(/[^\wÁÉÍÓÚÑáéíóúñ .-]+/g, '_')
            .slice(0, 60) + '.jpg',
          { type: 'image/jpeg' }
        );
      });
  }

  /* ---------- texto para WhatsApp ---------- */
  /* parte único del turno: Turno (cierre) y Pizarra comparten el mismo texto; aquí va el bloque de frentes */
  function frentesTxt(f, i) {
    var F = pzFrentes(f),
      L = [],
      miss = [],
      par = [],
      seg = [],
      cum = 0,
      pl = 0;
    if (!F.length) return '';
    F.forEach(function (fr) {
      var r = repOf(f, i, fr.id);
      if (!r) {
        miss.push(fr.nombre);
        return;
      }
      var p = prevRep(f, i, fr.id);
      if (p && p.sig) {
        pl++;
        if (p.sig === r.act) cum++;
      }
      L.push(
        '• *' +
          fr.nombre +
          '*: ' +
          actTxt(r) +
          (r.ej ? ' · ' + r.ej : '') +
          (r.queda ? ' · ' + r.queda : '') +
          (r.sig ? '\n   ↳ Sigue: ' + r.sig : '')
      );
      if (esPar(r.act)) par.push('• ' + fr.nombre + ': ' + (r.causa || 'sin causa'));
      if (r.seg) seg.push('• ' + fr.nombre + ': ' + r.seg);
    });
    var t =
      '*Frentes* · reportados ' +
      (F.length - miss.length) +
      ' de ' +
      F.length +
      (pl ? ' · plan del turno cumplido ' + cum + '/' + pl : '');
    if (L.length) t += '\n\n' + L.join('\n');
    if (par.length) t += '\n\n*Parados*\n' + par.join('\n');
    if (seg.length) t += '\n\n*Seguridad*\n' + seg.join('\n');
    var P = [];
    F.forEach(function (fr) {
      pendFr(fr.id)
        .filter(function (x) {
          return x.dias >= 3;
        })
        .forEach(function (x) {
          P.push('• ' + fr.nombre + ': ' + x.titulo + ' (' + x.dias + ' d)');
        });
    });
    if (P.length) t += '\n\n*Pendientes de 3 días o más*\n' + P.slice(0, 15).join('\n');
    if (miss.length) t += '\n\n*Sin reporte:* ' + miss.join(', ');
    return t;
  }
  function pzTxtTurno(f, i) {
    return resumen(f, i) + '\n\n_Structiar Mina_';
  }
  function pzTxtDia(f) {
    var F = pzFrentes(f),
      tn = 0,
      tp = 0,
      tm = 0,
      tpm = 0,
      L = [];
    F.forEach(function (fr) {
      var s = pzSem(fr, f);
      tn += s.rn;
      tp += s.pn;
      tm += s.rm;
      tpm += s.pm;
      var cs = [];
      for (var i = 0; i < nT(); i++) {
        var r = repOf(f, i, fr.id);
        if (r) cs.push(sN(i) + ': ' + actTxt(r) + (esPar(r.act) && r.causa ? ' (' + r.causa + ')' : ''));
      }
      var last = null;
      for (var j = nT() - 1; j >= 0 && !last; j--) last = repOf(f, j, fr.id);
      L.push(
        '• *' +
          fr.nombre +
          '*' +
          (num(fr.prior) ? ' (P' + num(fr.prior) + ')' : '') +
          ' · vol. sem. ' +
          s.rn +
          (s.pn ? '/' + s.pn : '') +
          ' · ' +
          f1(s.rm) +
          (s.pm ? '/' + f1(s.pm) : '') +
          ' m' +
          (s.hoyT.length ? ' · voló ' + s.hoyT.map(sN).join(', ') : '') +
          (cs.length ? '\n   ' + cs.join(' · ') : '\n   sin reportes') +
          (last && last.sig ? '\n   ↳ Sigue: ' + last.sig : '')
      );
    });
    return (
      '*Pizarra de frentes · ' +
      fDate(f) +
      '*\n' +
      cfg().nombre +
      ' · voladuras de la semana ' +
      tn +
      (tp ? '/' + tp : '') +
      ' · ' +
      f1(tm) +
      (tpm ? '/' + f1(tpm) : '') +
      ' m\n\n' +
      L.join('\n') +
      '\n\n_Structiar Mina_'
    );
  }
  function pzShare(text, files) {
    if (files && files.length && navigator.canShare) {
      try {
        if (navigator.canShare({ files: files, text: text })) {
          navigator.share({ files: files, text: text }).catch(function () {});
          return;
        }
      } catch (e) {}
    }
    if (navigator.share) {
      navigator.share({ text: text }).catch(function () {});
      return;
    }
    var w = window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
    if (!w) copy(text);
  }

  /* ---------- vista ---------- */
  var pzD = null;
  function pzMode() {
    var m = ui.pzM === 'p' ? 'p' : 'd',
      t = $('#pzMode');
    if (t)
      t.innerHTML = [
        ['d', 'Desarrollo · frentes'],
        ['p', 'Producción · habilitación']
      ]
        .map(function (x) {
          return (
            '<button type="button" role="tab" data-pzm="' +
            x[0] +
            '" aria-selected="' +
            (x[0] === m) +
            '"' +
            (x[0] === m ? ' class="on"' : '') +
            '>' +
            x[1] +
            '</button>'
          );
        })
        .join('');
    $('#pzDes').hidden = m !== 'd';
    $('#pzPro').hidden = m !== 'p';
    return m;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-pzm]');
    if (!b) return;
    ui.pzM = b.dataset.pzm;
    try {
      localStorage.setItem('structiar-pzm', ui.pzM);
    } catch (_) {}
    pzD = null;
    MINA.habD = null;
    renderPz(true);
  });
  function renderPz(full) {
    if (ui.pzM == null) {
      try {
        ui.pzM = localStorage.getItem('structiar-pzm') || 'd';
      } catch (_) {
        ui.pzM = 'd';
      }
    }
    if (pzMode() === 'p') {
      MINA.renderHab(full);
      return;
    }
    phLoad();
    var n = nowShift();
    if (!ui.pzF) ui.pzF = n.fecha;
    if (ui.pzI == null || ui.pzI >= nT()) ui.pzI = n.idx;
    var f = ui.pzF,
      i = ui.pzI,
      F = pzFrentes(f),
      pref = f + '_' + i + '_',
      hechos = F.filter(function (fr) {
        return repOf(f, i, fr.id);
      }).length,
      nf = Object.keys(PH).filter(function (k) {
        return k.indexOf(pref) === 0;
      }).length,
      c = cmpT(f, i);
    var h =
      '<div class="ph"><h3>Reporte del turno</h3><small>' +
      hechos +
      ' de ' +
      F.length +
      ' frentes</small></div>' +
      '<div class="row w pzbar"><label class="f">Fecha<input type="date" id="pzF" value="' +
      esc(f) +
      '"></label><div class="chips" role="group" aria-label="Turno">' +
      sNames()
        .slice(0, nT())
        .map(function (nm, k) {
          return (
            '<button type="button" data-pz="turno" data-i="' +
            k +
            '" aria-pressed="' +
            (k === i) +
            '"' +
            (k === i ? ' class="on"' : '') +
            '>' +
            esc(nm) +
            '</button>'
          );
        })
        .join('') +
      '</div>' +
      (f !== n.fecha || i !== n.idx
        ? '<button type="button" class="btn ghost sm" data-pz="hoy">Turno actual</button>'
        : '') +
      '</div>' +
      '<div class="gbar pzprog" role="img" aria-label="' +
      hechos +
      ' de ' +
      F.length +
      ' frentes reportados"><i style="width:' +
      (F.length ? (hechos / F.length) * 100 : 0).toFixed(0) +
      '%;background:var(--' +
      (hechos === F.length && F.length ? 'ok' : 'accent') +
      ')"></i></div>';
    if (!F.length)
      h += '<div class="empty">Agrega tus frentes activos en <a href="#mina">Mina</a> para reportar su estado.</div>';
    else
      h +=
        '<ul class="pzl">' +
        F.map(function (fr) {
          var r = repOf(f, i, fr.id),
            p = prevRep(f, i, fr.id),
            k = rid(f, i, fr.id);
          var st = r
            ? '<span class="pill ' +
              (esPar(r.act) ? 'bad' : pct(r) < 100 ? 'warn' : 'ok') +
              '">' +
              esc(actTxt(r)) +
              '</span>'
            : c <= 0
              ? '<span class="pill ' + (c < 0 ? 'bad' : 'n') + '">Falta</span>'
              : '<span class="pill n">Por venir</span>';
          var sub = r
            ? (r.sig ? 'Sigue: ' + esc(r.sig) : '') +
              (r.causa && esPar(r.act) ? (r.sig ? ' · ' : '') + esc(r.causa) : '')
            : p && p.sig
              ? 'Planificado: ' + esc(p.sig)
              : '';
          var vl = visLast(f, i, fr.id);
          if (vl) {
            if (!r) {
              st = visPill(vl);
              sub =
                'Visita ' +
                esc(vl.hora) +
                ' · ' +
                esc(visQuien(vl)) +
                (fCant(vl) ? ' · ' + esc(fCant(vl)) : '') +
                (vl.causa ? ' · ' + esc(vl.causa) : '') +
                (vl.sev ? ' · seguridad ' + esc(vFind(VSEV, vl.sev, VSEV[2])[1].toLowerCase()) : '');
            } else sub += (sub ? ' · ' : '') + 'última visita ' + esc(vl.hora);
          }
          return (
            '<li><button type="button" class="pzrow" data-pz="edit" data-fr="' +
            esc(fr.id) +
            '"' +
            (c > 0 ? ' disabled' : '') +
            '><span class="nm">' +
            esc(fr.nombre) +
            (PH[k]
              ? ' <svg class="ico-f" viewBox="0 0 24 24" role="img" aria-label="con foto"><title>Con foto</title><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>'
              : '') +
            '<small>' +
            sub +
            '</small></span>' +
            st +
            '</button></li>'
          );
        }).join('') +
        '</ul>';
    h +=
      '<div class="row w" style="margin-top:12px"><button type="button" class="btn" data-pz="share" data-s="t"' +
      (hechos ? '' : ' disabled') +
      '>Enviar parte del turno</button><button type="button" class="btn ghost" data-pz="copy" data-s="t"' +
      (hechos ? '' : ' disabled') +
      '>Copiar texto</button>' +
      '<span class="note">' +
      (nf
        ? nf + ' foto' + (nf > 1 ? 's' : '') + ' de este teléfono se adjuntan'
        : 'Las fotos que tomes aquí se adjuntan al mensaje') +
      '</span></div>';
    $('#pzRep').innerHTML = h;
    if (full || !pzD) pzForm();
    pzBoard(f);
  }
  function pzBoard(f) {
    var F = pzFrentes(f),
      T = nT(),
      tot = { rn: 0, pn: 0, rm: 0, pm: 0 },
      cum = 0,
      pl = 0,
      ns = 0,
      fr7 = Math.min(7, ((new Date(f + 'T12:00:00').getDay() + 6) % 7) + 1) / 7;
    function rc(r, p) {
      if (!p) return '';
      var x = r / (p * fr7);
      return x >= 0.95 ? 'okt' : x >= 0.75 ? 'warnt' : 'badt';
    }
    var rows = F.map(function (fr) {
      var s = pzSem(fr, f),
        P = pendFr(fr.id);
      ['rn', 'pn', 'rm', 'pm'].forEach(function (k) {
        tot[k] += s[k];
      });
      var plan = [];
      for (var i = 0; i < T; i++) {
        var p = prevRep(f, i, fr.id);
        if (p && esDis(p.sig)) plan.push(i);
      }
      var cells = '';
      for (var j = 0; j < T; j++) {
        var r = repOf(f, j, fr.id),
          pv = prevRep(f, j, fr.id),
          c = cmpT(f, j),
          cls = 'pzc',
          inner;
        if (r) {
          var ok = pv && pv.sig ? pv.sig === r.act : null;
          if (ok != null) {
            pl++;
            if (ok) cum++;
          }
          cls += esPar(r.act) ? ' par' : ok === false ? ' dif' : '';
          inner =
            '<b>' +
            esc(actTxt(r)) +
            '</b>' +
            (esPar(r.act) && r.causa ? '<small class="bad">' + esc(r.causa) + '</small>' : '') +
            (r.ej ? '<small>' + esc(r.ej) + '</small>' : '') +
            (r.sig ? '<small class="nx">→ ' + esc(r.sig) + '</small>' : '') +
            (ok === false ? '<small class="mute">plan: ' + esc(pv.sig) + '</small>' : '');
        } else if (c <= 0 && visLast(f, j, fr.id)) {
          var vj = visLast(f, j, fr.id);
          ns++;
          inner =
            '<b>' +
            esc(vj.act || 'Visita') +
            '</b><small>' +
            esc(vEst(vj.est)[1].toLowerCase()) +
            (fCant(vj) ? ' · ' + esc(fCant(vj)) : '') +
            '</small>' +
            (vj.causa ? '<small class="bad">' + esc(vj.causa) + '</small>' : '') +
            '<small class="mute">visita ' +
            esc(vj.hora) +
            '</small>';
        } else if (c <= 0) {
          ns++;
          cls += ' miss';
          inner =
            (pv && pv.sig ? '<small class="nx">plan: ' + esc(pv.sig) + '</small>' : '') +
            '<small class="bad">Sin reporte</small>';
        } else {
          cls += ' fut';
          inner = pv && pv.sig ? '<small class="nx">→ ' + esc(pv.sig) + '</small>' : '';
        }
        cells +=
          '<td class="tc" data-l="' +
          esc(sN(j)) +
          '">' +
          (c <= 0
            ? '<button type="button" class="' +
              cls +
              '" data-pz="edit" data-fr="' +
              esc(fr.id) +
              '" data-i="' +
              j +
              '" aria-label="' +
              esc(fr.nombre + ' · ' + sLabel(j)) +
              '">' +
              inner +
              '</button>'
            : '<div class="' + cls + '">' + inner + '</div>') +
          '</td>';
      }
      return (
        '<tr><th scope="row"><b>' +
        esc(fr.nombre) +
        '</b><small>' +
        esc(fr.tipo || '') +
        '</small></th>' +
        '<td class="n" data-l="Prioridad">' +
        (num(fr.prior)
          ? '<span class="pill ' +
            (num(fr.prior) === 1 ? 'bad' : num(fr.prior) === 2 ? 'warn' : 'n') +
            '">' +
            num(fr.prior) +
            '</span>'
          : '<span class="mute">—</span>') +
        '</td>' +
        '<td class="n" data-l="Vol. sem."><span class="' +
        rc(s.rn, s.pn) +
        '">' +
        s.rn +
        '</span>' +
        (s.pn ? '<span class="mute">/' + s.pn + '</span>' : '') +
        '</td>' +
        '<td class="n" data-l="Metros sem."><span class="' +
        rc(s.rm, s.pm) +
        '">' +
        f1(s.rm) +
        '</span>' +
        (s.pm ? '<span class="mute">/' + f1(s.pm) + '</span>' : '') +
        '</td>' +
        '<td data-l="Geomecánica">' +
        (fr.roca ? 'Clase ' + esc(fr.roca) : '<span class="mute">—</span>') +
        (fr.sost ? '<small>' + esc(fr.sost) + '</small>' : '') +
        '</td>' +
        '<td data-l="Geología">' +
        (fr.geol ? esc(fr.geol) : '<span class="mute">—</span>') +
        '</td>' +
        '<td class="n" data-l="Vol. día">' +
        (plan.length ? plan.map(sN).join(' ') : s.hoyN ? s.hoyN + ' plan' : '<span class="mute">—</span>') +
        '</td>' +
        cells +
        '<td class="n tr2" data-l="Real">' +
        (s.hoyT.length ? '<b class="okt">' + s.hoyT.map(sN).join(' ') + '</b>' : '<span class="mute">—</span>') +
        '</td>' +
        '<td class="tr2" data-l="Pendientes">' +
        (P.length
          ? '<a href="#plan" class="pend' +
            (P[0].dias >= 3 ? ' old' : '') +
            '" title="' +
            esc(
              P.map(function (x) {
                return x.titulo + ' (' + x.dias + ' d)';
              }).join(' · ')
            ) +
            '">' +
            P.length +
            (P[0].dias ? ' · ' + P[0].dias + ' d' : '') +
            '</a>'
          : '<span class="mute">—</span>') +
        '</td></tr>'
      );
    });
    var head =
      '<tr><th scope="col">Frente</th><th scope="col">Prior.</th><th scope="col" title="Voladuras de la semana: real / plan">Vol. sem.</th><th scope="col" title="Metros de la semana: real / plan">Metros sem.</th><th scope="col">Geomecánica</th><th scope="col">Geología</th><th scope="col" title="Turno en que se planificó volar hoy">Vol. día</th>' +
      sNames()
        .slice(0, T)
        .map(function (nm) {
          return '<th scope="col">' + esc(nm) + '</th>';
        })
        .join('') +
      '<th scope="col" title="Turno en que se voló">Real</th><th scope="col" title="Pendientes abiertos del frente · días del más antiguo">Pend.</th></tr>';
    var foot = F.length
      ? '<tr class="tot"><th scope="row">Total</th><td class="hm"></td><td class="n" data-l="Vol. sem."><b>' +
        tot.rn +
        '</b>' +
        (tot.pn ? '<span class="mute">/' + tot.pn + '</span>' : '') +
        '</td><td class="n" data-l="Metros sem."><b>' +
        f1(tot.rm) +
        '</b>' +
        (tot.pm ? '<span class="mute">/' + f1(tot.pm) + '</span>' : '') +
        '</td><td class="hm" colspan="' +
        (T + 5) +
        '"></td></tr>'
      : '';
    var s = semana(f),
      kp =
        '<div class="row w pzk"><span class="pill n">Semana ' +
        esc(fDate(s.a)) +
        ' – ' +
        esc(fDate(s.b)) +
        '</span>' +
        (pl
          ? '<span class="pill ' +
            (cum / pl >= 0.85 ? 'ok' : cum / pl >= 0.6 ? 'warn' : 'bad') +
            '">Plan del turno cumplido ' +
            cum +
            ' de ' +
            pl +
            '</span>'
          : '') +
        (ns ? '<span class="pill bad">' + ns + ' sin reporte</span>' : '') +
        '</div>';
    $('#pzBoard').innerHTML =
      '<div class="ph"><h3>Pizarra del día</h3><small>' +
      esc(fDate(f)) +
      '</small><span class="r row"><button type="button" class="btn ghost sm" data-pz="share" data-s="d"' +
      (F.length ? '' : ' disabled') +
      '>Enviar pizarra</button><button type="button" class="btn ghost sm" data-pz="copy" data-s="d"' +
      (F.length ? '' : ' disabled') +
      '>Copiar</button></span></div>' +
      kp +
      (F.length
        ? '<div class="tbl pzt" style="--tcs:' +
          (T === 3 ? 2 : 3) +
          '"><table><thead>' +
          head +
          '</thead><tbody>' +
          rows.join('') +
          foot +
          '</tbody></table></div><p class="note" style="margin:8px 0 0">Toca una celda para reportar o corregir. Los números de la semana se comparan con lo esperado a la fecha. En ámbar, lo que se hizo distinto a lo que dejó planificado el turno anterior. El plan de la semana sale de Plan; lo real, de Voladura.</p>'
        : '<div class="empty">Sin frentes activos.</div>');
  }

  /* ---------- ficha del frente ---------- */
  function pzOpen(frId, f, i) {
    var r = repOf(f, i, frId),
      p = prevRep(f, i, frId),
      vl = r ? null : visLast(f, i, frId);
    pzD = {
      fr: frId,
      f: f,
      i: i,
      act: r ? r.act : (vl && vl.act) || (p && p.sig) || '',
      pct: r
        ? pct(r)
        : vl && vl.est === 'curso' && vl.und === '%' && num(vl.cant) > 0 && num(vl.cant) < 100
          ? Math.min(75, Math.max(25, Math.round(num(vl.cant) / 25) * 25))
          : 100,
      sig: r ? r.sig || '' : '',
      causa: r ? r.causa || '' : (vl && vl.causa) || '',
      ej: r ? r.ej || '' : (vl && vl.obs) || '',
      queda: r ? r.queda || '' : '',
      seg: r ? r.seg || '' : (vl && vl.sdesc) || '',
      nuevo: !r
    };
    pzForm();
    var fm = $('#pzForm');
    if (fm) {
      fm.scrollIntoView({ block: 'start', behavior: 'smooth' });
      var h = fm.querySelector('h3');
      if (h) {
        h.setAttribute('tabindex', '-1');
        h.focus({ preventScroll: true });
      }
    }
  }
  function pzChips(k, list, sel) {
    return (
      '<div class="chips" role="group" aria-label="' +
      (k === 'act' ? 'Qué se hizo' : k === 'sig' ? 'Toca al siguiente turno' : 'Avance') +
      '">' +
      list
        .map(function (x) {
          var v = Array.isArray(x) ? x[0] : x,
            l = Array.isArray(x) ? x[1] : x;
          return (
            '<button type="button" data-pz="' +
            k +
            '" data-v="' +
            esc(v) +
            '" aria-pressed="' +
            (String(sel) === String(v)) +
            '"' +
            (String(sel) === String(v) ? ' class="on"' : '') +
            '>' +
            esc(l) +
            '</button>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function pzForm() {
    var fm = $('#pzForm');
    if (!fm) return;
    if (!pzD) {
      fm.hidden = true;
      fm.innerHTML = '';
      return;
    }
    var d = pzD,
      fr = D.frentes[d.fr];
    if (!fr) {
      pzD = null;
      fm.hidden = true;
      return;
    }
    var p = prevRep(d.f, d.i, d.fr),
      k = rid(d.f, d.i, d.fr),
      P = pendFr(d.fr),
      cy = ciclo();
    fm.hidden = false;
    fm.innerHTML =
      '<div class="ph"><h3>' +
      esc(fr.nombre) +
      '</h3><small>' +
      esc(sLabel(d.i)) +
      ' · ' +
      esc(fDate(d.f)) +
      '</small></div>' +
      (p && p.sig
        ? '<p class="note pzplan">El turno anterior dejó planificado: <b>' +
          esc(p.sig) +
          '</b>' +
          (p.queda ? ' · ' + esc(p.queda) : '') +
          '</p>'
        : '') +
      '<div class="pzq"><span class="lbl">¿Qué se hizo en el turno?</span>' +
      pzChips('act', cy, d.act) +
      '</div>' +
      '<div class="pzq"><span class="lbl">¿Cuánto avanzó esa actividad?</span>' +
      pzChips(
        'pct',
        [
          ['25', '25 %'],
          ['50', '50 %'],
          ['75', '75 %'],
          ['100', 'Terminada']
        ],
        d.pct
      ) +
      '</div>' +
      '<div class="pzq" id="pzCausaW"' +
      (esPar(d.act) ? '' : ' hidden') +
      '><label class="f">Causa de la parada<select id="pzCausa">' +
      opts(CAUSAS, d.causa, 'Elige la causa') +
      '</select></label></div>' +
      '<div class="fields" style="margin-top:12px"><label class="f full">Ejecutado<input id="pzEj" maxlength="160" value="' +
      esc(d.ej) +
      '" placeholder="Ej.: 2,4 m perforados, 26 taladros"></label>' +
      '<label class="f full">En qué quedó / observación<input id="pzQueda" maxlength="200" value="' +
      esc(d.queda) +
      '" placeholder="Ej.: queda con arranque perforado; falta agua"></label></div>' +
      '<div class="pzq"><span class="lbl">Toca al siguiente turno</span>' +
      pzChips('sig', cy, d.sig) +
      '</div>' +
      '<div class="fields" style="margin-top:12px"><label class="f full">Hallazgo de seguridad (opcional)<input id="pzSeg" maxlength="200" value="' +
      esc(d.seg) +
      '" placeholder="Ej.: roca suelta en la corona, se desató"></label></div>' +
      '<div class="row w pzfoto"><label class="btn ghost sm">' +
      (PH[k] ? 'Cambiar foto' : 'Tomar foto') +
      '<input type="file" accept="image/*" capture="environment" id="pzFoto" hidden></label>' +
      (PH[k]
        ? '<img src="' +
          phUrl(k) +
          '" alt="Foto del frente">' +
          '<button type="button" class="btn ghost sm" data-pz="fotoDel">Quitar</button>'
        : '') +
      '<span class="note">La foto queda en este teléfono y se adjunta al mensaje de WhatsApp.</span></div>' +
      '<div class="pzpend"><span class="lbl">Pendientes del frente</span>' +
      (P.length
        ? '<ul>' +
          P.map(function (x) {
            return (
              '<li><span>' +
              esc(x.titulo) +
              ' <small class="' +
              (x.dias >= 3 ? 'bad' : 'mute') +
              '">' +
              (x.dias ? x.dias + ' d' : 'hoy') +
              '</small>' +
              (x.bloq ? ' <small class="bad">bloqueado</small>' : '') +
              '</span><button type="button" class="btn ghost sm" data-pz="pendOk" data-id="' +
              esc(x.id) +
              '">Hecho</button></li>'
            );
          }).join('') +
          '</ul>'
        : '<p class="note">Sin pendientes abiertos.</p>') +
      '<div class="row w"><input id="pzPend" maxlength="120" placeholder="Nuevo pendiente: Ej.: retirar barricada" aria-label="Nuevo pendiente"><button type="button" class="btn ghost sm" data-pz="pendAdd">Agregar</button></div></div>' +
      '<div class="row w" style="margin-top:14px"><button class="btn" type="submit">Guardar</button><button class="btn ghost" type="button" data-pz="saveNext">Guardar y siguiente</button><button class="btn ghost" type="button" data-pz="cancel">Cancelar</button>' +
      (!d.nuevo
        ? ui.confirm === 'pz'
          ? '<span class="confirm" style="margin-left:auto"><button class="btn danger sm" type="button" data-pz="del">Sí, borrar</button><button class="btn ghost sm" type="button" data-act="noConfirm">No</button></span>'
          : '<button class="btn ghost" type="button" data-pz="askDel" style="margin-left:auto">Borrar</button>'
        : '') +
      '</div>';
  }
  function pzRead() {
    if (!pzD) return;
    [
      ['ej', 'pzEj'],
      ['queda', 'pzQueda'],
      ['seg', 'pzSeg'],
      ['causa', 'pzCausa']
    ].forEach(function (x) {
      var el = $('#' + x[1]);
      if (el) pzD[x[0]] = el.value.trim();
    });
  }
  function pzSave(next) {
    pzRead();
    var d = pzD;
    if (!d) return false;
    if (!MINA.canWrite) {
      toast('Tu acceso es de solo lectura.');
      return false;
    }
    if (!d.act) {
      toast('Elige qué se hizo en el turno');
      return false;
    }
    if (esPar(d.act) && !d.causa) {
      toast('Indica la causa de la parada');
      var s = $('#pzCausa');
      if (s) s.focus();
      return false;
    }
    var o = {
      id: rid(d.f, d.i, d.fr),
      fecha: d.f,
      i: d.i,
      frente: d.fr,
      act: d.act,
      pct: esPar(d.act) ? 100 : num(d.pct) || 100,
      ej: d.ej,
      queda: d.queda,
      sig: d.sig,
      causa: esPar(d.act) ? d.causa : '',
      seg: d.seg
    };
    if (PH[o.id]) o.foto = 1;
    put('reportes', o);
    var F = pzFrentes(d.f),
      nx = null;
    if (next) {
      var ix = F.map(function (x) {
        return x.id;
      }).indexOf(d.fr);
      for (var j = 1; j <= F.length && !nx; j++) {
        var c = F[(ix + j) % F.length];
        if (c.id !== d.fr && !repOf(d.f, d.i, c.id)) nx = c;
      }
    }
    ui.confirm = null;
    if (nx) {
      toast('Guardado. Sigue: ' + nx.nombre);
      pzOpen(nx.id, d.f, d.i);
    } else {
      pzD = null;
      pzForm();
      toast(next ? 'Guardado. Todos los frentes del turno están reportados.' : 'Estado del frente guardado');
    }
    schedule();
    return true;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-pz]');
    if (!b || b.disabled) return;
    var a = b.dataset.pz;
    if (a === 'turno') {
      ui.pzI = +b.dataset.i;
      pzD = null;
      MINA.habD = null;
      renderPz(true);
      return;
    }
    if (a === 'hoy') {
      var n = nowShift();
      ui.pzF = n.fecha;
      ui.pzI = n.idx;
      pzD = null;
      MINA.habD = null;
      renderPz(true);
      return;
    }
    if (a === 'edit') {
      if (!MINA.canWrite) {
        toast('Tu acceso es de solo lectura.');
        return;
      }
      ui.confirm = null;
      pzOpen(b.dataset.fr, ui.pzF, b.dataset.i != null ? +b.dataset.i : ui.pzI);
      return;
    }
    if (a === 'share' || a === 'copy') {
      var f = ui.pzF,
        i = ui.pzI,
        t = b.dataset.s === 'd' ? pzTxtDia(f) : pzTxtTurno(f, i);
      if (a === 'copy') {
        copy(t);
        return;
      }
      pzShare(t, b.dataset.s === 'd' ? fotosDe(f + '_') : fotosDe(f + '_' + i + '_'));
      return;
    }
    if (!pzD) return;
    if (a === 'act' || a === 'sig' || a === 'pct') {
      pzD[a] = pzD[a] === b.dataset.v && a !== 'pct' ? '' : b.dataset.v;
      b.parentNode.querySelectorAll('button').forEach(function (x) {
        var on = x.dataset.v === String(pzD[a]);
        x.classList.toggle('on', on);
        x.setAttribute('aria-pressed', on);
      });
      if (a === 'act') {
        var w = $('#pzCausaW');
        if (w) w.hidden = !esPar(pzD.act);
      }
      return;
    }
    if (a === 'cancel') {
      pzD = null;
      ui.confirm = null;
      pzForm();
      return;
    }
    if (a === 'saveNext') {
      pzSave(true);
      return;
    }
    if (a === 'askDel') {
      pzRead();
      ui.confirm = 'pz';
      pzForm();
      return;
    }
    if (a === 'del') {
      var k = rid(pzD.f, pzD.i, pzD.fr);
      del('reportes', k);
      phDel(k);
      pzD = null;
      ui.confirm = null;
      pzForm();
      toast('Reporte borrado');
      return;
    }
    if (a === 'fotoDel') {
      pzRead();
      phDel(rid(pzD.f, pzD.i, pzD.fr));
      pzForm();
      return;
    }
    if (a === 'pendOk') {
      pzRead();
      patch('tareas', b.dataset.id, { col: 'hecho' });
      setTimeout(pzForm, 0);
      toast('Pendiente cerrado');
      return;
    }
    if (a === 'pendAdd') {
      pzRead();
      var inp = $('#pzPend'),
        tt = inp ? inp.value.trim() : '';
      if (!tt) {
        if (inp) inp.focus();
        return;
      }
      put('tareas', {
        id: uid(),
        titulo: tt.slice(0, 120),
        frente: pzD.fr,
        tipo: 'Acción',
        col: 'hacer',
        resp: '',
        prio: 'P2',
        bloq: '',
        fecha: pzD.f,
        origen: 'Pizarra de frentes · ' + sLabel(pzD.i)
      });
      setTimeout(function () {
        pzForm();
        var x = $('#pzPend');
        if (x) x.focus();
      }, 0);
      return;
    }
  });
  document.addEventListener('submit', function (e) {
    if (!e.target || e.target.id !== 'pzForm') return;
    e.preventDefault();
    pzSave(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target && e.target.id === 'pzPend') {
      e.preventDefault();
      var b = document.querySelector('[data-pz=pendAdd]');
      if (b) b.click();
    }
  });
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (!el) return;
    if (el.id === 'pzF' && /^\d{4}-\d{2}-\d{2}$/.test(el.value)) {
      ui.pzF = el.value;
      pzD = null;
      MINA.habD = null;
      renderPz(true);
      return;
    }
    if (el.id === 'pzFoto' && el.files && el.files[0] && pzD) {
      pzRead();
      var d = pzD;
      shrinkImg(el.files[0]).then(
        function (b) {
          phPut(rid(d.f, d.i, d.fr), b);
          if (pzD === d) pzForm();
          schedule();
        },
        function () {
          toast('No se pudo leer la foto');
        }
      );
    }
  });

  /* lo que usan otros archivos */
  Object.assign(MINA, {
    ciclo: ciclo,
    CICLO_DEF: CICLO_DEF,
    cmpT: cmpT,
    esDis: esDis,
    esPar: esPar,
    frentesTxt: frentesTxt,
    nT: nT,
    pzFrentes: pzFrentes,
    pzShare: pzShare,
    renderPz: renderPz,
    repOf: repOf,
    sN: sN
  });
})();
