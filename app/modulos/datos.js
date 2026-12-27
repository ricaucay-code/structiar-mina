/* Lectura, guardado y sincronización de los datos de la mina */
(function () {
  'use strict';
  var MINA = window.MINA;
  var cfg = MINA.cfg,
    COLS = MINA.COLS,
    D = MINA.D,
    num = MINA.num,
    toast = MINA.toast;

  /* ================= capa de datos ================= */
  var wq = {};
  var wN = 0;
  window.__structiarBusy = function () {
    return wN > 0;
  };
  function enqueue(path, fn, undo) {
    wN++;
    var p = (wq[path] || Promise.resolve()).then(fn).then(
      function () {
        return true;
      },
      function (e) {
        wErr(e);
        if (undo) {
          try {
            undo();
          } catch (x) {}
          MINA.schedule();
        }
        return false;
      }
    );
    wq[path] = p;
    p.then(function () {
      wN--;
    });
    return p;
  }
  function wErr(e) {
    var c = e && e.code;
    if (c === 'invalid_argument') {
      MINA.canWrite = false;
      document.body.classList.add('ro');
      toast('Tu acceso es de solo lectura. Pide al dueño que te comparta como Colaborador.');
    } else if (c === 'quota_exceeded')
      toast('La base de la mina está llena. Borra datos antiguos o de ejemplo para seguir registrando.');
    else if (c === 'revoked') {
      toast('Se retiró tu acceso a esta mina.');
    } else
      toast(
        'No se pudo guardar: la base rechazó el registro. Recarga la página e inténtalo de nuevo; si sigue, escríbenos.'
      );
  }
  function clean(o) {
    return JSON.parse(JSON.stringify(o));
  }
  var IDRE = /^[A-Za-z0-9_-]{1,64}$/,
    CLS = /^(I|II|III|IV|V)$/;
  var NUMF = {
    controles: ['h', 'i', 'av', 't', 'dis', 'min'],
    disparos: ['turno', 'barra', 'perf', 'tal', 'talc', 'kg', 'avance', 'ancho', 'alto'],
    turnos: ['i'],
    frentes: ['ancho', 'alto', 'prior', 'dens'],
    reportes: ['i', 'pct'],
    unidades: ['N', 'prior', 'k', 'n'],
    habil: ['k'],
    visitas: ['i', 'cant'],
    equipos: ['hor', 'pmH', 'pmU']
  };
  var STRF = [
    'nombre',
    'titulo',
    'tipo',
    'resp',
    'nota',
    'causa',
    'bloq',
    'origen',
    'fecha',
    'frente',
    'equipo',
    'col',
    'prio',
    'estado',
    'cierre',
    'inicio',
    'fin',
    'tareaId',
    'por',
    'ed',
    'act',
    'sig',
    'ej',
    'queda',
    'seg',
    'geol',
    'sost',
    'zona',
    'unidad',
    'hora',
    'est',
    'und',
    'obs',
    'sev',
    'sdesc',
    'eqe',
    'req',
    'area',
    'pn',
    'foco'
  ];
  function norm(c, o, id) {
    if (!o || typeof o !== 'object' || !IDRE.test(String(id))) return null;
    o.id = String(id);
    Object.keys(o).forEach(function (k) {
      if (typeof o[k] === 'string' && o[k].length > 2000) o[k] = o[k].slice(0, 2000);
    });
    STRF.forEach(function (k) {
      if (o[k] != null && typeof o[k] !== 'string') o[k] = String(o[k]).slice(0, 300);
    });
    (NUMF[c] || []).forEach(function (k) {
      if (o[k] != null) o[k] = num(o[k]);
    });
    if (c === 'turnos' && o.ing != null) {
      o.ing = Array.isArray(o.ing)
        ? o.ing
            .filter(function (x) {
              return x && typeof x === 'object';
            })
            .slice(0, 200)
            .map(function (x) {
              return {
                id: String(x.id || '').slice(0, 40),
                kg: Math.max(0, num(x.kg)),
                prod: String(x.prod == null ? '' : x.prod).slice(0, 40),
                guia: String(x.guia == null ? '' : x.guia).slice(0, 60),
                ts: +x.ts || 0
              };
            })
            .filter(function (x) {
              return x.kg > 0;
            })
        : [];
    }
    if (c === 'turnos') {
      var p = o.plan && typeof o.plan === 'object' ? o.plan : {};
      o.plan = Object.assign({}, p, { av: num(p.av), t: num(p.t), dis: num(p.dis) });
    }
    if (
      c === 'tareas' &&
      !COLS.some(function (x) {
        return x[0] === o.col;
      })
    )
      o.col = 'hacer';
    if (c === 'frentes') {
      if (o.roca != null && !CLS.test(o.roca)) delete o.roca;
      fixDis(o, 'diseno');
      fixSeq(o);
      fixGeo(o);
    }
    if (c === 'equipos' && o.horL != null)
      o.horL = Array.isArray(o.horL)
        ? o.horL
            .filter(function (x) {
              return Array.isArray(x) && /^\d{4}-\d{2}-\d{2}$/.test(x[0]);
            })
            .slice(-20)
            .map(function (x) {
              return [x[0], num(x[1])];
            })
        : [];
    if (c === 'unidades') MINA.fixUni(o);
    if (c === 'habil') MINA.fixHabil(o);
    if (c === 'disparos' && o.qa != null) {
      if (typeof o.qa !== 'object') delete o.qa;
      else fixDis(o.qa, 'dis');
    }
    return o;
  }
  /* datos anidados de otros miembros: solo números o valores de una lista cerrada (evita inyección de HTML) */
  function nn(v) {
    return v == null || v === '' ? null : num(v);
  }
  function fixSeq(o) {
    var q = o.seq;
    if (q == null) return;
    if (typeof q !== 'object' || Array.isArray(q)) {
      delete o.seq;
      return;
    }
    var r = {};
    Object.keys(q).forEach(function (k) {
      var v = q[k];
      if (k === 'antes') r.antes = v == null || v === '' ? null : IDRE.test(String(v)) ? String(v) : null;
      else if (k === 'relleno') r.relleno = v === 'no' ? 'no' : 'si';
      else if (/^[A-Za-z]{1,20}$/.test(k)) r[k] = nn(v);
    });
    o.seq = r;
  }
  function fixGeo(o) {
    var g = o.geo;
    if (g == null) return;
    if (typeof g !== 'object' || Array.isArray(g)) {
      delete o.geo;
      return;
    }
    var gi = g.in;
    if (gi != null) {
      if (typeof gi !== 'object' || Array.isArray(gi)) delete g.in;
      else {
        var r = {};
        Object.keys(gi).forEach(function (k) {
          var v = gi[k];
          if (k === 'perm') r.perm = v === 'temp' ? 'temp' : v === 'perm' ? 'perm' : null;
          else if (/^[A-Za-z]{1,20}$/.test(k)) r[k] = nn(v);
        });
        g.in = r;
      }
    }
  }
  function fixDis(h, k) {
    var d = h[k];
    if (d == null) return;
    if (typeof d !== 'object') {
      delete h[k];
      return;
    }
    ['N', 'carg', 'L', 'A', 'kg', 'fc', 'S', 'barra'].forEach(function (f) {
      if (d[f] != null) d[f] = num(d[f]);
    });
    if (d.cls != null && !CLS.test(d.cls)) d.cls = 'III';
  }
  function L6(a) {
    return (Array.isArray(a) ? a : []).slice(0, 6).map(function (x) {
      return String(x).slice(0, 200);
    });
  }
  /* put(c,o,base): guarda solo los campos que cambiaron respecto de base (la versión que la persona tenía al empezar a editar)
   o, si no hay base, respecto de lo que hay en pantalla; en la base se fusionan con la versión del servidor para no pisar lo que guardó otra persona */
  function put(c, o, base) {
    if (MINA.locked()) {
      MINA.lockToast();
      return Promise.resolve(false);
    }
    MINA.uso('reg');
    var prev = D[c][o.id];
    o.ts = Date.now();
    if (c === 'tareas') cardLife(prev, o);
    if (MINA.me && !o.por) o.por = MINA.me;
    if (MINA.me) o.ed = MINA.me;
    var ref = base || prev,
      ch = null,
      dels = [],
      fin = o;
    if (prev && ref) {
      ch = {};
      Object.keys(o).forEach(function (k) {
        if (k !== 'id' && JSON.stringify(o[k]) !== JSON.stringify(ref[k])) ch[k] = o[k];
      });
      Object.keys(ref).forEach(function (k) {
        if (!(k in o) && k in prev) dels.push(k);
      });
      fin = Object.assign({}, prev, ch);
      dels.forEach(function (k) {
        delete fin[k];
      });
    }
    D[c][o.id] = fin;
    var undo = function () {
      if (prev) D[c][o.id] = prev;
      else delete D[c][o.id];
    };
    if (MINA.mode === 'db') {
      var body = clean(fin);
      delete body.id;
      var r = MINA.db.doc(c + '/' + o.id);
      var p = enqueue(
        c + '/' + o.id,
        function () {
          return ch && r.merge ? r.merge(clean(ch), dels, body) : r.set(body);
        },
        undo
      );
    } else MINA.saveLocal();
    MINA.schedule();
    return p || Promise.resolve(true);
  }
  /* historial de cada tarjeta: creada, empezada, terminada y horas bloqueada (Kanban conectado, módulo 2) */
  function cardLife(prev, o) {
    var t = o.ts;
    if (!prev) {
      if (!o.creado) o.creado = t;
    } else {
      ['creado', 'inicioTs', 'hechoTs', 'bloqDesde', 'bloqHoras'].forEach(function (k) {
        if (o[k] === undefined && prev[k] !== undefined) o[k] = prev[k];
      });
    }
    if (o.col === 'curso' && !o.inicioTs) o.inicioTs = t;
    if (o.col === 'hecho' && (!prev || prev.col !== 'hecho')) o.hechoTs = t;
    if (o.col !== 'hecho' && o.hechoTs) delete o.hechoTs;
    var b0 = prev && prev.bloq ? 1 : 0,
      b1 = o.bloq ? 1 : 0;
    if (b1 && !o.bloqDesde) o.bloqDesde = t;
    if (!b1 && o.bloqDesde) {
      o.bloqHoras = (+o.bloqHoras || 0) + Math.max(0, (t - o.bloqDesde) / 36e5);
      delete o.bloqDesde;
    }
  }
  function patch(c, id, ch) {
    if (!D[c][id]) return;
    put(c, Object.assign({}, D[c][id], ch));
  }
  function del(c, id) {
    if (MINA.locked()) {
      MINA.lockToast();
      return;
    }
    delete D[c][id];
    if (MINA.mode === 'db')
      enqueue(c + '/' + id, function () {
        return MINA.db.doc(c + '/' + id).delete();
      });
    else MINA.saveLocal();
    MINA.schedule();
  }
  function putCfg(ch) {
    if (MINA.locked()) {
      MINA.lockToast();
      return;
    }
    D.config = Object.assign({}, cfg(), ch);
    if (MINA.mode === 'db') {
      var b = clean(D.config),
        cc = clean(ch),
        r = MINA.db.doc('config/mina');
      enqueue('config/mina', function () {
        return r.merge ? r.merge(cc, [], b) : r.set(b);
      });
    } else MINA.saveLocal();
    MINA.schedule();
  }

  /* lo que usan otros archivos */
  Object.assign(MINA, {
    clean: clean,
    del: del,
    enqueue: enqueue,
    IDRE: IDRE,
    norm: norm,
    patch: patch,
    put: put,
    putCfg: putCfg,
    wErr: wErr
  });
})();
