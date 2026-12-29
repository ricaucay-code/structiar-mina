/* Structiar · Ventilación · pestaña «Plan de mina»: tajos, programa mes a mes, circuito de aire del plan,
   comparación con lo excavado y paso a Planificación. Los cálculos viven en plan-mina.js, plan-aire.js y compara.js. */
window.MINADO = function (X) {
  'use strict';
  var PM = window.PLANMINA,
    CP = window.COMPARA,
    ET = window.ETAPAS,
    fx = X.fx,
    esc = X.esc,
    sv = X.sv,
    LB = ['normas.js', 'vent/engine-vent.js', 'vent/plan-mina.js', 'vent/plan-aire.js', 'vent/compara.js'],
    R = null,
    RK = '',
    ocupa = '',
    aire = null,
    FL = { pequena: 'Pequeños', mediana: 'Medianos', grande: 'Grandes' };

  function P() {
    return X.P();
  }
  function hay() {
    return !!(P().tajos && P().tajos.length);
  }
  function esDiseno() {
    return P().ramas.some(function (b) {
      return !!b.tipo;
    });
  }
  /* el plan guardado son sus datos de partida: el resultado se vuelve a calcular si algo cambió */
  function clave() {
    var p = P(),
      d = red();
    return JSON.stringify([
      p.plan && p.plan.o,
      d.ramas.length,
      d.nodos.filter(function (n) {
        return n.sup;
      }).length,
      (p.tajos || []).length,
      p.real && p.real.t
    ]);
  }
  function vale() {
    return R && RK === clave() ? R : null;
  }
  /* el diseño sin las chimeneas y conexiones que añadió el plan de aire */
  function red() {
    return sinAire(P());
  }
  function mesDe(i) {
    var n = ET.num(P().plan.ini);
    return ET.fecha(n + i);
  }
  function corre(que, f, args) {
    ocupa = que;
    X.lateral();
    return window.CALC.corre(LB, f, args).then(
      function (r) {
        ocupa = '';
        return r;
      },
      function (e) {
        ocupa = '';
        X.lateral();
        X.toast('No se pudo calcular: ' + ((e && e.message) || 'error'));
        throw e;
      }
    );
  }
  function calla() {}

  /* ---------- programa ---------- */
  function programa(fechas) {
    var p = P(),
      k = clave();
    return corre('Calculando el plan…', 'PLANMINA.mejor', [red(), p.tajos || [], p.plan.o]).then(function (r) {
      if (P() !== p) return null;
      if (!r.ok) {
        X.toast(r.err);
        X.lateral();
        return null;
      }
      R = r;
      RK = k;
      if (fechas) ponFechas(r);
      X.pinta();
      return r;
    });
  }
  /* pasa el programa a la línea de tiempo: cada tramo nace cuando se excava y un crucero se cierra al rellenar sus tajos */
  function ponFechas(r) {
    var p = P(),
      F = {},
      TT = {};
    r.ramas.forEach(function (x) {
      F[x.id] = x;
    });
    r.tajos.forEach(function (x) {
      TT[x.id] = x;
    });
    var cierra = {};
    (p.tajos || []).forEach(function (t) {
      var x = TT[t.id];
      ['ini', 'ext', 'fin'].forEach(function (k) {
        delete t[k];
      });
      if (!x || x.fin == null) {
        t.r.concat(t.r2).forEach(function (id) {
          cierra[id] = 1 / 0;
        });
        return;
      }
      if (!t.hecho) {
        /* desde que se abre: mientras se prepara sigue siendo roca */
        t.ini = mesDe(Math.floor(x.abre));
        t.ext = mesDe(Math.ceil(x.ext));
        t.fin = mesDe(Math.ceil(x.fin));
      }
      t.r.concat(t.r2).forEach(function (id) {
        cierra[id] = Math.max(cierra[id] || 0, x.fin);
      });
    });
    var nace = {};
    p.ramas.forEach(function (b) {
      delete b.ini;
      delete b.fin;
      var x = F[b.id];
      if (x && x.nueva && x.ini != null) b.ini = mesDe(Math.floor(x.ini));
      if (x && x.nueva && x.ini == null) b.ini = mesDe(r.meses.length);
      if (b.tipo === 'crucero' && cierra[b.id] > 0 && isFinite(cierra[b.id]))
        b.fin = mesDe(Math.ceil(cierra[b.id]) + 1);
      /* mes en que cada punto queda alcanzado; '' si ya lo estaba */
      if (x)
        [b.a, b.b].forEach(function (k) {
          var v = b.ini || '';
          if (nace[k] == null || v < nace[k]) nace[k] = v;
        });
    });
    /* lo que añadió el circuito de aire: una conexión nace cuando existen sus dos extremos; una chimenea nueva, con ella */
    var pie = {};
    p.ramas.forEach(function (b) {
      if (F[b.id] || !b.col || b.tipo === 'chimenea') return;
      var v = [nace[b.a], nace[b.b]]
        .filter(function (k) {
          return k;
        })
        .sort()
        .pop();
      if (v) b.ini = v;
      [b.a, b.b].forEach(function (k) {
        if (nace[k] == null && (pie[k] == null || (v || '') < pie[k])) pie[k] = v || '';
      });
    });
    p.ramas.forEach(function (b) {
      if (!F[b.id] && b.col && b.tipo === 'chimenea' && pie[b.a]) b.ini = pie[b.a];
    });
    X.fechas();
  }

  /* ---------- pantalla ---------- */
  function vista() {
    if (!esDiseno())
      return (
        '<div class="panel"><h2>Plan de mina</h2><p>Importa el diseño y te propongo los tajos, el orden de minado, el avance mes a mes y el circuito de ventilación.</p><div class="row"><button class="btn" data-a="dxf">Importar ejes (DXF)</button>' +
        '<button class="btn g" data-a="modelo">Ver una mina modelo</button></div><p class="note">Los ejes son las líneas del centro de cada labor, en metros. La mina modelo es inventada: sirve para probar todo el recorrido.</p></div>'
      );
    if (ocupa) return '<div class="panel"><h2>Plan de mina</h2><p role="status">' + esc(ocupa) + '</p></div>';
    var p = P();
    if (p.plan && !vale()) {
      setTimeout(function () {
        if (!ocupa && p === P() && p.plan && !vale()) programa(false).catch(calla);
      }, 0);
      return '<div class="panel"><h2>Plan de mina</h2><p role="status">Calculando el plan…</p></div>';
    }
    return vPlan() + (vale() ? vMeses() + vAire() : '') + vReal();
  }
  function campo(l, k, v, u, ph) {
    return (
      '<label class="f">' +
      l +
      (u ? ' (' + u + ')' : '') +
      '<input data-k="' +
      k +
      '" inputmode="decimal" autocomplete="off" value="' +
      esc(sv(v)) +
      '"' +
      (ph != null ? ' placeholder="' + esc(fx(ph)) + '"' : '') +
      '></label>'
    );
  }
  var QUE = {
      ps: 'De abajo arriba, con relleno. Primero los primarios; cada secundario espera a que sus dos vecinos estén rellenos y fraguados.',
      cont: 'De abajo arriba, con relleno. Sin secundarios: cada tajo espera el relleno del anterior.',
      hund: 'De arriba abajo y sin relleno: la roca del techo se hunde detrás. La superficie también baja; exige un estudio de hundimiento.'
    },
    FR = { centro: 'Del centro a los extremos', extremos: 'De los extremos al centro' };
  function lista(l, k, v, L) {
    return (
      '<label class="f">' +
      l +
      '<select data-k="' +
      k +
      '">' +
      Object.keys(L)
        .map(function (x) {
          return '<option value="' + x + '"' + (x === v ? ' selected' : '') + '>' + L[x] + '</option>';
        })
        .join('') +
      '</select></label>'
    );
  }
  function nMet() {
    var r = {};
    Object.keys(PM.METODOS).forEach(function (k) {
      r[k] = PM.METODOS[k].n;
    });
    return r;
  }
  /* cada regla con los pares de tajos que se compararon y cuántos la incumplen */
  function vReglas(r) {
    var L = PM.revisa(P().tajos, r).filter(function (x) {
        return x.pares;
      }),
      mal = L.reduce(function (s, x) {
        return s + x.mal.length;
      }, 0);
    if (!L.length) return '';
    return (
      '<h3>Reglas de la secuencia</h3><p>' +
      (mal
        ? X.tag('error', fx(mal) + (mal > 1 ? ' incumplimientos' : ' incumplimiento'))
        : X.tag('ok', 'Se cumplen todas')) +
      ' Reviso el programa mes a mes, tajo contra tajo.</p><ul class="al" id="mpReg">' +
      L.map(function (x) {
        return (
          '<li>' +
          X.tag(x.mal.length ? 'error' : 'ok', x.mal.length ? fx(x.mal.length) + ' mal' : 'Cumple') +
          '<span>' +
          esc(x.n) +
          ' <small>(' +
          fx(x.pares) +
          (x.pares > 1 ? ' pares' : ' par') +
          ')</small>' +
          (x.mal.length ? ': ' + esc(x.mal[0].join(' y ')) : '') +
          '</span></li>'
        );
      }).join('') +
      '</ul>'
    );
  }
  function vPlan() {
    var p = P(),
      T = p.tajos || [],
      o = (p.plan && p.plan.o) || {},
      r = vale(),
      s = r ? r.sug : PM.sugiere(red(), T, o),
      bocas = p.nodos.some(function (n) {
        return n.sup;
      }),
      falta = r && r.sinAcceso.length ? PM.accesos(red()) : [],
      t = r && r.total,
      me = o.metodo || PM.DEF.metodo;
    var h =
      '<div class="panel"><h2>Plan de mina</h2><p>' +
      (T.length
        ? '<b>' +
          fx(T.length) +
          ' tajos</b> de unos ' +
          fx(T[0].w) +
          ' × ' +
          fx(T[0].h) +
          ' × ' +
          fx(T[0].L) +
          ' m. ' +
          (QUE[me] || QUE.ps)
        : 'El diseño no tiene tajos por subniveles reconocidos: programo solo el desarrollo.') +
      '</p>';
    if (t)
      h +=
        '<div class="kp">' +
        (T.length
          ? X.kp('Mineral a planta', fx(t.ton / 1000), 'kt') +
            X.kp('Primera mena', t.primera == null ? '—' : ET.texto(mesDe(t.primera))) +
            X.kp('Ritmo alcanzado', fx(t.pico / 1000, t.pico < 1e4 ? 1 : 0), 'kt/mes')
          : '') +
        X.kp('Desarrollo', fx(t.m), 'm') +
        X.kp('Duración', fx(t.vida / 12, 1), 'años') +
        X.kp('Termina', ET.texto(mesDe(t.vida))) +
        '</div>';
    if (!bocas)
      h +=
        '<p>' +
        X.tag('aviso', 'Falta') +
        ' Marca qué bocas salen a superficie: toca el nodo en el modelo y activa «Boca en superficie». Si las rampas de acceso no están en el dibujo, carga más abajo los sólidos de lo excavado y las agrego.</p>';
    if (r && r.sinAcceso.length)
      h +=
        '<p>' +
        X.tag('aviso', 'Revisar') +
        ' ' +
        fx(r.sinAcceso.length) +
        ' tajos no tienen acceso dibujado desde una boca.' +
        (falta.length
          ? ' Faltan ' +
            fx(falta.length) +
            (falta.length > 1 ? ' uniones' : ' unión') +
            ', ' +
            fx(
              falta.reduce(function (a, x) {
                return a + x.L;
              }, 0)
            ) +
            ' m de rampa al 14 %.</p><div class="row"><button class="btn g sm" data-a="mpUne">Agregar esas uniones</button></div>'
          : '</p>');
    if (r && r.pendientes)
      h +=
        '<p>' +
        X.tag('aviso', 'Revisar') +
        ' ' +
        fx(r.pendientes) +
        ' tajos quedan fuera del plazo máximo de 30 años.</p>';
    if (r && T.length) h += vReglas(r);
    if (r && r.pilar > 0)
      h +=
        '<p class="note">Quedan ' +
        fx(r.pilar / 1000) +
        ' kt en pilares corona, entre un bloque de niveles y el de arriba.</p>';
    h +=
      '<form id="mpF"><div class="fg"><label class="f">Empieza<input type="month" data-k="ini" placeholder="AAAA-MM" value="' +
      esc((p.plan && p.plan.ini) || X.hoy().slice(0, 7)) +
      '"></label>' +
      (T.length ? lista('Método', 'metodo', me, nMet()) : '') +
      (T.length ? campo('Producción', 'ton', o.ton, 't/mes', s.ton) : '') +
      campo('Desarrollo total', 'dev', o.dev, 'm/mes', s.dev) +
      campo('Avance por frente', 'avance', o.avance, 'm/mes', PM.DEF.avance) +
      (T.length
        ? campo('Extracción por tajo', 'ritmo', o.ritmo, 't/mes', s.ritmo) +
          campo('Relleno', 'rell', o.rell, 'm³/mes', s.rell)
        : '') +
      '</div>' +
      (T.length
        ? '<details><summary>Mineral, relleno y secuencia</summary><div class="fg">' +
          campo('Densidad', 'dens', o.dens, 't/m³', null).replace(' value=""', ' value="" placeholder="2,8"') +
          campo('Recuperación', 'recup', o.recup, '%', PM.DEF.recup) +
          campo('Dilución', 'dil', o.dil, '%', PM.DEF.dil) +
          campo('Parte de la caja que se rompe', 'forma', o.forma, '%', PM.DEF.forma) +
          campo('Preparación del tajo', 'prep', o.prep, 'meses', PM.DEF.prep) +
          campo('Fraguado', 'cura', o.cura, 'meses', PM.DEF.cura) +
          campo('Niveles por bloque', 'bloque', o.bloque, '', r ? r.o.bloque : null) +
          lista('Avance del frente', 'frente', o.frente || PM.DEF.frente, FR) +
          campo('Pilar corona entre bloques', 'corona', o.corona, 'm', PM.DEF.corona) +
          campo('Ventaja de los primarios', 'lleva', o.lleva, 'niveles', PM.DEF.lleva) +
          '</div></details>'
        : '') +
      '<p class="err" id="mpE" role="alert"></p><div class="row"><button class="btn"' +
      (bocas ? '' : ' disabled') +
      '>' +
      (r ? 'Recalcular' : 'Calcular el plan') +
      '</button></div><p class="note">Lo que dejes vacío lo sugiero según el tamaño de la mina (regla de Taylor). Es una propuesta para revisar, no un plan aprobado.</p></form></div>';
    return h;
  }
  function barras(r) {
    var M = r.meses,
      q = Math.max(1, Math.ceil(M.length / 60)),
      G = [],
      i,
      j;
    for (i = 0; i < M.length; i += q) {
      var a = { t: 0, m: 0, n: 0, i: i };
      for (j = i; j < Math.min(M.length, i + q); j++) {
        a.t += M[j].ton;
        a.m += M[j].m;
        a.n++;
      }
      a.t /= a.n;
      a.m /= a.n;
      G.push(a);
    }
    function fila(k, c, l, u, y0) {
      var mx = Math.max.apply(
          null,
          G.map(function (g) {
            return g[k];
          })
        ),
        w = 320 / G.length;
      if (!(mx > 0)) return '';
      return (
        '<text x="0" y="' +
        (y0 + 9) +
        '" class="gt">' +
        l +
        ', máximo ' +
        fx(mx) +
        ' ' +
        u +
        '</text>' +
        G.map(function (g, n) {
          var h = (g[k] / mx) * 46;
          return h > 0
            ? '<rect x="' +
                (n * w).toFixed(1) +
                '" y="' +
                (y0 + 62 - h).toFixed(1) +
                '" width="' +
                Math.max(0.8, w - 1).toFixed(1) +
                '" height="' +
                h.toFixed(1) +
                '" fill="' +
                c +
                '"><title>' +
                ET.texto(mesDe(g.i)) +
                ': ' +
                fx(g[k]) +
                ' ' +
                u +
                '</title></rect>'
            : '';
        }).join('')
      );
    }
    var a1 = fila('t', '#0f8f86', 'Mineral', 't/mes', 0),
      y = a1 ? 74 : 0;
    return (
      '<svg class="gmp" viewBox="0 0 320 ' +
      (y + 78) +
      '" role="img" aria-label="Mineral y desarrollo por mes">' +
      a1 +
      fila('m', '#f2a03d', 'Desarrollo', 'm/mes', y) +
      '<text x="0" y="' +
      (y + 75) +
      '" class="gt">' +
      ET.texto(mesDe(0)) +
      '</text><text x="320" y="' +
      (y + 75) +
      '" text-anchor="end" class="gt">' +
      ET.texto(mesDe(M.length - 1)) +
      '</text></svg>'
    );
  }
  function mesVisto() {
    var r = vale(),
      n = X.S.fecha && P().plan ? ET.num(X.S.fecha) - ET.num(P().plan.ini) : 0;
    return Math.max(0, Math.min(r.meses.length - 1, n));
  }
  function vMeses() {
    var r = vale(),
      a = mesVisto(),
      T = {};
    P().tajos.forEach(function (t) {
      T[t.id] = t.n;
    });
    return (
      '<div class="panel"><h2>Mes a mes</h2>' +
      barras(r) +
      '<div class="tw"><table><thead><tr><th>Mes</th><th class="r">Desarrollo, m</th><th class="r">Mineral, t</th><th class="r">Relleno, m³</th><th>Tajos</th></tr></thead><tbody>' +
      r.meses
        .slice(a, a + 6)
        .map(function (m, i) {
          return (
            '<tr><td><button class="lk" data-mes="' +
            mesDe(a + i) +
            '">' +
            ET.texto(mesDe(a + i)) +
            '</button></td><td class="r">' +
            fx(m.m) +
            '</td><td class="r">' +
            fx(m.ton) +
            '</td><td class="r">' +
            fx(m.rell) +
            '</td><td>' +
            (m.tajos
              .slice(0, 3)
              .map(function (k) {
                return esc(T[k] || '');
              })
              .join(', ') + (m.tajos.length > 3 ? ' y ' + (m.tajos.length - 3) + ' más' : '') || '—') +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div><div class="row"><button class="btn" data-a="mpLleva">Llevar a Planificación</button><button class="btn g" data-a="mpCsv">Descargar el programa</button></div><p class="note">Mueve la línea de tiempo bajo el modelo para ver la mina en cada mes.</p></div>'
    );
  }

  /* ---------- aire del plan ---------- */
  /* nodo que es la salida a superficie de una chimenea */
  function cabeza(n) {
    return (
      n.sup &&
      P().ramas.some(function (b) {
        return b.tipo === 'chimenea' && (b.a === n.id || b.b === n.id);
      })
    );
  }
  function vBocas(L) {
    if (!L || !L.length) return '';
    function lado(t, c, s) {
      var l = L.filter(function (x) {
        return x.q * s > 0;
      });
      return l.length
        ? '<li>' +
            X.tag(c, t) +
            '<span>' +
            l
              .map(function (x) {
                return esc(x.n) + ': ' + fx(Math.abs(x.q) * 60) + ' m³/min';
              })
              .join('<br>') +
            '</span></li>'
        : '';
    }
    return '<ul class="al">' + lado('Entra limpio', 'ok', 1) + lado('Sale viciado', 'aviso', -1) + '</ul>';
  }
  function vAire() {
    var p = P(),
      a = p.aire,
      f = (p.plan && p.plan.flota) || 'mediana';
    return (
      '<div class="panel"><h2>Ventilación del plan</h2>' +
      (a
        ? '<p><b>' +
          esc(a.n) +
          '</b>, para ' +
          ET.texto(a.mes) +
          '.</p><div class="kp">' +
          X.kp('Aire', fx(a.Q * 60), 'm³/min') +
          X.kp('Ventiladores', fx(a.kw), 'kW') +
          X.kp('Reguladores', fx(a.reg)) +
          '</div>' +
          vBocas(a.bocas) +
          '<p class="note">Los ventiladores y reguladores ya están en la red, con su punto de trabajo. Cámbialos tocando el tramo.</p>'
        : '<p>El aire limpio entra por las rampas de acceso, recorre los niveles en trabajo y sale viciado por una chimenea a superficie. Calculo cuánto piden los tajos y frentes de un mes y solo propongo más chimeneas si con eso no basta.</p>') +
      (p.nodos.some(cabeza)
        ? ''
        : '<p>' +
          X.tag('aviso', 'Revisar') +
          ' No veo ninguna chimenea que llegue a superficie, así que propongo una. Si la mina ya la tiene, toca su punto más alto en el modelo y activa «Boca en superficie».</p>') +
      '<form id="mpA"><div class="fg"><label class="f">Mes<select data-k="mes"><option value="">El más exigente</option>' +
      (X.S.fecha ? '<option value="' + mesVisto() + '">' + ET.texto(mesDe(mesVisto())) + '</option>' : '') +
      '</select></label><label class="f">Equipos<select data-k="flota">' +
      Object.keys(FL)
        .map(function (k) {
          return '<option value="' + k + '"' + (k === f ? ' selected' : '') + '>' + FL[k] + '</option>';
        })
        .join('') +
      '</select></label></div><div class="row"><button class="btn">' +
      (a ? 'Probar de nuevo' : 'Buscar el circuito') +
      '</button></div></form></div>'
    );
  }
  /* directo: carga la mejor disposición sin preguntar, para abrir la mina modelo ya ventilada */
  function busca(o, directo) {
    var p = P(),
      r = vale(),
      /* se parte siempre del diseño: lo que añadió una búsqueda anterior se quita antes de probar */
      n = sinAire(p);
    p.plan.flota = o.flota;
    return corre('Probando circuitos de aire…', 'PLANAIRE.ventilar', [
      n,
      p.tajos || [],
      r,
      Object.assign({ cr: X.cr(), msnm: p.msnm, tExt: p.tExt, tInt: p.tInt, eta: p.eta, horas: p.horas, kwh: p.kwh }, o)
    ]).then(function (v) {
      X.lateral();
      if (P() !== p) return;
      if (!v.ok) {
        X.dlg(
          '<h2>No pude armar el circuito</h2><p>' +
            esc(v.err) +
            '.</p><div class="row"><button class="btn" data-a="cerrar">Entendido</button></div>'
        );
        return;
      }
      aire = v;
      if (directo) cargaAire(true);
      else dAire();
    });
  }
  function sinAire(p) {
    var ramas = p.ramas
        .filter(function (b) {
          return !(b.col && b.nuevo);
        })
        .map(function (b) {
          b = Object.assign({}, b);
          if (b.orig) {
            Object.assign(b, b.orig);
            delete b.orig;
            delete b.col;
          }
          if (b.tapa) {
            delete b.cerr;
            delete b.tapa;
          }
          return b;
        }),
      us = {};
    ramas.forEach(function (b) {
      us[b.a] = us[b.b] = 1;
    });
    return {
      nodos: p.nodos.filter(function (k) {
        return us[k.id] || !k.va;
      }),
      ramas: ramas
    };
  }
  function dAire() {
    var v = aire,
      m = v.mejor,
      L = [m].concat(v.otras).slice(0, 6),
      vm = +X.cr().vmax || 250;
    function fila(x, i) {
      return (
        '<li><b>' +
        fx(i + 1) +
        '</b><span>' +
        (i ? esc(x.n) : '<b>' + esc(x.n) + '</b>') +
        '<br>' +
        fx(x.kw) +
        ' kW · ' +
        fx(x.dp) +
        ' Pa · ' +
        fx(x.nueva) +
        ' m de obra nueva · hasta ' +
        fx(x.vmax) +
        ' m/min ' +
        (x.cumple
          ? X.tag('ok', 'Cumple')
          : X.tag('aviso', x.excedido ? fx(x.excedido) + ' m sobre el límite' : 'Revisar')) +
        '</span></li>'
      );
    }
    var ob = [];
    if (m.excedido)
      ob.push(
        fx(m.excedido) +
          ' m de galería pasan de ' +
          fx(vm) +
          ' m/min; lo más alto, ' +
          fx(m.vmax) +
          ' en ' +
          esc(m.peor) +
          '. Amplía esa sección, abre una vía paralela o reparte el trabajo en más niveles.'
      );
    if (m.largos)
      ob.push(
        fx(m.largos) +
          (m.largos > 1 ? ' frentes necesitan' : ' frente necesita') +
          ' más de 500 m de ducto: conviene una chimenea antes de avanzar.'
      );
    if (m.justos)
      ob.push(
        fx(m.justos) +
          (m.justos > 1 ? ' labores no encuentran' : ' labor no encuentra') +
          ' cerca un tramo con aire suficiente.'
      );
    X.dlg(
      '<h2>Circuito de aire para ' +
        ET.texto(mesDe(v.mes)) +
        '</h2><p>La mina pide <b>' +
        fx(m.Q * 60) +
        ' m³/min</b> repartidos en ' +
        Object.keys(v.q).length +
        ' niveles. Probé ' +
        (1 + v.otras.length + v.fallidas.length) +
        ' disposiciones y las ordené por costo y cumplimiento.</p><ul class="al" id="mpD">' +
        L.map(fila).join('') +
        '</ul><h3>Por dónde pasa el aire en la primera</h3>' +
        vBocas(m.bocas) +
        '<h3>Qué lleva</h3><ul class="al"><li>' +
        X.tag('ok', 'Ventiladores') +
        '<span>' +
        fx(m.ret) +
        (m.ret > 1
          ? ' principales, uno en la salida de cada chimenea de retorno'
          : ' principal, en la salida de la chimenea de retorno') +
        '.</span></li><li>' +
        X.tag('ok', 'Reguladores') +
        '<span>' +
        (m.reguladores
          ? fx(m.reguladores) + ' en las conexiones de retorno, para que cada nivel reciba lo suyo.'
          : 'Ese mes no hacen falta: no hay niveles que equilibrar entre sí.') +
        ' Los niveles sin trabajo quedan con puerta cerrada.</span></li><li>' +
        X.tag('ok', 'Chimeneas') +
        '<span>' +
        fx(m.nueva) +
        ' m nuevos, ' +
        fx(m.ampliar) +
        ' m por ampliar y ' +
        fx(m.tapadas) +
        ' dibujadas que no se usan y se tapan.</span></li>' +
        ob
          .map(function (t) {
            return '<li>' + X.tag('aviso', 'Revisar') + '<span>' + t + '</span></li>';
          })
          .join('') +
        '</ul><div class="row"><button class="btn" data-a="mpCarga">Cargar en la red</button><button class="btn g" data-a="cerrar">Cancelar</button></div><p class="note">Reemplaza las labores y ventiladores actuales de la red; puedes volver con Deshacer.</p>'
    );
  }
  function cargaAire(directo) {
    var v = aire,
      p = P(),
      A = {},
      NA = {},
      m = v.mejor,
      f = mesDe(v.mes);
    if (!directo) {
      X.cerrar();
      X.foto();
    }
    var base = sinAire(p);
    base.ramas.forEach(function (b) {
      A[b.id] = b;
    });
    base.nodos.forEach(function (n) {
      NA[n.id] = 1;
    });
    p.nodos = m.net.nodos.map(function (n) {
      if (!NA[n.id]) n.va = 1;
      return n;
    });
    p.ramas = m.net.ramas.map(function (b) {
      var a = A[b.id];
      delete b.uso;
      if (!a) b.nuevo = 1;
      else if (b.col) b.orig = { a: a.a, b: a.b, n: a.n, w: a.w, h: a.h };
      if (!b.cerr) delete b.cerr;
      if (b.prop === false) delete b.prop;
      return b;
    });
    p.labores = m.labores.map(function (l) {
      l.ini = f;
      l.fin = mesDe(v.mes + 1);
      return l;
    });
    p.aire = { n: m.n, mes: f, Q: m.Q, kw: m.kw, reg: m.reguladores, bocas: m.bocas };
    aire = null;
    ponFechas(vale());
    RK = clave();
    X.S.color = 'aire';
    if (!directo) X.S.fecha = f;
    X.S.sel = null;
    X.cambia();
    if (!directo) X.toast('Circuito cargado. Revisa los avisos en la pestaña Modelo.');
  }

  /* ---------- diseño contra real ---------- */
  var CR = [
    ['#6B7F8E', 'Sin excavar'],
    ['#35B5B0', 'Según diseño'],
    ['#E9C46A', 'De más: 10 a 20 %'],
    ['#E5533D', 'De más: sobre 20 %'],
    ['#4F8FE0', 'De menos: sobre 5 %']
  ];
  function sobre(b) {
    return b.rA > 0 ? (b.rA / X.area(b) - 1) * 100 : null;
  }
  function color(b) {
    if (!(b.av > 0.02)) return CR[0][0];
    var s = sobre(b);
    return s == null ? CR[1][0] : s > 20 ? CR[3][0] : s > 10 ? CR[2][0] : s < -5 ? CR[4][0] : CR[1][0];
  }
  function colorT(t, modo) {
    if (modo === 'real') return t.hecho ? '#8C6FC4' : t.av > 0.3 ? '#F2A03D' : '#5C6E7B';
    return t.s === 'S' ? '#B9823F' : '#D9B36A';
  }
  function vReal() {
    var r = P().real;
    if (!r)
      return '<div class="panel"><h2>Diseño contra lo excavado</h2><p>Elige los sólidos levantados (DXF con mallas) y mido cuánto se excavó, la sección real y cuánto se salió del diseño. El plan parte entonces de lo que ya existe.</p><div class="row"><button class="btn g" data-a="mpReal">Elegir sólidos (DXF)</button></div><p class="note">El archivo se lee en tu equipo y no se sube a ningún sitio.</p></div>';
    var t = r.total,
      j = r.tajos;
    return (
      '<div class="panel"><h2>Diseño contra lo excavado</h2><div class="kp">' +
      X.kp('Desarrollo hecho', fx(t.av), '%') +
      X.kp('Excavado', fx(t.hecho), 'm') +
      X.kp(
        'Sección de más',
        t.sobre == null ? '—' : fx(t.sobre),
        '%',
        t.sobre > 20 ? 'bad' : t.sobre > 10 ? 'warn' : 'ok'
      ) +
      X.kp('Volumen de más', fx(t.extra), 'm³') +
      X.kp('Desvío del eje', r.eje[0] == null ? '—' : fx(r.eje[0] * 100), 'cm') +
      (j.n ? X.kp('Tajos extraídos', fx(j.hechos), 'de ' + fx(j.n)) : '') +
      '</div>' +
      (r.mas
        ? '<p>' +
          X.tag('ok', 'Agregado') +
          ' ' +
          fx(r.mas.m) +
          ' m de labores que existen y no estaban en el diseño: ' +
          [
            [r.mas.bocas, 'boca en superficie', 'bocas en superficie'],
            [r.mas.ch, 'chimenea', 'chimeneas']
          ]
            .filter(function (x) {
              return x[0];
            })
            .map(function (x) {
              return fx(x[0]) + ' ' + x[x[0] > 1 ? 2 : 1];
            })
            .concat(['rampas y galerías'])
            .join(', ') +
          '.</p>'
        : '') +
      '<div class="tw"><table><thead><tr><th>Nivel</th><th class="r">Hecho, m</th><th class="r">%</th><th class="r">Sección de más, %</th></tr></thead><tbody>' +
      r.niveles
        .filter(function (x) {
          return x.hecho > 1;
        })
        .map(function (x) {
          return (
            '<tr><td>' +
            esc(x.n) +
            '</td><td class="r">' +
            fx(x.hecho) +
            '</td><td class="r">' +
            fx(x.av) +
            '</td><td class="r">' +
            (x.sobre == null ? '—' : fx(x.sobre)) +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div>' +
      (r.peores.length
        ? '<h3>Donde más se sacó de más</h3><ul class="al">' +
          r.peores
            .slice(0, 6)
            .map(function (id) {
              var b = X.rama(id);
              return b
                ? '<li><button class="lk" data-ir="r:' +
                    esc(id) +
                    '">' +
                    esc(b.n) +
                    '</button><span>' +
                    fx(b.rw, 1) +
                    ' × ' +
                    fx(b.rh, 1) +
                    ' m; diseño ' +
                    fx(b.w, 1) +
                    ' × ' +
                    fx(b.h, 1) +
                    '</span></li>'
                : '';
            })
            .join('') +
          '</ul>'
        : '') +
      '<div class="row"><button class="btn g" data-a="mpVer">Verlo en el modelo</button><button class="btn g" data-a="mpRcsv">Descargar tabla</button><button class="btn g" data-a="mpReal">Comparar otros</button><button class="btn g" data-a="mpRq">Quitar</button></div></div>'
    );
  }
  function compara(fs) {
    fs = Array.prototype.slice.call(fs || []);
    if (!fs.length) return;
    var p = P(),
      mb =
        fs.reduce(function (s, f) {
          return s + f.size;
        }, 0) / 1e6;
    if (typeof Worker === 'undefined') {
      X.toast('Este navegador no puede leer archivos tan grandes');
      return;
    }
    /* un DXF binario empieza con su firma: se avisa sin leerlo entero */
    Promise.all(
      fs.map(function (f) {
        return f.slice(0, 22).text();
      })
    )
      .then(function (c) {
        if (
          c.some(function (t) {
            return /^AutoCAD Binary/.test(t);
          })
        ) {
          X.toast('Es un DXF binario: guárdalo como DXF de texto');
          return null;
        }
        return corre(
          'Midiendo ' + fx(Math.max(1, mb)) + ' MB de sólidos. En archivos grandes tarda unos minutos.',
          'COMPARA.corre',
          [fs, sinReal(red()), p.tajos || [], {}]
        );
      })
      .then(function (r) {
        if (!r || P() !== p) return;
        if (!r.ok) {
          X.lateral();
          X.toast(r.err);
          return;
        }
        X.foto();
        aplica(r);
        X.S.color = 'real';
        var c = (r.mas && r.mas.cabezas) || [];
        sigue(p);
        if (c.length) dCabezas(c);
      })
      .catch(calla);
  }
  function sigue(p) {
    var s = p.plan ? programa(true) : null;
    X.cambia();
    if (s) s.catch(calla);
    X.toast('Comparación lista' + (p.plan ? '. El plan parte ahora de lo excavado.' : ''));
  }
  /* chimeneas con la cabeza libre: ¿cuál sale a superficie? El dibujo no lo dice y de eso depende por dónde sale el aire */
  function dCabezas(c) {
    X.dlg(
      '<h2>¿Por dónde sale el aire?</h2><p>' +
        (c.length > 1 ? 'Estas chimeneas no tienen' : 'Esta chimenea no tiene') +
        ' nada encima. Marca ' +
        (c.length > 1 ? 'las que salen' : 'si sale') +
        ' a superficie: el aire viciado irá por ahí.</p><form id="mpC"><div class="dboc">' +
        c
          .slice(0, 6)
          .map(function (x, i) {
            return (
              '<label><input type="checkbox" data-n="' +
              esc(x.id) +
              '"' +
              (i || x.L < 30 ? '' : ' checked') +
              '> Chimenea de ' +
              fx(x.L) +
              ' m y ' +
              fx(x.d, 1) +
              ' m de diámetro, cabeza en ' +
              fx(x.z) +
              '</label>'
            );
          })
          .join('') +
        '</div><div class="row"><button class="btn">Seguir</button></div><p class="note">Puedes cambiarlo después tocando ese punto en el modelo.</p></form>'
    );
  }
  function sinReal(d) {
    return {
      nodos: d.nodos,
      ramas: d.ramas.filter(function (b) {
        return !b.real;
      })
    };
  }
  /* pasa lo medido a cada tramo y tajo */
  function aplica(r) {
    var p = P();
    quita();
    var B = {},
      T = {};
    p.ramas.forEach(function (b) {
      B[b.id] = b;
    });
    (p.tajos || []).forEach(function (t) {
      T[t.id] = t;
    });
    function d(x, k) {
      return +x.toFixed(k);
    }
    r.ramas.forEach(function (x) {
      var b = B[x.id];
      if (x.av > 0.02) b.av = d(x.av, 2);
      if (x.A) {
        b.rA = d(x.A, 1);
        b.rw = d(x.w, 1);
        b.rh = d(x.h, 1);
        b.re = d(x.eje, 1);
        if (x.piso != null) b.rp = d(x.piso, 1);
      }
    });
    r.tajos.forEach(function (x) {
      var e = CP.estadoT(x),
        t = T[x.id];
      if (e) t.av = d(Math.min(1, x.frac / 0.75), 2);
      if (e === 2) t.hecho = 1;
    });
    p.real = Object.assign({ f: X.hoy(), t: Date.now(), malas: r.st.malas }, r.res);
    if (r.mas && r.mas.ramas.length) {
      var pre = X.uid('x') + '_';
      sueltaAire(p);
      CP.suma(p, r.mas, pre);
      p.real.mas = { m: Math.round(r.mas.m), bocas: r.mas.bocas, ch: r.mas.chimeneas };
      r.mas.cabezas.forEach(function (c) {
        c.id = pre + c.id;
      });
    }
  }
  /* vuelve al diseño sin el circuito cargado: sus tramos cuelgan de labores que van a cambiar */
  function sueltaAire(p) {
    var b = sinAire(p),
      us = {};
    p.nodos = b.nodos;
    p.ramas = b.ramas;
    delete p.aire;
    b.ramas.forEach(function (x) {
      us[x.id] = 1;
    });
    p.labores = (p.labores || []).filter(function (l) {
      return !l.plan || us[l.rama];
    });
  }
  function quita() {
    var p = P();
    if (
      p.ramas.some(function (b) {
        return b.real;
      })
    ) {
      sueltaAire(p);
      p.ramas = sinReal(p).ramas;
      var us = {};
      p.ramas.forEach(function (b) {
        us[b.a] = us[b.b] = 1;
      });
      p.nodos = p.nodos.filter(function (n) {
        return us[n.id] || !n.real;
      });
      p.labores = (p.labores || []).filter(function (l) {
        return (
          !l.plan ||
          p.ramas.some(function (b) {
            return b.id === l.rama;
          })
        );
      });
    }
    p.ramas.forEach(function (b) {
      ['av', 'rA', 'rw', 'rh', 're', 'rp'].forEach(function (k) {
        delete b[k];
      });
    });
    (p.tajos || []).forEach(function (t) {
      delete t.av;
      delete t.hecho;
    });
    delete p.real;
  }
  function csv(n, filas) {
    X.baja(
      n,
      '\ufeff' +
        filas
          .map(function (f) {
            return f
              .map(function (v) {
                if (typeof v === 'number') return String(+v.toFixed(2)).replace('.', ',');
                v = String(v == null ? '' : v);
                /* una celda que empieza por = + - @ se abriría como fórmula */
                if (/^[=+\-@\t\r]/.test(v)) v = "'" + v;
                return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
              })
              .join(';');
          })
          .join('\r\n'),
      'text/csv;charset=utf-8'
    );
  }

  /* ---------- a Planificación ---------- */
  var lleva = null;
  function dLleva(n) {
    var a = mesVisto(),
      L = PM.frentes(red(), P().tajos || [], vale(), a, a + n);
    lleva = { L: L, n: n };
    var inv = P().demo
      ? '<p>' +
        X.tag('aviso', 'Datos inventados') +
        ' Estos frentes son de la mina modelo. Agrégalos solo si es una mina de práctica.</p>'
      : '';
    X.dlg(
      '<h2>Llevar a Planificación</h2>' +
        inv +
        '<form id="mpL"><div class="fg"><label class="f">Desde<input value="' +
        ET.texto(mesDe(a)) +
        '" disabled></label><label class="f">Meses<select data-k="n">' +
        [1, 3, 6, 12]
          .map(function (k) {
            return '<option' + (k === n ? ' selected' : '') + '>' + k + '</option>';
          })
          .join('') +
        '</select></label></div>' +
        (L.length
          ? '<ul class="al fr">' +
            L.map(function (f, i) {
              return (
                '<li><label class="ck"><input type="checkbox" data-i="' +
                i +
                '" checked>' +
                esc(f.nombre) +
                '</label><span>' +
                fx(f.ancho, 1) +
                ' × ' +
                fx(f.alto, 1) +
                ' m · ' +
                (f.ton ? fx(f.ton) + ' t' : fx(f.m) + ' m de avance') +
                '</span></li>'
              );
            }).join('') +
            '</ul>'
          : '<p>No empieza ningún frente en esos meses.</p>') +
        (X.S.mina && X.escribe()
          ? '<div class="row"><button class="btn"' +
            (L.length ? '' : ' disabled') +
            '>Agregar a ' +
            (P().demo ? esc(X.S.mina.nombre || 'mi mina') : 'la mina') +
            '</button><button type="button" class="btn g" data-a="cerrar">Cancelar</button></div><p class="note">Solo agrega los que faltan: un frente con el mismo nombre se queda como está. Los tajos llevan medidas, dilución y precedencia; ajústalos en Planificación y diseña su tronadura en Per&amp;Vol.</p>'
          : '<p class="note">' +
            (X.S.mina
              ? 'Tu rol es de lectura: pide a un administrador que los agregue.'
              : 'Entra con tu cuenta para agregarlos a tu mina.') +
            '</p><div class="row"><button type="button" class="btn g" data-a="cerrar">Cerrar</button></div>') +
        '</form>'
    );
  }
  function guardaF() {
    var L = X.$$('#mpL [data-i]:checked').map(function (c) {
        return lleva.L[+c.dataset.i];
      }),
      bt = X.$('#mpL .btn');
    if (!L.length) {
      X.toast('Marca al menos un frente');
      return;
    }
    bt.disabled = true;
    X.frentes(L).then(
      function (r) {
        X.cerrar();
        X.toast(
          r.n +
            (r.n === 1 ? ' frente agregado' : ' frentes agregados') +
            (r.ya ? '; ' + r.ya + ' ya existían' : '') +
            '. Están en Planificación.'
        );
      },
      function () {
        bt.disabled = false;
        X.toast('No se pudo guardar: revisa la conexión');
      }
    );
  }

  /* ---------- eventos ---------- */
  function lee(f) {
    var o = {},
      mal = '',
      LIM = {
        ton: [10, 5e6],
        dev: [5, 2e4],
        avance: [5, 500],
        ritmo: [10, 1e6],
        rell: [10, 5e6],
        dens: [1.5, 6],
        recup: [30, 100],
        dil: [0, 60],
        forma: [30, 100],
        prep: [0, 12],
        cura: [0, 12],
        bloque: [1, 30],
        corona: [0, 30],
        lleva: [1, 10]
      };
    X.$$('#' + f + ' [data-k]').forEach(function (i) {
      var k = i.dataset.k,
        v = i.value.trim();
      if (k === 'ini') {
        if (!ET.RE.test(v)) mal = 'Escribe el mes de inicio como 2027-01.';
        o.ini = v;
        return;
      }
      if (k === 'metodo' || k === 'frente') {
        if (v !== PM.DEF[k]) o[k] = v;
        return;
      }
      if (v === '') return;
      v = X.num(v);
      if (v === '' || v < LIM[k][0] || v > LIM[k][1])
        mal =
          i.parentNode.firstChild.textContent.trim() +
          ': debe estar entre ' +
          fx(LIM[k][0], LIM[k][0] % 1 ? 1 : 0) +
          ' y ' +
          fx(LIM[k][1]) +
          '.';
      else o[k] = v;
    });
    return { o: o, mal: mal };
  }
  document.addEventListener('submit', function (e) {
    var id = e.target.id;
    if (id === 'mpF') {
      var q = lee('mpF');
      X.$('#mpE').textContent = q.mal;
      if (q.mal) return;
      var ini = q.o.ini,
        fl = P().plan && P().plan.flota;
      delete q.o.ini;
      X.foto();
      P().plan = { ini: ini, o: q.o };
      if (fl) P().plan.flota = fl;
      programa(true)
        .then(function (r) {
          if (r) X.cambia();
        })
        .catch(calla);
    }
    if (id === 'mpA') {
      var o = { flota: X.$('#mpA [data-k=flota]').value },
        m = X.$('#mpA [data-k=mes]').value;
      if (m !== '') o.mes = +m;
      busca(o).catch(calla);
    }
    if (id === 'mpL') guardaF();
    if (id === 'mpC') {
      var si = {},
        pc = P();
      X.$$('#mpC [data-n]:checked').forEach(function (i) {
        si[i.dataset.n] = 1;
      });
      pc.nodos.forEach(function (n) {
        if (!si[n.id]) return;
        n.sup = true;
        n.n = 'Chimenea ' + Math.round(n.z);
      });
      X.cerrar();
      if (Object.keys(si).length) sigue(pc);
    }
  });
  document.addEventListener('change', function (e) {
    if (e.target.closest('#mpL') && e.target.dataset.k === 'n') dLleva(+e.target.value);
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-mes]');
    if (b && b.tagName === 'BUTTON') X.ir(b.dataset.mes);
  });
  var acc = {
    mpUne: function () {
      var p = P(),
        L = PM.accesos(red()),
        ac = p.ramas.filter(function (b) {
          return b.tipo === 'rampa' || b.tipo === 'acceso';
        })[0] || { w: 4, h: 4 };
      X.foto();
      L.forEach(function (x, i) {
        p.ramas.push({
          id: X.uid('r'),
          n: 'Unión ' + (i + 1),
          a: x.a,
          b: x.b,
          L: x.L,
          forma: 'arco',
          w: ac.w,
          h: ac.h,
          sup: 'tip',
          tipo: 'rampa',
          prop: true
        });
      });
      programa(true)
        .then(function () {
          X.cambia();
          X.toast(L.length + ' uniones agregadas como propuesta');
        })
        .catch(calla);
    },
    mpLleva: function () {
      dLleva(3);
    },
    mpCsv: function () {
      var r = vale(),
        T = {};
      P().tajos.forEach(function (t) {
        T[t.id] = t.n;
      });
      csv(
        'plan_de_mina_' + X.hoy() + '.csv',
        [['Mes', 'Desarrollo m', 'Mineral t', 'Mineral sin dilucion t', 'Relleno m3', 'Frentes', 'Tajos']].concat(
          r.meses.map(function (m, i) {
            return [
              mesDe(i),
              m.m,
              m.ton,
              m.min,
              m.rell,
              m.fr,
              m.tajos
                .map(function (k) {
                  return T[k];
                })
                .join(' ')
            ];
          })
        )
      );
    },
    mpCarga: function () {
      cargaAire();
    },
    mpReal: function () {
      X.elige('.dxf', true, compara);
    },
    mpVer: function () {
      X.S.color = 'real';
      X.pinta();
    },
    mpRq: function () {
      X.foto();
      quita();
      if (X.S.color === 'real') X.S.color = 'tipo';
      X.cambia();
    },
    mpRcsv: function () {
      csv(
        'diseno_contra_real_' + X.hoy() + '.csv',
        [
          [
            'Labor',
            'Tipo',
            'Nivel',
            'Metros',
            'Excavado %',
            'Seccion diseno m2',
            'Seccion real m2',
            'De mas %',
            'Ancho real m',
            'Alto real m',
            'Desvio del eje m',
            'Piso m'
          ]
        ]
          .concat(
            P().ramas.map(function (b) {
              var s = sobre(b);
              return [
                b.n,
                b.tipo || '',
                b.zona || '',
                +b.L || 0,
                (b.av || 0) * 100,
                X.area(b),
                b.rA || '',
                s == null ? '' : s,
                b.rw || '',
                b.rh || '',
                b.re == null ? '' : b.re,
                b.rp == null ? '' : b.rp
              ];
            })
          )
          .concat(
            (P().tajos || []).map(function (t) {
              return [t.n, 'tajo', t.zona, t.L, (t.av || 0) * 100, '', '', '', '', '', '', ''];
            })
          )
      );
    }
  };
  return {
    vista: vista,
    acc: acc,
    color: color,
    colorT: colorT,
    leyenda: CR,
    hay: hay,
    programa: programa,
    busca: busca,
    carga: cargaAire,
    compara: compara,
    aplica: aplica,
    plan: vale
  };
};
