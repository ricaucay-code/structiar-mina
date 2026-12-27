/* Planificación: habilitación de unidades de producción */
(function () {
  'use strict';
  var MINA = window.MINA;
  var $ = MINA.$,
    arr = MINA.arr,
    CAUSAS = MINA.CAUSAS,
    cfg = MINA.cfg,
    copy = MINA.copy,
    D = MINA.D,
    esc = MINA.esc,
    fDate = MINA.fDate,
    num = MINA.num,
    opts = MINA.opts,
    toast = MINA.toast,
    ui = MINA.ui,
    uid = MINA.uid,
    clean = MINA.clean,
    del = MINA.del,
    put = MINA.put,
    putCfg = MINA.putCfg,
    schedule = MINA.schedule,
    nowShift = MINA.nowShift,
    sLabel = MINA.sLabel,
    sNames = MINA.sNames,
    cmpT = MINA.cmpT,
    esDis = MINA.esDis,
    nT = MINA.nT,
    pzShare = MINA.pzShare,
    sN = MINA.sN;

  /* ================= HABILITACIÓN DE PRODUCCIÓN ================= */
  /* Matriz por unidad de producción (cámara, veta, barrenos largos, banco u otro tipo que defina la mina):
   cada unidad recorre su secuencia de pasos con acrónimos propios de la mina (R = rezaga, S = sostenimiento…).
   Cada paso queda OK, parcial, X (no habilitado) o NA, con nota. Un paso se puede repetir dentro del ciclo
   (p. ej. una rezaga adicional porque la roca es de mala calidad y cae). S/M = sin movimiento en el turno.
   El ciclo abierto vive en la unidad (colección no recortada por fecha); al cerrarlo se archiva en 'habil'. */
  var HAB_COD = [
    ['T', 'Topografía / marcado'],
    ['P', 'Perforación'],
    ['PBL', 'Perforación de barrenos largos'],
    ['C', 'Carguío'],
    ['V', 'Voladura'],
    ['VE', 'Ventilación'],
    ['D', 'Desatado'],
    ['R', 'Rezaga'],
    ['S', 'Sostenimiento'],
    ['SH', 'Shotcrete'],
    ['RL', 'Relleno'],
    ['M', 'Muestreo']
  ];
  var HAB_TIP = [
    ['Cámara', ['T', 'P', 'C', 'V', 'VE', 'D', 'R', 'S']],
    ['Veta (corte y relleno)', ['P', 'C', 'V', 'VE', 'D', 'R', 'S', 'RL']],
    ['Barrenos largos', ['T', 'PBL', 'C', 'V', 'VE', 'R']],
    ['Banco / rebaje', ['P', 'C', 'V', 'VE', 'R']]
  ];
  var HAB_E = { ok: ['OK', 'Hecho'], p: ['½', 'Parcial'], x: ['X', 'No habilitado'], na: ['NA', 'No aplica'] };
  var HAB_MOT = ['Roca de mala calidad / caída', 'Sobretamaño o voladura deficiente', 'Derrame en la vía', 'Otro'];
  var CODRE = /^[A-Za-z0-9ÑñÁÉÍÓÚáéíóú][A-Za-z0-9ÑñÁÉÍÓÚáéíóú\/+.]{0,5}$/,
    FRE = /^\d{4}-\d{2}-\d{2}$/;
  function habCode(c) {
    c = String(c == null ? '' : c)
      .trim()
      .toUpperCase();
    return CODRE.test(c) && c !== 'S/M' ? c : '';
  }
  function habCfg() {
    var h = cfg().hab || {},
      cod = [],
      m = {};
    (Array.isArray(h.cod) ? h.cod : []).forEach(function (x) {
      if (!Array.isArray(x)) return;
      var c = habCode(x[0]),
        n = String(x[1] == null ? '' : x[1])
          .trim()
          .slice(0, 40);
      if (c && n && !m[c] && cod.length < 30) {
        m[c] = n;
        cod.push([c, n]);
      }
    });
    if (!cod.length)
      HAB_COD.forEach(function (x) {
        m[x[0]] = x[1];
        cod.push(x);
      });
    function sq(a) {
      var o = [];
      (Array.isArray(a) ? a : []).forEach(function (c) {
        c = habCode(c);
        if (c && m[c] && o.length < 16) o.push(c);
      });
      return o;
    }
    var tip = [];
    (Array.isArray(h.tip) ? h.tip : []).forEach(function (x) {
      if (!Array.isArray(x)) return;
      var n = String(x[0] == null ? '' : x[0])
          .trim()
          .slice(0, 40),
        s = sq(x[1]);
      if (
        n &&
        s.length &&
        tip.length < 12 &&
        !tip.some(function (t) {
          return t[0] === n;
        })
      )
        tip.push([n, s]);
    });
    if (!tip.length)
      HAB_TIP.forEach(function (t) {
        var s = sq(t[1]);
        if (s.length) tip.push([t[0], s]);
      });
    if (!tip.length)
      tip.push([
        'Unidad',
        cod.slice(0, 8).map(function (x) {
          return x[0];
        })
      ]);
    return { cod: cod, m: m, tip: tip, sq: sq, planv: String(h.planv == null ? '' : h.planv).slice(0, 40) };
  }
  function habN(c) {
    return habCfg().m[c] || c;
  }
  function habEsVol(c) {
    return c === 'V' || esDis(habN(c));
  }
  function habTipo(u) {
    var H = habCfg();
    return (
      H.tip.filter(function (t) {
        return t[0] === u.tipo;
      })[0] || null
    );
  }
  function habSeq(u) {
    var H = habCfg(),
      own = H.sq(u.seqP);
    if (own.length) return own;
    var t = habTipo(u);
    return (t || H.tip[0])[1].slice();
  }
  function habCur(u) {
    var c = u.cur;
    if (c && Array.isArray(c.seq) && c.seq.length) return c;
    return { seq: habSeq(u), st: {}, ex: [], ini: '' };
  }
  function habDone(e) {
    return e === 'ok' || e === 'na';
  }
  function habNext(c) {
    for (var p = 0; p < c.seq.length; p++) {
      var s = c.st[p];
      if (!s || !habDone(s.e)) return p;
    }
    return -1;
  }
  function habComp(c) {
    return (
      habNext(c) < 0 &&
      c.ex.every(function (x) {
        return habDone(x.e);
      })
    );
  }
  function habUnis() {
    return arr('unidades')
      .filter(function (u) {
        return u.activo !== false;
      })
      .sort(function (a, b) {
        return (num(a.prior) || 9) - (num(b.prior) || 9) || String(a.nombre).localeCompare(String(b.nombre));
      });
  }
  function habMov(u, f, i) {
    return (u.log || []).filter(function (l) {
      return l.f === f && l.i === i;
    });
  }
  function habSM(u, f, i) {
    var s = (u.sm || {})[f + '_' + i];
    return s && !habMov(u, f, i).length ? s : null;
  }
  /* saneo de lo que escriben otros miembros: solo códigos válidos, estados de una lista cerrada y textos cortos */
  function fixUni(o) {
    o.seqP = Array.isArray(o.seqP) ? o.seqP.map(habCode).filter(Boolean).slice(0, 16) : [];
    function st(x) {
      if (!x || typeof x !== 'object') return null;
      var e = HAB_E[x.e] ? x.e : null;
      if (!e) return null;
      return {
        e: e,
        nota: String(x.nota == null ? '' : x.nota).slice(0, 200),
        f: FRE.test(x.f) ? x.f : '',
        i: num(x.i)
      };
    }
    var c = o.cur;
    if (c && typeof c === 'object' && !Array.isArray(c)) {
      var seq = (Array.isArray(c.seq) ? c.seq : []).map(habCode).filter(Boolean).slice(0, 16),
        S = {};
      if (c.st && typeof c.st === 'object')
        Object.keys(c.st).forEach(function (k) {
          if (/^\d{1,2}$/.test(k) && +k < seq.length) {
            var v = st(c.st[k]);
            if (v) S[k] = v;
          }
        });
      var ex = (Array.isArray(c.ex) ? c.ex : [])
        .slice(0, 20)
        .map(function (x) {
          if (!x || typeof x !== 'object') return null;
          var cc = habCode(x.c);
          if (!cc) return null;
          var v = st(x) || { e: '', nota: '', f: '', i: 0 };
          v.c = cc;
          v.tras = Math.max(0, Math.min(seq.length - 1, Math.round(num(x.tras))));
          v.mot = String(x.mot == null ? '' : x.mot).slice(0, 60);
          return v;
        })
        .filter(Boolean);
      o.cur = seq.length ? { seq: seq, st: S, ex: ex, ini: FRE.test(c.ini) ? c.ini : '' } : null;
    } else o.cur = null;
    o.log = (Array.isArray(o.log) ? o.log : [])
      .slice(-80)
      .map(function (l) {
        if (!l || typeof l !== 'object') return null;
        var cc = habCode(l.c);
        return cc && FRE.test(l.f) ? { f: l.f, i: num(l.i), c: cc, e: HAB_E[l.e] ? l.e : '', x: l.x ? 1 : 0 } : null;
      })
      .filter(Boolean);
    var sm = {};
    if (o.sm && typeof o.sm === 'object')
      Object.keys(o.sm)
        .slice(-40)
        .forEach(function (k) {
          if (/^\d{4}-\d{2}-\d{2}_\d$/.test(k)) {
            var v = o.sm[k];
            sm[k] = { c: String((v && v.c) || '').slice(0, 60), nota: String((v && v.nota) || '').slice(0, 200) };
          }
        });
    o.sm = sm;
  }
  function fixHabil(o) {
    var u = { cur: { seq: o.seq, st: o.st, ex: o.ex, ini: o.ini } };
    fixUni(u);
    var c = u.cur || { seq: [], st: {}, ex: [], ini: '' };
    o.seq = c.seq;
    o.st = c.st;
    o.ex = c.ex;
    o.ini = c.ini;
    o.k = num(o.k);
  }

  MINA.habD = null;
  var habU = null;

  function habChip(c, s, nx, attrs, extra) {
    var e = (s && s.e) || '';
    return (
      '<button type="button" class="hc ' +
      (e ? 'e-' + e : '') +
      (nx ? ' nx' : '') +
      (extra ? ' xt' : '') +
      '" ' +
      attrs +
      ' aria-label="' +
      esc(
        habN(c) +
          (extra ? ' adicional' : '') +
          ': ' +
          (e ? HAB_E[e][1] : 'pendiente') +
          (s && s.nota ? ' · ' + s.nota : '')
      ) +
      '" title="' +
      esc(habN(c) + (s && s.nota ? ' · ' + s.nota : '')) +
      '">' +
      (extra ? '+' : '') +
      esc(c) +
      (e && e !== 'ok' ? '<i>' + HAB_E[e][0] + '</i>' : '') +
      '</button>'
    );
  }
  function habRow(u, f, i) {
    var c = habCur(u),
      nx = habNext(c),
      h = '',
      fut = cmpT(f, i) > 0;
    for (var p = 0; p < c.seq.length; p++) {
      h += habChip(
        c.seq[p],
        c.st[p],
        p === nx && !fut,
        'data-hb="step" data-u="' + esc(u.id) + '" data-p="' + p + '"' + (fut ? ' disabled' : '')
      );
      c.ex.forEach(function (x, j) {
        if (x.tras === p)
          h += habChip(
            x.c,
            x,
            false,
            'data-hb="step" data-u="' + esc(u.id) + '" data-x="' + j + '"' + (fut ? ' disabled' : ''),
            true
          );
      });
    }
    var mv = habMov(u, f, i),
      sm = habSM(u, f, i),
      past = cmpT(f, i) < 0,
      N = num(u.N),
      n = num(u.n),
      comp = habComp(c),
      t = habTipo(u);
    var turno = mv.length
      ? '<span class="hmv">' +
        mv
          .map(function (l) {
            return esc(l.c) + (l.e && l.e !== 'ok' ? ' ' + HAB_E[l.e][0] : '');
          })
          .join(' · ') +
        '</span>'
      : sm
        ? '<span class="pill bad" title="' +
          esc(sm.c + (sm.nota ? ' · ' + sm.nota : '')) +
          '">S/M · ' +
          esc(sm.c) +
          '</span>'
        : past
          ? '<span class="pill warn">S/M sin registro</span>'
          : fut
            ? ''
            : '<span class="mute">sin registro aún</span>';
    return (
      '<li class="hrow' +
      (sm || (!mv.length && past) ? ' sm' : '') +
      '"><div class="hn"><b>' +
      esc(u.nombre) +
      '</b><small>' +
      esc((t ? t[0] : u.tipo || 'Unidad') + (u.zona ? ' · ' + u.zona : '')) +
      '</small>' +
      (N
        ? '<span class="hvol" title="Voladuras del plan">Vol. ' +
          n +
          '/' +
          N +
          '<span class="gbar"><i style="width:' +
          Math.min(100, (n / N) * 100).toFixed(0) +
          '%"></i></span></span>'
        : n
          ? '<span class="hvol">Vol. ' + n + '</span>'
          : '') +
      '</div>' +
      '<div class="hseq" role="group" aria-label="Secuencia de ' +
      esc(u.nombre) +
      '">' +
      h +
      '</div>' +
      '<div class="hturno"><span class="lbl">' +
      esc(sN(i)) +
      '</span>' +
      turno +
      (!fut && MINA.canWrite
        ? '<span class="row">' +
          (mv.length
            ? ''
            : '<button type="button" class="btn ghost sm" data-hb="sm" data-u="' +
              esc(u.id) +
              '">' +
              (sm ? 'Editar S/M' : 'S/M') +
              '</button>') +
          (comp
            ? '<button type="button" class="btn sm" data-hb="cierra" data-u="' + esc(u.id) + '">Cerrar ciclo</button>'
            : '') +
          '</span>'
        : '') +
      '</div></li>'
    );
  }
  function renderHab(full) {
    var n = nowShift();
    if (!ui.pzF) ui.pzF = n.fecha;
    if (ui.pzI == null || ui.pzI >= nT()) ui.pzI = n.idx;
    var f = ui.pzF,
      i = ui.pzI,
      U = habUnis(),
      H = habCfg();
    var mov = U.filter(function (u) {
        return habMov(u, f, i).length;
      }).length,
      smN = U.filter(function (u) {
        return habSM(u, f, i);
      }).length,
      sinR = U.length - mov - smN,
      usados = {};
    U.forEach(function (u) {
      habCur(u).seq.forEach(function (c) {
        usados[c] = 1;
      });
    });
    var h =
      '<div class="ph"><h3>Habilitación de producción</h3><small>' +
      esc(fDate(f)) +
      (H.planv ? ' · plan ' + esc(H.planv) : '') +
      '</small></div>' +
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
      '</div>';
    if (!U.length) {
      h +=
        '<p class="empty">Aún no hay unidades de producción. Agrega la primera abajo: elige el tipo (cámara, veta, barrenos largos o los que definas en <a href="#mina">Mina</a>) y su secuencia sale sola, con los acrónimos de tu mina.</p>';
    } else {
      h +=
        '<div class="row w pzk"><span class="pill ok">' +
        mov +
        ' con movimiento</span>' +
        (smN ? '<span class="pill bad">' + smN + ' S/M</span>' : '') +
        (sinR ? '<span class="pill ' + (cmpT(f, i) < 0 ? 'warn' : '') + '">' + sinR + ' sin registro</span>' : '') +
        '</div>' +
        '<ul class="hl">' +
        U.map(function (u) {
          return habRow(u, f, i);
        }).join('') +
        '</ul>' +
        '<p class="hleg">' +
        Object.keys(usados)
          .map(function (c) {
            return '<span><b>' + esc(c) + '</b> ' + esc(habN(c)) + '</span>';
          })
          .join('') +
        '<span><b>S/M</b> Sin movimiento</span><span class="hc e-ok sm">OK</span><span class="hc e-p sm">½</span><span class="hc e-x sm">X</span><span class="hc e-na sm">NA</span><span class="hc nx sm">sigue</span></p>' +
        '<div class="row w" style="margin-top:12px"><button type="button" class="btn" data-hb="share">Enviar por WhatsApp</button><button type="button" class="btn ghost" data-hb="copy">Copiar texto</button></div>';
    }
    $('#habRep').innerHTML = h;
    if (full) {
      habForm();
      habUniForm();
    }
    habUniList();
  }
  /* ---------- edición de un paso ---------- */
  function habOpen(uId, p, x) {
    var u = D.unidades[uId];
    if (!u) return;
    var c = habCur(u),
      s = x != null ? c.ex[x] : c.st[p];
    if (x != null && !s) return;
    MINA.habD = {
      u: uId,
      p: x != null ? s.tras : p,
      x: x,
      c: x != null ? s.c : c.seq[p],
      e: (s && s.e) || '',
      nota: (s && s.nota) || '',
      mot: x != null ? s.mot || '' : '',
      rep: false,
      f: ui.pzF,
      i: ui.pzI
    };
    habForm();
    var fm = $('#habForm');
    if (fm) {
      fm.scrollIntoView({ block: 'start', behavior: 'smooth' });
      var hh = fm.querySelector('h3');
      if (hh) {
        hh.setAttribute('tabindex', '-1');
        hh.focus({ preventScroll: true });
      }
    }
  }
  function habChips(k, list, sel) {
    return (
      '<div class="chips" role="group">' +
      list
        .map(function (x) {
          return (
            '<button type="button" data-hb="' +
            k +
            '" data-v="' +
            esc(x[0]) +
            '" aria-pressed="' +
            (sel === x[0]) +
            '"' +
            (sel === x[0] ? ' class="on"' : '') +
            '>' +
            esc(x[1]) +
            '</button>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function habForm() {
    var fm = $('#habForm');
    if (!fm) return;
    if (!MINA.habD) {
      fm.hidden = true;
      fm.innerHTML = '';
      return;
    }
    var d = MINA.habD,
      u = D.unidades[d.u];
    if (!u) {
      MINA.habD = null;
      fm.hidden = true;
      return;
    }
    fm.hidden = false;
    if (d.sm) {
      var s = (u.sm || {})[d.f + '_' + d.i] || {};
      fm.innerHTML =
        '<div class="ph"><h3>' +
        esc(u.nombre) +
        ' · S/M</h3><small>Sin movimiento · ' +
        esc(sLabel(d.i)) +
        ' · ' +
        esc(fDate(d.f)) +
        '</small></div>' +
        '<div class="fields"><label class="f">Causa<select id="hbCausa">' +
        opts(CAUSAS, d.causa != null ? d.causa : s.c || '', 'Elige la causa') +
        '</select></label><label class="f full">Nota (opcional)<input id="hbNota" maxlength="200" value="' +
        esc(d.nota != null ? d.nota : s.nota || '') +
        '" placeholder="Ej.: esperando relleno del tajo vecino"></label></div>' +
        '<div class="row w" style="margin-top:14px"><button class="btn" type="submit">Guardar S/M</button><button class="btn ghost" type="button" data-hb="cancel">Cancelar</button>' +
        (s.c
          ? '<button class="btn ghost" type="button" data-hb="smDel" style="margin-left:auto">Quitar S/M</button>'
          : '') +
        '</div>';
      return;
    }
    var c = habCur(u),
      tot = c.seq.length;
    fm.innerHTML =
      '<div class="ph"><h3>' +
      esc(u.nombre) +
      ' · ' +
      esc(d.c) +
      ' ' +
      esc(habN(d.c)) +
      (d.x != null ? ' adicional' : '') +
      '</h3><small>' +
      (d.x != null ? 'repetición tras el paso ' + (d.p + 1) : 'paso ' + (d.p + 1) + ' de ' + tot) +
      ' · ' +
      esc(sLabel(d.i)) +
      ' · ' +
      esc(fDate(d.f)) +
      '</small></div>' +
      (d.x != null && d.mot ? '<p class="note pzplan">Motivo de la repetición: <b>' + esc(d.mot) + '</b></p>' : '') +
      '<div class="pzq"><span class="lbl">Estado</span>' +
      habChips(
        'e',
        [
          ['ok', 'OK · hecho'],
          ['p', '½ · parcial'],
          ['x', 'X · no habilitado'],
          ['na', 'NA · no aplica']
        ],
        d.e
      ) +
      '</div>' +
      '<div class="fields" style="margin-top:12px"><label class="f full">Nota<input id="hbNota" maxlength="200" value="' +
      esc(d.nota) +
      '" placeholder="' +
      (d.c === 'R' ? 'Ej.: 60 % rezagado, queda material en la corona' : 'Ej.: falta aire en el nivel') +
      '"></label></div>' +
      (d.x == null
        ? '<div class="pzq"><span class="lbl">¿Hay que repetir este paso? (p. ej. rezaga adicional porque la roca cae)</span>' +
          '<div class="row w"><select id="hbMot" aria-label="Motivo de la repetición">' +
          opts(HAB_MOT, d.mot, 'Motivo') +
          '</select><button type="button" class="btn ghost sm" data-hb="rep">Agregar ' +
          esc(d.c) +
          ' adicional</button></div></div>'
        : '') +
      '<div class="row w" style="margin-top:14px"><button class="btn" type="submit">Guardar</button><button class="btn ghost" type="button" data-hb="cancel">Cancelar</button>' +
      (d.e ? '<button class="btn ghost" type="button" data-hb="clr">Dejar pendiente</button>' : '') +
      (d.x != null
        ? '<button class="btn ghost" type="button" data-hb="exDel" style="margin-left:auto">Quitar repetición</button>'
        : '') +
      '</div>';
  }
  function habRead() {
    if (!MINA.habD) return;
    var n = $('#hbNota');
    if (n) MINA.habD.nota = n.value.trim();
    var m = $('#hbMot');
    if (m) MINA.habD.mot = m.value;
    var c = $('#hbCausa');
    if (c) MINA.habD.causa = c.value;
  }
  function habLog(u, f, i, c, e, x) {
    var L = (u.log || []).filter(function (l) {
      return !(l.f === f && l.i === i && l.c === c && !!l.x === !!x);
    });
    L.push({ f: f, i: i, c: c, e: e, x: x ? 1 : 0 });
    u.log = L.slice(-80);
    if (u.sm) delete u.sm[f + '_' + i];
  }
  function habSave(clear) {
    habRead();
    var d = MINA.habD;
    if (!d) return;
    if (!MINA.canWrite) {
      toast('Tu acceso es de solo lectura.');
      return;
    }
    var u0 = D.unidades[d.u];
    if (!u0) return;
    var u = clean(u0);
    u.sm = u.sm || {};
    if (d.sm) {
      if (!d.causa) {
        toast('Elige la causa del S/M');
        var cs = $('#hbCausa');
        if (cs) cs.focus();
        return;
      }
      u.sm[d.f + '_' + d.i] = { c: d.causa, nota: d.nota };
      put('unidades', u);
      MINA.habD = null;
      habForm();
      toast('S/M guardado');
      schedule();
      return;
    }
    var e = clear ? '' : d.e;
    if (!clear && !e) {
      toast('Elige el estado del paso');
      return;
    }
    var c = habCur(u);
    c = clean(c);
    if (!c.ini) c.ini = d.f;
    var prev;
    var rec = e ? { e: e, nota: d.nota, f: d.f, i: d.i } : null;
    if (d.x != null) {
      var x = c.ex[d.x];
      if (!x) return;
      prev = x.e;
      c.ex[d.x] = Object.assign({ c: x.c, tras: x.tras, mot: x.mot }, rec || { e: '', nota: '', f: '', i: 0 });
    } else {
      prev = c.st[d.p] && c.st[d.p].e;
      if (rec) c.st[d.p] = rec;
      else delete c.st[d.p];
    }
    if (rec) habLog(u, d.f, d.i, d.c, e, d.x != null);
    if (habEsVol(d.c) && d.x == null) {
      if (e === 'ok' && prev !== 'ok') u.n = num(u.n) + 1;
      else if (e !== 'ok' && prev === 'ok') u.n = Math.max(0, num(u.n) - 1);
    }
    u.cur = c;
    put('unidades', u);
    MINA.habD = null;
    habForm();
    toast(habComp(c) ? 'Ciclo completo: ciérralo para empezar el siguiente' : 'Guardado');
    schedule();
  }
  function habRep() {
    habRead();
    var d = MINA.habD;
    if (!d || d.x != null) return;
    if (!d.mot) {
      toast('Elige el motivo de la repetición');
      var m = $('#hbMot');
      if (m) m.focus();
      return;
    }
    var u = clean(D.unidades[d.u]),
      c = clean(habCur(u));
    if (!c.ini) c.ini = d.f;
    if (c.ex.length >= 20) {
      toast('Máximo 20 repeticiones por ciclo');
      return;
    }
    c.ex.push({ c: d.c, tras: d.p, mot: d.mot, e: '', nota: '', f: '', i: 0 });
    u.cur = c;
    put('unidades', u);
    var j = c.ex.length - 1;
    MINA.habD = null;
    toast(d.c + ' adicional agregada');
    setTimeout(function () {
      habOpen(d.u, null, j);
    }, 0);
    schedule();
  }
  function habCierra(uId) {
    var u = clean(D.unidades[uId]);
    if (!u) return;
    var c = habCur(u);
    if (!habComp(c)) {
      toast('Aún hay pasos pendientes');
      return;
    }
    var k = num(u.k) || 1,
      f = ui.pzF;
    put('habil', {
      id: (u.id + '_' + k).slice(0, 64),
      unidad: u.id,
      k: k,
      fecha: f,
      ini: c.ini || f,
      seq: c.seq,
      st: c.st,
      ex: c.ex
    });
    u.k = k + 1;
    u.cur = { seq: habSeq(u), st: {}, ex: [], ini: '' };
    put('unidades', u);
    toast(
      num(u.N) && num(u.n) >= num(u.N)
        ? u.nombre + ' completó las ' + num(u.N) + ' voladuras del plan'
        : 'Ciclo ' + k + ' cerrado. Empieza el ciclo ' + (k + 1)
    );
    schedule();
  }
  /* ---------- texto para WhatsApp ---------- */
  function habTxt(f, i) {
    var U = habUnis(),
      L = [],
      sm = [],
      sin = [],
      rep = [],
      us = {};
    U.forEach(function (u) {
      var mv = habMov(u, f, i),
        c = habCur(u),
        nx = habNext(c),
        s = habSM(u, f, i),
        vol = num(u.N) ? ' · vol ' + num(u.n) + '/' + num(u.N) : '';
      mv.forEach(function (l) {
        us[l.c] = 1;
      });
      if (nx >= 0) us[c.seq[nx]] = 1;
      if (mv.length)
        L.push(
          '• ' +
            u.nombre +
            vol +
            ': ' +
            mv
              .map(function (l) {
                return (l.x ? '+' : '') + l.c + (l.e && l.e !== 'ok' ? ' ' + HAB_E[l.e][0] : '');
              })
              .join(', ') +
            (nx >= 0 ? ' → sigue ' + c.seq[nx] : habComp(c) ? ' → ciclo completo' : '')
        );
      else if (s) sm.push(u.nombre + ' (' + s.c + (s.nota ? ': ' + s.nota : '') + ')');
      else sin.push(u.nombre);
      c.ex.forEach(function (x) {
        if (x.f === f && x.i === i)
          rep.push(u.nombre + ': ' + x.c + ' adicional por ' + String(x.mot || '').toLowerCase());
      });
      Object.keys(c.st).forEach(function (p) {
        var z = c.st[p];
        if (z.e === 'x' && z.nota) rep.push(u.nombre + ': ' + c.seq[p] + ' X · ' + z.nota);
      });
    });
    var t =
      '*Producción · ' +
      sLabel(i) +
      ' · ' +
      fDate(f) +
      '*' +
      (habCfg().planv ? ' · plan ' + habCfg().planv : '') +
      '\n' +
      (L.join('\n') || 'Sin movimiento registrado.');
    if (sm.length) t += '\n\n*S/M:* ' + sm.join('; ');
    if (sin.length) t += '\n*Sin registro:* ' + sin.join(', ');
    if (rep.length)
      t +=
        '\n\n*Novedades:*\n' +
        rep
          .map(function (x) {
            return '• ' + x;
          })
          .join('\n');
    var k = Object.keys(us);
    if (k.length)
      t +=
        '\n\n_' +
        k
          .map(function (c) {
            return c + ' = ' + habN(c);
          })
          .join(', ') +
        ', S/M = sin movimiento_';
    return t;
  }
  /* ---------- unidades de producción ---------- */
  function habUniList() {
    var box = $('#habUni');
    if (!box) return;
    var all = arr('unidades').sort(function (a, b) {
      return (a.activo === false) - (b.activo === false) || String(a.nombre).localeCompare(String(b.nombre));
    });
    box.innerHTML =
      '<div class="ph"><h3>Unidades de producción</h3><small>cámaras, vetas, barrenos largos o el tipo que uses</small><span class="r">' +
      (MINA.canWrite ? '<button type="button" class="btn sm" data-hb="uNew">Agregar unidad</button>' : '') +
      '</span></div>' +
      (all.length
        ? '<ul class="pzl">' +
          all
            .map(function (u) {
              var c = habCur(u),
                t = habTipo(u);
              return (
                '<li><button type="button" class="pzrow" data-hb="uEdit" data-u="' +
                esc(u.id) +
                '"' +
                (MINA.canWrite ? '' : ' disabled') +
                '><span class="nm">' +
                esc(u.nombre) +
                (u.activo === false ? ' <span class="pill">inactiva</span>' : '') +
                '<small>' +
                esc((t ? t[0] : u.tipo || '') + ' · ' + c.seq.join(' → ')) +
                (u.seqP && u.seqP.length ? ' (propia)' : '') +
                '</small></span><span class="mute" style="font-size:12.5px;white-space:nowrap">ciclo ' +
                (num(u.k) || 1) +
                '</span></button></li>'
              );
            })
            .join('') +
          '</ul>'
        : '<p class="note">Sin unidades.</p>');
  }
  function habSeqEd(seq) {
    var H = habCfg();
    return (
      '<div class="hsed" id="hbSeq">' +
      seq
        .map(function (c, j) {
          return (
            '<span class="hsc" draggable="true" data-j="' +
            j +
            '"><b>' +
            esc(c) +
            '</b><small>' +
            esc(habN(c)) +
            '</small><button type="button" data-hb="sL" data-j="' +
            j +
            '" aria-label="Mover ' +
            esc(habN(c)) +
            ' antes"' +
            (j ? '' : ' disabled') +
            '>◀</button><button type="button" data-hb="sR" data-j="' +
            j +
            '" aria-label="Mover ' +
            esc(habN(c)) +
            ' después"' +
            (j < seq.length - 1 ? '' : ' disabled') +
            '>▶</button><button type="button" data-hb="sX" data-j="' +
            j +
            '" aria-label="Quitar ' +
            esc(habN(c)) +
            '">✕</button></span>'
          );
        })
        .join('') +
      '<select id="hbAdd" aria-label="Agregar paso"><option value="">+ paso</option>' +
      H.cod
        .map(function (x) {
          return '<option value="' + esc(x[0]) + '">' + esc(x[0] + ' · ' + x[1]) + '</option>';
        })
        .join('') +
      '</select></div>'
    );
  }
  function habUniForm() {
    var fm = $('#habUForm');
    if (!fm) return;
    if (!habU) {
      fm.hidden = true;
      fm.innerHTML = '';
      return;
    }
    var d = habU,
      H = habCfg(),
      nuevo = !D.unidades[d.id];
    fm.hidden = false;
    fm.innerHTML =
      '<div class="ph"><h3>' +
      (nuevo ? 'Nueva unidad de producción' : esc(d.nombre)) +
      '</h3></div><div class="fields">' +
      '<label class="f">Nombre<input id="huN" maxlength="60" value="' +
      esc(d.nombre || '') +
      '" placeholder="Ej.: Cámara 3 Nv 2" required></label>' +
      '<label class="f">Tipo<select id="huT">' +
      opts(
        H.tip.map(function (t) {
          return t[0];
        }),
        d.tipo
      ) +
      '</select></label>' +
      '<label class="f">Zona / nivel<input id="huZ" maxlength="40" value="' +
      esc(d.zona || '') +
      '" placeholder="Ej.: Nivel 2, bloque norte"></label>' +
      '<label class="f">Voladuras del plan<input type="number" id="huV" min="0" step="1" value="' +
      (num(d.N) || '') +
      '" placeholder="Ej.: 12"></label>' +
      '<label class="f">Prioridad<select id="huP">' +
      opts(
        [
          ['1', '1 · alta'],
          ['2', '2 · media'],
          ['3', '3 · baja']
        ],
        String(num(d.prior) || 2)
      ) +
      '</select></label>' +
      '<label class="f"><span>Estado</span><select id="huA">' +
      opts(
        [
          ['1', 'Activa'],
          ['0', 'Inactiva']
        ],
        d.activo === false ? '0' : '1'
      ) +
      '</select></label></div>' +
      '<div class="pzq"><span class="lbl">Secuencia de esta unidad' +
      (d.own ? '' : ' (la del tipo; cámbiala si esta unidad trabaja distinto)') +
      '</span>' +
      habSeqEd(d.seq) +
      (d.own
        ? '<button type="button" class="btn ghost sm" data-hb="sTipo" style="margin-top:8px">Volver a la secuencia del tipo</button>'
        : '') +
      '</div>' +
      '<div class="row w" style="margin-top:14px"><button class="btn" type="submit">Guardar</button><button class="btn ghost" type="button" data-hb="uCancel">Cancelar</button>' +
      (!nuevo
        ? ui.confirm === 'hu'
          ? '<span class="confirm" style="margin-left:auto"><button class="btn danger sm" type="button" data-hb="uDel">Sí, borrar</button><button class="btn ghost sm" type="button" data-act="noConfirm">No</button></span>'
          : '<button class="btn ghost" type="button" data-hb="uAskDel" style="margin-left:auto">Borrar</button>'
        : '') +
      '</div>';
  }
  function habURead() {
    if (!habU) return;
    var g = function (id) {
      var e = $('#' + id);
      return e ? e.value : '';
    };
    habU.nombre = g('huN').trim().slice(0, 60);
    var t = g('huT');
    if (t && t !== habU.tipo) {
      habU.tipo = t;
      if (!habU.own) {
        var tt = habCfg().tip.filter(function (x) {
          return x[0] === t;
        })[0];
        if (tt) habU.seq = tt[1].slice();
      }
    }
    habU.zona = g('huZ').trim().slice(0, 40);
    habU.N = Math.max(0, Math.round(num(g('huV'))));
    habU.prior = num(g('huP')) || 2;
    habU.activo = g('huA') !== '0';
  }
  function habUOpen(id) {
    var u = id ? D.unidades[id] : null,
      H = habCfg();
    habU = u
      ? {
          id: u.id,
          nombre: u.nombre,
          tipo: habTipo(u) ? u.tipo : H.tip[0][0],
          zona: u.zona,
          N: u.N,
          prior: u.prior,
          activo: u.activo,
          seq: habSeq(u),
          own: !!(u.seqP && u.seqP.length)
        }
      : {
          id: uid(),
          nombre: '',
          tipo: H.tip[0][0],
          zona: '',
          N: 0,
          prior: 2,
          activo: true,
          seq: H.tip[0][1].slice(),
          own: false
        };
    ui.confirm = null;
    habUniForm();
    var fm = $('#habUForm');
    if (fm) {
      fm.scrollIntoView({ block: 'start', behavior: 'smooth' });
      var n = $('#huN');
      if (n) n.focus({ preventScroll: true });
    }
  }
  function habUSave() {
    habURead();
    var d = habU;
    if (!d) return;
    if (!MINA.canWrite) {
      toast('Tu acceso es de solo lectura.');
      return;
    }
    if (!d.nombre) {
      toast('Ponle nombre a la unidad');
      var n = $('#huN');
      if (n) n.focus();
      return;
    }
    if (!d.seq.length) {
      toast('La secuencia necesita al menos un paso');
      return;
    }
    var u = D.unidades[d.id] ? clean(D.unidades[d.id]) : { id: d.id, k: 1, n: 0, log: [], sm: {} },
      tip = habCfg().tip.filter(function (x) {
        return x[0] === d.tipo;
      })[0];
    Object.assign(u, {
      nombre: d.nombre,
      tipo: d.tipo,
      zona: d.zona,
      N: d.N,
      prior: d.prior,
      activo: d.activo,
      seqP: d.own && !(tip && tip[1].join() === d.seq.join()) ? d.seq.slice() : []
    });
    var c = habCur(u),
      msg = 'Unidad guardada';
    if (!c.seq || c.seq.join() !== habSeq(u).join()) {
      if (!Object.keys(c.st || {}).length && !(c.ex || []).length) u.cur = { seq: habSeq(u), st: {}, ex: [], ini: '' };
      else msg = 'Guardada. La nueva secuencia rige desde el próximo ciclo';
    }
    put('unidades', u);
    habU = null;
    ui.confirm = null;
    habUniForm();
    toast(msg);
    schedule();
  }
  function habSeqMv(a, b) {
    if (!habU) return;
    habURead();
    var s = habU.seq;
    if (b < 0 || b >= s.length || a === b) return;
    var x = s.splice(a, 1)[0];
    s.splice(b, 0, x);
    habU.own = true;
    habUniForm();
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-hb]');
    if (!b || b.disabled) return;
    var a = b.dataset.hb;
    if (a === 'step') {
      if (!MINA.canWrite) {
        toast('Tu acceso es de solo lectura.');
        return;
      }
      habOpen(b.dataset.u, b.dataset.p != null ? +b.dataset.p : null, b.dataset.x != null ? +b.dataset.x : null);
      return;
    }
    if (a === 'sm') {
      if (!MINA.canWrite) return;
      MINA.habD = { u: b.dataset.u, sm: 1, f: ui.pzF, i: ui.pzI, causa: null, nota: null };
      habForm();
      var fm = $('#habForm');
      if (fm) fm.scrollIntoView({ block: 'start', behavior: 'smooth' });
      return;
    }
    if (a === 'cierra') {
      habCierra(b.dataset.u);
      return;
    }
    if (a === 'share' || a === 'copy') {
      var t = habTxt(ui.pzF, ui.pzI);
      if (a === 'copy') copy(t);
      else pzShare(t, []);
      return;
    }
    if (a === 'uNew') {
      habUOpen(null);
      return;
    }
    if (a === 'uEdit') {
      habUOpen(b.dataset.u);
      return;
    }
    if (a === 'uCancel') {
      habU = null;
      ui.confirm = null;
      habUniForm();
      return;
    }
    if (a === 'uAskDel') {
      habURead();
      ui.confirm = 'hu';
      habUniForm();
      return;
    }
    if (a === 'uDel') {
      del('unidades', habU.id);
      habU = null;
      ui.confirm = null;
      habUniForm();
      toast('Unidad borrada');
      return;
    }
    if (a === 'sL' || a === 'sR') {
      var j = +b.dataset.j;
      habSeqMv(j, a === 'sL' ? j - 1 : j + 1);
      var q = document.querySelector('#hbSeq [data-hb="' + a + '"][data-j="' + (a === 'sL' ? j - 1 : j + 1) + '"]');
      if (q && !q.disabled) q.focus();
      return;
    }
    if (a === 'sX') {
      habURead();
      if (habU.seq.length < 2) {
        toast('La secuencia necesita al menos un paso');
        return;
      }
      habU.seq.splice(+b.dataset.j, 1);
      habU.own = true;
      habUniForm();
      return;
    }
    if (a === 'sTipo') {
      habURead();
      var tt = habCfg().tip.filter(function (x) {
        return x[0] === habU.tipo;
      })[0];
      if (tt) habU.seq = tt[1].slice();
      habU.own = false;
      habUniForm();
      return;
    }
    if (!MINA.habD) return;
    if (a === 'e') {
      MINA.habD.e = b.dataset.v;
      b.parentNode.querySelectorAll('button').forEach(function (x) {
        var on = x.dataset.v === MINA.habD.e;
        x.classList.toggle('on', on);
        x.setAttribute('aria-pressed', on);
      });
      return;
    }
    if (a === 'cancel') {
      MINA.habD = null;
      habForm();
      return;
    }
    if (a === 'clr') {
      habSave(true);
      return;
    }
    if (a === 'rep') {
      habRep();
      return;
    }
    if (a === 'smDel') {
      var u = clean(D.unidades[MINA.habD.u]);
      if (u.sm) delete u.sm[MINA.habD.f + '_' + MINA.habD.i];
      put('unidades', u);
      MINA.habD = null;
      habForm();
      toast('S/M quitado');
      return;
    }
    if (a === 'exDel') {
      var u2 = clean(D.unidades[MINA.habD.u]),
        c2 = clean(habCur(u2));
      c2.ex.splice(MINA.habD.x, 1);
      u2.cur = c2;
      put('unidades', u2);
      MINA.habD = null;
      habForm();
      toast('Repetición quitada');
      return;
    }
  });
  document.addEventListener('submit', function (e) {
    if (!e.target) return;
    if (e.target.id === 'habForm') {
      e.preventDefault();
      habSave(false);
    } else if (e.target.id === 'habUForm') {
      e.preventDefault();
      habUSave();
    }
  });
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (!el) return;
    if (el.id === 'hbAdd' && el.value && habU) {
      habURead();
      if (habU.seq.length >= 16) {
        toast('Máximo 16 pasos');
        return;
      }
      habU.seq.push(el.value);
      habU.own = true;
      habUniForm();
      var s = $('#hbAdd');
      if (s) s.focus();
      return;
    }
    if (el.id === 'huT' && habU) {
      habURead();
      habUniForm();
    }
  });
  /* arrastrar para reordenar (escritorio); en el teléfono se usan ◀ ▶ */
  var habDrag = null;
  document.addEventListener('dragstart', function (e) {
    var s = e.target.closest && e.target.closest('.hsc');
    if (!s) return;
    habDrag = +s.dataset.j;
    try {
      e.dataTransfer.setData('text/plain', String(habDrag));
      e.dataTransfer.effectAllowed = 'move';
    } catch (_) {}
  });
  document.addEventListener('dragover', function (e) {
    if (habDrag != null && e.target.closest && e.target.closest('.hsc')) e.preventDefault();
  });
  document.addEventListener('drop', function (e) {
    var s = e.target.closest && e.target.closest('.hsc');
    if (habDrag == null || !s) return;
    e.preventDefault();
    var to = +s.dataset.j,
      fr = habDrag;
    habDrag = null;
    habSeqMv(fr, to);
  });
  document.addEventListener('dragend', function () {
    habDrag = null;
  });
  /* configuración (Mina): acrónimos y tipos de unidad en texto, una línea por elemento */
  function habCfgSave() {
    var a = $('#mHabCod'),
      b = $('#mHabTip'),
      c = $('#mHabPlan'),
      m = $('#mHabMsg');
    if (!a || !b) return;
    var r = habParse(a.value, b.value),
      msg = [];
    if (r.bad.length) msg.push('No entendí: ' + r.bad.slice(0, 3).join(' · '));
    if (r.faltan.length) msg.push('Códigos sin definir en los acrónimos: ' + r.faltan.join(', '));
    if (m) {
      m.textContent = msg.join('. ');
      m.className = msg.length ? 'bad' : 'mute';
    }
    if (!r.cod.length) {
      if (m) {
        m.textContent = 'Define al menos un acrónimo';
        m.className = 'bad';
      }
      return;
    }
    putCfg({ hab: { cod: r.cod, tip: r.tip, planv: c ? c.value.trim().slice(0, 40) : '' } });
  }
  function habCfgTxt() {
    var H = habCfg();
    return {
      cod: H.cod
        .map(function (x) {
          return x[0] + ' = ' + x[1];
        })
        .join('\n'),
      tip: H.tip
        .map(function (t) {
          return t[0] + ': ' + t[1].join(', ');
        })
        .join('\n')
    };
  }
  function habParse(codTxt, tipTxt) {
    var cod = [],
      seen = {},
      bad = [];
    String(codTxt || '')
      .split('\n')
      .forEach(function (l) {
        l = l.trim();
        if (!l) return;
        var m = l.match(/^([^=:]+?)\s*[=:]\s*(.+)$/);
        var c = m && habCode(m[1]);
        if (!c) {
          bad.push(l.slice(0, 20));
          return;
        }
        if (!seen[c]) {
          seen[c] = 1;
          cod.push([c, m[2].trim().slice(0, 40)]);
        }
      });
    var tip = [],
      faltan = {};
    String(tipTxt || '')
      .split('\n')
      .forEach(function (l) {
        l = l.trim();
        if (!l) return;
        var ix = l.indexOf(':');
        if (ix < 1) {
          bad.push(l.slice(0, 20));
          return;
        }
        var s = l
          .slice(ix + 1)
          .split(/[,;\s→>-]+/)
          .map(habCode)
          .filter(function (c) {
            if (!c) return false;
            if (!seen[c]) {
              faltan[c] = 1;
              return false;
            }
            return true;
          });
        if (s.length) tip.push([l.slice(0, ix).trim().slice(0, 40), s.slice(0, 16)]);
      });
    return { cod: cod.slice(0, 30), tip: tip.slice(0, 12), bad: bad, faltan: Object.keys(faltan) };
  }

  /* lo que usan otros archivos */
  Object.assign(MINA, {
    fixHabil: fixHabil,
    fixUni: fixUni,
    habCfg: habCfg,
    habCfgSave: habCfgSave,
    habCfgTxt: habCfgTxt,
    renderHab: renderHab
  });
})();
