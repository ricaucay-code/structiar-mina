/* Structiar · criterios técnicos con su fuente. Referencia: normas y guías internacionales. Piso: ley de cada país.
   Regla: se usa el valor más exigente de los dos. est: 'oficial' = leído en el texto oficial o consolidado; 'citado' = tomado de otra publicación que lo cita;
   'practica' = criterio de ingeniería, sin norma encontrada. Ningún valor reemplaza la revisión del responsable de la mina. */
(function (root) {
  'use strict';
  var HPKW = 0.7457;
  /* s: 'min' = valor mínimo exigido (manda el mayor); 'max' = límite (manda el menor) */
  var C = {
    pers: { n: 'Aire por persona', u: 'm³/min', s: 'min', int: { v: 3, f: 'Chile, DS 132, art. 138', est: 'oficial' } },
    hp: { n: 'Aire por HP diésel efectivo', u: 'm³/min', s: 'min', int: null },
    hpn: {
      n: 'Aire por HP diésel a potencia nominal',
      u: 'm³/min',
      s: 'min',
      int: {
        v: 2.83,
        f: 'Chile, DS 132, art. 132. Cubre a Ontario, Reg. 854 (0,06 m³/s por kW) y a Australia Occidental, r. 656C (0,05 m³/s por kW)',
        est: 'oficial'
      }
    },
    vmin: { n: 'Velocidad mínima', u: 'm/min', s: 'min', int: { v: 15, f: 'Chile, DS 132, art. 138', est: 'oficial' } },
    vanfo: {
      n: 'Velocidad mínima con ANFO',
      u: 'm/min',
      s: 'min',
      int: { v: 25, f: 'Perú, DS 024-2016-EM, art. 248', est: 'oficial' }
    },
    vmax: {
      n: 'Velocidad máxima',
      u: 'm/min',
      s: 'max',
      int: { v: 150, f: 'Chile, DS 132, art. 138 (promedio donde hay personal)', est: 'oficial' }
    },
    fugas: {
      n: 'Fugas',
      u: '%',
      s: 'dato',
      int: { v: 15, f: 'Chile, DS 132, art. 139: pérdida máxima', est: 'oficial' }
    },
    tC: { n: 'Temperatura que exige más aire', u: '°C', s: 'max', int: { v: 24, f: 'Perú, Anexo 38', est: 'citado' } },
    vtemp: { n: 'Velocidad con calor', u: 'm/min', s: 'min', int: { v: 30, f: 'Perú, Anexo 38', est: 'citado' } },
    bh: {
      n: 'Bulbo húmedo que exige plan de calor',
      u: '°C',
      s: 'max',
      int: { v: 27, f: 'Australia Occidental, WHS (Mines) Regs 2022, r. 635', est: 'oficial' }
    },
    o2: {
      n: 'O₂ mínimo',
      u: '%',
      s: 'min',
      int: { v: 19.5, f: 'EE. UU., 30 CFR 57.5015; Australia Occidental, r. 648', est: 'oficial' }
    },
    co: { n: 'CO máximo', u: 'ppm', s: 'max', int: { v: 25, f: 'ACGIH, TLV-TWA', est: 'citado' } },
    no2: { n: 'NO₂ máximo', u: 'ppm', s: 'max', int: { v: 0.2, f: 'ACGIH, TLV-TWA', est: 'citado' } },
    co2: { n: 'CO₂ máximo', u: 'ppm', s: 'max', int: { v: 5000, f: 'ACGIH, TLV-TWA', est: 'citado' } },
    h2s: {
      n: 'H₂S máximo',
      u: 'ppm',
      s: 'max',
      int: { v: 1, f: 'ACGIH, TLV-TWA (5 ppm en corta duración)', est: 'citado' }
    },
    dpm: {
      n: 'Hollín diésel máximo (carbono elemental)',
      u: 'mg/m³',
      s: 'max',
      int: { v: 0.1, f: 'Australia Occidental, r. 656B. Ontario: 0,12', est: 'oficial' }
    },
    balance: {
      n: 'Diferencia entrada y salida',
      u: '%',
      s: 'max',
      int: { v: 15, f: 'Chile, DS 132, art. 139', est: 'oficial' }
    }
  };
  var O = 'oficial',
    Z = 'citado',
    ALT = [
      [1500, 3],
      [3000, 4],
      [4000, 5],
      [99999, 6]
    ];
  var PAIS = {
    INT: { n: 'Solo internacional', ref: 'Sin piso nacional cargado: agrega el de tu país', p: {}, aforo: '' },
    EC: {
      n: 'Ecuador',
      ref: 'Reglamento de Seguridad y Salud en el Trabajo en el Ámbito Minero, Resolución ARCERNNR-013/2020',
      aforo: 'semestral donde acceda personal (art. 108)',
      p: {
        pers: { t: ALT, f: 'art. 104, tabla 4', est: O },
        vmin: { v: 15, f: 'art. 106', est: O },
        o2: { v: 19.5, f: 'art. 109', est: O },
        balance: { v: 15, f: 'art. 108', est: O }
      }
    },
    PE: {
      n: 'Perú',
      ref: 'DS 024-2016-EM con las modificaciones del DS 023-2017-EM',
      aforo: 'evaluación integral cada semestre (art. 252)',
      p: {
        pers: { t: ALT, f: 'art. 247', est: O },
        hp: { v: 3, f: 'Anexo 38: 3 × HP × disponibilidad × utilización', est: Z },
        vmin: { v: 20, f: 'art. 248', est: O },
        vanfo: { v: 25, f: 'art. 248', est: O },
        vmax: { v: 250, f: 'art. 248', est: O },
        fugas: { v: 15, f: 'Anexo 38', est: Z },
        tC: { v: 24, f: 'Anexo 38', est: Z },
        vtemp: { v: 30, f: 'Anexo 38', est: Z },
        o2: { v: 19.5, f: 'art. 246', est: O },
        co: { v: 25, f: 'Anexo 15', est: Z },
        no2: { v: 3, f: 'Anexo 15', est: Z },
        co2: { v: 5000, f: 'Anexo 15', est: Z },
        h2s: { v: 10, f: 'Anexo 15', est: Z },
        balance: { v: 10, f: 'art. 252', est: O }
      },
      madera: {
        v: [
          [20, 0],
          [40, 0.6],
          [70, 1],
          [101, 1.25]
        ],
        f: 'art. 252 y Anexo 38',
        est: Z
      }
    },
    CO: {
      n: 'Colombia',
      ref: 'Decreto 1886 de 2015. Revisa los cambios del Decreto 944 de 2022',
      aforo: '',
      p: {
        pers: {
          t: [
            [1500, 3],
            [99999, 6]
          ],
          f: 'art. 54',
          est: O
        },
        hp: { v: 6, f: 'art. 54, par. 2: con CO en el escape hasta 1200 ppm. Con 800 ppm o menos bastan 4', est: O },
        vmin: {
          v: 18,
          f: 'art. 56: 0,3 m/s en vías de carbón con ventilación auxiliar. En vías de explotación pide 0,5 m/s',
          est: O
        },
        vmax: { v: 360, f: 'art. 56, par. 1: 6 m/s', est: O },
        o2: { v: 19.5, f: 'art. 38', est: O },
        co: { v: 25, f: 'art. 39', est: O },
        no2: { v: 0.2, f: 'art. 39', est: O },
        co2: { v: 5000, f: 'art. 39', est: O },
        h2s: { v: 1, f: 'art. 39', est: O }
      }
    }
  };
  /* valor de un tramo por altitud */
  function tramo(t, x) {
    for (var i = 0; i < t.length; i++) if (x <= t[i][0]) return t[i][1];
    return t[t.length - 1][1];
  }
  function piso(pais, k, msnm) {
    var x = (PAIS[pais] || PAIS.INT).p[k];
    if (!x) return null;
    return { v: x.t ? tramo(x.t, +msnm || 0) : x.v, f: x.f, est: x.est };
  }
  /* criterio efectivo de un parámetro: {v,f,est,de:'int'|'pais'|'igual'} */
  function efectivo(k, pais, msnm) {
    var c = C[k],
      i = c.int,
      p = piso(pais, k, msnm);
    if (!i && !p) return null;
    if (!p) return { v: i.v, f: i.f, est: i.est, de: 'int' };
    if (!i) return { v: p.v, f: p.f, est: p.est, de: 'pais' };
    if (i.v === p.v)
      return {
        v: p.v,
        f: i.f.indexOf(PAIS[pais].n + ',') === 0 ? i.f : i.f + '; ' + PAIS[pais].n + ', ' + p.f,
        est: p.est === 'oficial' || i.est === 'oficial' ? 'oficial' : 'citado',
        de: 'igual'
      };
    var gi = c.s === 'min' ? i.v > p.v : i.v < p.v;
    return gi ? { v: i.v, f: i.f, est: i.est, de: 'int' } : { v: p.v, f: p.f, est: p.est, de: 'pais' };
  }
  /* ¿el valor escrito por la mina queda por debajo del piso legal? */
  function bajoPiso(k, v, pais, msnm) {
    var p = piso(pais, k, msnm),
      s = C[k] && C[k].s;
    if (!p || v == null || v === '' || !isFinite(+v) || s === 'dato') return null;
    return (s === 'min' ? +v < p.v : +v > p.v) ? p : null;
  }

  /* ---------- vibración en estructuras (mm/s, valor pico) ---------- */
  function lin(f, a, b, x, y) {
    return x + ((y - x) * (f - a)) / (b - a);
  }
  function din(a, b, c, d) {
    return function (f) {
      if (!(f > 0) || f <= 10) return a;
      if (f <= 50) return lin(f, 10, 50, b[0], b[1]);
      if (f <= 100) return lin(f, 50, 100, c[0], c[1]);
      return d;
    };
  }
  var PPV = {
    'din-sens': {
      n: 'Edificio sensible o patrimonial · DIN 4150-3',
      f: 'DIN 4150-3, línea 3',
      est: 'citado',
      frec: 1,
      v: din(3, [3, 8], [8, 10], 10)
    },
    'din-viv': {
      n: 'Vivienda · DIN 4150-3',
      f: 'DIN 4150-3, línea 2',
      est: 'citado',
      frec: 1,
      v: din(5, [5, 15], [15, 20], 20)
    },
    'din-ind': {
      n: 'Edificio industrial o comercial · DIN 4150-3',
      f: 'DIN 4150-3, línea 1',
      est: 'citado',
      frec: 1,
      v: din(20, [20, 40], [40, 50], 50)
    },
    'usbm-yeso': {
      n: 'Vivienda con revoque de yeso · USBM RI 8507',
      f: 'USBM RI 8507',
      est: 'citado',
      frec: 1,
      v: function (f) {
        return f > 40 ? 50.8 : 12.7;
      }
    },
    'usbm-panel': {
      n: 'Vivienda con panel de yeso · USBM RI 8507',
      f: 'USBM RI 8507',
      est: 'citado',
      frec: 1,
      v: function (f) {
        return f > 40 ? 50.8 : 19;
      }
    },
    'us817': {
      n: 'Vivienda o edificio público · EE. UU., 30 CFR 817.67',
      f: '30 CFR 817.67(d)(2)',
      est: 'oficial',
      frec: 0,
      v: function (f, d) {
        return d <= 91.4 ? 31.75 : d <= 1524 ? 25.4 : 19.05;
      }
    }
  };
  function ppvLim(id, f, d) {
    var p = PPV[id];
    if (!p) return null;
    return Math.round(p.v(+f || 0, +d || 0) * 10) / 10;
  }

  /* ---------- requisitos de operación ---------- */
  var URL = {
    us: 'https://www.law.cornell.edu/cfr/text/30/',
    on: 'https://www.ontario.ca/laws/regulation/900854',
    onp: 'https://www.ontario.ca/page/ventilation-requirements-diesel-powered-equipment-underground-mines',
    wa: 'https://www.legislation.wa.gov.au/',
    cl: 'https://iura.cl/dto-132-minmineria-2004/',
    ec: 'https://controlminero.gob.ec/wp-content/uploads/downloads/2026/03/34_reglamento_de_seguridad_y_salud_en_el_trabajo_en_el_Ambito_minero.pdf',
    pe: 'https://www.osinergmin.gob.pe/seccion/centro_documental/PlantillaMarcoLegalBusqueda/DS-024-2016-EM.pdf',
    co: 'https://faolex.fao.org/docs/pdf/col151126.pdf'
  };
  /* [módulo, requisito, referencia internacional, url, piso nacional, dónde está en la app] */
  var REQ = [
    [
      'Turno',
      'Examinar el terreno antes de trabajar, después de disparar y cuando cambie la roca. Vías de tránsito: al menos cada semana.',
      'EE. UU., 30 CFR 57.3401',
      URL.us + '57.3401',
      '',
      'Inicio de turno: desatado y sostenimiento'
    ],
    [
      'Turno',
      'Corregir o sostener el terreno peligroso antes de otro trabajo. Mientras tanto, cerrar el paso y señalizar.',
      'EE. UU., 30 CFR 57.3200',
      URL.us + '57.3200',
      '',
      'Inicio de turno y visitas'
    ],
    [
      'Turno',
      'Medir gases con la frecuencia necesaria para comprobar que el control funciona. La norma andina lo pide antes de ingresar, con registro.',
      'EE. UU., 30 CFR 57.5002',
      URL.us + '57.5002',
      'Ecuador, art. 109. Perú, art. 246. Colombia, art. 46 y 52',
      'Inicio de turno: lecturas de gases'
    ],
    [
      'Turno',
      'Dos salidas independientes a superficie. Si no se sale en una hora, refugio a 30 minutos o menos del puesto.',
      'EE. UU., 30 CFR 57.11050',
      URL.us + '57.11050',
      '',
      'Inicio de turno: rutas de escape'
    ],
    [
      'Geomecánica',
      'Sostener donde el terreno o la experiencia lo pidan, con un sistema diseñado, instalado y mantenido para controlar la roca.',
      'EE. UU., 30 CFR 57.3360',
      URL.us + '57.3360',
      '',
      'Sostenimiento por Q (Barton, 1974) y RMR (Bieniawski, 1976)'
    ],
    [
      'Voladura',
      'Tiro quedado: no entrar por 30 minutos con mecha o detonador electrónico (o lo que diga el fabricante, si es más) y 15 minutos con otros detonadores.',
      'EE. UU., 30 CFR 57.6310',
      URL.us + '57.6310',
      'Ecuador, art. 100: 30 minutos en voladura no eléctrica',
      'Registro de disparos'
    ],
    [
      'Voladura',
      'Con explosivos en el sitio: vigilar, cerrar el paso y señalizar. Al cargar, solo tareas de la voladura.',
      'EE. UU., 30 CFR 57.6306',
      URL.us + '57.6306',
      '',
      'Per&Vol: hoja de campo'
    ],
    [
      'Voladura',
      'Limitar la vibración en estructuras vecinas y medirla con sismógrafo.',
      'DIN 4150-3, USBM RI 8507 y 30 CFR 817.67',
      URL.us + '817.67',
      'Perú, art. 236. Ecuador pide controlar los efectos, sin valor',
      'Per&Vol: paso Vibración'
    ],
    [
      'Voladura',
      'Sobrepresión de aire en viviendas: hasta 133 dB pico con equipo de 2 Hz o menos.',
      'EE. UU., 30 CFR 817.67(b)',
      URL.us + '817.67',
      '',
      'Se mide en campo; la app no la calcula'
    ],
    [
      'Ventilación',
      'Ventiladores principales en marcha mientras haya personal en labores activas. Si fallan: medir en 2 horas y luego cada 4, o retirar al personal.',
      'EE. UU., 30 CFR 57.8518',
      URL.us + '57.8518',
      'Perú, art. 250: paralizar la labor',
      'Ventilación: simulación de falla y control diario'
    ],
    [
      'Ventilación',
      'Plan de ventilación escrito, con planos y caudales, actualizado cada año.',
      'EE. UU., 30 CFR 57.8520',
      URL.us + '57.8520',
      'Colombia, art. 40. Perú, art. 252',
      'Ventilación: informe'
    ],
    [
      'Ventilación',
      'Labores sin ventilar: selladas o cerradas y señalizadas.',
      'EE. UU., 30 CFR 57.8528',
      URL.us + '57.8528',
      'Perú, art. 256',
      'Ventilación: control diario'
    ],
    [
      'Ventilación',
      'Aforo trimestral en entradas y salidas principales y control general semestral.',
      'Chile, DS 132, art. 139',
      URL.cl + '139',
      'Ecuador, art. 108 y Perú, art. 252: semestral',
      'Ventilación: control diario'
    ],
    [
      'Ventilación',
      'Hollín diésel total: 160 µg/m³ de carbono total en 8 horas.',
      'EE. UU., 30 CFR 57.5060',
      URL.us + '57.5060',
      '',
      'Ventilación: control diario (carbono elemental)'
    ]
  ];
  /* límites de gases para el inicio de turno: el más exigente entre la referencia y los pisos cargados */
  var GAS = ['o2', 'co', 'no2', 'co2', 'h2s'];
  root.NORMAS_MINA = {
    C: C,
    PAIS: PAIS,
    PPV: PPV,
    REQ: REQ,
    URL: URL,
    GAS: GAS,
    HPKW: HPKW,
    tramo: tramo,
    piso: piso,
    efectivo: efectivo,
    bajoPiso: bajoPiso,
    ppvLim: ppvLim
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
