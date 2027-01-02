(function () {
  'use strict';
  var E = window.SVE,
    C = window.STRUCTIAR_CFG || {},
    sb = null;
  try {
    sb = supabase.createClient(C.url, C.key, { auth: { persistSession: true, autoRefreshToken: true } });
  } catch (e) {}
  function $(s) {
    return document.querySelector(s);
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fx(n, d) {
    n = +n;
    if (!isFinite(n)) return '—';
    return n.toLocaleString('es-EC', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function f0(n) {
    return fx(n, 0);
  }
  function f1(n) {
    return fx(n, 1);
  }
  function f2(n) {
    return fx(n, 2);
  }
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  /* ciencia: autorización de uso anónimo de datos para validar la constante c v2 */
  function sciKey() {
    return 'sci-c-v1:' + ((S.mina && S.mina.id) || 'demo');
  }
  function sciEstado() {
    if (S.sciDoc && S.sciDoc.acepta != null) return S.sciDoc.acepta ? 'si' : 'no';
    try {
      return localStorage.getItem(sciKey());
    } catch (e) {
      return null;
    }
  }
  function sciAbrir() {
    var d = $('#sciDlg');
    if (!d) return;
    var e = sciEstado(),
      puede = S.rol === 'admin' || S.rol === 'colaborador';
    $('#sciEst').textContent =
      (e === 'si' ? 'Estado actual: autorizado. ' : e === 'no' ? 'Estado actual: no autorizado. ' : '') +
      (puede || !S.mina
        ? ''
        : 'Solo un Administrador o Colaborador de la mina puede decidir; tu respuesta queda en este equipo.');
    d.hidden = false;
  }
  function sciGuardar(si) {
    try {
      localStorage.setItem(sciKey(), si ? 'si' : 'no');
    } catch (e) {}
    var doc = {
      acepta: si,
      fecha: new Date().toISOString(),
      version: 1,
      alcance: 'constante-c-v2',
      uid: S.uid || null,
      rol: S.rol || null
    };
    S.sciDoc = doc;
    if (typeof sb !== 'undefined' && sb && S.mina && S.mina.id && (S.rol === 'admin' || S.rol === 'colaborador'))
      sb.from('docs')
        .upsert({ mina_id: S.mina.id, coll: 'ciencia', id: 'consentimiento', data: doc })
        .then(
          function () {},
          function () {}
        );
    $('#sciDlg').hidden = true;
    toast(
      si
        ? 'Gracias: los disparos que registres con la constante c v2 aportarán a su validación'
        : 'Entendido: tus datos no se usarán en la investigación'
    );
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-a]');
    if (a) {
      var k = a.dataset.a;
      if (k === 'sciSi') return sciGuardar(true);
      if (k === 'sciNo') return sciGuardar(false);
      if (k === 'sciLuego') {
        $('#sciDlg').hidden = true;
        return;
      }
      if (k === 'sciVer') {
        e.preventDefault();
        return sciAbrir();
      }
    }
    if (e.target.id === 'sciDlg') e.target.hidden = true;
  });
  var tt;
  function toast(m) {
    var t = $('#toast');
    t.textContent = m;
    t.hidden = false;
    clearTimeout(tt);
    tt = setTimeout(function () {
      t.hidden = true;
    }, 3400);
  }
  function get(o, p) {
    return p.split('.').reduce(function (a, k) {
      return a == null ? a : a[k];
    }, o);
  }
  function set(o, p, v) {
    var ks = p.split('.'),
      l = ks.pop(),
      t = ks.reduce(function (a, k) {
        return (a[k] = a[k] || {});
      }, o);
    t[l] = v;
  }

  /* ---------- estado ---------- */
  var S = {
    ringSel: null,
    uid: null,
    mina: null,
    rol: null,
    pro: false,
    frentes: {},
    disparos: [],
    disenos: {},
    sismos: {},
    cat: E.CATALOGO.slice(),
    id: null,
    dirty: false,
    tab: 'diseno',
    modo: 'tipo',
    sel: null,
    sim: null
  };
  var D = E.defaults(),
    R = null;
  /* arranque seguro: si la página no terminó de cargar dos veces seguidas, se abre con valores iniciales */
  var BOOT = 0,
    RESCATE = false;
  try {
    BOOT = +localStorage.getItem('svp-boot') || 0;
    localStorage.setItem('svp-boot', String(BOOT + 1));
    if (BOOT >= 2) {
      RESCATE = true;
      localStorage.setItem('svp-borrador-rescate', localStorage.getItem('svp-borrador') || '');
      localStorage.removeItem('svp-borrador');
      localStorage.removeItem('svp-onda');
      localStorage.setItem('svp-boot', '1');
    }
  } catch (e) {}
  function bootOk() {
    try {
      localStorage.setItem('svp-boot', '0');
    } catch (e) {}
  }
  function mallaPrevia(x) {
    if (x && x.malla && x.malla.auto == null) x.malla.auto = +x.malla.B === 0.8 && +x.malla.E === 0.9;
    if (x && x.perf && x.perf.auto == null) x.perf.auto = false;
    return x;
  }
  try {
    var ls = mallaPrevia(JSON.parse(localStorage.getItem('svp-borrador')));
    if (ls && ls.tipo === 'larga') D = Object.assign(E.LH.defaultsLH(), ls);
    else if (ls && ls.geom) D = Object.assign(E.defaults(), ls);
  } catch (e) {}
  function LHm() {
    return D.tipo === 'larga';
  }
  /* valores a medio escribir (vacío, 0, fuera de rango) se acotan antes de calcular para que el motor nunca reciba datos imposibles */
  function sanear(d) {
    var c = JSON.parse(JSON.stringify(d)),
      def = LHm() ? E.LH.defaultsLH() : E.defaults();
    curSteps().forEach(function (st) {
      st.f.forEach(function (f) {
        if (f[0] !== 'num') return;
        var p = f[1],
          mi = +f[5],
          ma = +f[6],
          v = get(c, p),
          dv = get(def, p),
          n = v == null || v === '' ? NaN : +v;
        if (!isFinite(n)) {
          set(c, p, dv == null ? null : dv);
          return;
        }
        if (isFinite(mi) && n < mi) {
          if (dv == null) {
            set(c, p, null);
            return;
          }
          n = mi;
        }
        if (isFinite(ma) && n > ma) n = ma;
        set(c, p, n);
      });
    });
    (c.estaciones || []).forEach(function (e) {
      ['x', 'w', 'dip', 'off', 'ley'].forEach(function (k) {
        if (e[k] != null && !isFinite(+e[k])) e[k] = null;
      });
      if (+e.w > 30) e.w = 30;
      if (+e.dip > 90) e.dip = 90;
    });
    (c.estructuras || []).forEach(function (e) {
      if (!isFinite(+e.dip)) e.dip = null;
      if (!isFinite(+e.dd)) e.dd = null;
    });
    return c;
  }
  function calc() {
    if (S.editDe !== D) {
      S.editDe = D;
      S.edit = null;
    }
    var c = sanear(D);
    R = LHm() ? E.LH.disenarLH(c) : E.disenar(c, S.cat);
    if (!LHm()) seguirSeleccion();
  }

  /* ---------- límite de vibración por norma (normas.js) ---------- */
  var NORMA_PPV = [['', 'Límite de la mina (labor subterránea o roca)']].concat(
    Object.keys(NORMAS_MINA.PPV).map(function (k) {
      return [k, NORMAS_MINA.PPV[k].n];
    })
  );
  function ppvNorma() {
    var v = D.vibr;
    if (!v || !NORMAS_MINA.PPV[v.norma]) return;
    v.lim = NORMAS_MINA.ppvLim(v.norma, v.frec, v.dist);
    var el = document.querySelector('[data-p="vibr.lim"]');
    if (el) el.value = v.lim;
  }
  function fL(x) {
    return +x % 1 ? f1(+x) : f0(+x);
  }
  function ppvFuente(v) {
    var p = v && NORMAS_MINA.PPV[v.norma];
    return p
      ? p.f + (p.frec ? (+v.frec > 0 ? ' a ' + f0(v.frec) + ' Hz' : ', sin frecuencia medida') : '')
      : 'límite de la mina';
  }

  /* ---------- pasos (formulario) ----------
   Cada paso muestra primero lo que decide el diseño. ['mas', título, resumen] … ['fin'] guarda el resto en un bloque plegado
   cuyo resumen dice qué valores se están usando; si(condición, campo) muestra un campo solo cuando hace falta. */
  function si(condicion, campo) {
    campo.si = condicion;
    return campo;
  }
  function clasifica() {
    var modos = [].slice.call(arguments);
    return function () {
      return modos.indexOf((D.roca && D.roca.clasif) || 'rmr') >= 0;
    };
  }
  function qPrimaEscrito() {
    return !D.veta || D.veta.qModo !== 'rmr';
  }
  function factoresEscritos() {
    return !D.veta || D.veta.auto !== true;
  }
  function tiposDeCorte() {
    return Object.keys(E.CORTES)
      .filter(function (k) {
        return E.CORTES_EN_FILA.indexOf(k) < 0 || D.corte.tipo === k;
      })
      .map(function (k) {
        return [k, E.CORTES[k]];
      });
  }
  function resumenArranque() {
    if (!R || !R.corte) return '';
    return R.corte.cuna
      ? 'centro a ' + f2(R.cy) + ' m del piso'
      : R.nAl + ' alivios · Ø equivalente ' + f0(R.phiEq * 1000) + ' mm · centro a ' + f2(R.cy) + ' m del piso';
  }
  function resumenEstandar() {
    return D.ref && +D.ref.n > 0 ? f0(D.ref.n) + ' barrenos' : 'opcional, para auditarlo';
  }
  function resumenUbicacion() {
    return D.loc && D.loc.e != null && D.loc.n != null ? 'con coordenadas' : 'opcional';
  }
  function resumenEnsayos() {
    if (!R || LHm()) return '';
    var ro = D.roca,
      partes = ['c ' + f2(R.c) + (+ro.c > 0 ? ' (tuya)' : ''), f2(ro.dens) + ' t/m³'];
    if (R.ppvc)
      partes.push('σt ' + f1(R.ppvc.st) + ' MPa', 'E ' + f0(R.ppvc.ei) + ' GPa', 'Vp ' + f0(R.ppvc.vp) + ' m/s');
    return partes.join(' · ');
  }
  function resumenVeta() {
    return R && R.c != null ? 'c ' + f2(R.c) + (+D.veta.c > 0 ? ' (tuya)' : ' estimada') : '';
  }
  /* la clasificación que usa la mina se convierte en el RMR con el que calcula el motor */
  function derivarRoca(campo) {
    if (campo === 'roca.clase' && E.CLASES[D.roca.clase]) {
      var k = E.CLASES[D.roca.clase];
      D.roca.estructura = k.estructura;
      if (!E.lito(D.roca.lito)) D.roca.ucs = k.ucs;
    }
    if (/^roca\.(clasif|gsi|q|clase)$/.test(campo)) {
      var rmr = E.rmrDe(D.roca);
      if (rmr != null) D.roca.rmr = rmr;
    }
    if (/^veta\.(qModo|rmr)$/.test(campo) && D.veta.qModo === 'rmr')
      D.veta.q = Math.min(100, Math.round(Math.exp(((+D.veta.rmr || 50) - 44) / 9) * 100) / 100);
  }
  function notasRoca() {
    var n = $('#rmrNota');
    if (n && D.roca) {
      var modo = D.roca.clasif || 'rmr',
        falta = modo !== 'rmr' && E.rmrDe(D.roca) == null;
      n.textContent = falta
        ? 'Falta el dato: por ahora se calcula con RMR ' + f0(D.roca.rmr) + '.'
        : (modo === 'rmr' ? 'Clase ' : 'Equivale a RMR ' + f0(D.roca.rmr) + ', clase ') +
          E.claseDe(+D.roca.rmr) +
          { rmr: '', gsi: ' (GSI + 5)', q: ' (9·ln Q + 44)', vista: ' (centro de la clase)' }[modo] +
          '.';
    }
    var q = $('#qNota');
    if (q && D.veta) q.textContent = D.veta.qModo === 'rmr' ? "Q' = e^((RMR − 44)/9) = " + f2(D.veta.q) + '.' : '';
  }

  /* arranques que se ofrecen: número de alivios y cómo se agrupan */
  var ARRANQUES = [
    ['central', 1],
    ['rombo', 2],
    ['triangulo', 3],
    ['rombo', 4],
    ['cuadrado', 4],
    ['cuadrado', 5],
    ['rombo', 5],
    ['hexagono', 6]
  ];
  function arranqueActual() {
    var c = D.corte;
    if (c.tipo === 'cuna') return 'cuna';
    if (!c.disp || E.CORTES_EN_FILA.indexOf(c.tipo) >= 0) return null;
    var n = Math.min(SVE.ARR.MAXIMO, Math.round(+c.nAliv) || 0);
    return n ? SVE.ARR.elegir(n, c.disp) + '-' + n : null;
  }
  function dibujoArranque(disp, n) {
    var s = SVE.ARR.primeraSeccion({
        n: n,
        disposicion: disp,
        sep: 0.2,
        equivalente: 0.1 * Math.sqrt(n),
        diametro: 0.1,
        cargado: 0.045
      }),
      k = 20 / s.distancia;
    function punto(p, r, clase) {
      return '<circle class="' + clase + '" cx="' + f2p(p.x * k) + '" cy="' + f2p(-p.y * k) + '" r="' + r + '"/>';
    }
    return (
      '<svg viewBox="-26 -26 52 52" aria-hidden="true">' +
      s.alivios
        .map(function (p) {
          return punto(p, Math.max(3, 0.05 * k), 'va');
        })
        .join('') +
      s.cargados
        .map(function (p) {
          return punto(p, 2.6, 'ca');
        })
        .join('') +
      '</svg>'
    );
  }
  function f2p(v) {
    return (Math.round(v * 100) / 100).toString();
  }
  var DIBUJO_CUNA =
    '<svg viewBox="-26 -26 52 52" aria-hidden="true"><path class="li" d="M-20-16L-3 0M20-16L3 0M-20 16L-3 16M20 16L3 16"/>' +
    [-16, 0, 16]
      .map(function (y) {
        return (
          '<circle class="ca" cx="-20" cy="' + y + '" r="2.6"/><circle class="ca" cx="20" cy="' + y + '" r="2.6"/>'
        );
      })
      .join('') +
    '</svg>';
  function htmlArranques() {
    var actual = arranqueActual();
    function boton(id, dibujo, nombre, detalle) {
      return (
        '<button type="button" data-a="arranque" data-id="' +
        id +
        '" aria-pressed="' +
        (actual === id) +
        '">' +
        dibujo +
        '<b>' +
        esc(nombre) +
        '</b><small>' +
        esc(detalle) +
        '</small></button>'
      );
    }
    return (
      '<div class="arrq" role="group" aria-label="Disposición del arranque">' +
      ARRANQUES.map(function (a) {
        var nombre = SVE.ARR.DISPOSICIONES[a[0]].nombre.replace(' (diamante)', '');
        return boton(
          a[0] + '-' + a[1],
          dibujoArranque(a[0], a[1]),
          nombre + (a[1] === 5 ? ' y centro' : ''),
          a[1] + (a[1] > 1 ? ' alivios' : ' alivio')
        );
      }).join('') +
      boton('cuna', DIBUJO_CUNA, 'Cuña en V', 'sin alivios') +
      '</div>' +
      (actual
        ? ''
        : '<p class="arrn">Este diseño se guardó con los alivios en fila y se conserva así. Elige una disposición para cambiarlo.</p>')
    );
  }
  function aplicarArranque(id) {
    var p = id.split('-');
    if (id === 'cuna') D.corte.tipo = 'cuna';
    else {
      if (D.corte.tipo !== 'quemado1') D.corte.tipo = 'quemado2';
      D.corte.disp = p[0];
      D.corte.nAliv = +p[1];
    }
    soltarEdicionDelCorte();
    renderSteps();
    changed(true);
  }
  /* los taladros del arranque movidos a mano eran de la disposición anterior */
  function soltarEdicionDelCorte() {
    if (!SVE.EDI.hay(D.edicion)) return;
    var antes = JSON.stringify(D.edicion);
    guardarPaso();
    D.edicion = SVE.EDI.sinCorte(D.edicion);
    if (JSON.stringify(D.edicion) !== antes) toast('Se retiraron los cambios a mano del arranque anterior');
  }

  var STEPS = [
    {
      n: '1',
      t: 'Labor y arranque',
      sum: function () {
        return (
          f1(D.geom.W) +
          '×' +
          f1(D.geom.H) +
          ' m · ' +
          f2(D.geom.L) +
          ' m · Ø' +
          D.malla.d +
          ' mm · ' +
          (E.CORTES[D.corte.tipo] || '').split(' (')[0].toLowerCase()
        );
      },
      k: ['B', 'E', 'taco', 'corte', 'eff', 'edicion'],
      f: [
        ['sub', 'Geometría'],
        [
          'sel',
          'geom.forma',
          'Forma de la sección',
          [
            ['herradura', 'Herradura (bóveda)'],
            ['rect', 'Rectangular']
          ]
        ],
        ['num', 'geom.W', 'Ancho', 'm', 0.1, 1.2, 12],
        ['num', 'geom.H', 'Alto', 'm', 0.1, 1.2, 12],
        [
          'num',
          'geom.flecha',
          'Flecha de la bóveda',
          'm',
          0.05,
          0.1,
          6,
          'Vacío = semicírculo (ancho/2). Menor = bóveda rebajada; el área sale de la sección dibujada.'
        ],
        [
          'num',
          'geom.grad',
          'Gradiente de la labor',
          '%',
          0.5,
          -20,
          20,
          '+ sube, − baja. Los barrenos van paralelos a la gradiente.'
        ],
        [
          'num',
          'geom.L',
          'Profundidad de perforación',
          'm',
          0.1,
          0.6,
          6,
          'Largo del barreno: barra de 4, 6, 8, 12 o 14 pies.'
        ],
        [
          'num',
          'geom.eff',
          'Eficiencia de avance esperada',
          '%',
          1,
          50,
          100,
          'Usa la eficiencia real medida en la pestaña Real.'
        ],
        [
          'sel',
          'geom.effBase',
          'Origen de la eficiencia',
          [
            ['supuesta', 'Supuesta (sin medición)'],
            ['medida', 'Medida en disparos reales']
          ]
        ],
        ['sub', 'Malla'],
        ['num', 'malla.d', 'Diámetro de barreno', 'mm', 1, 25, 64],
        [
          'sel',
          'malla.auto',
          'Burden y espaciamiento',
          [
            ['true', 'Automáticos según la roca (Langefors–Holmberg)'],
            ['false', 'Los escribo yo (mi estándar)']
          ]
        ],
        ['num', 'malla.B', 'Burden', 'm', 0.05, 0.3, 2, null, 'bsug'],
        ['num', 'malla.E', 'Espaciamiento', 'm', 0.05, 0.3, 2.4],
        ['num', 'malla.taco', 'Taco', 'm', 0.05, 0.1, 1.5],
        ['num', 'malla.zapTaco', 'Taco en zapateras', 'm', 0.05, 0, 1],
        [
          'sel',
          'malla.tuboZap',
          'Tubos de arrastre en zapateras',
          [
            ['no', 'No'],
            ['si', 'Sí']
          ]
        ],
        ['sub', 'Arranque (corte)'],
        ['arranques'],
        ['num', 'corte.dAliv', 'Diámetro de alivio (escariado)', 'mm', 1, 38, 152],
        ['mas', 'Ajustes del arranque', resumenArranque],
        ['sel', 'corte.tipo', 'Tipo de corte', tiposDeCorte],
        [
          'num',
          'corte.nAliv',
          'Barrenos de alivio (vacíos)',
          'u',
          1,
          0,
          6,
          'Cara libre del corte. En quemados son obligatorios.'
        ],
        [
          'num',
          'corte.sep',
          'Separación entre alivios',
          'm',
          0.01,
          0.05,
          0.8,
          'De centro a centro. Vacío = 2 diámetros.'
        ],
        [
          'num',
          'corte.dx',
          'Desplazamiento lateral del corte',
          'm',
          0.05,
          -3,
          3,
          'Desde el eje (− izquierda, + derecha). También puedes arrastrarlo en el esquema.'
        ],
        ['num', 'corte.y', 'Altura del corte sobre el piso', 'm', 0.05, 0.4, 8],
        ['fin'],
        [
          'sel',
          'sequia',
          'Barreno de cuneta (sequía)',
          [
            ['no', 'Sin sequía'],
            ['izq', 'Sí, lado izquierdo'],
            ['der', 'Sí, lado derecho']
          ]
        ],
        ['mas', 'Tu estándar actual', resumenEstandar],
        [
          'num',
          'ref.n',
          'Barrenos totales del estándar',
          'u',
          1,
          4,
          400,
          'Incluye alivios. Se compara contra la literatura.'
        ],
        ['num', 'ref.kg', 'Explosivo total del estándar', 'kg', 1, 1, 5000],
        [
          'num',
          'ref.rws',
          'Potencia relativa del explosivo del estándar',
          '% ANFO',
          1,
          50,
          200,
          'Vacío = la del explosivo de este diseño.'
        ],
        ['num', 'ref.av', 'Avance efectivo del estándar', 'm', 0.05, 0.3, 8],
        ['num', 'ref.espC', 'Espaciamiento de contorno del estándar', 'm', 0.01, 0.2, 2],
        ['fin']
      ]
    },
    {
      n: '2',
      t: 'Macizo rocoso y estructuras',
      sum: function () {
        var lt = E.lito(D.roca.lito);
        return (
          (lt ? lt.n + ' · ' : '') +
          'RMR ' +
          D.roca.rmr +
          ' · UCS ' +
          D.roca.ucs +
          ' MPa · ' +
          ((D.estructuras || []).length ? D.estructuras.length + ' familias' : 'sin estructuras') +
          (+D.roca.c > 0 ? ' · c ' + D.roca.c : '')
        );
      },
      k: ['fc', 'dano', 'frag', 'estr'],
      f: [
        [
          'sel',
          'roca.lito',
          'Tipo de roca (litología)',
          [['', 'Sin elegir: uso mis ensayos']].concat(
            E.LITO.map(function (l) {
              return [l.id, l.n + ' · ' + l.g];
            })
          ),
          'lito'
        ],
        [
          'sel',
          'roca.clasif',
          '¿Cómo mides la calidad de la roca?',
          [
            ['rmr', 'RMR (Bieniawski)'],
            ['gsi', 'GSI (Hoek)'],
            ['q', 'Q (Barton)'],
            ['vista', 'A la vista, sin medirla']
          ]
        ],
        si(clasifica('rmr'), ['num', 'roca.rmr', 'RMR', '', 1, 10, 95]),
        si(clasifica('gsi'), ['num', 'roca.gsi', 'GSI', '', 1, 10, 100]),
        si(clasifica('q'), ['num', 'roca.q', 'Q de Barton', '', 0.01, 0.001, 1000]),
        si(clasifica('vista'), [
          'sel',
          'roca.clase',
          'La roca del frente es',
          [['', 'Elige la que más se parece']].concat(
            Object.keys(E.CLASES).map(function (k) {
              return [k, E.CLASES[k].n];
            })
          )
        ]),
        ['nota', 'rmrNota'],
        ['num', 'roca.ucs', 'Resistencia a compresión (UCS)', 'MPa', 5, 5, 300],
        [
          'sel',
          'roca.estructura',
          'Estructura',
          [
            ['masiva', 'Masiva / juntas apretadas'],
            ['moderada', 'Moderadamente fracturada'],
            ['fracturada', 'Fracturada'],
            ['muy', 'Muy fracturada / con fallas']
          ]
        ],
        [
          'sel',
          'roca.agua',
          'Condición de agua',
          [
            ['seco', 'Seco'],
            ['humedo', 'Húmedo / goteo'],
            ['inundado', 'Barrenos con agua']
          ]
        ],
        ['sub', 'Estructuras'],
        ['num', 'geom.rumbo', 'Rumbo de la labor (azimut del eje)', '°', 1, 0, 359],
        ['fam'],
        ['mas', 'Ensayos y constantes', resumenEnsayos],
        ['num', 'roca.dens', 'Densidad de la roca', 't/m³', 0.05, 1.8, 4.5],
        [
          'sel',
          'roca.cModo',
          'Constante de roca c (Langefors)',
          [
            ['auto', 'Estimarla con RMR y UCS (0,4·Kr²)'],
            ['qrcs', 'Con Q de Barton y RCS (c̄ v2, recomendada)']
          ]
        ],
        [
          'num',
          'roca.c',
          'c calibrada (opcional)',
          'kg/m³',
          0.01,
          0.1,
          1.5,
          'Si la escribes, manda sobre la estimada. c̄ = c + 0,05.'
        ],
        si(clasifica('rmr', 'gsi', 'vista'), [
          'num',
          'roca.q',
          'Q de Barton',
          '',
          0.01,
          0.001,
          1000,
          'Activa la velocidad crítica PPVc = σt·Vp/E y la c̄ con Q y RCS.'
        ]),
        ['num', 'roca.st', 'Resistencia a tracción σt', 'MPa', 0.1, 0.5, 40, 'Vacío = RCS/10.'],
        ['num', 'roca.ei', 'Módulo de Young de la roca intacta', 'GPa', 0.5, 2, 120, 'Vacío = 0,4·RCS.'],
        ['num', 'roca.vp', 'Velocidad de onda P medida', 'm/s', 10, 500, 7000, 'Vacío = Barton: 3500 + 1000·log Q.'],
        ['fin'],
        ['mas', 'Ubicación en la mina', resumenUbicacion],
        ['num', 'loc.e', 'Este', 'm', 0.001, -1e7, 1e7, 'Del centro del piso, en la cara del frente.'],
        ['num', 'loc.n', 'Norte', 'm', 0.001, -1e7, 1e7],
        ['num', 'loc.z', 'Cota', 'm', 0.001, -1e4, 1e4],
        ['fin']
      ]
    },
    {
      n: '3',
      t: 'Explosivo y carga',
      sum: function () {
        var p = R && R.prod;
        return (
          (p ? p.nombre : '') +
          ' · contorno ' +
          (R && R.cartCont
            ? (R.contTipo === 'precorte' ? 'precorte' : 'recorte') + ' ' + f2(R.qCont) + ' kg/m'
            : D.malla.contMod === 'completa'
              ? 'columna completa'
              : D.malla.contornoPct + ' %')
        );
      },
      k: ['fc', 'cont', 'zap', 'cuadre'],
      f: [
        ['exp'],
        [
          'num',
          'exp.rho',
          'Densidad del explosivo cargado',
          'g/cm³',
          0.01,
          0.5,
          1.6,
          'Vacío = la del catálogo. ANFO con cargador neumático ≈ 0,90–0,95; vertido ≈ 0,80–0,85.'
        ],
        [
          'sel',
          'exp.zap',
          'Explosivo en zapateras',
          [
            ['auto', 'Automático: emulsión si el de columna no resiste agua'],
            ['igual', 'El mismo de la columna']
          ].concat(
            E.CATALOGO.filter(function (p) {
              return p.agua !== 'Nula';
            }).map(function (p) {
              return [p.id, p.nombre];
            })
          )
        ],
        [
          'sel',
          'malla.contMod',
          'Carga de contorno',
          [
            ['recorte', 'Recorte: cartuchos desacoplados (≈ 90·d² kg/m)'],
            ['pct', 'Porcentaje de la columna'],
            ['completa', 'Columna completa (sin voladura controlada)']
          ]
        ],
        [
          'sel',
          'malla.contTipo',
          'Técnica de contorno',
          [
            ['recorte', 'Recorte (sale al final)'],
            ['precorte', 'Precorte (sale antes del cuele, 10·Ø)']
          ]
        ],
        [
          'sel',
          'exp.cont',
          'Cartucho de contorno',
          E.CATALOGO.filter(function (p) {
            return p.cart;
          }).map(function (p) {
            return [p.id, p.nombre + ' ' + p.cart[0] + '"×' + p.cart[1] + '"'];
          })
        ],
        [
          'num',
          'exp.ceboG',
          'Peso del cebo (booster)',
          'g',
          5,
          0,
          1000,
          'En gramos: booster de 1 lb ≈ 450 g. Si escribes menos de 10 se toma en kg (0,45 = 450 g). Vacío = un cartucho de emulsión como cebo.'
        ],
        [
          'num',
          'malla.acopl',
          'Acoplamiento (Ø carga / Ø barreno)',
          '',
          0.05,
          0.5,
          1,
          'Solo cartuchos: sin atacar ≈ 0,8–0,85; atacado ≈ 0,95. Con ANFO u otro granel queda en 1: llena el barreno.'
        ],
        [
          'num',
          'malla.contornoPct',
          'Porcentaje de contorno',
          '%',
          5,
          10,
          100,
          'Solo si la carga de contorno es «Porcentaje de la columna».'
        ],
        [
          'num',
          'malla.evCont',
          'Relación E/V del contorno',
          '',
          0.01,
          0.6,
          1,
          '0,8 Holmberg · 0,67 USBR. Define el burden de la fila vecina.'
        ],
        [
          'sel',
          'malla.sbAbajo',
          'S/B de la destroza hacia abajo',
          [
            ['1.25', '1,25 (López Jimeno)'],
            ['1.75', '1,75 (informe INL/CSM)']
          ]
        ]
      ]
    },
    {
      n: '4',
      t: 'Tiempos y secuencia',
      sum: function () {
        return (
          ((E.SERIES[D.tiempos.serie] || {}).nombre || '') +
          (R && R.periodos ? ' · ' + R.periodos.length + ' números' : '')
        );
      },
      k: ['sec', 'vib'],
      f: [
        [
          'sel',
          'tiempos.serie',
          'Serie de retardos',
          Object.keys(E.SERIES).map(function (k) {
            return [k, E.SERIES[k].nombre];
          })
        ],
        [
          'num',
          'tiempos.disp',
          'Dispersión de los detonadores',
          '± %',
          0.5,
          0,
          10,
          'Pirotécnicos ≈ 3 %; electrónicos ≈ 0,1 %.'
        ],
        ['num', 'tiempos.reserva', 'Reserva de detonadores', '%', 1, 0, 30]
      ]
    },
    {
      n: '5',
      t: 'Vibración',
      sum: function () {
        return fL(D.vibr.lim) + ' mm/s a ' + f0(D.vibr.dist) + ' m · K ' + f0(D.vibr.K) + ' β ' + f2(D.vibr.beta);
      },
      k: ['vib'],
      f: [
        ['num', 'vibr.dist', 'Distancia a la estructura a proteger', 'm', 1, 5, 1000],
        ['sel', 'vibr.norma', 'Límite de vibración según', NORMA_PPV],
        [
          'num',
          'vibr.frec',
          'Frecuencia dominante medida',
          'Hz',
          1,
          1,
          500,
          'La mide el sismógrafo. Sin dato se usa el límite más estricto de la norma.'
        ],
        [
          'num',
          'vibr.lim',
          'Límite de PPV',
          'mm/s',
          0.1,
          2,
          500,
          'Lo fija la norma elegida. Si escribes otro valor, pasa a límite de la mina.'
        ],
        [
          'num',
          'vibr.K',
          'Constante K del sitio',
          '',
          10,
          50,
          5000,
          'Genérica hasta calibrar con sismógrafo (pestaña Real).'
        ],
        ['num', 'vibr.beta', 'Exponente β', '', 0.05, 0.8, 2.5]
      ]
    },
    {
      n: '6',
      t: 'Precios',
      sum: function () {
        return 'USD ' + f2(D.costos.perf) + '/m perf · det ' + f2(D.costos.det);
      },
      k: [],
      f: [
        ['num', 'costos.perf', 'Perforación', 'USD/m', 0.1, 0, 50],
        ['num', 'costos.rima', 'Rimado de alivios', 'USD/m', 0.1, 0, 80],
        ['num', 'costos.det', 'Detonador no eléctrico', 'USD/u', 0.1, 0, 40],
        [
          'num',
          'costos.detElec',
          'Detonador electrónico',
          'USD/u',
          0.5,
          0,
          120,
          'Para comparar esquemas de iniciación.'
        ],
        ['num', 'costos.booster', 'Booster / cebo', 'USD/u', 0.1, 0, 40],
        ['num', 'costos.linea', 'Línea de inicio', 'USD/disparo', 1, 0, 200],
        ['num', 'costos.manoMin', 'Carguío y amarre', 'min/barreno', 0.5, 0, 30],
        ['num', 'costos.manoHH', 'Costo de mano de obra', 'USD/h-h', 0.5, 0, 80]
      ]
    },
    {
      n: '7',
      t: 'Documento',
      sum: function () {
        var o = D.doc || {};
        return (
          ({ borrador: 'Borrador', revision: 'En revisión', aprobado: 'Aprobado' }[o.estado] || 'Borrador') +
          (o.aprob ? ' · ' + o.aprob : '')
        );
      },
      k: ['doc'],
      f: [
        [
          'sel',
          'doc.estado',
          'Estado del estándar',
          [
            ['borrador', 'Borrador'],
            ['revision', 'En revisión'],
            ['aprobado', 'Aprobado']
          ]
        ],
        ['txt', 'doc.elab', 'Elaboró'],
        ['txt', 'doc.rev', 'Revisó'],
        ['txt', 'doc.aprob', 'Aprobó'],
        ['txt', 'doc.equipo', 'Equipo de perforación', 'Ej.: jumbo de 1 brazo, barra de 14 pies']
      ]
    }
  ];
  var STEPS_LH = [
    {
      n: '1',
      t: 'Tajo y niveles',
      sum: function () {
        return (
          f1(D.bloque.H) +
          ' m entre niveles · tajo ' +
          f0(D.bloque.largo) +
          ' m · ' +
          ((D.estaciones || []).length >= 2 ? D.estaciones.length + ' estaciones de veta' : 'veta constante')
        );
      },
      k: ['esp', 'var'],
      f: [
        ['sub', 'Bloque'],
        ['num', 'bloque.H', 'Altura entre niveles (piso a piso)', 'm', 0.5, 6, 60],
        ['num', 'bloque.largo', 'Largo del tajo (a lo largo del rumbo)', 'm', 1, 5, 200],
        ['num', 'bloque.ley', 'Ley de la veta', 'g/t', 0.1, 0, 100],
        ['num', 'bloque.densMin', 'Densidad del mineral', 't/m³', 0.05, 1.8, 5],
        ['num', 'bloque.densEst', 'Densidad del estéril', 't/m³', 0.05, 1.8, 5],
        ['sub', 'Galerías'],
        ['num', 'galInf.W', 'Galería inferior · ancho', 'm', 0.1, 1.5, 8],
        ['num', 'galInf.H', 'Galería inferior · alto', 'm', 0.1, 1.5, 8],
        ['num', 'galSup.W', 'Galería superior · ancho', 'm', 0.1, 1.5, 8],
        ['num', 'galSup.H', 'Galería superior · alto', 'm', 0.1, 1.5, 8],
        ['mas', 'Ubicación en la mina', resumenUbicacion],
        [
          'num',
          'loc.e',
          'Este',
          'm',
          0.001,
          -1e7,
          1e7,
          'Del eje de la galería inferior, en el piso, donde empieza el tajo (cara libre).'
        ],
        ['num', 'loc.n', 'Norte', 'm', 0.001, -1e7, 1e7],
        ['num', 'loc.z', 'Cota', 'm', 0.001, -1e4, 1e4],
        [
          'sel',
          'loc.sentido',
          'Los anillos se cuentan',
          [
            ['rumbo', 'En el sentido del rumbo'],
            ['contra', 'En contra del rumbo']
          ]
        ],
        ['fin'],
        ['sub', 'Veta variable a lo largo del tajo'],
        ['est']
      ]
    },
    {
      n: '2',
      t: 'Veta y estabilidad',
      sum: function () {
        return (
          'potencia ' +
          f1(D.veta.w) +
          ' m · ' +
          D.veta.dip +
          '° · RMR ' +
          D.veta.rmr +
          " · N' " +
          f1((D.veta.q || 0) * (D.veta.A || 0) * (D.veta.B || 0) * (D.veta.C || 0))
        );
      },
      k: ['mathews', 'dil', 'pf'],
      f: [
        ['num', 'veta.w', 'Potencia de la veta (horizontal)', 'm', 0.1, 0.5, 30],
        ['num', 'veta.dip', 'Buzamiento', '°', 1, 40, 90],
        ['num', 'veta.rmr', 'RMR', '', 1, 10, 95],
        ['num', 'veta.ucs', 'RCS de la roca', 'MPa', 1, 5, 300],
        ['sub', 'Estabilidad de la caja techo (Mathews)'],
        [
          'sel',
          'veta.qModo',
          "Q' (Q sin esfuerzos ni agua)",
          [
            ['mano', 'Lo escribo yo'],
            ['rmr', 'Estimarlo con el RMR']
          ]
        ],
        si(qPrimaEscrito, ['num', 'veta.q', "Q'", '', 0.1, 0, 100]),
        ['nota', 'qNota'],
        ['num', 'veta.A', 'Factor A (esfuerzos)', '', 0.05, 0.1, 1, '1 = esfuerzos bajos; 0,1 = esfuerzos muy altos.'],
        [
          'sel',
          'veta.auto',
          'Factores B y C',
          [
            ['false', 'Ingresarlos a mano'],
            ['true', 'Calcularlos con las estructuras (Potvin)']
          ]
        ],
        si(factoresEscritos, ['num', 'veta.B', 'Factor B (orientación de juntas)', '', 0.05, 0.2, 1]),
        si(factoresEscritos, ['num', 'veta.C', 'Factor C (gravedad y buzamiento)', '', 0.1, 1, 8]),
        ['sub', 'Estructuras'],
        [
          'num',
          'rumbo',
          'Rumbo del tajo (azimut)',
          '°',
          1,
          0,
          359,
          'Regla de la mano derecha: mirando en el rumbo, la veta buza a la derecha.'
        ],
        ['fam'],
        ['mas', 'Ajustes de la veta y la roca', resumenVeta],
        [
          'num',
          'veta.off',
          'Desplazamiento de la veta respecto a la galería',
          'm',
          0.1,
          -5,
          5,
          '+ hacia donde sube la veta (bajo) · − hacia el alto.'
        ],
        [
          'sel',
          'veta.cModo',
          'Constante de roca c (Langefors)',
          [
            ['auto', 'Estimarla con RMR (0,4·Kr²)'],
            ['qrcs', "Con Q' y RCS (c̄ v2, recomendada)"]
          ]
        ],
        [
          'num',
          'veta.c',
          'c calibrada (opcional)',
          'kg/m³',
          0.01,
          0.1,
          1.5,
          'Si la escribes, manda sobre la estimada. c̄ = c + 0,05.'
        ],
        ['fin']
      ]
    },
    {
      n: '3',
      t: 'Perforación y cuña',
      sum: function () {
        return (
          'Ø' +
          D.perf.d +
          ' mm · B ' +
          f2(D.perf.B) +
          ' · E ' +
          f2(D.perf.E) +
          ' m · ' +
          (D.perf.modo === 'desc' ? 'descendentes' : 'ascendentes')
        );
      },
      k: ['B', 'E', 'dev', 'cuna'],
      f: [
        [
          'sel',
          'perf.modo',
          'Dirección de los taladros',
          [
            ['asc', 'Ascendentes (desde el nivel inferior)'],
            ['desc', 'Descendentes (desde el nivel superior)']
          ]
        ],
        ['num', 'perf.d', 'Diámetro', 'mm', 1, 48, 165],
        [
          'sel',
          'perf.auto',
          'Burden y espaciamiento',
          [
            ['true', 'Automáticos según la roca (Langefors)'],
            ['false', 'Los escribo yo (mi estándar)']
          ]
        ],
        ['num', 'perf.B', 'Burden entre anillos', 'm', 0.05, 0.6, 5, null, 'bsug'],
        ['num', 'perf.E', 'Espaciamiento al fondo', 'm', 0.05, 0.6, 6],
        ['num', 'perf.dev', 'Desviación esperada', '%', 0.1, 0, 6, 'Porcentaje de la longitud del taladro.'],
        ['sub', 'Equipo de perforación'],
        [
          'num',
          'perf.pivH',
          'Altura del pivote sobre el piso de la galería',
          'm',
          0.1,
          0.5,
          5,
          'Desde el piso de la galería donde está el equipo.'
        ],
        [
          'num',
          'perf.pivX',
          'Desplazamiento lateral del pivote',
          'm',
          0.1,
          -3,
          3,
          '+ hacia donde sube la veta (bajo) · − hacia el alto.'
        ],
        [
          'num',
          'perf.angMin',
          'Ángulo mínimo respecto de la horizontal',
          '°',
          1,
          0,
          80,
          'Taladros más tendidos no se limpian ni se cargan bien.'
        ],
        ['num', 'perf.sepAng', 'Separación angular mínima entre taladros', '°', 0.5, 0, 30],
        [
          'num',
          'perf.Lmax',
          'Largo máximo perforable',
          'm',
          0.5,
          5,
          60,
          'Según barras y sistema de manejo del equipo.'
        ],
        ['num', 'perf.barra', 'Largo de barra', 'm', 0.01, 0.6, 6.1, '1,83 m (6 pies) o 1,52 m (5 pies).'],
        ['sub', 'Reglas de carga'],
        [
          'sel',
          'perf.regla',
          'Collares sin cargar',
          [
            ['separacion', 'Por separación mínima entre columnas (escalonado automático)'],
            ['clases', 'Por clases fijas 20 / 50 / 125 diámetros']
          ]
        ],
        ['num', 'perf.taco', 'Collar sin cargar mínimo', 'm', 0.1, 0.3, 6],
        ['num', 'perf.tacoMin', 'Collar sin cargar absoluto', 'm', 0.1, 0.3, 3],
        [
          'num',
          'perf.sepCol',
          'Separación mínima entre columnas cargadas',
          'm',
          0.05,
          0.3,
          5,
          'Vacío = 14 diámetros. Escalona los collares para no concentrar energía.'
        ],
        ['num', 'perf.minCarga', 'Columna mínima de carga', 'm', 0.1, 0.5, 10],
        [
          'num',
          'perf.tacoInf',
          'Tapón y taco de fondo en taladros que conectan',
          'm',
          0.05,
          0,
          3,
          'En descendentes que salen a la galería inferior y ascendentes al nivel superior.'
        ],
        [
          'sel',
          'perf.agua',
          'Condición de los taladros',
          [
            ['seco', 'Secos'],
            ['humedo', 'Húmedos / goteo'],
            ['agua', 'Con agua']
          ]
        ],
        ['sub', 'Cuña / cara libre inicial'],
        [
          'sel',
          'cuna.tipo',
          'Tipo',
          [
            ['alivio', 'Cuña con taladros de alivio'],
            ['chimenea', 'Chimenea existente (slot raise)'],
            ['ninguna', 'Sin cuña en este diseño']
          ]
        ],
        ['num', 'cuna.nAliv', 'Taladros de alivio', 'u', 1, 0, 9],
        ['num', 'cuna.dAliv', 'Diámetro de alivio', 'mm', 1, 64, 310],
        ['num', 'cuna.nCarg', 'Taladros cargados de la cuña', 'u', 1, 0, 20]
      ]
    },
    {
      n: '4',
      t: 'Explosivo',
      sum: function () {
        return (
          (R && R.prod ? R.prod.nombre : '') +
          ' · acopl. ' +
          D.exp.acopl +
          (R && R.frag ? ' · P80 ' + f1(R.frag.P80) + ' cm' : '')
        );
      },
      k: ['pf', 'frag'],
      f: [
        ['exp'],
        ['num', 'exp.acopl', 'Acoplamiento', '', 0.05, 0.5, 1, 'Granel bombeado o soplado ≈ 1.'],
        ['sub', 'Fragmentación (Kuz-Ram)'],
        ['num', 'frag.over', 'Tamaño máximo aceptado (parrilla o cuchara)', 'cm', 5, 20, 300],
        ['fmed']
      ]
    },
    {
      n: '5',
      t: 'Disparo y tiempos',
      sum: function () {
        return (
          D.disparo.anillos +
          ' anillos · ' +
          (D.disparo.serie === 'ELEC' ? 'electrónico' : 'pirotécnico') +
          ' · ' +
          D.disparo.msAnillo +
          ' ms/anillo'
        );
      },
      k: ['esp', 'vib'],
      f: [
        ['num', 'disparo.anillos', 'Anillos por disparo', 'u', 1, 1, 20],
        [
          'num',
          'disparo.slot',
          'Vacío disponible (ancho de cara libre)',
          'm',
          0.5,
          0,
          30,
          'Ancho ya abierto por la chimenea o por disparos previos.'
        ],
        [
          'sel',
          'disparo.conCuna',
          '¿Este disparo incluye la cuña?',
          [
            ['false', 'No, la cuña ya salió'],
            ['true', 'Sí, sale con este disparo']
          ]
        ],
        [
          'sel',
          'disparo.serie',
          'Iniciación',
          [
            ['ELEC', 'Electrónica (un retardo por taladro)'],
            ['MS', 'Pirotécnica (anillo completo por retardo)']
          ]
        ],
        ['num', 'disparo.msAnillo', 'Tiempo entre anillos', 'ms', 1, 1, 1000],
        ['num', 'disparo.msTal', 'Tiempo entre taladros del anillo', 'ms', 1, 0, 200]
      ]
    },
    {
      n: '6',
      t: 'Vibración',
      sum: function () {
        return fL(D.vibr.lim) + ' mm/s a ' + f0(D.vibr.dist) + ' m';
      },
      k: ['vib'],
      f: [
        ['num', 'vibr.dist', 'Distancia a la estructura a proteger', 'm', 1, 5, 1000],
        ['sel', 'vibr.norma', 'Límite de vibración según', NORMA_PPV],
        [
          'num',
          'vibr.frec',
          'Frecuencia dominante medida',
          'Hz',
          1,
          1,
          500,
          'La mide el sismógrafo. Sin dato se usa el límite más estricto de la norma.'
        ],
        [
          'num',
          'vibr.lim',
          'Límite de PPV',
          'mm/s',
          0.1,
          2,
          500,
          'Lo fija la norma elegida. Si escribes otro valor, pasa a límite de la mina.'
        ],
        ['num', 'vibr.K', 'Constante K del sitio', '', 10, 50, 5000],
        ['num', 'vibr.beta', 'Exponente β', '', 0.05, 0.8, 2.5]
      ]
    },
    {
      n: '7',
      t: 'Precios',
      sum: function () {
        return 'perforación ' + f2(D.costos.perf) + ' USD/m';
      },
      k: [],
      f: [
        ['num', 'costos.perf', 'Perforación larga', 'USD/m', 0.1, 0, 80],
        ['num', 'costos.det', 'Detonador', 'USD/u', 0.1, 0, 80],
        ['num', 'costos.booster', 'Booster / cebo', 'USD/u', 0.1, 0, 40],
        ['num', 'costos.linea', 'Línea de inicio', 'USD/disparo', 1, 0, 500],
        ['num', 'costos.manoMin', 'Carguío', 'min/taladro', 0.5, 0, 60],
        ['num', 'costos.manoHH', 'Mano de obra', 'USD/h-h', 0.5, 0, 80],
        ['num', 'costos.dilucion', 'Costo del estéril (acarreo y planta)', 'USD/t', 0.5, 0, 100]
      ]
    }
  ];
  function curSteps() {
    return LHm() ? STEPS_LH : STEPS;
  }
  function famEditor() {
    var F = D.estructuras || [];
    return (
      '<div style="display:grid;gap:6px"><div class="mute" style="font-size:12px">Familias de discontinuidades: buzamiento / dirección de buzamiento (notación de brújula).</div>' +
      (F.length
        ? '<div class="tbl"><table><thead><tr><th>Familia</th><th class="n">Buz. °</th><th class="n">Dir. °</th><th class="n">Esp. m</th><th></th></tr></thead><tbody>' +
          F.map(function (f, i) {
            return (
              '<tr><td><input data-fam="' +
              i +
              '|nombre" value="' +
              esc(f.nombre || 'J' + (i + 1)) +
              '" style="max-width:70px"></td><td class="n"><input type="number" data-fam="' +
              i +
              '|dip" value="' +
              esc(f.dip) +
              '" min="0" max="90"></td><td class="n"><input type="number" data-fam="' +
              i +
              '|dd" value="' +
              esc(f.dd) +
              '" min="0" max="359"></td><td class="n"><input type="number" step="0.05" data-fam="' +
              i +
              '|esp" value="' +
              esc(f.esp == null ? '' : f.esp) +
              '"></td><td><button type="button" class="btn g sm" data-a="delFam" data-i="' +
              i +
              '" aria-label="Quitar familia">✕</button></td></tr>'
            );
          }).join('') +
          '</tbody></table></div>'
        : '') +
      '<div><button type="button" class="btn g sm" data-a="addFam">+ Agregar familia</button></div></div>'
    );
  }
  function estEditor() {
    var F = D.estaciones || [];
    return (
      '<div style="display:grid;gap:6px"><div class="mute" style="font-size:12px">Mide la veta en 2 o más puntos a lo largo del tajo; cada anillo se diseña con la veta interpolada en su posición.</div>' +
      (F.length
        ? '<div class="tbl"><table><thead><tr><th class="n">Posición m</th><th class="n">Potencia</th><th class="n">Buz. °</th><th class="n">Despl.</th><th class="n">Ley g/t</th><th></th></tr></thead><tbody>' +
          F.map(function (f, i) {
            return (
              '<tr>' +
              ['x', 'w', 'dip', 'off', 'ley']
                .map(function (k) {
                  return (
                    '<td class="n"><input type="number" step="0.1" data-est="' +
                    i +
                    '|' +
                    k +
                    '" value="' +
                    esc(f[k] == null ? '' : f[k]) +
                    '"></td>'
                  );
                })
                .join('') +
              '<td><button type="button" class="btn g sm" data-a="delEst" data-i="' +
              i +
              '" aria-label="Quitar estación">✕</button></td></tr>'
            );
          }).join('') +
          '</tbody></table></div>'
        : '') +
      '<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn g sm" data-a="addEst">+ Agregar estación</button><button type="button" class="btn g sm" data-a="impEst" title="Archivo del conversor de modelo de bloques (JSON) o CSV con columnas x, w, dip, off, ley">Importar del modelo de bloques</button>' +
      ((D.estaciones || []).length >= 2
        ? '<button type="button" class="btn g sm" data-a="mallaVeta" title="Un solo burden y espaciamiento para todo el tajo, el que deja más anillos en rango">Ajustar malla a la veta</button>'
        : '') +
      '<input type="file" id="estFile" accept=".json,.csv,application/json,text/csv" hidden></div></div>'
    );
  }
  /* estaciones desde el conversor de modelo de bloques (herramientas/modelo-bloques) o un CSV x,w,dip,off,ley */
  function leerEstaciones(txt) {
    var t = String(txt || '')
        .replace(/^\uFEFF/, '')
        .trim(),
      doc = null,
      est = [];
    if (t.charAt(0) === '{') {
      doc = JSON.parse(t);
      est = doc.estaciones || [];
    } else {
      var L = t.split(/\r?\n/).filter(function (l) {
          return l.trim();
        }),
        sep = L[0].indexOf(';') >= 0 ? ';' : ',',
        hd = L[0].split(sep).map(function (h) {
          return h.trim().toLowerCase();
        });
      est = L.slice(1).map(function (l) {
        var c = l.split(sep),
          o = {};
        hd.forEach(function (h, i) {
          o[h] = c[i] == null ? '' : c[i].trim().replace(',', '.');
        });
        return o;
      });
    }
    est = est
      .map(function (e) {
        var o = {};
        ['x', 'w', 'dip', 'off', 'ley'].forEach(function (k) {
          var v = parseFloat(e[k]);
          o[k] = isFinite(v) ? v : k === 'off' ? 0 : null;
        });
        return o;
      })
      .filter(function (e) {
        return e.x != null && e.w > 0 && e.dip > 0;
      });
    if (est.length < 2) throw new Error('Se necesitan al menos 2 estaciones con x, w (ancho) y dip (buzamiento).');
    est.sort(function (a, b) {
      return a.x - b.x;
    });
    est.forEach(function (e) {
      if (e.w > 30) e.w = 30;
      if (e.dip > 90) e.dip = 90;
    });
    return { doc: doc, est: est };
  }
  /* mediciones de fragmentación en la pila: una fila por disparo, con la malla con que se disparó */
  function fragResTabla() {
    var r = S.fragRes,
      F = D.frag || {};
    if (!r || !r.res || r.res.length < 2 || Math.abs(+F.A - r.A) > 0.01 || +F.nMed !== r.res.length) return '';
    return (
      '<div class="tbl"><table><thead><tr><th>Disparo</th><th class="n">P80 medido</th><th class="n">Modelo</th><th class="n">Modelo − medido</th><th></th></tr></thead><tbody>' +
      r.res
        .map(function (x) {
          var raro = Math.abs(x.z) > 2;
          return (
            '<tr><td>' +
            esc(x.fecha || '—') +
            '</td><td class="n">' +
            f1(x.p80) +
            '</td><td class="n">' +
            f1(x.pred) +
            '</td><td class="n">' +
            (x.err > 0 ? '+' : '') +
            f0(x.err) +
            ' %</td><td>' +
            (raro ? '<span class="pill aviso">revisar foto o carguío</span>' : '') +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div>'
    );
  }
  function fmedLista() {
    var F = (D.frag = D.frag || {});
    if (!F.med && +F.p80 > 0)
      F.med = [{ fecha: '', p80: +F.p80, x50: null, B: +F.calB || +D.perf.B, E: +F.calE || +D.perf.E }];
    return F.med || [];
  }
  function fmedEditor() {
    var M = fmedLista(),
      n = M.filter(function (m) {
        return +m.p80 > 0;
      }).length;
    return (
      '<div style="display:grid;gap:6px"><div class="mute" style="font-size:12px">P80 (y X50 si lo tienes) medidos con fotos de la pila (WipFrag, Split, PortaMetrics), un disparo por fila con su burden y espaciamiento. Con 3 o más disparos el motor da el P80 esperado y su rango real.</div>' +
      (M.length
        ? '<div class="tbl"><table><thead><tr><th>Fecha</th><th class="n">P80 cm</th><th class="n">X50 cm</th><th class="n">Burden m</th><th class="n">Espac. m</th><th></th></tr></thead><tbody>' +
          M.map(function (f, i) {
            return (
              '<tr><td><input type="date" data-fmed="' +
              i +
              '|fecha" value="' +
              esc(f.fecha || '') +
              '"></td>' +
              ['p80', 'x50', 'B', 'E']
                .map(function (k) {
                  return (
                    '<td class="n"><input type="number" step="0.1" min="0" data-fmed="' +
                    i +
                    '|' +
                    k +
                    '" value="' +
                    esc(f[k] == null ? '' : f[k]) +
                    '"></td>'
                  );
                })
                .join('') +
              '<td><button type="button" class="btn g sm" data-a="delFmed" data-i="' +
              i +
              '" aria-label="Quitar medición">✕</button></td></tr>'
            );
          }).join('') +
          '</tbody></table></div>'
        : '') +
      '<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn g sm" data-a="addFmed">+ Agregar disparo medido</button>' +
      (n
        ? '<button type="button" class="btn sm" data-a="fragCal">Calibrar con ' +
          n +
          ' disparo' +
          (n > 1 ? 's' : '') +
          '</button>'
        : '') +
      '</div></div>'
    );
  }
  function stepState(st) {
    if (!R) return 'ok';
    var a = R.alertas.filter(function (x) {
      return st.k.indexOf(x.k) >= 0;
    });
    return a.some(function (x) {
      return x.nivel === 'error';
    })
      ? 'error'
      : a.some(function (x) {
            return x.nivel === 'aviso';
          })
        ? 'aviso'
        : 'ok';
  }
  var openSteps = { '1': true },
    openMas = {};
  function renderSteps() {
    S.optCam = null;
    S.optNotas = null;
    ['roca', 'veta'].forEach(function (k) {
      if (D[k] && D[k].cModo === 'qrcs1') D[k].cModo = 'qrcs';
    });
    var bh = document.getElementById('bHoja');
    if (bh) bh.hidden = LHm();
    document.querySelectorAll('#tipoSeg button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.tipo === (LHm() ? 'larga' : 'dev'));
    });
    var h = curSteps()
      .map(function (st) {
        return (
          '<details class="step" data-s="' +
          st.n +
          '"' +
          (openSteps[st.n] ? ' open' : '') +
          '><summary><span class="num">' +
          st.n +
          '</span><span><b>' +
          esc(st.t.toUpperCase()) +
          '</b><small data-sum="' +
          st.n +
          '"></small></span><span class="dot ' +
          stepState(st) +
          '" data-dot="' +
          st.n +
          '"></span></summary><div class="fields">' +
          st.f
            .map(function (f) {
              if (f[0] === 'mas')
                return (
                  '<details class="mas" data-mas="' +
                  esc(st.n + f[1]) +
                  '"' +
                  (openMas[st.n + f[1]] ? ' open' : '') +
                  '><summary><b>' +
                  esc(f[1]) +
                  '</b><small data-res="' +
                  esc(f[1]) +
                  '"></small></summary><div class="masf">'
                );
              if (f[0] === 'fin') return '</div></details>';
              if (f[0] === 'nota') return '<div class="sug" id="' + f[1] + '"></div>';
              if (f[0] === 'arranques') return '<div id="arranques">' + htmlArranques() + '</div>';
              if (f.si)
                return (
                  '<div data-si="' + st.f.indexOf(f) + '"' + (f.si() ? '' : ' hidden') + '>' + htmlCampo(f) + '</div>'
                );
              return htmlCampo(f);
            })
            .join('') +
          '</div></details>'
        );
      })
      .join('');
    $('#steps').innerHTML = h;
    fillInputs();
  }
  function opciones(f) {
    return typeof f[3] === 'function' ? f[3]() : f[3];
  }
  function htmlCampo(f) {
    if (f[0] === 'sub') return '<div class="sub">' + esc(f[1]) + '</div>';
    if (f[0] === 'sel')
      return (
        '<div class="fl fs"><span>' +
        esc(f[2]) +
        '</span><select data-p="' +
        f[1] +
        '">' +
        opciones(f)
          .map(function (o) {
            return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>';
          })
          .join('') +
        '</select>' +
        (f[4] === 'lito' ? '<div class="sug" id="litoNota"></div>' : '') +
        '</div>'
      );
    if (f[0] === 'fam') return famEditor();
    if (f[0] === 'txt')
      return (
        '<div class="fl" style="grid-template-columns:1fr"><span>' +
        esc(f[2]) +
        '</span><input type="text" maxlength="80" data-p="' +
        f[1] +
        '" placeholder="' +
        esc(f[3] || 'Nombre') +
        '"></div>'
      );
    if (f[0] === 'est') return estEditor();
    if (f[0] === 'fmed') return fmedEditor();
    if (f[0] === 'exp' && LHm())
      return (
        '<div class="fl" style="grid-template-columns:1fr"><span>Explosivo de columna</span><select data-p="exp.id">' +
        E.CATALOGO.filter(function (p) {
          return p.pres === 'granel';
        })
          .map(function (p) {
            return '<option value="' + esc(p.id) + '">' + esc(p.nombre) + ' · ρ ' + f2(p.rho) + '</option>';
          })
          .join('') +
        '</select></div>'
      );
    if (f[0] === 'exp')
      return (
        '<div class="fl" style="grid-template-columns:1fr"><span>Explosivo de columna</span><select data-p="exp.id">' +
        S.cat
          .map(function (p) {
            return (
              '<option value="' +
              esc(p.id) +
              '">' +
              esc(p.nombre) +
              ' · ρ ' +
              f2(p.rho) +
              ' · RWS ' +
              p.rws +
              '</option>'
            );
          })
          .join('') +
        '</select></div>'
      );
    return (
      '<div class="fl"><span>' +
      esc(f[2]) +
      (f[7] ? '<em>' + esc(f[7]) + '</em>' : '') +
      '</span><span class="u"><input type="number" data-p="' +
      f[1] +
      '" step="' +
      f[4] +
      '" min="' +
      f[5] +
      '" max="' +
      f[6] +
      '"><i>' +
      esc(f[3]) +
      '</i></span>' +
      (f[8] === 'bsug' ? '<div class="sug" id="bsug"></div>' : '') +
      '</div>'
    );
  }
  function fillInputs() {
    var DF = LHm() ? null : E.defaults();
    document.querySelectorAll('[data-p]').forEach(function (el) {
      if (document.activeElement === el) return;
      var v = get(D, el.dataset.p);
      if (v == null && DF && el.tagName === 'SELECT') v = get(DF, el.dataset.p);
      if (
        R &&
        R.d &&
        /^(malla|perf)\.(B|E)$/.test(el.dataset.p) &&
        get(R.d, el.dataset.p.split('.')[0] + '.auto') === true
      )
        v = get(R.d, el.dataset.p);
      if (el.dataset.p === 'corte.y' && v == null && R && R.cy != null) v = Math.round(R.cy * 100) / 100;
      el.value = v == null ? '' : String(v);
      if (el.tagName === 'SELECT' && el.selectedIndex < 0) el.selectedIndex = 0;
    });
    var ln = $('#litoNota'),
      lt = D.roca && E.lito(D.roca.lito);
    if (ln)
      ln.innerHTML = lt
        ? 'Valores típicos de roca intacta (' +
          esc(lt.n) +
          '): UCS ' +
          lt.ucs[0] +
          '–' +
          lt.ucs[2] +
          ' MPa (típico ' +
          lt.ucs[1] +
          ') · tracción ' +
          lt.st +
          ' MPa · Young ' +
          lt.ei +
          ' GPa · densidad ' +
          lt.dens +
          ' t/m³ · Vp ' +
          lt.vp +
          ' m/s. Fuente: Hoek 2007, Goodman 1989, Kulhawy 1975. Reemplázalos por tus ensayos cuando los tengas.'
        : 'Si no tienes ensayos, elige la roca y se cargan la UCS, la tracción, el módulo de Young y la densidad típicos de la literatura.';
    var ai = document.querySelector('[data-p="malla.acopl"]');
    if (ai) {
      var gra = !!(R && R.prod && R.prod.pres === 'granel');
      ai.disabled = gra;
      if (gra) ai.value = '1';
    }
    $('#mNombre').value = D.nombre || '';
    $('#mResp').value = D.responsable || '';
    var fr = Object.keys(S.frentes)
      .map(function (k) {
        return S.frentes[k];
      })
      .filter(function (f) {
        return esTajo(f) === LHm() || D.frente === f.id;
      })
      .sort(function (a, b) {
        return String(a.nombre).localeCompare(b.nombre);
      });
    $('#mFrente').innerHTML =
      '<option value="">' +
      (LHm() ? 'Sin tajo' : 'Sin frente') +
      '</option>' +
      fr
        .map(function (f) {
          return (
            '<option value="' +
            esc(f.id) +
            '"' +
            (D.frente === f.id ? ' selected' : '') +
            '>' +
            esc(f.nombre) +
            '</option>'
          );
        })
        .join('');
  }
  /* un tajo o cámara se diseña con taladros largos; galerías, cruceros, rampas y chimeneas con el diseño de frente */
  function esTajo(f) {
    return /tajo|tajeo|c[aá]mara|stope|caser[oó]n/i.test(String((f && f.tipo) || ''));
  }
  /* medidas del tajo que ya están en su ficha: ancho, altura entre niveles y, si vienen del plan de mina, largo, manteo y
     sección de los cruceros de perforación */
  function tajoDe(f) {
    if (!D.veta || !D.bloque) return;
    var q = f.seq || {};
    if (+f.ancho) D.veta.w = +f.ancho;
    if (+f.alto >= 6) D.bloque.H = +f.alto;
    if (+q.largo >= 2) D.bloque.largo = +q.largo;
    if (+q.manteo >= 20) D.veta.dip = Math.min(90, +q.manteo);
    if (+q.gw >= 1.5 && +q.gh >= 1.5) {
      D.galInf = Object.assign({}, D.galInf, { W: +q.gw, H: +q.gh });
      D.galSup = Object.assign({}, D.galSup, { W: +q.gw, H: +q.gh });
    }
  }
  function updSummaries() {
    if (R && R.d)
      ['malla', 'perf'].forEach(function (g) {
        if (!R.d[g] || R.d[g].auto !== true) return;
        ['B', 'E'].forEach(function (k) {
          var el = document.querySelector('[data-p="' + g + '.' + k + '"]');
          if (el && document.activeElement !== el) el.value = String(R.d[g][k]);
        });
      });
    curSteps().forEach(function (st) {
      var s = document.querySelector('[data-sum="' + st.n + '"]');
      if (s) s.textContent = st.sum();
      var d = document.querySelector('[data-dot="' + st.n + '"]');
      if (d) d.className = 'dot ' + stepState(st);
      var paso = document.querySelector('details.step[data-s="' + st.n + '"]');
      if (!paso) return;
      st.f.forEach(function (f, i) {
        if (f[0] === 'mas') paso.querySelector('[data-res="' + f[1] + '"]').textContent = f[2]();
        if (f.si) paso.querySelector('[data-si="' + i + '"]').hidden = !f.si();
      });
    });
    notasRoca();
    var ga = $('#arranques');
    if (ga) {
      var id = String(arranqueActual());
      if (ga.dataset.actual !== id) ga.innerHTML = htmlArranques();
      ga.dataset.actual = id;
    }
    var b = $('#bsug');
    if (b && R)
      b.innerHTML =
        'Sugerido ' +
        f2(R.Bsug) +
        ' m (Langefors, c̄ ' +
        f2(R.cbar) +
        (R.cR && R.cR.modo === 'qrcs'
          ? ' con Q y RCS, v2 · <a href="#" data-a="sciVer">estudio y datos</a>'
          : R.cR && R.cR.modo === 'manual'
            ? ' tu constante'
            : '') +
        ') <button class="btn g sm" type="button" data-a="bsug">Aplicar</button>';
  }

  /* ---------- esquema SVG ---------- */
  var COL = {
    arranque: 'var(--c-arr)',
    destrozo: 'var(--c-des)',
    contorno: 'var(--c-con)',
    zapatera: 'var(--c-zap)',
    alivio: 'var(--c-ali)',
    sequia: 'var(--c-seq)'
  };
  var PCOL = [
    '#E07B22',
    '#F0A33A',
    '#D9C21B',
    '#7FC241',
    '#16A09A',
    '#2F9BD6',
    '#2F6FD6',
    '#6A5ACD',
    '#8A4FD1',
    '#C04FB0',
    '#D9476A',
    '#9AA4AB'
  ];
  function perfilPath(g, sx, sy) {
    var r = g.W / 2;
    if (g.forma === 'rect')
      return (
        'M' +
        sx(-r) +
        ' ' +
        sy(0) +
        'L' +
        sx(-r) +
        ' ' +
        sy(g.H) +
        'L' +
        sx(r) +
        ' ' +
        sy(g.H) +
        'L' +
        sx(r) +
        ' ' +
        sy(0) +
        'Z'
      );
    var h = Math.max(0, g.H - r);
    return (
      'M' +
      sx(-r) +
      ' ' +
      sy(0) +
      'L' +
      sx(-r) +
      ' ' +
      sy(h) +
      'A' +
      (sx(r) - sx(0)) +
      ' ' +
      (sx(r) - sx(0)) +
      ' 0 0 1 ' +
      sx(r) +
      ' ' +
      sy(h) +
      'L' +
      sx(r) +
      ' ' +
      sy(0) +
      'Z'
    );
  }
  /* ---------- visualización dinámica (engine-viz.js) ---------- */
  function simFin() {
    return LHm()
      ? R.A.holes.length * D.disparo.msTal + 300
      : (R.periodos.length ? R.periodos[R.periodos.length - 1].ms : 0) + 300;
  }
  function usaCanvas(t) {
    return !!(window.SVE && SVE.VIZ) && (t != null || S.modo === 'carga' || S.modo === 'frag');
  }
  function schemeInner(t) {
    return usaCanvas(t) ? '<div class="cvslot" data-slot="cv2d"></div>' : scheme(t);
  }
  /* Cada lienzo se crea una sola vez y se reutiliza: en iPhone, crear lienzos nuevos en cada edición agota la memoria
   de Safari y cierra la página. Resolución acotada a ~1,6 MP por lienzo. */
  var CVP = {},
    CVLBL = {
      cv2d: 'Frente del disparo',
      cv3d: 'Vista 3D de la galería, el frente y los barrenos; arrastra para girar',
      cvCut: 'Detalle del arranque a escala real'
    };
  function cvPool(id) {
    var c = CVP[id];
    if (!c) {
      c = document.createElement('canvas');
      c.id = id;
      c.setAttribute('aria-label', CVLBL[id] || '');
      CVP[id] = c;
    }
    return c;
  }
  function cvMontar() {
    document.querySelectorAll('.cvslot').forEach(function (d) {
      var c = cvPool(d.dataset.slot);
      if (c.parentNode !== d) d.appendChild(c);
    });
  }
  function fitCv(cv, ar) {
    if (!cv) return null;
    var w = cv.clientWidth || (cv.parentNode && cv.parentNode.clientWidth) || 600,
      hh = Math.round(
        Math.min(w / ar, window.innerHeight * (document.documentElement.classList.contains('completa') ? 0.82 : 0.68))
      ),
      dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w * hh * dpr * dpr > 1.6e6) dpr = Math.sqrt(1.6e6 / (w * hh));
    dpr = Math.max(1, dpr);
    var W = Math.round(w * dpr),
      H = Math.round(hh * dpr);
    cv.style.height = hh + 'px';
    if (cv.width !== W || cv.height !== H) {
      cv.width = W;
      cv.height = H;
    }
    return cv;
  }
  S.cam = S.cam || { yaw: -0.75, pitch: 0.32, zoom: 1 };
  function vizDraw(t) {
    if (!(window.SVE && SVE.VIZ) || LHm()) return;
    var cmp = document.documentElement.classList.contains('completa') ? 'c' : '';
    cvMontar();
    var g = R.d.geom,
      en = function (id) {
        var c = CVP[id];
        return c && c.isConnected ? c : null;
      },
      c2 = en('cv2d'),
      c3 = en('cv3d'),
      cc = en('cvCut'),
      ar2 = (g.W + 1.1) / (g.H + 1.45);
    if (c2) {
      var k2 = Math.round(c2.parentNode.clientWidth || 0) + cmp + '|' + ar2.toFixed(3);
      if (c2._k !== k2) {
        fitCv(c2, ar2);
        c2._k = k2;
      }
      var G2 = SVE.VIZ.frente(c2, R, { modo: S.modo, t: t });
      c2.setAttribute(
        'aria-label',
        t != null
          ? 'Simulación del disparo a los ' +
              Math.round(t) +
              ' ms: salieron ' +
              R.holes.filter(function (h) {
                return h.kg > 0 && h.ms != null && h.ms <= t;
              }).length +
              ' de ' +
              R.holes.filter(function (h) {
                return h.kg > 0;
              }).length +
              ' barrenos.'
          : S.modo === 'carga'
            ? 'Mapa de carga local: promedio ' +
              f2(G2.prom) +
              ' kg/m³, máximo ' +
              f1(G2.dmax) +
              ' kg/m³ junto al arranque.'
            : 'Mapa de fragmentación: tamaño medio X50 entre ' +
              f1(G2.xmin) +
              ' y ' +
              f1(G2.xmax) +
              ' cm; las zonas más gruesas están en el contorno.'
      );
    }
    if (c3) {
      var k3 = Math.round(c3.parentNode.clientWidth || 0) + cmp;
      if (c3._k !== k3) {
        var h2 = innerWidth >= 1500 && $('.esq.dos') && $('#scheme') ? $('#scheme').offsetHeight : 0;
        fitCv(c3, h2 > 200 ? c3.parentNode.clientWidth / h2 : 16 / 10);
        c3._k = k3;
      }
      if (!c3._orb) {
        c3._orb = 1;
        SVE.VIZ.orbitar(c3, S.cam, function () {
          SVE.VIZ.galeria3d(c3, R, { t: S.sim ? S.sim.t : null, cam: S.cam, modo: S.modo });
        });
      }
      SVE.VIZ.galeria3d(c3, R, { t: t, cam: S.cam, modo: S.modo });
    }
    if (cc) {
      var kc =
        Math.round(cc.parentNode.clientWidth || 0) +
        '|' +
        JSON.stringify([D.corte, D.malla.d, R.cx, R.cy, R.corte.B1, R.corte.B2, R.Lmax]);
      kc += '|' + (S.cutV || 2);
      if (cc._k !== kc) {
        fitCv(cc, 1);
        cc._k = kc;
        SVE.VIZ.cuele(cc, R, { secciones: S.cutV || 2 });
      }
    }
  }
  function vizFrame(t) {
    var el = $('#scheme');
    if (el && !el.querySelector('.cvslot') && S.vista !== '3d') {
      el.innerHTML = schemeInner(t);
    }
    vizDraw(t);
    var r = $('#simR');
    if (r) r.value = Math.round(t || 0);
    var st = $('#simT');
    if (st) st.textContent = f0(t || 0) + ' ms';
  }
  function scheme(t) {
    var g = R.d.geom,
      pad = 0.6,
      Wv = g.W + 2 * pad,
      Hv = g.H + 2 * pad,
      k = 100,
      sx = function (x) {
        return (x + g.W / 2 + pad) * k;
      },
      sy = function (y) {
        return (g.H + pad - y) * k;
      },
      rad = Math.max(5, (D.malla.d / 1000) * k * 1.4);
    var maxKg = R.holes.reduce(function (m, h) {
      return Math.max(m, h.kg || 0);
    }, 0.01);
    var s =
      '<svg viewBox="0 0 ' +
      Wv * k +
      ' ' +
      Hv * k +
      '" id="svgS" role="img" aria-label="Esquema de perforación"><defs><pattern id="rk" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#2a231b"/><path d="M0 14L14 0" stroke="#3a3025" stroke-width="1"/></pattern></defs><rect width="100%" height="100%" fill="url(#rk)"/>';
    s += '<path d="' + perfilPath(g, sx, sy) + '" fill="#5B4A3A" stroke="#C9B79C" stroke-width="2"/>';
    if (S.modo === 'dano') {
      var rr = R.dano.rRot * k;
      R.holes.forEach(function (h) {
        if (h.t === 'contorno' || h.t === 'zapatera')
          s +=
            '<circle cx="' +
            sx(h.x) +
            '" cy="' +
            sy(h.y) +
            '" r="' +
            rr +
            '" fill="#e5484d" fill-opacity=".22" stroke="#e5484d" stroke-opacity=".5"/>';
      });
    }
    // cotas
    s +=
      '<g font-family="IBM Plex Mono,monospace" font-size="' +
      0.16 * k +
      '" fill="#d9cdbb"><text x="' +
      sx(0) +
      '" y="' +
      (sy(0) + 0.4 * k) +
      '" text-anchor="middle">' +
      f2(g.W) +
      ' m</text><text x="' +
      (sx(-g.W / 2) - 0.38 * k) +
      '" y="' +
      sy(g.H / 2) +
      '" text-anchor="middle" transform="rotate(-90 ' +
      (sx(-g.W / 2) - 0.38 * k) +
      ' ' +
      sy(g.H / 2) +
      ')">' +
      f2(g.H) +
      ' m</text></g>';
    /* líneas de ayuda para marcar el frente: eje vertical, línea de zapateras y filas de destroza con su altura y espaciamiento */
    if (R.guias && S.guias !== false) {
      var G = R.guias,
        gs = '<g stroke="#ffd36b" stroke-opacity=".55" stroke-width="1.2" stroke-dasharray="6 6" fill="none">',
        gt = '<g font-family="IBM Plex Mono,monospace" font-size="' + 0.11 * k + '" fill="#ffd36b">',
        xr = sx(g.W / 2) + 0.06 * k;
      gs += '<line x1="' + sx(0) + '" x2="' + sx(0) + '" y1="' + sy(0) + '" y2="' + sy(g.H) + '"/>';
      [{ y: G.zap.y, s: G.zap.s, t: 'Z' }]
        .concat(
          G.filas.map(function (f, i) {
            return { y: f.y, s: f.s, t: 'F' + (i + 1) };
          })
        )
        .forEach(function (f) {
          var hw = anchoPerfil(g, f.y);
          gs += '<line x1="' + sx(-hw) + '" x2="' + sx(hw) + '" y1="' + sy(f.y) + '" y2="' + sy(f.y) + '"/>';
          gt +=
            '<text x="' +
            xr +
            '" y="' +
            (sy(f.y) - 2) +
            '">' +
            f.t +
            ' ' +
            f2(f.y) +
            '</text>' +
            (f.s ? '<text x="' + xr + '" y="' + (sy(f.y) + 0.11 * k) + '">@' + f2(f.s) + '</text>' : '');
        });
      gt +=
        '<text x="' +
        sx(0) +
        '" y="' +
        (sy(g.H) - 0.14 * k) +
        '" text-anchor="middle">contorno @' +
        f2(G.cont.s) +
        ' m</text>';
      s += gs + '</g>' + gt + '</g>';
    }
    R.holes.forEach(function (h, i) {
      var fill = COL[h.t],
        r = rad,
        op = 1,
        lbl = '';
      if (S.modo === 'periodo' && h.t !== 'alivio') {
        fill = PCOL[(h.p - 1) % PCOL.length];
        lbl = String(h.p);
      }
      if (S.modo === 'carga' && h.t !== 'alivio') {
        op = 0.35 + 0.65 * (h.kg / maxKg);
        r = rad * (0.7 + (0.6 * h.kg) / maxKg);
        lbl = f1(h.kg);
      }
      if (h.g === 'Ayudas') fill = S.modo === 'tipo' ? 'var(--c-ayu)' : fill;
      var lit = t != null && h.ms != null && h.ms <= t,
        fired = lit && t - h.ms < 120;
      if (t != null && h.t !== 'alivio') {
        op = lit ? 1 : 0.35;
      }
      s +=
        '<g data-h="' +
        i +
        '" style="cursor:pointer">' +
        (fired
          ? '<circle cx="' + sx(h.x) + '" cy="' + sy(h.y) + '" r="' + r * 2.6 + '" fill="#ffd36b" fill-opacity=".55"/>'
          : '') +
        (h.t === 'alivio'
          ? '<circle cx="' +
            sx(h.x) +
            '" cy="' +
            sy(h.y) +
            '" r="' +
            r +
            '" fill="#1b1712" stroke="#fff" stroke-width="2"/>'
          : svgMarca(h, sx(h.x), sy(h.y), r, fill, op, S.sel === i)) +
        (h.libre === false
          ? '<circle cx="' +
            sx(h.x) +
            '" cy="' +
            sy(h.y) +
            '" r="' +
            (r + 4) +
            '" fill="none" stroke="#ff4d4d" stroke-width="2" stroke-dasharray="4 3"/>'
          : '') +
        (lbl
          ? '<text x="' +
            sx(h.x) +
            '" y="' +
            (sy(h.y) - r - 3) +
            '" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="' +
            0.13 * k +
            '" fill="#fff">' +
            lbl +
            '</text>'
          : '') +
        '</g>';
    });
    if (S.edit) return s + marcasEdicion(sx, sy, rad) + '</svg>';
    // corte (manija para arrastrar)
    s +=
      '<circle id="cutH" cx="' +
      sx(R.cx) +
      '" cy="' +
      sy(R.cy) +
      '" r="' +
      rad * 3.2 +
      '" fill="none" stroke="#ffd36b" stroke-dasharray="6 5" stroke-width="2" style="cursor:move"/>';
    return s + '</svg>';
  }
  function anchoPerfil(g, y) {
    var r = g.W / 2;
    if (g.forma === 'rect') return r;
    var h = Math.max(0, g.H - r);
    if (y <= h) return r;
    var dy = y - h;
    return dy < r ? Math.sqrt(r * r - dy * dy) : 0;
  }
  /* tabla de marcación en campo: cada línea de ayuda con su altura desde el piso, barrenos y espaciamiento */
  function panelMarcacion() {
    if (LHm() || !R.guias) return '';
    var G = R.guias,
      nC = R.holes.filter(function (h) {
        return h.t === 'contorno' && !h.manual;
      }).length,
      nAy = R.holes.filter(function (h) {
        return h.t === 'destrozo' && !h.fila && !h.manual;
      }).length,
      nMano = R.holes.filter(function (h) {
        return h.manual;
      }).length;
    var rows = [['Zapateras (Z)', G.zap.y, G.zap.n, G.zap.s]].concat(
      G.filas.map(function (f, i) {
        return ['F' + (i + 1) + (f.zona === 'cuele' ? ' · lados del cuele' : ''), f.y, f.n, f.s];
      })
    );
    return (
      '<div class="panel"><div class="ph"><h3>Marcación en campo</h3><small>líneas de ayuda desde el piso y el eje de la galería</small><button class="r btn g sm noprint" type="button" data-a="guias">' +
      (S.guias === false ? 'Mostrar líneas' : 'Ocultar líneas') +
      '</button></div>' +
      '<div class="tbl"><table><thead><tr><th>Línea</th><th class="n">Altura (m)</th><th class="n">N.º</th><th class="n">Esp. (m)</th></tr></thead><tbody>' +
      rows
        .map(function (r) {
          return (
            '<tr><td>' +
            r[0] +
            '</td><td class="n">' +
            f2(r[1]) +
            '</td><td class="n">' +
            r[2] +
            '</td><td class="n">' +
            (r[3] ? f2(r[3]) : '—') +
            '</td></tr>'
          );
        })
        .join('') +
      '<tr><td>Contorno, a 0,15 m de la pared</td><td class="n">—</td><td class="n">' +
      nC +
      '</td><td class="n">' +
      f2(G.cont.s) +
      '</td></tr></tbody></table></div>' +
      '<p class="note" style="margin:8px 0 0">Marca primero el eje (línea vertical al centro de la galería) y las líneas horizontales a la altura indicada; sobre cada línea, los barrenos van equidistantes y simétricos al eje. Espaciamientos en múltiplos de 5 cm, o en centímetros enteros donde el ancho no se reparte parejo. Tolerancia: ' +
      esc(R.tolerancia.txt) +
      (nAy ? ' Además van ' + nAy + ' ayuda(s) de contorno fuera de las filas, junto al cuele.' : '') +
      (nMano ? ' Puestos a mano fuera de estas líneas: ' + nMano + '; márcalos con sus coordenadas.' : '') +
      '</p></div>'
    );
  }
  /* forma por tipo de barreno (no depender solo del color): arranque círculo, ayudas círculo con punto,
   destrozo rombo, contorno anillo, zapatera cuadrado */
  function tipoForma(h) {
    return h.t === 'arranque' && h.g === 'Ayudas' ? 'ayudas' : h.t;
  }
  function svgMarca(h, x, y, r, fill, op, sel) {
    var t = tipoForma(h),
      st = sel ? '#fff' : '#0b0b0b',
      sw = sel ? 3 : 1,
      a = ' fill-opacity="' + op + '"';
    if (t === 'destrozo') {
      var q = r * 1.25;
      return (
        '<path d="M' +
        x +
        ' ' +
        (y - q) +
        'L' +
        (x + q) +
        ' ' +
        y +
        'L' +
        x +
        ' ' +
        (y + q) +
        'L' +
        (x - q) +
        ' ' +
        y +
        'Z" fill="' +
        fill +
        '"' +
        a +
        ' stroke="' +
        st +
        '" stroke-width="' +
        sw +
        '"/>'
      );
    }
    if (t === 'zapatera')
      return (
        '<rect x="' +
        (x - r) +
        '" y="' +
        (y - r) +
        '" width="' +
        2 * r +
        '" height="' +
        2 * r +
        '" fill="' +
        fill +
        '"' +
        a +
        ' stroke="' +
        st +
        '" stroke-width="' +
        sw +
        '"/>'
      );
    if (t === 'contorno')
      return (
        '<circle cx="' +
        x +
        '" cy="' +
        y +
        '" r="' +
        r * 0.8 +
        '" fill="none" stroke="' +
        fill +
        '" stroke-opacity="' +
        op +
        '" stroke-width="' +
        Math.max(3, r * 0.5) +
        '"/>' +
        (sel
          ? '<circle cx="' + x + '" cy="' + y + '" r="' + r * 1.25 + '" fill="none" stroke="#fff" stroke-width="2"/>'
          : '')
      );
    return (
      '<circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="' +
      r +
      '" fill="' +
      fill +
      '"' +
      a +
      ' stroke="' +
      st +
      '" stroke-width="' +
      sw +
      '"/>' +
      (t === 'ayudas'
        ? '<circle cx="' + x + '" cy="' + y + '" r="' + r * 0.35 + '" fill="#000" fill-opacity=".55"/>'
        : '')
    );
  }
  function glifo(t, col) {
    var s =
      '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" style="vertical-align:-2px;margin-right:4px">';
    if (t === 'destrozo') s += '<path d="M7 1L13 7L7 13L1 7Z" fill="' + col + '"/>';
    else if (t === 'zapatera') s += '<rect x="2" y="2" width="10" height="10" fill="' + col + '"/>';
    else if (t === 'contorno') s += '<circle cx="7" cy="7" r="4.5" fill="none" stroke="' + col + '" stroke-width="3"/>';
    else if (t === 'alivio') s += '<circle cx="7" cy="7" r="5" fill="#1b1712" stroke="#999" stroke-width="2"/>';
    else
      s +=
        '<circle cx="7" cy="7" r="5.5" fill="' +
        col +
        '"/>' +
        (t === 'ayudas' ? '<circle cx="7" cy="7" r="2" fill="#000" fill-opacity=".55"/>' : '');
    return s + '</svg>';
  }
  function legend() {
    if ((S.modo === 'carga' || S.modo === 'frag') && window.SVE && SVE.VIZ && !LHm()) {
      var G = SVE.VIZ.malla(R),
        cg = S.modo === 'carga';
      return (
        '<span style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><b style="font-weight:600">' +
        (cg ? 'Carga local (kg/m³)' : 'Tamaño medio X50 por zona (cm, Kuz-Ram)') +
        '</b><span>' +
        (cg ? '0' : f1(G.xmin)) +
        '</span><i style="display:inline-block;width:160px;height:10px;border-radius:5px;background:linear-gradient(90deg,' +
        (cg ? '#1c1034,#601e6e,#b03464,#e86838,#fcba3c,#fcf0a0' : '#2c7bb6,#78bec8,#fae68c,#f59646,#c82828') +
        ')"></i><span>' +
        (cg ? f1(G.dmax) : f1(G.xmax)) +
        '</span>' +
        (cg
          ? '<span class="mute">promedio en la sección ' + f2(G.prom) + ' kg/m³ = factor de carga</span>'
          : '<span class="mute">rojo = zonas gruesas, posibles bolones · azul = fino</span>') +
        '</span>'
      );
    }
    if (S.modo === 'periodo')
      return R.periodos
        .map(function (p) {
          return (
            '<span><i style="background:' +
            PCOL[(p.p - 1) % PCOL.length] +
            '"></i>' +
            esc(p.lbl || '#' + p.p) +
            ' · ' +
            f0(p.ms) +
            ' ms</span>'
          );
        })
        .join('');
    var c = {},
      L = [];
    R.holes.forEach(function (h) {
      var k = h.t === 'alivio' ? 'Alivio' : h.g;
      c[k] = (c[k] || 0) + 1;
    });
    var nc = (c.Tablas || 0) + (c.Hombros || 0) + (c.Corona || 0);
    if (nc) {
      c.Contorno = nc;
      c.__con = ['Tablas', 'Hombros', 'Corona']
        .filter(function (k) {
          return c[k];
        })
        .map(function (k) {
          return k.toLowerCase() + ' ' + c[k];
        })
        .join(', ');
    }
    [
      ['Arranque', 'var(--c-arr)', 'arranque'],
      ['Ayudas', 'var(--c-ayu)', 'ayudas'],
      ['Destrozo', 'var(--c-des)', 'destrozo'],
      ['Contorno', 'var(--c-con)', 'contorno'],
      ['Zapateras', 'var(--c-zap)', 'zapatera'],
      ['Sequía', 'var(--c-seq)', 'arranque'],
      ['Alivio', '', 'alivio']
    ].forEach(function (x) {
      if (c[x[0]])
        L.push(
          '<span>' +
            glifo(x[2], x[1]) +
            (x[0] === 'Ayudas' ? 'Ayudas del corte' : x[0]) +
            ' (' +
            c[x[0]] +
            (x[0] === 'Contorno' && c.__con ? ': ' + c.__con : '') +
            ')</span>'
        );
    });
    return (
      L.join('') +
      (S.modo === 'dano'
        ? '<span><i style="background:#e5484d;opacity:.5"></i>Zona de rotura (' + f2(R.dano.rRot) + ' m)</span>'
        : '')
    );
  }

  /* ---------- gráficos simples ---------- */
  function lineChart(o) {
    var W = 520,
      H = 220,
      pl = 46,
      pr = 12,
      pt = 12,
      pb = 34,
      xs = o.xs,
      ys = o.ys;
    var fin = function (v, d) {
      return isFinite(v) ? v : d;
    };
    o.xmin = fin(+o.xmin, o.xlog ? 1 : 0);
    o.xmax = fin(+o.xmax, o.xmin + 1);
    o.ymin = fin(+o.ymin, o.ylog ? 1 : 0);
    o.ymax = fin(+o.ymax, o.ymin + 1);
    if (o.xlog && o.xmin <= 0) o.xmin = 1e-3;
    if (o.ylog && o.ymin <= 0) o.ymin = 1e-3;
    if (!(o.xmax > o.xmin)) o.xmax = o.xmin * (o.xlog ? 10 : 1) + (o.xlog ? 0 : 1);
    if (!(o.ymax > o.ymin)) o.ymax = o.ymin * (o.ylog ? 10 : 1) + (o.ylog ? 0 : 1);
    var x0 = o.xlog ? Math.log10(o.xmin) : o.xmin,
      x1 = o.xlog ? Math.log10(o.xmax) : o.xmax,
      y0 = o.ylog ? Math.log10(o.ymin) : o.ymin,
      y1 = o.ylog ? Math.log10(o.ymax) : o.ymax;
    function X(x) {
      var v = o.xlog ? Math.log10(x) : x;
      return pl + ((v - x0) / (x1 - x0)) * (W - pl - pr);
    }
    function Y(y) {
      var v = o.ylog ? Math.log10(Math.max(y, o.ymin)) : y;
      return H - pb - ((v - y0) / (y1 - y0)) * (H - pt - pb);
    }
    var s =
      '<svg viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" role="img" aria-label="' +
      esc(o.title || '') +
      '"><g font-family="IBM Plex Mono,monospace" font-size="10" fill="var(--mute)">';
    (o.xt || [])
      .filter(function (x) {
        return isFinite(X(x));
      })
      .forEach(function (x) {
        s +=
          '<line x1="' +
          X(x) +
          '" x2="' +
          X(x) +
          '" y1="' +
          pt +
          '" y2="' +
          (H - pb) +
          '" stroke="var(--line2)"/><text x="' +
          X(x) +
          '" y="' +
          (H - pb + 14) +
          '" text-anchor="middle">' +
          x +
          '</text>';
      });
    (o.yt || [])
      .filter(function (y) {
        return isFinite(Y(y));
      })
      .forEach(function (y) {
        s +=
          '<line x1="' +
          pl +
          '" x2="' +
          (W - pr) +
          '" y1="' +
          Y(y) +
          '" y2="' +
          Y(y) +
          '" stroke="var(--line2)"/><text x="' +
          (pl - 6) +
          '" y="' +
          (Y(y) + 3) +
          '" text-anchor="end">' +
          y +
          '</text>';
      });
    s +=
      '<text x="' +
      (W + pl) / 2 +
      '" y="' +
      (H - 4) +
      '" text-anchor="middle">' +
      esc(o.xl || '') +
      '</text><text x="12" y="' +
      (H - pb + pt) / 2 +
      '" transform="rotate(-90 12 ' +
      (H - pb + pt) / 2 +
      ')" text-anchor="middle">' +
      esc(o.yl || '') +
      '</text></g>';
    (o.series || []).forEach(function (se) {
      s +=
        '<polyline fill="none" stroke="' +
        se.c +
        '" stroke-width="' +
        (se.w || 2.5) +
        '"' +
        (se.dash ? ' stroke-dasharray="6 5"' : '') +
        ' points="' +
        se.p
          .filter(function (p) {
            return isFinite(X(p[0])) && isFinite(Y(p[1]));
          })
          .map(function (p) {
            return X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1);
          })
          .join(' ') +
        '"/>';
    });
    (o.hl || [])
      .filter(function (l) {
        return isFinite(Y(l.y));
      })
      .forEach(function (l) {
        s +=
          '<line x1="' +
          pl +
          '" x2="' +
          (W - pr) +
          '" y1="' +
          Y(l.y) +
          '" y2="' +
          Y(l.y) +
          '" stroke="' +
          l.c +
          '" stroke-dasharray="4 4"/><text x="' +
          (W - pr - 4) +
          '" y="' +
          (Y(l.y) - 4) +
          '" text-anchor="end" font-size="10" font-family="IBM Plex Mono,monospace" fill="' +
          l.c +
          '">' +
          esc(l.t) +
          '</text>';
      });
    (o.pts || [])
      .filter(function (p) {
        return isFinite(X(p[0])) && isFinite(Y(p[1]));
      })
      .forEach(function (p) {
        s +=
          '<circle cx="' +
          X(p[0]) +
          '" cy="' +
          Y(p[1]) +
          '" r="' +
          (p[3] || 5) +
          '" fill="' +
          (p[2] || 'var(--warm)') +
          '" stroke="var(--surface)" stroke-width="2"/>';
      });
    return s + '</svg>';
  }

  /* ---------- vistas ---------- */
  /* ---------- fase 2: modelo de la mina ---------- */
  function modeloMina() {
    return E.OPT && E.OPT.modeloMina ? E.OPT.modeloMina(S.disparos, D.frente, geomDe) : null;
  }
  function panelModelo() {
    if (LHm() || !E.CAL) return '';
    var M = modeloMina(),
      actual = {
        L: D.geom.L,
        B: +D.malla.B,
        E: +D.malla.E,
        contRatio: R.contorno && R.contorno.ratio,
        EV: R.contorno && R.contorno.EV,
        rmr: +D.roca.rmr,
        fc: R.fc,
        kgm3: R.fc,
        phi: R.phiEq
      };
    var h =
      '<div class="panel"><div class="ph"><h3>Modelo de tu mina</h3><small class="mute">aprende de tus disparos registrados con la ficha</small></div>';
    if (!M || (!M.sobre.ok && !M.eff.ok)) {
      var n = M ? M.n : 0;
      return (
        h +
        '<p class="note" style="margin-top:0">' +
        (M && (M.sobre.motivo || M.eff.motivo)
          ? esc(M.sobre.motivo || M.eff.motivo)
          : 'Hay ' +
            n +
            ' disparo' +
            (n === 1 ? '' : 's') +
            ' con ficha. El modelo arranca con 8 y es útil desde unos 30 por labor. Registra cada disparo en la pestaña Real y cambia una variable a la vez (carga de contorno, burden) para que aprenda qué funciona en tu roca.') +
        '</p></div>'
      );
    }
    function bloque(Mo, t, u) {
      if (!Mo.ok) return '';
      var p = Mo.predecir(actual);
      return (
        '<div class="kpi"><div class="l">' +
        t +
        ' prevista</div><div class="v">' +
        f1(p.v) +
        '<small>' +
        u +
        '</small></div><div class="s">rango 95 %: ' +
        f1(p.lo) +
        ' a ' +
        f1(p.hi) +
        ' ' +
        u +
        ' · error ±' +
        f1(Mo.rmse) +
        '</div></div>'
      );
    }
    var Mo = M.sobre.ok ? M.sobre : M.eff;
    h +=
      '<div class="kpis">' +
      bloque(M.sobre, 'Sobreexcavación', '%') +
      bloque(M.eff, 'Eficiencia de avance', '%') +
      '<div class="kpi"><div class="l">Datos del modelo</div><div class="v">' +
      Mo.n +
      '<small>disparos</small></div><div class="s">' +
      (M.alcance === 'frente' ? 'de este frente' : 'de toda la mina') +
      ' · confianza ' +
      Mo.confianza +
      ' · ' +
      (Mo.tipo === 'bosque' ? 'bosque aleatorio' : 'regresión regularizada') +
      '</div></div></div>';
    if (M.sobre.ok)
      h +=
        '<p class="note"><b>Qué más pesa en tu sobreexcavación:</b> ' +
        M.sobre.imp
          .slice(0, 4)
          .map(function (o) {
            var d = (
              M.sobre.dir.filter(function (x) {
                return x.k === o.k;
              })[0] || {}
            ).signo;
            return (
              esc(o.n) +
              ' ' +
              f0(o.pct) +
              ' %' +
              (d === 1 ? ' (sube la sobreexcavación)' : d === -1 ? ' (la baja)' : '')
            );
          })
          .join(' · ') +
        '. Validación cruzada: el modelo explica el ' +
        f0(M.sobre.skill * 100) +
        ' % de la variación.</p>';
    return (
      h +
      '<p class="note">El modelo es solo de tu mina: no se transfiere a otra roca. Con pocos datos la predicción es preliminar; úsala para comparar variantes, no como garantía.</p></div>'
    );
  }
  /* ---------- fase 3 ---------- */
  var F3 = { kMapa: '', mapa: null, kRec: '', rec: null, t1: null, t2: null };
  function claveDis() {
    var sd = sanear(D);
    return JSON.stringify([sd.geom, sd.malla, sd.corte, sd.roca, sd.exp, sd.vibr, sd.costos, sd.tiempos]);
  }
  function predMina() {
    return E.OPT && E.OPT.predDe ? E.OPT.predDe(modeloMina()) : null;
  }
  function panelMapa() {
    if (LHm() || !E.OPT) return '';
    var k = claveDis();
    if (F3.kMapa !== k) {
      clearTimeout(F3.t1);
      F3.t1 = setTimeout(function () {
        try {
          F3.mapa = E.OPT.mapaPPV(R, { umbral: R.ppvc ? R.ppvc.ppvc : R.dano.umbral });
          F3.kMapa = k;
        } catch (e) {
          return;
        }
        var el = document.getElementById('pMapa');
        if (el) el.innerHTML = htmlMapa();
      }, 250);
    }
    return (
      '<div id="pMapa" style="margin-top:14px;border-top:1px solid var(--line);padding-top:12px">' +
      (F3.kMapa === k && F3.mapa
        ? htmlMapa()
        : '<div class="ph"><h3>Mapa de daño en la sección</h3></div><p class="note">Calculando…</p>') +
      '</div>'
    );
  }
  function htmlMapa() {
    var M = F3.mapa,
      g = sanear(D).geom;
    if (!M) return '';
    var W = 440,
      mx = 0.9,
      sc = W / (g.W + 2 * mx),
      Hh = (g.H + mx) * sc,
      u = M.umbral;
    function X(x) {
      return (x + g.W / 2 + mx) * sc;
    }
    function Y(y) {
      return Hh - y * sc;
    }
    var cel = M.pts
      .filter(function (p) {
        return p[2] >= u;
      })
      .map(function (p) {
        var r = p[2] / u,
          c = r >= 8 ? '#7a1020' : r >= M.factor ? '#e5484d' : r >= 1 ? '#f5a524' : 'none';
        return (
          '<rect x="' +
          X(p[0] - M.dx / 2).toFixed(1) +
          '" y="' +
          Y(p[1] + M.dx / 2).toFixed(1) +
          '" width="' +
          (M.dx * sc + 0.5).toFixed(1) +
          '" height="' +
          (M.dx * sc + 0.5).toFixed(1) +
          '" fill="' +
          c +
          '" opacity="' +
          (p[3] ? 0.35 : 0.85) +
          '"/>'
        );
      })
      .join('');
    var per = E.CAL ? E.CAL.perfilDiseno(g) : [];
    var s =
      '<svg viewBox="0 0 ' +
      W +
      ' ' +
      Hh.toFixed(0) +
      '" style="width:100%;max-width:480px;height:auto;background:var(--surface2);border-radius:8px" role="img" aria-label="Mapa de velocidad de partícula en la sección">' +
      cel +
      '<polygon points="' +
      per
        .map(function (p) {
          return X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1);
        })
        .join(' ') +
      '" fill="none" stroke="var(--ink)" stroke-width="2"/>' +
      R.holes
        .map(function (h) {
          return (
            '<circle cx="' +
            X(h.x).toFixed(1) +
            '" cy="' +
            Y(h.y).toFixed(1) +
            '" r="' +
            (h.t === 'alivio' ? 4 : 2.6) +
            '" fill="' +
            (h.t === 'alivio' ? 'none' : 'var(--ink)') +
            '" stroke="var(--ink)"/>'
          );
        })
        .join('') +
      '</svg>';
    return (
      '<div class="ph"><h3>Mapa de daño en la sección</h3><small class="mute">PPV máxima de cada barreno (Holmberg–Persson por elementos)</small></div><div class="g2"><div>' +
      s +
      '<div class="mute" style="font-size:12px;display:flex;gap:12px;flex-wrap:wrap;margin-top:4px"><span><i style="display:inline-block;width:12px;height:12px;background:#f5a524;vertical-align:middle"></i> 1–' +
      M.factor +
      '×PPVc (fracturas)</span><span><i style="display:inline-block;width:12px;height:12px;background:#e5484d;vertical-align:middle"></i> ≥ ' +
      M.factor +
      '×PPVc (sobreexcavación)</span><span><i style="display:inline-block;width:12px;height:12px;background:#7a1020;vertical-align:middle"></i> ≥ 8×PPVc (trituración)</span></div></div>' +
      '<div><div class="kpis" style="grid-template-columns:1fr 1fr"><div class="kpi"><div class="l">Área dañada fuera del perfil</div><div class="v">' +
      f2(M.areaDanoFuera) +
      '<small>m²</small></div><div class="s">espesor medio ' +
      f2(M.espesorMedio) +
      ' m</div></div><div class="kpi"><div class="l">Profundidad máxima</div><div class="v">' +
      f2(M.profMax) +
      '<small>m</small></div><div class="s">PPVc ' +
      f0(u) +
      ' mm/s</div></div></div>' +
      '<p class="note">Indicador relativo: compara variantes (carga de contorno, burden, explosivo) en la misma roca. Las constantes K = ' +
      f0(M.K) +
      ', α = ' +
      f2(M.alfa) +
      ', β = ' +
      f2(M.beta) +
      ' son genéricas y la fórmula tiene críticas conocidas (Hustrulid y Lu, 2002): calibra con el perfil medido y las medias cañas de tus disparos.</p></div></div>'
    );
  }
  function panelInic() {
    if (LHm() || !E.OPT) return '';
    var S3;
    try {
      S3 = E.OPT.esquemas(R, { runs: 120 });
    } catch (e) {
      return '';
    }
    return (
      '<div class="panel"><div class="ph"><h3>Esquemas de iniciación</h3><small class="mute">dispersión de detonadores simulada · ' +
      f1(D.tiempos.disp) +
      ' % pirotécnico, 0,1 % electrónico</small></div><div class="tbl"><table><thead><tr><th>Esquema</th><th class="n">kg en 8 ms (P95)</th><th class="n">PPV P95</th><th class="n">Salidas fuera de secuencia</th><th class="n">Desfase del contorno</th><th class="n">Detonadores</th><th class="n">Costo det.</th></tr></thead><tbody>' +
      S3.map(function (x) {
        return (
          '<tr><td>' +
          esc(x.nombre) +
          '</td><td class="n">' +
          f1(x.kg8p95) +
          '</td><td class="n">' +
          (x.ppv95 != null ? f0(x.ppv95) + ' mm/s' : '—') +
          '</td><td class="n">' +
          f1(x.fuera) +
          ' %</td><td class="n">' +
          (x.contDes != null ? f1(x.contDes) + ' ms' : '—') +
          '</td><td class="n">' +
          x.nEl +
          ' elec. + ' +
          x.nNo +
          ' no eléc.</td><td class="n">' +
          f0(x.costoDet) +
          ' USD</td></tr>'
        );
      }).join('') +
      '</tbody></table></div>' +
      '<p class="note">Con detonadores electrónicos en el contorno, los barrenos de un mismo periodo salen casi juntos (desfase &lt; 1 ms), lo que favorece las medias cañas y reduce la sobreexcavación; el electrónico total además reparte la carga en ventanas de 8 ms y baja la vibración. Casos publicados por fabricantes reportan menos sobreexcavación con esquemas híbridos, pero combinan varios cambios a la vez: pruébalo en tu mina y mídelo con la ficha del disparo.</p></div>'
    );
  }
  /* variantes enviadas desde campo (app): pendientes de análisis del experto */
  function varCampo(fid) {
    return Object.keys(S.disenos)
      .map(function (k) {
        return S.disenos[k];
      })
      .filter(function (x) {
        return x.origen === 'campo' && x.estado === 'pendiente' && (!fid || x.frente === fid);
      })
      .sort(function (a, b) {
        return String(b.actualizado || '').localeCompare(a.actualizado || '');
      });
  }
  function varCampoHTML() {
    var v = varCampo(D.frente);
    if (!v.length) return '';
    return (
      '<div class="panel" style="margin-top:10px;border:2px solid var(--warn,#f5a524)"><h3 style="margin:0 0 4px">' +
      v.length +
      (v.length === 1 ? ' variante de campo pendiente' : ' variantes de campo pendientes') +
      '</h3><p class="mute" style="font-size:12.5px;margin:0 0 6px">Las envió el ingeniero de campo desde la app. El estándar no cambia hasta que la apruebes.</p>' +
      v
        .map(function (x) {
          var r = x.resumen || {};
          return (
            '<div style="border-top:1px solid var(--line);padding:8px 0"><b>' +
            esc(x.nombre || '') +
            '</b><div class="mute" style="font-size:12px">' +
            esc(x.actualizado || '') +
            (r.n ? ' · ' + r.n + ' barrenos · ' + f1(r.kg) + ' kg · FC ' + f2(r.fc) : '') +
            '</div>' +
            ((x.cambios || []).length
              ? '<ul style="margin:6px 0;padding-left:18px;font-size:12.5px">' +
                x.cambios
                  .slice(0, 6)
                  .map(function (c) {
                    return '<li>' + esc(String(c).replace(/(\d)\.(\d)/g, '$1,$2')) + '</li>';
                  })
                  .join('') +
                '</ul>'
              : '') +
            '<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm" data-a="abrir" data-id="' +
            esc(x.id) +
            '">Abrir y analizar</button><button class="btn g sm" data-a="aprobarVar" data-id="' +
            esc(x.id) +
            '">Aprobar como estándar</button><button class="btn g sm" data-a="descartarVar" data-id="' +
            esc(x.id) +
            '">Descartar</button></div></div>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function marcarEstandar(id) {
    var y = S.disenos[id];
    if (!y) return Promise.resolve();
    var ps = Object.keys(S.disenos)
      .map(function (k) {
        return S.disenos[k];
      })
      .filter(function (x) {
        return x.id !== id && x.frente === y.frente && y.frente && x.estandar;
      })
      .map(function (x) {
        x.estandar = false;
        return saveDoc('disenos', x.id, strip(x));
      });
    y.estandar = true;
    if (y.origen === 'campo') {
      y.estado = 'aprobada';
      y.aprobado = new Date().toISOString().slice(0, 16).replace('T', ' ');
    }
    return Promise.all(ps).then(function () {
      return saveDoc('disenos', id, strip(y));
    });
  }
  function htmlRec(Rc) {
    if (!Rc) return '';
    var h =
      '<div class="panel" style="border:2px solid var(--accent)"><div class="ph"><h3>Recomendación para el siguiente disparo</h3><small class="mute">' +
      (Rc.conModelo
        ? 'con el modelo de tu mina (' + ((Rc.pBase && Rc.pBase.n) || '') + ' disparos)'
        : 'por reglas de ingeniería (aún no hay modelo de la mina)') +
      '</small></div>';
    if (!Rc.top.length)
      return (
        h +
        '<p class="note" style="margin-top:0">El diseño actual ya es el mejor de las variantes evaluadas con las restricciones de vibración, avance y cara libre.</p></div>'
      );
    function pr(p, k) {
      return p && p[k] ? f1(p[k].v) + ' %' : '—';
    }
    h +=
      '<div class="tbl"><table><thead><tr><th>Propuesta</th>' +
      (Rc.conModelo
        ? '<th class="n">Sobreexc. prevista</th><th class="n">Eficiencia prevista</th>'
        : '<th class="n">Contorno / 90·d²</th><th class="n">Factor de carga</th>') +
      '<th class="n">USD/m</th><th></th></tr></thead><tbody>' +
      '<tr style="background:var(--surface2)"><td><b>Diseño actual</b></td>' +
      (Rc.conModelo
        ? '<td class="n">' + pr(Rc.pBase, 'sobre') + '</td><td class="n">' + pr(Rc.pBase, 'eff') + '</td>'
        : '<td class="n">' +
          f2(Rc.base.contorno.ratio) +
          '×</td><td class="n">' +
          f2(Rc.base.fc) +
          ' / obj. ' +
          f2(Rc.base.fcObj) +
          '</td>') +
      '<td class="n">' +
      f0(Rc.base.costo.porM) +
      '</td><td></td></tr>' +
      Rc.top
        .map(function (c, i) {
          return (
            '<tr><td>' +
            c.cambios
              .map(function (x) {
                return (
                  esc(x.n) +
                  ': ' +
                  esc(String(x.a).replace('.', ',')) +
                  ' → <b>' +
                  esc(String(x.b).replace('.', ',')) +
                  '</b>'
                );
              })
              .join('<br>') +
            '</td>' +
            (Rc.conModelo
              ? '<td class="n">' + pr(c.p, 'sobre') + '</td><td class="n">' + pr(c.p, 'eff') + '</td>'
              : '<td class="n">' + f2(c.R.contorno.ratio) + '×</td><td class="n">' + f2(c.R.fc) + '</td>') +
            '<td class="n">' +
            f0(c.R.costo.porM) +
            '</td><td><button class="btn g sm" data-a="recApl" data-i="' +
            i +
            '">Aplicar</button></td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div>' +
      '<p class="note">Evalúa ' +
      (Rc.conModelo
        ? 'con la predicción de tu mina'
        : 'con el mínimo de recorte (90·d²) y el factor de carga objetivo') +
      ' variantes de carga de contorno y malla que no empeoren la vibración, el avance ni la cara libre. Cambia una variable por disparo y registra el resultado: así el modelo aprende.</p></div>';
    return h;
  }
  function panelRecUpd() {
    if (LHm() || !E.OPT) return;
    var k = claveDis() + '|' + S.disparos.length;
    var el = document.getElementById('pRec');
    if (F3.kRec === k && F3.rec) {
      if (el) el.innerHTML = htmlRec(F3.rec);
      return;
    }
    clearTimeout(F3.t2);
    F3.t2 = setTimeout(function () {
      try {
        F3.rec = E.OPT.recomendar(sanear(D), S.cat, predMina());
        F3.kRec = k;
      } catch (e) {
        return;
      }
      var el2 = document.getElementById('pRec');
      if (el2) el2.innerHTML = htmlRec(F3.rec);
    }, 600);
  }
  function panelEnergia() {
    var En = R.energia;
    if (!En) return '';
    var Z = R.Z,
      xs = Z.poly.map(function (q) {
        return q[0];
      }),
      x0 = Math.min.apply(null, xs) - 0.5,
      x1 = Math.max.apply(null, xs) + 0.5,
      y0 = Z.y0 - 0.5,
      y1 = Z.y1 + 0.5,
      W = 420,
      k = W / (x1 - x0),
      H = (y1 - y0) * k;
    function X(x) {
      return (x - x0) * k;
    }
    function Y(y) {
      return (y1 - y) * k;
    }
    var o = En.obj,
      st = En.paso * k + 0.6;
    function col(pf) {
      var r = pf / o;
      return r < 0.5 ? '#3b6fd8' : r < 0.8 ? '#7fb2ff' : r <= 1.5 ? '#3fb37f' : r <= 2 ? '#f5a524' : '#e5484d';
    }
    var s =
      '<svg viewBox="0 0 ' +
      W.toFixed(0) +
      ' ' +
      H.toFixed(0) +
      '" style="width:100%;max-width:440px;height:auto;background:#1b1712;border-radius:8px" role="img" aria-label="Distribución de energía en el anillo">' +
      En.pts
        .map(function (p) {
          return (
            '<rect x="' +
            (X(p[0]) - st / 2).toFixed(1) +
            '" y="' +
            (Y(p[1]) - st / 2).toFixed(1) +
            '" width="' +
            st.toFixed(1) +
            '" height="' +
            st.toFixed(1) +
            '" fill="' +
            col(p[2]) +
            '"/>'
          );
        })
        .join('') +
      '<polygon points="' +
      Z.poly
        .map(function (q) {
          return X(q[0]).toFixed(1) + ',' + Y(q[1]).toFixed(1);
        })
        .join(' ') +
      '" fill="none" stroke="#ffd36b" stroke-width="1.5" stroke-dasharray="6 4"/>' +
      R.A.holes
        .map(function (h) {
          var a = h.taco,
            e = h.len - (h.tacoInf || 0);
          return (
            '<line x1="' +
            X(h.x0 + h.ux * a).toFixed(1) +
            '" y1="' +
            Y(h.y0 + h.uy * a).toFixed(1) +
            '" x2="' +
            X(h.x0 + h.ux * e).toFixed(1) +
            '" y2="' +
            Y(h.y0 + h.uy * e).toFixed(1) +
            '" stroke="#111" stroke-width="2"/>'
          );
        })
        .join('') +
      '<circle cx="' +
      X(R.A.piv.x) +
      '" cy="' +
      Y(R.A.piv.y) +
      '" r="' +
      (En.zonaCollar * k).toFixed(1) +
      '" fill="none" stroke="#c9b79c" stroke-dasharray="3 3"/></svg>';
    return (
      '<div class="panel"><div class="ph"><h3>Distribución de energía en el anillo</h3><small class="mute">factor de carga local (kg/t) · objetivo ' +
      f2(o) +
      '</small></div><div class="g2"><div>' +
      s +
      '<div class="mute" style="font-size:12px;display:flex;gap:10px;flex-wrap:wrap;margin-top:4px">' +
      [
        ['#3b6fd8', '< 0,5× (bolones)'],
        ['#7fb2ff', '0,5–0,8×'],
        ['#3fb37f', '0,8–1,5× (objetivo)'],
        ['#f5a524', '1,5–2×'],
        ['#e5484d', '> 2× (sobrecarga)']
      ]
        .map(function (c) {
          return (
            '<span><i style="display:inline-block;width:12px;height:12px;background:' +
            c[0] +
            ';vertical-align:middle"></i> ' +
            c[1] +
            '</span>'
          );
        })
        .join('') +
      '</div></div>' +
      '<div><div class="kpis" style="grid-template-columns:1fr 1fr"><div class="kpi"><div class="l">Bajo la mitad del objetivo</div><div class="v">' +
      f0(En.bajoPct) +
      '<small>%</small></div><div class="s">riesgo de bolones</div></div><div class="kpi"><div class="l">Sobre 2× el objetivo</div><div class="v">' +
      f0(En.altoPct) +
      '<small>%</small></div><div class="s">daño y sobrequiebre</div></div></div>' +
      '<p class="note">Cada metro de columna reparte su carga con un núcleo gaussiano (σ = E/2 = ' +
      f2(En.sigma) +
      ' m) sobre el espesor de un burden, al estilo del análisis de energía de JKSimBlast 2DRing; el círculo marca la zona de collares, donde los taladros convergen y se acepta menos energía. Calibra con el CMS: compara las zonas azules con el mineral no roto y las rojas con la sobreexcavación.</p></div></div></div>'
    );
  }
  function panelZonas() {
    if (!R.zonasH) return '';
    var ct = R.contorno || {};
    return (
      '<div class="panel"><div class="ph"><h3>Burden por zona (Holmberg)</h3><small class="mute">con tu explosivo y roca · error de perforación ' +
      f2(R.errP) +
      ' m</small></div><div class="tbl"><table><thead><tr><th>Zona</th><th class="n">f</th><th class="n">S/B</th><th class="n">c̄</th><th class="n">B máx m</th><th class="n">B práctico m</th><th class="n">E m</th></tr></thead><tbody>' +
      R.zonasH
        .map(function (z) {
          return (
            '<tr><td>' +
            esc(z.zona) +
            '</td><td class="n">' +
            f2(z.f) +
            '</td><td class="n">' +
            f2(z.sb) +
            '</td><td class="n">' +
            f2(z.cbar) +
            '</td><td class="n">' +
            f2(z.Bmax) +
            '</td><td class="n"><b>' +
            f2(z.B) +
            '</b></td><td class="n">' +
            f2(z.E) +
            '</td></tr>'
          );
        })
        .join('') +
      '<tr><td>Contorno con recorte</td><td class="n">—</td><td class="n">E/V ' +
      f2(+D.malla.evCont || 0.8) +
      '</td><td class="n">—</td><td class="n">—</td><td class="n"><b>' +
      f2((ct.E || 0) / (+D.malla.evCont || 0.8)) +
      '</b></td><td class="n">' +
      f2(ct.E) +
      '</td></tr></tbody></table></div>' +
      '<p class="note">Contorno: carga actual ' +
      f2(ct.q) +
      ' kg/m contra el mínimo de recorte 90·d² = ' +
      f2(ct.qMin) +
      ' kg/m' +
      (ct.ratio > 2
        ? ' → <b>' +
          f1(ct.ratio) +
          '× más</b>: para voladura controlada usa ≈ ' +
          ct.pctSug +
          ' % de carga o cartuchos desacoplados / explosivo de baja densidad.'
        : '.') +
      (ct.EV ? ' E/V medido en el diseño: ' + f2(ct.EV) + ' (rango 0,6–1,0).' : '') +
      (R.qCuele != null ? ' Cuele (secciones 1–2): ' + f1(R.qCuele) + ' kg/m³ (literatura: 7–10 kg/m³ o más).' : '') +
      '</p></div>'
    );
  }
  function panelFormulas() {
    var F = R.formulas || [];
    if (!F.length) return '';
    var EST = { V: ['ok', 'verificada'], VP: ['aviso', 'verificada en parte'], NV: ['n', 'sin verificar'] };
    return (
      '<div class="panel"><div class="ph"><h3>Fórmulas, fuentes y validez</h3><small class="mute">trazabilidad de cada cálculo</small></div><div class="tbl"><table><thead><tr><th>Cálculo</th><th>Fórmula</th><th>Estado</th><th>Rango de validez</th><th>Este diseño</th></tr></thead><tbody>' +
      F.map(function (r) {
        var e = EST[r.est] || EST.NV;
        return (
          '<tr><td>' +
          esc(r.n) +
          '<div class="mute" style="font-size:11.5px">' +
          esc(r.src) +
          '</div></td><td class="mono" style="font-size:12px">' +
          esc(r.f) +
          '</td><td><span class="pill ' +
          e[0] +
          '">' +
          e[1] +
          '</span></td><td style="font-size:12.5px">' +
          esc(r.rango) +
          '</td><td style="font-size:12.5px">' +
          esc(String(r.val).replace(/(\d)\.(\d)/g, '$1,$2')) +
          (r.ok === true
            ? ' <span class="pill ok">en rango</span>'
            : r.ok === false
              ? ' <span class="pill error">fuera de rango</span>'
              : '') +
          '</td></tr>'
        );
      }).join('') +
      '</tbody></table></div>' +
      '<p class="note">«Verificada»: confirmada en al menos una fuente. «Sin verificar»: forma clásica de la literatura que aún no se cotejó con el texto original; úsala como referencia y calibra con tus disparos.</p></div>'
    );
  }
  function pillE(e) {
    return e
      ? '<span class="pill ' +
          (e === 'ok' ? 'ok' : e === 'aviso' ? 'aviso' : 'error') +
          '">' +
          (e === 'ok' ? 'en rango' : e === 'aviso' ? 'al límite' : 'fuera') +
          '</span>'
      : '<span class="mute">—</span>';
  }
  var VC = { key: '', V: null, t: null };
  function panelVariantes() {
    var sd = sanear(D),
      key = JSON.stringify([sd.geom, sd.malla, sd.corte, sd.roca, sd.exp, sd.costos]);
    if (VC.key === key && VC.V) return '<div id="pVar">' + htmlVariantes(VC.V) + '</div>';
    clearTimeout(VC.t);
    VC.t = setTimeout(function () {
      try {
        VC.V = E.variantesCuele(sanear(D), S.cat);
        VC.key = key;
      } catch (e) {
        return;
      }
      var el = document.getElementById('pVar');
      if (el) el.innerHTML = htmlVariantes(VC.V);
    }, 500);
    return (
      '<div id="pVar">' +
      (VC.V
        ? htmlVariantes(VC.V)
        : '<div class="panel"><div class="ph"><h3>Variantes de cuele</h3></div><p class="note">Calculando variantes…</p></div>') +
      '</div>'
    );
  }
  function htmlVariantes(V) {
    var rows = V.lista
      .slice()
      .sort(function (a, b) {
        return a.puntaje - b.puntaje;
      })
      .map(function (o) {
        var es =
          (o.tipo === 'cuna' && D.corte.tipo === 'cuna') ||
          (o.tipo === D.corte.tipo && o.nAliv === +D.corte.nAliv && o.dAliv === +D.corte.dAliv);
        return (
          '<tr' +
          (es ? ' style="background:var(--accent-soft)"' : '') +
          '><td>' +
          esc(o.nombre) +
          (o === V.mejor ? ' <span class="pill ok">recomendado</span>' : '') +
          (es ? ' <span class="pill n">actual</span>' : '') +
          '<div class="mute" style="font-size:11.5px">' +
          esc(o.nota) +
          '</div></td><td class="n">' +
          f2(o.Lmax) +
          '</td><td class="n">' +
          (o.viable ? '<span class="pill ok">sí</span>' : '<span class="pill error">no</span>') +
          '</td><td class="n">' +
          f2(o.avance) +
          '</td><td class="n">' +
          (o.nTotal != null ? o.nTotal : '—') +
          '</td><td class="n">' +
          (o.mRima ? f1(o.mRima) : '—') +
          '</td><td class="n">' +
          (o.costoAj != null ? f0(o.costoAj) : '—') +
          '</td><td>' +
          (o.nTotal != null && !es
            ? '<button class="btn g sm" data-a="cuele" data-id="' + o.id + '">Aplicar</button>'
            : '') +
          '</td></tr>'
        );
      })
      .join('');
    return (
      '<div class="panel"><div class="ph"><h3>Variantes de cuele</h3><small class="mute">para ' +
      f2(D.geom.L) +
      ' m de perforación en ' +
      f1(D.geom.W) +
      '×' +
      f1(D.geom.H) +
      ' m</small></div>' +
      '<p class="note" style="margin-top:0">Alivio equivalente necesario para ' +
      f2(D.geom.L) +
      ' m (Holmberg): Ø ' +
      (V.phiNec
        ? f0(V.phiNec * 1000) +
          ' mm → 1 alivio de ' +
          f0(V.dNec1) +
          ' mm, 2 de ' +
          f0(V.dNec2) +
          ' mm o 4 de ' +
          f0(V.dNec4) +
          ' mm'
        : 'fuera de rango') +
      '. Se recomienda ≥ 10 % de margen por desviación.</p>' +
      '<div class="tbl"><table><thead><tr><th>Cuele</th><th class="n">Avance máx. m</th><th class="n">Viable</th><th class="n">Avance esperado m</th><th class="n">Barrenos</th><th class="n">Rimado m</th><th class="n">Costo USD</th><th></th></tr></thead><tbody>' +
      rows +
      '</tbody></table></div>' +
      '<p class="note">Quemado: Holmberg (1982). Cuña en V: ángulo ≥ 60° y avance limitado a ≈ 0,45–0,5 del ancho (Holmberg; López Jimeno). Abanico solo como referencia. El costo incluye perforación, rimado (ajustado al diámetro del escariador), explosivo, accesorios y mano de obra con tus precios.</p></div>'
    );
  }
  function panelRevision() {
    var V;
    try {
      V = E.revisionLit(R, sanear(D));
    } catch (e) {
      return '';
    }
    var hayRef = V.rows.some(function (r) {
      return r.ref != null;
    });
    function fv(r, v) {
      return v == null ? '—' : (r.u === 'u' ? f0(v) : f2(v)) + (r.u && r.u !== 'u' ? ' ' + r.u : '');
    }
    return (
      '<div class="panel"><div class="ph"><h3>Revisión contra la literatura</h3><small class="mute">' +
      (hayRef ? 'diseño y tu estándar' : 'ingresa tu estándar en el paso 1 para auditarlo') +
      '</small></div><div class="tbl"><table><thead><tr><th>Criterio</th><th class="n">Diseño</th><th></th>' +
      (hayRef ? '<th class="n">Tu estándar</th><th></th>' : '') +
      '<th>Rango de referencia</th></tr></thead><tbody>' +
      V.rows
        .map(function (r) {
          return (
            '<tr><td>' +
            esc(r.n) +
            '<div class="mute" style="font-size:11.5px">' +
            esc(r.fuente) +
            '</div></td><td class="n">' +
            fv(r, r.dis) +
            '</td><td>' +
            pillE(r.eDis) +
            '</td>' +
            (hayRef
              ? '<td class="n">' + fv(r, r.ref) + '</td><td>' + (r.ref != null ? pillE(r.eRef) : '') + '</td>'
              : '') +
            '<td>' +
            esc(String(r.rango).replace(/(\d)\.(\d)/g, '$1,$2')) +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div>' +
      '<p class="note">Los rangos son referencias de literatura para comparar, no límites absolutos: calibra con los resultados reales de tu mina (pestaña Real).</p></div>'
    );
  }
  function vDiseno() {
    if (S.edit && (S.vista === '3d' || usaCanvas(S.sim ? S.sim.t : null))) S.edit = null;
    var g = R.d.geom,
      est = R.estado === 'conforme' ? 'ok' : R.estado === 'revisar' ? 'error' : 'aviso',
      nok = R.alertas.length - R.nAvisos;
    var h =
      '<div class="panel estado ' +
      est +
      '"><span class="dot ' +
      est +
      '"></span><h3>' +
      (R.estado === 'conforme' ? 'Diseño conforme' : R.estado === 'revisar' ? 'Revisar diseño' : 'Ajuste menor') +
      '</h3>' +
      (R.nAvisos ? '<span class="pill ' + est + '">' + R.nAvisos + ' a revisar</span>' : '') +
      '<span class="pill ok">' +
      nok +
      ' en rango</span><span class="r mute" style="margin-left:auto;font-size:12.5px">' +
      (S.dirty ? 'Cambios sin guardar' : S.id ? 'Guardado en la mina' : 'Sin guardar') +
      '</span>' +
      (R.estado !== 'conforme'
        ? '<button type="button" class="btn sm" data-a="optim" style="flex-basis:100%;margin-top:8px">Corregir con el motor</button>'
        : '') +
      '</div>' +
      varCampoHTML() +
      (S.optCam && S.optCam.length
        ? '<div class="panel" style="margin-top:10px"><h3 style="margin:0 0 6px">Corregido por el motor</h3><ul style="margin:0;padding-left:18px">' +
          S.optCam
            .map(function (c) {
              return (
                '<li style="margin:4px 0"><b>' +
                esc(c.t.replace(/(\d)\.(\d)/g, '$1,$2')) +
                '</b><br><span class="mute" style="font-size:12.5px">' +
                esc(c.p.replace(/(\d)\.(\d)/g, '$1,$2')) +
                '</span></li>'
              );
            })
            .join('') +
          '</ul>' +
          (S.optNotas && S.optNotas.length
            ? '<p class="warn" style="margin:8px 0 0;font-size:13px"><b>Disparo de prueba primero.</b> ' +
              esc(S.optNotas.join(' ')) +
              '</p>'
            : '') +
          '<p class="mute" style="font-size:12px;margin:6px 0 0">Revisa y guarda. Lo que siga en la lista de validaciones es un límite del equipo o de la roca.</p></div>'
        : '');
    h +=
      '<div class="kpis"><div class="kpi a"><div class="l">Toneladas por disparo</div><div class="v">' +
      f0(R.ton) +
      '<small>t</small></div><div class="s">' +
      f1(R.vol) +
      ' m³ · avance ' +
      f2(R.av) +
      ' m</div></div>' +
      '<div class="kpi b"><div class="l">Factor de carga</div><div class="v">' +
      f2(R.fc) +
      '<small>kg/m³</small></div><div class="s">' +
      f2(R.pf) +
      ' kg/t · objetivo ' +
      f2(R.fcObj) +
      '</div></div>' +
      '<div class="kpi"><div class="l">Barrenos</div><div class="v">' +
      R.holes.length +
      '</div><div class="s">' +
      R.nCarg +
      ' cargados · ' +
      f0(R.perfM) +
      ' m perforados</div></div>' +
      '<div class="kpi"><div class="l">Explosivo por disparo</div><div class="v">' +
      f1(R.kg) +
      '<small>kg</small></div><div class="s">' +
      f1(R.kgRet.nom) +
      ' kg por retardo</div></div>' +
      '<div class="kpi"><div class="l">Costo por metro</div><div class="v">' +
      f0(R.costo.porM) +
      '<small>USD/m</small></div><div class="s">' +
      f2(R.costo.porT) +
      ' USD/t</div></div></div>';
    var cz = {};
    R.holes.forEach(function (x) {
      cz[x.t] = (cz[x.t] || 0) + 1;
    });
    h +=
      '<div class="grid6"><div><div class="l">Arranque (corte)</div><div class="v">' +
      (cz.arranque || 0) +
      '</div></div><div><div class="l">Destrozo</div><div class="v">' +
      (cz.destrozo || 0) +
      '</div></div><div><div class="l">Contorno</div><div class="v">' +
      (cz.contorno || 0) +
      '</div></div><div><div class="l">Zapateras</div><div class="v">' +
      (cz.zapatera || 0) +
      '</div></div>' +
      '<div><div class="l">Área de sección</div><div class="v">' +
      f2(R.A) +
      ' m²</div></div><div><div class="l">Carga lineal</div><div class="v">' +
      f2(R.q) +
      ' kg/m</div></div><div><div class="l">Avance máx. del corte</div><div class="v">' +
      f2(R.Lmax) +
      ' m</div></div><div><div class="l">Vibración estimada</div><div class="v">' +
      f0(R.ppv) +
      ' mm/s</div></div></div>';
    var vz = window.SVE && SVE.VIZ,
      vis = S.vista || (innerWidth >= 1500 ? '2d3d' : '2d'),
      fin = simFin();
    h +=
      '<div class="panel esqp"><div class="ph"><h3>Esquema de perforación · ' +
      f2(g.W) +
      '×' +
      f2(g.H) +
      ' m</h3><span class="r" style="display:flex;gap:8px;flex-wrap:wrap"><span class="seg" id="modos">' +
      [
        ['tipo', 'Tipo'],
        ['periodo', 'Tiempo'],
        ['carga', 'Carga'],
        ['dano', 'Daño'],
        ['frag', 'Frag.']
      ]
        .map(function (m) {
          return (
            '<button type="button" data-m="' +
            m[0] +
            '"' +
            (S.modo === m[0] ? ' class="on"' : '') +
            '>' +
            m[1] +
            '</button>'
          );
        })
        .join('') +
      '</span>' +
      (vz
        ? '<span class="seg" id="vistas">' +
          [
            ['2d', '2D'],
            ['3d', '3D'],
            ['2d3d', '2D + 3D']
          ]
            .map(function (v) {
              return (
                '<button type="button" data-vista="' +
                v[0] +
                '"' +
                (vis === v[0] ? ' class="on"' : '') +
                '>' +
                v[1] +
                '</button>'
              );
            })
            .join('') +
          '</span>'
        : '') +
      '<button class="btn g sm ico" type="button" data-a="full" aria-label="Pantalla completa" title="Pantalla completa (F)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button></span></div>' +
      '<div class="esq' +
      (vz && vis === '2d3d' ? ' dos' : '') +
      '">' +
      (vis !== '3d' ? '<div class="scheme" id="scheme">' + schemeInner(S.sim ? S.sim.t : null) + '</div>' : '') +
      (vz && vis !== '2d' ? '<div class="scheme s3d"><div class="cvslot" data-slot="cv3d"></div></div>' : '') +
      '</div><div class="legend" id="leg">' +
      legend() +
      '</div>' +
      '<div class="edt noprint" id="edt">' +
      htmlEdicion() +
      '</div>' +
      '<div class="player noprint"><button class="btn sm" type="button" data-a="sim">' +
      (S.sim && S.sim.run ? 'Pausa' : 'Simular disparo') +
      '</button><button class="btn g sm" type="button" data-a="simPrev" aria-label="Periodo anterior">◀ P</button><button class="btn g sm" type="button" data-a="simNext" aria-label="Periodo siguiente">P ▶</button><button class="btn g sm" type="button" data-a="simreset">Reiniciar</button>' +
      '<input type="range" id="simR" min="0" max="' +
      Math.round(fin) +
      '" step="1" value="' +
      (S.sim ? Math.round(S.sim.t) : 0) +
      '" aria-label="Instante del disparo" style="flex:1;min-width:140px"><span class="t" id="simT">' +
      (S.sim ? f0(S.sim.t) + ' ms' : '0 ms') +
      '</span>' +
      '<select id="simV" aria-label="Velocidad">' +
      [
        ['1', '×1'],
        ['0.25', 'Lento ×4'],
        ['0.1', 'Lento ×10']
      ]
        .map(function (o) {
          return (
            '<option value="' +
            o[0] +
            '"' +
            (String(S.simV || '0.25') === o[0] ? ' selected' : '') +
            '>' +
            o[1] +
            '</option>'
          );
        })
        .join('') +
      '</select>' +
      '</div>' +
      '<p class="mute" style="font-size:12.5px;margin:6px 0 0">Cada barreno destella al salir; la zona que rompe pasa a roca quebrada y los fragmentos salen hacia la cara libre. En 2D sin simular, arrastra el círculo amarillo para mover el corte' +
      (vis !== '2d' ? '; en 3D arrastra para girar' : '') +
      '.</p><div class="hinfo" id="hinfo">' +
      holeInfo() +
      '</div></div>' +
      panelMarcacion();
    if (vz)
      h +=
        '<div class="panel"><div class="ph"><h3>Detalle del arranque · corte a escala real</h3><span class="r seg">' +
        [
          [2, 'Arranque (S1–S2)'],
          [4, 'Corte completo']
        ]
          .map(function (o) {
            return (
              '<button type="button" data-cutv="' +
              o[0] +
              '"' +
              ((S.cutV || 2) === o[0] ? ' class="on"' : '') +
              '>' +
              o[1] +
              '</button>'
            );
          })
          .join('') +
        '</span></div><p class="mute" style="margin:0 0 8px;font-size:12.5px">' +
        esc(E.CORTES[D.corte.tipo] || '') +
        esc(textoDisposicion()) +
        '</p><div class="g2" style="align-items:start"><div class="scheme"><div class="cvslot" data-slot="cvCut"></div></div>' +
        '<dl class="grid2" style="margin:0">' +
        [
          ['Alivio', R.nAl + ' × Ø' + (D.corte.dAliv || 64) + ' mm'],
          ['Ø equivalente', f0(R.phiEq * 1000) + ' mm'],
          ['B1 · primera sección', f2(R.corte.B1 || 0) + ' m'],
          ['B2 · segunda sección', f2(R.corte.B2 || 0) + ' m'],
          ['Secciones del corte', String(R.corte.secciones || 0)],
          ['Avance máximo / diseño', f2(R.Lmax) + ' / ' + f2(g.L) + ' m']
        ]
          .map(function (x) {
            return (
              '<div><dt class="mute" style="font-size:12px">' +
              x[0] +
              '</dt><dd style="margin:0;font:600 16px var(--mono,monospace)">' +
              x[1] +
              '</dd></div>'
            );
          })
          .join('') +
        '</dl></div></div>';
    h +=
      '<div class="panel"><div class="ph"><h3>Alertas QA/QC</h3><small class="mute">Cada alerta indica qué ajustar</small></div><div class="alerts">' +
      R.alertas
        .slice()
        .sort(function (a, b) {
          var o = { error: 0, aviso: 1, ok: 2 };
          return o[a.nivel] - o[b.nivel];
        })
        .map(function (a) {
          return (
            '<div class="al"><span class="pill ' +
            a.nivel +
            '">' +
            (a.nivel === 'ok' ? 'OK' : a.nivel === 'aviso' ? 'AVISO' : 'REVISAR') +
            '</span><span>' +
            esc(a.txt) +
            '</span>' +
            (a.nivel !== 'ok' && a.acc ? '<small>→ ' + esc(a.acc) + '</small>' : '') +
            '</div>'
          );
        })
        .join('') +
      '</div></div>';
    h += estrPanel();
    h +=
      '<div class="panel"><div class="ph"><h3>Secuencia de salida</h3><small class="mute">' +
      f1(R.kgRet.nom) +
      ' kg por retardo (ventana 8 ms) · P95 ' +
      f1(R.kgRet.p95) +
      ' kg con dispersión</small></div><div class="tbl"><table><thead><tr><th>Periodo</th><th>Grupo</th><th class="n">Barrenos</th><th class="n">Salida</th><th class="n">kg</th></tr></thead><tbody>' +
      R.periodos
        .map(function (p) {
          return (
            '<tr><td><span class="pill" style="background:' +
            PCOL[(p.p - 1) % PCOL.length] +
            ';color:#111">' +
            esc(p.lbl || '#' + p.p) +
            '</span></td><td>' +
            esc(p.grupo) +
            '</td><td class="n">' +
            p.n +
            '</td><td class="n">' +
            f0(p.ms) +
            ' ms</td><td class="n">' +
            f1(p.kg) +
            '</td></tr>'
          );
        })
        .join('') +
      '<tr class="sum"><td>Total</td><td></td><td class="n">' +
      R.nCarg +
      '</td><td class="n">' +
      f0(R.periodos.length ? R.periodos[R.periodos.length - 1].ms : 0) +
      ' ms</td><td class="n">' +
      f1(R.kg) +
      '</td></tr></tbody></table></div><p class="note">Orden: corte → ayudas y destrozo desde el corte hacia afuera → tablas → hombros y corona → zapateras al final para levantar la pila.</p></div>';
    // análisis
    var dists = [5, 10, 20, 50, 100, 200, 500],
      v = D.vibr;
    h +=
      '<div class="g2"><div class="panel chart"><div class="ph"><h3>Vibración contra distancia</h3><span class="r pill ' +
      (R.ppv <= v.lim ? 'ok' : 'error') +
      '">' +
      f0(R.ppv) +
      ' mm/s a ' +
      f0(v.dist) +
      ' m</span></div>' +
      lineChart({
        title: 'Vibración contra distancia',
        xlog: true,
        ylog: true,
        xmin: 5,
        xmax: 500,
        ymin: 1,
        ymax: 2000,
        xt: [5, 10, 20, 50, 100, 200, 500],
        yt: [1, 10, 100, 1000],
        xl: 'distancia (m, escala log)',
        yl: 'PPV mm/s',
        series: [
          {
            c: 'var(--warm)',
            p: dists.map(function (x) {
              return [x, E.ppv(v.K, v.beta, x, R.kgRet.nom)];
            })
          },
          {
            c: 'var(--warm)',
            dash: 1,
            w: 1.5,
            p: dists.map(function (x) {
              return [x, E.ppv(v.K, v.beta, x, R.kgRet.p95)];
            })
          }
        ],
        hl: [{ y: v.lim, c: 'var(--bad)', t: 'límite ' + v.lim + ' mm/s' }],
        pts: [[v.dist, R.ppv]]
      }) +
      '<div class="grid6" style="margin-top:8px"><div><div class="l">Distancia que cumple</div><div class="v">' +
      f0(R.distMin) +
      ' m</div></div><div><div class="l">kg/retardo admisible</div><div class="v">' +
      f1(R.qAdm) +
      ' kg</div></div><div><div class="l">Distancia escalada</div><div class="v">' +
      f1(v.dist / Math.sqrt(R.kgRet.nom || 1)) +
      ' m/√kg</div></div></div>' +
      '<p class="note">PPV = K·(D/√Q)<sup>−β</sup> con K ' +
      f0(v.K) +
      ' y β ' +
      f2(v.beta) +
      (D.vibr.calibrado
        ? ' calibrados con ' + esc(D.vibr.calibrado) + ' lecturas de esta mina.'
        : ' genéricos: calíbralos con lecturas de sismógrafo en la pestaña Real.') +
      ' Límite usado: ' +
      fL(v.lim) +
      ' mm/s, ' +
      esc(ppvFuente(v)) +
      '. <a href="../normas/">Ver fuentes</a></p></div>';
    h +=
      '<div class="panel chart"><div class="ph"><h3>Fragmentación estimada</h3><span class="r pill ' +
      (R.frag.bolones <= 5 ? 'ok' : 'aviso') +
      '">P80 ' +
      f1(R.frag.P80) +
      ' cm</span></div>' +
      lineChart({
        title: 'Curva granulométrica',
        xlog: true,
        xmin: 1,
        xmax: 100,
        ymin: 0,
        ymax: 100,
        xt: [1, 2, 5, 10, 20, 50, 100],
        yt: [0, 20, 40, 60, 80, 100],
        xl: 'tamaño (cm, escala log)',
        yl: '% pasante',
        series: [
          {
            c: 'var(--accent)',
            p: (function () {
              var a = [];
              for (var x = 1; x <= 100; x *= 1.2)
                a.push([x, 100 * (1 - Math.exp(-0.693 * Math.pow(x / R.frag.X50, R.frag.n)))]);
              return a;
            })()
          }
        ],
        hl: [{ y: 80, c: 'var(--mute)', t: 'P80' }]
      }) +
      '<div class="grid6" style="margin-top:8px"><div><div class="l">P50</div><div class="v">' +
      f1(R.frag.X50) +
      ' cm</div></div><div><div class="l">Bolones > 50 cm</div><div class="v">' +
      f1(R.frag.bolones) +
      ' %</div></div><div><div class="l">Uniformidad n</div><div class="v">' +
      f2(R.frag.n) +
      '</div></div></div>' +
      '<p class="note">Kuz-Ram (Cunningham). Estimación de escritorio para comparar diseños; se calibra con fotos de la pila.</p></div></div>';
    var zs = Object.keys(R.zonas)
      .map(function (k) {
        return [k, R.zonas[k]];
      })
      .sort(function (a, b) {
        return b[1].kg - a[1].kg;
      });
    h +=
      '<div class="panel"><div class="ph"><h3>Daño y sobreexcavación</h3><span class="r pill ' +
      (R.dano.sobre <= 0.15 ? 'ok' : 'aviso') +
      '">' +
      f2(R.dano.sobre) +
      ' m</span></div><div class="grid6"><div><div class="l">Sobreexc. media</div><div class="v">' +
      f2(R.dano.sobre) +
      ' m</div></div><div><div class="l">Sobreexc. máxima</div><div class="v">' +
      f2(R.dano.sobreMax) +
      ' m</div></div><div><div class="l">Sobreexc. esperable</div><div class="v">' +
      f1(R.dano.obPct) +
      ' %</div></div><div><div class="l">Volumen extra</div><div class="v">' +
      f2(R.dano.vol) +
      ' m³</div></div><div><div class="l">Umbral daño / rotura</div><div class="v">' +
      f0(R.dano.umbral) +
      ' / ' +
      f0(R.dano.rotura) +
      '</div></div><div><div class="l">Profundidad de daño</div><div class="v">' +
      f2(R.dano.rDano) +
      ' m</div></div></div><p class="note">Holmberg–Persson con la carga real del contorno (' +
      esc(D.malla.contornoPct) +
      ' %). ' +
      (R.ppvc
        ? 'Umbral = PPVc = σt·Vp/E = ' +
          f1(R.ppvc.st) +
          '·' +
          f0(R.ppvc.vp) +
          ' / ' +
          f1(R.ppvc.ei) +
          ' = ' +
          f0(R.ppvc.ppvc) +
          ' mm/s' +
          (R.ppvc.stEst || R.ppvc.eiEst ? ' (σt o E estimados)' : '') +
          '; sobreexcavación donde la PPV supera 3·PPVc (caída de material: 2–3,5×PPVc, Singh).'
        : 'Rotura a 3× el umbral de daño para RMR ' +
          esc(D.roca.rmr) +
          '. Ingresa Q de Barton en el paso 2 para usar la velocidad crítica PPVc.') +
      ' Sobreexcavación esperable ' +
      f1(R.dano.obPct) +
      ' % del área: ' +
      f1(R.dano.obRealcePct) +
      ' % es el realce del contorno (' +
      f2(R.dano.realce) +
      ' m al fondo = 0,10 + 0,03·L, Holmberg) y el resto el daño de la voladura. Calibra con el CMS de tus disparos.</p>' +
      (R.ppvc
        ? '<div class="tbl" style="margin-top:8px"><table><thead><tr><th>Zona (McKenzie)</th><th class="n">PPV</th><th class="n">mm/s</th></tr></thead><tbody>' +
          R.ppvc.zonas
            .map(function (z) {
              return (
                '<tr><td>' +
                esc(z.n) +
                '</td><td class="n">' +
                (z.f === 0.25 ? '¼' : z.f) +
                '·PPVc</td><td class="n">' +
                f0(z.v) +
                '</td></tr>'
              );
            })
            .join('') +
          '</tbody></table></div>'
        : '') +
      panelMapa() +
      '</div>' +
      '<div class="panel"><div class="ph"><h3>Energía por zona</h3></div>' +
      zs
        .map(function (z) {
          var pc = (z[1].kg / R.kg) * 100;
          return (
            '<div style="display:grid;grid-template-columns:110px 1fr 120px;gap:8px;align-items:center;margin:5px 0;font-size:13px"><span>' +
            esc(z[0]) +
            '</span><span class="bar"><i style="width:' +
            pc.toFixed(1) +
            '%"></i></span><span class="mono" style="text-align:right">' +
            f1(z[1].kg) +
            ' kg · ' +
            f0(pc) +
            ' %</span></div>'
          );
        })
        .join('') +
      '<div class="grid6" style="margin-top:10px"><div><div class="l">Volumen suelto</div><div class="v">' +
      f0(R.rezaga.suelto) +
      ' m³</div></div><div><div class="l">Cucharones de 6 t</div><div class="v">' +
      R.rezaga.cuch +
      '</div></div><div><div class="l">Energía</div><div class="v">' +
      f0(R.energia) +
      ' MJ</div></div></div></div>';
    h += panelTaladros() + '<div id="pRec"></div>' + panelInic() + panelModelo() + panelZonas() + panelVariantes();
    /* un solo panel de trazabilidad: paso a paso, fórmulas con su fuente y revisión contra la literatura */
    h +=
      '<div class="panel calcBox"><div class="ph"><h3>Cómo se calculó</h3><small class="mute">paso a paso, fuentes y revisión contra la literatura</small></div><details open><summary>Paso a paso</summary><div style="font-size:13px;display:grid;gap:5px;margin-top:6px">' +
      '<div>Sección ' +
      (g.forma === 'rect' ? 'rectangular' : 'en herradura') +
      ' de ' +
      f2(g.W) +
      ' × ' +
      f2(g.H) +
      ' m → área ' +
      f2(R.A) +
      ' m². Avance ' +
      f2(g.L) +
      ' m × ' +
      g.eff +
      ' % = ' +
      f2(R.av) +
      ' m → ' +
      f1(R.vol) +
      ' m³ × ' +
      f2(D.roca.dens) +
      ' t/m³ = ' +
      f0(R.ton) +
      ' t.</div>' +
      '<div>Carga lineal q = π/4·(Ø·acopl.)²·ρ = π/4·(' +
      esc(D.malla.d) +
      ' mm·' +
      R.d.malla.acopl +
      ')²·' +
      f2(R.prod.rho) +
      ' = ' +
      f2(R.q) +
      ' kg/m.</div>' +
      '<div>Corte: Ø equivalente de alivio = √n·Ø = ' +
      f0(R.phiEq * 1000) +
      ' mm → avance máximo 0,15 + 34,1·Ø − 39,4·Ø² = ' +
      f2(R.Lmax) +
      ' m (Holmberg).</div>' +
      (R.corte && R.corte.secs && R.corte.secs.length > 1
        ? '<div>Cuele Holmberg: sección 1 a 1,5·Ø del centro = ' +
          f2(R.corte.secs[0].dist) +
          ' m; siguientes B = 0,088·√(W·q·s / (d·c)) − error de perforación, girando 45° hasta que el lado supere √L = ' +
          f2(Math.sqrt(D.geom.L)) +
          ' m → ' +
          R.corte.secs
            .map(function (sc) {
              return 'S' + sc.n + ' B ' + f2(sc.B) + ' / lado ' + f2(sc.W);
            })
            .join(' · ') +
          ' m. Los barrenos del cuele que caen sobre zapateras o contorno se omiten.</div>'
        : '') +
      '<div>Burden sugerido (Holmberg para túneles, base Langefors): B<sub>máx</sub> = 0,9·√(q·s / (c̄·f·E/B)) = 0,9·√(' +
      f2(R.q) +
      '·' +
      f2(R.prod.rws / 100) +
      ' / (' +
      f2(R.cbar) +
      '·' +
      f2(R.f) +
      '·' +
      f2(D.malla.E / D.malla.B) +
      ')) = ' +
      f2(R.Bmax) +
      ' m; menos el error de perforación 0,05 + 0,03·L = ' +
      f2(R.errP) +
      ' m → <b>' +
      f2(R.Bsug) +
      ' m</b>. ' +
      esc(R.cR ? R.cR.txt : '') +
      ' → c̄ = ' +
      f2(R.cbar) +
      '.</div>' +
      '<div>Factor de carga objetivo (14/A + 0,8)·Kr² = ' +
      f2(R.fcObj) +
      ' kg/m³; diseño ' +
      f1(R.kg) +
      ' kg / ' +
      f1(R.vol) +
      ' m³ = ' +
      f2(R.fc) +
      ' kg/m³.</div>' +
      '<div>Supuestos que debes calibrar: constantes de vibración, umbral de daño, factor de roca de Kuz-Ram y precios. Todo lo demás sale de tu captura.</div></div></details>' +
      '<details><summary>Fórmulas, fuentes y validez</summary>' +
      panelFormulas() +
      '</details><details><summary>Revisión contra la literatura y tu estándar</summary>' +
      panelRevision() +
      '</details></div>';
    $('#t-diseno').innerHTML = h;
    bindScheme();
    panelRecUpd();
    vizDraw(S.sim ? S.sim.t : null);
  }
  /* «, alivios en rombo; cada cargado de la primera sección a 0,16 m de su alivio (1,6 Ø)» */
  function textoDisposicion() {
    if (!R.corte.disp) return '';
    var alivios = R.holes.filter(function (h) {
        return h.t === 'alivio';
      }),
      d = R.holes
        .filter(function (h) {
          return h.t === 'arranque' && h.sec === 1;
        })
        .map(function (h) {
          return SVE.ARR.masCercano(h, alivios);
        }),
      D2 = (+D.corte.dAliv || 64) / 1000;
    if (!alivios.length || !d.length) return '';
    var min = Math.min.apply(null, d),
      max = Math.max.apply(null, d);
    return (
      ' · disposición ' +
      SVE.ARR.DISPOSICIONES[R.corte.disp].nombre.toLowerCase() +
      '. Del cargado de la primera sección a su alivio: ' +
      f2(min) +
      (max - min > 0.005 ? ' a ' + f2(max) : '') +
      ' m (' +
      f1(min / D2) +
      (max - min > 0.005 ? ' a ' + f1(max / D2) : '') +
      ' Ø), de centro a centro.'
    );
  }
  function holeInfo() {
    if (S.sel == null || !R.holes[S.sel]) return 'Toca un barreno para ver sus datos.';
    var h = R.holes[S.sel];
    return esc(
      h.id +
        ' · ' +
        h.g +
        (h.p ? ' · ' + E.numLbl(R.serie, h.p) + ' (' + f0(h.ms) + ' ms)' : '') +
        ' · x ' +
        f2(h.x) +
        ' y ' +
        f2(h.y) +
        ' m' +
        (h.kg ? ' · ' + f2(h.kg) + ' kg · columna ' + f2(h.col) + ' m' : ' · vacío') +
        (h.libre === false ? ' · SIN CARA LIBRE' : '')
    );
  }
  function bindScheme() {
    var svg = $('#svgS');
    if (!svg) return;
    var drag = false;
    function toM(ev) {
      var pt = svg.createSVGPoint();
      var e = ev.touches ? ev.touches[0] : ev;
      pt.x = e.clientX;
      pt.y = e.clientY;
      var p = pt.matrixTransform(svg.getScreenCTM().inverse());
      var g = R.d.geom,
        pad = 0.6;
      return { x: p.x / 100 - g.W / 2 - pad, y: g.H + pad - p.y / 100 };
    }
    if (S.edit) return bindEdicion(svg, toM);
    svg.addEventListener('pointerdown', function (ev) {
      if (ev.target.id === 'cutH') {
        drag = true;
        svg.setPointerCapture(ev.pointerId);
        ev.preventDefault();
        return;
      }
      var g = ev.target.closest('[data-h]');
      if (g) {
        S.sel = +g.dataset.h;
        $('#hinfo').textContent = holeInfo();
        redrawScheme();
      }
    });
    svg.addEventListener('pointermove', function (ev) {
      if (!drag) return;
      var m = toM(ev);
      D.corte.dx = Math.round(m.x * 20) / 20;
      D.corte.y = Math.round(Math.max(0.4, Math.min(R.d.geom.H - 0.4, m.y)) * 20) / 20;
      calc();
      redrawScheme();
    });
    svg.addEventListener('pointerup', function () {
      if (drag) {
        drag = false;
        changed(true);
      }
    });
  }
  function redrawScheme() {
    var el = $('#scheme');
    if (el) {
      el.innerHTML = scheme(S.sim ? S.sim.t : null);
      $('#leg').innerHTML = legend();
      bindScheme();
    }
  }

  /* ---------- taladros a mano: agregar, mover y quitar sobre el esquema ----------
   S.edit = { uso: 'mover' | 'agregar' | 'quitar', tipo } mientras se edita. El cambio se guarda en D.edicion (engine-edicion.js)
   y el motor recalcula secuencia, cargas, costos, hoja y coordenadas con la malla que quedó. */
  var USOS_EDICION = [
      ['mover', 'Mover', 'Arrastra un taladro, o tócalo y escribe su posición.'],
      ['agregar', 'Agregar', 'Toca el punto donde va el taladro nuevo.'],
      ['quitar', 'Quitar', 'Toca el taladro que quieres retirar.']
    ],
    REJILLA = { destrozo: 0.05, contorno: 0.05, zapatera: 0.05, arranque: 0.01, alivio: 0.01 };
  function centroCorte() {
    return { x: R.cx, y: R.cy };
  }
  function aRejilla(m, tipo) {
    var paso = REJILLA[tipo] || 0.05;
    return { x: Math.round(m.x / paso) * paso, y: Math.round(m.y / paso) * paso };
  }
  /* el historial es de este diseño: al abrir otro empieza de nuevo */
  function historial() {
    if (S.histDe !== D) {
      S.histDe = D;
      S.hist = [];
    }
    return S.hist;
  }
  function guardarPaso() {
    var h = historial();
    h.push(JSON.stringify(D.edicion || null));
    if (h.length > 50) h.shift();
  }
  function cambiarEdicion(nueva) {
    guardarPaso();
    D.edicion = nueva && SVE.EDI.hay(nueva) ? nueva : null;
    changed();
  }
  function agregarTaladro(m) {
    var tipo = S.edit.tipo,
      p = aRejilla(m, tipo);
    if (!E.dentro(R.d.geom, p.x, p.y, 0.05)) return toast('Ese punto queda fuera de la sección');
    var choca = SVE.EDI.masCercano(p, R.holes, 0.05);
    if (choca) return toast('Ahí ya está el taladro ' + choca.id);
    cambiarEdicion(SVE.EDI.agregar(D.edicion, tipo, p.x, p.y, centroCorte()));
  }
  function quitarTaladro(h) {
    S.sel = null;
    cambiarEdicion(SVE.EDI.quitar(D.edicion, h, centroCorte()));
  }
  function moverTaladro(h, p, tipo) {
    if (!E.dentro(R.d.geom, p.x, p.y, 0.05)) {
      toast('Ese punto queda fuera de la sección');
      redrawScheme();
      return;
    }
    S.selEn = { x: p.x, y: p.y };
    cambiarEdicion(SVE.EDI.mover(D.edicion, h, p.x, p.y, centroCorte(), tipo));
  }
  /* los números de taladro cambian al recalcular: el elegido se busca por su posición nueva */
  function seguirSeleccion() {
    if (!S.selEn) return;
    var h = SVE.EDI.masCercano(S.selEn, R.holes, 0.02);
    S.sel = h ? R.holes.indexOf(h) : null;
    S.selEn = null;
  }
  function marcasEdicion(sx, sy, r) {
    var quitados = (R.edicion && R.edicion.quitados) || [],
      a = r * 0.8;
    return (
      '<g stroke="#ffd36b" stroke-width="2" fill="none">' +
      quitados
        .map(function (h) {
          var x = sx(h.x),
            y = sy(h.y);
          return (
            '<path opacity=".6" d="M' +
            [x - a, y - a] +
            'L' +
            [x + a, y + a] +
            'M' +
            [x - a, y + a] +
            'L' +
            [x + a, y - a] +
            '"/>'
          );
        })
        .join('') +
      R.holes
        .filter(function (h) {
          return h.manual;
        })
        .map(function (h) {
          return '<circle cx="' + sx(h.x) + '" cy="' + sy(h.y) + '" r="' + r * 1.7 + '"/>';
        })
        .join('') +
      (S.sel != null && R.holes[S.sel]
        ? '<circle stroke="#fff" stroke-dasharray="5 4" cx="' +
          sx(R.holes[S.sel].x) +
          '" cy="' +
          sy(R.holes[S.sel].y) +
          '" r="' +
          r * 2.1 +
          '"/>'
        : '') +
      '</g>'
    );
  }
  function bindEdicion(svg, toM) {
    /* en pantallas chicas un taladro mide 3 o 4 píxeles: vale el más cercano a la yema del dedo */
    function tocado(m) {
      var ancho = svg.getBoundingClientRect().width || 1;
      return SVE.EDI.masCercano(m, R.holes, Math.max(0.1, (16 * (R.d.geom.W + 1.2)) / ancho));
    }
    svg.style.touchAction = S.edit.uso === 'mover' ? 'none' : 'pan-y';
    svg.style.cursor = S.edit.uso === 'mover' ? 'grab' : 'crosshair';
    if (S.edit.uso !== 'mover') {
      svg.addEventListener('click', function (ev) {
        var m = toM(ev);
        if (S.edit.uso === 'agregar') return agregarTaladro(m);
        var h = tocado(m);
        if (h) quitarTaladro(h);
      });
      return;
    }
    var h = null,
      grupo = null,
      desde = null,
      hasta = null;
    svg.addEventListener('pointerdown', function (ev) {
      desde = toM(ev);
      hasta = null;
      h = tocado(desde);
      S.sel = h ? R.holes.indexOf(h) : null;
      pintarEdicion();
      if (!h) return;
      grupo = svg.querySelector('[data-h="' + S.sel + '"]');
      svg.setPointerCapture(ev.pointerId);
      ev.preventDefault();
    });
    svg.addEventListener('pointermove', function (ev) {
      if (!h) return;
      var m = toM(ev),
        p = aRejilla({ x: h.x + m.x - desde.x, y: h.y + m.y - desde.y }, h.t);
      if (!hasta && Math.hypot(m.x - desde.x, m.y - desde.y) < 0.03) return;
      hasta = p;
      grupo.setAttribute('transform', 'translate(' + (p.x - h.x) * 100 + ' ' + (h.y - p.y) * 100 + ')');
      $('#hinfo').textContent = h.id + ' · x ' + f2(p.x) + ' y ' + f2(p.y) + ' m';
    });
    svg.addEventListener('pointerup', function () {
      var t = h;
      h = null;
      if (!t) return;
      if (hasta) moverTaladro(t, hasta);
      else redrawScheme();
    });
    svg.addEventListener('pointercancel', function () {
      h = null;
      redrawScheme();
    });
  }
  function resumenEdicion() {
    var n = SVE.EDI.cuenta(D.edicion),
      partes = [
        [n.agregados, 'agregado'],
        [n.movidos, 'movido'],
        [n.retirados, 'retirado']
      ].filter(function (p) {
        return p[0] > 0;
      });
    return partes
      .map(function (p) {
        return p[0] + ' ' + p[1] + (p[0] > 1 ? 's' : '');
      })
      .join(', ');
  }
  /* la misma malla sin los cambios, para ver qué se ganó o se perdió */
  function comparaEdicion() {
    var base = E.disenar(sanear(Object.assign({}, D, { edicion: null })), S.cat);
    return [
      ['Taladros', base.holes.length, R.holes.length, f0, ''],
      ['Explosivo', base.kg, R.kg, f1, ' kg'],
      ['Factor de carga', base.fc, R.fc, f2, ' kg/m³'],
      ['Costo', base.costo.porM, R.costo.porM, f0, ' USD/m']
    ]
      .map(function (c) {
        return '<span>' + c[0] + ' <b>' + c[3](c[1]) + ' → ' + c[3](c[2]) + '</b>' + c[4] + '</span>';
      })
      .join('');
  }
  function htmlSeleccion() {
    var h = S.sel != null && R.holes[S.sel];
    if (!h || S.edit.uso !== 'mover') return '';
    return (
      '<div class="edsel"><b>' +
      esc(h.id) +
      '</b><label>x <input type="number" step="0.01" data-ed="x" value="' +
      Math.round(h.x * 100) / 100 +
      '"> m</label><label>y <input type="number" step="0.01" data-ed="y" value="' +
      Math.round(h.y * 100) / 100 +
      '"> m</label>' +
      (SVE.EDI.TIPOS[h.t] ? '<label>Tipo ' + selectorTipo('data-ed="tipo"', h.t) + '</label>' : '') +
      '<button class="btn g sm" type="button" data-a="edQuitar">Quitar</button></div>'
    );
  }
  function selectorTipo(atributo, actual) {
    return (
      '<select ' +
      atributo +
      '>' +
      Object.keys(SVE.EDI.TIPOS)
        .map(function (k) {
          return '<option value="' + k + '"' + (k === actual ? ' selected' : '') + '>' + SVE.EDI.TIPOS[k] + '</option>';
        })
        .join('') +
      '</select>'
    );
  }
  function htmlEdicion() {
    var hay = SVE.EDI.hay(D.edicion),
      volver = hay
        ? '<button class="btn g sm" type="button" data-a="edVolver">Volver a la malla calculada</button>'
        : '';
    if (!S.edit)
      return (
        '<div class="edf"><button class="btn sm" type="button" data-a="edAbrir">Editar taladros</button>' +
        (hay ? '<span>Malla ajustada a mano: ' + esc(resumenEdicion()) + '.</span>' + volver : '') +
        '</div>'
      );
    var uso = USOS_EDICION.filter(function (u) {
      return u[0] === S.edit.uso;
    })[0];
    return (
      '<div class="edf"><span class="seg" role="group" aria-label="Edición de taladros">' +
      USOS_EDICION.map(function (u) {
        return (
          '<button type="button" data-a="edUso" data-uso="' +
          u[0] +
          '" aria-pressed="' +
          (u === uso) +
          '"' +
          (u === uso ? ' class="on"' : '') +
          '>' +
          u[1] +
          '</button>'
        );
      }).join('') +
      '</span>' +
      (S.edit.uso === 'agregar' ? '<label>Tipo ' + selectorTipo('data-ed="nuevo"', S.edit.tipo) + '</label>' : '') +
      '<button class="btn g sm" type="button" data-a="edDeshacer"' +
      (historial().length ? '' : ' disabled') +
      '>Deshacer</button>' +
      volver +
      '<button class="btn sm" type="button" data-a="edCerrar">Listo</button></div>' +
      '<p class="edn">' +
      uso[2] +
      '</p>' +
      htmlSeleccion() +
      (hay ? '<div class="edc"><span>' + esc(resumenEdicion()) + '</span>' + comparaEdicion() + '</div>' : '')
    );
  }
  function pintarEdicion() {
    var el = $('#edt');
    if (el) el.innerHTML = htmlEdicion();
    $('#hinfo').textContent = holeInfo();
  }
  function accionEdicion(act, boton) {
    if (act === 'edAbrir') {
      stopSim();
      S.sim = null;
      S.sel = null;
      S.edit = { uso: 'mover', tipo: 'destrozo' };
      if (S.modo === 'frag' || S.modo === 'dano' || S.modo === 'carga') S.modo = 'tipo';
      if (S.vista === '3d') S.vista = '2d';
      vDiseno();
    } else if (act === 'edCerrar') {
      S.edit = null;
      vDiseno();
    } else if (act === 'edUso') {
      S.edit.uso = boton.dataset.uso;
      S.sel = null;
      pintarEdicion();
      redrawScheme();
    } else if (act === 'edQuitar') {
      if (S.sel != null && R.holes[S.sel]) quitarTaladro(R.holes[S.sel]);
    } else if (act === 'edDeshacer') {
      var h = historial();
      if (!h.length) return true;
      D.edicion = JSON.parse(h.pop());
      S.sel = null;
      changed();
    } else if (act === 'edVolver') {
      S.sel = null;
      cambiarEdicion(null);
      toast('Malla calculada. Con Deshacer recuperas tus cambios');
    } else return false;
    return true;
  }
  document.addEventListener('change', function (e) {
    var campo = e.target.dataset && e.target.dataset.ed;
    if (!campo || !S.edit) return;
    if (campo === 'nuevo') {
      S.edit.tipo = e.target.value;
      return;
    }
    var h = R.holes[S.sel];
    if (!h) return;
    if (campo === 'tipo') return moverTaladro(h, { x: h.x, y: h.y }, e.target.value);
    var v = parseFloat(e.target.value);
    if (!isFinite(v)) return pintarEdicion();
    moverTaladro(h, { x: campo === 'x' ? v : h.x, y: campo === 'y' ? v : h.y });
  });
  document.addEventListener('keydown', function (e) {
    if (!S.edit || LHm() || S.sel == null || !R.holes[S.sel] || S.tab !== 'diseno') return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    var h = R.holes[S.sel],
      pasos = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] },
      d = pasos[e.key];
    if (e.key === 'Delete' || e.key === 'Backspace') quitarTaladro(h);
    else if (d) {
      var k = REJILLA[h.t] || 0.05;
      moverTaladro(h, { x: h.x + d[0] * k, y: h.y + d[1] * k });
    } else return;
    e.preventDefault();
  });

  function vCarga() {
    var c = R.costo,
      P = E.planCarga(R);
    var grp = null,
      h =
        '<div class="kpis"><div class="kpi a"><div class="l">Costo del disparo</div><div class="v">' +
        f0(c.total) +
        '<small>USD</small></div><div class="s">explosivo ' +
        f0((c.items[0][5] / c.total) * 100) +
        ' % · perforación ' +
        f0(((c.items[4][5] + c.items[5][5]) / c.total) * 100) +
        ' %</div></div>' +
        '<div class="kpi b"><div class="l">Costo por tonelada</div><div class="v">' +
        f2(c.porT) +
        '<small>USD/t</small></div><div class="s">' +
        f2(c.porM3) +
        ' USD/m³</div></div><div class="kpi"><div class="l">Costo por metro de avance</div><div class="v">' +
        f0(c.porM) +
        '<small>USD/m</small></div><div class="s">avance ' +
        f2(R.av) +
        ' m</div></div>' +
        '<div class="kpi"><div class="l">Explosivo del disparo</div><div class="v">' +
        f1(R.kg) +
        '<small>kg</small></div><div class="s">' +
        (P.totCart ? P.totCart + ' cartuchos · ' : '') +
        P.cajas +
        ' cajas de 25 kg</div></div></div>';
    h +=
      '<div class="panel"><div class="ph"><h3>Desglose de costos</h3><small class="mute">precios editables: se guardan con el diseño</small></div><div class="tbl"><table><thead><tr><th>Concepto</th><th class="n">Cantidad</th><th class="n">Precio</th><th class="n">Subtotal USD</th><th>Participación</th></tr></thead><tbody>' +
      c.items
        .map(function (i, ix) {
          var row = '';
          if (i[0] !== grp) {
            grp = i[0];
            row += '<tr class="grp"><td colspan="5">' + esc(grp) + '</td></tr>';
          }
          var key = ['__exp', 'det', 'booster', 'linea', 'perf', 'rima', 'manoHH'][ix];
          return (
            row +
            '<tr><td>' +
            esc(i[1]) +
            '</td><td class="n">' +
            f1(i[2]) +
            ' ' +
            esc(i[3]) +
            '</td><td class="n"><input type="number" step="0.05" min="0" data-cost="' +
            key +
            '" value="' +
            f2(i[4]).replace(',', '.') +
            '"></td><td class="n">' +
            f2(i[5]) +
            '</td><td><span class="bar" style="display:block;width:120px"><i style="width:' +
            (c.total ? (i[5] / c.total) * 100 : 0).toFixed(1) +
            '%"></i></span></td></tr>'
          );
        })
        .join('') +
      '<tr class="sum"><td>Total del disparo</td><td></td><td></td><td class="n">' +
      f2(c.total) +
      '</td><td></td></tr></tbody></table></div></div>';
    var sens = E.sensibilidad(D, S.cat),
      okS = sens.filter(function (s) {
        return s.ok;
      }),
      mn = okS.reduce(function (m, s) {
        return !m || s.usdT < m.usdT ? s : m;
      }, null);
    h +=
      '<div class="g2"><div class="panel chart"><div class="ph"><h3>Sensibilidad: costo contra burden</h3><small class="mute">±30 % con E/B constante</small></div>' +
      lineChart({
        title: 'Costo contra burden',
        xmin: sens[0].B,
        xmax: sens[sens.length - 1].B,
        ymin: 0,
        ymax: Math.ceil(
          Math.max.apply(
            null,
            sens.map(function (s) {
              return s.usdT;
            })
          ) * 1.15
        ),
        xt: sens.map(function (s) {
          return +s.B.toFixed(2);
        }),
        yt: [0, 2, 4, 6, 8, 10, 12, 15, 20].filter(function (y) {
          return (
            y <=
            Math.ceil(
              Math.max.apply(
                null,
                sens.map(function (s) {
                  return s.usdT;
                })
              ) * 1.15
            )
          );
        }),
        xl: 'burden (m)',
        yl: 'USD/t',
        series: [
          {
            c: 'var(--accent)',
            p: sens.map(function (s) {
              return [s.B, s.usdT];
            })
          }
        ],
        pts: sens
          .map(function (s) {
            return [s.B, s.usdT, s.ok ? 'var(--ok)' : 'var(--bad)', 4];
          })
          .concat([[D.malla.B, R.costo.porT, 'var(--warm)', 7]])
      }) +
      '<p class="note">Verde: factor de carga dentro del objetivo. ' +
      (mn
        ? 'Mínimo dentro del objetivo: <b>' +
          f2(mn.usdT) +
          ' USD/t con burden ' +
          f2(mn.B) +
          ' m</b> (' +
          (mn.usdT < R.costo.porT
            ? 'ahorra ' + f0((R.costo.porT - mn.usdT) * R.ton) + ' USD por disparo'
            : 'el actual ya es el mínimo') +
          ').'
        : '') +
      ' No incluye rezagado ni voladura secundaria.</p></div>';
    var cmp = E.comparar(D, S.cat);
    h +=
      '<div class="panel"><div class="ph"><h3>Comparativo de explosivos · misma malla</h3></div><div class="tbl"><table><thead><tr><th>Explosivo</th><th class="n">kg</th><th class="n">kg/m³</th><th class="n">Burden sug.</th><th class="n">USD/t</th><th class="n">vs. actual</th><th></th></tr></thead><tbody>' +
      cmp
        .map(function (x) {
          var act = x.p.id === D.exp.id;
          return (
            '<tr><td>' +
            esc(x.p.nombre) +
            (x.apto ? '' : ' <span class="pill error">no apto con agua</span>') +
            '</td><td class="n">' +
            f1(x.kg) +
            '</td><td class="n">' +
            f2(x.fc) +
            '</td><td class="n">' +
            f2(x.Bsug) +
            ' m</td><td class="n">' +
            f2(x.usdT) +
            '</td><td class="n">' +
            (act ? 'actual' : (x.total - R.costo.total > 0 ? '+' : '') + f0(x.total - R.costo.total) + ' USD') +
            '</td><td>' +
            (act || !x.apto
              ? ''
              : '<button class="btn g sm" data-a="usarExp" data-id="' + esc(x.p.id) + '">Usar</button>') +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div><p class="note">Un explosivo más energético admite más burden: si cambias, ajusta la malla antes de comparar el costo final.</p></div></div>';
    h +=
      '<div class="panel"><div class="ph"><h3>Plan de carga · hoja de campo</h3><small class="mute">q = ' +
      f2(R.q) +
      ' kg/m' +
      (P.cartKg
        ? ' · cartucho ' + R.prod.cart[0] + '"×' + R.prod.cart[1] + '" = ' + f2(P.cartKg) + ' kg'
        : ' · a granel') +
      '</small><button class="r btn g sm" data-a="imprimir">Imprimir hoja</button></div><div class="tbl"><table><thead><tr><th>Grupo</th><th class="n">N°</th><th class="n">Columna m</th><th class="n">' +
      (P.cartKg ? 'Cartuchos/barreno' : 'kg/barreno') +
      '</th><th class="n">kg/barreno</th><th class="n">kg total</th><th>Periodos</th></tr></thead><tbody>' +
      P.filas
        .map(function (f) {
          return (
            '<tr><td>' +
            esc(f.g) +
            '</td><td class="n">' +
            f.n +
            '</td><td class="n">' +
            (f.kgB ? f2(f.col) : '—') +
            '</td><td class="n">' +
            (f.kgB ? (P.cartKg ? f.cart : f2(f.kgB)) : 'vacío') +
            '</td><td class="n">' +
            f2(f.kgB) +
            '</td><td class="n">' +
            f1(f.kg) +
            '</td><td>' +
            esc(f.per) +
            '</td></tr>'
          );
        })
        .join('') +
      '<tr class="sum"><td>Total</td><td class="n">' +
      R.holes.length +
      '</td><td></td><td class="n">' +
      (P.totCart || '') +
      '</td><td></td><td class="n">' +
      f1(R.kg) +
      '</td><td></td></tr></tbody></table></div>' +
      (P.cartKg && Math.abs(P.kgCart - R.kg) / R.kg > 0.08
        ? '<p class="note" style="color:var(--warn)">Ojo: ' +
          P.totCart +
          ' cartuchos suman ' +
          f1(P.kgCart) +
          ' kg contra ' +
          f1(R.kg) +
          ' kg del diseño. Ajusta el acoplamiento (paso 3) para que costo y factor de carga reflejen lo que realmente se carga.</p>'
        : '') +
      '</div>';
    h +=
      '<div class="panel" id="vale"><div class="ph"><h3>Vale de salida del polvorín</h3><span class="mute" style="font-size:12.5px">' +
      esc(D.nombre || 'Diseño sin nombre') +
      ' · ' +
      new Date().toLocaleDateString('es-EC') +
      '</span></div><div class="tbl"><table><thead><tr><th>Material</th><th>Descripción</th><th class="n">Cantidad</th><th>Presentación</th></tr></thead><tbody>' +
      '<tr><td>Explosivo</td><td>' +
      esc(R.prod.nombre) +
      '</td><td class="n">' +
      f1(P.cartKg ? P.kgCart : R.kg) +
      ' kg</td><td>' +
      (P.totCart ? P.totCart + ' cartuchos · ' : '') +
      P.cajas +
      ' caja(s) de 25 kg</td></tr>' +
      (D.costos.booster
        ? '<tr><td>Iniciación</td><td>Booster / cebo</td><td class="n">' + R.nCarg + ' u</td><td></td></tr>'
        : '') +
      P.dets
        .map(function (x) {
          return (
            '<tr><td>Iniciación</td><td>Detonador ' +
            esc(x.lbl || 'N° ' + x.p) +
            ' · ' +
            f0(x.ms) +
            ' ms</td><td class="n">' +
            x.n +
            ' u</td><td>manguera ' +
            f1(x.mang) +
            ' m</td></tr>'
          );
        })
        .join('') +
      '<tr><td>Iniciación</td><td>Línea de inicio (mecha de seguridad, fulminante, cordón o conectores)</td><td class="n">1 juego</td><td></td></tr></tbody></table></div><p class="note">' +
      R.nCarg +
      ' detonadores para ' +
      R.nCarg +
      ' barrenos cargados. Manguera = barreno + 1 m, al largo comercial. Agrega la reserva que exija el procedimiento del polvorín.</p></div>';
    h += panelCiclo();
    $('#t-carga').innerHTML = h;
    cicCalc();
  }

  /* ---------- pronóstico de avance: Monte Carlo del ciclo con turnos (Vargas et al., TUST 2014) ---------- */
  var CIC0 = {
    largo: 200,
    turnosDia: 2,
    turno: 540,
    tol: 60,
    reinicio: 30,
    effDesv: 5,
    ops: [
      ['Perforación', 195, 38],
      ['Carguío y voladura', 56, 12],
      ['Ventilación', 90, 0],
      ['Desatado / acuñadura', 26, 7],
      ['Limpieza / rezaga', 70, 20],
      ['Sostenimiento', 0, 0]
    ]
  };
  function cicD() {
    if (!D.ciclo || !D.ciclo.ops) D.ciclo = JSON.parse(JSON.stringify(CIC0));
    return D.ciclo;
  }
  function panelCiclo() {
    if (!(E && window.SVE && SVE.CIC)) return '';
    var c = cicD();
    function n(k, l, u, st) {
      return (
        '<label class="f">' +
        l +
        '<input type="number" step="' +
        (st || 1) +
        '" min="0" data-cic="' +
        k +
        '" value="' +
        (c[k] != null ? c[k] : '') +
        '">' +
        (u ? '<small class="mute">' + u + '</small>' : '') +
        '</label>'
      );
    }
    return (
      '<div class="panel"><div class="ph"><h3>Pronóstico de avance · ¿cuándo termino la labor?</h3><small class="mute">Monte Carlo del ciclo con turnos</small></div>' +
      '<div class="meta" style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr))">' +
      n('largo', 'Metros por excavar', 'm') +
      n('turnosDia', 'Turnos por día', '') +
      n('turno', 'Minutos efectivos por turno', 'min') +
      n('tol', 'No empezar una operación si quedan menos de', 'min') +
      n('reinicio', 'Reinicio de una operación cortada', 'min') +
      n('effDesv', 'Variación de la eficiencia de avance', '± %', 0.5) +
      '</div>' +
      '<div class="tbl" style="margin-top:8px"><table style="min-width:0;width:100%"><thead><tr><th style="white-space:normal">Operación (min)</th><th class="n" style="padding:6px 4px">Media</th><th class="n" style="padding:6px 4px">Desv.</th></tr></thead><tbody>' +
      c.ops
        .map(function (o, i) {
          return (
            '<tr><td style="white-space:normal">' +
            esc(o[0]) +
            '</td><td class="n" style="padding:6px 4px"><input type="number" min="0" step="1" style="width:62px" data-cico="' +
            i +
            ':1" value="' +
            o[1] +
            '"></td><td class="n" style="padding:6px 4px"><input type="number" min="0" step="1" style="width:62px" data-cico="' +
            i +
            ':2" value="' +
            o[2] +
            '"></td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div><div id="cicRes" style="margin-top:10px"></div>' +
      '<p class="note">Avance por disparo = barreno de ' +
      f2(R.d.geom.L) +
      ' m × eficiencia de ' +
      f0(R.d.geom.eff) +
      ' % (paso 1). Los tiempos iniciales son los medidos con cronómetro en la Mina San Pedro, Chile (galería 3,5×3,0 m, barrenos de 1,8 m). Con ellos el modelo dio 269 turnos y la obra real tomó 266 (Vargas, Koppe y Pérez, <i>Tunnelling and Underground Space Technology</i> 40, 2014). Reemplázalos con los tiempos de tu mina.</p></div>'
    );
  }
  var cicT;
  function cicCalc() {
    var el = document.getElementById('cicRes');
    if (!el || !window.SVE || !SVE.CIC) return;
    var c = cicD(),
      g = R.d.geom;
    var p = {
      ops: c.ops
        .filter(function (o) {
          return +o[1] > 0;
        })
        .map(function (o) {
          return { n: o[0], media: +o[1], desv: +o[2] || 0, min: +o[1] > 0 ? Math.max(1, +o[1] * 0.35) : 0 };
        }),
      turno: +c.turno || 540,
      tol: Math.min(+c.tol || 0, (+c.turno || 540) * 0.5),
      reinicio: +c.reinicio || 0,
      turnosDia: Math.max(1, Math.min(4, +c.turnosDia || 2)),
      L: +g.L,
      eff: +g.eff,
      effDesv: +c.effDesv || 0,
      largo: Math.max(1, Math.min(20000, +c.largo || 1))
    };
    p.sims = Math.max(
      150,
      Math.min(1500, Math.round(2e6 / ((p.largo / Math.max(0.3, (p.L * p.eff) / 100)) * Math.max(1, p.ops.length))))
    );
    if (!p.ops.length) {
      el.innerHTML = '<p class="note">Escribe la duración de al menos una operación.</p>';
      return;
    }
    if (!(+c.largo > 0)) {
      el.innerHTML = '<p class="note">Escribe los metros por excavar.</p>';
      return;
    }
    var Rs = SVE.CIC.simular(p),
      F = SVE.CIC.planFijo(p);
    if (!Rs) {
      el.innerHTML = '';
      return;
    }
    var h = Rs.hist,
      lo = h[0],
      hi = h[h.length - 1],
      nb = Math.max(1, Math.min(24, hi - lo + 1)),
      w = (hi - lo + 1) / nb,
      b = new Array(nb).fill(0);
    h.forEach(function (x) {
      b[Math.min(nb - 1, Math.floor((x - lo) / w))]++;
    });
    var mx = Math.max.apply(null, b);
    var cyc = p.ops.reduce(function (a, o) {
      return a + o.media;
    }, 0);
    el.innerHTML =
      '<div class="kpis"><div class="kpi a"><div class="l">Termina en (P50)</div><div class="v">' +
      f0(Rs.dias.p50) +
      '<small>días</small></div><div class="s">' +
      Rs.turnos.p50 +
      ' turnos · 9 de cada 10 veces antes de ' +
      f0(Rs.dias.p90) +
      ' días</div></div>' +
      '<div class="kpi"><div class="l">Avance esperado</div><div class="v">' +
      f1(Rs.mDia) +
      '<small>m/día</small></div><div class="s">' +
      f2(Rs.mTurno) +
      ' m por turno · ' +
      f2(Rs.ciclosTurno) +
      ' ciclos por turno</div></div>' +
      '<div class="kpi"><div class="l">Plan fijo (sin variabilidad)</div><div class="v">' +
      f0(F.dias) +
      '<small>días</small></div><div class="s">' +
      (Rs.dias.p50 > F.dias * 1.02 ? 'subestima ' + f0(Rs.dias.p50 - F.dias) + ' días' : 'coincide con la simulación') +
      ' · ciclo medio ' +
      f0(cyc) +
      ' min</div></div></div>' +
      '<div style="display:flex;align-items:flex-end;gap:2px;height:56px;margin-top:10px" aria-label="Distribución de turnos necesarios">' +
      b
        .map(function (v) {
          return (
            '<div title="' +
            v +
            ' simulaciones" style="flex:1;background:var(--accent);opacity:.75;border-radius:2px 2px 0 0;height:' +
            Math.max(2, (v / mx) * 100) +
            '%"></div>'
          );
        })
        .join('') +
      '</div>' +
      '<div class="mute" style="display:flex;justify-content:space-between;font-size:12px"><span>' +
      lo +
      ' turnos</span><span>P10 ' +
      Rs.turnos.p10 +
      ' · P50 ' +
      Rs.turnos.p50 +
      ' · P90 ' +
      Rs.turnos.p90 +
      '</span><span>' +
      hi +
      ' turnos</span></div>' +
      (cyc > p.turno
        ? '<div class="banner warn" style="margin-top:8px">El ciclo medio (' +
          f0(cyc) +
          ' min) es más largo que el turno: cada disparo cruza de turno y se pierde tiempo en reinicios. Revisa la operación más larga o la configuración de turnos.</div>'
        : '');
  }
  document.addEventListener('input', function (e) {
    var el = e.target;
    if (!el.dataset) return;
    var c;
    if (el.dataset.cic) {
      c = cicD();
      c[el.dataset.cic] = el.value === '' ? null : +el.value;
    } else if (el.dataset.cico) {
      c = cicD();
      var k = el.dataset.cico.split(':');
      c.ops[+k[0]][+k[1]] = el.value === '' ? 0 : +el.value;
    } else return;
    S.dirty = true;
    try {
      localStorage.setItem('svp-borrador', JSON.stringify(D));
    } catch (x) {}
    clearTimeout(cicT);
    cicT = setTimeout(cicCalc, 250);
  });

  /* ---------- ficha de disparo (funciona sin conexión) y KPIs ---------- */
  function colaLeer() {
    try {
      return JSON.parse(localStorage.getItem('svp-cola')) || [];
    } catch (e) {
      return [];
    }
  }
  function colaGuardar(c) {
    try {
      localStorage.setItem('svp-cola', JSON.stringify(c));
    } catch (e) {}
  }
  /* cada disparo en cola lleva su cuenta y su mina: solo se sube a esa mina con esa cuenta (equipos compartidos) */
  function colaSync() {
    var all = colaLeer();
    if (!all.length || !sb || !S.mina || !S.uid || !navigator.onLine) return Promise.resolve(0);
    var c = all.filter(function (x) {
        return x.uid == null || (x.uid === S.uid && x.mina === S.mina.id);
      }),
      otros = all.filter(function (x) {
        return c.indexOf(x) < 0;
      });
    if (!c.length) return Promise.resolve(0);
    return Promise.all(
      c.map(function (x) {
        return sb
          .from('docs')
          .upsert({ mina_id: x.mina || S.mina.id, coll: 'disparos', id: x.id, data: x.data })
          .then(
            function (r) {
              return r.error ? x : null;
            },
            function () {
              return x;
            }
          );
      })
    ).then(function (res) {
      var pend = otros.concat(res.filter(Boolean));
      colaGuardar(pend);
      var n = c.length - pend.length;
      if (n) toast(n + ' disparo' + (n > 1 ? 's' : '') + ' sincronizado' + (n > 1 ? 's' : ''));
      return n;
    });
  }
  window.addEventListener('online', function () {
    colaSync().then(function (n) {
      if (n && S.tab === 'real') vReal();
    });
  });
  function fichaDisparo() {
    if (LHm()) return '';
    var fs = Object.keys(S.frentes).map(function (k) {
        return S.frentes[k];
      }),
      hoy = new Date().toISOString().slice(0, 10),
      cola = colaLeer().length;
    function n(nm, l, st, u, req) {
      return (
        '<label class="f">' +
        l +
        (u ? ' <span class="mute">' + u + '</span>' : '') +
        '<input type="number" step="' +
        st +
        '" min="0" name="' +
        nm +
        '"' +
        (req ? ' required' : '') +
        '></label>'
      );
    }
    return (
      '<div class="panel noprint"><div class="ph"><h3>Ficha del disparo</h3><small class="mute">resultado real de este diseño' +
      (cola ? ' · <b>' + cola + ' pendiente' + (cola > 1 ? 's' : '') + ' de sincronizar</b>' : '') +
      '</small></div>' +
      '<form id="fDisp" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;align-items:end">' +
      '<label class="f">Fecha<input type="date" name="fecha" value="' +
      hoy +
      '" required></label><label class="f">Turno<select name="turno"><option value="0">Turno 1 / día</option><option value="1">Turno 2 / noche</option><option value="2">Turno 3</option></select></label>' +
      '<label class="f">Frente<select name="frente" required>' +
      (fs.length
        ? fs
            .map(function (f) {
              return (
                '<option value="' +
                esc(f.id) +
                '"' +
                (f.id === D.frente ? ' selected' : '') +
                '>' +
                esc(f.nombre || f.id) +
                '</option>'
              );
            })
            .join('')
        : '<option value="">Crea un frente en la app</option>') +
      '</select></label>' +
      n('perf', 'Largo perforado', '0.01', 'm', 1) +
      n('avance', 'Avance medido', '0.01', 'm', 1) +
      n('tal', 'Barrenos perforados', '1', 'u') +
      n('talc', 'Barrenos cargados', '1', 'u') +
      n('kg', 'Explosivo usado', '0.1', 'kg') +
      n('ancho', 'Ancho real', '0.01', 'm') +
      n('alto', 'Alto real', '0.01', 'm') +
      n('culote', 'Culote (taco sin romper)', '0.01', 'm') +
      n('fall', 'Tiros fallados', '1', 'u') +
      n('hcf', 'Medias cañas visibles', '1', '%') +
      n('acu', 'Acuñadura', '1', 'min') +
      '<div class="sub" style="grid-column:1/-1;margin-top:4px">Reconciliación con escáner (CMS)</div><label class="f">Tipo de roca<select name="rocaTipo"><option value="">—</option><option>I</option><option>II</option><option>III</option><option>IV</option><option>V</option></select></label>' +
      n('obCMS', 'Sobreexcavación CMS', '0.01', '%') +
      n('ubCMS', 'Subexcavación CMS', '0.01', '%') +
      n('volCMS', 'Volumen CMS', '0.1', 'm³') +
      n('offC', 'Corona', '0.01', 'm') +
      n('offI', 'Hastial izquierdo', '0.01', 'm') +
      n('offD', 'Hastial derecho', '0.01', 'm') +
      n('offP', 'Piso', '0.01', 'm') +
      '<label class="f" style="grid-column:1/-1">Observación<input name="nota" maxlength="300" placeholder="Geología, agua, problemas de carguío…"></label>' +
      '<button class="btn" type="submit">Guardar disparo</button></form>' +
      '<p class="note">Se guarda en los disparos de la mina (también aparece en Structiar Mina). Sin señal, queda en este equipo y se sincroniza al volver la conexión.</p></div>'
    );
  }
  function geomDe(x) {
    var g = sanear(D).geom,
      fr = S.frentes[x.frente];
    if (+x.secW > 0 && +x.secH > 0) return { forma: x.forma || g.forma, W: +x.secW, H: +x.secH };
    if (x.diseno && x.diseno === S.id) return g;
    if (fr && +fr.ancho > 0 && +fr.alto > 0) return { forma: g.forma, W: +fr.ancho, H: +fr.alto };
    return g;
  }
  function tableroKPI(ds) {
    if (LHm()) return '';
    var K = E.kpiResumen(ds, geomDe);
    if (!K.n)
      return '<div class="panel"><div class="ph"><h3>Indicadores del ciclo</h3></div><p class="note">Registra disparos con la ficha para ver la línea base y la tendencia de tus indicadores.</p></div>';
    function v(o, u) {
      return o ? (u === 'u' ? f1(o.m) : f2(o.m)) : '—';
    }
    return (
      '<div class="panel"><div class="ph"><h3>Indicadores del ciclo</h3><small class="mute">' +
      K.n +
      ' disparos · línea base = primeros ' +
      Math.min(5, Math.ceil(K.n / 2)) +
      ', reciente = últimos ' +
      Math.min(5, Math.ceil(K.n / 2)) +
      '</small></div><div class="tbl"><table><thead><tr><th>Indicador</th><th class="n">Línea base</th><th class="n">Reciente</th><th class="n">Promedio</th><th class="n">Datos</th><th>Tendencia</th></tr></thead><tbody>' +
      K.filas
        .map(function (r) {
          return (
            '<tr><td>' +
            esc(r.n) +
            ' <span class="mute">' +
            esc(r.u) +
            '</span></td><td class="n">' +
            v(r.base, r.u) +
            '</td><td class="n">' +
            v(r.rec, r.u) +
            '</td><td class="n">' +
            v(r.tot, r.u) +
            '</td><td class="n">' +
            (r.tot ? r.tot.n : 0) +
            '</td><td>' +
            (r.mejora === 1
              ? '<span class="pill ok">mejora</span>'
              : r.mejora === -1
                ? '<span class="pill error">empeora</span>'
                : r.mejora === 0
                  ? '<span class="pill n">igual</span>'
                  : '<span class="mute">—</span>') +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div>' +
      '<p class="note">Sobreexcavación = área real (ancho × alto medidos, misma forma) contra la de diseño. Las metas se fijan contra la línea base de tu mina, no contra un estándar importado. Con unos 30 disparos por labor se podrá calibrar el modelo de esta mina.</p></div>'
    );
  }
  /* ---------- fase 2: perfil medido ---------- */
  S.perf = S.perf || { modo: 'radial', lect: null, xy: '', res: null, shot: '' };
  function angulosDef() {
    var a = [];
    for (var t = -40; t <= 220; t += 20) a.push({ ang: t, dist: '' });
    return a;
  }
  function panelPerfil(ds) {
    if (LHm() || !E.CAL) return '';
    var P = S.perf;
    if (!P.lect) P.lect = angulosDef();
    var shots = ds.slice(0, 30),
      g = sanear(D).geom,
      eje = E.CAL.ejeMedicion(g);
    var h =
      '<div class="panel noprint"><div class="ph"><h3>Perfil medido del disparo</h3><span class="r seg">' +
      [
        ['radial', 'Distanciómetro'],
        ['xy', 'Puntos x,y']
      ]
        .map(function (m) {
          return (
            '<button type="button" data-a="pModo" data-v="' +
            m[0] +
            '" class="' +
            (P.modo === m[0] ? 'on' : '') +
            '">' +
            m[1] +
            '</button>'
          );
        })
        .join('') +
      '</span></div>';
    h +=
      '<div class="ofl"><div class="fl"><span>Disparo</span><select id="pShot"><option value="">Sin vincular</option>' +
      shots
        .map(function (x) {
          return (
            '<option value="' +
            esc(x.id) +
            '"' +
            (P.shot === x.id ? ' selected' : '') +
            '>' +
            esc(x.fecha) +
            ' · ' +
            esc((S.frentes[x.frente] || {}).nombre || '') +
            ' · ' +
            f2(+x.avance) +
            ' m</option>'
          );
        })
        .join('') +
      '</select></div></div>';
    if (P.modo === 'radial')
      h +=
        '<p class="note" style="margin-top:0">Coloca el distanciómetro en el eje de la labor a ' +
        f2(eje[1]) +
        ' m del piso y mide la distancia a la roca en cada ángulo (0° = hastial derecho, 90° = techo, 180° = hastial izquierdo).</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(105px,1fr));gap:6px">' +
        P.lect
          .map(function (l, i) {
            return (
              '<label class="f">' +
              l.ang +
              '°<input type="number" step="0.01" min="0" data-pl="' +
              i +
              '" value="' +
              esc(l.dist) +
              '"></label>'
            );
          })
          .join('') +
        '</div>';
    else
      h +=
        '<p class="note" style="margin-top:0">Pega los puntos del contorno real (x, y en metros; origen en el centro del piso), exportados de una app de LiDAR o fotogrametría del teléfono, o carga el archivo.</p><textarea id="pXY" rows="5" style="width:100%;font:12px var(--f-m)" placeholder="-2.45;0.30\n-2.50;1.00\n…">' +
        esc(P.xy) +
        '</textarea><input type="file" id="pFile" accept=".csv,.txt">';
    h +=
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn" data-a="pCalc">Calcular sobreexcavación</button>' +
      (P.res && P.shot ? '<button class="btn g" data-a="pSave">Guardar en el disparo</button>' : '') +
      '</div>';
    if (P.res) {
      var r = P.res,
        all = r.diseno.concat(r.real),
        xs = all.map(function (p) {
          return p[0];
        }),
        ys = all.map(function (p) {
          return p[1];
        }),
        x0 = Math.min.apply(null, xs) - 0.3,
        x1 = Math.max.apply(null, xs) + 0.3,
        y0 = -0.2,
        y1 = Math.max.apply(null, ys) + 0.3,
        W = 420,
        Hh = (W * (y1 - y0)) / (x1 - x0);
      function X(x) {
        return ((x - x0) / (x1 - x0)) * W;
      }
      function Y(y) {
        return Hh - ((y - y0) / (y1 - y0)) * Hh;
      }
      function pl(p, c, dash) {
        return (
          '<polygon points="' +
          p
            .map(function (q) {
              return X(q[0]).toFixed(1) + ',' + Y(q[1]).toFixed(1);
            })
            .join(' ') +
          '" fill="' +
          (dash ? 'none' : 'rgba(229,72,77,.18)') +
          '" stroke="' +
          c +
          '" stroke-width="2"' +
          (dash ? ' stroke-dasharray="6 4"' : '') +
          '/>'
        );
      }
      h +=
        '<div class="g2" style="margin-top:10px"><div><svg viewBox="0 0 ' +
        W +
        ' ' +
        Hh.toFixed(0) +
        '" style="width:100%;max-width:460px;height:auto" role="img" aria-label="Perfil real contra diseño">' +
        pl(r.real, 'var(--bad)') +
        pl(r.diseno, 'var(--ink)', 1) +
        '</svg><div class="mute" style="font-size:12px">Rojo: perfil real · línea discontinua: diseño</div></div>' +
        '<div class="kpis" style="grid-template-columns:1fr 1fr"><div class="kpi"><div class="l">Sobreexcavación</div><div class="v">' +
        f1(r.sobrePct) +
        '<small>%</small></div><div class="s">' +
        f2(r.sobreA) +
        ' m² · espesor medio ' +
        f2(r.espesor) +
        ' m</div></div><div class="kpi"><div class="l">Subexcavación</div><div class="v">' +
        f1(r.subPct) +
        '<small>%</small></div><div class="s">' +
        f2(r.subA) +
        ' m² por desquinchar</div></div><div class="kpi"><div class="l">Área real</div><div class="v">' +
        f2(r.Ar) +
        '<small>m²</small></div><div class="s">diseño ' +
        f2(r.Ad) +
        ' m²</div></div></div></div>';
    }
    return h + '</div>';
  }
  /* ---------- fase 2: vibración al 95 % ---------- */
  function panelVib95() {
    if (!E.CAL) return '';
    var ss = Object.keys(S.sismos).map(function (k) {
        return S.sismos[k];
      }),
      V = E.CAL.vib95(ss),
      v = D.vibr,
      sdD = v.dist / Math.sqrt(Math.max(0.01, R.kgRet ? R.kgRet.nom : R.kgDisp || 1));
    var h =
      '<div class="panel"><div class="ph"><h3>Ley de vibración de tu mina (95 %)</h3><label class="r btn g sm" style="cursor:pointer">Importar CSV<input type="file" id="sisFile" accept=".csv,.txt" hidden></label></div>';
    if (!V)
      return (
        h +
        '<p class="note" style="margin-top:0">Carga al menos 3 lecturas (mejor 20 o más) con distancia, kg por retardo y PPV. El CSV puede traer columnas fecha; distancia; kg por retardo; PPV.</p></div>'
      );
    var dentro = sdD >= V.sdMin && sdD <= V.sdMax,
      p95 = V.ppv95(sdD),
      qa = V.qAdm95(v.dist, v.lim);
    h +=
      '<div class="kpis"><div class="kpi a"><div class="l">Ley ajustada</div><div class="v">K ' +
      f0(V.K) +
      '</div><div class="s">β ' +
      f2(V.beta) +
      ' · R² ' +
      f2(V.r2) +
      ' · ' +
      V.n +
      ' lecturas (' +
      V.fiable +
      ')</div></div>' +
      '<div class="kpi"><div class="l">PPV del diseño a ' +
      f0(v.dist) +
      ' m</div><div class="v">' +
      f0(V.ppvMed(sdD)) +
      '<small>mm/s</small></div><div class="s">límite 95 %: ' +
      f0(p95) +
      ' mm/s · tope ' +
      f0(v.lim) +
      '</div></div>' +
      '<div class="kpi"><div class="l">Carga admisible por retardo (95 %)</div><div class="v">' +
      f1(qa) +
      '<small>kg</small></div><div class="s">para ' +
      f0(v.lim) +
      ' mm/s a ' +
      f0(v.dist) +
      ' m</div></div></div>';
    h +=
      '<div class="banner ' +
      (dentro ? 'info' : 'warn') +
      '" style="margin-top:8px">' +
      (dentro
        ? 'La distancia escalada del diseño (' +
          f1(sdD) +
          ' m/√kg) está dentro del rango medido (' +
          f1(V.sdMin) +
          '–' +
          f1(V.sdMax) +
          ').'
        : 'La distancia escalada del diseño (' +
          f1(sdD) +
          ' m/√kg) está fuera del rango medido (' +
          f1(V.sdMin) +
          '–' +
          f1(V.sdMax) +
          '): la ley no debe extrapolarse. Mide más cerca o más lejos antes de confiar en la predicción.') +
      '</div>';
    h +=
      '<p class="note">Diseña con el límite de predicción al 95 %, no con la media: cubre la dispersión real de tus lecturas. ' +
      (V.n < 20 ? 'Con menos de 20 lecturas la ley es preliminar.' : '') +
      ' <button class="btn sm" data-a="usarFit" data-k="' +
      V.K +
      '" data-b="' +
      V.beta +
      '" data-n="' +
      V.n +
      '">Aplicar K y β al diseño</button></p></div>';
    return h;
  }
  /* ---------- fase 2: anillos según lo perforado ---------- */
  function panelDesv() {
    if (!E.CAL) return '';
    var lev = D.desv || [],
      S2 = lev.length ? E.CAL.segun(R, lev) : null;
    var h =
      '<div class="panel noprint"><div class="ph"><h3>Desviación real (según lo perforado)</h3><label class="r btn g sm" style="cursor:pointer">Cargar levantamiento<input type="file" id="desvFile" accept=".csv,.txt" hidden></label></div>' +
      '<p class="note" style="margin-top:0">Pega o carga el levantamiento (Boretrak u otro): <span class="mono">taladro; x fondo; y fondo; z fuera del anillo</span>, en metros y en el sistema del esquema (z positivo hacia el anillo siguiente).</p><textarea id="desvTxt" rows="4" style="width:100%;font:12px var(--f-m)" placeholder="T1;-1.20;12.40;0.15">' +
      esc(
        lev
          .map(function (o) {
            return o.id + ';' + o.x + ';' + o.y + ';' + o.z;
          })
          .join('\n')
      ) +
      '</textarea><div style="margin-top:6px"><button class="btn sm" data-a="desvCalc">Recalcular el anillo</button>' +
      (lev.length ? ' <button class="btn g sm" data-a="desvBorrar">Quitar levantamiento</button>' : '') +
      '</div>';
    if (!S2) return h + '</div>';
    h +=
      '<div class="kpis" style="margin-top:8px"><div class="kpi"><div class="l">Taladros medidos</div><div class="v">' +
      S2.n +
      '</div><div class="s">' +
      S2.malos +
      ' fuera de tolerancia</div></div><div class="kpi"><div class="l">Error de burden</div><div class="v">' +
      f0(S2.errBmedio) +
      '<small>%</small></div><div class="s">máximo ' +
      f0(S2.errBmax) +
      ' % · tolerancia 20 %</div></div><div class="kpi"><div class="l">Desviación media</div><div class="v">' +
      f1(S2.desvMedia) +
      '<small>%</small></div><div class="s">de la longitud · referencia ≤ 2–3 %</div></div></div>';
    var all = [];
    S2.filas.forEach(function (f) {
      all.push([f.x0, f.y0], [f.x1, f.y1], [f.xr, f.yr]);
    });
    var xs = all.map(function (p) {
        return p[0];
      }),
      ys = all.map(function (p) {
        return p[1];
      }),
      x0 = Math.min.apply(null, xs) - 0.5,
      x1 = Math.max.apply(null, xs) + 0.5,
      y0 = Math.min.apply(null, ys) - 0.5,
      y1 = Math.max.apply(null, ys) + 0.5,
      W = 420,
      Hh = Math.min(520, (W * (y1 - y0)) / (x1 - x0));
    function X(x) {
      return ((x - x0) / (x1 - x0)) * W;
    }
    function Y(y) {
      return Hh - ((y - y0) / (y1 - y0)) * Hh;
    }
    h +=
      '<div class="g2" style="margin-top:8px"><div><svg viewBox="0 0 ' +
      W +
      ' ' +
      Hh.toFixed(0) +
      '" style="width:100%;max-width:440px;height:auto" role="img" aria-label="Anillo diseñado contra perforado">' +
      S2.filas
        .map(function (f) {
          return (
            '<line x1="' +
            X(f.x0) +
            '" y1="' +
            Y(f.y0) +
            '" x2="' +
            X(f.x1) +
            '" y2="' +
            Y(f.y1) +
            '" stroke="var(--mute)" stroke-width="1.5" stroke-dasharray="5 4"/>' +
            (f.med
              ? '<line x1="' +
                X(f.x0) +
                '" y1="' +
                Y(f.y0) +
                '" x2="' +
                X(f.xr) +
                '" y2="' +
                Y(f.yr) +
                '" stroke="' +
                (f.mal ? 'var(--bad)' : 'var(--accent)') +
                '" stroke-width="2.2"/>'
              : '')
          );
        })
        .join('') +
      '</svg><div class="mute" style="font-size:12px">Discontinua: diseño · color: perforado (rojo fuera de tolerancia)</div></div>' +
      '<div class="tbl"><table><thead><tr><th>Taladro</th><th class="n">Desv. %</th><th class="n">Error burden</th><th class="n">Esp. fondo real</th></tr></thead><tbody>' +
      S2.filas
        .filter(function (f) {
          return f.med;
        })
        .map(function (f) {
          return (
            '<tr><td>' +
            esc(f.id) +
            (f.mal ? ' <span class="pill error">revisar</span>' : '') +
            '</td><td class="n">' +
            f1(f.desvPct) +
            '</td><td class="n">' +
            (f.errB > 0 ? '+' : '') +
            f0(f.errB) +
            ' %</td><td class="n">' +
            (f.Ereal != null ? f2(f.Ereal) + ' m' : '—') +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div></div>' +
      '<p class="note">Un error de burden mayor a 20 % cambia la fragmentación y la dilución más que cualquier ajuste de la fórmula: corrige la carga de esos taladros o reperfóralos antes de cargar.</p>';
    return h + '</div>';
  }
  /* «Problema en campo» de la app: lo que el ingeniero corrigió antes de cargar llega con el disparo */
  var CAMPO_T = { corto: 'Corto', perdido: 'Tapado o perdido', desv: 'Desviado', agua: 'Con agua' };
  function campoItems(x) {
    return x && x.ajustes && Array.isArray(x.ajustes.items) ? x.ajustes.items : [];
  }
  function campoCelda(x) {
    var it = campoItems(x);
    if (!it.length) return '—';
    var mal = it.some(function (q) {
      return q.nivel === 'bad';
    });
    return (
      '<span class="pill ' +
      (x.ajustes.arranque ? 'error' : mal ? 'aviso' : 'ok') +
      '" title="' +
      esc(
        it
          .map(function (q) {
            return (q.nm || '') + ': ' + (CAMPO_T[q.tipo] || q.tipo) + ' · ' + (q.acc || '');
          })
          .join('\n')
      ) +
      '">' +
      it.length +
      ' ajuste' +
      (it.length > 1 ? 's' : '') +
      (x.ajustes.arranque ? ' · arranque' : '') +
      '</span>'
    );
  }
  function panelCampo(ds) {
    var con = ds.filter(function (x) {
      return campoItems(x).length;
    });
    if (!con.length) return '';
    var G = {},
      nArr = 0;
    con.forEach(function (x) {
      if (x.ajustes.arranque) nArr++;
      campoItems(x).forEach(function (q) {
        var k = (q.g || q.nm || 'Barreno') + '|' + q.tipo;
        var o = (G[k] = G[k] || { g: q.g || q.nm || 'Barreno', t: q.tipo, n: 0, bad: 0, dkg: 0, ult: '' });
        o.n++;
        if (q.nivel === 'bad') o.bad++;
        o.dkg += +q.dkg || 0;
        if (String(x.fecha) > o.ult) o.ult = String(x.fecha);
      });
    });
    var L = Object.keys(G)
      .map(function (k) {
        return G[k];
      })
      .sort(function (a, b) {
        return b.n - a.n || b.bad - a.bad;
      });
    return (
      '<div class="panel"><div class="ph"><h3>Problemas en campo</h3><small class="mute">' +
      con.length +
      ' de ' +
      ds.length +
      ' disparos con ajustes antes de cargar</small></div>' +
      '<div class="tbl"><table><thead><tr><th>Grupo de barrenos</th><th>Problema</th><th class="n">Veces</th><th class="n">Graves</th><th class="n">Δ kg total</th><th>Último</th></tr></thead><tbody>' +
      L.map(function (o) {
        return (
          '<tr><td>' +
          esc(o.g) +
          '</td><td>' +
          esc(CAMPO_T[o.t] || o.t) +
          '</td><td class="n">' +
          o.n +
          '</td><td class="n">' +
          (o.bad ? '<span class="pill error">' + o.bad + '</span>' : '0') +
          '</td><td class="n">' +
          (o.dkg > 0 ? '+' : '') +
          f1(o.dkg) +
          '</td><td class="mono">' +
          esc(o.ult) +
          '</td></tr>'
        );
      }).join('') +
      '</tbody></table></div>' +
      (L[0].n >= 3
        ? '<p class="note"><b>' +
          esc(L[0].g) +
          ' · ' +
          esc((CAMPO_T[L[0].t] || L[0].t).toLowerCase()) +
          '</b> se repite en ' +
          L[0].n +
          ' disparos: es un problema del estándar o del equipo, no del turno. Revisa ' +
          (L[0].t === 'corto'
            ? 'el largo de barra y el desgaste de la broca'
            : L[0].t === 'desv'
              ? 'el paralelismo y el emboquillado (guiadores)'
              : L[0].t === 'agua'
                ? 'el explosivo de ese grupo (resistencia al agua)'
                : 'el tapado de barrenos en la limpieza y el orden de carguío') +
          '.</p>'
        : '') +
      (nArr
        ? '<p class="note">' +
          nArr +
          ' disparo' +
          (nArr > 1 ? 's' : '') +
          ' con falla en el arranque no cuenta' +
          (nArr > 1 ? 'n' : '') +
          ' en la eficiencia real ni en el modelo de la mina: su avance bajo no es del diseño.</p>'
        : '') +
      '</div>'
    );
  }
  function vReal() {
    var fr = D.frente && S.frentes[D.frente],
      ds = S.disparos
        .filter(function (x) {
          return !D.frente || x.frente === D.frente;
        })
        .sort(function (a, b) {
          return String(b.fecha).localeCompare(a.fecha);
        });
    var ef = E.eficienciaReal(ds),
      h = '',
      kgD = LHm() ? R.kgDisp : R.kg;
    h +=
      '<div class="kpis"><div class="kpi a"><div class="l">Disparos reales' +
      (fr ? ' · ' + esc(fr.nombre) : '') +
      '</div><div class="v">' +
      ds.length +
      '</div><div class="s">registrados en Structiar (últimos 120 días)</div></div>' +
      '<div class="kpi b"><div class="l">Eficiencia real</div><div class="v">' +
      (ef ? f1(ef.media) : '—') +
      '<small>%</small></div><div class="s">' +
      (LHm() ? 'aplica a frentes de avance' : 'diseño ' + D.geom.eff + ' %') +
      (ef ? ' · ' + ef.n + ' disparos' + (ef.exc ? ' (sin ' + ef.exc + ' con falla en el arranque)' : '') : '') +
      '</div></div>' +
      '<div class="kpi"><div class="l">Explosivo real promedio</div><div class="v">' +
      (ds.length
        ? f1(
            ds.reduce(function (s, x) {
              return s + (+x.kg || 0);
            }, 0) / ds.length
          )
        : '—') +
      '<small>kg</small></div><div class="s">diseño ' +
      f1(kgD) +
      ' kg</div></div></div>';
    h += fichaDisparo() + tableroKPI(ds) + panelCampo(ds) + panelPerfil(ds) + panelVib95();
    h +=
      '<div class="panel"><div class="ph"><h3>Cerrar el ciclo: diseño contra lo ejecutado</h3></div>' +
      (D.frente
        ? ''
        : '<div class="banner info" style="margin-bottom:10px">Vincula este diseño a un frente (arriba, en el panel izquierdo) para comparar solo sus disparos.</div>') +
      (ef && !LHm()
        ? '<p style="margin:0 0 10px">La eficiencia real medida es <b>' +
          f1(ef.media) +
          ' %</b>' +
          (Math.abs(ef.media - D.geom.eff) >= 2
            ? ' y el diseño supone ' +
              esc(D.geom.eff) +
              ' %. <button class="btn sm" data-a="usarEff" data-v="' +
              Math.round(ef.media) +
              '">Usar ' +
              Math.round(ef.media) +
              ' % en el diseño</button>'
            : ', igual a la del diseño.') +
          '</p>'
        : '<p class="mute" style="margin:0 0 10px">Aún no hay disparos con largo perforado y avance registrados para este frente. Regístralos en la pestaña Voladura de la app.</p>') +
      '<div class="tbl"><table><thead><tr><th>Fecha</th><th>Frente</th><th class="n">Perforado</th><th class="n">Avance</th><th class="n">Eficiencia</th><th class="n">kg real</th><th class="n">vs. diseño</th><th>Campo</th><th>QA/QC</th></tr></thead><tbody>' +
      (ds.length
        ? ds
            .slice(0, 40)
            .map(function (x) {
              var e = +x.perf ? (x.avance / x.perf) * 100 : 0,
                dk = kgD ? (((+x.kg || 0) - kgD) / kgD) * 100 : 0;
              return (
                '<tr><td class="mono">' +
                esc(x.fecha) +
                '</td><td>' +
                esc((S.frentes[x.frente] || {}).nombre || '') +
                '</td><td class="n">' +
                f2(+x.perf) +
                '</td><td class="n">' +
                f2(+x.avance) +
                '</td><td class="n"><span class="pill ' +
                (e >= 88 ? 'ok' : e >= 80 ? 'aviso' : 'error') +
                '">' +
                f0(e) +
                ' %</span></td><td class="n">' +
                f1(+x.kg) +
                '</td><td class="n">' +
                (x.kg ? (dk > 0 ? '+' : '') + f0(dk) + ' %' : '—') +
                '</td><td>' +
                campoCelda(x) +
                '</td><td>' +
                (x.qa && (x.qa.ok != null || x.qa.res)
                  ? x.qa.res
                    ? esc(x.qa.res)
                    : '<span class="pill ' +
                      (x.qa.ok ? 'ok' : 'error') +
                      '">' +
                      (x.qa.ok ? 'Conforme' : 'No conforme') +
                      (x.qa.score != null ? ' · ' + f0(+x.qa.score) + ' %' : '') +
                      '</span>'
                  : '—') +
                '</td></tr>'
              );
            })
            .join('')
        : '<tr><td colspan="9"><div class="empty">Sin disparos registrados.</div></td></tr>') +
      '</tbody></table></div></div>';
    var ss = Object.keys(S.sismos)
        .map(function (k) {
          return S.sismos[k];
        })
        .sort(function (a, b) {
          return String(b.fecha).localeCompare(a.fecha);
        }),
      fit = E.ajustarVibracion(ss);
    h +=
      '<div class="g2"><div class="panel"><div class="ph"><h3>Lecturas de sismógrafo</h3><small class="mute">calibran K y β de la mina</small></div>' +
      '<form id="fSis" class="noprint" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;align-items:end;margin-bottom:10px"><label class="f">Fecha<input type="date" name="fecha" value="' +
      new Date().toISOString().slice(0, 10) +
      '"></label><label class="f">Distancia m<input type="number" step="0.5" name="dist" required></label><label class="f">kg/retardo<input type="number" step="0.1" name="q" required></label><label class="f">PPV mm/s<input type="number" step="0.1" name="ppv" required></label><button class="btn" type="submit">Agregar</button></form>' +
      '<div class="tbl"><table><thead><tr><th>Fecha</th><th class="n">Distancia</th><th class="n">kg/ret.</th><th class="n">PPV</th><th class="n">Modelo</th><th></th></tr></thead><tbody>' +
      (ss.length
        ? ss
            .map(function (x) {
              return (
                '<tr><td class="mono">' +
                esc(x.fecha) +
                '</td><td class="n">' +
                f1(+x.dist) +
                ' m</td><td class="n">' +
                f1(+x.q) +
                '</td><td class="n">' +
                f1(+x.ppv) +
                '</td><td class="n">' +
                f1(E.ppv(D.vibr.K, D.vibr.beta, +x.dist, +x.q)) +
                '</td><td><button class="btn g sm" data-a="delSis" data-id="' +
                esc(x.id) +
                '" aria-label="Borrar">✕</button></td></tr>'
              );
            })
            .join('')
        : '<tr><td colspan="6"><div class="empty">Agrega al menos 3 lecturas para calibrar.</div></td></tr>') +
      '</tbody></table></div>' +
      (fit
        ? '<div class="banner info" style="margin-top:10px">Ajuste con ' +
          fit.n +
          ' lecturas: <b>K = ' +
          f0(fit.K) +
          '</b>, <b>β = ' +
          f2(fit.beta) +
          '</b> (R² ' +
          f2(fit.r2) +
          '). <button class="btn sm" data-a="usarFit" data-k="' +
          fit.K +
          '" data-b="' +
          fit.beta +
          '" data-n="' +
          fit.n +
          '">Aplicar al diseño</button></div>'
        : '') +
      '</div>';
    h +=
      '<div class="panel chart"><div class="ph"><h3>Lecturas contra el modelo</h3></div>' +
      lineChart({
        title: 'PPV contra distancia escalada',
        xlog: true,
        ylog: true,
        xmin: 1,
        xmax: 200,
        ymin: 1,
        ymax: 2000,
        xt: [1, 2, 5, 10, 20, 50, 100, 200],
        yt: [1, 10, 100, 1000],
        xl: 'distancia escalada (m/√kg)',
        yl: 'PPV mm/s',
        series: [
          {
            c: 'var(--warm)',
            p: [1, 2, 5, 10, 20, 50, 100, 200].map(function (sd) {
              return [sd, D.vibr.K * Math.pow(sd, -D.vibr.beta)];
            })
          }
        ].concat(
          fit
            ? [
                {
                  c: 'var(--accent)',
                  dash: 1,
                  p: [1, 2, 5, 10, 20, 50, 100, 200].map(function (sd) {
                    return [sd, fit.K * Math.pow(sd, -fit.beta)];
                  })
                }
              ]
            : []
        ),
        pts: ss
          .filter(function (x) {
            return +x.q > 0 && +x.dist > 0;
          })
          .map(function (x) {
            return [x.dist / Math.sqrt(x.q), +x.ppv, 'var(--accent)', 5];
          })
      }) +
      '<p class="note">Naranja: modelo del diseño. Turquesa: ajuste con tus lecturas.</p></div></div>';
    if (!ondaAplica())
      h +=
        '<p class="note">Con detonadores electrónicos aparece aquí la onda elemental: simula la señal de un taladro y busca los retardos entre taladros que bajan la vibración.</p>';
    $('#t-real').innerHTML = h;
  }

  var PLANT = [
    {
      n: 'Galería 2,4×2,4 · jackleg · roca buena',
      d: {
        geom: { forma: 'herradura', W: 2.4, H: 2.4, L: 1.8, eff: 90 },
        malla: { d: 38, B: 0.65, E: 0.75, taco: 0.45, acopl: 0.85, contornoPct: 50, zapTaco: 0.3 },
        corte: { tipo: 'quemado2', nAliv: 1, dAliv: 64, dx: 0, y: null, disp: 'auto' },
        roca: { rmr: 65, ucs: 120, estructura: 'masiva', dens: 2.7, agua: 'seco' },
        exp: { id: 'dinamita-sg' }
      }
    },
    {
      n: 'Galería 3×3 · jackleg · roca regular',
      d: {
        geom: { forma: 'herradura', W: 3, H: 3, L: 2.4, eff: 90 },
        malla: { d: 38, B: 0.8, E: 0.9, taco: 0.5, acopl: 0.85, contornoPct: 50, zapTaco: 0.3 },
        corte: { tipo: 'quemado2', nAliv: 2, dAliv: 64, dx: 0, y: null, disp: 'auto' },
        roca: { rmr: 55, ucs: 100, estructura: 'moderada', dens: 2.7, agua: 'seco' },
        exp: { id: 'emul-cart' }
      }
    },
    {
      n: 'Galería 3×3 · roca mala con agua',
      d: {
        geom: { forma: 'herradura', W: 3, H: 3, L: 1.5, eff: 85 },
        malla: { d: 38, B: 0.6, E: 0.7, taco: 0.5, acopl: 0.85, contornoPct: 35, zapTaco: 0.3 },
        corte: { tipo: 'quemado1', nAliv: 2, dAliv: 64, dx: 0, y: null, disp: 'auto' },
        roca: { rmr: 35, ucs: 40, estructura: 'muy', dens: 2.6, agua: 'inundado' },
        exp: { id: 'emul-cart' }
      }
    },
    {
      n: 'Rampa 4×4 · mecanizado · ANFO',
      d: {
        geom: { forma: 'herradura', W: 4, H: 4, L: 3.2, eff: 92 },
        malla: { d: 45, B: 0.9, E: 1.0, taco: 0.55, acopl: 0.95, contornoPct: 45, zapTaco: 0.3 },
        corte: { tipo: 'quemado2', nAliv: 2, dAliv: 89, dx: 0, y: null, disp: 'auto' },
        roca: { rmr: 60, ucs: 110, estructura: 'moderada', dens: 2.7, agua: 'seco' },
        exp: { id: 'anfo' }
      }
    },
    {
      lh: 1,
      n: 'Tajo veta 3 m · abanico Ø76 ascendente',
      d: {
        bloque: { H: 15, largo: 30, ley: 5, densMin: 2.8, densEst: 2.7, recup: 95 },
        veta: { w: 3, dip: 75, rmr: 55, q: 4, A: 0.8, B: 0.5, C: 5.5 },
        perf: { modo: 'asc', d: 76, B: 1.8, E: 2.2, taco: 1.5, stagger: 1, dev: 1, tacoMin: 1 }
      }
    },
    {
      lh: 1,
      n: 'Veta angosta 1,5 m · Ø64 · control de dilución',
      d: {
        bloque: { H: 12, largo: 25, ley: 8, densMin: 2.8, densEst: 2.7, recup: 95 },
        galInf: { W: 2.5, H: 2.8 },
        galSup: { W: 2.5, H: 2.8 },
        veta: { w: 1.5, dip: 80, rmr: 50, q: 3, A: 0.8, B: 0.3, C: 6 },
        perf: { modo: 'asc', d: 64, B: 1.4, E: 1.7, taco: 1.2, stagger: 0.8, dev: 1, tacoMin: 0.8 }
      }
    },
    {
      lh: 1,
      n: 'Cámara 14×25 m · Ø89 descendente (sublevel stoping)',
      d: {
        bloque: { H: 25, largo: 30, ley: 5, densMin: 2.6, densEst: 2.6, recup: 95 },
        galInf: { W: 5, H: 5 },
        galSup: { W: 5, H: 5 },
        veta: { w: 14, dip: 90, rmr: 55, q: 4, A: 0.9, B: 0.5, C: 7 },
        perf: {
          modo: 'desc',
          d: 89,
          B: 2.9,
          E: 3.2,
          taco: 1.5,
          stagger: 1,
          dev: 1,
          tacoMin: 1.5,
          pivH: 1.6,
          pivX: 0,
          angMin: 35,
          sepAng: 5,
          Lmax: 30,
          barra: 1.83,
          tacoInf: 0.5,
          sepCol: null,
          minCarga: 2,
          agua: 'seco',
          regla: 'separacion'
        },
        exp: { id: 'anfo', acopl: 1 },
        disparo: { anillos: 3, msAnillo: 130, msTal: 15, serie: 'ELEC', slot: 4, conCuna: false }
      }
    },
    {
      lh: 1,
      n: 'Cámara 14×25 m · Ø102 ascendente con emulsión',
      d: {
        bloque: { H: 25, largo: 30, ley: 5, densMin: 2.6, densEst: 2.6, recup: 95 },
        galInf: { W: 5, H: 5 },
        galSup: { W: 5, H: 5 },
        veta: { w: 14, dip: 90, rmr: 55, q: 4, A: 0.9, B: 0.5, C: 7 },
        perf: {
          modo: 'asc',
          d: 102,
          B: 3.0,
          E: 3.4,
          taco: 1.5,
          stagger: 1,
          dev: 1,
          tacoMin: 1.5,
          pivH: 1.6,
          pivX: 0,
          angMin: 35,
          sepAng: 5,
          Lmax: 30,
          barra: 1.83,
          tacoInf: 0.5,
          sepCol: null,
          minCarga: 2,
          agua: 'seco',
          regla: 'separacion'
        },
        exp: { id: 'emul-granel', acopl: 1 },
        disparo: { anillos: 3, msAnillo: 130, msTal: 15, serie: 'ELEC', slot: 4, conCuna: false }
      }
    },
    {
      lh: 1,
      n: 'Veta ancha 6 m · Ø89 descendente',
      d: {
        bloque: { H: 20, largo: 30, ley: 3, densMin: 2.8, densEst: 2.7, recup: 95 },
        veta: { w: 6, dip: 70, rmr: 60, q: 6, A: 0.8, B: 0.5, C: 5 },
        perf: { modo: 'desc', d: 89, B: 2.2, E: 2.6, taco: 1.8, stagger: 1, dev: 1, tacoMin: 1 }
      }
    },
    {
      n: 'Chimenea 1,5×1,5 · quemado de 1 sección',
      d: {
        geom: { forma: 'rect', W: 1.5, H: 1.5, L: 1.5, eff: 88 },
        malla: { d: 38, B: 0.5, E: 0.6, taco: 0.4, acopl: 0.85, contornoPct: 60, zapTaco: 0.3 },
        corte: { tipo: 'quemado1', nAliv: 1, dAliv: 76, dx: 0, y: null, disp: 'auto' },
        roca: { rmr: 55, ucs: 100, estructura: 'moderada', dens: 2.7, agua: 'seco' },
        exp: { id: 'dinamita-sg' }
      }
    }
  ];
  function vBiblio() {
    var ds = Object.keys(S.disenos)
      .map(function (k) {
        return S.disenos[k];
      })
      .filter(function (x) {
        return x.kind !== 'revision';
      })
      .sort(function (a, b) {
        return String(b.actualizado || '').localeCompare(a.actualizado || '');
      });
    var h =
      '<div class="panel"><div class="ph"><h3>Diseños de la mina</h3><small class="mute">compartidos con tu equipo</small></div>' +
      (ds.length
        ? '<div class="tbl"><table><thead><tr><th>Diseño</th><th>Tipo</th><th>Frente</th><th class="n">Barrenos</th><th class="n">kg</th><th>Indicadores</th><th>Estado</th><th></th></tr></thead><tbody>' +
          ds
            .map(function (x) {
              var r = x.resumen || {};
              return (
                '<tr><td><b>' +
                esc(x.nombre || 'Sin nombre') +
                '</b>' +
                (x.estandar ? ' <span class="pill ok">estándar</span>' : '') +
                (x.origen === 'campo'
                  ? ' <span class="pill ' +
                    (x.estado === 'pendiente' ? 'aviso' : x.estado === 'aprobada' ? 'ok' : '') +
                    '">variante de campo' +
                    (x.estado ? ' · ' + esc(x.estado) : '') +
                    '</span>'
                  : '') +
                '<div class="mute" style="font-size:12px">' +
                esc(x.actualizado || '') +
                '</div></td><td>' +
                (r.tipo === 'larga' ? 'Barrenación larga' : 'Desarrollo') +
                '</td><td>' +
                esc((S.frentes[x.frente] || {}).nombre || '—') +
                '</td><td class="n">' +
                esc(isFinite(+r.n) && r.n !== '' && r.n != null ? +r.n : '') +
                (r.tipo === 'larga' ? '/anillo' : '') +
                '</td><td class="n">' +
                f1(r.kg) +
                '</td><td class="mono" style="font-size:12.5px">' +
                esc(r.ind || f2(r.fc) + ' kg/m³ · ' + f0(r.usdM) + ' USD/m') +
                '</td><td><span class="pill ' +
                (r.estado === 'conforme' ? 'ok' : r.estado === 'revisar' ? 'error' : 'aviso') +
                '">' +
                esc(r.estado || '') +
                '</span></td><td style="white-space:nowrap"><button class="btn sm" data-a="abrir" data-id="' +
                esc(x.id) +
                '">Abrir</button> <button class="btn g sm" data-a="estandar" data-id="' +
                esc(x.id) +
                '">' +
                (x.estandar ? 'Quitar estándar' : 'Marcar estándar') +
                '</button> <button class="btn g sm" data-a="borrar" data-id="' +
                esc(x.id) +
                '" aria-label="Borrar diseño">✕</button></td></tr>'
              );
            })
            .join('') +
          '</tbody></table></div>'
        : '<div class="empty">Aún no hay diseños guardados en esta mina. Ajusta uno y pulsa Guardar.</div>') +
      '</div>';
    /* las plantillas se separan por método: frentes de desarrollo (perforación horizontal con cuele) y taladros largos en tajos (abanicos desde la galería del nivel) */
    function cardP(p, i) {
      return (
        '<div class="card"><b>' +
        esc(p.n) +
        '</b><p>' +
        (p.lh
          ? 'Abanicos ' +
            (p.d.perf.modo === 'desc' ? 'descendentes' : 'ascendentes') +
            ' desde la galería del nivel · ' +
            f1(p.d.bloque.H) +
            ' m entre niveles · potencia ' +
            f1(p.d.veta.w) +
            ' m · Ø' +
            p.d.perf.d +
            ' mm'
          : f1(p.d.geom.W) +
            '×' +
            f1(p.d.geom.H) +
            ' m · perforación horizontal de ' +
            f1(p.d.geom.L) +
            ' m · Ø' +
            p.d.malla.d +
            ' mm · ' +
            esc(E.CORTES[p.d.corte.tipo]) +
            ' · RMR ' +
            p.d.roca.rmr) +
        '</p><div><button class="btn g sm" data-a="plantilla" data-i="' +
        i +
        '">Usar plantilla</button></div></div>'
      );
    }
    var gD = [],
      gL = [];
    PLANT.forEach(function (p, i) {
      (p.lh ? gL : gD).push(cardP(p, i));
    });
    h +=
      '<div class="panel"><div class="ph"><h3>Plantillas · frentes de desarrollo</h3><small class="mute">galerías, cruceros, rampas y chimeneas: perforación paralela al eje con cuele</small></div><div class="cards">' +
      gD.join('') +
      '</div></div>';
    h +=
      '<div class="panel"><div class="ph"><h3>Plantillas · taladros largos en tajos</h3><small class="mute">tajeo por subniveles: abanicos perforados desde la galería del nivel, no desde un frente</small></div><div class="cards">' +
      gL.join('') +
      '</div></div>';
    h +=
      '<div class="panel"><div class="ph"><h3>Catálogo de explosivos</h3><small class="mute">valores típicos: edita el precio con el de tu contrato en Carga y costos</small></div><div class="tbl"><table><thead><tr><th>Producto</th><th class="n">ρ g/cm³</th><th class="n">VOD m/s</th><th class="n">RWS</th><th>Agua</th><th>Presentación</th><th class="n">USD/kg</th></tr></thead><tbody>' +
      S.cat
        .map(function (p) {
          return (
            '<tr><td>' +
            esc(p.nombre) +
            '</td><td class="n">' +
            f2(p.rho) +
            '</td><td class="n">' +
            f0(p.vod) +
            '</td><td class="n">' +
            p.rws +
            '</td><td>' +
            esc(p.agua) +
            '</td><td>' +
            esc(p.pres) +
            (p.cart ? ' ' + p.cart[0] + '"×' + p.cart[1] + '"' : '') +
            '</td><td class="n">' +
            f2(p.precio) +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div><p class="note">Datos genéricos de referencia por tipo de producto. Para un producto comercial usa su ficha técnica.</p></div>';
    $('#t-biblio').innerHTML = h;
  }

  /* ---------- estereograma ---------- */
  function stereoSVG() {
    var G = E.GEO,
      Rr = 130,
      c = 150,
      W = 300,
      F = (D.estructuras || []).filter(G.valida),
      col = ['#E07B22', '#2F6FD6', '#16A09A', '#8A4FD1', '#D9476A', '#7FC241'];
    var s =
      '<svg viewBox="0 0 ' +
      W +
      ' ' +
      W +
      '" role="img" aria-label="Red estereográfica de igual área, hemisferio inferior"><circle cx="' +
      c +
      '" cy="' +
      c +
      '" r="' +
      Rr +
      '" fill="var(--surface2)" stroke="var(--ink)" stroke-width="1.5"/>';
    for (var a = 0; a < 360; a += 10) {
      var o = G.proy(a, 0, Rr),
        i = G.proy(a, 0, Rr * (a % 90 ? 0.96 : 0.9));
      s +=
        '<line x1="' +
        (c + i[0]) +
        '" y1="' +
        (c + i[1]) +
        '" x2="' +
        (c + o[0]) +
        '" y2="' +
        (c + o[1]) +
        '" stroke="var(--mute)" stroke-width="1"/>';
    }
    s +=
      '<text x="' +
      c +
      '" y="12" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="12" fill="var(--ink)">N</text><line x1="' +
      c +
      '" y1="' +
      (c - 4) +
      '" x2="' +
      c +
      '" y2="' +
      (c + 4) +
      '" stroke="var(--mute)"/><line x1="' +
      (c - 4) +
      '" y1="' +
      c +
      '" x2="' +
      (c + 4) +
      '" y2="' +
      c +
      '" stroke="var(--mute)"/>';
    var rb = LHm() ? +D.rumbo || 0 : +D.geom.rumbo || 0;
    if (LHm()) {
      var hw = G.circuloMayor(D.veta.dip, (rb + 90) % 360, Rr);
      s +=
        '<polyline fill="none" stroke="var(--ink)" stroke-width="3" stroke-dasharray="7 5" points="' +
        hw
          .map(function (p) {
            return (c + p[0]).toFixed(1) + ',' + (c + p[1]).toFixed(1);
          })
          .join(' ') +
        '"/>';
    } else {
      var e1 = G.proy(rb, 0, Rr),
        e2 = G.proy((rb + 180) % 360, 0, Rr);
      s +=
        '<line x1="' +
        (c + e1[0]) +
        '" y1="' +
        (c + e1[1]) +
        '" x2="' +
        (c + e2[0]) +
        '" y2="' +
        (c + e2[1]) +
        '" stroke="var(--ink)" stroke-width="3" stroke-dasharray="7 5"/>';
    }
    F.forEach(function (f, i) {
      var gc = G.circuloMayor(+f.dip, +f.dd, Rr),
        pl = G.polo(+f.dip, +f.dd),
        pp = G.proy(pl.trend, pl.plunge, Rr),
        cc = col[i % col.length];
      s +=
        '<polyline fill="none" stroke="' +
        cc +
        '" stroke-width="2.2" points="' +
        gc
          .map(function (p) {
            return (c + p[0]).toFixed(1) + ',' + (c + p[1]).toFixed(1);
          })
          .join(' ') +
        '"/><circle cx="' +
        (c + pp[0]) +
        '" cy="' +
        (c + pp[1]) +
        '" r="5" fill="' +
        cc +
        '" stroke="var(--surface)" stroke-width="1.5"/><text x="' +
        (c + pp[0] + 7) +
        '" y="' +
        (c + pp[1] - 6) +
        '" font-family="IBM Plex Mono,monospace" font-size="11" fill="' +
        cc +
        '">' +
        esc(f.nombre || 'J' + (i + 1)) +
        '</text>';
    });
    return s + '</svg>';
  }
  function estrPanel() {
    var F = (D.estructuras || []).filter(E.GEO.valida);
    if (!F.length)
      return '<div class="panel"><div class="ph"><h3>Estructuras</h3></div><div class="empty">Agrega las familias de discontinuidades en el paso 2 para ver el estereograma y su efecto en el diseño.</div></div>';
    var h =
      '<div class="panel"><div class="ph"><h3>Estereograma · igual área, hemisferio inferior</h3></div><div class="g2" style="align-items:center"><div class="chart" style="max-width:340px;margin:0 auto">' +
      stereoSVG() +
      '<div class="legend"><span><i style="background:var(--ink);border-radius:0;height:3px;width:16px"></i>' +
      (LHm() ? 'Caja techo del tajo' : 'Eje de la labor') +
      '</span><span>● polo de la familia</span></div></div><div>';
    if (LHm()) {
      var M = R.M,
        a = M.auto || E.GEO.analizarTajo(D.estructuras, +D.rumbo || 0, D.veta.dip);
      h +=
        '<div class="tbl"><table><thead><tr><th>Familia</th><th class="n">Buz./Dir.</th><th class="n">Ángulo con la caja</th><th class="n">Factor B</th></tr></thead><tbody>' +
        a.fams
          .map(function (x) {
            return (
              '<tr><td>' +
              esc(x.nombre) +
              (a.crit && a.crit.i === x.i ? ' <span class="pill aviso">crítica</span>' : '') +
              '</td><td class="n">' +
              x.dip +
              '°/' +
              String(Math.round(x.dd)).padStart(3, '0') +
              '°</td><td class="n">' +
              f0(x.ang) +
              '°</td><td class="n">' +
              f2(x.B) +
              '</td></tr>'
            );
          })
          .join('') +
        '</tbody></table></div>' +
        '<p class="note">' +
        (D.veta.auto
          ? 'Mathews usa B = ' +
            f2(M.B) +
            ' y C = ' +
            f2(M.C) +
            ' (' +
            esc(a.modoC) +
            ') calculados con las estructuras.'
          : 'Con estas estructuras: B = ' +
            f2(a.B) +
            ', C = ' +
            f2(a.C) +
            ' (' +
            esc(a.modoC) +
            '). Actívalo en el paso 2 para usarlos en Mathews.') +
        ' Una familia casi paralela a la caja techo (B ≈ 0,2–0,3) es la orientación más desfavorable.</p>';
    } else {
      h +=
        '<div class="tbl"><table><thead><tr><th>Familia</th><th class="n">Buz./Dir.</th><th class="n">Ángulo con el eje</th><th>Efecto</th></tr></thead><tbody>' +
        R.estr
          .map(function (x) {
            return (
              '<tr><td>' +
              esc(x.nombre) +
              '</td><td class="n">' +
              x.dip +
              '°/' +
              String(Math.round(x.dd)).padStart(3, '0') +
              '°</td><td class="n">' +
              f0(x.angEje) +
              '°</td><td><span class="pill ' +
              (x.clase === 'favorable' ? 'ok' : x.clase === 'regular' ? 'aviso' : 'error') +
              '">' +
              esc(x.clase) +
              '</span>' +
              (x.zona !== '—' ? ' ' + esc(x.zona) : '') +
              '</td></tr>'
            );
          })
          .join('') +
        '</tbody></table></div>' +
        '<p class="note">Familias empinadas casi paralelas al eje abren los hastiales; las sub-horizontales sueltan la corona. La sobreexcavación estimada se multiplica por ' +
        f2(R.dano.factorEstr) +
        ' por la estructura más desfavorable.</p>';
    }
    return h + '</div></div></div>';
  }

  /* ---------- barrenación larga: vistas ---------- */
  function ringSVG(t) {
    var RR = S.ringSel != null && R.anillos && R.anillos[S.ringSel] ? R.anillos[S.ringSel].R : R;
    var d = RR.d,
      Z = RR.Z,
      b = d.bloque,
      gi = d.galInf,
      gs = d.galSup,
      top = b.H + gs.H;
    var xs = [
        Z.izq(0) - gi.W / 2 - 1,
        Z.izq(top) - 1,
        -gi.W / 2 - 1,
        Z.der(0) + 1,
        Z.der(top) + gs.W / 2 + 1,
        gi.W / 2 + 1
      ],
      x0 = Math.min.apply(null, xs),
      x1 = Math.max.apply(null, xs),
      y0 = -0.8,
      y1 = top + 0.8;
    var k = Math.min(900 / (x1 - x0), 620 / (y1 - y0)),
      W = (x1 - x0) * k,
      H = (y1 - y0) * k;
    function X(x) {
      return (x - x0) * k;
    }
    function Y(y) {
      return (y1 - y) * k;
    }
    var s =
      '<svg viewBox="0 0 ' +
      W.toFixed(0) +
      ' ' +
      H.toFixed(0) +
      '" id="svgS" role="img" aria-label="Sección transversal del anillo"><rect width="100%" height="100%" fill="#2a231b"/>';
    // veta
    s +=
      '<polygon points="' +
      [
        [Z.izq(0), 0],
        [Z.der(0), 0],
        [Z.der(top), top],
        [Z.izq(top), top]
      ]
        .map(function (p) {
          return X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1);
        })
        .join(' ') +
      '" fill="#7a6a45" fill-opacity=".55"/>';
    // ELOS
    [
      [Z.izq, -RR.elos.hw],
      [Z.der, RR.elos.fw]
    ].forEach(function (e) {
      var f = e[0],
        o = e[1];
      s +=
        '<line x1="' +
        X(f(Z.y0) + o) +
        '" y1="' +
        Y(Z.y0) +
        '" x2="' +
        X(f(Z.y1) + o) +
        '" y2="' +
        Y(Z.y1) +
        '" stroke="#e5484d" stroke-dasharray="6 5" stroke-width="2"/>';
    });
    // zona de diseño
    s +=
      '<polygon points="' +
      Z.poly
        .map(function (p) {
          return X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1);
        })
        .join(' ') +
      '" fill="none" stroke="#ffd36b" stroke-dasharray="8 6" stroke-width="2"/>';
    // galerías
    var cxS = (Z.izq(b.H) + Z.der(b.H)) / 2;
    s +=
      '<rect x="' +
      X(-gi.W / 2) +
      '" y="' +
      Y(gi.H) +
      '" width="' +
      gi.W * k +
      '" height="' +
      gi.H * k +
      '" fill="#1b1712" stroke="#C9B79C" stroke-width="2"/><rect x="' +
      X(cxS - gs.W / 2) +
      '" y="' +
      Y(top) +
      '" width="' +
      gs.W * k +
      '" height="' +
      gs.H * k +
      '" fill="#1b1712" stroke="#C9B79C" stroke-width="2"/>';
    s +=
      '<g font-family="IBM Plex Mono,monospace" font-size="12" fill="#d9cdbb"><text x="' +
      X(0) +
      '" y="' +
      (Y(gi.H / 2) + 4) +
      '" text-anchor="middle">Nivel inferior</text><text x="' +
      X(cxS) +
      '" y="' +
      (Y(top - gs.H / 2) + 4) +
      '" text-anchor="middle">Nivel superior</text>' +
      '<text x="' +
      (X(Z.der(Z.y0 + Z.banco / 2)) + 10) +
      '" y="' +
      Y(Z.y0 + Z.banco / 2) +
      '">BAJO</text><text x="' +
      (X(Z.izq(Z.y0 + Z.banco / 2)) - 10) +
      '" y="' +
      Y(Z.y0 + Z.banco / 2) +
      '" text-anchor="end">ALTO</text>' +
      '<text x="' +
      (X(Z.izq(Z.y0 + Z.banco * 0.3) - RR.elos.hw) - 8) +
      '" y="' +
      Y(Z.y0 + Z.banco * 0.3) +
      '" text-anchor="end" fill="#e5484d">ELOS ' +
      f2(RR.elos.hw) +
      ' m</text></g>';
    // taladros
    var maxKg = RR.A.holes.reduce(function (m, h) {
      return Math.max(m, h.kg);
    }, 0.01);
    var rkS = E.LH.rangoSalida(RR.A.holes);
    RR.A.holes.forEach(function (h, i) {
      var ux = (h.x1 - h.x0) / h.len,
        uy = (h.y1 - h.y0) / h.len,
        tx = h.x0 + ux * h.taco,
        ty = h.y0 + uy * h.taco,
        ti = h.tacoInf || 0,
        ex = h.x1 - ux * ti,
        ey = h.y1 - uy * ti,
        ms = rkS[i] * D.disparo.msTal,
        lit = t != null && t >= ms,
        col =
          S.modo === 'periodo'
            ? PCOL[i % PCOL.length]
            : S.modo === 'carga'
              ? 'rgba(224,123,34,' + (0.35 + (0.65 * h.kg) / maxKg).toFixed(2) + ')'
              : '#E07B22';
      s +=
        '<g data-h="' +
        i +
        '" style="cursor:pointer"><line x1="' +
        X(h.x0) +
        '" y1="' +
        Y(h.y0) +
        '" x2="' +
        X(tx) +
        '" y2="' +
        Y(ty) +
        '" stroke="#9aa4ab" stroke-width="3"/><line x1="' +
        X(tx) +
        '" y1="' +
        Y(ty) +
        '" x2="' +
        X(ex) +
        '" y2="' +
        Y(ey) +
        '" stroke="' +
        col +
        '" stroke-width="' +
        (S.sel === i ? 7 : 5) +
        '" stroke-opacity="' +
        (t != null && !lit ? 0.3 : 1) +
        '"/>' +
        (ti > 0
          ? '<line x1="' +
            X(ex) +
            '" y1="' +
            Y(ey) +
            '" x2="' +
            X(h.x1) +
            '" y2="' +
            Y(h.y1) +
            '" stroke="#c9b79c" stroke-width="5"/>'
          : '') +
        (h.carg > 0 && h.cebo != null
          ? '<circle cx="' + X(h.x0 + ux * h.cebo) + '" cy="' + Y(h.y0 + uy * h.cebo) + '" r="3.5" fill="#ffd36b"/>'
          : '') +
        (lit && t - ms < 150
          ? '<circle cx="' + X(h.x1) + '" cy="' + Y(h.y1) + '" r="16" fill="#ffd36b" fill-opacity=".6"/>'
          : '') +
        '<circle cx="' +
        X(h.x1) +
        '" cy="' +
        Y(h.y1) +
        '" r="5" fill="' +
        (h.conecta ? '#5ad1a0' : '#fff') +
        '"/><text x="' +
        (X(h.x1) + 7) +
        '" y="' +
        (Y(h.y1) - 6) +
        '" font-family="IBM Plex Mono,monospace" font-size="12" fill="#fff">' +
        h.id +
        (S.modo === 'carga' ? ' · ' + f0(h.kg) + ' kg' : S.modo === 'periodo' ? ' · ' + ms + ' ms' : '') +
        '</text></g>';
    });
    if (RR.A.huecoP)
      s +=
        '<g stroke="#ff4d4d" stroke-width="3"><line x1="' +
        (X(RR.A.huecoP[0]) - 7) +
        '" y1="' +
        (Y(RR.A.huecoP[1]) - 7) +
        '" x2="' +
        (X(RR.A.huecoP[0]) + 7) +
        '" y2="' +
        (Y(RR.A.huecoP[1]) + 7) +
        '"/><line x1="' +
        (X(RR.A.huecoP[0]) + 7) +
        '" y1="' +
        (Y(RR.A.huecoP[1]) - 7) +
        '" x2="' +
        (X(RR.A.huecoP[0]) - 7) +
        '" y2="' +
        (Y(RR.A.huecoP[1]) + 7) +
        '"/></g>';
    s +=
      '<circle cx="' +
      X(RR.A.col.x) +
      '" cy="' +
      Y(RR.A.col.y) +
      '" r="7" fill="#ffd36b"/><text x="' +
      (X(RR.A.col.x) + 10) +
      '" y="' +
      (Y(RR.A.col.y) + 4) +
      '" font-family="IBM Plex Mono,monospace" font-size="11" fill="#ffd36b">pivote</text>';
    return s + '</svg>';
  }
  function plantaSVG() {
    var d = (R && R.d) || D,
      b = d.bloque,
      p = d.perf,
      W = 900,
      H = 170,
      pad = 20,
      k = (W - 2 * pad) / b.largo,
      slot = Math.min(b.largo, +d.disparo.slot || 0);
    var s =
      '<svg viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" role="img" aria-label="Planta del tajo"><rect width="100%" height="100%" fill="var(--surface2)"/><rect x="' +
      pad +
      '" y="50" width="' +
      (W - 2 * pad) +
      '" height="70" fill="#7a6a45" fill-opacity=".35" stroke="var(--line)"/>';
    if (slot)
      s +=
        '<rect x="' +
        pad +
        '" y="50" width="' +
        slot * k +
        '" height="70" fill="#1b1712" fill-opacity=".85"/><text x="' +
        (pad + (slot * k) / 2) +
        '" y="40" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="11" fill="var(--mute)">vacío ' +
        f1(slot) +
        ' m</text>';
    for (var i = 0; i < R.nAn; i++) {
      var x = pad + (slot + p.B * (i + 1)) * k;
      if (x > W - pad) break;
      var shot = i < R.nDisp;
      s +=
        '<line x1="' +
        x +
        '" y1="50" x2="' +
        x +
        '" y2="120" stroke="' +
        (shot ? 'var(--warm)' : 'var(--mute)') +
        '" stroke-width="' +
        (shot ? 3 : 1.2) +
        '"/>' +
        (i < R.nDisp
          ? '<text x="' +
            x +
            '" y="138" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="11" fill="var(--warm)">A' +
            (i + 1) +
            '</text>'
          : '');
    }
    s +=
      '<text x="' +
      (W - pad) +
      '" y="160" text-anchor="end" font-family="IBM Plex Mono,monospace" font-size="11" fill="var(--mute)">tajo ' +
      f0(b.largo) +
      ' m · ' +
      R.nAn +
      ' anillos a ' +
      f2(p.B) +
      ' m · este disparo: ' +
      R.nDisp +
      ' anillos</text>';
    return s + '</svg>';
  }
  function mathewsSVG() {
    var M = R.M,
      W = 420,
      H = 230,
      pl = 44,
      pb = 34,
      pt = 10,
      pr = 10;
    function X(hr) {
      return pl + (hr / 20) * (W - pl - pr);
    }
    function Y(n) {
      return H - pb - ((Math.log10(Math.max(n, 0.1)) + 1) / 4) * (H - pt - pb);
    }
    var s =
      '<svg viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" role="img" aria-label="Gráfico de estabilidad de Mathews"><g font-family="IBM Plex Mono,monospace" font-size="10" fill="var(--mute)">';
    [0, 5, 10, 15, 20].forEach(function (x) {
      s +=
        '<line x1="' +
        X(x) +
        '" x2="' +
        X(x) +
        '" y1="' +
        pt +
        '" y2="' +
        (H - pb) +
        '" stroke="var(--line2)"/><text x="' +
        X(x) +
        '" y="' +
        (H - pb + 14) +
        '" text-anchor="middle">' +
        x +
        '</text>';
    });
    [0.1, 1, 10, 100, 1000].forEach(function (n) {
      s +=
        '<line x1="' +
        pl +
        '" x2="' +
        (W - pr) +
        '" y1="' +
        Y(n) +
        '" y2="' +
        Y(n) +
        '" stroke="var(--line2)"/><text x="' +
        (pl - 5) +
        '" y="' +
        (Y(n) + 3) +
        '" text-anchor="end">' +
        n +
        '</text>';
    });
    s +=
      '<text x="' +
      (W + pl) / 2 +
      '" y="' +
      (H - 4) +
      '" text-anchor="middle">radio hidráulico (m)</text><text x="11" y="' +
      (H - pb) / 2 +
      '" transform="rotate(-90 11 ' +
      (H - pb) / 2 +
      ')" text-anchor="middle">N\'</text></g>';
    function curve(a, b2, c) {
      var pts = [];
      for (var n = 0.1; n <= 1000; n *= 1.25) {
        var hr = a * Math.pow(n, b2);
        if (hr <= 20) pts.push(X(hr).toFixed(1) + ',' + Y(n).toFixed(1));
      }
      return '<polyline fill="none" stroke="' + c + '" stroke-width="2" points="' + pts.join(' ') + '"/>';
    }
    s += curve(2.2, 0.31, 'var(--ok)') + curve(4.4, 0.29, 'var(--bad)');
    s +=
      '<g font-family="IBM Plex Mono,monospace" font-size="10"><text x="' +
      X(1.5) +
      '" y="' +
      Y(300) +
      '" fill="var(--ok)">estable</text><text x="' +
      X(13) +
      '" y="' +
      Y(0.4) +
      '" fill="var(--bad)">hundimiento</text></g>';
    if (M.Np > 0)
      s +=
        '<circle cx="' +
        X(Math.min(20, M.HR)) +
        '" cy="' +
        Y(M.Np) +
        '" r="7" fill="var(--warm)" stroke="var(--surface)" stroke-width="2"/>';
    return s + '</svg>';
  }
  function vDisenoLH() {
    var est = R.estado === 'conforme' ? 'ok' : R.estado === 'revisar' ? 'error' : 'aviso',
      nok = R.alertas.length - R.nAvisos,
      d = D;
    var h =
      '<div class="panel estado ' +
      est +
      '"><span class="dot ' +
      est +
      '"></span><h3>' +
      (R.estado === 'conforme' ? 'Diseño conforme' : R.estado === 'revisar' ? 'Revisar diseño' : 'Ajuste menor') +
      '</h3>' +
      (R.nAvisos ? '<span class="pill ' + est + '">' + R.nAvisos + ' a revisar</span>' : '') +
      '<span class="pill ok">' +
      nok +
      ' en rango</span><span class="r mute" style="margin-left:auto;font-size:12.5px">' +
      (S.dirty ? 'Cambios sin guardar' : S.id ? 'Guardado en la mina' : 'Sin guardar') +
      '</span></div>';
    h +=
      '<div class="kpis"><div class="kpi a"><div class="l">Toneladas por disparo</div><div class="v">' +
      f0(R.tonDisp) +
      '<small>t</small></div><div class="s">' +
      R.nDisp +
      ' anillos' +
      (d.disparo.conCuna ? ' + cuña' : '') +
      ' · ' +
      f0(R.tonAn) +
      ' t/anillo</div></div>' +
      '<div class="kpi b"><div class="l">Factor de potencia · anillo</div><div class="v">' +
      f2(R.pfAn) +
      '<small>kg/t</small></div><div class="s">objetivo ' +
      f2(R.pfObj) +
      ' · disparo ' +
      f2(R.pfDisp) +
      ' kg/t</div></div>' +
      '<div class="kpi"><div class="l">Taladros por anillo</div><div class="v">' +
      R.A.holes.length +
      '</div><div class="s">' +
      f1(R.A.metros) +
      ' m/anillo · hueco ' +
      f2(R.A.hueco / d.perf.E) +
      '×E</div></div>' +
      '<div class="kpi"><div class="l">Explosivo por disparo</div><div class="v">' +
      f0(R.kgDisp) +
      '<small>kg</small></div><div class="s">' +
      f0(R.kgRet) +
      ' kg por retardo</div></div>' +
      '<div class="kpi"><div class="l">Dilución</div><div class="v">' +
      f1(R.dil) +
      '<small>%</small></div><div class="s">ley diluida ' +
      f2(R.leyDil) +
      ' g/t</div></div>' +
      '<div class="kpi"><div class="l">Costo</div><div class="v">' +
      f2(R.costo.porT) +
      '<small>USD/t</small></div><div class="s">' +
      f0(R.costo.total) +
      ' USD por disparo</div></div></div>';
    h +=
      '<div class="grid6"><div><div class="l">ELOS alto / bajo</div><div class="v">' +
      f2(R.elos.hw) +
      ' / ' +
      f2(R.elos.fw) +
      ' m</div></div><div><div class="l">Mathews N\' · RH</div><div class="v">' +
      (R.M.Np > 0 ? f1(R.M.Np) + ' · ' + f1(R.M.HR) + ' m' : 'sin datos') +
      '</div></div><div><div class="l">Estabilidad</div><div class="v">' +
      esc(R.M.estado) +
      '</div></div><div><div class="l">Burden sugerido</div><div class="v">' +
      f2(R.Bsug) +
      ' m</div></div>' +
      '<div><div class="l">Cuña burden/Øeq</div><div class="v">' +
      (d.cuna.tipo === 'alivio' ? f2(R.cuna.ratio) + '×' : '—') +
      '</div></div><div><div class="l">Vibración</div><div class="v">' +
      f0(R.ppv) +
      ' mm/s</div></div><div><div class="l">Esponjamiento</div><div class="v">' +
      (R.esp.ok ? 'cabe' : 'no cabe') +
      ' (' +
      f0(R.esp.vacio) +
      '/' +
      f0(R.esp.necesita) +
      ' m³)</div></div><div><div class="l">Mineral del tajo</div><div class="v">' +
      f0(R.minBloque) +
      ' t</div></div></div>';
    if (R.frag) {
      var Fr = R.frag,
        Fd = D.frag || {},
        cal = Fr.cal;
      h +=
        '<div class="panel chart"><div class="ph"><h3>Fragmentación estimada del anillo</h3><span class="r pill ' +
        (Fr.sobre <= 10 ? 'ok' : 'aviso') +
        '">P80 ' +
        f1(Fr.P80) +
        ' cm</span></div>' +
        lineChart({
          title: 'Curva granulométrica',
          xlog: true,
          xmin: 2,
          xmax: 200,
          ymin: 0,
          ymax: 100,
          xt: [2, 5, 10, 20, 50, 100, 200],
          yt: [0, 20, 40, 60, 80, 100],
          xl: 'tamaño (cm, escala log)',
          yl: '% pasante',
          series: [
            {
              c: 'var(--accent)',
              p: (function () {
                var a = [];
                for (var x = 2; x <= 200; x *= 1.2)
                  a.push([x, 100 * (1 - Math.exp(-0.693 * Math.pow(x / Fr.X50, Fr.n)))]);
                return a;
              })()
            }
          ],
          hl: [{ y: 80, c: 'var(--mute)', t: 'P80' }]
        }) +
        '<div class="grid6" style="margin-top:8px"><div><div class="l">P50</div><div class="v">' +
        f1(Fr.X50) +
        ' cm</div></div><div><div class="l">P80</div><div class="v">' +
        f1(Fr.P80) +
        ' cm</div></div><div><div class="l">Sobretamaño > ' +
        f0(Fr.over) +
        ' cm</div><div class="v">' +
        f1(Fr.sobre) +
        ' %</div></div><div><div class="l">Uniformidad n</div><div class="v">' +
        f2(Fr.n) +
        '</div></div><div><div class="l">Factor de carga</div><div class="v">' +
        f2(Fr.K) +
        ' kg/m³</div></div><div><div class="l">Factor de roca A</div><div class="v">' +
        f1(Fr.A) +
        (cal ? ' (cal.)' : '') +
        '</div></div></div>' +
        (Fr.band
          ? '<p class="note">' +
            (cal.nMed < 3 ? 'Con 2 disparos el rango es orientativo; con 5 o más ya es confiable. ' : '') +
            'Rango esperado (8 de cada 10 disparos): P80 ' +
            f1(Fr.band.lo) +
            ' a ' +
            f1(Fr.band.hi) +
            ' cm; en un disparo malo el sobretamaño llega a ' +
            f1(Fr.band.sobreHi) +
            ' %.</p>'
          : '') +
        (cal
          ? '<p class="note">' +
            (cal.nMed >= 2
              ? 'Calibrado con ' + cal.nMed + ' disparos medidos'
              : 'Calibrado con el P80 medido de ' +
                f1(cal.p80) +
                ' cm (malla ' +
                f2(cal.B) +
                ' × ' +
                f2(cal.E) +
                ' m)') +
            ': factor de roca ' +
            f1(cal.A0) +
            ' → ' +
            f1(cal.A) +
            (cal.nF && Math.abs(cal.nF - 1) > 0.02 ? ', uniformidad ×' + f2(cal.nF) + ' (por X50 medido)' : '') +
            (cal.nMed >= 2 ? ', dispersión ±' + f0(Math.sqrt(Math.exp(cal.sigma * cal.sigma) - 1) * 100) + ' %' : '') +
            '. Los cambios de malla, diámetro o explosivo se predicen con esta roca. <button class="btn g sm" data-a="fragQuitar">Quitar calibración</button></p>' +
            fragResTabla()
          : (function () {
              var M = fmedLista().filter(function (m) {
                return +m.p80 > 0;
              });
              if (!M.length)
                return '<p class="note">Kuz-Ram (Cunningham) sin calibrar: en tajos suele subestimar el P80 a la mitad o menos. Anota en el paso 4 el P80 medido de tus disparos (fotos de la pila) y pulsa «Calibrar».</p>';
              var pm = Math.exp(
                M.reduce(function (a, m) {
                  return a + Math.log(+m.p80);
                }, 0) / M.length
              );
              return (
                '<p class="note warn">Medido en ' +
                M.length +
                ' disparo' +
                (M.length > 1 ? 's' : '') +
                ': P80 ' +
                (M.length > 1 ? 'promedio ' : '') +
                f1(pm) +
                ' cm; Kuz-Ram teórico: ' +
                f1(Fr.P80) +
                ' cm (' +
                (Fr.P80 < pm ? 'subestima' : 'sobrestima') +
                ' ' +
                f0((Math.abs(pm - Fr.P80) / pm) * 100) +
                ' %). <button class="btn sm" data-a="fragCal">Calibrar con ' +
                M.length +
                ' disparo' +
                (M.length > 1 ? 's' : '') +
                '</button></p>'
              );
            })()) +
        '</div></div>';
    }
    h +=
      '<div class="panel"><div class="ph"><h3>' +
      (S.ringSel != null && R.anillos && R.anillos[S.ringSel]
        ? 'Sección del anillo A' + R.anillos[S.ringSel].n + ' · veta ' + f2(R.anillos[S.ringSel].w) + ' m'
        : 'Sección del anillo tipo') +
      ' · ' +
      f1(d.bloque.H) +
      ' m entre niveles</h3><span class="r seg" id="modos">' +
      [
        ['tipo', 'Tipo'],
        ['periodo', 'Tiempo'],
        ['carga', 'Carga']
      ]
        .map(function (m) {
          return (
            '<button type="button" data-m="' +
            m[0] +
            '"' +
            (S.modo === m[0] ? ' class="on"' : '') +
            '>' +
            m[1] +
            '</button>'
          );
        })
        .join('') +
      '</span></div>' +
      '<div class="scheme" id="scheme">' +
      ringSVG(S.sim ? S.sim.t : null) +
      '</div><div class="legend"><span><i style="background:#E07B22"></i>Columna cargada</span><span><i style="background:#9aa4ab"></i>Taco</span><span><i style="background:#7a6a45"></i>Veta</span><span><i style="background:transparent;border:2px dashed #ffd36b"></i>Zona de diseño</span><span><i style="background:transparent;border:2px dashed #e5484d"></i>Sobrerotura esperada (ELOS)</span><span><i style="background:#ff4d4d"></i>Punto más lejano a una carga</span></div>' +
      '<div class="player noprint"><button class="btn sm" type="button" data-a="sim">' +
      (S.sim && S.sim.run ? 'Pausa' : 'Simular anillo') +
      '</button><button class="btn g sm" type="button" data-a="simreset">Reiniciar</button><span class="t" id="simT">' +
      (S.sim ? f0(S.sim.t) + ' ms' : '0 ms') +
      '</span></div><div class="hinfo" id="hinfo">' +
      holeInfoLH() +
      '</div></div>';
    h += '<div class="panel chart"><div class="ph"><h3>Planta del tajo</h3></div>' + plantaSVG() + '</div>';
    if (R.anillos) {
      var T = R.totVar,
        mxW = Math.max.apply(
          null,
          R.anillos.map(function (a) {
            return a.w;
          })
        );
      h +=
        '<div class="panel"><div class="ph"><h3>Anillos del tajo · veta variable</h3><small class="mute">' +
        R.anillos.length +
        ' anillos · toca uno para ver su sección</small>' +
        (S.ringSel != null ? '<button class="r btn g sm" data-a="ring" data-i="">Ver anillo tipo</button>' : '') +
        '</div>' +
        '<div class="kpis" style="margin-bottom:10px"><div class="kpi a"><div class="l">Mineral del tajo</div><div class="v">' +
        f0(T.t) +
        '<small>t</small></div><div class="s">ley ' +
        f2(T.ley) +
        ' g/t</div></div><div class="kpi b"><div class="l">Factor de potencia</div><div class="v">' +
        f2(T.pf) +
        '<small>kg/t</small></div><div class="s">' +
        f0(T.kg) +
        ' kg · ' +
        f0(T.m) +
        ' m perforados</div></div><div class="kpi"><div class="l">Dilución del tajo</div><div class="v">' +
        f1(T.dil) +
        '<small>%</small></div><div class="s">' +
        f0(T.est) +
        ' t de estéril</div></div><div class="kpi"><div class="l">Ley diluida</div><div class="v">' +
        f2(T.leyDil) +
        '<small>g/t</small></div><div class="s">contenido ' +
        f0(((T.t + T.est) * T.leyDil) / 31.1035) +
        ' oz</div></div></div>' +
        '<svg viewBox="0 0 900 120" role="img" aria-label="Potencia de la veta por anillo" style="width:100%;height:auto;display:block">' +
        R.anillos
          .map(function (a, i) {
            var w = 860 / R.anillos.length,
              x = 20 + i * w,
              hh = (a.w / mxW) * 80,
              bad = a.hueco > 0.8 * D.perf.E || a.pf < R.pfObj * 0.6 || a.pf > R.pfObj * 1.7;
            return (
              '<g data-a="ring" data-i="' +
              i +
              '" style="cursor:pointer"><rect x="' +
              (x + 1) +
              '" y="' +
              (95 - hh) +
              '" width="' +
              (w - 2) +
              '" height="' +
              hh +
              '" fill="' +
              (S.ringSel === i ? 'var(--accent)' : bad ? 'var(--bad)' : 'var(--warm)') +
              '" fill-opacity="' +
              (S.ringSel === i ? 1 : 0.75) +
              '"/><text x="' +
              (x + w / 2) +
              '" y="112" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="10" fill="var(--mute)">A' +
              a.n +
              '</text></g>'
            );
          })
          .join('') +
        '</svg>' +
        '<div class="tbl" style="margin-top:8px"><table><thead><tr><th>Anillo</th><th class="n">Posición</th><th class="n">Potencia</th><th class="n">Buz.</th><th class="n">Taladros</th><th class="n">Metros</th><th class="n">kg</th><th class="n">t</th><th class="n">kg/t</th><th class="n">Dilución</th><th class="n">Ley dil.</th></tr></thead><tbody>' +
        R.anillos
          .map(function (a, i) {
            var bad = a.hueco > 0.8 * D.perf.E || a.pf < R.pfObj * 0.6 || a.pf > R.pfObj * 1.7;
            return (
              '<tr data-a="ring" data-i="' +
              i +
              '" style="cursor:pointer' +
              (S.ringSel === i ? ';background:var(--accent-soft)' : '') +
              '"><td>A' +
              a.n +
              (bad ? ' <span class="pill aviso">revisar</span>' : '') +
              '</td><td class="n">' +
              f1(a.x) +
              ' m</td><td class="n">' +
              f2(a.w) +
              ' m</td><td class="n">' +
              f0(a.dip) +
              '°</td><td class="n">' +
              a.nT +
              '</td><td class="n">' +
              f1(a.m) +
              '</td><td class="n">' +
              f0(a.kg) +
              '</td><td class="n">' +
              f0(a.t) +
              '</td><td class="n">' +
              f2(a.pf) +
              '</td><td class="n">' +
              f1(a.dil) +
              ' %</td><td class="n">' +
              f2(a.leyDil) +
              '</td></tr>'
            );
          })
          .join('') +
        '</tbody></table></div></div>';
    }
    h +=
      '<div class="panel"><div class="ph"><h3>Alertas QA/QC</h3></div><div class="alerts">' +
      R.alertas
        .slice()
        .sort(function (a, b) {
          var o = { error: 0, aviso: 1, ok: 2 };
          return o[a.nivel] - o[b.nivel];
        })
        .map(function (a) {
          return (
            '<div class="al"><span class="pill ' +
            a.nivel +
            '">' +
            (a.nivel === 'ok' ? 'OK' : a.nivel === 'aviso' ? 'AVISO' : 'REVISAR') +
            '</span><span>' +
            esc(a.txt) +
            '</span>' +
            (a.nivel !== 'ok' && a.acc ? '<small>→ ' + esc(a.acc) + '</small>' : '') +
            '</div>'
          );
        })
        .join('') +
      '</div></div>';
    h += estrPanel();
    h +=
      '<div class="g2"><div class="panel chart"><div class="ph"><h3>Estabilidad de Mathews</h3><span class="r pill ' +
      (R.M.estado === 'estable'
        ? 'ok'
        : R.M.estado === 'transición'
          ? 'aviso'
          : R.M.estado === 'sin datos'
            ? 'n'
            : 'error') +
      '">' +
      esc(R.M.estado) +
      '</span></div>' +
      mathewsSVG() +
      '<p class="note">N\' = Q\'·A·B·C; radio hidráulico de la caja techo = área / perímetro. Límites y ELOS aproximados de los gráficos publicados de Mathews y Clark & Pakalnis: calíbralos con el perfil escaneado del tajo.</p></div>' +
      '<div class="panel"><div class="ph"><h3>Dilución y ley</h3></div><div class="grid6"><div><div class="l">ELOS por estabilidad</div><div class="v">' +
      (R.M.elosHW != null ? f2(R.M.elosHW) + ' m' : '—') +
      '</div></div><div><div class="l">Sobrerotura por voladura</div><div class="v">' +
      f2(R.elos.voladura) +
      ' m</div><div class="s">' +
      (R.elos.mandaVoladura ? 'manda la voladura: baja la carga en los contactos' : 'incluida en el ELOS: no se suma') +
      '</div></div><div><div class="l">Estéril del disparo</div><div class="v">' +
      f0(R.tonEst) +
      ' t</div></div><div><div class="l">Ley diluida</div><div class="v">' +
      f2(R.leyDil) +
      ' g/t</div></div></div>' +
      '<p class="note">La dilución suma la inestabilidad de la caja (ELOS) y el daño de la voladura en los contactos. Para bajarla: taco más largo o carga desacoplada en los taladros de contacto, tajo más corto o pilares.</p></div></div>';
    var hs = E.LH.hojaSimba(R).filter(function (x) {
      return x.anillo === 1;
    });
    h +=
      '<div class="panel"><div class="ph"><h3>Anillo tipo · hoja de perforación</h3><small class="mute">ángulo desde la horizontal: 0° hacia el bajo, 180° hacia el alto</small></div><div class="tbl"><table><thead><tr><th>Taladro</th><th class="n">Ángulo</th><th class="n">Longitud</th><th class="n">Barras</th><th class="n">Collar sin carga</th><th class="n">Carga</th><th class="n">Taco fondo</th><th class="n">kg</th><th class="n">Cebos</th><th>Conecta</th><th class="n">Salida</th></tr></thead><tbody>' +
      hs
        .map(function (x) {
          return (
            '<tr><td>' +
            x.id +
            '</td><td class="n">' +
            f1(x.ang) +
            '°</td><td class="n">' +
            f2(x.len) +
            ' m</td><td class="n">' +
            (x.barras || '') +
            '</td><td class="n">' +
            f2(x.taco) +
            ' m</td><td class="n">' +
            f2(x.carg) +
            ' m</td><td class="n">' +
            (x.tacoInf ? f2(x.tacoInf) + ' m' : '—') +
            '</td><td class="n">' +
            f1(x.kg) +
            '</td><td class="n">' +
            (x.boost || 0) +
            '</td><td>' +
            (x.conecta ? 'Sí' : 'No') +
            '</td><td class="n">' +
            f0(x.ms) +
            ' ms</td></tr>'
          );
        })
        .join('') +
      '<tr class="sum"><td>Total anillo</td><td></td><td class="n">' +
      f1(R.A.metros) +
      ' m</td><td class="n">' +
      R.A.barras +
      '</td><td></td><td class="n">' +
      f1(R.A.cargado) +
      ' m</td><td></td><td class="n">' +
      f1(R.A.kg) +
      '</td><td></td><td>' +
      R.A.nConecta +
      '</td><td></td></tr></tbody></table></div></div>';
    h += panelTaladros() + panelEnergia() + panelDesv();
    $('#t-diseno').innerHTML = h;
    bindRing();
  }
  function holeInfoLH() {
    if (S.sel == null || !R.A.holes[S.sel]) return 'Toca un taladro para ver sus datos.';
    var h = R.A.holes[S.sel];
    return esc(
      h.id +
        ' · ' +
        f1(h.ang) +
        '° · ' +
        f2(h.len) +
        ' m · taco ' +
        f2(h.taco) +
        ' m · carga ' +
        f2(h.carg) +
        ' m · ' +
        f1(h.kg) +
        ' kg · desviación al fondo ±' +
        f2(h.desv) +
        ' m'
    );
  }
  function bindRing() {
    var svg = $('#svgS');
    if (!svg) return;
    svg.addEventListener('pointerdown', function (ev) {
      var g = ev.target.closest('[data-h]');
      if (g) {
        S.sel = +g.dataset.h;
        $('#hinfo').textContent = holeInfoLH();
        $('#scheme').innerHTML = ringSVG(S.sim ? S.sim.t : null);
        bindRing();
      }
    });
  }
  function vCargaLH() {
    var c = R.costo,
      grp = null;
    var hs = E.LH.hojaSimba(R, !!R.anillos);
    var h =
      '<div class="kpis"><div class="kpi a"><div class="l">Costo del disparo</div><div class="v">' +
      f0(c.total) +
      '<small>USD</small></div><div class="s">' +
      f0(c.metros) +
      ' m perforados · ' +
      c.nH +
      ' taladros</div></div><div class="kpi b"><div class="l">Costo por tonelada</div><div class="v">' +
      f2(c.porT) +
      '<small>USD/t</small></div><div class="s">incluye el estéril de la dilución</div></div><div class="kpi"><div class="l">Explosivo</div><div class="v">' +
      f0(R.kgDisp) +
      '<small>kg</small></div><div class="s">' +
      Math.ceil(R.kgDisp / 25) +
      ' sacos de 25 kg</div></div></div>';
    h +=
      '<div class="panel"><div class="ph"><h3>Desglose de costos</h3><small class="mute">precios editables en el paso 7</small></div><div class="tbl"><table><thead><tr><th>Concepto</th><th class="n">Cantidad</th><th class="n">Precio</th><th class="n">Subtotal USD</th><th>Participación</th></tr></thead><tbody>' +
      c.items
        .map(function (i) {
          var row = '';
          if (i[0] !== grp) {
            grp = i[0];
            row += '<tr class="grp"><td colspan="5">' + esc(grp) + '</td></tr>';
          }
          return (
            row +
            '<tr><td>' +
            esc(i[1]) +
            '</td><td class="n">' +
            f1(i[2]) +
            ' ' +
            esc(i[3]) +
            '</td><td class="n">' +
            f2(i[4]) +
            '</td><td class="n">' +
            f2(i[5]) +
            '</td><td><span class="bar" style="display:block;width:120px"><i style="width:' +
            (c.total ? (i[5] / c.total) * 100 : 0).toFixed(1) +
            '%"></i></span></td></tr>'
          );
        })
        .join('') +
      '<tr class="sum"><td>Total del disparo</td><td></td><td></td><td class="n">' +
      f2(c.total) +
      '</td><td></td></tr></tbody></table></div><p class="note">El costo del estéril convierte la dilución en dinero: cada tonelada de caja que entra al disparo se acarrea y se procesa sin aportar oro.</p></div>';
    h +=
      '<div class="panel"><div class="ph"><h3>Hoja de perforación y carga · Simba' +
      (R.anillos ? ' · ' + R.anillos.length + ' anillos del tajo' : '') +
      '</h3><button class="r btn g sm" data-a="imprimir">Imprimir hoja</button></div><div class="tbl"><table><thead><tr><th>Anillo</th><th>Taladro</th><th class="n">Ángulo</th><th class="n">Longitud</th><th class="n">Barras</th><th class="n">Collar s/c</th><th class="n">Carga</th><th class="n">Taco fondo</th><th class="n">kg</th><th class="n">Cebos</th><th>Conecta</th><th class="n">Salida</th></tr></thead><tbody>' +
      hs
        .map(function (x) {
          return (
            '<tr><td>A' +
            x.anillo +
            '</td><td>' +
            x.id +
            '</td><td class="n">' +
            f1(x.ang) +
            '°</td><td class="n">' +
            f2(x.len) +
            '</td><td class="n">' +
            (x.barras || '') +
            '</td><td class="n">' +
            f2(x.taco) +
            '</td><td class="n">' +
            f2(x.carg) +
            '</td><td class="n">' +
            (x.tacoInf ? f2(x.tacoInf) : '—') +
            '</td><td class="n">' +
            f1(x.kg) +
            '</td><td class="n">' +
            (x.boost || 0) +
            '</td><td>' +
            (x.conecta ? 'Sí' : 'No') +
            '</td><td class="n">' +
            f0(x.ms) +
            ' ms</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div></div>';
    h +=
      '<div class="panel"><div class="ph"><h3>Vale de salida del polvorín</h3></div><div class="tbl"><table><thead><tr><th>Material</th><th>Descripción</th><th class="n">Cantidad</th></tr></thead><tbody><tr><td>Explosivo</td><td>' +
      esc(R.prod.nombre) +
      ' (granel)</td><td class="n">' +
      f0(R.kgDisp) +
      ' kg</td></tr><tr><td>Iniciación</td><td>Detonadores ' +
      (D.disparo.serie === 'ELEC' ? 'electrónicos' : 'no eléctricos de periodo largo') +
      '</td><td class="n">' +
      c.nH +
      ' u</td></tr><tr><td>Iniciación</td><td>Boosters / cebos</td><td class="n">' +
      c.nH +
      ' u</td></tr><tr><td>Iniciación</td><td>Línea de inicio</td><td class="n">1 juego</td></tr></tbody></table></div></div>';
    $('#t-carga').innerHTML = h;
  }
  /* ---------- onda elemental (signature hole) ---------- */
  var OD = {
    fuente: 'sint',
    sint: { ppv: 50, f: 100, amort: 0.12, dur: 0.08 },
    unidad: 'mm/s',
    n: 6,
    dMin: 1,
    dMax: 40,
    paso: 0.5,
    disp: 1.5,
    corridas: 40,
    modo: 'pvs',
    sel: null,
    ini: null,
    fin: null,
    Q0: null,
    D0: null,
    Q: null,
    D: null
  };
  try {
    var lo = JSON.parse(localStorage.getItem('svp-onda'));
    if (lo) OD = Object.assign(OD, lo, { sint: Object.assign({}, OD.sint, lo.sint || {}) });
  } catch (e) {}
  var OS = { raw: null, nombre: '', err: '', sig: null, B: null, esp: null, key: '' };
  function ondaGuardar() {
    try {
      localStorage.setItem('svp-onda', JSON.stringify(OD));
    } catch (e) {}
  }
  function ondaCalc() {
    var W = E.ONDA,
      key = JSON.stringify([
        OD.fuente,
        OD.sint,
        OD.n,
        OD.dMin,
        OD.dMax,
        OD.paso,
        OD.disp,
        OD.corridas,
        OD.modo,
        OD.ini,
        OD.fin,
        OS.nombre
      ]);
    if (key === OS.key && OS.B) return;
    OS.key = key;
    var src = OD.fuente === 'csv' && OS.raw ? OS.raw : W.sintetica(OD.sint);
    OS.sig = W.preparar(src, { ini: OD.fuente === 'csv' ? OD.ini : null, fin: OD.fuente === 'csv' ? OD.fin : null });
    OS.esp = W.espectro(OS.sig);
    OS.B = W.barrido(OS.sig, {
      n: OD.n,
      dMin: OD.dMin,
      dMax: OD.dMax,
      paso: OD.paso,
      disp: OD.disp,
      corridas: OD.corridas,
      modo: OD.modo
    });
  }
  function ofl(p, l, u, st, mi, ma, hint) {
    return (
      '<div class="fl"><span>' +
      esc(l) +
      (hint ? '<em>' + esc(hint) + '</em>' : '') +
      '</span><span class="u"><input type="number" data-o="' +
      p +
      '" step="' +
      st +
      '" min="' +
      mi +
      '" max="' +
      ma +
      '" value="' +
      esc(getO(p) == null ? '' : getO(p)) +
      '"><i>' +
      esc(u) +
      '</i></span></div>'
    );
  }
  function osel(p, l, opts) {
    var v = String(getO(p));
    return (
      '<div class="fl"><span>' +
      esc(l) +
      '</span><select data-o="' +
      p +
      '">' +
      opts
        .map(function (o) {
          return (
            '<option value="' +
            esc(o[0]) +
            '"' +
            (String(o[0]) === v ? ' selected' : '') +
            '>' +
            esc(o[1]) +
            '</option>'
          );
        })
        .join('') +
      '</select></div>'
    );
  }
  function getO(p) {
    return p.split('.').reduce(function (o, k) {
      return o == null ? null : o[k];
    }, OD);
  }
  function setO(p, v) {
    var ks = p.split('.'),
      o = OD;
    for (var i = 0; i < ks.length - 1; i++) o = o[ks[i]];
    o[ks[ks.length - 1]] = v;
  }
  function diezmar(arr, max) {
    if (arr.length <= max) return arr;
    var st = arr.length / max,
      out = [];
    for (var i = 0; i < max; i++) {
      var a = Math.floor(i * st),
        b = Math.floor((i + 1) * st),
        mn = arr[a],
        mx = arr[a];
      for (var j = a; j < b; j++) {
        if (arr[j][1] < mn[1]) mn = arr[j];
        if (arr[j][1] > mx[1]) mx = arr[j];
      }
      out.push(mn[0] <= mx[0] ? mn : mx);
      out.push(mn[0] <= mx[0] ? mx : mn);
    }
    return out;
  }
  function ticks(a, b, n) {
    var r = b - a,
      st = Math.pow(10, Math.floor(Math.log10(r / n || 1))),
      m =
        [1, 2, 5, 10].find(function (k) {
          return r / (st * k) <= n;
        }) || 10;
    st *= m;
    var out = [];
    for (var v = Math.ceil(a / st) * st; v <= b + 1e-9; v += st) out.push(Math.round(v * 1000) / 1000);
    return out;
  }
  var OCOL = { T: 'var(--accent)', V: 'var(--warm)', L: 'var(--c-seq)' };
  function ondaChart(sig, title, ref) {
    var ks = Object.keys(sig.comps),
      n = E.ONDA.largo(sig),
      tMax = n * sig.dt * 1000,
      ym = 0;
    ks.forEach(function (k) {
      for (var i = 0; i < sig.comps[k].length; i++) ym = Math.max(ym, Math.abs(sig.comps[k][i]));
    });
    if (ref) ym = Math.max(ym, ref);
    ym = ym * 1.1 || 1;
    var series = ks.map(function (k) {
      var x = sig.comps[k],
        p = [];
      for (var i = 0; i < x.length; i++) p.push([i * sig.dt * 1000, x[i]]);
      return { c: OCOL[k] || 'var(--ink)', w: 1.4, p: diezmar(p, 450) };
    });
    return (
      lineChart({
        title: title,
        xmin: 0,
        xmax: tMax,
        ymin: -ym,
        ymax: ym,
        xt: ticks(0, tMax, 8),
        yt: ticks(-ym, ym, 6),
        xl: 'tiempo (ms)',
        yl: 'mm/s',
        series: series,
        hl: ref
          ? [
              { y: ref, c: 'var(--bad)', t: 'PPV unitaria ' + f1(ref) },
              { y: -ref, c: 'var(--bad)', t: '' }
            ]
          : []
      }) +
      '<div class="mute" style="font-size:12px;display:flex;gap:14px;flex-wrap:wrap;margin-top:4px">' +
      ks
        .map(function (k) {
          return (
            '<span><i style="display:inline-block;width:14px;height:3px;background:' +
            OCOL[k] +
            ';vertical-align:middle;margin-right:5px"></i>' +
            ({ T: 'Transversal', V: 'Vertical', L: 'Longitudinal' }[k] || k) +
            '</span>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function vOnda() {
    var W = E.ONDA,
      h = '',
      liv = false;
    try {
      if (localStorage.getItem('svp-onda-run') === '1') {
        liv = true;
        OD.corridas = Math.min(OD.corridas || 40, 15);
        OD.paso = Math.max(OD.paso || 0.5, 1);
        OD.fuente = 'sint';
        OS.key = '';
        ondaGuardar();
      }
      localStorage.setItem('svp-onda-run', '1');
    } catch (e) {}
    try {
      ondaCalc();
    } catch (e) {
      OS.err = e.message;
      OD.fuente = 'sint';
      ondaCalc();
    }
    if (liv && !OS.err)
      OS.err =
        'El cálculo anterior no terminó en este equipo: bajamos a 15 corridas y paso de 1 ms. Puedes subirlos de nuevo.';
    var sig = OS.sig,
      B = OS.B,
      pk = W.pico(sig),
      u = B.ppvU,
      fd = OS.esp.fDom,
      Tp = fd ? 1000 / fd : null,
      sel =
        OD.sel != null
          ? B.pts.reduce(function (m, p) {
              return Math.abs(p.d - OD.sel) < Math.abs(m.d - OD.sel) ? p : m;
            }, B.pts[0])
          : B.mejor,
      LH = LHm();
    var esp = LH ? +D.perf.E : +D.malla.E,
      win = [3 * esp, 15 * esp],
      enW = B.pts.filter(function (p) {
        return p.d >= win[0] - 1e-9 && p.d <= win[1] + 1e-9;
      }),
      rec = (function (L) {
        if (!L.length) return B.mejor;
        var mn = Math.min.apply(
          null,
          L.map(function (p) {
            return p.p95;
          })
        );
        return L.filter(function (p) {
          return p.p95 <= mn * 1.1;
        }).sort(function (a, b) {
          return a.d - b.d;
        })[0];
      })(enW);
    if (OD.sel == null) sel = rec;
    var lim = D.vibr ? +D.vibr.lim : 100,
      beta = D.vibr ? +D.vibr.beta : 1.6,
      okEsc = +OD.Q0 > 0 && +OD.D0 > 0 && +OD.Q > 0 && +OD.D > 0,
      fe = okEsc ? W.escala({ Q0: OD.Q0, D0: OD.D0, Q: OD.Q, D: OD.D, beta: beta }) : 1,
      pred = sel.p95 * u * fe;
    var modoTxt = {
      pvs: 'suma vectorial (PVS)',
      T: 'transversal',
      V: 'vertical',
      L: 'longitudinal',
      max: 'componente mayor'
    }[B.modo];
    h +=
      '<div class="kpis"><div class="kpi a"><div class="l">PPV unitaria · un taladro</div><div class="v">' +
      f1(u) +
      '<small>mm/s</small></div><div class="s">' +
      esc(modoTxt) +
      ' · componente mayor ' +
      f1(pk.max) +
      '</div></div>' +
      '<div class="kpi b"><div class="l">Frecuencia dominante</div><div class="v">' +
      f0(fd) +
      '<small>Hz</small></div><div class="s">período ' +
      (Tp ? f1(Tp) + ' ms' : '—') +
      ' · ' +
      esc({ T: 'transversal', V: 'vertical', L: 'longitudinal' }[OS.esp.comp] || OS.esp.comp) +
      '</div></div>' +
      '<div class="kpi"><div class="l">Retardo recomendado</div><div class="v">' +
      f1(rec.d) +
      '<small>ms</small></div><div class="s">P95 ' +
      f2(rec.p95) +
      '× con ' +
      B.n +
      ' taladros' +
      (enW.length ? ' · ventana ' + f0(win[0]) + '–' + f0(win[1]) + ' ms' : ' · fuera de la ventana práctica') +
      '</div></div>' +
      '<div class="kpi"><div class="l">Retardo evaluado · ' +
      f1(sel.d) +
      ' ms</div><div class="v">' +
      f2(sel.p95) +
      '<small>×</small></div><div class="s">nominal ' +
      f2(sel.a) +
      ' · PPV ' +
      f0(sel.p95 * u * fe) +
      ' mm/s' +
      (okEsc ? ' (escalada)' : '') +
      '</div></div></div>';
    h +=
      '<div class="panel"><div class="ph"><h3>Señal de un taladro (onda elemental)</h3><span class="r seg">' +
      [
        ['sint', 'Sintética'],
        ['csv', 'Sismógrafo (CSV)']
      ]
        .map(function (o) {
          return (
            '<button type="button" data-a="oFuente" data-v="' +
            o[0] +
            '" class="' +
            (OD.fuente === o[0] ? 'on' : '') +
            '">' +
            o[1] +
            '</button>'
          );
        })
        .join('') +
      '</span></div>' +
      (OS.err ? '<div class="banner warn" style="margin-bottom:10px">' + esc(OS.err) + '</div>' : '') +
      (OD.fuente === 'csv'
        ? '<div class="ofl"><div class="fl" style="grid-template-columns:1fr"><span>Archivo del sismógrafo<em>Exporta la forma de onda de un taladro aislado (tiempo + transversal, vertical, longitudinal). CSV o TXT.</em></span><input type="file" id="oFile" accept=".csv,.txt,text/csv,text/plain"></div>' +
          osel('unidad', 'Unidades del archivo', [
            ['mm/s', 'mm/s'],
            ['in/s', 'in/s'],
            ['cm/s', 'cm/s'],
            ['m/s', 'm/s']
          ]) +
          ofl('ini', 'Inicio de ventana', 'ms', 1, 0, 100000, 'Vacío = automático') +
          ofl('fin', 'Fin de ventana', 'ms', 1, 0, 100000, 'Vacío = automático') +
          '</div>' +
          '<p class="note">' +
          (OS.raw
            ? 'Cargado: <b>' +
              esc(OS.nombre) +
              '</b> · ' +
              f0(1 / OS.raw.dt) +
              ' muestras/s · ' +
              Object.keys(OS.raw.comps).length +
              ' componentes · ventana ' +
              f0(sig.ini) +
              ' a ' +
              f0(sig.fin) +
              ' ms.'
            : 'Sin archivo: se usa la señal sintética hasta que cargues uno. El archivo no sale de tu equipo.') +
          '</p>'
        : '<div class="ofl">' +
          ofl('sint.ppv', 'PPV del taladro', 'mm/s', 1, 1, 5000) +
          ofl('sint.f', 'Frecuencia dominante', 'Hz', 1, 5, 1000) +
          ofl('sint.amort', 'Amortiguamiento', 'ζ', 0.01, 0.02, 0.6, '0,05 roca competente · 0,3 roca fracturada') +
          ofl('sint.dur', 'Duración', 's', 0.01, 0.01, 1) +
          '</div><p class="note">Señal de referencia para explorar. Para decidir retardos usa la onda real de un taladro medida en tu mina.</p>') +
      '<div class="g2" style="margin-top:8px"><div>' +
      ondaChart(sig, 'Onda elemental', null) +
      '</div><div>' +
      lineChart({
        title: 'Espectro',
        xmin: 0,
        xmax: Math.min(500, Math.max(100, fd * 3)),
        ymin: 0,
        ymax: 1.05,
        xt: ticks(0, Math.min(500, Math.max(100, fd * 3)), 6),
        yt: [0, 0.5, 1],
        xl: 'frecuencia (Hz)',
        yl: 'amplitud relativa',
        series: [
          {
            c: 'var(--accent)',
            w: 1.8,
            p: OS.esp.f
              .map(function (f, i) {
                return [f, OS.esp.a[i]];
              })
              .filter(function (p) {
                return p[0] <= Math.min(500, Math.max(100, fd * 3));
              })
          }
        ],
        pts: fd ? [[fd, 1, 'var(--warm)', 4]] : []
      }) +
      '<p class="note">Una señal de voladura subterránea cercana suele tener 50 a 300 Hz. Un pico muy alto o una onda que llega desde el lado contrario indica ruido, no un taladro.</p></div></div></div>';
    h +=
      '<div class="panel"><div class="ph"><h3>Barrido de retardos entre taladros</h3><button class="r btn g sm" data-a="oCsv">Exportar CSV</button></div><div class="ofl">' +
      ofl('n', 'Taladros por secuencia', '', 1, 2, 60) +
      ofl('dMin', 'Retardo mínimo', 'ms', 0.5, 0.5, 500) +
      ofl('dMax', 'Retardo máximo', 'ms', 1, 2, 1000) +
      ofl('paso', 'Paso', 'ms', 0.1, 0.1, 10) +
      ofl('disp', 'Dispersión del detonador (1σ)', '%', 0.1, 0, 10, 'Electrónico 0,1 · pirotécnico 1 a 3') +
      osel('modo', 'Comparar con', [
        ['pvs', 'Suma vectorial (PVS)'],
        ['max', 'Componente mayor'],
        ['T', 'Transversal'],
        ['V', 'Vertical'],
        ['L', 'Longitudinal']
      ]) +
      '</div>';
    var yM = Math.max(
        2,
        Math.ceil(
          Math.max.apply(
            null,
            B.pts.map(function (p) {
              return p.p95;
            })
          ) + 0.2
        )
      ),
      vl = [];
    if (Tp)
      for (var k = 1; k * Tp <= OD.dMax; k++)
        if (k * Tp >= OD.dMin)
          vl.push({
            c: 'var(--bad)',
            w: 1,
            dash: true,
            p: [
              [k * Tp, 0],
              [k * Tp, yM]
            ]
          });
    win.forEach(function (x) {
      if (x >= OD.dMin && x <= OD.dMax)
        vl.push({
          c: 'var(--ok)',
          w: 2,
          p: [
            [x, 0],
            [x, yM]
          ]
        });
    });
    h +=
      '<div style="max-width:760px;margin:0 auto">' +
      lineChart({
        title: 'Amplificación contra retardo',
        xmin: OD.dMin,
        xmax: OD.dMax,
        ymin: 0,
        ymax: yM,
        xt: ticks(OD.dMin, OD.dMax, 8),
        yt: ticks(0, yM, 5),
        xl: 'retardo entre taladros (ms)',
        yl: 'amplificación (×)',
        series: vl.concat([
          {
            c: 'var(--line)',
            w: 1.5,
            p: B.pts.map(function (p) {
              return [p.d, p.a];
            })
          },
          {
            c: 'var(--warm)',
            w: 2.4,
            p: B.pts.map(function (p) {
              return [p.d, p.p95];
            })
          }
        ]),
        hl: [{ y: 1, c: 'var(--ok)', t: 'sin amplificación' }],
        pts: [
          [rec.d, rec.p95, 'var(--ok)', 6],
          [sel.d, sel.p95, 'var(--accent)', 5]
        ]
      }) +
      '</div>' +
      '<div class="mute" style="font-size:12px;display:flex;gap:14px;flex-wrap:wrap"><span><i style="display:inline-block;width:14px;height:3px;background:var(--warm);vertical-align:middle;margin-right:5px"></i>P95 con dispersión</span><span><i style="display:inline-block;width:14px;height:3px;background:var(--line);vertical-align:middle;margin-right:5px"></i>nominal</span><span><i style="display:inline-block;width:14px;border-top:2px dashed var(--bad);vertical-align:middle;margin-right:5px"></i>múltiplos del período (interferencia constructiva)</span><span><i style="display:inline-block;width:14px;border-top:2px solid var(--ok);vertical-align:middle;margin-right:5px"></i>ventana práctica</span></div>' +
      '<p class="note">Cada punto suma ' +
      B.n +
      ' copias de la onda elemental desplazadas por el retardo' +
      (B.disp
        ? ' y, con ' + f1(B.disp) + ' % de dispersión, repite la suma ' + OD.corridas + ' veces para obtener el P95'
        : '') +
      '. Amplificación = PPV resultante / PPV unitaria. El recomendado es el retardo más corto de la ventana cuyo P95 queda a menos de 10 % del mínimo. Evita los retardos cercanos a múltiplos del período (' +
      (Tp ? f1(Tp) + ' ms' : '—') +
      '): ahí las ondas se suman en fase. Ventana práctica entre taladros de una misma fila: 3 a 15 ms por metro de espaciamiento (Konya); con ' +
      f2(esp) +
      ' m: ' +
      f0(win[0]) +
      ' a ' +
      f0(win[1]) +
      ' ms. ' +
      (B.mejor.d < win[0]
        ? 'El mínimo absoluto (' +
          f1(B.mejor.d) +
          ' ms, ' +
          f2(B.mejor.p95) +
          '×) es demasiado corto para que la roca se desplace.'
        : '') +
      '</p></div>';
    OS.rec = rec;
    var tn = [];
    for (var i = 0; i < B.n; i++) tn.push(i * sel.d);
    var sup = W.superponer(sig, tn);
    h +=
      '<div class="g2"><div class="panel"><div class="ph"><h3>Señal resultante a ' +
      f1(sel.d) +
      ' ms</h3><span class="r pill ' +
      (sel.p95 <= 1.3 ? 'ok' : sel.p95 <= 2 ? 'aviso' : 'error') +
      '">' +
      f2(sel.a) +
      '× nominal</span></div>' +
      ondaChart(sup, 'Señal resultante', u) +
      '<p class="note">Superposición nominal de ' +
      B.n +
      ' taladros. La línea roja es la PPV de un solo taladro.</p></div>' +
      '<div class="panel"><div class="ph"><h3>Mejores retardos</h3><small class="mute">' +
      (enW.length ? 'dentro de la ventana práctica' : 'en todo el barrido') +
      '</small></div><div class="tbl"><table><thead><tr><th>Retardo</th><th class="n">Nominal</th><th class="n">P50</th><th class="n">P95</th><th class="n">PPV P95</th></tr></thead><tbody>' +
      (function () {
        var tp = (enW.length ? enW : B.pts)
          .filter(function (p) {
            return p !== rec;
          })
          .sort(function (a, b) {
            return a.p95 - b.p95 || a.d - b.d;
          })
          .slice(0, 4);
        return [rec].concat(tp, [B.peor]);
      })()
        .map(function (p, i, arr) {
          return (
            '<tr data-a="oSel" data-v="' +
            p.d +
            '" style="cursor:pointer' +
            (p.d === sel.d ? ';background:var(--accent-soft)' : '') +
            '"><td>' +
            (i === 0 ? '<span class="pill ok">recomendado</span> ' : '') +
            (i === arr.length - 1 ? '<span class="pill error">evitar</span> ' : '') +
            f1(p.d) +
            ' ms</td><td class="n">' +
            f2(p.a) +
            '</td><td class="n">' +
            f2(p.p50) +
            '</td><td class="n">' +
            f2(p.p95) +
            '</td><td class="n">' +
            f0(p.p95 * u * fe) +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div>' +
      '<div class="ofl" style="margin-top:8px">' +
      ofl('sel', 'Evaluar retardo', 'ms', 0.5, 0.5, 1000, 'Toca una fila o escribe un valor') +
      '</div></div></div>';
    h +=
      '<div class="panel"><div class="ph"><h3>Llevarlo a tu diseño</h3></div><div class="ofl">' +
      ofl('Q0', 'Carga del taladro medido', 'kg', 0.5, 0.1, 5000) +
      ofl('D0', 'Distancia del taladro medido', 'm', 1, 1, 5000) +
      ofl('Q', 'Carga por taladro del diseño', 'kg', 0.5, 0.1, 5000) +
      ofl('D', 'Distancia al punto a proteger', 'm', 1, 1, 5000) +
      '</div>' +
      '<p class="note">' +
      (okEsc
        ? 'Escala por distancia escalada: (D/√Q ÷ D₀/√Q₀)^−β con β ' +
          f2(beta) +
          ' del diseño → factor ' +
          f2(fe) +
          '. PPV esperada a ' +
          f1(sel.d) +
          ' ms: <b>' +
          f0(pred) +
          ' mm/s</b> contra límite ' +
          fL(lim) +
          ' mm/s.'
        : 'Completa carga y distancia del taladro medido y del diseño para predecir la PPV en el punto a proteger con β ' +
          f2(beta) +
          ' del diseño.') +
      '</p>' +
      (okEsc
        ? '<div class="banner ' +
          (pred <= lim ? 'info' : 'warn') +
          '" style="margin:8px 0">' +
          (pred <= lim
            ? 'Dentro del límite con ' + f0((1 - pred / lim) * 100) + ' % de margen.'
            : 'Supera el límite: usa ' + f1(rec.d) + ' ms, reduce la carga por taladro o separa la secuencia.') +
          '</div>'
        : '') +
      (LH
        ? '<button class="btn" data-a="oUsar">Usar ' +
          f1(sel.d) +
          ' ms entre taladros del anillo</button> <span class="mute" style="font-size:12px">hoy: ' +
          f1(D.disparo.msTal) +
          ' ms</span>'
        : '<p class="note">En desarrollos con serie MS, elige números de retardo cuya separación quede lejos de los múltiplos del período. Con detonadores electrónicos programa ' +
          f1(rec.d) +
          ' ms entre taladros del mismo grupo.</p>') +
      '</div>';
    var ae = document.activeElement,
      fk = ae && ae.dataset && ae.dataset.o;
    $('#t-onda').innerHTML = h;
    try {
      localStorage.setItem('svp-onda-run', '0');
    } catch (e) {}
    if (fk) {
      var ne = document.querySelector('#t-onda [data-o="' + fk + '"]');
      if (ne && ne.type !== 'file') ne.focus();
    }
  }
  function ondaCambio() {
    ondaGuardar();
    clearTimeout(ondaCambio.t);
    ondaCambio.t = setTimeout(function () {
      if (S.tab === 'real' && ondaAplica()) vOnda();
    }, 250);
  }
  document.addEventListener('input', function (e) {
    var el = e.target;
    if (!el.dataset || !el.dataset.o) return;
    var v = el.type === 'number' ? (el.value === '' ? null : +el.value) : el.value;
    setO(el.dataset.o, v);
    if (el.dataset.o === 'unidad' && OS.txt) {
      try {
        OS.raw = E.ONDA.parseCSV(OS.txt, OD.unidad);
        OS.key = '';
      } catch (er) {
        OS.err = er.message;
      }
    }
    if (el.tagName === 'SELECT' || el.dataset.o === 'sel') {
      ondaGuardar();
      if (el.dataset.o === 'sel') {
        clearTimeout(ondaCambio.t);
        ondaCambio.t = setTimeout(vOnda, 350);
      } else vOnda();
    } else ondaCambio();
  });
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el.id !== 'oFile' || !el.files || !el.files[0]) return;
    var f = el.files[0];
    if (f.size > 25e6) {
      OS.err = 'El archivo supera 25 MB.';
      vOnda();
      return;
    }
    var rd = new FileReader();
    rd.onload = function () {
      try {
        OS.txt = String(rd.result);
        OS.raw = E.ONDA.parseCSV(OS.txt, OD.unidad);
        OS.nombre = f.name;
        OS.err = '';
        OD.ini = null;
        OD.fin = null;
        OS.key = '';
        OD.fuente = 'csv';
        ondaGuardar();
        toast('Señal cargada: ' + f.name);
      } catch (er) {
        OS.err = 'No se pudo leer ' + f.name + ': ' + er.message;
      }
      vOnda();
    };
    rd.readAsText(f);
  });
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-a]');
    if (!a || !a.dataset.a || a.dataset.a.charAt(0) !== 'o' || !document.getElementById('t-onda').contains(a)) return;
    var act = a.dataset.a;
    if (act === 'oFuente') {
      OD.fuente = a.dataset.v;
      OS.err = '';
      ondaGuardar();
      vOnda();
    } else if (act === 'oSel') {
      OD.sel = +a.dataset.v;
      ondaGuardar();
      vOnda();
    } else if (act === 'oCsv') {
      var B = OS.B,
        rows = [['retardo_ms', 'amplificacion_nominal', 'amplificacion_p50', 'amplificacion_p95', 'ppv_p95_mm_s']];
      B.pts.forEach(function (p) {
        rows.push([p.d, p.a.toFixed(3), p.p50.toFixed(3), p.p95.toFixed(3), (p.p95 * B.ppvU).toFixed(1)]);
      });
      dlText(
        'onda-elemental-barrido.csv',
        rows
          .map(function (r) {
            return r.join(',');
          })
          .join('\n')
      );
    } else if (act === 'oUsar' && LHm()) {
      var d = OD.sel != null ? OD.sel : (OS.rec || OS.B.mejor).d;
      D.disparo.msTal = Math.round(d * 10) / 10;
      changed();
      toast('Retardo entre taladros del anillo: ' + f1(D.disparo.msTal) + ' ms');
    }
  });

  /* la onda elemental solo sirve para elegir retardos taladro a taladro: aparece dentro de «Real y calibración» cuando el diseño usa detonadores electrónicos */
  function ondaAplica() {
    return LHm()
      ? D.disparo && D.disparo.serie === 'ELEC'
      : !!(E.SERIES[D.tiempos && D.tiempos.serie] && !E.SERIES[D.tiempos.serie].t);
  }
  function renderAll() {
    if (S.tab === 'onda') S.tab = 'real';
    calc();
    updSummaries();
    fillInputs();
    ['diseno', 'carga', 'real', 'biblio'].forEach(function (t) {
      $('#t-' + t).hidden = S.tab !== t;
    });
    $('#t-onda').hidden = !(S.tab === 'real' && ondaAplica());
    document.querySelectorAll('#tabs button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.t === S.tab);
    });
    if (S.tab === 'diseno') (LHm() ? vDisenoLH : vDiseno)();
    else if (S.tab === 'carga') (LHm() ? vCargaLH : vCarga)();
    else if (S.tab === 'real') {
      vReal();
      if (ondaAplica()) vOnda();
    } else vBiblio();
    $('#saveSt').textContent = S.dirty ? 'Cambios sin guardar' : S.id ? 'Guardado' : '';
    var ban = '';
    if (RESCATE)
      ban +=
        '<div class="banner info">La página se cerró antes de terminar de cargar y la abrimos con valores iniciales. Tu borrador anterior quedó respaldado en este equipo.</div>';
    geoBan();
    if (S.demo)
      ban +=
        '<div class="banner info demo"><span><b>Demo gratuita, sin cuenta.</b> Todo se calcula en vivo; nada se guarda. Con tu cuenta el diseño queda para toda la mina, ligado a tus disparos reales y calibrado con tu sismógrafo.</span><a class="btn sm" href="../?alta=1">Crear mi mina gratis</a><a class="btn g sm" href="../">Ingresar</a></div>';
    else if (!S.pro)
      ban +=
        '<div class="banner warn">Estás viendo el diseño de Per&Vol sin el Plan Pro activo: puedes calcular, pero no guardar diseños ni lecturas. <a class="btn sm" href="../">Volver a la app</a></div>';
    $('#ban').innerHTML = ban;
    $('#bGuardar').disabled = (!S.demo && !S.pro) || !(S.rol === 'admin' || S.rol === 'colaborador');
  }
  var rt;
  function changed(full) {
    S.dirty = true;
    try {
      localStorage.setItem('svp-borrador', JSON.stringify(D));
    } catch (e) {}
    clearTimeout(rt);
    rt = setTimeout(function () {
      geoBan();
      if (full) renderAll();
      else {
        calc();
        updSummaries();
        if (S.tab === 'diseno') (LHm() ? vDisenoLH : vDiseno)();
        else renderAll();
      }
    }, 90);
  }

  /* ---------- eventos ---------- */
  document.addEventListener('input', function (e) {
    var el = e.target;
    if (el.dataset.pl != null) {
      S.perf.lect[+el.dataset.pl].dist = el.value;
      return;
    }
    if (el.id === 'pXY') {
      S.perf.xy = el.value;
      return;
    }
    if (el.id === 'pShot') {
      S.perf.shot = el.value;
      return;
    }
    if (el.dataset.p) {
      var v =
        el.type === 'number'
          ? el.value === ''
            ? null
            : +el.value
          : el.value === 'true'
            ? true
            : el.value === 'false'
              ? false
              : el.value;
      var mg = /^(malla|perf)\.(B|E)$/.exec(el.dataset.p),
        aOff = false;
      if (mg && D[mg[1]] && D[mg[1]].auto === true) {
        D[mg[1]].auto = false;
        aOff = true;
        var sl = document.querySelector('[data-p="' + mg[1] + '.auto"]');
        if (sl) sl.value = 'false';
        var ot = mg[2] === 'B' ? 'E' : 'B';
        if (R && R.d && R.d[mg[1]]) D[mg[1]][ot] = R.d[mg[1]][ot];
        toast('Malla manual: el burden y el espaciamiento ya no cambian con la roca');
      }
      if (/^(roca|veta)\.cModo$/.test(el.dataset.p) && /^qrcs/.test(String(v)) && sciEstado() == null)
        setTimeout(sciAbrir, 300);
      var ma = /^(malla|perf)\.auto$/.exec(el.dataset.p);
      if (ma && v === false && R && R.d && R.d[ma[1]]) {
        D[ma[1]].B = R.d[ma[1]].B;
        D[ma[1]].E = R.d[ma[1]].E;
      }
      var lt = el.dataset.p === 'roca.lito' && E.lito(v);
      if (lt) {
        D.roca.ucs = lt.ucs[1];
        D.roca.st = lt.st;
        D.roca.ei = lt.ei;
        D.roca.dens = lt.dens;
        set(D, 'roca.lito', v);
        changed(true);
        toast(
          lt.n +
            ': UCS ' +
            lt.ucs[1] +
            ' MPa, tracción ' +
            lt.st +
            ' MPa, Young ' +
            lt.ei +
            ' GPa, densidad ' +
            lt.dens +
            ' t/m³'
        );
        return;
      }
      set(D, el.dataset.p, v);
      if (D.roca || D.veta) {
        derivarRoca(el.dataset.p);
        if (/^(roca\.(clasif|gsi|q|clase)|veta\.(qModo|rmr))$/.test(el.dataset.p)) fillInputs();
      }
      if (/^vibr\.(norma|frec|dist)$/.test(el.dataset.p)) ppvNorma();
      if (el.dataset.p === 'vibr.lim' && D.vibr.norma) {
        D.vibr.norma = '';
        var sn = document.querySelector('[data-p="vibr.norma"]');
        if (sn) sn.value = '';
      }
      changed(!!ma);
      return;
    }
    if (el.dataset.fam) {
      var pf = el.dataset.fam.split('|'),
        fi = +pf[0];
      D.estructuras[fi][pf[1]] = pf[1] === 'nombre' ? el.value : el.value === '' ? null : +el.value;
      changed();
      return;
    }
    if (el.dataset.fmed) {
      var pm = el.dataset.fmed.split('|'),
        mi = +pm[0],
        M = fmedLista();
      if (!M[mi]) return;
      M[mi][pm[1]] = pm[1] === 'fecha' ? el.value : el.value === '' ? null : Math.max(0, +el.value);
      changed();
      return;
    }
    if (el.dataset.est) {
      var pe = el.dataset.est.split('|'),
        ei = +pe[0];
      D.estaciones[ei][pe[1]] = el.value === '' ? null : +el.value;
      changed();
      return;
    }
    if (el.id === 'mNombre') {
      D.nombre = el.value;
      S.dirty = true;
      return;
    }
    if (el.id === 'mResp') {
      D.responsable = el.value;
      S.dirty = true;
      return;
    }
    if (el.dataset.cost) {
      var v2 = +el.value;
      if (!isFinite(v2)) return;
      if (el.dataset.cost === '__exp') {
        S.cat = S.cat.map(function (p) {
          return p.id === D.exp.id ? Object.assign({}, p, { precio: v2 }) : p;
        });
        D.precioExp = v2;
      } else D.costos[el.dataset.cost] = v2;
      S.dirty = true;
      clearTimeout(rt);
      rt = setTimeout(function () {
        calc();
        var a = document.activeElement && document.activeElement.dataset.cost;
        vCarga();
        if (a) {
          var n = document.querySelector('[data-cost="' + a + '"]');
          if (n) {
            n.focus();
            n.select && n.select();
          }
        }
      }, 500);
    }
  });
  /* ficha geomecánica del frente (módulo 4): al elegir el frente, el diseño toma su roca */
  function geoBan() {
    var el = document.getElementById('geoBan');
    if (!el) return;
    var gf = S.frentes && D.frente && S.frentes[D.frente],
      gg = gf && gf.geo && gf.geo.res;
    el.innerHTML =
      gg && geoDifiere()
        ? '<div class="banner info" style="margin-bottom:10px"><span><b>Ficha geomecánica de ' +
          esc(gf.nombre) +
          ':</b> clase ' +
          esc(gg.clase) +
          ' · RMR ' +
          Math.round(gg.rmr) +
          ' · Q ' +
          (+(LHm() && gg.qp != null ? gg.qp : gg.q)).toFixed(2).replace('.', ',') +
          (gg.ucs ? ' · UCS ' + Math.round(gg.ucs) + ' MPa' : '') +
          '. El diseño usa otros valores de roca.</span><button type="button" class="btn sm" data-geo="1">Usar la ficha</button></div>'
        : '';
  }
  function geoDe(f) {
    return f && f.geo && f.geo.res ? f.geo : null;
  }
  function geoAplicar(f) {
    var g = geoDe(f);
    if (!g) return false;
    var r = g.res,
      i = g.in || {};
    if (LHm()) {
      if (D.veta) {
        if (r.rmr != null) D.veta.rmr = Math.round(r.rmr);
        if (r.qp != null) {
          D.veta.q = +(+r.qp).toFixed(2);
          D.veta.qModo = 'mano';
        }
        ['A', 'B', 'C'].forEach(function (k) {
          if (i[k] != null) D.veta[k] = +i[k];
        });
        if (r.ucs) D.veta.ucs = +r.ucs;
        D.veta.auto = false;
      }
    } else if (D.roca) {
      if (r.rmr != null) {
        D.roca.rmr = Math.round(r.rmr);
        D.roca.clasif = 'rmr';
      }
      if (r.q != null) D.roca.q = +(+r.q).toFixed(2);
      if (r.ucs) D.roca.ucs = +r.ucs;
    }
    return true;
  }
  function geoDifiere() {
    var f = S.frentes[D.frente],
      g = geoDe(f);
    if (!g) return false;
    var r = g.res;
    if (LHm())
      return D.veta && (Math.round(r.rmr) !== +D.veta.rmr || (r.qp != null && Math.abs(+D.veta.q - r.qp) > 0.01));
    return D.roca && (Math.round(r.rmr) !== +D.roca.rmr || (r.q != null && Math.abs(+(D.roca.q || 0) - r.q) > 0.01));
  }
  document.addEventListener('input', function (e) {
    if (e.target.id !== 'simR' || LHm()) return;
    stopSim();
    var t = +e.target.value;
    var first = !S.sim;
    S.sim = { t: t };
    if (first || !document.querySelector('#scheme .cvslot')) vDiseno();
    else vizFrame(t);
  });
  document.addEventListener('change', function (e) {
    if (e.target.id === 'simV') S.simV = e.target.value;
  });
  /* veta variable: burden y espaciamiento únicos que dejan más anillos en rango (motor LH) */
  function mallaVetaAplicar(directo, pre) {
    var m;
    try {
      m = E.LH.mallaVeta(sanear(D));
    } catch (er) {
      m = null;
    }
    if (!m) {
      toast((pre ? pre + '. ' : '') + 'Se necesitan al menos 2 estaciones para ajustar la malla.');
      return;
    }
    var txt =
      'burden ' +
      f2(m.B) +
      ' m y espaciamiento ' +
      f2(m.E) +
      ' m: ' +
      m.ok +
      ' de ' +
      m.n +
      ' anillos en rango (con ' +
      f2(m.antes.B) +
      ' × ' +
      f2(m.antes.E) +
      ' m: ' +
      m.antes.ok +
      ' de ' +
      m.antes.n +
      ')';
    if (Math.abs(m.B - m.antes.B) < 0.001 && Math.abs(m.E - m.antes.E) < 0.001) {
      toast(
        (pre ? pre + '. ' : '') +
          'La malla actual ya es la mejor para esta veta: ' +
          m.ok +
          ' de ' +
          m.n +
          ' anillos en rango.'
      );
      return;
    }
    if (
      !directo &&
      !confirm('Tu malla es tu estándar (' + f2(m.antes.B) + ' × ' + f2(m.antes.E) + ' m). ¿Cambiarla a ' + txt + '?')
    ) {
      toast((pre ? pre + '. ' : '') + 'Malla sin cambios: ' + m.antes.ok + ' de ' + m.antes.n + ' anillos en rango.');
      return;
    }
    D.perf.auto = false;
    D.perf.B = m.B;
    D.perf.E = m.E;
    renderSteps();
    changed(true);
    toast((pre ? pre + '. ' : '') + 'Malla ajustada a la veta: ' + txt + '. Revisa y guarda el diseño.');
  }
  document.addEventListener(
    'change',
    function (e) {
      if (e.target.id !== 'estFile' || !e.target.files || !e.target.files[0]) return;
      var fl = e.target.files[0];
      if (fl.size > 2e6) {
        toast('Archivo muy grande: usa el JSON o CSV de estaciones, no el modelo completo');
        return;
      }
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var r = leerEstaciones(rd.result),
            dc = r.doc || {},
            extra = [];
          if (
            (D.estaciones || []).length &&
            !confirm('Se reemplazarán las ' + D.estaciones.length + ' estaciones actuales. ¿Continuar?')
          )
            return;
          D.estaciones = r.est;
          var last = r.est[r.est.length - 1].x;
          if (+dc.largo > 0) {
            D.bloque.largo = +dc.largo;
          } else if (last > +D.bloque.largo) {
            D.bloque.largo = last;
          }
          if (isFinite(+dc.rumbo) && dc.rumbo !== null) {
            D.rumbo = Math.round(+dc.rumbo) % 360;
            var buza = (dc.resumen || {}).sentido_buzamiento;
            if (buza) set(D, 'loc.sentido', /izquierda/.test(buza) ? 'contra' : 'rumbo');
            extra.push('rumbo ' + D.rumbo + '°');
          }
          if (+dc.H > 0) {
            D.bloque.H = +dc.H;
            extra.push(f1(+dc.H) + ' m entre niveles');
          }
          if (+dc.densMin > 0) {
            D.bloque.densMin = +dc.densMin;
            extra.push('densidad ' + f2(+dc.densMin));
          }
          if (+dc.ley > 0) {
            D.bloque.ley = +dc.ley;
          }
          renderSteps();
          changed(true);
          var msg =
            r.est.length +
            ' estaciones importadas' +
            (extra.length ? ' · ' + extra.join(' · ') : '') +
            (dc.avisos && dc.avisos.length ? ' · ' + dc.avisos.length + ' aviso(s) del conversor' : '');
          if (r.est.length >= 2) {
            toast(msg + '. Ajustando la malla a la veta…');
            setTimeout(function () {
              mallaVetaAplicar(D.perf.auto !== false, msg);
            }, 60);
          } else toast(msg + '. Revisa y guarda el diseño.');
        } catch (err) {
          toast('No se pudo leer: ' + err.message);
        }
      };
      rd.readAsText(fl);
    },
    false
  );
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el.id === 'mFrente') {
      var f = S.frentes[el.value];
      if (f && esTajo(f) !== LHm()) {
        if (
          S.dirty &&
          !confirm(
            'Este frente es ' +
              (esTajo(f)
                ? 'un tajo: se diseña con barrenación larga'
                : 'una labor horizontal: se diseña como frente de desarrollo') +
              '. Hay cambios sin guardar. ¿Cambiar de tipo de diseño?'
          )
        ) {
          fillInputs();
          return;
        }
        D = esTajo(f) ? E.LH.defaultsLH() : E.defaults();
        S.id = null;
        renderSteps();
        toast(
          esTajo(f) ? 'Tajo: se abrió el diseño de barrenación larga' : 'Labor horizontal: se abrió el diseño de frente'
        );
      }
      D.frente = el.value;
      if (f) {
        if (D.geom) {
          if (+f.ancho) D.geom.W = +f.ancho;
          if (+f.alto) D.geom.H = +f.alto;
        }
        tajoDe(f);
        if (!D.nombre) D.nombre = f.nombre;
        if (geoAplicar(f))
          toast(
            'Se usó la ficha geomecánica del frente: clase ' + f.geo.res.clase + ', RMR ' + Math.round(f.geo.res.rmr)
          );
      }
      changed(true);
    }
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-a="optim"]');
    if (!b || LHm()) return;
    var opM = { pase: S.cfgPro && S.cfgPro.pase },
      O =
        E.OPT && E.OPT.optimizarPro
          ? E.OPT.optimizarPro(sanear(D), S.cat, predMina(), opM)
          : E.optimizar(sanear(D), S.cat, opM);
    if (!O.mejora || !O.cambios.length) {
      toast('El motor no encuentra una variante con menos observaciones');
      return;
    }
    D = Object.assign(D, O.d);
    S.optCam = O.cambios;
    S.optNotas = (O.notas || []).filter(function (t) {
      return /disparo de prueba/.test(t);
    });
    changed(true);
    toast(O.cambios.length + ' correcciones aplicadas: revisa y guarda');
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-geo]');
    if (!b) return;
    var f = S.frentes[D.frente];
    if (geoAplicar(f)) {
      toast('Roca actualizada desde la ficha geomecánica');
      changed(true);
    }
  });
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el.id === 'pShot') {
      S.perf.shot = el.value;
      vReal();
      return;
    }
    if (!el.files || !el.files[0] || ['pFile', 'sisFile', 'desvFile'].indexOf(el.id) < 0) return;
    var f = el.files[0];
    if (f.size > 5e6) {
      toast('Archivo demasiado grande');
      return;
    }
    var rd = new FileReader();
    rd.onload = function () {
      var t = String(rd.result);
      if (el.id === 'pFile') {
        S.perf.xy = t;
        S.perf.modo = 'xy';
        vReal();
      } else if (el.id === 'desvFile') {
        var lv = E.CAL.parseDesv(t);
        if (!lv.length) {
          toast('No se reconocieron filas');
          return;
        }
        D.desv = lv;
        changed(true);
        toast(lv.length + ' taladros levantados');
      } else {
        var L;
        try {
          L = E.CAL.parseSismos(t);
        } catch (er) {
          toast(er.message);
          return;
        }
        if (!L.length) {
          toast('Sin lecturas válidas');
          return;
        }
        if (!S.pro) {
          toast('Las lecturas se guardan con el plan Pro');
          return;
        }
        var rows = L.map(function (o) {
          var id = uid() + Math.random().toString(36).slice(2, 4);
          o.frente = D.frente || '';
          return { mina_id: S.mina.id, coll: 'sismos', id: id, data: o };
        });
        sb.from('docs')
          .upsert(rows)
          .then(function (r) {
            if (r.error) {
              toast('No se pudieron guardar las lecturas');
              return;
            }
            rows.forEach(function (x) {
              S.sismos[x.id] = Object.assign({ id: x.id }, x.data);
            });
            toast(rows.length + ' lecturas importadas');
            vReal();
          });
      }
    };
    rd.readAsText(f);
  });
  document.addEventListener(
    'toggle',
    function (e) {
      var d = e.target;
      if (d.dataset && d.dataset.s) openSteps[d.dataset.s] = d.open;
      if (d.dataset && d.dataset.mas) openMas[d.dataset.mas] = d.open;
    },
    true
  );
  document.addEventListener('click', function (e) {
    var tp = e.target.closest('[data-tipo]');
    if (tp) {
      var want = tp.dataset.tipo;
      if ((want === 'larga') === LHm()) return;
      if (S.dirty && !confirm('Hay cambios sin guardar. ¿Cambiar de tipo de diseño?')) return;
      D = want === 'larga' ? E.LH.defaultsLH() : E.defaults();
      S.id = null;
      S.dirty = false;
      stopSim();
      S.sim = null;
      renderSteps();
      renderAll();
      return;
    }
    var b = e.target.closest('[data-t]');
    if (b && b.closest('#tabs')) {
      S.tab = b.dataset.t;
      renderAll();
      return;
    }
    var m = e.target.closest('[data-m]');
    if (m) {
      S.modo = m.dataset.m;
      (LHm() ? vDisenoLH : vDiseno)();
      return;
    }
    var cvb = e.target.closest('[data-cutv]');
    if (cvb) {
      S.cutV = +cvb.dataset.cutv;
      vDiseno();
      return;
    }
    var vb = e.target.closest('[data-vista]');
    if (vb) {
      S.vista = vb.dataset.vista;
      vDiseno();
      return;
    }
    var a = e.target.closest('[data-a]');
    if (!a) return;
    var act = a.dataset.a,
      id = a.dataset.id;
    if (act === 'addFam') {
      D.estructuras = D.estructuras || [];
      var n = D.estructuras.length;
      D.estructuras.push({
        nombre: 'J' + (n + 1),
        dip: 70,
        dd: (n * 120 + (LHm() ? D.rumbo || 0 : D.geom.rumbo || 0) + 90) % 360,
        esp: 0.5
      });
      renderSteps();
      changed(true);
      return;
    }
    if (act === 'delFam') {
      D.estructuras.splice(+a.dataset.i, 1);
      renderSteps();
      changed(true);
      return;
    }
    if (act === 'addFmed') {
      var Ml = fmedLista();
      D.frag.med = Ml;
      Ml.push({ fecha: new Date().toISOString().slice(0, 10), p80: null, x50: null, B: +D.perf.B, E: +D.perf.E });
      renderSteps();
      changed();
      return;
    }
    if (act === 'delFmed') {
      fmedLista().splice(+a.dataset.i, 1);
      renderSteps();
      changed();
      return;
    }
    if (act === 'mallaVeta') {
      toast('Calculando la malla para la veta…');
      setTimeout(function () {
        mallaVetaAplicar(D.perf.auto !== false);
      }, 60);
      return;
    }
    if (act === 'impEst') {
      var fi = document.getElementById('estFile');
      if (fi) {
        fi.value = '';
        fi.click();
      }
      return;
    }
    if (act === 'addEst') {
      D.estaciones = D.estaciones || [];
      var es = D.estaciones,
        last = es[es.length - 1];
      es.push(
        last
          ? {
              x: Math.min(D.bloque.largo, (+last.x || 0) + 10),
              w: last.w,
              dip: last.dip,
              off: last.off || 0,
              ley: last.ley
            }
          : { x: 0, w: D.veta.w, dip: D.veta.dip, off: D.veta.off || 0, ley: D.bloque.ley }
      );
      if (es.length === 1)
        es.push({ x: D.bloque.largo, w: D.veta.w, dip: D.veta.dip, off: D.veta.off || 0, ley: D.bloque.ley });
      renderSteps();
      changed(true);
      return;
    }
    if (act === 'delEst') {
      D.estaciones.splice(+a.dataset.i, 1);
      renderSteps();
      changed(true);
      return;
    }
    if (act === 'ring') {
      S.ringSel = a.dataset.i === '' ? null : +a.dataset.i;
      stopSim();
      S.sim = null;
      vDisenoLH();
      return;
    }
    if (act === 'dxf') {
      dxf();
      return;
    }
    if (act === 'talCsv' || act === 'talExcel') {
      descargaTaladros(act === 'talExcel');
      return;
    }
    if (act === 'recApl') {
      var c = F3.rec && F3.rec.top[+a.dataset.i];
      if (!c) return;
      D.malla.auto = false;
      c.cambios.forEach(function (x) {
        if (x.k === 'contornoPct') D.malla.contornoPct = x.v;
        if (x.k === 'B') D.malla.B = x.v;
        if (x.k === 'E') D.malla.E = x.v;
      });
      changed(true);
      toast('Propuesta aplicada al diseño');
      return;
    }
    if (act === 'pModo') {
      S.perf.modo = a.dataset.v;
      S.perf.res = null;
      vReal();
      return;
    }
    if (act === 'pCalc') {
      var g1 = sanear(D).geom,
        pts =
          S.perf.modo === 'radial'
            ? E.CAL.perfilRadial(
                g1,
                S.perf.lect.map(function (l) {
                  return { ang: l.ang, dist: +l.dist };
                })
              )
            : E.CAL.parseXY(S.perf.xy);
      var rr = pts ? E.CAL.compararPerfil(g1, pts) : null;
      if (!rr) {
        toast(S.perf.modo === 'radial' ? 'Mide al menos 5 ángulos' : 'Faltan puntos x,y');
        return;
      }
      S.perf.res = rr;
      vReal();
      return;
    }
    if (act === 'pSave') {
      var sh = S.disparos.filter(function (x) {
          return x.id === S.perf.shot;
        })[0],
        rp = S.perf.res;
      if (!sh || !rp) return;
      var nd = Object.assign({}, sh, {
        perfil: {
          modo: S.perf.modo,
          pts: E.CAL.decimar(rp.real, 120).map(function (p) {
            return [+p[0].toFixed(3), +p[1].toFixed(3)];
          }),
          sobrePct: +rp.sobrePct.toFixed(2),
          subPct: +rp.subPct.toFixed(2),
          espesor: +rp.espesor.toFixed(3),
          Ar: +rp.Ar.toFixed(3)
        }
      });
      delete nd.id;
      sb.from('docs')
        .upsert({ mina_id: S.mina.id, coll: 'disparos', id: sh.id, data: nd })
        .then(function (r) {
          if (r.error) {
            toast('No se pudo guardar el perfil');
            return;
          }
          Object.assign(sh, nd);
          toast('Perfil guardado en el disparo del ' + sh.fecha);
          vReal();
        });
      return;
    }
    if (act === 'desvCalc') {
      var t = ($('#desvTxt') || {}).value || '',
        lv = E.CAL.parseDesv(t);
      if (!lv.length) {
        toast('No se reconocieron filas: taladro; x; y; z');
        return;
      }
      D.desv = lv;
      changed(true);
      toast(lv.length + ' taladros levantados');
      return;
    }
    if (act === 'desvBorrar') {
      D.desv = [];
      changed(true);
      return;
    }
    if (act === 'arranque') {
      aplicarArranque(a.dataset.id);
      return;
    }
    if (accionEdicion(act, a)) return;
    if (act === 'cuele') {
      var V2 = E.variantesCuele(sanear(D), S.cat),
        o = V2.lista.filter(function (x) {
          return x.id === a.dataset.id;
        })[0];
      if (o && o.tipo) {
        D.corte.tipo = o.tipo;
        if (o.tipo !== 'cuna') {
          D.corte.nAliv = o.nAliv;
          D.corte.dAliv = o.dAliv;
          D.corte.disp = D.corte.disp || 'auto';
          D.corte.sep = null;
        }
        soltarEdicionDelCorte();
        renderSteps();
        changed(true);
        toast('Cuele aplicado: ' + o.nombre);
      }
      return;
    }
    if (act === 'bsug' && LHm()) {
      D.perf.auto = false;
      D.perf.B = Math.round(R.Bsug * 20) / 20;
      D.perf.E = Math.round(D.perf.B * 1.2 * 20) / 20;
      changed(true);
      toast('Burden ' + f2(D.perf.B) + ' m y espaciamiento al fondo ' + f2(D.perf.E) + ' m');
      return;
    }
    if (act === 'bsug') {
      D.malla.auto = false;
      D.malla.B = Math.round(R.Bsug * 20) / 20;
      D.malla.E = Math.round(D.malla.B * 1.15 * 20) / 20;
      changed(true);
      toast('Burden ' + f2(D.malla.B) + ' m y espaciamiento ' + f2(D.malla.E) + ' m');
    } else if (act === 'sim') {
      simToggle();
    } else if (act === 'simPrev' || act === 'simNext') {
      if (LHm()) return;
      stopSim();
      var ps = R.periodos.map(function (p) {
          return p.ms;
        }),
        t0 = S.sim ? S.sim.t : 0,
        nt =
          act === 'simNext'
            ? ps.filter(function (x) {
                return x > t0 + 0.5;
              })[0]
            : ps
                .filter(function (x) {
                  return x < t0 - 0.5;
                })
                .pop();
      if (nt == null) nt = act === 'simNext' ? simFin() : 0;
      S.sim = { t: nt + (act === 'simNext' ? 40 : 0) };
      vDiseno();
    } else if (act === 'simreset') {
      stopSim();
      S.sim = null;
      (LHm() ? vDisenoLH : vDiseno)();
    } else if (act === 'guias') {
      S.guias = S.guias === false;
      vDiseno();
    } else if (act === 'usarExp') {
      D.exp.id = id;
      changed(true);
      toast('Explosivo cambiado. Revisa la malla con el burden sugerido.');
    } else if (act === 'usarEff') {
      D.geom.eff = +a.dataset.v;
      changed(true);
      toast('Eficiencia del diseño ajustada a la real');
    } else if (act === 'usarFit') {
      D.vibr.K = Math.round(+a.dataset.k);
      D.vibr.beta = Math.round(+a.dataset.b * 100) / 100;
      D.vibr.calibrado = +a.dataset.n;
      changed(true);
      toast('Constantes de vibración calibradas');
    } else if (act === 'delSis') {
      if (!confirm('¿Borrar esta lectura?')) return;
      delete S.sismos[id];
      sb.from('docs')
        .delete()
        .eq('mina_id', S.mina.id)
        .eq('coll', 'sismos')
        .eq('id', id)
        .then(function (r) {
          if (r.error) toast('No se pudo borrar');
        });
      vReal();
    } else if (act === 'reset') {
      if (!confirm('¿Volver a los valores iniciales?')) return;
      var keep = { nombre: D.nombre, frente: D.frente, responsable: D.responsable };
      D = Object.assign(LHm() ? E.LH.defaultsLH() : E.defaults(), keep);
      renderSteps();
      changed(true);
    } else if (act === 'nuevo') {
      if (S.dirty && !confirm('Hay cambios sin guardar. ¿Empezar un diseño nuevo?')) return;
      D = LHm() ? E.LH.defaultsLH() : E.defaults();
      S.id = null;
      S.dirty = false;
      S.tab = 'diseno';
      renderAll();
    } else if (act === 'duplicar') {
      S.id = null;
      D.nombre = (D.nombre || 'Diseño') + ' (copia)';
      S.dirty = true;
      renderAll();
      toast('Copia lista: pulsa Guardar para conservarla');
    } else if (act === 'guardar') {
      guardar();
    } else if (act === 'pdf') {
      pdf();
    } else if (act === 'hoja') {
      pdfEstandar();
    } else if (act === 'csv') {
      csv();
    } else if (act === 'imprimir') {
      window.print();
    } else if (act === 'abrir') {
      var x = S.disenos[id];
      if (!x) return;
      if (S.dirty && !confirm('Hay cambios sin guardar. ¿Abrir otro diseño?')) return;
      var dd = mallaPrevia(JSON.parse(JSON.stringify(x.design || {})));
      D = Object.assign(dd.tipo === 'larga' ? E.LH.defaultsLH() : E.defaults(), dd);
      S.id = id;
      S.dirty = false;
      S.tab = 'diseno';
      stopSim();
      S.sim = null;
      renderSteps();
      renderAll();
      window.scrollTo(0, 0);
    } else if (act === 'plantilla') {
      var p = PLANT[+a.dataset.i];
      if (S.dirty && !confirm('Hay cambios sin guardar. ¿Usar la plantilla?')) return;
      var nd = p.lh ? E.LH.defaultsLH() : E.defaults();
      Object.keys(p.d).forEach(function (k) {
        nd[k] = Object.assign({}, nd[k], p.d[k]);
      });
      nd.nombre = p.n;
      D = nd;
      S.id = null;
      S.dirty = true;
      S.tab = 'diseno';
      stopSim();
      S.sim = null;
      renderSteps();
      renderAll();
      window.scrollTo(0, 0);
    } else if (act === 'aprobarVar') {
      var yv = S.disenos[id];
      if (
        !yv ||
        !confirm('¿Aprobar «' + (yv.nombre || '') + '» como estándar del frente? El QAQC y la app usarán este diseño.')
      )
        return;
      if (S.dirty && !confirm('Hay cambios sin guardar en el diseño abierto. ¿Continuar?')) return;
      var dv = mallaPrevia(JSON.parse(JSON.stringify(yv.design || {})));
      D = Object.assign(E.defaults(), dv);
      S.id = id;
      S.dirty = false;
      S.tab = 'diseno';
      renderSteps();
      calc();
      marcarEstandar(id)
        .then(function () {
          return syncFrente();
        })
        .then(function () {
          renderAll();
          toast('Variante aprobada: es el nuevo estándar del frente');
        });
    } else if (act === 'fragCal') {
      if (!E.LH || !E.LH.calibrarFragMed) return;
      var Mc = fmedLista()
        .filter(function (m) {
          return +m.p80 > 0;
        })
        .map(function (m) {
          return {
            fecha: m.fecha,
            p80: +m.p80,
            x50: +m.x50 > 0 ? +m.x50 : null,
            B: +m.B > 0 ? +m.B : null,
            E: +m.E > 0 ? +m.E : null
          };
        });
      if (!Mc.length) {
        toast('Anota al menos un P80 medido');
        return;
      }
      var dc = sanear(D),
        cc = E.LH.calibrarFragMed(dc, Mc);
      if (!cc) return;
      ['A', 'nF', 'sigma', 'nMed', 'p80', 'calB', 'calE'].forEach(function (k) {
        D.frag[k] = dc.frag[k];
      });
      S.fragRes = cc;
      changed(true);
      toast(
        'Roca calibrada con ' +
          Mc.length +
          ' disparo' +
          (Mc.length > 1 ? 's' : '') +
          ': factor A ' +
          f1(cc.A0) +
          ' → ' +
          f1(cc.A) +
          (Mc.length > 1 ? ', dispersión ±' + f0(cc.cv) + ' %' : '') +
          '. Guarda el diseño para conservarla.'
      );
    } else if (act === 'fragQuitar') {
      D.frag = Object.assign({}, D.frag || {}, { A: null, calB: null, calE: null, nF: null, sigma: null, nMed: null });
      S.fragRes = null;
      changed(true);
      toast('Calibración quitada');
    } else if (act === 'descartarVar') {
      var yd = S.disenos[id];
      if (!yd || !confirm('¿Descartar esta variante de campo? Queda en la biblioteca como descartada.')) return;
      yd.estado = 'descartada';
      saveDoc('disenos', id, strip(yd)).then(function () {
        renderAll();
        toast('Variante descartada');
      });
    } else if (act === 'estandar' && S.disenos[id] && !S.disenos[id].estandar) {
      marcarEstandar(id).then(function () {
        vBiblio();
        if (id === S.id)
          syncFrente().then(function (f) {
            if (f) toast('Estándar del frente: el QA de la app compara contra este diseño');
          });
        else toast('Marcado como estándar del frente.');
      });
    } else if (act === 'estandar') {
      var y = S.disenos[id];
      if (!y) return;
      y.estandar = !y.estandar;
      saveDoc('disenos', id, strip(y)).then(function () {
        vBiblio();
        if (y.estandar && id === S.id)
          syncFrente().then(function (f) {
            if (f) toast('Estándar del frente: el QA de la app compara contra este diseño');
          });
        else if (y.estandar) toast('Marcado como estándar. Ábrelo y guárdalo para que el QA del frente lo use.');
      });
    } else if (act === 'borrar') {
      if (!confirm('¿Borrar este diseño para toda la mina?')) return;
      sb.from('docs')
        .delete()
        .eq('mina_id', S.mina.id)
        .eq('coll', 'disenos')
        .eq('id', id)
        .then(function (r) {
          if (r.error) {
            toast(r.error.message);
            return;
          }
          delete S.disenos[id];
          if (S.id === id) S.id = null;
          vBiblio();
          toast('Diseño borrado');
        });
    }
  });
  document.addEventListener('submit', function (e) {
    if (e.target.id !== 'fDisp') return;
    e.preventDefault();
    var f = new FormData(e.target),
      g = function (k) {
        var v = f.get(k);
        return v === '' || v == null ? null : +v;
      };
    var o = {
      fecha: f.get('fecha'),
      turno: +f.get('turno') || 0,
      frente: f.get('frente') || '',
      perf: g('perf'),
      avance: g('avance'),
      tal: g('tal'),
      talc: g('talc'),
      kg: g('kg'),
      ancho: g('ancho'),
      alto: g('alto'),
      culote: g('culote'),
      fall: g('fall'),
      hcf: g('hcf'),
      acu: g('acu'),
      nota: String(f.get('nota') || '').trim(),
      diseno: S.id || null,
      origen: 'pro',
      ts: Date.now(),
      rocaTipo: String(f.get('rocaTipo') || ''),
      obCMS: g('obCMS'),
      ubCMS: g('ubCMS'),
      volCMS: g('volCMS'),
      offC: g('offC'),
      offI: g('offI'),
      offD: g('offD'),
      offP: g('offP')
    };
    var g0 = sanear(D).geom;
    o.secW = g0.W;
    o.secH = g0.H;
    o.forma = g0.forma;
    var mR = R && R.d && R.d.malla ? R.d.malla : D.malla;
    o.dis = {
      L: g0.L,
      d: +D.malla.d,
      B: +mR.B,
      E: +mR.E,
      cont: +D.malla.contornoPct,
      contRatio: R.contorno ? +R.contorno.ratio.toFixed(3) : null,
      EV: R.contorno && R.contorno.EV ? +R.contorno.EV.toFixed(3) : null,
      rmr: +D.roca.rmr,
      fc: +R.fc.toFixed(3),
      phi: +R.phiEq.toFixed(4),
      nb: R.holes.length,
      kg: +R.kg.toFixed(1),
      corte: D.corte.tipo
    };
    if (sciEstado() === 'si' && R && R.cR && /^qrcs/.test(R.cR.modo))
      o.sci = {
        v: 1,
        modo: R.cR.modo,
        q: +D.roca.q,
        ucs: +D.roca.ucs,
        rmr: +D.roca.rmr,
        est: D.roca.estructura,
        cbar: +R.cbar.toFixed(4),
        c: +R.c.toFixed(4),
        B: +mR.B,
        E: +mR.E,
        d: +D.malla.d,
        qLin: R.q != null ? +(+R.q).toFixed(3) : null,
        exp: D.exp && D.exp.id,
        area: R.A != null ? +(+R.A).toFixed(2) : null
      };
    if (!o.frente) {
      toast('Elige el frente');
      return;
    }
    if (!(o.perf > 0 && o.avance > 0)) {
      toast('Falta el largo perforado o el avance medido');
      return;
    }
    if (o.avance > o.perf * 1.05) {
      toast('El avance no puede superar el largo perforado');
      return;
    }
    if (o.hcf != null && o.hcf > 100) {
      toast('Las medias cañas van de 0 a 100 %');
      return;
    }
    if (!(S.rol === 'admin' || S.rol === 'colaborador')) {
      toast('Tu rol no permite registrar disparos');
      return;
    }
    var id = uid(),
      kp = E.kpiDisparo(o, geomDe(o));
    if (
      kp.volRatio != null &&
      Math.abs(kp.volRatio - 1) > 0.12 &&
      !confirm(
        'El volumen CMS (' +
          o.volCMS +
          ' m³) no cuadra con la sección de diseño × avance y los porcentajes (' +
          Math.round(kp.volRatio * 100) +
          ' % de lo esperado). Puede ser un dato copiado de otro disparo, avance de dos disparos o una sección distinta. ¿Guardar igual?'
      )
    )
      return;
    function listo(txt) {
      o.id = id;
      S.disparos.push(o);
      vReal();
      toast(
        txt +
          ': avance ' +
          f2(o.avance) +
          ' m (' +
          f0(kp.eff) +
          ' %)' +
          (kp.sobre != null ? ', sobreexcavación ' + f0(kp.sobre) + ' %' : '')
      );
    }
    function encolar() {
      var c = colaLeer();
      c.push({ id: id, data: o, uid: S.uid, mina: S.mina && S.mina.id });
      colaGuardar(c);
      listo('Sin conexión: guardado en el equipo');
    }
    if (!navigator.onLine) {
      encolar();
      return;
    }
    sb.from('docs')
      .upsert({ mina_id: S.mina.id, coll: 'disparos', id: id, data: o })
      .then(function (r) {
        if (r.error) {
          if (/row-level|permission/i.test(r.error.message)) {
            toast('Sin permiso para guardar disparos en esta mina');
            return;
          }
          encolar();
          return;
        }
        listo('Disparo guardado');
      }, encolar);
  });
  document.addEventListener('submit', function (e) {
    if (e.target.id !== 'fSis') return;
    e.preventDefault();
    var f = new FormData(e.target),
      o = { fecha: f.get('fecha'), dist: +f.get('dist'), q: +f.get('q'), ppv: +f.get('ppv'), frente: D.frente || '' };
    if (!(o.dist > 0 && o.q > 0 && o.ppv > 0)) {
      toast('Completa distancia, kg por retardo y PPV');
      return;
    }
    if (!S.pro) {
      toast('Las lecturas se guardan con el plan Pro');
      return;
    }
    var id = uid();
    saveDoc('sismos', id, o).then(function (ok) {
      if (ok) {
        o.id = id;
        S.sismos[id] = o;
        vReal();
        toast('Lectura guardada');
      }
    });
  });
  window.addEventListener('beforeunload', function (e) {
    if (S.dirty) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  /* ---------- simulación ---------- */
  function stopSim() {
    if (S.sim && S.sim.raf) cancelAnimationFrame(S.sim.raf);
    if (S.sim) S.sim.run = false;
  }
  function simToggle() {
    var VD = LHm() ? vDisenoLH : vDiseno;
    if (S.sim && S.sim.run) {
      stopSim();
      VD();
      return;
    }
    var end = simFin();
    if (!S.sim || S.sim.t >= end) S.sim = { t: 0 };
    S.sim.run = true;
    var last = performance.now();
    var viz = !LHm() && window.SVE && SVE.VIZ;
    if (viz) vDiseno();
    var speed = LHm() ? 0.15 : +S.simV || (end > 2000 ? 1 : 0.25);
    (function step(now) {
      if (!S.sim || !S.sim.run) return;
      S.sim.t += (now - last) * speed;
      last = now;
      if (S.sim.t >= end) {
        S.sim.t = end;
        S.sim.run = false;
      }
      if (viz) vizFrame(S.sim.t);
      else {
        var el = $('#scheme');
        if (el) {
          el.innerHTML = LHm() ? ringSVG(S.sim.t) : scheme(S.sim.t);
          $('#simT').textContent = f0(S.sim.t) + ' ms';
        }
      }
      if (S.sim.run) S.sim.raf = requestAnimationFrame(step);
      else VD();
    })(last);
    var b = document.querySelector('[data-a="sim"]');
    if (b) b.textContent = 'Pausa';
  }

  /* ---------- datos (Supabase) ---------- */
  function strip(o) {
    var c = Object.assign({}, o);
    delete c.id;
    return c;
  }
  function saveDoc(coll, id, data) {
    return sb
      .from('docs')
      .upsert({ mina_id: S.mina.id, coll: coll, id: id, data: data })
      .then(
        function (r) {
          if (r.error) {
            toast(
              /row-level|permission/i.test(r.error.message)
                ? 'Sin permiso: requiere plan Pro activo y rol Colaborador o Administrador.'
                : 'No se pudo guardar: ' + r.error.message
            );
            return false;
          }
          return true;
        },
        function () {
          toast('Sin conexión: no se guardó');
          return false;
        }
      );
  }
  /* el diseño estándar del frente pasa a ser la referencia del QA en la app (frente.diseno) */
  function syncFrente() {
    if (LHm() || !D.frente || !S.frentes[D.frente] || !R || !R.holes) return Promise.resolve(false);
    var rm = D.roca && +D.roca.rmr,
      cls = !(rm > 0) ? 'III' : rm > 80 ? 'I' : rm > 60 ? 'II' : rm > 40 ? 'III' : rm > 20 ? 'IV' : 'V';
    var snap = {
      cls: cls,
      N: R.holes.filter(function (h) {
        return h.t !== 'alivio';
      }).length,
      carg: R.nCarg,
      L: +(+D.geom.L).toFixed(3),
      A: +(+R.av).toFixed(3),
      kg: +(+R.kg).toFixed(2),
      fc: +(+R.fc).toFixed(3),
      S: +(+R.A).toFixed(3),
      barra: Math.round((+D.geom.L + 0.12) / 0.3048),
      fecha: new Date().toISOString().slice(0, 10),
      src: 'pro',
      nombre: String(D.nombre || '').slice(0, 100)
    };
    return sb
      .rpc('docs_fusionar', {
        p_mina: S.mina.id,
        p_coll: 'frentes',
        p_id: D.frente,
        p_ch: { diseno: snap },
        p_del: [],
        p_full: null
      })
      .then(
        function (r) {
          if (r.error) {
            toast(
              'El diseño se guardó, pero no se pudo fijar como referencia del frente (requiere rol Administrador).'
            );
            return false;
          }
          S.frentes[D.frente].diseno = snap;
          return true;
        },
        function () {
          return false;
        }
      );
  }
  function guardar() {
    if (S.demo) {
      toast('En la demo no se guarda. Crea tu mina gratis: 30 días con Pro incluido para las primeras 10 minas.');
      return;
    }
    if (!D.nombre) {
      toast('Ponle un nombre al diseño');
      $('#mNombre').focus();
      return;
    }
    var id = S.id || uid(),
      now = new Date();
    var doc = {
      nombre: String(D.nombre).slice(0, 100),
      frente: D.frente || '',
      design: D,
      rev: (S.id && S.disenos[S.id] ? +S.disenos[S.id].rev || 1 : 0) + 1,
      estandar: S.id && S.disenos[S.id] ? !!S.disenos[S.id].estandar : false,
      actualizado: now.toISOString().slice(0, 16).replace('T', ' '),
      por: S.uid,
      resumen: LHm()
        ? {
            tipo: 'larga',
            n: R.A.holes.length,
            kg: +R.kgDisp.toFixed(0),
            ind: f2(R.pfAn) + ' kg/t · ' + f2(R.costo.porT) + ' USD/t',
            estado: R.estado
          }
        : {
            n: R.holes.length,
            kg: +R.kg.toFixed(1),
            fc: +R.fc.toFixed(2),
            usdM: +R.costo.porM.toFixed(0),
            ind: f2(R.fc) + ' kg/m³ · ' + f0(R.costo.porM) + ' USD/m',
            estado: R.estado,
            av: +R.av.toFixed(2)
          }
    };
    saveDoc('disenos', id, doc).then(function (ok) {
      if (!ok) return;
      S.id = id;
      doc.id = id;
      S.disenos[id] = doc;
      S.dirty = false;
      renderAll();
      if (doc.estandar)
        syncFrente().then(function (f) {
          toast(
            f
              ? 'Diseño guardado. Es la referencia del QA de ' + (S.frentes[D.frente] || {}).nombre
              : 'Diseño guardado para toda la mina'
          );
        });
      else toast('Diseño guardado para toda la mina');
    });
  }
  /* viene del Diseño de la app con ?frente=: abre su diseño estándar o arma uno nuevo con la sección del frente y el equipo de Ajustes */
  function desdeApp() {
    var id = new URLSearchParams(location.search).get('frente');
    if (!id) return;
    try {
      history.replaceState(null, '', location.pathname);
    } catch (e) {}
    var f = S.frentes[id];
    if (!f) return;
    var st = Object.keys(S.disenos)
      .map(function (k) {
        return S.disenos[k];
      })
      .filter(function (x) {
        return (
          x.frente === id && x.kind !== 'revision' && (x.origen !== 'campo' || x.estado === 'aprobada') && x.design
        );
      })
      .sort(function (a, b) {
        return (
          (b.estandar ? 1 : 0) - (a.estandar ? 1 : 0) || String(b.actualizado || '').localeCompare(a.actualizado || '')
        );
      })[0];
    if (st) {
      var dd = mallaPrevia(JSON.parse(JSON.stringify(st.design)));
      D = Object.assign(dd.tipo === 'larga' ? E.LH.defaultsLH() : E.defaults(), dd);
      S.id = st.id;
      S.dirty = false;
      S.tab = 'diseno';
      renderSteps();
      toast('Diseño ' + (st.estandar ? 'estándar' : 'más reciente') + ' de ' + f.nombre);
      return;
    }
    if (D.frente === id && !LHm()) return;
    /* sin diseño propio: parte del estándar de la mina con la sección más parecida (mismo criterio que la app) */
    var S0 = (+f.ancho || 2) * (+f.alto || 2.2),
      sg = esTajo(f)
        ? null
        : Object.keys(S.disenos)
            .map(function (k) {
              return S.disenos[k];
            })
            .filter(function (x) {
              return (
                x.estandar &&
                (x.origen !== 'campo' || x.estado === 'aprobada') &&
                x.kind !== 'revision' &&
                x.design &&
                x.design.geom &&
                x.design.tipo !== 'larga'
              );
            })
            .sort(function (a, b) {
              return (
                Math.abs(Math.log((a.design.geom.W * a.design.geom.H) / S0)) -
                Math.abs(Math.log((b.design.geom.W * b.design.geom.H) / S0))
              );
            })[0];
    if (sg) {
      var d2 = mallaPrevia(JSON.parse(JSON.stringify(sg.design)));
      D = Object.assign(E.defaults(), d2);
      D.frente = id;
      D.nombre = f.nombre || '';
      if (+f.ancho) D.geom.W = +f.ancho;
      if (+f.alto) D.geom.H = +f.alto;
      S.id = null;
      S.tab = 'diseno';
      renderSteps();
      changed(true);
      toast(
        'Nuevo diseño para ' +
          f.nombre +
          ' a partir del estándar «' +
          (sg.nombre || '') +
          '», con la sección del frente'
      );
      return;
    }
    if (esTajo(f)) {
      D = E.LH.defaultsLH();
      D.frente = id;
      D.nombre = f.nombre || '';
      tajoDe(f);
      geoAplicar(f);
      S.id = null;
      S.tab = 'diseno';
      renderSteps();
      changed(true);
      toast('Diseño de taladros largos para ' + f.nombre + ', con las medidas del tajo');
      return;
    }
    D = E.defaults();
    D.frente = id;
    D.nombre = f.nombre || '';
    if (+f.ancho) D.geom.W = +f.ancho;
    if (+f.alto) D.geom.H = +f.alto;
    var RP = {
      I: [90, 180, 'masiva'],
      II: [70, 120, 'masiva'],
      III: [50, 80, 'moderada'],
      IV: [30, 40, 'fracturada'],
      V: [15, 15, 'fracturada']
    }[f.roca];
    if (RP) {
      D.roca.rmr = RP[0];
      D.roca.ucs = RP[1];
      D.roca.estructura = RP[2];
    }
    geoAplicar(f);
    var c = S.cfgPro;
    if (c) {
      if (+c.broca) D.malla.d = +c.broca;
      if (+c.rim) D.corte.dAliv = +c.rim;
      if (+c.nAliv) D.corte.nAliv = +c.nAliv;
      if (+c.barra) D.geom.L = Math.round((+c.barra * 0.3048 - 0.12) * 100) / 100;
      if (c.exp) D.exp.id = c.exp;
      D.doc.equipo = c.eq === 'jumbo' ? 'Jumbo electrohidráulico' : 'Perforadora manual (jackleg)';
    } else if (D.geom.W * D.geom.H >= 14) {
      /* sección de jumbo y sin equipo en Ajustes: parte con barra de 12 a 13 pies, no con la perforadora manual */
      D.malla.d = 45;
      D.corte.dAliv = 102;
      D.geom.L = 3.7;
      D.doc.equipo = 'Jumbo electrohidráulico';
    }
    S.id = null;
    S.tab = 'diseno';
    renderSteps();
    changed(true);
    toast(
      'Nuevo diseño para ' +
        f.nombre +
        ' con la sección del frente' +
        (c ? ' y el equipo de Ajustes' : D.geom.L > 3 ? ' y equipo de jumbo: ajústalo al tuyo' : '')
    );
  }
  async function cargar() {
    var m = S.mina.id;
    var q = await sb
      .from('docs')
      .select('coll,id,data')
      .eq('mina_id', m)
      .in('coll', ['frentes', 'disenos', 'sismos', 'ciencia', 'config'])
      .limit(2000);
    (q.data || []).forEach(function (x) {
      var o = Object.assign({}, x.data, { id: x.id });
      if (x.coll === 'frentes') S.frentes[x.id] = o;
      else if (x.coll === 'disenos') S.disenos[x.id] = o;
      else if (x.coll === 'ciencia') {
        if (x.id === 'consentimiento') S.sciDoc = o;
      } else if (x.coll === 'config') {
        if (x.id === 'pro') S.cfgPro = o;
      } else S.sismos[x.id] = o;
    });
    var since = new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10);
    var d = await sb
      .from('docs')
      .select('id,data')
      .eq('mina_id', m)
      .eq('coll', 'disparos')
      .gte('fecha', since)
      .limit(2000);
    S.disparos = (d.data || []).map(function (x) {
      return Object.assign({}, x.data, { id: x.id });
    });
  }

  /* ---------- informes ---------- */
  function svgPrint(svgEl) {
    var c = svgEl.cloneNode(true),
      cut = c.querySelector('#cutH');
    if (cut) cut.remove();
    if (!LHm() && R.holes) {
      var k = 100,
        g = R.d.geom,
        pad = 0.6,
        sx = function (x) {
          return (x + g.W / 2 + pad) * k;
        },
        sy = function (y) {
          return (g.H + pad - y) * k;
        };
      c.querySelectorAll('[data-h]').forEach(function (el) {
        var h = R.holes[+el.dataset.h];
        if (!h) return;
        var t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        t.setAttribute('x', sx(h.x) + 9);
        t.setAttribute('y', sy(h.y) + 15);
        t.setAttribute('font-size', '13');
        t.setAttribute('font-family', 'Helvetica,Arial,sans-serif');
        t.setAttribute('fill', '#111');
        t.textContent = h.id;
        el.appendChild(t);
      });
    }
    return new XMLSerializer()
      .serializeToString(c)
      .replace(/#2a231b/gi, '#ffffff')
      .replace(/#3a3025/gi, '#ffffff')
      .replace(/#1b1712/gi, '#ffffff')
      .replace(/#5B4A3A/g, '#f1ece3')
      .replace(/#C9B79C/g, '#222222')
      .replace(/#d9cdbb/g, '#222222')
      .replace(/#ffd36b/gi, '#a86b00')
      .replace(/stroke="#fff"/g, 'stroke="#222"')
      .replace(/fill="#fff"/g, 'fill="#111"');
  }
  function svgPng(svgEl, w, print) {
    return new Promise(function (res) {
      try {
        var s = (print ? svgPrint(svgEl) : new XMLSerializer().serializeToString(svgEl))
          .replace(/var\(--c-arr\)/g, '#E07B22')
          .replace(/var\(--c-ayu\)/g, '#D9A21B')
          .replace(/var\(--c-des\)/g, '#16A09A')
          .replace(/var\(--c-con\)/g, '#2F6FD6')
          .replace(/var\(--c-zap\)/g, '#8A4FD1')
          .replace(/var\(--c-seq\)/g, '#7A8794')
          .replace(/var\(--c-ali\)/g, '#ffffff');
        var vb = svgEl.viewBox.baseVal,
          h = (w * vb.height) / vb.width,
          img = new Image();
        img.onload = function () {
          var c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          var x = c.getContext('2d');
          if (print) {
            x.fillStyle = '#fff';
            x.fillRect(0, 0, w, h);
          }
          x.drawImage(img, 0, 0, w, h);
          res(
            print
              ? { data: c.toDataURL('image/jpeg', 0.86), w: w, h: h, fmt: 'JPEG' }
              : { data: c.toDataURL('image/png'), w: w, h: h, fmt: 'PNG' }
          );
        };
        img.onerror = function () {
          res(null);
        };
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
      } catch (e) {
        res(null);
      }
    });
  }
  function loadJsPDF() {
    return new Promise(function (res, rej) {
      if (window.jspdf) return res(window.jspdf.jsPDF);
      var s = document.createElement('script');
      s.src = '../vendor/jspdf-4.2.1.umd.min.js';
      s.onload = function () {
        res(window.jspdf.jsPDF);
      };
      s.onerror = rej;
      document.head.appendChild(s);
    });
  }
  function pdfMeta() {
    var d = S.id && S.disenos[S.id],
      rev = d ? +d.rev || 1 : 0,
      fr = (S.frentes[D.frente] || {}).nombre || '',
      now = new Date(),
      z = function (n) {
        return (n < 10 ? '0' : '') + n;
      };
    var cod =
      'VP-' +
      (fr
        ? fr
            .replace(/[^A-Za-z0-9]+/g, '')
            .slice(0, 10)
            .toUpperCase()
        : 'SINFRENTE') +
      '-' +
      now.getFullYear() +
      z(now.getMonth() + 1) +
      z(now.getDate());
    return {
      rev: rev,
      fr: fr,
      cod: cod,
      fecha: now.toLocaleDateString('es-EC') + ' ' + z(now.getHours()) + ':' + z(now.getMinutes())
    };
  }
  function pdfFirmas(doc, y, M, W, need) {
    need(34);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(15, 30, 43);
    doc.text('Aprobación', M, y);
    y += 1.8;
    doc.setDrawColor(14, 140, 134);
    doc.line(M, y, W - M, y);
    y += 6;
    var bw = (W - 2 * M - 8) / 3;
    ['Elaborado por', 'Revisado por', 'Aprobado por'].forEach(function (t, i) {
      var x = M + i * (bw + 4);
      doc.setDrawColor(170);
      doc.rect(x, y, bw, 24);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text(t, x + 2, y + 4.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(110);
      doc.text('Nombre:', x + 2, y + 11);
      doc.text('Firma:', x + 2, y + 17);
      doc.text('Fecha:', x + 2, y + 22);
      doc.setTextColor(15, 30, 43);
    });
    return y + 30;
  }
  function pdfPie(doc, M, W, txt, cod) {
    var n = doc.getNumberOfPages();
    for (var i = 1; i <= n; i++) {
      doc.setPage(i);
      doc.setDrawColor(200);
      doc.line(M, 286, W - M, 286);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(120);
      doc.text(doc.splitTextToSize(T(txt), W - 2 * M - 78)[0], M, 290);
      doc.text(T(cod) + '  ·  Página ' + i + ' de ' + n, W - M, 290, { align: 'right' });
    }
  }
  function T(s) {
    return String(s == null ? '' : s)
      .replace(/[≥]/g, '>=')
      .replace(/[≤]/g, '<=')
      .replace(/[–—]/g, '-')
      .replace(/[×]/g, 'x')
      .replace(/[√]/g, 'raiz ')
      .replace(/[^\x00-\xFF]/g, '');
  }
  /* DXF R12 (AutoCAD / topografía): perfil, barrenos por capa y etiquetas; unidades en metros */
  function dxf() {
    var o = ['0', 'SECTION', '2', 'ENTITIES'];
    function capa(l) {
      return String(l || '0')
        .toUpperCase()
        .replace(/[^A-Z0-9_]/g, '_')
        .slice(0, 31);
    }
    function line(l, x1, y1, x2, y2) {
      o.push(
        '0',
        'LINE',
        '8',
        capa(l),
        '10',
        x1.toFixed(4),
        '20',
        y1.toFixed(4),
        '30',
        '0',
        '11',
        x2.toFixed(4),
        '21',
        y2.toFixed(4),
        '31',
        '0'
      );
    }
    function circ(l, x, y, r) {
      o.push('0', 'CIRCLE', '8', capa(l), '10', x.toFixed(4), '20', y.toFixed(4), '30', '0', '40', r.toFixed(4));
    }
    function text(l, x, y, h, t) {
      o.push(
        '0',
        'TEXT',
        '8',
        capa(l),
        '10',
        x.toFixed(4),
        '20',
        y.toFixed(4),
        '30',
        '0',
        '40',
        h.toFixed(3),
        '1',
        String(t).replace(/[^\x20-\x7E]/g, '')
      );
    }
    function perfil(g, ox, oy, l) {
      var pts = E.perfilPts(g, 40);
      pts.push(pts[0]);
      for (var i = 1; i < pts.length; i++)
        line(l, ox + pts[i - 1][0], oy + pts[i - 1][1], ox + pts[i][0], oy + pts[i][1]);
    }
    if (LHm()) {
      var b = D.bloque;
      R.A.holes.forEach(function (h) {
        line('Taladros', h.x0, h.y0, h.x1, h.y1);
        circ('Collares', h.x0, h.y0, D.perf.d / 2000);
        text('Etiquetas', h.x1 + 0.05, h.y1 + 0.05, 0.15, h.id + ' ' + h.len.toFixed(1) + 'm');
      });
      if (R.Z && R.Z.der) {
        var y0 = R.Z.y0 || 0,
          y1 = y0 + (R.Z.banco || b.H);
        line('Veta', R.Z.izq(y0), y0, R.Z.izq(y1), y1);
        line('Veta', R.Z.der(y0), y0, R.Z.der(y1), y1);
      }
    } else {
      perfil(D.geom, 0, 0, 'Perfil');
      R.holes.forEach(function (h) {
        var r = (h.t === 'alivio' ? D.corte.dAliv : D.malla.d) / 2000;
        circ(h.g, h.x, h.y, Math.max(r, 0.01));
        text('Etiquetas', h.x + 0.05, h.y + 0.05, 0.06, h.id + (h.p ? ' ' + E.numLbl(R.serie, h.p) : ''));
      });
    }
    text('Titulo', 0, -0.4, 0.12, 'Structiar Per&Vol - ' + (D.nombre || 'diseno'));
    o.push('0', 'ENDSEC', '0', 'EOF');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([o.join('\r\n')], { type: 'application/dxf' }));
    a.download =
      (LHm() ? 'Anillo-' : 'Frente-') + (D.nombre || 'diseno').replace(/[^\w\-]+/g, '-').slice(0, 40) + '.dxf';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      a.remove();
    }, 500);
    toast('Plano DXF descargado');
  }
  /* ---------- boca y fondo de cada taladro ---------- */
  function ubicacion() {
    var loc = D.loc || {},
      faltan = [
        ['e', 'este'],
        ['n', 'norte'],
        ['z', 'cota']
      ].filter(function (x) {
        return loc[x[0]] == null || loc[x[0]] === '';
      });
    if (faltan.length === 3)
      return (
        'Sin ubicar en la mina: las coordenadas salen desde el centro del piso ' +
        (LHm() ? 'de la galería inferior, donde empieza el tajo.' : 'del frente.') +
        ' Para tenerlas en este, norte y cota, llena «Ubicación en la mina».'
      );
    if (faltan.length)
      return (
        'A la ubicación le falta ' +
        faltan
          .map(function (x) {
            return x[1];
          })
          .join(' y ') +
        ': por ahora las coordenadas salen desde el centro del piso.'
      );
    return (
      'En coordenadas de la mina, con rumbo ' +
      f0(LHm() ? +D.rumbo || 0 : +D.geom.rumbo || 0) +
      '°' +
      (LHm()
        ? (D.loc.sentido === 'contra'
            ? ' y los anillos en contra del rumbo'
            : ' y los anillos en el sentido del rumbo') + '. Comprueba que sean los de tu tajo.'
        : ' y gradiente ' +
          f1(+D.geom.grad || 0) +
          ' %. Comprueba el rumbo y actualiza la ubicación cuando avance el frente.')
    );
  }
  function panelTaladros() {
    return (
      '<div class="panel noprint" id="pTal"><div class="ph"><h3>Coordenadas de los taladros</h3><small class="mute">' +
      f0(E.TAL.taladros(R).length) +
      ' taladros · boca y fondo</small></div><p class="note" style="margin-top:0">' +
      ubicacion() +
      (LHm()
        ? ' Incluye todos los anillos del tajo; los taladros de la cuña no van porque no tienen posición en el diseño.'
        : ' El contorno y las zapateras abren ' +
          f2(R.dano.realce) +
          ' m hacia afuera en el fondo para dejar sitio a la perforadora.') +
      '</p><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button type="button" class="btn sm" data-a="talCsv">CSV para otro programa</button><button type="button" class="btn g sm" data-a="talExcel">CSV para Excel</button></div></div>'
    );
  }
  function descargaTaladros(excel) {
    var txt = E.TAL.csv(R, excel);
    /* se vuelve a leer y se compara con el diseño antes de entregarlo */
    if (!(E.TAL.diferencia(txt, R) <= E.TAL.TOLERANCIA)) {
      toast('El archivo no coincide con el diseño y no se descargó. Revisa la ubicación y vuelve a intentarlo.');
      return;
    }
    dlText(
      'Taladros-' + (D.nombre || 'diseno').replace(/[^\w\-]+/g, '-').slice(0, 40) + '.csv',
      (excel ? '\ufeff' : '') + txt
    );
    toast(f0(E.TAL.taladros(R).length) + ' taladros descargados y comprobados contra el diseño');
  }
  function dlText(name, txt) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv' }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      a.remove();
    }, 500);
  }
  function csvLH() {
    var rows = [
      [
        'anillo',
        'taladro',
        'angulo_grados',
        'longitud_m',
        'barras',
        'collar_sin_carga_m',
        'carga_m',
        'taco_fondo_m',
        'kg',
        'cebos',
        'conecta',
        'salida_ms'
      ]
    ];
    E.LH.hojaSimba(R, !!R.anillos).forEach(function (x) {
      rows.push([
        'A' + x.anillo,
        x.id,
        x.ang.toFixed(1),
        x.len.toFixed(2),
        x.barras || '',
        x.taco.toFixed(2),
        x.carg.toFixed(2),
        (x.tacoInf || 0).toFixed(2),
        x.kg.toFixed(1),
        x.boost || 0,
        x.conecta ? 'si' : 'no',
        x.ms
      ]);
    });
    dlText(
      'Hoja-Simba-' + (D.nombre || 'tajo').replace(/[^\w\-]+/g, '-').slice(0, 40) + '.csv',
      '\ufeff' +
        rows
          .map(function (r) {
            return r.join(';');
          })
          .join('\n')
    );
  }
  async function pdfLH() {
    toast('Preparando el reporte…');
    var J;
    try {
      J = await loadJsPDF();
    } catch (e) {
      toast('No se pudo cargar el generador de PDF');
      return;
    }
    if (S.tab !== 'diseno') {
      S.tab = 'diseno';
      renderAll();
    }
    var png = await svgPng($('#svgS'), 1400, true);
    var doc = new J({ unit: 'mm', format: 'a4' }),
      W = 210,
      M = 14,
      y = 0;
    function head() {
      doc.setFillColor(14, 34, 51);
      doc.rect(0, 0, W, 20, 'F');
      doc.setTextColor(255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text('STRUCTIAR', M, 12);
      doc.setTextColor(53, 198, 190);
      doc.text('· Per&Vol · Barrenación larga', M + 30, 12);
      doc.setFontSize(8.5);
      doc.setTextColor(200, 215, 222);
      doc.setFont('helvetica', 'normal');
      doc.text(T((S.mina && S.mina.nombre) || ''), W - M, 12, { align: 'right' });
      y = 28;
      doc.setTextColor(15, 30, 43);
    }
    function need(h) {
      if (y + h > 280) {
        doc.addPage();
        head();
      }
    }
    function row(cols, ws, b) {
      need(6);
      var x = M;
      doc.setFont('helvetica', b ? 'bold' : 'normal');
      doc.setFontSize(8.8);
      cols.forEach(function (c, i) {
        doc.text(T(c).slice(0, Math.floor(ws[i] / 1.6)), x, y);
        x += ws[i];
      });
      y += 5;
    }
    function h2(t) {
      y += 2.5;
      need(12);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.5);
      doc.text(T(t), M, y);
      y += 1.8;
      doc.setDrawColor(14, 140, 134);
      doc.line(M, y, W - M, y);
      y += 5;
    }
    head();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(T(D.nombre || 'Diseño de tajo'), M, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(90, 107, 120);
    var MT = pdfMeta();
    doc.text(
      T(
        (MT.fr ? 'Frente: ' + MT.fr + ' · ' : '') +
          'Responsable: ' +
          (D.responsable || '-') +
          ' · Estado: ' +
          R.estado.toUpperCase()
      ),
      M,
      y
    );
    y += 4.6;
    doc.text(
      T(
        'Código ' + MT.cod + ' · ' + (MT.rev ? 'Revisión ' + MT.rev : 'Borrador sin guardar') + ' · Emitido ' + MT.fecha
      ),
      M,
      y
    );
    doc.setTextColor(15, 30, 43);
    y += 8;
    h2('Resumen');
    [
      ['Altura entre niveles', f1(D.bloque.H) + ' m', 'Veta', f1(D.veta.w) + ' m · ' + D.veta.dip + ' grados'],
      [
        'Taladros por anillo',
        R.A.holes.length + ' · ' + f1(R.A.metros) + ' m',
        'Burden / espac.',
        f2(D.perf.B) + ' / ' + f2(D.perf.E) + ' m · Ø' + D.perf.d
      ],
      [
        'Toneladas del disparo',
        f0(R.tonDisp) + ' t (' + R.nDisp + ' anillos)',
        'Explosivo',
        f0(R.kgDisp) + ' kg · ' + T(R.prod.nombre)
      ],
      ['Factor de potencia', f2(R.pfAn) + ' kg/t (obj. ' + f2(R.pfObj) + ')', 'kg por retardo', f0(R.kgRet) + ' kg'],
      [
        'Dilución',
        f1(R.dil) + ' % · ley ' + f2(R.leyDil) + ' g/t',
        'Mathews',
        R.M.Np > 0 ? f1(R.M.Np) + ' / RH ' + f1(R.M.HR) + ' · ' + R.M.estado : 'sin datos'
      ],
      [
        'Vibración',
        f0(R.ppv) + ' mm/s a ' + D.vibr.dist + ' m',
        'Costo',
        f2(R.costo.porT) + ' USD/t · ' + f0(R.costo.total) + ' USD'
      ]
    ].forEach(function (r) {
      row(r, [38, 54, 30, 60]);
    });
    if (png) {
      var iw = 120,
        ih = (iw * png.h) / png.w;
      if (ih > 130) {
        ih = 130;
        iw = (ih * png.w) / png.h;
      }
      need(ih + 12);
      h2('Sección del anillo');
      doc.addImage(png.data, png.fmt, (W - iw) / 2, y, iw, ih);
      y += ih + 4;
    }
    h2('Alertas QA/QC');
    R.alertas.forEach(function (a) {
      var t = (a.nivel === 'ok' ? '[OK] ' : a.nivel === 'aviso' ? '[AVISO] ' : '[REVISAR] ') + a.txt;
      doc.splitTextToSize(T(t), W - 2 * M).forEach(function (l) {
        need(5);
        doc.setFont('helvetica', a.nivel === 'ok' ? 'normal' : 'bold');
        doc.setFontSize(8.8);
        doc.text(l, M, y);
        y += 4.4;
      });
    });
    h2('Hoja de perforación y carga');
    row(
      ['Anillo', 'Taladro', 'Ángulo', 'Long. m', 'Taco m', 'Carga m', 'kg', 'Salida ms'],
      [18, 20, 20, 22, 20, 22, 20, 22],
      true
    );
    E.LH.hojaSimba(R).forEach(function (x) {
      row(
        ['A' + x.anillo, x.id, f1(x.ang), f2(x.len), f2(x.taco), f2(x.carg), f1(x.kg), f0(x.ms)],
        [18, 20, 20, 22, 20, 22, 20, 22]
      );
    });
    h2('Costos');
    R.costo.items.forEach(function (i) {
      row([i[1], f1(i[2]) + ' ' + i[3], f2(i[4]), f2(i[5]) + ' USD'], [80, 35, 25, 40]);
    });
    row(['Total del disparo', '', '', f2(R.costo.total) + ' USD'], [80, 35, 25, 40], true);
    y += 4;
    y = pdfFirmas(doc, y, M, W, need);
    pdfPie(
      doc,
      M,
      W,
      'Estimaciones con métodos públicos (Langefors, Mathews, Clark y Pakalnis, distancia escalada). Calibrar con datos de la mina. Structiar Per&Vol.',
      MT.cod
    );
    doc.save(
      'Tajo-' +
        T(D.nombre || 'diseno')
          .replace(/[^\w\-]+/g, '-')
          .slice(0, 40) +
        '.pdf'
    );
    toast('Reporte descargado');
  }
  /* Hoja estándar de perforación y voladura (A3 apaisado, 3 hojas): 1) plano acotado, perfil, arranque, carguío por grupo,
   tablas de perforación, barrenos, explosivos y accesorios, indicadores y cajetín; 2) secuencia de iniciación con el número
   de cada barreno y la tabla de detonadores; 3) análisis: onda elemental sobre la secuencia real, vibración, daño y QA/QC. */
  async function pdfEstandar() {
    if (LHm()) return pdfLH();
    toast('Preparando la hoja estándar…');
    var J;
    try {
      J = await loadJsPDF();
    } catch (e) {
      toast('No se pudo cargar el generador de PDF');
      return;
    }
    var doc = new J({ unit: 'mm', format: 'a3', orientation: 'landscape' }),
      PW = 420,
      PH = 297,
      M = 10,
      d = R.d,
      g = d.geom,
      ml = d.malla,
      MT = pdfMeta(),
      MAT = R.mat || E.materiales(R, S.cat),
      P = E.planCarga(R),
      dc = d.doc || {},
      serie = R.serie || {};
    var INK = [15, 30, 43],
      MUTE = [100, 112, 124],
      LINE = [150, 160, 170],
      ACC = [14, 140, 134];
    var COL = {
      arranque: [224, 123, 34],
      destrozo: [22, 160, 154],
      contorno: [47, 111, 214],
      zapatera: [138, 79, 209],
      sequia: [120, 120, 120]
    };
    var aprobado = dc.estado === 'aprobado' && dc.elab && dc.rev && dc.aprob,
      estTxt = aprobado
        ? 'APROBADO'
        : dc.estado === 'revision'
          ? 'EN REVISIÓN'
          : 'BORRADOR' + (dc.estado === 'aprobado' ? ' (faltan firmas)' : '');
    function c(a) {
      doc.setTextColor(a[0], a[1], a[2]);
    }
    function tx(s, x, y, o) {
      o = o || {};
      doc.setFont('helvetica', o.b ? 'bold' : 'normal');
      doc.setFontSize(o.s || 7.5);
      c(o.c || INK);
      doc.text(T(s), x, y, { align: o.a || 'left', angle: o.ang || 0 });
    }
    function caja(x, y, w, h, t) {
      doc.setDrawColor(LINE[0], LINE[1], LINE[2]);
      doc.setLineWidth(0.25);
      doc.rect(x, y, w, h);
      if (t) {
        doc.setFillColor(236, 242, 244);
        doc.rect(x, y, w, 5.2, 'F');
        doc.rect(x, y, w, 5.2);
        tx(t, x + 2, y + 3.7, { b: true, s: 7.8 });
      }
    }
    /* tabla: ws en mm; filas con [texto...]; la primera fila como encabezado si hd */
    function tabla(x, y, ws, filas, hd, rh) {
      rh = rh || 4.4;
      filas.forEach(function (f, i) {
        var xx = x,
          b = (hd && i === 0) || f.b;
        if (b && hd && i === 0) {
          doc.setFillColor(246, 248, 249);
          doc.rect(
            x,
            y,
            ws.reduce(function (a, v) {
              return a + v;
            }, 0),
            rh,
            'F'
          );
        }
        (f.cells || f).forEach(function (v, j) {
          var al = j > 0 && /^[-−]?[\d.,]+( |$)|^[\d.,]+$/.test(String(v)) ? 'right' : 'left';
          var s = T(v);
          var mw = ws[j] - 1.6;
          doc.setFont('helvetica', b ? 'bold' : 'normal');
          doc.setFontSize(7.2);
          while (s.length > 2 && doc.getTextWidth(s) > mw) s = s.slice(0, -1);
          tx(s, al === 'right' ? xx + ws[j] - 0.8 : xx + 0.8, y + rh - 1.2, { b: b, s: 7.2, a: al });
          xx += ws[j];
        });
        doc.setDrawColor(215, 221, 226);
        doc.setLineWidth(0.15);
        doc.line(
          x,
          y + rh,
          x +
            ws.reduce(function (a, v) {
              return a + v;
            }, 0),
          y + rh
        );
        y += rh;
      });
      return y;
    }
    function cota(x1, y1, x2, y2, t, off, vert) {
      doc.setDrawColor(90, 100, 110);
      doc.setLineWidth(0.18);
      doc.line(x1, y1, x2, y2);
      [
        [x1, y1],
        [x2, y2]
      ].forEach(function (p) {
        if (vert) doc.line(p[0] - 1, p[1], p[0] + 1, p[1]);
        else doc.line(p[0], p[1] - 1, p[0], p[1] + 1);
      });
      if (vert) tx(t, x1 + (off || -1.2), (y1 + y2) / 2, { s: 6.8, a: 'center', ang: 90, c: [60, 70, 80] });
      else tx(t, (x1 + x2) / 2, y1 + (off || -1.2), { s: 6.8, a: 'center', c: [60, 70, 80] });
    }
    function holeCol(h) {
      return h.t === 'alivio' ? null : COL[h.t] || [90, 90, 90];
    }
    function m2(v) {
      return f2(v);
    }
    /* plano frontal a escala normalizada; devuelve transformaciones */
    function plano(bx, by, bw, bh, o) {
      o = o || {};
      var dens = [10, 15, 20, 25, 30, 40, 50, 60, 75, 100, 125, 150, 200, 250],
        den =
          dens.filter(function (n) {
            return (g.W * 1000) / n <= bw - 44 && (g.H * 1000) / n <= bh - (o.lbl ? 22 : 34);
          })[0] || 300,
        k = 1000 / den;
      var ox = bx + bw / 2 - (o.dx || 0),
        oy = by + bh - (o.lbl ? 12 : 24),
        X = function (x) {
          return ox + x * k;
        },
        Y = function (y) {
          return oy - y * k;
        },
        pts = E.perfilPts(g, 72);
      doc.setFillColor(250, 246, 238);
      doc.setDrawColor(70, 60, 50);
      doc.setLineWidth(0.5);
      doc.lines(
        pts
          .slice(1)
          .map(function (p, i) {
            return [(p[0] - pts[i][0]) * k, -(p[1] - pts[i][1]) * k];
          })
          .concat([[(pts[0][0] - pts[pts.length - 1][0]) * k, -(pts[0][1] - pts[pts.length - 1][1]) * k]]),
        X(pts[0][0]),
        Y(pts[0][1]),
        [1, 1],
        'FD',
        true
      );
      doc.setLineWidth(0.15);
      doc.setDrawColor(200, 90, 200);
      doc.setLineDashPattern([2, 1.2], 0);
      doc.line(X(0), Y(0) + 3, X(0), Y(g.H) - 3);
      doc.setDrawColor(200, 170, 90);
      doc.line(X(-g.W / 2) - 2, Y(R.cy), X(g.W / 2) + 2, Y(R.cy));
      doc.setLineDashPattern([], 0);
      tx('Eje', X(0) + 1, Y(g.H) - 1.5, { s: 6.5, c: [170, 70, 170] });
      R.holes.forEach(function (h) {
        var cc = holeCol(h);
        if (!cc) {
          doc.setDrawColor(40, 40, 40);
          doc.setLineWidth(0.3);
          doc.circle(X(h.x), Y(h.y), Math.max(1.0, (d.corte.dAliv / 2000) * k), 'S');
          return;
        }
        doc.setFillColor(cc[0], cc[1], cc[2]);
        doc.setDrawColor(30, 30, 30);
        doc.setLineWidth(0.12);
        doc.circle(X(h.x), Y(h.y), o.r || 1.05, 'FD');
        if (o.lbl) {
          var l = o.lbl(h);
          if (l)
            tx(l, X(h.x) + (h.x >= R.cx ? 1.6 : -1.6), Y(h.y) - 1.4, {
              s: o.ls || 6.6,
              b: true,
              a: h.x >= R.cx ? 'left' : 'right',
              c: [20, 20, 20]
            });
        }
      });
      return { k: k, den: den, X: X, Y: Y, ox: ox, oy: oy };
    }
    function cajetin(nHoja, titulo, escala) {
      var y = PH - M - 24,
        x = M,
        w = PW - 2 * M;
      doc.setDrawColor(INK[0], INK[1], INK[2]);
      doc.setLineWidth(0.4);
      doc.rect(x, y, w, 24);
      doc.setFillColor(14, 34, 51);
      doc.rect(x, y, 62, 24, 'F');
      tx('STRUCTIAR', x + 4, y + 9, { b: true, s: 12, c: [255, 255, 255] });
      tx('Per&Vol', x + 4, y + 14.5, { s: 8.5, c: [53, 198, 190] });
      tx((S.mina && S.mina.nombre) || '', x + 4, y + 20, { s: 7, c: [200, 215, 222] });
      tx('ESTÁNDAR DE PERFORACIÓN Y VOLADURA EN DESARROLLO', x + 66, y + 5.5, { b: true, s: 9 });
      tx(titulo, x + 66, y + 10.5, { s: 8 });
      var cols = [
          ['Elaboró', dc.elab],
          ['Revisó', dc.rev],
          ['Aprobó', dc.aprob]
        ],
        cw = 36;
      cols.forEach(function (cl, i) {
        var cx0 = x + 66 + i * cw;
        doc.setDrawColor(LINE[0], LINE[1], LINE[2]);
        doc.setLineWidth(0.2);
        doc.rect(cx0, y + 13, cw, 11);
        tx(cl[0] + ':', cx0 + 1.5, y + 16.2, { s: 6.5, c: MUTE });
        tx(cl[1] || '', cx0 + 1.5, y + 20, { s: 7.5, b: true });
        tx('Firma:', cx0 + 1.5, y + 23, { s: 5.8, c: MUTE });
      });
      var gx = x + 66 + 3 * cw + 4,
        cel = [
          ['Estado', estTxt],
          ['Código', MT.cod],
          ['Revisión', MT.rev ? String(MT.rev) : 'sin guardar'],
          ['Fecha', MT.fecha],
          ['Escala', escala || '-'],
          ['Hoja', nHoja + ' de 3']
        ],
        cw2 = (x + w - gx) / 3;
      cel.forEach(function (cl, i) {
        var cx0 = gx + (i % 3) * cw2,
          cy0 = y + (i < 3 ? 0 : 12);
        doc.setDrawColor(LINE[0], LINE[1], LINE[2]);
        doc.rect(cx0, cy0, cw2, 12);
        tx(cl[0], cx0 + 1.5, cy0 + 3.6, { s: 6.3, c: MUTE });
        tx(cl[1], cx0 + 1.5, cy0 + 9, { s: 8.5, b: true, c: i === 0 && !aprobado ? [180, 90, 20] : INK });
      });
      if (!aprobado) {
        doc.saveGraphicsState && doc.saveGraphicsState();
        try {
          doc.setGState(new doc.GState({ opacity: 0.07 }));
        } catch (e) {}
        tx('BORRADOR', PW / 2, PH / 2 + 20, { b: true, s: 110, a: 'center', ang: 18, c: [120, 120, 120] });
        try {
          doc.setGState(new doc.GState({ opacity: 1 }));
        } catch (e) {}
        doc.restoreGraphicsState && doc.restoreGraphicsState();
      }
    }
    function cab(t) {
      tx(t, M, M + 5, { b: true, s: 15 });
      tx(
        T(D.nombre || 'Diseño de voladura') +
          ' · Sección ' +
          m2(g.W) +
          ' × ' +
          m2(g.H) +
          ' m · Roca RMR ' +
          d.roca.rmr +
          ' · ' +
          (MT.fr ? 'Frente ' + MT.fr : 'Sin frente asignado'),
        M,
        M + 10.5,
        { s: 8.5, c: MUTE }
      );
      doc.setDrawColor(ACC[0], ACC[1], ACC[2]);
      doc.setLineWidth(0.6);
      doc.line(M, M + 12.5, PW - M, M + 12.5);
    }
    var grupoN = { Arranque: 0, Ayudas: 0, Destrozo: 0, Contorno: 0, Zapateras: 0, Sequía: 0 };
    R.holes.forEach(function (h) {
      if (h.t === 'alivio') return;
      var k =
        h.t === 'contorno'
          ? 'Contorno'
          : h.g === 'Ayudas'
            ? 'Ayudas'
            : h.g === 'Arranque'
              ? 'Arranque'
              : h.t === 'zapatera'
                ? 'Zapateras'
                : h.t === 'sequia'
                  ? 'Sequía'
                  : 'Destrozo';
      grupoN[k]++;
    });
    var cont = R.contTipo === 'precorte' ? 'Precorte' : 'Recorte';

    /* ================= HOJA 1 ================= */
    cab('Diseño de perforación y carga');
    var top = M + 15,
      bxW = 196,
      bxH = 166;
    caja(M, top, bxW, bxH, 'Vista frontal (desde el frente)');
    var F = plano(M, top + 5, bxW, bxH - 5, {});
    /* cotas generales */
    var A0 = R.arco || { hw: g.H },
      xl = F.X(-g.W / 2),
      xr = F.X(g.W / 2),
      yf = F.Y(0);
    cota(xl, yf + 9, xr, yf + 9, m2(g.W) + ' m', -1.2);
    cota(xl - 9, yf, xl - 9, F.Y(g.H), m2(g.H) + ' m', -1.4, true);
    if (g.forma !== 'rect') cota(xr + 5, yf, xr + 5, F.Y(A0.hw), 'hastial ' + m2(A0.hw), 3.2, true);
    cota(xl - 4, yf, xl - 4, F.Y(R.cy), 'cuele ' + m2(R.cy), -1.4, true);
    /* espaciamiento de zapateras */
    var zs = R.holes
      .filter(function (h) {
        return h.t === 'zapatera';
      })
      .sort(function (a, b) {
        return a.x - b.x;
      });
    for (var i = 1; i < zs.length; i++)
      tx(m2(zs[i].x - zs[i - 1].x), (F.X(zs[i].x) + F.X(zs[i - 1].x)) / 2, yf + 4.6, {
        s: 6.3,
        a: 'center',
        c: [60, 70, 80]
      });
    /* filas de destroza */
    ((R.guias && R.guias.filas) || []).forEach(function (fl) {
      tx(
        'F' + fl.k + ' ' + m2(fl.y) + (fl.s ? ' @' + m2(fl.s) : ''),
        xr + (g.forma === 'rect' ? 3 : 12),
        F.Y(fl.y) + 1,
        { s: 6.2, c: [150, 110, 30] }
      );
    });
    var cs = R.holes.filter(function (h) {
      return h.t === 'contorno';
    });
    tx(
      cont + ' @ ' + m2(R.guias && R.guias.cont ? R.guias.cont.s : 0) + ' m · ' + cs.length + ' barrenos',
      F.X(0),
      F.Y(g.H) - 4,
      { s: 6.8, a: 'center', b: true, c: [47, 111, 214] }
    );
    /* leyenda */
    var ly = top + bxH - 4.5,
      lx = M + 3;
    [
      ['Arranque', COL.arranque],
      ['Destrozo / ayudas', COL.destrozo],
      [cont, COL.contorno],
      ['Zapateras', COL.zapatera],
      ['Alivio (vacío)', null]
    ].forEach(function (l) {
      if (l[1]) {
        doc.setFillColor(l[1][0], l[1][1], l[1][2]);
        doc.circle(lx + 1.2, ly - 0.9, 1.1, 'F');
      } else {
        doc.setDrawColor(40);
        doc.circle(lx + 1.2, ly - 0.9, 1.1, 'S');
      }
      tx(l[0], lx + 3.4, ly, { s: 6.6 });
      lx += doc.getTextWidth(T(l[0])) + 9;
    });
    tx('Escala 1:' + F.den + ' (A3 al 100 %) · cotas en metros', M + bxW - 3, ly, { s: 6.6, a: 'right', c: MUTE });

    /* perfil lateral */
    var px = M + bxW + 4,
      pw = 106,
      ph = 80;
    caja(px, top, pw, ph, 'Perfil · gradiente ' + (+g.grad || 0) + ' %');
    var kL = Math.min((pw - 26) / (g.L + 0.6), (ph - 22) / (g.H + 0.6)),
      x0 = px + 12,
      y0 = top + ph - 9,
      PX = function (v) {
        return x0 + v * kL;
      },
      PY = function (v) {
        return y0 - v * kL;
      },
      rl = (R.dano && R.dano.realce) || 0.1;
    doc.setDrawColor(70, 60, 50);
    doc.setLineWidth(0.4);
    doc.line(PX(0), PY(-0.1), PX(0), PY(g.H + 0.1));
    tx('Frente', PX(0) - 1, PY(g.H + 0.25), { s: 6, a: 'center', c: MUTE });
    doc.setLineWidth(0.25);
    doc.setDrawColor(120, 110, 100);
    doc.line(PX(-0.4), PY(0), PX(g.L + 0.4), PY(0));
    doc.line(PX(-0.4), PY(g.H), PX(g.L + 0.4), PY(g.H));
    var filasY = [0.15]
      .concat(
        ((R.guias && R.guias.filas) || []).map(function (f) {
          return f.y;
        })
      )
      .concat([g.H - 0.15]);
    filasY.forEach(function (yv, i) {
      var top0 = i === filasY.length - 1,
        bot = i === 0,
        cc = top0 ? COL.contorno : bot ? COL.zapatera : COL.destrozo,
        dy = top0 ? rl : bot ? -rl : 0;
      doc.setDrawColor(cc[0], cc[1], cc[2]);
      doc.setLineWidth(0.55);
      doc.line(PX(0), PY(yv), PX(g.L), PY(yv + dy));
    });
    doc.setDrawColor(COL.arranque[0], COL.arranque[1], COL.arranque[2]);
    doc.line(PX(0), PY(R.cy + 0.12), PX(g.L), PY(R.cy + 0.12));
    if (R.nAl) {
      doc.setDrawColor(40, 160, 60);
      doc.setLineWidth(1.0);
      doc.line(PX(0), PY(R.cy), PX(g.L), PY(R.cy));
    }
    cota(PX(0), y0 + 5, PX(g.L), y0 + 5, 'L = ' + m2(g.L) + ' m', -1.2);
    tx('realce ' + m2(rl) + ' m', PX(g.L) + 1.5, PY(g.H + rl) + 1, { s: 6, c: [47, 111, 214] });
    tx('realce ' + m2(rl) + ' m', PX(g.L) + 1.5, PY(0.15 - rl) + 1, { s: 6, c: [138, 79, 209] });
    tx('Barrenos paralelos a la gradiente; alivios y arranque paralelos (verde: alivio).', px + 2, top + ph - 1.8, {
      s: 5.8,
      c: MUTE
    });

    /* detalle del arranque */
    var ay = top + ph + 3,
      ah = bxH - ph - 3;
    caja(px, ay, pw, ah, 'Detalle del arranque');
    var cut = R.holes.filter(function (h) {
        return h.t === 'arranque' || h.t === 'alivio';
      }),
      rmx =
        cut.reduce(function (m, h) {
          return Math.max(m, Math.hypot(h.x - R.cx, h.y - R.cy));
        }, 0.3) + 0.15,
      kc = Math.min((pw - 14) / (2 * rmx), (ah - 16) / (2 * rmx)),
      denC =
        [5, 10, 15, 20, 25, 30, 40, 50].filter(function (n) {
          return 1000 / n <= kc;
        })[0] || 60;
    kc = 1000 / denC;
    var acx = px + pw / 2,
      acy = ay + 5 + (ah - 5) / 2,
      CX = function (x) {
        return acx + (x - R.cx) * kc;
      },
      CY = function (y) {
        return acy - (y - R.cy) * kc;
      };
    var rotulos = [];
    ((R.corte && R.corte.secs) || []).forEach(function (sc) {
      if (R.corte.cuna) return;
      var hs = R.holes.filter(function (h) {
        return h.t === 'arranque' && h.sec === sc.n;
      });
      if (hs.length < 3) return;
      hs = hs.slice().sort(function (a, b) {
        return Math.atan2(a.y - R.cy, a.x - R.cx) - Math.atan2(b.y - R.cy, b.x - R.cx);
      });
      doc.setDrawColor(200, 90, 40);
      doc.setLineWidth(0.2);
      doc.setLineDashPattern([1.5, 1], 0);
      hs.forEach(function (h, i) {
        var n = hs[(i + 1) % hs.length],
          giro = Math.atan2(n.y - R.cy, n.x - R.cx) - Math.atan2(h.y - R.cy, h.x - R.cx);
        /* donde falta una esquina (la cubre la zapatera) el lado queda abierto */
        if ((giro + 2 * Math.PI) % (2 * Math.PI) < 2.2) doc.line(CX(h.x), CY(h.y), CX(n.x), CY(n.y));
      });
      doc.setLineDashPattern([], 0);
      /* rótulo junto a la esquina inferior derecha, lejos de los alivios */
      var h0 = hs.reduce(function (m, h) {
        return h.x - h.y > m.x - m.y + 1e-6 ? h : m;
      });
      rotulos.push({ x: CX(h0.x), y: CY(h0.y), t: 'S' + sc.n + ' · ' + m2(sc.dist) });
    });
    rotulos.forEach(function (r) {
      doc.setFillColor(255, 255, 255);
      doc.setFontSize(6);
      doc.rect(r.x + 1.2, r.y + 0.8, doc.getTextWidth(r.t) + 0.4, 2, 'F');
      tx(r.t, r.x + 1.4, r.y + 2.4, { s: 6, c: [150, 70, 20] });
    });
    cut.forEach(function (h) {
      if (h.t === 'alivio') {
        doc.setDrawColor(30, 120, 40);
        doc.setFillColor(150, 215, 150);
        doc.setLineWidth(0.25);
        doc.circle(CX(h.x), CY(h.y), (d.corte.dAliv / 2000) * kc, 'FD');
      } else {
        doc.setFillColor(COL.arranque[0], COL.arranque[1], COL.arranque[2]);
        doc.circle(CX(h.x), CY(h.y), Math.max(0.8, (ml.d / 2000) * kc), 'F');
      }
    });
    tx(
      (R.corte && R.corte.cuna
        ? 'Cuña en V, sin alivios'
        : R.nAl +
          (R.nAl === 1 ? ' alivio Ø' : ' alivios Ø') +
          d.corte.dAliv +
          ' mm' +
          (R.corte && R.corte.disp && R.nAl > 1
            ? ', ' + SVE.ARR.DISPOSICIONES[R.corte.disp].nombre.toLowerCase()
            : '') +
          ' (Ø equivalente ' +
          f0(R.phiEq * 1000) +
          ' mm)') +
        (R.edicion ? ' · malla ajustada a mano' : '') +
        ' · avance máx. ' +
        m2(R.Lmax) +
        ' m · escala 1:' +
        denC,
      px + 2,
      ay + ah - 1.8,
      { s: 5.8, c: MUTE }
    );

    /* carguío por grupo */
    var gy = top + bxH + 3,
      gh = PH - M - 24 - 3 - gy,
      gw = bxW + 4 + pw;
    caja(M, gy, gw, gh, 'Carguío por grupo (cotas en m; columna + taco = longitud del barreno)');
    var grupos = {};
    P.filas.forEach(function (f) {
      if (f.g === 'Alivio (vacío)') return;
      var k = f.t === 'contorno' ? 'Contorno' : f.g;
      if (!grupos[k]) {
        grupos[k] = Object.assign({}, f, { g: k, n: 0, kg: 0, sub: [] });
      }
      grupos[k].n += f.n;
      grupos[k].kg += f.kg;
      if (f.t === 'contorno') grupos[k].sub.push(f.g.toLowerCase() + ' ' + f.n);
    });
    var GL = Object.keys(grupos).map(function (k) {
        return grupos[k];
      }),
      cw = (gw - 6) / 2,
      rh = Math.min(19, (gh - 7) / Math.ceil(GL.length / 2));
    GL.forEach(function (f, i) {
      var cx0 = M + 3 + (i % 2) * cw,
        cy0 = gy + 7 + Math.floor(i / 2) * rh,
        bl = cw * 0.5,
        bx0 = cx0 + 2,
        by0 = cy0 + 6,
        kk = bl / g.L,
        tac = f.taco || 0,
        colL = f.col || 0,
        pp = f.prodId
          ? f.prodId === R.prod.id
            ? R.prod
            : (S.cat || []).concat(E.CATALOGO).filter(function (p) {
                return p.id === f.prodId;
              })[0]
          : null;
      tx(f.g + (f.sub.length ? ' (' + f.sub.join(', ') + ')' : '') + ' · ' + f.n + ' barrenos', cx0, cy0 + 2.2, {
        b: true,
        s: 7
      });
      doc.setDrawColor(60, 60, 60);
      doc.setLineWidth(0.25);
      doc.rect(bx0, by0, bl, 3.6);
      doc.setFillColor(150, 110, 70);
      doc.rect(bx0, by0, tac * kk, 3.6, 'F');
      var pc = pp && pp.pres === 'granel' ? [222, 170, 214] : f.t === 'contorno' ? [120, 200, 220] : [90, 200, 210];
      if (f.t === 'contorno' && f.cartB > 1 && R.cartCont && !R.cartCont.continuo) {
        var lcm = R.cartCont.lc * kk;
        for (var j = 0; j < f.cartB; j++) {
          var xx = bx0 + bl - (j + 1) * (f.paso || colL / f.cartB) * kk;
          doc.setFillColor(pc[0], pc[1], pc[2]);
          doc.rect(Math.max(bx0 + tac * kk, xx), by0 + 0.7, Math.min(lcm, bl), 2.2, 'F');
        }
      } else {
        doc.setFillColor(pc[0], pc[1], pc[2]);
        doc.rect(bx0 + tac * kk, by0, colL * kk, 3.6, 'F');
      }
      doc.setFillColor(240, 200, 40);
      doc.rect(bx0 + bl - 2.2, by0 + 0.8, 1.8, 2, 'F');
      doc.setDrawColor(20, 20, 20);
      doc.line(bx0 - 3, by0 + 1.8, bx0 + bl - 1.3, by0 + 1.8);
      cota(bx0, by0 - 1.2, bx0 + bl, by0 - 1.2, m2(g.L), -0.6);
      tx('taco ' + m2(tac), bx0, by0 + 6.6, { s: 6, c: [120, 80, 40] });
      tx('columna ' + m2(colL), Math.max(bx0 + tac * kk + 2, bx0 + 15), by0 + 6.6, { s: 6, c: [60, 70, 80] });
      var info =
        (pp ? pp.nombre : '') +
        ' · ' +
        m2(f.kgB) +
        ' kg/barreno' +
        (f.cartB
          ? ' · ' +
            f.cartB +
            ' cart.' +
            (f.t === 'contorno' && R.cartCont && !R.cartCont.continuo ? ' c/' + m2(f.paso) + ' m' : '')
          : ' · ' + m2(colL ? (f.kgB - (f.cebo || 0)) / colL : 0) + ' kg/m') +
        (f.cebo ? ' + cebo' : '');
      doc
        .splitTextToSize(T(info), cw - bl - 8)
        .slice(0, 3)
        .forEach(function (l, k2) {
          tx(l, bx0 + bl + 3, by0 + 1 + k2 * 3, { s: 6.3 });
        });
    });

    /* columna derecha: tablas */
    var tx0 = px + pw + 4,
      tw = PW - M - tx0,
      ty = top;
    caja(tx0, ty, tw, 33, 'Perforación');
    tabla(
      tx0 + 1,
      ty + 6,
      [tw * 0.44, tw * 0.54],
      [
        ['Longitud de perforación', m2(g.L) + ' m'],
        ['Diámetro de producción', ml.d + ' mm'],
        ['Equipo', dc.equipo || '-'],
        ['Gradiente de la labor', (+g.grad || 0) + ' %'],
        [
          'Sección / flecha de bóveda',
          m2(g.W) + ' × ' + m2(g.H) + (g.forma === 'rect' ? ' rect.' : ' / ' + m2(R.arco ? R.arco.f : g.W / 2)) + ' m'
        ],
        ['Realce contorno y zapateras', m2(rl) + ' m']
      ],
      false,
      4.3
    );
    ty += 35;
    var bfil = [['Grupo', 'N.', 'Ø mm']];
    bfil.push(['Alivio (vacíos, rimados)', R.nAl, d.corte.dAliv]);
    ['Arranque', 'Ayudas', 'Destrozo', 'Contorno', 'Zapateras', 'Sequía'].forEach(function (k) {
      if (grupoN[k]) bfil.push([k === 'Contorno' ? cont + ' (contorno)' : k, grupoN[k], ml.d]);
    });
    bfil.push({ cells: ['Total perforados', R.holes.length, ''], b: true });
    bfil.push({ cells: ['Cargados', R.nCarg, ''], b: true });
    var hB = 6 + bfil.length * 4.3 + 1;
    caja(tx0, ty, tw, hB, 'Detalle de barrenos');
    tabla(tx0 + 1, ty + 6, [tw * 0.62, tw * 0.16, tw * 0.2], bfil, true, 4.3);
    ty += hB + 2;
    var efil = [['Producto', 'kg/m', 'm', 'cart.', 'kg']];
    MAT.exps.forEach(function (o) {
      efil.push([o.prod.nombre + ' (' + o.uso + ')', f2(o.qlin), f1(o.m), o.cart || '-', f1(o.kg)]);
    });
    if (MAT.cebos.n)
      efil.push([
        (MAT.cebos.tipo === 'booster' ? 'Cebo booster ' : 'Cartucho cebo ') + f0(MAT.cebos.g) + ' g',
        '',
        '',
        MAT.cebos.n,
        f1(MAT.cebos.kg)
      ]);
    efil.push({ cells: ['Total de explosivos', '', '', '', f1(R.kg)], b: true });
    var hE = 6 + efil.length * 4.3 + 1;
    caja(tx0, ty, tw, hE, 'Explosivos y cebadores');
    tabla(tx0 + 1, ty + 6, [tw * 0.47, tw * 0.12, tw * 0.12, tw * 0.12, tw * 0.15], efil, true, 4.3);
    ty += hE + 2;
    var afil = [['Accesorio', 'Cantidad']].concat(
      MAT.acc.map(function (a) {
        return [a[0], (typeof a[1] === 'number' ? f0(a[1]) : a[1]) + ' ' + a[2]];
      })
    );
    var hA = 6 + afil.length * 4.3 + 1;
    caja(tx0, ty, tw, hA, 'Accesorios');
    tabla(tx0 + 1, ty + 6, [tw * 0.66, tw * 0.32], afil, true, 4.3);
    ty += hA + 2;
    var maxK = R.periodos.reduce(function (m, p) {
      return Math.max(m, p.kg);
    }, 0);
    var ifil = [
      ['Área de la sección', f2(R.A) + ' m²'],
      ['Avance efectivo (L × eficiencia)', f2(R.av) + ' m'],
      ['Eficiencia de avance', g.eff + ' % (' + (g.effBase === 'medida' ? 'medida' : 'supuesta') + ')'],
      ['Volumen (área × avance)', f2(R.vol) + ' m³'],
      ['Densidad de la roca', f2(d.roca.dens) + ' t/m³'],
      ['Barrenos cargados', R.nCarg + ' u'],
      ['Explosivo total', f1(R.kg) + ' kg'],
      ['Factor de carga', f2(R.fc) + ' kg/m³'],
      ['Explosivo por metro de avance', f2(R.av ? R.kg / R.av : 0) + ' kg/m'],
      ['Factor de potencia', f2(R.pf) + ' kg/t'],
      ['Perforación específica', f2(R.vol ? R.perfM / R.vol : 0) + ' m/m³'],
      ['Máx. kg por número de retardo', f1(maxK) + ' kg'],
      ['PPV a ' + f0(d.vibr.dist) + ' m (ley del sitio)', f0(R.ppv) + ' mm/s']
    ];
    var hI = Math.max(6 + ifil.length * 4.3 + 1, PH - M - 24 - 3 - ty);
    caja(tx0, ty, tw, hI, 'Indicadores');
    tabla(tx0 + 1, ty + 6, [tw * 0.62, tw * 0.36], ifil, false, 4.3);
    cajetin(1, 'Hoja 1 · Diseño de perforación y carga', '1:' + F.den);

    /* ================= HOJA 2: secuencia ================= */
    doc.addPage('a3', 'landscape');
    cab('Secuencia de iniciación');
    var sW = 290,
      sH = PH - M - 24 - 3 - top;
    caja(M, top, sW, sH, 'Número de detonador en cada barreno (' + (serie.nombre || '') + ')');
    var nums = R.periodos.map(function (p) {
        return p.p;
      }),
      pal = function (n) {
        var t = nums.indexOf(n) / Math.max(1, nums.length - 1);
        return [Math.round(30 + 200 * t), Math.round(110 + 60 * Math.sin(t * 3.1)), Math.round(200 - 170 * t)];
      };
    var F2 = plano(M, top + 5, sW, sH - 5, {
      r: 1.5,
      ls: 8,
      lbl: function (h) {
        return h.p ? String(h.p) : '';
      }
    });
    R.holes.forEach(function (h) {
      if (!h.p) return;
      var cc = pal(h.p);
      doc.setFillColor(cc[0], cc[1], cc[2]);
      doc.circle(F2.X(h.x), F2.Y(h.y), 1.5, 'F');
    });
    tx(
      'Los números son los de la serie ' +
        (serie.pre || '') +
        '; los barrenos del mismo número salen juntos. Alivios sin carga (círculos vacíos).',
      M + 3,
      top + sH - 3,
      { s: 6.8, c: MUTE }
    );
    var sx = M + sW + 4,
      sw = PW - M - sx;
    var dfil = [['Detonador', 'Salida ms', 'Cant.', 'kg', 'Grupo']];
    R.periodos.forEach(function (p) {
      dfil.push([p.lbl, f0(p.ms), p.n, f1(p.kg), p.grupo]);
    });
    dfil.push({
      cells: [
        'Total',
        '',
        R.periodos.reduce(function (a, p) {
          return a + p.n;
        }, 0),
        f1(R.kg),
        ''
      ],
      b: true
    });
    var hD = Math.min(6 + dfil.length * 4.2 + 1, sH - 60);
    caja(sx, top, sw, hD, 'Tabla de detonadores');
    tabla(sx + 1, top + 6, [sw * 0.2, sw * 0.17, sw * 0.11, sw * 0.14, sw * 0.36], dfil, true, 4.2);
    var ry = top + hD + 3;
    caja(sx, ry, sw, 52, 'Control de la secuencia');
    tabla(
      sx + 1,
      ry + 6,
      [sw * 0.6, sw * 0.38],
      [
        [
          'Números de retardo usados',
          R.periodos.length + (serie.t ? ' de ' + (serie.t.length - 1) : ' (programables)')
        ],
        ['Detonadores (con reserva)', MAT.det + ' + ' + MAT.reserva],
        ['Máx. kg por número', f1(maxK) + ' kg'],
        ['Admisible por vibración', f1(R.qLim) + ' kg'],
        ['kg en 8 ms (nominal / P95)', f1(R.kgRet.nom) + ' / ' + f1(R.kgRet.p95) + ' kg'],
        ['Dispersión de detonadores', '± ' + f1(E.dispersion(d.tiempos)) + ' %'],
        ['Salidas fuera de orden (Monte Carlo)', f1(R.kgRet.fuera) + ' %'],
        ['Contorno', cont + (R.contTipo === 'precorte' ? ': sale primero' : ': sale al final')],
        ['Barrenos sin cara libre', R.sinCara + '']
      ],
      false,
      4.3
    );
    cajetin(2, 'Hoja 2 · Secuencia de iniciación', '1:' + F2.den);

    /* ================= HOJA 3: análisis ================= */
    doc.addPage('a3', 'landscape');
    cab('Análisis de vibración, daño y control de calidad');
    var W1 = E.ONDA,
      sig = null,
      fuente = '';
    try {
      if (OD.fuente === 'csv' && OS.raw) {
        sig = W1.preparar(OS.raw, { ini: OD.ini, fin: OD.fin });
        fuente = 'señal medida «' + OS.nombre + '»';
      } else {
        sig = W1.preparar(W1.sintetica(OD.sint), {});
        fuente = 'señal sintética de ' + f0(OD.sint.f) + ' Hz (carga una señal medida en la pestaña Onda elemental)';
      }
    } catch (e) {
      sig = null;
    }
    var on = sig
      ? W1.disenoOnda(sig, R.holes, {
          K: d.vibr.K,
          beta: d.vibr.beta,
          D: d.vibr.dist,
          disp: E.dispersion(d.tiempos),
          runs: 40
        })
      : null;
    var aw = 250,
      ah2 = 112;
    caja(M, top, aw, ah2, 'Onda elemental sobre la secuencia del diseño (vector suma a ' + f0(d.vibr.dist) + ' m)');
    if (on && on.traza.length) {
      var gx0 = M + 16,
        gy0 = top + ah2 - 14,
        gw2 = aw - 24,
        gh2 = ah2 - 26,
        tm0 = on.traza[0][0],
        tm1 = on.traza[on.traza.length - 1][0],
        vm0 = Math.max(on.nom, d.vibr.lim) * 1.08,
        stp =
          [5, 10, 20, 25, 50, 100, 200, 250, 500].filter(function (v) {
            return vm0 / v <= 6;
          })[0] || 1000,
        vm = Math.ceil(vm0 / stp) * stp,
        GX = function (t) {
          return gx0 + ((t - tm0) / Math.max(1, tm1 - tm0)) * gw2;
        },
        GY = function (v) {
          return gy0 - (v / vm) * gh2;
        };
      doc.setDrawColor(200);
      doc.setLineWidth(0.15);
      for (var q = 0; q <= vm / stp; q++) {
        var vv = stp * q;
        doc.line(gx0, GY(vv), gx0 + gw2, GY(vv));
        tx(f0(vv), gx0 - 1.5, GY(vv) + 1, { s: 6, a: 'right', c: MUTE });
      }
      for (var q2 = 0; q2 <= 5; q2++) {
        var tt = tm0 + ((tm1 - tm0) * q2) / 5;
        tx(f0(tt) + ' ms', GX(tt), gy0 + 4, { s: 6, a: 'center', c: MUTE });
      }
      doc.setDrawColor(200, 40, 40);
      doc.setLineDashPattern([2, 1.2], 0);
      doc.line(gx0, GY(d.vibr.lim), gx0 + gw2, GY(d.vibr.lim));
      doc.setLineDashPattern([], 0);
      tx('Límite ' + fL(d.vibr.lim) + ' mm/s', gx0 + gw2, GY(d.vibr.lim) - 1, { s: 6.3, a: 'right', c: [200, 40, 40] });
      doc.setDrawColor(14, 140, 134);
      doc.setLineWidth(0.3);
      for (var q3 = 1; q3 < on.traza.length; q3++)
        doc.line(GX(on.traza[q3 - 1][0]), GY(on.traza[q3 - 1][1]), GX(on.traza[q3][0]), GY(on.traza[q3][1]));
      tx('mm/s', gx0 - 1, top + 8.5, { s: 6, a: 'right', c: MUTE });
      tx('Fuente: ' + fuente, M + 3, top + ah2 - 2, { s: 6.3, c: MUTE });
    } else tx('No se pudo calcular la onda elemental.', M + 4, top + 14, { s: 8 });
    var vx = M + aw + 4,
      vw = PW - M - vx;
    caja(vx, top, vw, ah2, 'Vibración');
    tabla(
      vx + 1,
      top + 6,
      [vw * 0.64, vw * 0.34],
      [
        ['Ley del sitio', 'K ' + f0(d.vibr.K) + ' · beta ' + f2(d.vibr.beta)],
        ['Distancia a la estructura', f0(d.vibr.dist) + ' m'],
        ['Límite de PPV', fL(d.vibr.lim) + ' mm/s'],
        ['Origen del límite', ppvFuente(d.vibr)],
        ['Carga admisible por retardo', f1(R.qLim) + ' kg'],
        ['PPV por ley (kg en 8 ms)', f0(R.ppv) + ' mm/s'],
        ['PPV por ley (P95 dispersión)', f0(R.ppv95) + ' mm/s'],
        ['Distancia mínima al límite', f0(R.distMin) + ' m'],
        ['Onda elemental · un barreno', on ? f0(on.unBarreno) + ' mm/s' : '-'],
        ['Onda elemental · sin dispersión', on ? f0(on.nom) + ' mm/s' : '-'],
        ['Onda elemental · P50', on ? f0(on.p50) + ' mm/s' : '-'],
        ['Onda elemental · P95', on ? f0(on.p95) + ' mm/s' : '-'],
        [
          'Estado',
          on
            ? on.p95 <= d.vibr.lim
              ? 'Cumple el límite (P95)'
              : 'SUPERA el límite (P95)'
            : R.ppv <= d.vibr.lim
              ? 'Cumple'
              : 'Supera'
        ],
        ['Corridas Monte Carlo', on ? on.runs + '' : '-']
      ],
      false,
      4.4
    );
    tx('Sin dispersión los barrenos del mismo número suman en fase (peor caso).', vx + 2, top + ah2 - 2, {
      s: 5.8,
      c: MUTE
    });
    var dy2 = top + ah2 + 3,
      dh2 = PH - M - 24 - 3 - dy2,
      dw = 126;
    caja(M, dy2, dw, dh2, 'Daño, sobreexcavación y fragmentación');
    tabla(
      M + 1,
      dy2 + 6,
      [dw * 0.62, dw * 0.36],
      [
        ['Carga lineal del contorno', f2(R.qCont) + ' kg/m'],
        ['Mínimo de recorte 90·d²', f2(R.qMin) + ' kg/m'],
        ['Técnica de contorno', cont],
        ['E/V del contorno', R.contorno && R.contorno.EV ? f2(R.contorno.EV) : '-'],
        ['Radio de daño (Holmberg-Persson)', f2(R.dano.rDano) + ' m'],
        ['Sobreexcavación por daño', f2(R.dano.sobre) + ' m'],
        ['Sobreexcavación con realce', f1(R.dano.obPct) + ' %'],
        ['Fragmentación X50 / P80', f1(R.frag.X50) + ' / ' + f1(R.frag.P80) + ' cm'],
        ['Bolones > 50 cm', f1(R.frag.bolones) + ' %'],
        ['Avance máximo del corte', f2(R.Lmax) + ' m'],
        ['Factor de carga objetivo', f2(R.fcObj) + ' kg/m³'],
        ['Costo del disparo', f0(R.costo.total) + ' USD · ' + f0(R.costo.porM) + ' USD/m']
      ],
      false,
      4.4
    );
    var qx = M + dw + 4,
      qw = PW - M - qx;
    caja(qx, dy2, qw, dh2, 'Control de calidad del estándar (QA/QC)');
    var qy = dy2 + 9;
    R.alertas
      .slice()
      .sort(function (a, b) {
        var o = { error: 0, aviso: 1, ok: 2 };
        return o[a.nivel] - o[b.nivel];
      })
      .forEach(function (a) {
        if (qy > dy2 + dh2 - 3) return;
        var col = a.nivel === 'error' ? [190, 40, 40] : a.nivel === 'aviso' ? [190, 120, 20] : [30, 130, 80],
          tg = a.nivel === 'error' ? 'REVISAR' : a.nivel === 'aviso' ? 'AVISO' : 'OK';
        tx(tg, qx + 2, qy, { b: true, s: 6.6, c: col });
        doc
          .splitTextToSize(T(a.txt + (a.nivel !== 'ok' && a.acc ? ' Acción: ' + a.acc : '')), qw - 22)
          .slice(0, 2)
          .forEach(function (l, k) {
            if (qy + k * 3.3 <= dy2 + dh2 - 2) tx(l, qx + 18, qy + k * 3.3, { s: 6.6 });
          });
        qy += a.txt.length + (a.acc || '').length > qw * 1.9 ? 7 : 3.9;
      });
    cajetin(3, 'Hoja 3 · Análisis', '-');
    doc.setProperties({
      title: 'Estándar de perforación y voladura ' + T(D.nombre || ''),
      creator: 'Structiar Per&Vol'
    });
    doc.save(
      'Estandar-' +
        T(D.nombre || 'diseno')
          .replace(/[^\w\-]+/g, '-')
          .slice(0, 40) +
        '.pdf'
    );
    toast('Hoja estándar descargada');
  }
  async function pdf() {
    if (LHm()) return pdfLH();
    toast('Preparando el reporte…');
    var J;
    try {
      J = await loadJsPDF();
    } catch (e) {
      toast('No se pudo cargar el generador de PDF');
      return;
    }
    if (S.tab !== 'diseno') {
      S.tab = 'diseno';
      renderAll();
    }
    var png = await svgPng($('#svgS'), 1400, true);
    var doc = new J({ unit: 'mm', format: 'a4' }),
      W = 210,
      M = 14,
      y = 0;
    function head() {
      doc.setFillColor(14, 34, 51);
      doc.rect(0, 0, W, 20, 'F');
      doc.setTextColor(255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text('STRUCTIAR', M, 12);
      doc.setTextColor(53, 198, 190);
      doc.text('· Per&Vol', M + 30, 12);
      doc.setFontSize(8.5);
      doc.setTextColor(200, 215, 222);
      doc.setFont('helvetica', 'normal');
      doc.text(T((S.mina && S.mina.nombre) || ''), W - M, 12, { align: 'right' });
      y = 28;
      doc.setTextColor(15, 30, 43);
    }
    function need(h) {
      if (y + h > 280) {
        doc.addPage();
        head();
      }
    }
    function row(cols, ws, b) {
      need(6);
      var x = M;
      doc.setFont('helvetica', b ? 'bold' : 'normal');
      doc.setFontSize(8.8);
      cols.forEach(function (c, i) {
        doc.text(T(c).slice(0, Math.floor(ws[i] / 1.6)), x, y);
        x += ws[i];
      });
      y += 5;
    }
    function h2(t) {
      y += 2.5;
      need(12);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.5);
      doc.text(T(t), M, y);
      y += 1.8;
      doc.setDrawColor(14, 140, 134);
      doc.line(M, y, W - M, y);
      y += 5;
    }
    head();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(T(D.nombre || 'Diseño de voladura'), M, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(90, 107, 120);
    var MT = pdfMeta();
    doc.text(
      T(
        (MT.fr ? 'Frente: ' + MT.fr + ' · ' : '') +
          'Responsable: ' +
          (D.responsable || '-') +
          ' · Estado: ' +
          R.estado.toUpperCase()
      ),
      M,
      y
    );
    y += 4.6;
    doc.text(
      T(
        'Código ' +
          MT.cod +
          ' · ' +
          (MT.rev ? 'Revisión ' + MT.rev : 'Borrador sin guardar') +
          ' · Emitido ' +
          MT.fecha +
          (D.roca && D.roca.rmr != null ? ' · Roca RMR ' + D.roca.rmr : '') +
          ' · Barra ' +
          f2(D.geom.L) +
          ' m'
      ),
      M,
      y
    );
    doc.setTextColor(15, 30, 43);
    y += 8;
    h2('Resumen');
    [
      [
        'Sección',
        f2(D.geom.W) + ' x ' + f2(D.geom.H) + ' m (' + f2(R.A) + ' m2)',
        'Perforación',
        f2(D.geom.L) + ' m · Ø ' + D.malla.d + ' mm'
      ],
      ['Avance', f2(R.av) + ' m (' + D.geom.eff + ' %)', 'Toneladas', f0(R.ton) + ' t'],
      ['Barrenos', R.holes.length + ' (' + R.nCarg + ' cargados)', 'Explosivo', f1(R.kg) + ' kg · ' + T(R.prod.nombre)],
      ['Factor de carga', f2(R.fc) + ' kg/m3 (obj. ' + f2(R.fcObj) + ')', 'kg por retardo', f1(R.kgRet.nom) + ' kg'],
      ['Vibración', f0(R.ppv) + ' mm/s a ' + D.vibr.dist + ' m', 'Sobreexcavación', f2(R.dano.sobre) + ' m'],
      [
        'Fragmentación P80',
        f1(R.frag.P80) + ' cm',
        'Costo',
        f0(R.costo.total) + ' USD · ' + f0(R.costo.porM) + ' USD/m'
      ]
    ].forEach(function (r) {
      row(r, [34, 58, 34, 56]);
    });
    if (png) {
      var iw = 110,
        ih = (iw * png.h) / png.w;
      if (ih > 120) {
        ih = 120;
        iw = (ih * png.w) / png.h;
      }
      need(ih + 12);
      h2('Esquema de perforación');
      doc.addImage(png.data, png.fmt, (W - iw) / 2, y, iw, ih);
      doc.setDrawColor(190);
      doc.rect((W - iw) / 2, y, iw, ih);
      y += ih + 4;
      var LG = [
          ['Arranque', [224, 123, 34]],
          ['Destrozo', [22, 160, 154]],
          ['Contorno', [47, 111, 214]],
          ['Zapateras', [138, 79, 209]],
          ['Alivio (vacío)', null]
        ],
        lx = M;
      doc.setFontSize(7.8);
      doc.setFont('helvetica', 'normal');
      LG.forEach(function (l) {
        if (l[1]) {
          doc.setFillColor(l[1][0], l[1][1], l[1][2]);
          doc.circle(lx + 1.5, y - 1, 1.5, 'F');
        } else {
          doc.setDrawColor(40);
          doc.circle(lx + 1.5, y - 1, 1.5, 'S');
        }
        doc.text(T(l[0]), lx + 4.5, y);
        lx += doc.getTextWidth(T(l[0])) + 10;
      });
      y += 4.5;
      doc.setTextColor(90, 107, 120);
      doc.text(
        T(
          'Vista desde el frente. Cotas de la sección en metros; cada barreno lleva su número (ver tabla de carguío por barreno).'
        ),
        M,
        y
      );
      doc.setTextColor(15, 30, 43);
      y += 6;
    }
    h2('Secuencia');
    row(['Detonador', 'Grupo', 'Barrenos', 'Salida', 'kg'], [22, 86, 22, 25, 20], true);
    R.periodos.forEach(function (p) {
      row([p.lbl, p.grupo, p.n, f0(p.ms) + ' ms', f1(p.kg)], [22, 86, 22, 25, 20]);
    });
    h2('Alertas QA/QC');
    R.alertas.forEach(function (a) {
      var t = (a.nivel === 'ok' ? '[OK] ' : a.nivel === 'aviso' ? '[AVISO] ' : '[REVISAR] ') + a.txt;
      doc.splitTextToSize(T(t), W - 2 * M).forEach(function (l) {
        need(5);
        doc.setFont('helvetica', a.nivel === 'ok' ? 'normal' : 'bold');
        doc.setFontSize(8.8);
        doc.text(l, M, y);
        y += 4.4;
      });
    });
    var P = E.planCarga(R);
    h2('Plan de carga');
    row(['Grupo', 'N', 'Columna m', 'Cartuchos', 'kg/barr.', 'kg total'], [50, 14, 24, 24, 24, 24], true);
    P.filas.forEach(function (f) {
      row([f.g, f.n, f.kgB ? f2(f.col) : '-', f.cart || '-', f2(f.kgB), f1(f.kg)], [50, 14, 24, 24, 24, 24]);
    });
    h2('Costos');
    R.costo.items.forEach(function (i) {
      row([i[1], f1(i[2]) + ' ' + i[3], f2(i[4]), f2(i[5]) + ' USD'], [80, 35, 25, 40]);
    });
    row(['Total del disparo', '', '', f2(R.costo.total) + ' USD'], [80, 35, 25, 40], true);
    h2('Carguío por barreno');
    var wb = [16, 36, 20, 20, 16, 22, 24, 22];
    row(['N.', 'Grupo', 'x m', 'y m', 'Detonador', 'Salida ms', 'Columna m', 'kg'], wb, true);
    R.holes.forEach(function (h) {
      row(
        [
          h.id,
          h.g || h.t,
          f2(h.x),
          f2(h.y),
          h.p ? E.numLbl(R.serie, h.p) : '-',
          h.ms == null ? '-' : f0(h.ms),
          h.t === 'alivio' ? 'vacío' : f2(h.col || 0),
          h.t === 'alivio' ? '-' : f2(h.kg || 0)
        ],
        wb
      );
    });
    y += 4;
    y = pdfFirmas(doc, y, M, W, need);
    pdfPie(
      doc,
      M,
      W,
      'Estimaciones de ingeniería con métodos públicos (Holmberg, Langefors, Holmberg-Persson, Kuz-Ram). Calibrar con datos de la mina. Structiar Per&Vol.',
      MT.cod
    );
    var name =
      'Voladura-' +
      T(D.nombre || 'diseno')
        .replace(/[^\w\-]+/g, '-')
        .slice(0, 40) +
      '.pdf';
    doc.save(name);
    toast('Reporte descargado');
  }
  function csv() {
    if (LHm()) return csvLH();
    var rows = [['id', 'tipo', 'grupo', 'x_m', 'y_m', 'periodo', 'salida_ms', 'kg', 'columna_m', 'cara_libre']];
    R.holes.forEach(function (h) {
      rows.push([
        h.id,
        h.t,
        h.g,
        h.x.toFixed(3),
        h.y.toFixed(3),
        h.p || '',
        h.ms == null ? '' : h.ms,
        (h.kg || 0).toFixed(2),
        (h.col || 0).toFixed(2),
        h.libre === false ? 'no' : 'si'
      ]);
    });
    var txt =
      '﻿' +
      rows
        .map(function (r) {
          return r
            .map(function (c) {
              c = String(c);
              if (/^[=+\-@]/.test(c) && !/^-?\d/.test(c)) c = "'" + c;
              return /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c;
            })
            .join(';');
        })
        .join('\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv' }));
    a.download = 'Barrenos-' + (D.nombre || 'diseno').replace(/[^\w\-]+/g, '-').slice(0, 40) + '.csv';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      a.remove();
    }, 500);
  }

  /* ---------- arranque ---------- */
  function gate(h) {
    bootOk();
    $('#gate').innerHTML = h;
    $('#gate').hidden = false;
    $('#app').hidden = true;
  }
  /* ---------- modo demo: sin cuenta, todo en memoria, nada se guarda ---------- */
  function modoDemo() {
    S.demo = true;
    /* en la demo no hay nada que guardar: no preguntar por cambios sin guardar */
    var cf = window.confirm;
    window.confirm = function (m) {
      return /^Hay cambios sin guardar/.test(String(m)) ? true : cf.call(window, m);
    };
    /* el borrador y la cola de una cuenta real en este equipo no se tocan */
    try {
      var P = Storage.prototype,
        g = P.getItem,
        st = P.setItem,
        rm = P.removeItem,
        k = function (x) {
          return /^svp-(borrador|cola)/.test(x) ? 'demo-' + x : x;
        };
      P.getItem = function (x) {
        return g.call(this, k(x));
      };
      P.setItem = function (x, v) {
        return st.call(this, k(x), v);
      };
      P.removeItem = function (x) {
        return rm.call(this, k(x));
      };
    } catch (e) {}
    var ok = { data: [], error: null },
      ch = {};
    ['select', 'upsert', 'insert', 'update', 'delete', 'eq', 'in', 'gte', 'lte', 'order', 'limit'].forEach(
      function (m) {
        ch[m] = function () {
          return ch;
        };
      }
    );
    ch.then = function (r, j) {
      return Promise.resolve(ok).then(r, j);
    };
    sb = {
      from: function () {
        return ch;
      },
      rpc: function () {
        return ch;
      },
      auth: {
        getSession: function () {
          return Promise.resolve({ data: { session: null } });
        }
      }
    };
    S.uid = null;
    S.mina = { id: 'demo', nombre: 'Mina demo' };
    S.rol = 'admin';
    S.pro = true;
    S.frentes = {
      dm1: { id: 'dm1', nombre: 'Galería 3 Norte', tipo: 'galeria', ancho: 3.5, alto: 3.5, estado: 'activo' },
      dm2: { id: 'dm2', nombre: 'Rampa 4 Sur', tipo: 'rampa', ancho: 5, alto: 5, estado: 'activo' },
      dm3: { id: 'dm3', nombre: 'Tajo 820 · Veta Esperanza', tipo: 'tajo', ancho: 3, alto: 15, estado: 'activo' }
    };
    $('#app').hidden = false;
    $('#gate').hidden = true;
    renderSteps();
    renderAll();
    setTimeout(bootOk, 3000);
  }
  async function boot() {
    if (!sb) {
      gate('<h2>No se pudo cargar</h2><p class="mute">Revisa tu conexión y recarga la página.</p>');
      return;
    }
    var s = (await sb.auth.getSession()).data.session;
    if (!s) {
      modoDemo();
      return;
    }
    S.uid = s.user.id;
    var r = await sb
      .from('miembros')
      .select('rol,mina_id,minas(id,nombre,owner,plan,plan_fin,trial_fin,pro_fin)')
      .eq('user_id', S.uid)
      .limit(1);
    var mm = r.data && r.data[0];
    if (!mm) {
      gate(
        '<h2>Sin mina</h2><p class="mute">Crea tu mina o únete con un código en la app.</p><a class="btn" href="../">Ir a la app</a>'
      );
      return;
    }
    S.mina = mm.minas;
    S.rol = mm.rol;
    try {
      var p = await sb.rpc('pro_activo', { m: S.mina.id });
      S.pro = !!p.data;
    } catch (e) {
      S.pro = false;
    }
    $('#app').hidden = false;
    $('#gate').hidden = true;
    renderSteps();
    renderAll();
    setTimeout(bootOk, 3000);
    try {
      await cargar();
    } catch (e) {
      toast('No se pudieron cargar los datos de la mina');
    }
    colaSync();
    try {
      desdeApp();
    } catch (e) {}
    renderAll();
  }
  /* ordenador: atajos, pantalla completa y panel plegable */
  (function () {
    var c = function (q) {
      return function () {
        var b = $(q);
        if (b && b.getClientRects().length) b.click();
      };
    };
    window.ESC.inicia({
      id: 'pro',
      lado: true,
      alCambiar: function () {
        if (!$('#app').hidden) renderAll();
      },
      atajos: [
        ['1', 'Esquema en 2D', c('[data-vista="2d"]')],
        ['2', 'Esquema en 3D', c('[data-vista="3d"]')],
        ['3', '2D y 3D a la vez', c('[data-vista="2d3d"]')],
        ['s', 'Simular el disparo o pausar', c('[data-a="sim"]')],
        ['r', 'Reiniciar la simulación', c('[data-a="simreset"]')],
        [
          'p',
          'Mostrar u ocultar los datos',
          function () {
            window.ESC.lado();
          }
        ],
        [
          'f',
          'Pantalla completa',
          function () {
            window.ESC.completa();
          }
        ]
      ]
    });
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-a="full"],[data-a="lado"],[data-a="ayuda"]');
      if (b) window.ESC[{ full: 'completa', lado: 'lado', ayuda: 'ayuda' }[b.dataset.a]]();
    });
  })();
  boot();
})();
