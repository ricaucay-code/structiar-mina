/* Constantes, estado compartido y utilidades */
(function () {
  'use strict';
  /* espacio común de la aplicación: lo que un archivo ofrece a los demás */
  var MINA = (window.MINA = {});

  /* ================= constantes ================= */
  var LKEY = 'structiar-mina-v2';
  var COLL = [
    'frentes',
    'tareas',
    'turnos',
    'controles',
    'disparos',
    'equipos',
    'paradas',
    'reportes',
    'unidades',
    'habil',
    'visitas'
  ];
  var WINDOWED = { controles: 1, disparos: 1, paradas: 1, reportes: 1, habil: 1, visitas: 1 };
  var DEF = { nombre: 'Mi mina', turnoHoras: 12, inicio: 7, intervalo: 2, dens: 2.7, demo: false };
  var COLS = [
    ['hacer', 'Por hacer', 'var(--mute)'],
    ['prog', 'Programado', '#B8740F'],
    ['curso', 'En curso', 'var(--accent)'],
    ['hecho', 'Hecho', 'var(--ok)']
  ];
  var TIPOS = ['Avance', 'Producción', 'Sostenimiento', 'Mantenimiento', 'Seguridad', 'Acción', 'Otro'];
  var CAUSAS = [
    'Equipo parado',
    'Falta de explosivo',
    'Falta de aire comprimido',
    'Falta de agua',
    'Ventilación / gases',
    'Personal incompleto',
    'Condición de roca',
    'Acarreo / volquetes',
    'Energía',
    'Espera de supervisión',
    'Otra'
  ];
  var TIPOFR = ['Galería', 'Crucero', 'Chimenea', 'Tajo', 'Rampa', 'Pique', 'Otro'];
  var TIPOEQ = [
    'Perforadora (jackleg)',
    'Jumbo',
    'Empernador',
    'Compresora',
    'Winche',
    'Locomotora',
    'Scoop',
    'Volquete',
    'Bomba de agua',
    'Ventilador',
    'Grupo electrógeno',
    'Otro'
  ];
  var CAUSAEQ = [
    'Falla mecánica',
    'Falla eléctrica',
    'Mantenimiento programado',
    'Falta de repuesto',
    'Llanta / rodado',
    'Falta de operador',
    'Otra'
  ];
  var VIEWS = [
    ['gerencia', 'Gerencia', '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'],
    ['control', 'Tablero', '<path d="M3 13h4l3-8 4 14 3-6h4"/>'],
    [
      'plan',
      'Plan',
      '<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="11" rx="1"/><rect x="17" y="4" width="4" height="7" rx="1"/>'
    ],
    [
      'pizarra',
      'Pizarra',
      '<rect x="3" y="4" width="18" height="14" rx="1.5"/><path d="M3 9h18M9 4v14M15 4v14M8 21h8"/>'
    ],
    ['turno', 'Turno', '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'],
    [
      'equipos',
      'Equipos',
      '<circle cx="7" cy="17" r="2.5"/><circle cx="17" cy="17" r="2.5"/><path d="M4.5 17H3V9h9l3 4h4l2 2v2h-1.5M9.5 17h5"/>'
    ],
    ['voladura', 'Per&amp;Vol', '<path d="M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z"/>'],
    ['mina', 'Mina', '<path d="M4 20V9l8-5 8 5v11"/><path d="M9 20v-6h6v6"/>']
  ];
  /* los cuatro módulos, en el mismo orden en toda la plataforma */
  var GRUPOS = { plan: 'Planificación', turno: 'Gestión y trazabilidad', voladura: 'Módulos técnicos' };

  /* ================= estado ================= */
  var D = { config: null, pro: null, lic: null };
  COLL.forEach(function (c) {
    D[c] = {};
  });
  MINA.mode = 'init';
  MINA.db = null;
  MINA.U = null;
  MINA.me = null;
  MINA.meProf = null;
  MINA.canWrite = true;
  MINA.canAdmin = true;
  MINA.ready = false;
  MINA.offline = false;
  var unsub = [];

  var ui = {
    view: 'control',
    vTab: 'reg',
    disFr: '',
    disRoca: '',
    disBarra: null,
    qaId: null,
    infPer: '30',
    infFr: '',
    fFrente: '',
    fTipo: '',
    fResp: '',
    vFiltro: '',
    editCard: null,
    editFr: null,
    editEq: null,
    parFor: null,
    horFor: null,
    focoAll: false,
    confirm: null,
    tF: null,
    tI: null,
    pzF: null,
    pzI: null
  };
  MINA.vDraft = null;
  var profs = {};

  /* ================= utilidades ================= */
  function $(s) {
    return document.querySelector(s);
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function num(v) {
    var n = parseFloat(String(v == null ? '' : v).replace(',', '.'));
    return isFinite(n) ? n : 0;
  }
  function fx(n, d) {
    return (Math.round(n * Math.pow(10, d)) / Math.pow(10, d)).toLocaleString('es-EC', {
      minimumFractionDigits: d,
      maximumFractionDigits: d
    });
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
  function z(n) {
    return String(n).padStart(2, '0');
  }
  function ymd(d) {
    return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());
  }
  function addDays(s, n) {
    var d = new Date(s + 'T12:00:00');
    d.setDate(d.getDate() + n);
    return ymd(d);
  }
  function fDate(s) {
    return new Date(s + 'T12:00:00').toLocaleDateString('es-EC', { weekday: 'short', day: 'numeric', month: 'short' });
  }
  function ago(ts) {
    var m = Math.round((Date.now() - ts) / 60000);
    if (m < 1) return 'ahora';
    if (m < 60) return 'hace ' + m + ' min';
    var h = Math.round(m / 60);
    if (h < 24) return 'hace ' + h + ' h';
    return 'hace ' + Math.round(h / 24) + ' d';
  }
  function arr(c) {
    return Object.keys(D[c]).map(function (k) {
      return D[c][k];
    });
  }
  function cfg() {
    var c = Object.assign({}, DEF, D.config || {});
    if ((!c.nombre || c.nombre === 'Mi mina') && window.__mina && window.__mina.nombre)
      c.nombre = String(window.__mina.nombre);
    c.turnoHoras = +c.turnoHoras || 12;
    c.inicio = +c.inicio || 0;
    c.intervalo = +c.intervalo || 2;
    c.dens = +c.dens || 2.7;
    return c;
  }
  var toastT;
  function toast(m) {
    var t = $('#toast');
    t.textContent = m;
    t.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(function () {
      t.hidden = true;
    }, 3600);
  }
  function copy(text, ta) {
    function fb() {
      if (ta) {
        ta.value = text;
        ta.focus();
        ta.select();
      }
      toast('Selecciona el texto y cópialo');
    }
    try {
      navigator.clipboard.writeText(text).then(function () {
        toast('Copiado');
      }, fb);
    } catch (e) {
      fb();
    }
  }
  function frente(id) {
    return D.frentes[id] || null;
  }
  function frName(id) {
    var f = frente(id);
    return f ? f.nombre : 'General';
  }
  function opts(list, sel, all) {
    return (
      (all ? '<option value="">' + esc(all) + '</option>' : '') +
      list
        .map(function (x) {
          var v = Array.isArray(x) ? x[0] : x,
            l = Array.isArray(x) ? x[1] : x;
          return (
            '<option value="' +
            esc(v) +
            '"' +
            (String(v) === String(sel == null ? '' : sel) ? ' selected' : '') +
            '>' +
            esc(l) +
            '</option>'
          );
        })
        .join('')
    );
  }
  function frOpts(sel, all) {
    return opts(
      arr('frentes')
        .sort(function (a, b) {
          return a.nombre.localeCompare(b.nombre);
        })
        .map(function (f) {
          return [f.id, f.nombre];
        }),
      sel,
      all
    );
  }

  /* lo que usan otros archivos */
  Object.assign(MINA, {
    $: $,
    addDays: addDays,
    ago: ago,
    arr: arr,
    CAUSAEQ: CAUSAEQ,
    CAUSAS: CAUSAS,
    cfg: cfg,
    COLL: COLL,
    COLS: COLS,
    copy: copy,
    D: D,
    esc: esc,
    f0: f0,
    f1: f1,
    f2: f2,
    fDate: fDate,
    frente: frente,
    frName: frName,
    frOpts: frOpts,
    fx: fx,
    GRUPOS: GRUPOS,
    LKEY: LKEY,
    num: num,
    opts: opts,
    profs: profs,
    TIPOEQ: TIPOEQ,
    TIPOFR: TIPOFR,
    TIPOS: TIPOS,
    toast: toast,
    ui: ui,
    uid: uid,
    unsub: unsub,
    VIEWS: VIEWS,
    WINDOWED: WINDOWED,
    ymd: ymd,
    z: z
  });
})();
