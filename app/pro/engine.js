/* Structiar Per&Vol · motor de cálculo (desarrollo de labores subterráneas)
   Métodos públicos: Holmberg (corte paralelo y avance), Langefors (burden), Holmberg–Persson (daño),
   Kuz-Ram (fragmentación), ley de distancia escalada (vibración). Unidades SI: m, mm, kg, s. */
(function (root) {
  'use strict';
  var PI = Math.PI;
  function clamp(x, a, b) {
    return Math.max(a, Math.min(b, x));
  }
  function r2(x) {
    return Math.round(x * 100) / 100;
  }

  /* ---------- catálogos ---------- */
  var CATALOGO = [
    {
      id: 'emul-cart',
      nombre: 'Emulsión encartuchada',
      rho: 1.15,
      vod: 4500,
      rws: 90,
      agua: 'Excelente',
      pres: 'cartucho',
      cart: [1.25, 8],
      precio: 2.6
    },
    {
      id: 'emul-cart-15',
      nombre: 'Emulsión encartuchada 1½"',
      rho: 1.15,
      vod: 4800,
      rws: 90,
      agua: 'Excelente',
      pres: 'cartucho',
      cart: [1.5, 12],
      precio: 2.5
    },
    {
      id: 'dinamita-sg',
      nombre: 'Dinamita semigelatina',
      rho: 1.12,
      vod: 4500,
      rws: 115,
      agua: 'Buena',
      pres: 'cartucho',
      cart: [1.125, 8],
      precio: 3.4
    },
    {
      id: 'dinamita-g',
      nombre: 'Dinamita gelatina 65%',
      rho: 1.38,
      vod: 5500,
      rws: 150,
      agua: 'Excelente',
      pres: 'cartucho',
      cart: [1.125, 8],
      precio: 3.9
    },
    { id: 'anfo', nombre: 'ANFO', rho: 0.82, vod: 3500, rws: 100, agua: 'Nula', pres: 'granel', precio: 1.1 },
    {
      id: 'anfo-pesado',
      nombre: 'ANFO pesado (30% emulsión)',
      rho: 1.0,
      vod: 4200,
      rws: 110,
      agua: 'Baja',
      pres: 'granel',
      precio: 1.4
    },
    {
      id: 'emul-granel',
      nombre: 'Emulsión a granel (bombeable)',
      rho: 1.2,
      vod: 5000,
      rws: 95,
      agua: 'Excelente',
      pres: 'granel',
      precio: 1.6
    },
    {
      id: 'contorno',
      nombre: 'Explosivo de contorno (baja densidad)',
      rho: 0.85,
      vod: 3000,
      rws: 70,
      agua: 'Buena',
      pres: 'cartucho',
      cart: [0.875, 16],
      precio: 2.8
    }
  ];
  var SERIES = {
    MS: {
      nombre: 'Retardo MS (milisegundos)',
      pre: 'MS',
      t: [
        0, 25, 50, 75, 100, 125, 150, 175, 200, 250, 300, 350, 400, 450, 500, 600, 700, 800, 900, 1000, 1100, 1200,
        1300, 1400, 1500
      ]
    },
    LP: {
      nombre: 'Retardo LP (periodo largo)',
      pre: 'LP',
      t: [
        0, 500, 800, 1100, 1400, 1700, 2000, 2300, 2700, 3100, 3500, 3900, 4400, 4900, 5400, 6000, 6600, 7200, 7800,
        8400, 9000, 9600, 10200, 10800, 11400, 12000
      ]
    },
    ELEC: { nombre: 'Electrónico (programable)', pre: 'E', paso: 25 }
  };
  var CORTES = {
    quemado2: 'Quemado por secciones (Holmberg, corte paralelo)',
    quemado1: 'Quemado de 1 sección',
    cuna: 'Cuña en V (escalada a la profundidad)',
    quemadoH: 'Quemado en H (2 alivios horizontales)',
    linea: 'Quemado en línea (ranura)'
  };
  /* alivios en fila: se conservan para abrir diseños guardados, ya no se ofrecen en los nuevos */
  var CORTES_EN_FILA = ['quemadoH', 'linea'];
  function defaults() {
    return {
      nombre: '',
      labor: '',
      frente: '',
      responsable: '',
      geom: {
        forma: 'herradura',
        W: 3.0,
        H: 3.0,
        L: 2.4,
        eff: 90,
        rumbo: 0,
        flecha: null,
        grad: 0,
        effBase: 'supuesta'
      },
      malla: {
        auto: true,
        d: 38,
        B: 0.8,
        E: 0.9,
        taco: 0.5,
        acopl: 0.9,
        contornoPct: 50,
        zapTaco: 0.3,
        sbAbajo: 1.25,
        evCont: 0.8,
        contMod: 'recorte',
        contTipo: 'recorte',
        tuboZap: 'no'
      },
      corte: { tipo: 'quemado2', nAliv: 2, dAliv: 64, dx: 0, y: null, disp: 'auto', sep: null },
      sequia: 'no',
      roca: {
        rmr: 55,
        ucs: 100,
        estructura: 'moderada',
        dens: 2.7,
        agua: 'seco',
        c: null,
        cModo: 'auto',
        q: null,
        st: null,
        ei: null,
        vp: null
      },
      estructuras: [],
      exp: { id: 'emul-cart', fondo: null, rho: null, cont: 'contorno', zap: 'auto', ceboG: null },
      tiempos: { serie: 'MS', disp: 3, reserva: 5 },
      vibr: { dist: 30, lim: 100, K: 1140, beta: 1.6 },
      costos: { perf: 2.2, rima: 6, det: 3.2, detElec: 22, booster: 0, linea: 15, manoMin: 5, manoHH: 9.5, mecha: 0 },
      sismos: [],
      ref: { n: null, kg: null, av: null, espC: null, rws: null },
      doc: { estado: 'borrador', elab: '', rev: '', aprob: '', equipo: '' }
    };
  }

  /* ---------- geometría ---------- */
  /* bóveda: arco circular de cuerda W y flecha f (f = W/2 es el semicírculo de siempre; f menor = bóveda rebajada).
   R = (W²/4 + f²)/(2f); el hastial llega hasta H − f y el centro del arco queda en y = H − R. */
  function arco(g) {
    var r = g.W / 2,
      f = +g.flecha > 0 ? clamp(+g.flecha, 0.1, r) : r,
      hw = Math.max(0, g.H - f),
      R = (r * r + f * f) / (2 * f);
    return { r: r, f: f, hw: hw, R: R, yc: hw + f - R, a0: Math.asin(clamp(r / R, 0, 1)) };
  }
  function area(g) {
    if (g.forma === 'rect') return g.W * g.H;
    var a = arco(g);
    return g.W * a.hw + a.R * a.R * a.a0 - a.r * (a.R - a.f);
  }
  function perimetro(g) {
    if (g.forma === 'rect') return g.W + 2 * g.H;
    var a = arco(g);
    return 2 * a.hw + 2 * a.R * a.a0;
  }
  /* puntos del perfil de diseño (piso, hastiales y bóveda), sentido antihorario desde el piso izquierdo */
  function perfilPts(g, n) {
    n = n || 36;
    var r = g.W / 2;
    if (g.forma === 'rect')
      return [
        [-r, 0],
        [-r, g.H],
        [r, g.H],
        [r, 0]
      ];
    var a = arco(g),
      P = [
        [-r, 0],
        [-r, a.hw]
      ];
    for (var i = 1; i < n; i++) {
      var b = -a.a0 + (2 * a.a0 * i) / n;
      P.push([a.R * Math.sin(b), a.yc + a.R * Math.cos(b)]);
    }
    P.push([r, a.hw], [r, 0]);
    return P;
  }
  /* punto dentro del perfil (origen: centro del piso) */
  function dentro(g, x, y, m) {
    m = m || 0;
    var r = g.W / 2;
    if (y < m || Math.abs(x) > r - m) return false;
    if (g.forma === 'rect') return y <= g.H - m;
    var a = arco(g);
    if (y <= a.hw) return true;
    return Math.hypot(x, y - a.yc) <= a.R - m;
  }
  /* reparto uniforme para campo: n tramos iguales sobre una línea de largo len, sin pasar del espaciamiento de diseño sObj.
   El espaciamiento se redondea a múltiplo de 5 cm cuando el sobrante cabe en la tolerancia de los extremos (tol, total);
   si no, a centímetro entero. off = sobrante repartido a cada lado, para que la línea quede centrada.
   cerca=true: n por redondeo (contorno, como el criterio de espaciamiento E ≈ 15·Ø); si no, sin pasar de sObj. */
  function r5(x) {
    return Math.round(x * 20 + 1e-9) / 20;
  }
  function repartir(len, sObj, tol, cerca) {
    tol = tol == null ? 0.1 : tol;
    if (!(len > 0) || !(sObj > 0)) return { n: 0, s: 0, off: Math.max(0, len || 0) / 2 };
    var n = Math.max(1, cerca ? Math.round(len / sObj) : Math.ceil(len / sObj - 0.03)),
      s = len / n,
      s5 = r5(s);
    if (s5 > 0 && Math.abs(s5 * n - len) <= tol + 1e-9) s = s5;
    else s = Math.round(s * 100) / 100;
    return { n: n, s: s, off: (len - s * n) / 2 };
  }
  /* puntos sobre el contorno (hastiales + corona) a distancia m hacia adentro, equidistantes a esp (múltiplo de 5 cm) */
  function contorno(g, esp, m) {
    var r = g.W / 2,
      pts = [];
    if (g.forma === 'rect') {
      var hw = g.H - m;
      var Rh = repartir(hw - 0.3, esp, null, true);
      for (var i = 1; i <= Rh.n; i++) {
        var y = 0.3 + Rh.s * i;
        if (i === Rh.n) y = hw;
        pts.push({ x: -(r - m), y: y, z: 'tabla' });
        pts.push({ x: r - m, y: y, z: 'tabla' });
      }
      var Rc = repartir(g.W - 2 * m, esp, null, true);
      for (var j = 1; j < Rc.n; j++) pts.push({ x: -(r - m) + Rc.off + Rc.s * j, y: hw, z: 'corona' });
      return pts;
    }
    var A0 = arco(g),
      h = A0.hw,
      rr = r - m,
      Rr = A0.R - m,
      al = Math.asin(clamp(rr / Rr, 0, 1));
    var Rw = repartir(h - 0.3, esp, null, true);
    for (var k = 1; k < Rw.n; k++) {
      var yy = 0.3 + Rw.s * k;
      if (yy < h - 0.5 * esp) {
        pts.push({ x: -rr, y: yy, z: 'tabla' });
        pts.push({ x: rr, y: yy, z: 'tabla' });
      }
    }
    var arc = 2 * al * Rr,
      Ra = repartir(arc, esp, null, true),
      na = Math.max(2, Ra.n),
      sa = Ra.n >= 2 ? Ra.s : arc / na,
      o0 = (arc - sa * na) / 2;
    for (var a = 0; a <= na; a++) {
      var b = al - (o0 + sa * a) / Rr;
      var x = Rr * Math.sin(b),
        y = A0.yc + Rr * Math.cos(b);
      var z = Math.abs(b) > 0.56 * al ? 'hombro' : 'corona';
      pts.push({ x: x, y: y, z: z });
    }
    return pts;
  }

  /* ---------- roca ---------- */
  function kRoca(roca) {
    var rmr = clamp(+roca.rmr || 50, 10, 95),
      ucs = clamp(+roca.ucs || 80, 5, 300);
    var e = { masiva: 1.08, moderada: 1.0, fracturada: 0.9, muy: 0.82 }[roca.estructura] || 1;
    /* más RMR, más RCS o roca más masiva → Kr mayor → c mayor → burden menor → más barrenos.
     Una roca de peor calidad nunca pide más energía (antes la RCS estaba invertida: (100/RCS)^0,08). */
    var kr = clamp((0.75 + 0.005 * rmr) * Math.pow(ucs / 100, 0.08) * e, 0.6, 1.3);
    return kr;
  }
  /* RMR a partir de la clasificación que use la mina: GSI + 5 (Hoek, Kaiser y Bawden 1995), 9·ln Q + 44 (Bieniawski) o la clase
   que se ve en el frente (centro de cada clase). Devuelve null si falta el dato. */
  var CLASES = {
    I: { rmr: 85, ucs: 160, estructura: 'masiva', n: 'Muy buena: pocas fisuras, hay que golpear fuerte' },
    II: { rmr: 70, ucs: 120, estructura: 'masiva', n: 'Buena: bloques grandes, fisuras cerradas' },
    III: { rmr: 50, ucs: 80, estructura: 'moderada', n: 'Regular: bloques medianos, algo de desate' },
    IV: { rmr: 30, ucs: 40, estructura: 'fracturada', n: 'Mala: bloques chicos, se desprende' },
    V: { rmr: 15, ucs: 15, estructura: 'muy', n: 'Muy mala: se desmorona con la mano' }
  };
  function rmrDe(ro) {
    var v =
      ro.clasif === 'gsi'
        ? +ro.gsi > 0
          ? +ro.gsi + 5
          : null
        : ro.clasif === 'q'
          ? +ro.q > 0
            ? 9 * Math.log(+ro.q) + 44
            : null
          : ro.clasif === 'vista'
            ? CLASES[ro.clase]
              ? CLASES[ro.clase].rmr
              : null
            : +ro.rmr || null;
    return v == null ? null : Math.round(clamp(v, 10, 95));
  }
  function claseDe(rmr) {
    return rmr > 80 ? 'I' : rmr > 60 ? 'II' : rmr > 40 ? 'III' : rmr > 20 ? 'IV' : 'V';
  }
  function GEOf() {
    return (
      (typeof root !== 'undefined' && root.SVE && root.SVE.GEO) ||
      (typeof require !== 'undefined'
        ? (function () {
            try {
              return require('./engine-geo.js');
            } catch (e) {
              return null;
            }
          })()
        : null)
    );
  }
  function arranqueMod() {
    return (root && root.SVE && root.SVE.ARR) || require('./engine-arranque.js');
  }
  function edicionMod() {
    return (root && root.SVE && root.SVE.EDI) || require('./engine-edicion.js');
  }
  function umbralDano(rmr) {
    return rmr >= 70 ? 1200 : rmr >= 55 ? 900 : rmr >= 40 ? 700 : 500;
  }
  function factorA(roca) {
    var rmr = +roca.rmr || 50,
      ucs = +roca.ucs || 80;
    return clamp(
      0.06 *
        (20 +
          (rmr < 40 ? 10 : rmr < 60 ? 30 : 50) +
          ((ucs / 5) * 0.2 * 25) / 5 +
          (roca.estructura === 'masiva' ? 50 : roca.estructura === 'moderada' ? 25 : 10)),
      3,
      16
    );
  }

  /* ---------- explosivo ---------- */
  function prod(id, cat) {
    cat = cat || CATALOGO;
    for (var i = 0; i < cat.length; i++) if (cat[i].id === id) return cat[i];
    return cat[0];
  }
  function cargaLineal(d, acopl, rho) {
    var dm = (d / 1000) * acopl;
    return (PI / 4) * dm * dm * rho * 1000;
  }
  /* busca un producto por id en el catálogo de la mina y, si no está, en el genérico (nunca cae en otro producto) */
  function prodX(id, cat) {
    var f = function (c) {
      return (c || []).filter(function (p) {
        return p.id === id;
      })[0];
    };
    return f(cat) || f(CATALOGO) || null;
  }
  function cartuchoKg(p) {
    if (!p.cart) return 0;
    var dm = p.cart[0] * 0.0254,
      lm = p.cart[1] * 0.0254;
    return (PI / 4) * dm * dm * lm * p.rho * 1000;
  }

  /* ---------- corte ---------- */
  function corteAvance(dAlivMM, n) {
    var phi = (dAlivMM / 1000) * Math.sqrt(Math.max(1, n)),
      pc = Math.min(0.25, Math.max(0.02, phi));
    return { phiEq: phi, Lmax: 0.15 + 34.1 * pc - 39.4 * pc * pc, fueraRango: phi > 0.25 || phi < 0.05 };
  }
  function generarCorte(d, cx, cy) {
    var c = d.corte,
      phi = corteAvance(c.dAliv, c.nAliv).phiEq,
      h = [],
      dd = d.malla.d / 1000;
    // alivios
    var na = Math.max(0, Math.round(c.nAliv)),
      sepA = (c.dAliv / 1000) * 1.15,
      s1 = null;
    /* con disposición elegida (rombo, triángulo, cuadrado…) manda engine-arranque.js; sin ella el diseño es anterior y se
     conserva como se guardó */
    if (c.disp && (c.tipo === 'quemado2' || c.tipo === 'quemado1')) {
      na = Math.min(na, arranqueMod().MAXIMO);
      s1 = arranqueMod().primeraSeccion({
        n: na,
        disposicion: c.disp,
        sep: arranqueMod().separacion(c.dAliv / 1000, +d.geom.L || 3, c.sep),
        equivalente: phi,
        diametro: c.dAliv / 1000,
        cargado: Math.max(0.02, dd)
      });
      s1.alivios.forEach(function (p) {
        h.push({ x: cx + p.x, y: cy + p.y, t: 'alivio', g: 'Alivio' });
      });
    } else if (c.tipo === 'quemadoH' || c.tipo === 'linea') {
      for (var i = 0; i < na; i++) h.push({ x: cx + (i - (na - 1) / 2) * sepA, y: cy, t: 'alivio', g: 'Alivio' });
    }
    /* alivios en círculo: el radio se calcula para que los vecinos queden a sepA (1,15·Ø) entre centros; antes con 4 alivios
     quedaban a 0,81·Ø y se superponían (físicamente imposible) */
    else if (c.tipo !== 'cuna') {
      var rA = na > 2 ? sepA / (2 * Math.sin(PI / na)) : sepA / 2;
      for (var j = 0; j < na; j++) {
        var ang = (2 * PI * j) / na + (na === 4 ? PI / 4 : 0);
        h.push({
          x: cx + (na > 1 ? rA * Math.cos(ang) : 0),
          y: cy + (na > 1 ? rA * Math.sin(ang) : 0),
          t: 'alivio',
          g: 'Alivio'
        });
      }
    }
    if (c.tipo === 'cuna') {
      var V = cunaV(d);
      V.vs.forEach(function (v, k) {
        for (var p = 0; p < V.filas; p++) {
          var yy = cy + (p - (V.filas - 1) / 2) * V.dy;
          h.push({ x: cx - v.x, y: yy, t: 'arranque', g: k < 1 ? 'Arranque' : 'Ayudas', sec: k + 1, inc: v.ang });
          h.push({ x: cx + v.x, y: yy, t: 'arranque', g: k < 1 ? 'Arranque' : 'Ayudas', sec: k + 1, inc: v.ang });
        }
      });
      return {
        holes: h,
        B1: V.vs[0].x,
        B2: 0,
        secciones: V.vs.length,
        secs: V.vs.map(function (v, k) {
          return { n: k + 1, dist: v.x, B: v.B, W: 2 * v.x, ang: 0, L: v.L };
        }),
        cuna: V
      };
    }
    var o = arguments[3] || {},
      L = +d.geom.L || 3,
      Ep = 0.01 * L + 0.02,
      ql = o.q || 1,
      sA = o.s || 1,
      cR = o.c || 0.4,
      dh = Math.max(0.02, dd);
    /* sección 1: a = 1,5·Ø equivalente desde el centro de los alivios (1,7·Ø − Ep si la desviación es alta) */
    var a1 = s1 ? s1.distancia : Math.max(1.5 * phi, dh * 4) + (na > 1 ? sepA * 0.25 : 0),
      giro1 = s1 ? s1.giro : 0,
      W = a1 * Math.SQRT2,
      secs = [{ n: 1, dist: a1, B: a1, W: W, ang: giro1 }],
      B1 = a1;
    if (c.tipo === 'linea') {
      var off = (na * sepA) / 2 + B1;
      h.push({ x: cx - off, y: cy, t: 'arranque', g: 'Arranque', sec: 1 });
      h.push({ x: cx + off, y: cy, t: 'arranque', g: 'Arranque', sec: 1 });
      h.push({ x: cx, y: cy + B1 + phi / 2, t: 'arranque', g: 'Arranque', sec: 1 });
      h.push({ x: cx, y: cy - B1 - phi / 2, t: 'arranque', g: 'Arranque', sec: 1 });
      return { holes: h, B1: B1, B2: 0, secciones: 1, secs: secs };
    }
    /* secciones siguientes (Holmberg): B = 0,088·√(W·q·s / (d·c)), práctico B − Ep, máximo 2·W;
     cuadrantes girados 45° hasta que el lado del último supere √L (máximo 4 secciones) */
    var maxS = c.tipo === 'quemado1' ? 1 : c.tipo === 'quemadoH' ? 3 : 4,
      lim = Math.sqrt(L);
    while (secs.length < maxS && W < lim) {
      var Bt = 0.088 * Math.sqrt((W * ql * sA) / (dh * cR)),
        Bp = Math.max(0.15, Math.min(2 * W, Bt) - Ep),
        dist = W / 2 + Bp,
        k = secs.length + 1;
      W = Math.SQRT2 * (Bp + W / 2);
      secs.push({ n: k, dist: dist, B: Bp, W: W, ang: k % 2 === 0 ? PI / 4 - giro1 : giro1 });
    }
    secs.forEach(function (sc) {
      for (var m = 0; m < 4; m++) {
        var t = sc.ang + (PI / 2) * m;
        h.push({
          x: cx + sc.dist * Math.cos(t),
          y: cy + sc.dist * Math.sin(t),
          t: 'arranque',
          g: sc.n <= 2 ? 'Arranque' : 'Ayudas',
          sec: sc.n
        });
      }
    });
    var ult = secs[secs.length - 1];
    return {
      holes: h,
      B1: B1,
      B2: secs[1] ? secs[1].B : 0,
      secciones: secs.length,
      secs: secs,
      ult: ult,
      disp: s1 ? arranqueMod().elegir(na, c.disp) : null
    };
  }

  /* cuña en V: ángulo incluido ≥ 60°, fondos separados 0,2 m; una V de ayuda menor si L > 2 m y una tercera si L > 3,2 m.
   La boca de la V principal no puede pasar del ancho útil: avance limitado a ≈ 0,45–0,5 del ancho (Holmberg; López Jimeno). */
  function cunaV(d) {
    var L = +d.geom.L || 2.4,
      W = +d.geom.W || 3,
      H = +d.geom.H || 3,
      t30 = Math.tan(PI / 6),
      nV = L > 3.2 ? 3 : L > 2 ? 2 : 1,
      vs = [];
    for (var k = 0; k < nV; k++) {
      var Lk = k === 0 ? (nV === 1 ? L : L * 0.5) : k === nV - 1 ? L : L * 0.75,
        x = 0.1 + Lk * t30;
      vs.push({ L: Lk, x: x, ang: 30, B: k ? x - vs[k - 1].x : x });
    }
    vs.sort(function (a, b) {
      return a.x - b.x;
    });
    var util = W / 2 - 0.45,
      cabe = vs[vs.length - 1].x <= util,
      Lmax = Math.max(0.3, (util - 0.1) / t30);
    /* las V cuya boca no cabe se recortan al ancho útil: antes quedaban encima de los barrenos de tablas (barrenos duplicados) */
    if (!cabe) {
      var ok = vs.filter(function (v) {
        return v.x <= util;
      });
      if (!ok.length) ok = [{ L: Lmax, x: Math.max(0.15, util), ang: 30, B: Math.max(0.15, util) }];
      vs = ok.map(function (v, k) {
        return { L: v.L, x: v.x, ang: v.ang, B: k ? v.x - ok[k - 1].x : v.x };
      });
    }
    var hc = Math.min(1.6, Math.max(0.9, 0.35 * H)),
      filas = Math.max(2, Math.round(hc / 0.5) + 1);
    return { vs: vs, filas: filas, dy: hc / (filas - 1), cabe: cabe, Lmax: Lmax };
  }
  function lmaxPhi(phi) {
    var p = Math.min(0.25, phi);
    return 0.15 + 34.1 * p - 39.4 * p * p;
  }
  function phiNecesario(L) {
    for (var p = 0.02; p <= 0.43; p += 0.001) if (lmaxPhi(p) >= L) return p;
    return null;
  }
  /* comparador de cueles para la sección y profundidad del diseño */
  function variantesCuele(d, cat) {
    var g = d.geom,
      L = +g.L,
      out = [],
      dA = +d.corte.dAliv || 64,
      opc = [];
    [1, 2, 3, 4].forEach(function (n) {
      opc.push({ tipo: 'quemado2', n: n, dA: dA });
    });
    [102, 127, 152].forEach(function (D2) {
      if (D2 > dA + 5)
        [1, 2].forEach(function (n) {
          opc.push({ tipo: 'quemado2', n: n, dA: D2 });
        });
    });
    opc.forEach(function (o) {
      var dd = JSON.parse(JSON.stringify(d));
      dd.corte.tipo = o.tipo;
      dd.corte.nAliv = o.n;
      dd.corte.dAliv = o.dA;
      dd.corte.disp = d.corte.disp || 'auto';
      dd.corte.sep = null;
      dd.edicion = edicionMod().sinCorte(d.edicion);
      var r;
      try {
        r = disenar(dd, cat);
      } catch (e) {
        return;
      }
      var phi = (o.dA / 1000) * Math.sqrt(o.n),
        Lm = lmaxPhi(phi),
        nC = r.holes.filter(function (h) {
          return h.t === 'arranque';
        }).length;
      out.push({
        id: 'q' + o.n + 'x' + o.dA,
        tipo: 'quemado2',
        nAliv: o.n,
        dAliv: o.dA,
        nombre:
          'Quemado · ' +
          o.n +
          ' alivio' +
          (o.n > 1 ? 's' : '') +
          ' de ' +
          o.dA +
          ' mm' +
          (o.n > 1
            ? ', ' + arranqueMod().DISPOSICIONES[arranqueMod().elegir(o.n, dd.corte.disp)].nombre.toLowerCase()
            : ''),
        Lmax: Lm,
        avance: 0.95 * Math.min(L, Lm),
        viable: Lm >= L,
        nCuele: nC,
        nTotal: r.holes.length,
        mPerf: r.holes.reduce(function (s, h) {
          return s + (h.t === 'alivio' ? 0 : L);
        }, 0),
        mRima: o.n * L,
        costo: r.costo ? r.costo.total : null,
        fc: r.fc,
        nota:
          Lm >= L
            ? 'Avance completo con margen de ' + Math.round((Lm / L - 1) * 100) + ' %.'
            : 'Profundidad mayor que la capacidad del cuele: avance esperado ' + (0.95 * Lm).toFixed(2) + ' m.'
      });
    });
    var V = cunaV(d),
      dv = JSON.parse(JSON.stringify(d));
    dv.corte.tipo = 'cuna';
    dv.edicion = edicionMod().sinCorte(d.edicion);
    var rv = disenar(dv, cat);
    out.push({
      id: 'cuna',
      tipo: 'cuna',
      nAliv: 0,
      dAliv: dA,
      nombre: 'Cuña en V' + (V.vs.length > 1 ? ' (' + V.vs.length + ' V)' : ''),
      Lmax: V.Lmax,
      avance: 0.9 * Math.min(L, V.Lmax),
      viable: V.cabe,
      nCuele: rv.holes.filter(function (h) {
        return h.t === 'arranque';
      }).length,
      nTotal: rv.holes.length,
      mPerf: rv.holes.reduce(function (s, h) {
        return s + (h.t === 'alivio' ? 0 : h.inc ? L / Math.cos(PI / 6) : L);
      }, 0),
      mRima: 0,
      costo: rv.costo ? rv.costo.total : null,
      fc: rv.fc,
      nota: V.cabe
        ? 'Sin alivios; barrenos inclinados a 60°. Exige buen marcado del ángulo.'
        : 'La boca de la V no cabe en ' + g.W + ' m de ancho: profundidad máxima ≈ ' + V.Lmax.toFixed(2) + ' m.'
    });
    var Lab = 0.4 * g.W;
    out.push({
      id: 'abanico',
      tipo: null,
      nAliv: 0,
      dAliv: dA,
      nombre: 'Abanico (corte en abanico)',
      Lmax: Lab,
      avance: 0.85 * Math.min(L, Lab),
      viable: Lab >= L,
      nCuele: null,
      nTotal: null,
      mPerf: null,
      mRima: 0,
      costo: null,
      fc: null,
      nota: 'Referencia: avance ≈ 0,4 del ancho y fragmentación más gruesa; útil en frentes anchos sin escariador.'
    });
    var phiN = phiNecesario(L);
    var pr = +(d.costos || {}).rima || 6;
    out.forEach(function (o) {
      var adj = o.dAliv !== dA ? pr * o.mRima * (Math.pow(o.dAliv / dA, 2) - 1) : 0;
      if (o.dAliv !== dA && o.tipo === 'quemado2')
        o.nota += ' Requiere escariador de ' + o.dAliv + ' mm (rimado más caro).';
      o.costoAj = o.costo != null ? o.costo + adj : null;
      o.puntaje = (o.viable ? 0 : 1e6) + (o.costoAj != null ? o.costoAj : 9e5);
    });
    var orden = out
      .filter(function (o) {
        return o.nTotal != null;
      })
      .sort(function (a, b) {
        return a.puntaje - b.puntaje;
      });
    return {
      lista: out,
      mejor: orden[0],
      phiNec: phiN,
      dNec1: phiN ? phiN * 1000 : null,
      dNec2: phiN ? (phiN / Math.SQRT2) * 1000 : null,
      dNec4: phiN ? (phiN / 2) * 1000 : null
    };
  }
  /* revisión contra la literatura: diseño y, si se ingresan, los datos del estándar del usuario */
  function revisionLit(R, d) {
    var g = d.geom,
      A = R.A,
      kr = R.kr,
      ex = R.prod,
      rws = (ex.rws || 100) / 100,
      rmr = +d.roca.rmr || 50,
      ref = d.ref || {},
      rows = [];
    /* dt y c varían de forma continua con el RMR (sin saltos en los límites de clase): friable RMR ≤ 20 → 0,7 m y 1,0; tenaz RMR ≥ 80 → 0,5 m y 2,0 */
    var tR = clamp((rmr - 20) / 60, 0, 1),
      cl = {
        n: rmr >= 60 ? 'tenaz' : rmr >= 40 ? 'intermedia' : 'friable',
        dp: Math.round((0.7 - 0.2 * tR) * 100) / 100,
        c: Math.round((1 + tR) * 100) / 100
      };
    var Pt = R.perim + g.W,
      NlitC = Math.round(Pt / cl.dp + cl.c * A),
      Nlit = NlitC + R.nAl,
      qLit = ((14 / A + 0.8) * kr * kr) / 0.84,
      av = R.av,
      refAv = +ref.av > 0 ? +ref.av : av,
      vol = A * refAv;
    function est(v, lo, hi) {
      return v == null || !isFinite(v)
        ? null
        : v >= lo && v <= hi
          ? 'ok'
          : v >= lo * 0.85 && v <= hi * 1.15
            ? 'aviso'
            : 'revisar';
    }
    var Lm = R.Lmax;
    rows.push({
      k: 'cuele',
      n: 'Capacidad del cuele (Holmberg)',
      dis: R.corte && R.corte.cuna ? R.corte.cuna.Lmax : Lm,
      ref: null,
      u: 'm',
      rango: '≥ ' + g.L.toFixed(2) + ' m de perforación',
      lo: g.L,
      hi: 99,
      fuente: 'Holmberg (1982): L = 0,15 + 34,1·Ø − 39,4·Ø²'
    });
    rows.push({
      k: 'fc',
      n: 'Factor de carga (equivalente ANFO)',
      dis: R.fc * rws,
      ref: +ref.kg > 0 ? (+ref.kg * (+ref.rws > 0 ? +ref.rws / 100 : rws)) / vol : null,
      u: 'kg/m³',
      rango: (qLit * 0.75).toFixed(2) + ' – ' + (qLit * 1.35).toFixed(2),
      lo: qLit * 0.75,
      hi: qLit * 1.35,
      fuente: 'Langefors y Kihlström: q = 14/A + 0,8 (dinamita LFB) × Kr², pasado a ANFO con s = 0,84'
    });
    /* referencia independiente del diseño (antes se comparaba el diseño consigo mismo): N = P/dt + c·S, con dt y c según la dureza
     (tenaz 0,5 m y 2,0 · intermedia 0,6 m y 1,5 · friable 0,7 m y 1,0); los alivios se suman aparte */
    rows.push({
      k: 'n',
      n: 'Número de barrenos (con ' + R.nAl + ' alivios)',
      dis: R.holes.length,
      ref: +ref.n > 0 ? +ref.n : null,
      u: 'u',
      rango: Math.round(Nlit * 0.75) + ' – ' + Math.round(Nlit * 1.25),
      lo: Nlit * 0.75,
      hi: Nlit * 1.25,
      fuente:
        'N = P/dt + c·S (roca ' +
        cl.n +
        ': dt ' +
        String(cl.dp).replace('.', ',') +
        ' m, c ' +
        String(cl.c).replace('.', ',') +
        ') = ' +
        NlitC +
        ' cargados + ' +
        R.nAl +
        ' alivios (± 25 %)'
    });
    var mDis =
        R.holes.reduce(function (s, h) {
          return s + (h.t === 'alivio' ? 0 : g.L);
        }, 0) /
        (A * g.L),
      mLit = NlitC / A;
    rows.push({
      k: 'pe',
      n: 'Perforación específica (cargados)',
      dis: mDis,
      ref: +ref.n > 0 ? (Math.max(0, +ref.n - R.nAl) * g.L) / (A * g.L) : null,
      u: 'm/m³',
      rango: (mLit * 0.75).toFixed(2) + ' – ' + (mLit * 1.25).toFixed(2),
      lo: mLit * 0.75,
      hi: mLit * 1.25,
      fuente: 'Misma referencia N = P/dt + c·S por metro cúbico (± 25 %)'
    });
    rows.push({
      k: 'B',
      n: 'Burden de destrozo / sugerido',
      dis: d.malla.B / R.Bsug,
      ref: null,
      u: '×',
      rango: '0,8 – 1,2',
      lo: 0.8,
      hi: 1.2,
      fuente: 'Holmberg para túneles con base Langefors'
    });
    rows.push({
      k: 'EB',
      n: 'Relación espaciamiento / burden',
      dis: d.malla.E / d.malla.B,
      ref: null,
      u: '',
      rango: '1,0 – 1,3',
      lo: 1.0,
      hi: 1.3,
      fuente: 'Holmberg: S/B 1,1–1,25 en ayudas; 1,0 en zapateras'
    });
    var dm = d.malla.d / 1000;
    rows.push({
      k: 'cont',
      n: 'Espaciamiento de contorno',
      dis: 15,
      ref: +ref.espC > 0 ? +ref.espC / dm : null,
      u: '× Ø',
      rango: '12 – 16 Ø (voladura controlada)',
      lo: 12,
      hi: 16,
      fuente: 'Persson, Holmberg y Lundborg: E = 15–16 Ø, B = 1,25·E'
    });
    rows.push({
      k: 'taco',
      n: 'Taco',
      dis: d.malla.taco / dm,
      ref: null,
      u: '× Ø',
      rango: '10 – 20 Ø',
      lo: 10,
      hi: 20,
      fuente: 'Práctica general de túneles'
    });
    rows.push({
      k: 'av',
      n: 'Avance por disparo',
      dis: av,
      ref: +ref.av > 0 ? +ref.av : null,
      u: 'm',
      rango: '≥ 0,9 de la perforación',
      lo: 0.9 * g.L,
      hi: g.L,
      fuente: 'Eficiencia esperada 90–95 % con cuele bien dimensionado'
    });
    rows.forEach(function (r) {
      r.eDis = est(r.dis, r.lo, r.hi);
      r.eRef = r.ref == null ? null : est(r.ref, r.lo, r.hi);
    });
    return { rows: rows, Nlit: Nlit, qLit: qLit, clase: cl };
  }

  /* KPIs de un disparo real contra la sección de diseño */
  function kpiDisparo(x, geom) {
    var perf = +x.perf || 0,
      av = +x.avance || 0,
      A = area(geom),
      qa = x.qa || {},
      aR = +qa.anchoR > 0 ? +qa.anchoR : 0,
      hR = +qa.altoR > 0 ? +qa.altoR : 0,
      Ar = aR && hR ? area({ forma: geom.forma, W: aR, H: hR }) : null,
      vol = A * av,
      tal = +x.tal || 0;
    var ob = x.obCMS != null && x.obCMS !== '' ? +x.obCMS : null,
      ub = x.ubCMS != null && x.ubCMS !== '' ? +x.ubCMS : null,
      vc = +x.volCMS > 0 ? +x.volCMS : null,
      volEsp = av ? A * av * (1 + (ob || 0) / 100 - (ub || 0) / 100) : null;
    return {
      volRatio: vc && volEsp && ob != null ? vc / volEsp : null,
      sub: ub != null ? ub : x.perfil && x.perfil.subPct != null ? +x.perfil.subPct : null,
      fecha: x.fecha,
      eff: perf ? (av / perf) * 100 : null,
      sobre:
        ob != null
          ? ob
          : x.perfil && x.perfil.sobrePct != null
            ? +x.perfil.sobrePct
            : Ar != null
              ? ((Ar - A) / A) * 100
              : null,
      kgm3: vol && +x.kg ? +x.kg / vol : null,
      kgm: av && +x.kg ? +x.kg / av : null,
      mpm3: vol && tal && perf ? (tal * perf) / vol : null,
      fall: x.fall != null && x.fall !== '' ? +x.fall : x.qa && x.qa.fall != null ? +x.qa.fall : null,
      hcf: x.hcf != null && x.hcf !== '' ? +x.hcf : null,
      acu: x.acu != null && x.acu !== '' ? +x.acu : null,
      culote: x.culote != null && x.culote !== '' ? +x.culote : null
    };
  }
  var KPIS = [
    ['eff', 'Eficiencia de avance', '%', 1],
    ['sobre', 'Sobreexcavación', '%', -1],
    ['sub', 'Subexcavación', '%', -1],
    ['kgm3', 'Factor de carga real', 'kg/m³', 0],
    ['kgm', 'Explosivo por metro de avance', 'kg/m', -1],
    ['mpm3', 'Perforación específica real', 'm/m³', -1],
    ['culote', 'Culote (taco sin romper)', 'm', -1],
    ['fall', 'Tiros fallados', 'u', -1],
    ['hcf', 'Medias cañas visibles (HCF)', '%', 1],
    ['acu', 'Tiempo de acuñadura', 'min', -1]
  ];
  function kpiResumen(list, geom) {
    var ks = list
        .slice()
        .sort(function (a, b) {
          return String(a.fecha).localeCompare(String(b.fecha));
        })
        .map(function (x) {
          return kpiDisparo(x, typeof geom === 'function' ? geom(x) : geom);
        }),
      nB = Math.min(5, Math.ceil(ks.length / 2));
    function media(arr, k) {
      var v = arr
        .map(function (o) {
          return o[k];
        })
        .filter(function (v) {
          return v != null && isFinite(v);
        });
      return v.length
        ? {
            m:
              v.reduce(function (a, b) {
                return a + b;
              }, 0) / v.length,
            n: v.length
          }
        : null;
    }
    return {
      n: ks.length,
      serie: ks,
      filas: KPIS.map(function (k) {
        var b = media(ks.slice(0, nB), k[0]),
          r = media(ks.slice(-nB), k[0]),
          t = media(ks, k[0]),
          mej = null;
        if (b && r && ks.length >= 4 && k[3] !== 0) {
          var dv = (r.m - b.m) * k[3];
          mej = Math.abs(r.m - b.m) < 1e-9 ? 0 : dv > 0 ? 1 : -1;
        }
        return { k: k[0], n: k[1], u: k[2], base: b, rec: r, tot: t, mejora: mej };
      })
    };
  }
  /* registro de fórmulas: fuente, estado de verificación y rango de validez.
   V = verificado en al menos una fuente; VP = verificado en parte (ejemplo o aspecto cualitativo); NV = forma canónica sin verificar contra el texto primario */
  var REFS = {
    lmax: {
      n: 'Avance máximo por alivio',
      f: 'L = 0,15 + 34,1·Ø − 39,4·Ø²',
      src: 'Holmberg (1982), vía López Jimeno',
      est: 'NV',
      rango: 'Ø equivalente 50–250 mm, desviación ≤ 2 %'
    },
    phieq: {
      n: 'Alivio equivalente',
      f: 'Ø = Ø₀·√n',
      src: 'Holmberg; Zare y Bruland (2006)',
      est: 'NV',
      rango: 'Alivios agrupados'
    },
    x95: {
      n: 'Avance esperado',
      f: 'X = 0,95·L',
      src: 'López Jimeno (apuntes)',
      est: 'VP',
      rango: 'Cuele paralelo bien perforado'
    },
    b1: {
      n: 'Primera sección del cuele',
      f: 'a = 1,5·Ø',
      src: 'Holmberg; OCW Unican',
      est: 'V',
      rango: 'Perforación precisa'
    },
    q1: {
      n: 'Carga mínima del arranque',
      f: 'q₁ = 55·d·(a/Ø)^1,5·(a − Ø/2)·(c/0,4)/s',
      src: 'Holmberg (1982); Persson, Holmberg y Lee',
      est: 'V',
      rango: 'a ≤ 2·Ø; s = RWS/100'
    },
    bsec: {
      n: 'Secciones siguientes del cuele',
      f: 'B = 0,088·√(W·q·s / (d·c)) − error; B ≤ 2·W',
      src: 'Holmberg; ejemplo EHU',
      est: 'VP',
      rango: 'Ángulo de apertura < 1,6 rad'
    },
    stop: {
      n: 'Fin de los cuadrantes',
      f: 'lado del último cuadrante ≥ √L',
      src: 'Holmberg',
      est: 'NV',
      rango: 'Máximo 4 secciones'
    },
    lang: {
      n: 'Burden por zona',
      f: 'B = 0,9·√(q·s / (c̄·f·S/B)) − (0,05 + 0,03·L)',
      src: 'Langefors y Kihlström; Holmberg',
      est: 'V',
      rango: 'Tabla f–S/B por zona'
    },
    cbar: {
      n: 'Constante de roca corregida',
      f: 'c̄ = c + 0,05 (B ≥ 1,4 m) · c + 0,07/B (B < 1,4 m)',
      src: 'Langefors y Kihlström',
      est: 'V',
      rango: 'c típico 0,2–0,6 kg/m³'
    },
    fsb: {
      n: 'Factores f y S/B',
      f: 'Zapateras 1,45/1 · destroza arriba 1,45/1,25 · abajo 1,20/1,25 o 1,75 · contorno 1,20/1,25',
      src: 'Holmberg; López Jimeno; INL/CSM',
      est: 'V',
      rango: 'S/B de destroza abajo en conflicto entre fuentes'
    },
    rec: {
      n: 'Recorte del contorno',
      f: 'E = 15–16·d · E/V = 0,8 · q = 90·d² kg/m',
      src: 'Persson, Holmberg y Lundborg; Ramulu',
      est: 'V',
      rango: 'Diámetro 25–48 mm'
    },
    ev: {
      n: 'Relación E/V del contorno',
      f: '0,6 ≤ E/V ≤ 1,0',
      src: 'TUST 2023 (aprendizaje automático); USBR',
      est: 'V',
      rango: 'Túneles y galerías'
    },
    q14: {
      n: 'Carga específica de referencia',
      f: 'q = (14/A + 0,8)·Kr² (LFB) → ANFO ÷ 0,84',
      src: 'Langefors y Kihlström vía Ramulu',
      est: 'VP',
      rango: 'Secciones 5–40 m²; base explosiva sin confirmar'
    },
    qcu: {
      n: 'Carga específica del cuele',
      f: '7–10 kg/m³ o más',
      src: 'Ramulu (InTech)',
      est: 'V',
      rango: 'Cueles paralelos'
    },
    base: {
      n: 'Base energética',
      f: 's = RWS / 100 respecto del ANFO',
      src: 'Holmberg; López Jimeno',
      est: 'NV',
      rango: 'Conversión LFB ↔ ANFO (0,84) sin verificar'
    },
    ppv: {
      n: 'Ley de vibración',
      f: 'PPV = K·(D/√Q)^−β',
      src: 'Práctica estándar; SME 2013',
      est: 'V',
      rango: 'Solo dentro del rango de distancia escalada medido'
    },
    hp: {
      n: 'Daño en el contorno (campo cercano)',
      f: 'Holmberg–Persson',
      src: 'Holmberg y Persson (1979); NIOSH modificado',
      est: 'NV',
      rango: 'Indicador relativo hasta calibrar; error matemático señalado por Hustrulid y Lu (2002)'
    },
    ppvc: {
      n: 'Velocidad crítica',
      f: 'PPVc = σt·Vp / E; sobreexcavación ≈ 2–3,5 × PPVc (se usa 3)',
      src: 'Persson; Singh',
      est: 'NV',
      rango: 'Usar propiedades del macizo'
    },
    kuz: {
      n: 'Fragmentación',
      f: 'Kuz-Ram (Cunningham)',
      src: 'Cunningham (1987, 2005)',
      est: 'NV',
      rango: 'Calibrado en bancos: no aplica bien a frentes de desarrollo'
    }
  };
  function formulasUsadas(R, d) {
    var g = d.geom,
      dmm = +d.malla.d,
      phi = R.phiEq,
      out = [];
    function add(id, ok, val) {
      var r = REFS[id];
      out.push({ id: id, n: r.n, f: r.f, src: r.src, est: r.est, rango: r.rango, ok: ok, val: val || '' });
    }
    var cu = d.corte.tipo !== 'cuna';
    if (cu) {
      add('phieq', null, Math.round(phi * 1000) + ' mm');
      add('lmax', phi >= 0.05 && phi <= 0.25, 'Ø ' + Math.round(phi * 1000) + ' mm → ' + R.Lmax.toFixed(2) + ' m');
      add('b1', null);
      if (R.q1) add('q1', R.q >= R.q1, 'q ' + R.q.toFixed(2) + ' / q₁ ' + R.q1.toFixed(2) + ' kg/m');
      add('bsec', null);
      add('stop', null);
    }
    add('x95', R.Lmax >= g.L, (0.95 * Math.min(g.L, R.Lmax)).toFixed(2) + ' m');
    add('lang', null, 'B sugerido ' + R.Bsug.toFixed(2) + ' m');
    add('cbar', R.c >= 0.2 && R.c <= 0.6, 'c ' + R.c.toFixed(2) + ' → c̄ ' + R.cbar.toFixed(2));
    add('fsb', null, 'S/B abajo ' + (+d.malla.sbAbajo || 1.25));
    add('rec', dmm >= 25 && dmm <= 48, 'd ' + dmm + ' mm');
    if (R.contorno && R.contorno.EV)
      add('ev', R.contorno.EV >= 0.6 && R.contorno.EV <= 1.0, 'E/V ' + R.contorno.EV.toFixed(2));
    add('q14', R.A >= 5 && R.A <= 40, 'A ' + R.A.toFixed(1) + ' m²');
    if (R.qCuele != null) add('qcu', R.qCuele >= 7, R.qCuele.toFixed(1) + ' kg/m³');
    add('base', null, (R.prod.nombre || '') + ' · RWS ' + (R.prod.rws || 100));
    add('ppv', null);
    add('hp', null);
    if (R.ppvc) add('ppvc', null, Math.round(R.ppvc.ppvc) + ' mm/s');
    add('kuz', false, 'frente de desarrollo');
    return out;
  }

  /* revisión de la malla cuando el usuario agregó, movió o retiró taladros */
  function alertasEdicion(R, d, chk) {
    if (!R.edicion) return;
    var EDI = edicionMod(),
      g = R.d.geom,
      ml = R.d.malla;
    if (R.edicion.sinLugar)
      chk(
        false,
        true,
        R.edicion.sinLugar +
          (R.edicion.sinLugar > 1 ? ' cambios hechos a mano ya no coinciden' : ' cambio hecho a mano ya no coincide') +
          ' con la malla, porque cambió la sección, la roca o el arranque.',
        'Repasa el esquema en Editar taladros, o vuelve a la malla calculada.',
        'edicion'
      );
    var pares = EDI.seTocan(R.holes, ml.d, +d.corte.dAliv);
    if (pares.length)
      chk(
        false,
        false,
        pares
          .slice(0, 3)
          .map(function (p) {
            return p[0].id + ' y ' + p[1].id;
          })
          .join(', ') +
          ': menos de 5 cm de roca entre taladros.' +
          (pares.length > 3 ? ' Hay ' + (pares.length - 3) + ' parejas más.' : ''),
        'Sepáralos: al perforar se cruzan o se iguala la detonación por simpatía.',
        'edicion'
      );
    var hueco = EDI.mayorHueco(R.holes, g, function (x, y) {
        return dentro(g, x, y, 0.1);
      }),
      limite = 0.85 * Math.max(ml.B, ml.E);
    if (hueco.d > limite)
      chk(
        false,
        true,
        'Queda roca a ' +
          r2(hueco.d) +
          ' m del taladro más cercano (x ' +
          r2(hueco.x) +
          ', y ' +
          r2(hueco.y) +
          ' m), con burden de ' +
          r2(ml.B) +
          ' m.',
        'Agrega un taladro en esa zona o acerca los vecinos.',
        'edicion'
      );
    if (!R.corte.cuna && !R.nAl)
      chk(false, false, 'El arranque quemado quedó sin taladros de alivio.', 'Agrega al menos un escariado.', 'corte');
  }

  /* ---------- diseño completo ---------- */
  function num(v, def, a, b) {
    v = +v;
    return clamp(isFinite(v) && v !== 0 ? v : def, a, b);
  }
  function disenar(d, cat) {
    d = JSON.parse(JSON.stringify(d));
    var df0 = defaults();
    ['malla', 'geom', 'exp', 'tiempos'].forEach(function (k) {
      d[k] = d[k] || {};
      Object.keys(df0[k]).forEach(function (j) {
        if (d[k][j] === undefined) d[k][j] = df0[k][j];
      });
    });
    d.doc = d.doc || df0.doc;
    var g = d.geom,
      ml = d.malla,
      ro = d.roca,
      ex = prod(d.exp.id, cat);
    if (+d.exp.rho > 0 && Math.abs(+d.exp.rho - ex.rho) > 1e-6)
      ex = Object.assign({}, ex, { rho: clamp(+d.exp.rho, 0.5, 1.6), rhoCat: ex.rho });
    g.W = num(g.W, 3, 1, 20);
    g.H = num(g.H, 3, 1, 20);
    g.L = num(g.L, 2.4, 0.3, 8);
    g.eff = num(g.eff, 90, 10, 100);
    ml.d = num(ml.d, 38, 20, 200);
    ml.B = num(ml.B, 0.8, 0.2, 5);
    ml.E = num(ml.E, 0.9, 0.2, 6);
    ml.acopl = num(ml.acopl, 0.9, 0.3, 1);
    var A = area(g),
      av = (g.L * g.eff) / 100,
      vol = A * av,
      ton = vol * ro.dens,
      kr = kRoca(ro),
      dm = ml.d / 1000;
    /* tope físico: un cartucho atacado se expande ~12 % en diámetro; no puede llenar un barreno mucho mayor.
     Validado con casos publicados: Ø45 mm con cartucho de 1¼" carga ≈ 1,0–1,1 kg/m, no 1,5. */
    if (ex.pres === 'granel') ml.acopl = 1; /* a granel (neumático o bombeado) llena el barreno */
    var acoplPide = ml.acopl,
      acoplMax = ex.cart ? Math.min(1, ((ex.cart[0] * 25.4) / ml.d) * 1.12) : 1;
    if (ml.acopl > acoplMax) {
      ml.acoplPide = acoplPide;
      ml.acopl = Math.round(acoplMax * 100) / 100;
    }
    var q = cargaLineal(ml.d, ml.acopl, ex.rho);
    // burden sugerido (Langefors simplificado, corregido por roca)
    var s = ex.rws / 100,
      f = 1.45,
      EB = ml.auto !== false ? 1.15 : ml.E / ml.B || 1.25,
      G0 = GEOf(),
      CR = G0
        ? G0.cRoca({ modo: ro.cModo, c: ro.c, q: ro.q, ucs: ro.ucs, kr: kr })
        : { modo: 'auto', c: 0.4 * kr * kr, cbar: 0.4 * kr * kr + 0.05, txt: '' },
      cU = CR.modo !== 'auto' ? 1 : null,
      c = CR.c,
      cbar = CR.cbar;
    var cB = function (B) {
        return c + (B >= 1.4 ? 0.05 : 0.07 / Math.max(0.3, B));
      },
      Bmax = 0.9 * Math.sqrt((q * s) / ((c + 0.05) * f * EB));
    for (var itc = 0; itc < 4; itc++) {
      cbar = cB(Bmax);
      Bmax = 0.9 * Math.sqrt((q * s) / (cbar * f * EB));
    }
    var errP = 0.05 + 0.03 * g.L,
      Bsug = Math.max(0.3, Bmax - errP);
    /* malla automática: B = burden práctico de Langefors–Holmberg (redondeado hacia abajo a 5 cm) y E = 1,15·B.
     Así la cantidad de barrenos sigue a la roca: peor calidad → c menor → burden mayor → menos barrenos. */
    if (ml.auto !== false) {
      ml.B = Math.max(0.3, Math.floor(Bsug * 20 + 1e-6) / 20);
      ml.E = Math.max(0.3, Math.round(ml.B * 1.15 * 20) / 20);
      ml.auto = true;
    }
    /* burden por zona (Holmberg): f y S/B de la tabla; destroza hacia abajo configurable (1,25 López Jimeno / 1,75 INL) */
    var zonasH = [
      ['Zapateras', 1.45, 1],
      ['Destroza hacia arriba / horizontal', 1.45, 1.25],
      ['Destroza hacia abajo', 1.2, +ml.sbAbajo || 1.25],
      ['Contorno sin recorte', 1.2, 1.25]
    ].map(function (z) {
      var Bz = 0.9 * Math.sqrt((q * s) / ((c + 0.05) * z[1] * z[2]));
      for (var k = 0; k < 4; k++) Bz = 0.9 * Math.sqrt((q * s) / (cB(Bz) * z[1] * z[2]));
      var Bp = Math.max(0.25, Bz - errP);
      return { zona: z[0], f: z[1], sb: z[2], Bmax: Bz, B: Bp, E: Bp * z[2], cbar: cB(Bz) };
    });
    var cy =
        d.corte.y == null
          ? clamp(
              Math.min(Math.max(1.2, g.H * 0.3), g.H - g.W / 2 + 0.2),
              Math.min(1.0, g.H * 0.4),
              Math.max(0.6, g.H - 0.8)
            )
          : d.corte.y,
      cx = d.corte.dx || 0;
    /* cuña: la fila inferior de la V queda al menos a medio burden sobre las zapateras (antes chocaban y se perdían zapateras) */
    if (d.corte.tipo === 'cuna' && d.corte.y == null) {
      var Vq = cunaV(d);
      cy = Math.min(Math.max(cy, 0.15 + 0.5 * ml.B + 0.05 + (Vq.dy * (Vq.filas - 1)) / 2), Math.max(cy, g.H - 0.8));
    }
    var C = generarCorte(d, cx, cy, { q: q, s: s, c: c }),
      holes = C.holes.slice();
    // contorno y zapateras
    var preC = ml.contTipo === 'precorte',
      espC = Math.max(0.25, Math.floor((preC ? 10 : 15) * dm * 20 + 1e-6) / 20);
    var margen = 0.15,
      evC = Math.min(1.0, Math.max(0.6, +ml.evCont || 0.8)),
      Bc = Math.min(ml.B, espC / evC);
    contorno(g, espC, margen).forEach(function (p) {
      holes.push({
        x: p.x,
        y: p.y,
        t: 'contorno',
        g: p.z === 'tabla' ? 'Tablas' : p.z === 'hombro' ? 'Hombros' : 'Corona'
      });
    });
    var Ef = ml.auto ? ml.E : Math.max(0.2, r5(ml.E)),
      Bf = ml.auto ? ml.B : Math.max(0.2, r5(ml.B)),
      Rz = repartir(g.W - 2 * margen, Ef);
    if (Rz.n < 1) Rz = { n: 1, s: g.W - 2 * margen, off: 0 };
    for (var i = 0; i <= Rz.n; i++)
      holes.push({ x: -(g.W / 2 - margen) + Rz.off + Rz.s * i, y: 0.15, t: 'zapatera', g: 'Zapateras' });
    var guias = { zap: { y: 0.15, n: Rz.n + 1, s: Rz.s }, filas: [], cont: { s: espC }, eje: 0 };
    // destrozo: malla ordenada. Columnas alineadas con las zapateras (cada E) y filas cada B desde el piso;
    // fuera del cuadrante final del cuele y a un burden de contorno del perímetro. Después se cubren huecos sueltos.
    var mInt0 = margen + 0.85 * Bc,
      dMin0 = Math.max(0.25, 0.4 * Math.min(ml.B, ml.E)),
      perim0 = holes.filter(function (h) {
        return h.t === 'contorno' || h.t === 'zapatera';
      });
    /* ayudas exteriores del cuele (sección 3 en adelante) que caen sobre el contorno o las zapateras se quitan aquí, antes de definir la zona del cuele y la destroza */
    holes = holes.filter(function (h) {
      return !(
        h.t === 'arranque' &&
        h.sec >= 3 &&
        (h.y < 0.15 + (C.disp ? dMin0 : 0.55 * ml.B) ||
          !dentro(g, h.x, Math.max(h.y, mInt0), mInt0 * 0.7) ||
          perim0.some(function (o) {
            return Math.hypot(o.x - h.x, o.y - h.y) < dMin0;
          }))
      );
    });
    /* con la disposición elegida, una sección exterior que perdió dos o más barrenos se quita entera: ahí rompe mejor la malla de destroza */
    if (C.disp)
      C.secs.forEach(function (sc) {
        var deSeccion = holes.filter(function (h) {
          return h.t === 'arranque' && h.sec === sc.n;
        });
        if (sc.n >= 3 && deSeccion.length < 3)
          holes = holes.filter(function (h) {
            return deSeccion.indexOf(h) < 0;
          });
      });
    var aMax = C.holes.reduce(function (mx, h) {
        return Math.max(mx, Math.hypot(h.x - cx, h.y - cy));
      }, 0),
      mInt = margen + 0.85 * Bc,
      U = null;
    (C.secs || []).forEach(function (sc) {
      if (
        holes.filter(function (h) {
          return h.t === 'arranque' && h.sec === sc.n;
        }).length >= 1
      )
        U = sc;
    });
    function enCuele(x, y, ef) {
      if (C.cuna) {
        var Vx = C.cuna.vs[C.cuna.vs.length - 1].x;
        return (
          Math.abs(x - cx) <= Vx + ml.B * 0.5 && Math.abs(y - cy) <= (C.cuna.dy * (C.cuna.filas - 1)) / 2 + ml.B * 0.6
        );
      }
      if (!U) return Math.hypot(x - cx, y - cy) < aMax + ml.B * 0.5;
      var dx = Math.abs(x - cx),
        dy = Math.abs(y - cy),
        e = ml.B * (ef == null ? 0.55 : ef);
      return U.ang === 0 ? dx + dy <= U.dist + e * Math.SQRT2 : Math.max(dx, dy) <= U.dist / Math.SQRT2 + e;
    }
    /* núcleo del cuele (secciones 1 y 2): la destroza se presupuesta sobre el área fuera del núcleo y las ayudas exteriores (sección 3+) cuentan dentro de ese presupuesto */
    var U2 = C.cuna ? null : (C.secs || [])[Math.min(1, (C.secs || []).length - 1)] || null,
      nExt = holes.filter(function (h) {
        return h.t === 'arranque' && h.sec >= 3;
      }).length;
    function enNucleo(x, y) {
      if (C.cuna || !U2) return enCuele(x, y);
      var dx = Math.abs(x - cx),
        dy = Math.abs(y - cy),
        e = ml.B * 0.55;
      return U2.ang === 0 ? dx + dy <= U2.dist + e * Math.SQRT2 : Math.max(dx, dy) <= U2.dist / Math.SQRT2 + e;
    }
    function libre(x, y, f) {
      return !holes.some(function (h) {
        return Math.hypot(h.x - x, h.y - y) < f;
      });
    }
    /* destroza: la cantidad sale del área libre entre el cuele y el contorno dividida por B·E (un barreno por B·E);
     se ubican uno a uno en el punto más alejado de los barrenos ya puestos. Así la cantidad depende solo de B, E y de la sección:
     roca peor → B y E mayores → menos barrenos, sin saltos por el redondeo de filas y columnas. */
    /* ayudas de contorno: cada barreno de contorno necesita una cara libre a no más de V = E_contorno/0,6 (recorte E/V ≥ 0,6).
     Si ningún barreno interior queda a esa distancia (pasa con los cueles de una sección, quemado de 1 sección y en línea, en secciones medianas; los cueles con secciones ya amplían la abertura), se pone una ayuda
     a V = E_contorno/evC hacia el cuele. Depende solo de la geometría y del burden de contorno, y cuenta dentro del presupuesto de destroza. */
    function ayudasContorno() {
      if (!(d.corte.tipo === 'quemado1' || d.corte.tipo === 'linea')) return;
      (function () {
        var Vlim = espC / 0.6,
          Vt = espC / evC,
          r0 = 0.25,
          cn = holes.filter(function (h) {
            return h.t === 'contorno';
          }),
          hecho = [],
          ayu = [];
        /* V de cada barreno de contorno: hasta la abertura del cuele (radio fijo r0 desde su centro) o hasta una ayuda ya puesta. No depende de la roca. */
        function vIn(h) {
          return ayu
            .concat(
              holes.filter(function (o) {
                return o.t === 'destrozo';
              })
            )
            .reduce(
              function (m, o) {
                return Math.min(m, Math.hypot(o.x - h.x, o.y - h.y));
              },
              Math.hypot(h.x - cx, h.y - cy) - r0
            );
        }
        /* la ayuda va a V_t del barreno hacia el cuele; si queda a menos de V_t/2 de otro barreno se gira hasta ±40° (distancia fija, no depende de la roca) */
        function poner(w) {
          var a0 = Math.atan2(cy - w.y, cx - w.x),
            sg = w.x >= cx ? 1 : -1,
            px = null,
            py = null,
            rL = 0.5 * Vt;
          [0, 10, -10, 20, -20, 30, -30, 40, -40].some(function (gd) {
            var an = a0 + (sg * gd * Math.PI) / 180,
              qx = w.x + Math.cos(an) * Vt,
              qy = w.y + Math.sin(an) * Vt;
            if (qy < 0.15 + 0.55 * Bc || !dentro(g, qx, qy, margen + 0.3) || !libre(qx, qy, rL)) return false;
            px = qx;
            py = qy;
            return true;
          });
          if (px == null) return;
          var a = { x: px, y: py, t: 'destrozo', g: 'Destrozo', r: Math.hypot(px - cx, py - cy), ayu: rL };
          holes.push(a);
          ayu.push(a);
          nHelp++;
        }
        for (var it = 0; it < cn.length; it++) {
          var w = null,
            wv = Vlim + 1e-9;
          cn.forEach(function (h) {
            if (hecho.indexOf(h) >= 0) return;
            var v = vIn(h);
            if (v > wv + 1e-6 || (w && Math.abs(v - wv) <= 1e-6 && h.x > w.x)) {
              wv = v;
              w = h;
            }
          });
          if (!w) break;
          hecho.push(w);
          /* simétrico: el barreno espejo del contorno recibe su ayuda en el mismo paso */
          var m = cn.filter(function (h) {
            return hecho.indexOf(h) < 0 && Math.abs(h.y - w.y) < 0.02 && Math.abs(h.x - cx + (w.x - cx)) < 0.02;
          })[0];
          poner(w);
          if (m && vIn(m) > Vlim) {
            hecho.push(m);
            poner(m);
          }
        }
      })();
    }
    var nHelp = 0;
    /* destroza en malla ordenada (estándar de campo): filas horizontales cada B desde las zapateras y, en cada fila, barrenos
     equidistantes a E en todo el ancho útil (a un burden de contorno de los hastiales y la corona). B y E van en múltiplos de 5 cm;
     si el ancho no se reparte parejo, el espaciamiento de esa fila queda en centímetro entero. Se omiten los puntos de la zona del
     cuele y los que caen sobre otro barreno. Las filas son las líneas de ayuda para marcar el frente. */
    function anchoFila(y) {
      var r = g.W / 2,
        rr = r - mInt;
      if (y < mInt) return 0;
      if (g.forma === 'rect') return y <= g.H - mInt ? rr : 0;
      var A1 = arco(g);
      if (y <= A1.hw) return rr;
      var dy = y - A1.yc,
        R2 = A1.R - mInt;
      return dy < R2 ? Math.min(rr, Math.sqrt(R2 * R2 - dy * dy)) : 0;
    }
    if (ml.reparto === 'libre') {
      var tCob = (+d.malla.kCob || 0.72) * Math.sqrt(ml.B * ml.E),
        paso = 0.05,
        cand = [],
        md = [];
      var nArea = 0,
        nCnt = 0;
      for (var cyy = 0.15 + ml.B * 0.55; cyy < g.H; cyy += paso)
        for (var cxx = -g.W / 2; cxx <= g.W / 2; cxx += paso) {
          if (!dentro(g, cxx, cyy, mInt)) continue;
          if (!enNucleo(cxx, cyy)) nArea++;
          if (!enCuele(cxx, cyy, 0.25)) nCnt++;
          if (enCuele(cxx, cyy)) continue;
          cand.push([cxx, cyy]);
        }
      /* cantidad de destroza = el mayor de: (a) área libre fuera de la zona del cuele / (B·E), que reparte bien la malla, y
       (b) área fuera del núcleo / (B·E) menos las ayudas exteriores, que impide que la cantidad baje cuando el cuele crece */
      var nDes =
        Math.max(
          Math.round((nCnt * paso * paso) / (ml.B * ml.E)),
          Math.round((nArea * paso * paso) / (ml.B * ml.E)) - nExt,
          0
        ) - nHelp;
      cand.forEach(function (c2, k) {
        var m = 1e9;
        holes.forEach(function (h) {
          var dd2 = Math.hypot(h.x - c2[0], h.y - c2[1]);
          if (dd2 < m) m = dd2;
        });
        md[k] = m;
      });
      for (var it = 0; it < nDes && cand.length; it++) {
        var bi = -1,
          bv = 0;
        for (var k2 = 0; k2 < cand.length; k2++)
          if (md[k2] > bv) {
            bv = md[k2];
            bi = k2;
          }
        if (bi < 0 || bv < 0.5 * tCob) break;
        var px = cand[bi][0],
          py = cand[bi][1];
        holes.push({ x: px, y: py, t: 'destrozo', g: 'Destrozo', r: Math.hypot(px - cx, py - cy) });
        for (var k3 = 0; k3 < cand.length; k3++) {
          var dq = Math.hypot(cand[k3][0] - px, cand[k3][1] - py);
          if (dq < md[k3]) md[k3] = dq;
        }
      }
    } else {
      var dMinG = Math.max(0.25, 0.45 * Math.min(Bf, Ef)),
        topY = g.H - mInt,
        ys = [];
      /* filas repartidas de forma uniforme en altura, con paso ≤ B (múltiplo de 5 cm o cm entero), tomando como referencia
       el piso (zapateras), el eje del cuele y la corona: (1) entre las zapateras y el eje del cuele; (2) la fila del eje del cuele;
       (3) entre el eje del cuele y la corona, la última a un burden de contorno de la corona. En las filas que cruzan el cuele
       solo quedan los barrenos de sus lados. */
      var RL = repartir(cy - 0.15, Bf, 0.1),
        RU = repartir(topY - cy, Bf, 0.1);
      for (var kL = 1; kL < RL.n; kL++) ys.push([0.15 + RL.s * kL, 'bajo']);
      ys.push([cy, 'cuele']);
      for (var kU = 1; kU <= RU.n; kU++) ys.push([kU === RU.n ? topY : cy + RU.s * kU, 'sobre']);
      ys.forEach(function (fy, kf) {
        var yf = Math.round(fy[0] * 100) / 100,
          hwf = anchoFila(yf);
        if (hwf < 0) return;
        var Rf = repartir(2 * hwf, Ef),
          pts = [];
        if (2 * hwf < 0.5 * Ef) pts = [0];
        else for (var ic = 0; ic <= Rf.n; ic++) pts.push(-hwf + Rf.off + Rf.s * ic);
        var puestos = 0;
        pts.forEach(function (xf) {
          xf = Math.round(xf * 100) / 100;
          if (enCuele(xf, yf, 0.35)) return;
          if (!libre(xf, yf, dMinG)) return;
          holes.push({ x: xf, y: yf, t: 'destrozo', g: 'Destrozo', r: Math.hypot(xf - cx, yf - cy), fila: kf + 1 });
          puestos++;
        });
        if (puestos)
          guias.filas.push({
            y: yf,
            n: puestos,
            s: pts.length > 1 ? Rf.s : 0,
            x0: pts[0],
            x1: pts[pts.length - 1],
            k: kf + 1,
            zona: fy[1]
          });
      });
    }
    ayudasContorno();
    if (d.sequia === 'izq' || d.sequia === 'der') {
      var sx = (d.sequia === 'izq' ? -1 : 1) * (g.W / 2 - margen - 0.25);
      holes.push({ x: sx, y: 0.15 + 0.35, t: 'sequia', g: 'Sequía' });
    }
    /* barrenos duplicados: dos barrenos de grupos distintos a menos de dMin se reducen a uno (se conserva el de mayor prioridad:
     cuele > sequía > zapatera > contorno > ayudas exteriores del cuele > destrozo). Entre barrenos de contorno no se quita ninguno (su espaciamiento es el del recorte)
     y contra el contorno la distancia mínima no pasa de 0,6·E del recorte: con mallas abiertas el perímetro controlado no pierde barrenos. Así el conteo es el mismo en el esquema, la carga, los costos y el PDF. */
    var PRI = { arranque: 5, sequia: 4, zapatera: 3, contorno: 2.5, destrozo: 1 },
      pri = function (h) {
        return h.t === 'arranque' && h.sec >= 3 ? 2 : PRI[h.t] || 0;
      },
      dMin = Math.max(0.25, 0.4 * Math.min(ml.B, ml.E)),
      quitar = [];
    holes.forEach(function (a, i) {
      if (a.t === 'alivio' || quitar.indexOf(a) >= 0) return;
      for (var j = i + 1; j < holes.length; j++) {
        var b = holes[j];
        if (
          b.t === 'alivio' ||
          quitar.indexOf(b) >= 0 ||
          (a.t === 'arranque' && b.t === 'arranque') ||
          (a.t === 'contorno' && b.t === 'contorno')
        )
          continue;
        if (
          Math.hypot(a.x - b.x, a.y - b.y) <
          (a.ayu || b.ayu
            ? Math.min(dMin, a.ayu || b.ayu)
            : a.t === 'contorno' || b.t === 'contorno'
              ? Math.min(dMin, Math.max(0.25, 0.6 * espC))
              : dMin)
        ) {
          var pa = pri(a),
            pb = pri(b);
          if (pb > pa) {
            quitar.push(a);
            return;
          }
          quitar.push(b);
        }
      }
    });
    if (quitar.length)
      holes = holes.filter(function (h) {
        return quitar.indexOf(h) < 0;
      });
    var nDup = quitar.length;
    /* cambios del usuario sobre la malla; después siguen la secuencia, las cargas y los costos con la malla que quedó */
    var EDI = edicionMod(),
      edicion = null;
    if (EDI.hay(d.edicion)) {
      edicion = EDI.aplicar(holes, d.edicion, {
        corte: { x: cx, y: cy },
        secciones: C.secs,
        cuna: !!C.cuna,
        dentro: function (x, y) {
          return dentro(g, x, y, 0.05);
        }
      });
      holes = edicion.taladros;
    }
    guias.zap.n = holes.filter(function (h) {
      return h.t === 'zapatera' && !h.manual;
    }).length;
    guias.filas.forEach(function (f) {
      f.n = holes.filter(function (h) {
        return h.fila === f.k;
      }).length;
    });
    // capas de destrozo por distancia al corte
    // capas de destrozo por propagación de cara libre: sale cuando ya detonó un vecino a menos de 2·max(B,E)
    var des = holes.filter(function (h) {
        return h.t === 'destrozo';
      }),
      lim2 = 2 * Math.max(ml.B, ml.E),
      hechos = holes.filter(function (h) {
        return h.t === 'arranque' || h.t === 'alivio';
      }),
      capas = 0,
      pend = des.slice();
    while (pend.length && capas < 6) {
      var ya = pend.filter(function (h) {
        return hechos.some(function (o) {
          return Math.hypot(o.x - h.x, o.y - h.y) <= lim2;
        });
      });
      if (!ya.length)
        ya = [
          pend.reduce(function (m, h) {
            return h.r < m.r ? h : m;
          }, pend[0])
        ];
      capas++;
      ya.forEach(function (h) {
        h.capa = capas;
      });
      hechos = hechos.concat(ya);
      pend = pend.filter(function (h) {
        return ya.indexOf(h) < 0;
      });
    }
    if (pend.length) {
      pend.forEach(function (h) {
        h.capa = capas;
      });
    }
    capas = Math.max(1, capas);
    // periodos: corte sec1, sec2, destrozo por capa, tablas, hombros+corona, zapateras, sequía
    var per = 1;
    holes.forEach(function (h) {
      if (h.t === 'arranque') h.p = h.sec;
    });
    per =
      1 +
      holes.reduce(function (m, h) {
        return h.t === 'arranque' ? Math.max(m, h.sec) : m;
      }, C.secciones || 1);
    for (var cp = 1; cp <= capas; cp++) {
      var any = false;
      des.forEach(function (h) {
        if (h.capa === cp) {
          h.p = per;
          any = true;
        }
      });
      if (any) per++;
    }
    holes.forEach(function (h) {
      if (h.g === 'Tablas') h.p = per;
    });
    per++;
    holes.forEach(function (h) {
      if (h.g === 'Hombros' || h.g === 'Corona') h.p = per;
    });
    per++;
    holes.forEach(function (h) {
      if (h.t === 'zapatera') h.p = per;
    });
    per++;
    holes.forEach(function (h) {
      if (h.t === 'sequia') h.p = per;
    });
    holes.forEach(function (h, i) {
      h.id =
        (h.t === 'alivio'
          ? 'V'
          : h.t === 'arranque'
            ? 'A'
            : h.t === 'destrozo'
              ? 'D'
              : h.t === 'contorno'
                ? 'C'
                : h.t === 'zapatera'
                  ? 'Z'
                  : 'S') +
        (i + 1);
    });
    /* ---- cargas por grupo ----
     producción: explosivo de columna. Contorno: recorte con cartuchos desacoplados y espaciados a q ≈ 1,15·90·d² (Holmberg),
     o a porcentaje de la columna / columna completa si así se elige. Zapateras: con explosivo resistente al agua si el de columna no lo es. */
    var col = Math.max(0, g.L - ml.taco),
      catL = cat || CATALOGO,
      pZ = ex,
      zAuto = false;
    if (d.exp.zap === 'auto') {
      if (ex.agua === 'Nula' || ex.agua === 'Baja') {
        pZ = prodX('emul-cart', catL);
        zAuto = true;
      }
    } else if (d.exp.zap && d.exp.zap !== 'igual') pZ = prodX(d.exp.zap, catL) || ex;
    if (+d.exp.rho > 0 && pZ.id === ex.id) pZ = ex;
    var acZ = pZ === ex ? ml.acopl : pZ.cart ? Math.min(1, ((pZ.cart[0] * 25.4) / ml.d) * 1.12) : 1,
      qZ = pZ === ex ? q : cargaLineal(ml.d, acZ, pZ.rho);
    var qMin = 90 * dm * dm,
      cM = ml.contMod || 'recorte',
      pC = null,
      qCont,
      cC = null;
    if (cM === 'recorte') {
      pC = prodX(d.exp.cont || 'contorno', catL);
      if (!pC || !pC.cart) pC = prodX('contorno', catL);
      var kc = cartuchoKg(pC),
        lc = pC.cart ? pC.cart[1] * 0.0254 : 0.4,
        qT = qMin * 1.15,
        paso = Math.max(lc, kc / qT),
        nC = Math.max(1, Math.round(col / paso));
      cC = {
        prod: pC,
        kgCart: kc,
        lc: lc,
        paso: col / nC,
        n: nC,
        esp: Math.max(0, nC - 1),
        desac: pC.cart ? (pC.cart[0] * 25.4) / ml.d : null,
        continuo: paso <= lc * 1.02
      };
      qCont = (nC * kc) / Math.max(0.1, col);
    } else qCont = q * (cM === 'completa' ? 1 : ml.contornoPct / 100);
    holes.forEach(function (h) {
      if (h.t === 'alivio') {
        h.kg = 0;
        return;
      }
      if (h.t === 'zapatera') {
        h.col = Math.max(0, g.L - ml.zapTaco);
        h.kg = qZ * h.col;
        h.prod = pZ.id;
        if (pZ.cart) {
          h.cart = Math.max(1, Math.round(h.kg / cartuchoKg(pZ)));
        }
        return;
      }
      h.col = col;
      if (h.t === 'contorno') {
        h.prod = cC ? pC.id : ex.id;
        if (cC) {
          h.kg = cC.n * cC.kgCart;
          h.cart = cC.n;
          h.paso = cC.paso;
        } else h.kg = qCont * col;
        return;
      }
      h.kg = q * col;
      h.prod = ex.id;
      if (ex.cart) h.cart = Math.max(1, Math.round(h.kg / cartuchoKg(ex)));
    });
    /* cebo: con explosivo a granel cada barreno lleva un cebo (booster del peso indicado o un cartucho de emulsión); con cartuchos ceba el primero */
    var cebG = +d.exp.ceboG;
    if (cebG > 0 && cebG < 10) cebG *= 1000; /* 0,45 escrito en kg = 450 g */
    var ceboKg = cebG > 0 ? cebG / 1000 : 0,
      ceboTipo = +d.exp.ceboG > 0 ? 'booster' : 'cartucho';
    holes.forEach(function (h) {
      if (h.t === 'alivio') return;
      var pp = h.prod === ex.id ? ex : prodX(h.prod, catL) || ex;
      h.cebo = 0;
      if (pp.pres === 'granel') {
        h.cebo = ceboKg > 0 ? ceboKg : cartuchoKg(prodX('emul-cart', catL));
        h.kg += h.cebo;
      }
    });
    /* ---- retardos reales ----
     Cada etapa (sección del cuele, capa de destroza, hastiales, bóveda, zapateras) se reparte en números de la serie:
     sección 1 del cuele un barreno por número; luego pares simétricos; nunca más kg por número que la carga admisible por la
     vibración. El contorno sale simultáneo (recorte) salvo que su carga pase el límite. El precorte sale antes que el cuele. */
    var v0 = d.vibr || {},
      qLim = v0.K > 0 && v0.beta > 0 && v0.dist > 0 && v0.lim > 0 ? qAdm(v0.K, v0.beta, v0.dist, v0.lim) : 1e9,
      serie = SERIES[d.tiempos.serie] || SERIES.MS,
      elec = !serie.t;
    var etapas = {};
    holes.forEach(function (h) {
      if (h.t === 'alivio') return;
      h.etapa = h.p;
      var k = preC && h.t === 'contorno' ? -1 : h.p;
      (etapas[k] = etapas[k] || []).push(h);
    });
    function par(h) {
      return holes.filter(function (o) {
        return (
          o !== h &&
          o.etapa === h.etapa &&
          o.t === h.t &&
          Math.abs(o.y - h.y) < 0.03 &&
          Math.abs(o.x - cx + (h.x - cx)) < 0.03
        );
      })[0];
    }
    var nro = 0,
      numeros = [];
    Object.keys(etapas)
      .map(Number)
      .sort(function (a, b) {
        return a - b;
      })
      .forEach(function (k) {
        var L0 = etapas[k],
          t0 = L0[0].t,
          maxN,
          ord;
        if (t0 === 'arranque') {
          ord = L0.slice().sort(function (a, b) {
            return Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx);
          });
          maxN = L0[0].sec === 1 || elec ? 1 : 2;
          if (maxN === 2) {
            var o2 = [];
            ord.forEach(function (h, i) {
              if (o2.indexOf(h) < 0) {
                o2.push(h);
                var m = ord[(i + 2) % ord.length];
                if (ord.length === 4 && o2.indexOf(m) < 0) o2.push(m);
              }
            });
            ord = o2;
          }
        } else if (t0 === 'contorno') {
          ord = L0.slice().sort(function (a, b) {
            return a.y - b.y || a.x - b.x;
          });
          maxN = 999;
        } else if (t0 === 'zapatera') {
          ord = L0.slice().sort(function (a, b) {
            return Math.abs(a.x - cx) - Math.abs(b.x - cx) || a.x - b.x;
          });
          maxN = elec ? 1 : 2;
        } else {
          ord = L0.slice().sort(function (a, b) {
            return (a.r || 0) - (b.r || 0) || a.x - b.x;
          });
          maxN = elec ? 1 : 4;
        }
        /* agrupa respetando pares simétricos */
        var grupos = [],
          cur = [],
          kgC = 0,
          usados = [];
        function cerrar() {
          if (cur.length) {
            grupos.push(cur);
            cur = [];
            kgC = 0;
          }
        }
        if (t0 === 'zapatera' && !elec) {
          var cen = ord.filter(function (h) {
            return Math.abs(h.x - cx) <= 0.35 * g.W;
          });
          var res0 = ord.filter(function (h) {
            return cen.indexOf(h) < 0;
          });
          cen.forEach(function (h) {
            if (cur.length && (kgC + h.kg > qLim || cur.length >= 5)) cerrar();
            cur.push(h);
            kgC += h.kg;
          });
          cerrar();
          ord = res0;
        }
        ord.forEach(function (h) {
          if (usados.indexOf(h) >= 0) return;
          var p2 = t0 === 'arranque' || elec ? null : par(h),
            bl = p2 && usados.indexOf(p2) < 0 && ord.indexOf(p2) >= 0 ? [h, p2] : [h],
            kb = bl.reduce(function (s2, o) {
              return s2 + o.kg;
            }, 0);
          if (cur.length && (cur.length + bl.length > maxN || kgC + kb > qLim)) cerrar();
          bl.forEach(function (o) {
            usados.push(o);
            cur.push(o);
          });
          kgC += kb;
        });
        cerrar();
        if (preC && k === -1 && grupos.length)
          grupos.forEach(function (gq) {
            gq.pre = true;
          });
        grupos.forEach(function (gq, ig) {
          nro++;
          /* tras el precorte el cuele espera ≥ 100 ms: se saltan números de la serie si hace falta */
          if (!elec && k !== -1 && numeros.length && numeros[numeros.length - 1].pre) {
            var tp = serie.t[numeros[numeros.length - 1].num] || 0;
            while (nro < serie.t.length - 1 && serie.t[nro] - tp < 100) nro++;
          }
          var ms = elec ? nro * serie.paso : serie.t[Math.min(nro, serie.t.length - 1)];
          gq.forEach(function (h) {
            h.p = nro;
            h.nro = nro;
            h.ms = ms;
          });
          numeros.push({
            num: nro,
            ms: ms,
            n: gq.length,
            kg: gq.reduce(function (s2, o) {
              return s2 + o.kg;
            }, 0),
            pre: !!gq.pre,
            etapa: k
          });
        });
      });
    var serieCorta = !elec && nro > serie.t.length - 1;
    var cargados = holes.filter(function (h) {
        return h.t !== 'alivio';
      }),
      kg = cargados.reduce(function (s, h) {
        return s + h.kg;
      }, 0);
    var nAl = holes.length - cargados.length;
    // kg por número de retardo
    var porP = {};
    cargados.forEach(function (h) {
      porP[h.p] = porP[h.p] || { p: h.p, ms: h.ms, n: 0, kg: 0, grupos: {} };
      porP[h.p].n++;
      porP[h.p].kg += h.kg;
      porP[h.p].grupos[h.g] = 1;
    });
    var periodos = Object.keys(porP)
      .map(function (k) {
        var o = porP[k];
        o.grupo = Object.keys(o.grupos).join(' + ');
        delete o.grupos;
        o.lbl = numLbl(serie, o.p);
        return o;
      })
      .sort(function (a, b) {
        return a.p - b.p;
      });
    /* alivio que de verdad quedó en el corte: cambia si el usuario agregó o retiró escariados */
    var nAlivCorte = d.corte.nAliv;
    if (C.disp || C.disp === null) {
      if (C.disp) nAlivCorte = Math.min(nAlivCorte, arranqueMod().MAXIMO);
      if (edicion && !C.cuna)
        nAlivCorte = holes.filter(function (h) {
          return h.t === 'alivio' && Math.hypot(h.x - cx, h.y - cy) <= C.secs[0].dist + 0.05;
        }).length;
    }
    var avanceCorte = corteAvance(d.corte.dAliv, nAlivCorte);
    var res = {
      zonasH: zonasH,
      cR: CR,
      c: c,
      cbar: cbar,
      cUser: cU != null,
      Bmax: Bmax,
      errP: errP,
      f: f,
      d: d,
      prod: ex,
      A: A,
      perim: perimetro(g),
      av: av,
      vol: vol,
      ton: ton,
      kr: kr,
      q: q,
      Bsug: Bsug,
      corte: C,
      phiEq: avanceCorte.phiEq,
      Lmax: avanceCorte.Lmax,
      edicion: edicion,
      holes: holes,
      nCarg: cargados.length,
      nAl: nAl,
      kg: kg,
      fc: vol ? kg / vol : 0,
      pf: ton ? kg / ton : 0,
      perfM: holes.length * g.L,
      periodos: periodos,
      cy: cy,
      cx: cx,
      nDup: nDup,
      guias: guias,
      serie: serie,
      serieCorta: serieCorta,
      qLim: qLim,
      numeros: numeros,
      qCont: qCont,
      qMin: qMin,
      contMod: cM,
      contTipo: preC ? 'precorte' : 'recorte',
      cartCont: cC,
      prodZap: pZ,
      qZap: qZ,
      zapAuto: zAuto,
      ceboKg: ceboKg,
      ceboTipo: ceboTipo,
      arco: g.forma === 'rect' ? null : arco(g),
      tolerancia: {
        emb: 0.05,
        desvM: 0.03,
        fondo: errP,
        txt:
          'Emboquille ±5 cm de la marca; desviación ≤ 3 cm por metro (' +
          Math.round(errP * 100) +
          ' cm al fondo de ' +
          g.L.toFixed(1).replace('.', ',') +
          ' m).'
      }
    };
    if (C.cuna) res.Lmax = C.cuna.Lmax;
    res.fcObjANFO = ((14 / A + 0.8) * kr * kr) / 0.84;
    res.fcObj = res.fcObjANFO / ((ex.rws || 100) / 100);
    res.energia = (kg * 3.7 * ex.rws) / 100;
    res.cat = cat || CATALOGO;
    analizar(res);
    costos(res);
    return res;
  }

  /* ---------- análisis ---------- */
  function numLbl(serie, n) {
    return (serie && serie.pre ? serie.pre : 'N') + '#' + n;
  }
  function ppv(K, beta, D, Q) {
    return Q > 0 ? K * Math.pow(D / Math.sqrt(Q), -beta) : 0;
  }
  function qAdm(K, beta, D, lim) {
    return Math.pow(D / Math.pow(lim / K, -1 / beta), 2);
  }
  function kgRetardo(holes, ventana, disp, corridas, seed) {
    var cg = holes.filter(function (h) {
      return h.t !== 'alivio';
    });
    function maxVentana(ts) {
      var ev = cg
          .map(function (h, i) {
            return [ts[i], h.kg];
          })
          .sort(function (a, b) {
            return a[0] - b[0];
          }),
        mx = 0,
        j = 0,
        s = 0;
      for (var i = 0; i < ev.length; i++) {
        s += ev[i][1];
        while (ev[i][0] - ev[j][0] > ventana) {
          s -= ev[j][1];
          j++;
        }
        mx = Math.max(mx, s);
      }
      return mx;
    }
    var nom = maxVentana(
      cg.map(function (h) {
        return h.ms;
      })
    );
    var rnd = (function (s) {
        return function () {
          s = (s * 1103515245 + 12345) & 0x7fffffff;
          return s / 0x7fffffff;
        };
      })(seed || 7),
      arr = [],
      fuera = 0;
    function gauss() {
      var u = rnd() || 1e-9,
        v = rnd();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * PI * v);
    }
    for (var k = 0; k < corridas; k++) {
      var ts = cg.map(function (h) {
        return h.ms + (gauss() * h.ms * disp) / 100 / 3;
      });
      arr.push(maxVentana(ts));
      var bad = false;
      for (var a = 0; a < cg.length && !bad; a++)
        for (var b = 0; b < cg.length; b++) {
          if (
            cg[a].p < cg[b].p &&
            ts[a] > ts[b] &&
            Math.hypot(cg[a].x - cg[b].x, cg[a].y - cg[b].y) < 1.5 * Math.max(0.5, 0)
          ) {
            bad = true;
            break;
          }
        }
      if (bad) fuera++;
    }
    arr.sort(function (a, b) {
      return a - b;
    });
    return {
      nom: nom,
      p50: arr[Math.floor(corridas * 0.5)] || nom,
      p95: arr[Math.floor(corridas * 0.95)] || nom,
      fuera: corridas ? (fuera / corridas) * 100 : 0
    };
  }
  /* dispersión del tiempo de salida, en %: la escrita para detonadores pirotécnicos; los electrónicos no pasan de 0,1 % */
  function dispersion(t) {
    var escrita = +t.disp || 3;
    return t.serie === 'ELEC' ? Math.min(0.1, escrita) : escrita;
  }
  function analizar(R) {
    var d = R.d,
      v = d.vibr,
      ml = d.malla,
      g = d.geom;
    var kr = kgRetardo(R.holes, 8, dispersion(d.tiempos), 300, 11);
    R.kgRet = kr;
    R.ppv = ppv(v.K, v.beta, v.dist, kr.nom);
    R.ppv95 = ppv(v.K, v.beta, v.dist, kr.p95);
    R.qAdm = qAdm(v.K, v.beta, v.dist, v.lim);
    R.distMin = Math.sqrt(kr.nom) * Math.pow(v.lim / v.K, -1 / v.beta);
    // daño Holmberg–Persson en contorno: radio donde PPV = umbral de rotura
    var GEO = GEOf(),
      PC = GEO ? GEO.ppvCritica(d.roca) : null;
    R.ppvc = PC;
    var um = PC ? PC.ppvc : umbralDano(d.roca.rmr),
      rot = PC ? 3 * PC.ppvc : um * 3,
      Khp = 700,
      al = 0.7,
      qc = R.qCont,
      Hc = Math.max(0.3, g.L - ml.taco);
    function hp(r) {
      return Khp * Math.pow((qc / r) * 2 * Math.atan(Hc / (2 * r)), al);
    }
    var lo = 0.01,
      hi = 3;
    for (var i = 0; i < 50; i++) {
      var mid = (lo + hi) / 2;
      if (hp(mid) > rot) lo = mid;
      else hi = mid;
    }
    var rRot = lo,
      margen = 0.15,
      l2 = 0.01,
      h2 = 6;
    for (var j = 0; j < 50; j++) {
      var m2 = (l2 + h2) / 2;
      if (hp(m2) > um) l2 = m2;
      else h2 = m2;
    }
    R.dano = {
      umbral: um,
      rotura: rot,
      rRot: rRot,
      rDano: l2,
      sobre: Math.max(0, rRot - margen),
      sobreMax: Math.max(0, rRot * 1.8 - margen)
    };
    R.estr = GEO ? GEO.analizarLabor(d.estructuras, +g.rumbo || 0) : [];
    var fx = R.estr.reduce(function (m, x) {
      return Math.max(m, x.factor);
    }, 1);
    R.dano.factorEstr = fx;
    R.dano.sobre = R.dano.sobre * fx + (fx > 1 ? 0.03 : 0);
    R.dano.sobreMax = R.dano.sobreMax * fx;
    R.dano.vol = R.dano.sobre * R.perim * R.av;
    /* realce (look-out) del contorno: 0,10 m + 0,03 m por metro perforado (Holmberg); en promedio aporta la mitad del realce como espesor */
    var lo = 0.1 + 0.03 * g.L,
      esp = lo / 2 + R.dano.sobre;
    R.dano.realce = lo;
    R.dano.obPct = ((esp * R.perim) / R.A) * 100;
    R.dano.obRealcePct = (((lo / 2) * R.perim) / R.A) * 100;
    // Kuz-Ram
    var A = d.frag && +d.frag.A > 0 ? +d.frag.A : factorA(d.roca),
      K = R.fc,
      Q = R.nCarg ? R.kg / R.nCarg : 0,
      rws = R.prod.rws;
    var X50 = A * Math.pow(K || 0.1, -0.8) * Math.pow(Q || 0.1, 1 / 6) * Math.pow(115 / rws, 19 / 30); // cm
    var Bm = ml.B,
      dmm = ml.d,
      W = 0.05 * Bm,
      H = g.L,
      L = Math.max(0.1, g.L - ml.taco);
    var n = clamp((2.2 - (14 * Bm) / dmm) * Math.sqrt((1 + ml.E / Bm) / 2) * (1 - W / Bm) * (L / H), 0.6, 2.2);
    function pas(x) {
      return 1 - Math.exp(-0.693 * Math.pow(x / X50, n));
    }
    R.frag = {
      X50: X50,
      n: n,
      A: A,
      P80: X50 * Math.pow(Math.log(5) / Math.log(2), 1 / n),
      bolones: (1 - pas(50)) * 100,
      curva: [1, 2, 5, 10, 20, 50, 100].map(function (x) {
        return [x, pas(x) * 100];
      })
    };
    // cara libre: cada barreno debe tener uno de periodo anterior (o alivio) a ≤ 1.6 B
    var sinCara = 0;
    R.holes.forEach(function (h) {
      if (h.t === 'alivio') return;
      if (
        (h.t === 'arranque' && (h.sec === 1 || d.corte.tipo === 'cuna')) ||
        (h.t === 'contorno' && R.contTipo === 'precorte')
      ) {
        h.libre = true;
        return;
      }
      var lim = Math.max(2.0 * ml.B, 2.0 * ml.E);
      var ok = R.holes.some(function (o) {
        return o !== h && (o.t === 'alivio' || (o.p != null && o.p < h.p)) && Math.hypot(o.x - h.x, o.y - h.y) <= lim;
      });
      h.libre = ok;
      if (!ok) sinCara++;
    });
    R.sinCara = sinCara;
    // rezaga
    R.rezaga = { suelto: R.vol * 1.6, ton: R.ton, cuch: Math.ceil(R.ton / 6) };
    // energía por zona
    var z = {};
    R.holes.forEach(function (h) {
      if (h.t === 'alivio') return;
      z[h.g] = z[h.g] || { n: 0, kg: 0 };
      z[h.g].n++;
      z[h.g].kg += h.kg;
    });
    R.zonas = z;
    // QA/QC
    // contorno: relación E/V medida en el diseño y carga lineal contra el mínimo de recorte 90·d²
    var cont = R.holes.filter(function (h) {
        return h.t === 'contorno' && h.g !== 'Zapateras';
      }),
      inter = R.holes.filter(function (h) {
        return h.t === 'destrozo' || h.t === 'arranque';
      });
    var Vs = cont
        .map(function (h) {
          return inter.reduce(function (m, o) {
            return Math.min(m, Math.hypot(o.x - h.x, o.y - h.y));
          }, 99);
        })
        .filter(function (v) {
          return v < 9;
        }),
      Vm = Vs.length
        ? Vs.reduce(function (a, b) {
            return a + b;
          }, 0) / Vs.length
        : null;
    var espC2 = ((R.contTipo === 'precorte' ? 10 : 15) * ml.d) / 1000,
      qC = R.qCont,
      qMin = 90 * Math.pow(ml.d / 1000, 2);
    R.contorno = {
      E: espC2,
      V: Vm,
      EV: Vm ? espC2 / Vm : null,
      q: qC,
      qMin: qMin,
      ratio: qC / qMin,
      pctSug: Math.max(5, Math.round(((qMin * 1.3) / R.q) * 100))
    };
    // carga específica del cuele: secciones 1 y 2 sobre el volumen de su cuadrante
    var cuS =
        R.corte && R.corte.secs && R.corte.secs.length && !R.corte.cuna
          ? R.corte.secs[Math.min(1, R.corte.secs.length - 1)]
          : null,
      kgCu = R.holes
        .filter(function (h) {
          return h.t === 'arranque' && cuS && h.sec <= cuS.n;
        })
        .reduce(function (a, h) {
          return a + h.kg;
        }, 0);
    R.qCuele = cuS ? kgCu / (cuS.W * cuS.W * g.L) : null;
    R.formulas = formulasUsadas(R, d);
    var al2 = [];
    function chk(ok, warn, txt, acc, k) {
      al2.push({ nivel: ok ? 'ok' : warn ? 'aviso' : 'error', txt: txt, acc: acc || '', k: k });
    }
    if (R.d.malla.acoplPide)
      chk(
        false,
        true,
        'Acoplamiento limitado a ' +
          r2(R.d.malla.acopl) +
          ': un cartucho de ' +
          R.prod.cart[0] +
          '" atacado no llena un barreno de Ø' +
          R.d.malla.d +
          ' mm (pediste ' +
          r2(R.d.malla.acoplPide) +
          '). Carga lineal real ' +
          r2(R.q) +
          ' kg/m.',
        'Usa un cartucho más grueso, explosivo a granel o un barreno más chico si necesitas más energía.',
        'acopl'
      );
    chk(
      R.contorno.ratio <= 2,
      true,
      'Carga lineal del contorno ' +
        r2(qC) +
        ' kg/m; mínimo de recorte 90·d² = ' +
        r2(qMin) +
        ' kg/m (' +
        r2(R.contorno.ratio) +
        '×).',
      R.contorno.ratio > 2
        ? 'Para voladura controlada baja la carga de contorno a ≈ ' +
            R.contorno.pctSug +
            ' % o usa cartuchos desacoplados / explosivo de baja densidad.'
        : '',
      'cont'
    );
    if (R.contorno.EV)
      chk(
        R.contorno.EV >= 0.6 && R.contorno.EV <= 1.0,
        true,
        'Relación espaciamiento / burden del contorno E/V = ' +
          r2(R.contorno.EV) +
          ' (E ' +
          r2(espC2) +
          ' m, V medido ' +
          r2(Vm) +
          ' m). Rango de recorte 0,6–1,0.',
        'Ajusta el burden de la fila vecina al contorno.',
        'cont'
      );
    if (!R.corte.cuna)
      chk(
        !(R.phiEq > 0.25 || R.phiEq < 0.05),
        true,
        'Alivio equivalente ' +
          Math.round(R.phiEq * 1000) +
          ' mm' +
          (R.phiEq > 0.25 || R.phiEq < 0.05
            ? ': fuera del rango de la fórmula de Holmberg (50–250 mm); el avance máximo se limita y debe validarse en campo.'
            : ', dentro del rango de la fórmula de avance.'),
        '',
        'corte'
      );
    alertasEdicion(R, d, chk);
    if (!R.corte.cuna && R.corte.secs && R.corte.secs[0] && R.phiEq > 0) {
      var a1 = R.corte.secs[0].dist,
        q1 =
          (55 * (ml.d / 1000) * Math.pow(a1 / R.phiEq, 1.5) * (a1 - R.phiEq / 2) * (R.c / 0.4)) /
          ((R.prod.rws || 100) / 100);
      R.q1 = q1;
      chk(
        R.q >= q1,
        R.q >= q1 * 0.7,
        'Carga del arranque ' +
          r2(R.q) +
          ' kg/m contra la mínima de Holmberg para la 1.ª sección q₁ = ' +
          r2(q1) +
          ' kg/m (a = ' +
          r2(a1) +
          ' m del alivio de ' +
          Math.round(R.phiEq * 1000) +
          ' mm).' +
          (R.q >= q1 ? '' : ' Con menos carga el arranque puede no romper y congelar el cuele.'),
        R.q >= q1
          ? ''
          : 'Usa un explosivo de más energía o más grueso en el arranque, agranda el alivio (o agrega otro) o acerca los barrenos de arranque.',
        'q1'
      );
    }
    var bd = ml.B / (ml.d / 1000);
    chk(
      bd >= 18 && bd <= 32,
      bd >= 14 && bd <= 38,
      'Relación burden/diámetro ' + Math.round(bd) + '×. Ideal 18–32×.',
      'Ajusta el burden o el diámetro.',
      'B'
    );
    var eb = ml.E / ml.B;
    chk(
      eb >= 1.0 && eb <= 1.5,
      eb >= 0.85 && eb <= 1.7,
      'Relación espaciamiento/burden ' + r2(eb) + '. Ideal 1.0–1.5.',
      'Acerca espaciamiento y burden.',
      'E'
    );
    var tc = ml.taco / (ml.d / 1000);
    chk(
      tc >= 10 && tc <= 22,
      tc >= 7 && tc <= 28,
      'Taco/diámetro ' + Math.round(tc) + '×. Ideal 10–22× (evita soplado y bancos).',
      'Ajusta el taco.',
      'taco'
    );
    var dB = ((ml.B - R.Bsug) / R.Bsug) * 100;
    chk(
      Math.abs(dB) <= 15,
      Math.abs(dB) <= 30,
      'Burden ' +
        r2(ml.B) +
        ' m contra sugerido ' +
        r2(R.Bsug) +
        ' m (' +
        (dB > 0 ? '+' : '') +
        Math.round(dB) +
        ' %).',
      'Usa «Aplicar sugerido».',
      'B'
    );
    /* la banda objetivo se calibró con el contorno al 50 % de la columna de producción: con recorte se compara la carga
     equivalente (contorno al 50 %) y se informa aparte la real, que es menor */
    var kgEq = R.cartCont
        ? R.holes.reduce(function (s2, h) {
            return s2 + (h.t === 'contorno' ? 0.5 * R.q * (h.col || 0) + (h.cebo || 0) : h.kg);
          }, 0)
        : R.kg,
      fcEq = R.vol ? kgEq / R.vol : 0;
    R.fcEq = fcEq;
    var fcLo = R.fcObj * 0.7,
      fcHi = R.fcObj * 1.3;
    chk(
      fcEq >= fcLo && fcEq <= fcHi,
      fcEq >= fcLo * 0.85 && fcEq <= fcHi * 1.15,
      (R.cartCont
        ? 'Factor de carga equivalente ' + r2(fcEq) + ' kg/m³ (real con recorte ' + r2(R.fc) + ' kg/m³)'
        : 'Factor de carga ' + r2(R.fc) + ' kg/m³') +
        '. Objetivo para esta roca ' +
        r2(fcLo) +
        '–' +
        r2(fcHi) +
        ' kg/m³.',
      'Revisa malla, carga de contorno o explosivo.',
      'fc'
    );
    chk(
      g.eff >= 88,
      g.eff >= 80,
      'Eficiencia de avance esperada ' + g.eff + ' %. Objetivo ≥ 88 %.',
      'Mejora paralelismo y el corte.',
      'eff'
    );
    chk(
      R.Lmax >= g.L,
      R.Lmax >= g.L * 0.9,
      'Avance máximo que permite el corte: ' +
        r2(R.Lmax) +
        ' m (' +
        (R.corte.cuna
          ? 'boca de la cuña en ' + r2(g.W) + ' m de ancho'
          : 'alivio equivalente ' + Math.round(R.phiEq * 1000) + ' mm') +
        ') contra ' +
        r2(g.L) +
        ' m perforados.',
      R.corte.cuna
        ? 'Acorta la perforación o usa un quemado con alivios.'
        : 'Agrega o agranda los alivios, o acorta la perforación.',
      'corte'
    );
    chk(
      sinCara === 0,
      sinCara <= 2,
      sinCara ? sinCara + ' barrenos sin cara libre cercana.' : 'Todos los barrenos salen hacia una cara libre.',
      'Revisa la secuencia o la malla.',
      'sec'
    );
    chk(
      R.ppv <= v.lim,
      R.ppv <= v.lim * 1.2,
      'Vibración estimada ' +
        Math.round(R.ppv) +
        ' mm/s a ' +
        v.dist +
        ' m con ' +
        r2(kr.nom) +
        ' kg por retardo. Límite ' +
        v.lim +
        ' mm/s.',
      'Reparte la carga en más retardos.',
      'vib'
    );
    chk(
      R.dano.sobre <= 0.15,
      R.dano.sobre <= 0.3,
      'Sobreexcavación estimada por daño: ' + r2(R.dano.sobre) + ' m.',
      'Baja la carga de contorno o usa explosivo de contorno.',
      'dano'
    );
    R.estr.forEach(function (e) {
      chk(
        e.clase !== 'desfavorable',
        e.clase === 'regular',
        e.nombre +
          ' (' +
          e.dip +
          '°/' +
          String(Math.round(e.dd)).padStart(3, '0') +
          '°): ' +
          (e.clase === 'favorable'
            ? 'orientación favorable al eje de la labor.'
            : 'forma ' + Math.round(e.angEje) + '° con el eje → riesgo de sobreexcavación en ' + e.zona + '.'),
        e.clase === 'favorable'
          ? ''
          : 'Reduce la carga de contorno en ' + e.zona + ' y acorta el disparo si hay cuñas.',
        'estr'
      );
    });
    chk(
      kr.fuera <= 2,
      kr.fuera <= 8,
      'Salidas fuera de secuencia por dispersión de detonadores: ' + r2(kr.fuera) + ' % de corridas.',
      'Separa más los tiempos entre periodos.',
      'sec'
    );
    /* reparto de energía: el punto de la sección más alejado de un barreno cargado (zona sin energía) */
    var cv = cobertura(R);
    R.cob = cv;
    if (cv)
      chk(
        cv.hueco <= cv.adm,
        cv.hueco <= cv.adm * 1.25,
        cv.hueco <= cv.adm
          ? 'Energía repartida en toda la sección: ningún punto queda a más de ' +
              r2(cv.hueco) +
              ' m de un barreno cargado (admisible ' +
              r2(cv.adm) +
              ' m).'
          : 'Zona sin energía: un punto a ' +
              r2(cv.x) +
              ' m del eje y ' +
              r2(cv.y) +
              ' m del piso queda a ' +
              r2(cv.hueco) +
              ' m del barreno cargado más cercano (admisible ' +
              r2(cv.adm) +
              ' m con esta malla).',
        'Agrega un barreno en esa zona o cierra la malla.',
        'cob'
      );
    chk(
      R.frag.bolones <= 5,
      R.frag.bolones <= 12,
      'Fragmentación estimada: P80 ' + r2(R.frag.P80) + ' cm, bolones > 50 cm ' + r2(R.frag.bolones) + ' %.',
      'Sube energía en el destrozo.',
      'frag'
    );
    /* ---- validaciones del estándar (errores típicos de las hojas de campo) ---- */
    var cgV = R.holes.filter(function (h) {
        return h.t !== 'alivio';
      }),
      sumN = R.periodos.reduce(function (s2, p) {
        return s2 + p.n;
      }, 0),
      sumKg = cgV.reduce(function (s2, h) {
        return s2 + h.kg;
      }, 0),
      maxK = R.periodos.reduce(function (m, p) {
        return Math.max(m, p.kg);
      }, 0);
    chk(
      sumN === cgV.length && Math.abs(sumKg - R.kg) < 0.01,
      false,
      'Cuadre del disparo: ' +
        cgV.length +
        ' barrenos cargados = ' +
        cgV.length +
        ' detonadores = ' +
        sumN +
        ' en la tabla de números; explosivo total ' +
        r2(R.kg) +
        ' kg = suma por barreno.',
      'Error interno de cuadre: avisa a soporte.',
      'cuadre'
    );
    var malL = cgV.filter(function (h) {
      return (h.col || 0) + (h.t === 'zapatera' ? ml.zapTaco : ml.taco) > g.L + 0.01;
    });
    chk(
      !malL.length,
      false,
      malL.length
        ? malL.length + ' barrenos con columna + taco mayor que la perforación (' + r2(g.L) + ' m).'
        : 'Columna + taco = ' + r2(g.L) + ' m en todos los barrenos (cotas de carguío coherentes).',
      'Revisa el taco o la profundidad.',
      'cuadre'
    );
    if (R.serieCorta)
      chk(
        false,
        false,
        'La serie ' +
          R.serie.nombre +
          ' llega hasta el número ' +
          (R.serie.t.length - 1) +
          ' y el diseño necesita ' +
          R.periodos[R.periodos.length - 1].p +
          ': los últimos barrenos saldrían juntos.',
        'Usa la serie LP, electrónicos o menos barrenos por disparo.',
        'sec'
      );
    else
      chk(
        maxK <= R.qLim + 1e-6,
        true,
        'Máximo ' +
          r2(maxK) +
          ' kg por número de retardo; admisible por vibración ' +
          r2(R.qLim) +
          ' kg (' +
          R.periodos.length +
          ' números de ' +
          (R.serie.pre || '') +
          ').',
        'Aumenta los números o baja la carga por barreno.',
        'vib'
      );
    var pz = R.prodZap;
    if (pz)
      chk(
        !(pz.agua === 'Nula' || pz.agua === 'Baja'),
        false,
        'Zapateras con ' +
          pz.nombre +
          (pz.agua === 'Nula' || pz.agua === 'Baja'
            ? ': no resiste el agua que se junta en el piso.'
            : ' (resiste agua)' +
              (R.zapAuto ? '; se cambió automáticamente porque el explosivo de columna no resiste agua.' : '.')),
        'Usa emulsión encartuchada en zapateras.',
        'zap'
      );
    if (R.cartCont) {
      var dc = R.cartCont.desac;
      chk(
        dc == null || dc <= 0.8,
        dc != null && dc < 0.95,
        'Contorno con ' +
          R.cartCont.prod.nombre +
          ': ' +
          R.cartCont.n +
          ' cartuchos por barreno' +
          (R.cartCont.continuo ? ' en columna continua' : ' espaciados cada ' + r2(R.cartCont.paso) + ' m') +
          ', ' +
          r2(R.qCont) +
          ' kg/m; desacoplamiento ' +
          (dc ? r2(dc) : '-') +
          ' (Ø cartucho / Ø barreno).',
        dc > 0.8 ? 'El cartucho casi llena el barreno: usa uno más delgado para desacoplar.' : '',
        'cont'
      );
    } else
      chk(
        R.contMod !== 'completa',
        true,
        'Contorno cargado ' +
          (R.contMod === 'completa' ? 'con columna completa' : 'al ' + ml.contornoPct + ' % de la columna') +
          ' (' +
          r2(R.qCont) +
          ' kg/m): no es voladura controlada.',
        'Elige «Recorte con cartuchos desacoplados» en la carga de contorno.',
        'cont'
      );
    chk(
      true,
      true,
      'Contorno: ' +
        (R.contTipo === 'precorte'
          ? 'precorte (sale antes que el cuele, espaciamiento 10·Ø)'
          : 'recorte (sale al final, después de su fila de ayudas)') +
        '.',
      '',
      'cont'
    );
    chk(
      true,
      true,
      'Barrenos paralelos a la gradiente de la labor (' +
        (+g.grad || 0) +
        ' %); arranque y ayudas paralelos entre sí (corte paralelo). Contorno y zapateras con realce de ' +
        r2(R.dano.realce) +
        ' m al fondo.',
      '',
      'grad'
    );
    chk(
      true,
      true,
      'Eficiencia de avance ' +
        g.eff +
        ' % ' +
        (g.effBase === 'medida'
          ? 'medida en disparos reales.'
          : 'supuesta: el volumen y los factores de carga dependen de ella. Mídela en la pestaña Real.'),
      '',
      'eff'
    );
    var dc0 = d.doc || {};
    if (dc0.estado === 'aprobado')
      chk(
        !!(dc0.elab && dc0.rev && dc0.aprob),
        false,
        dc0.elab && dc0.rev && dc0.aprob
          ? 'Documento aprobado por ' + dc0.aprob + '.'
          : 'Marcado como aprobado sin los tres responsables (elaboró, revisó, aprobó).',
        'Completa los nombres en Documento o vuelve a borrador.',
        'doc'
      );
    al2.forEach(function (a) {
      a.txt = String(a.txt).replace(/(\d)\.(\d)/g, '$1,$2');
      a.acc = String(a.acc || '').replace(/(\d)\.(\d)/g, '$1,$2');
    });
    R.alertas = al2;
    R.nAvisos = al2.filter(function (a) {
      return a.nivel !== 'ok';
    }).length;
    R.estado = al2.some(function (a) {
      return a.nivel === 'error';
    })
      ? 'revisar'
      : R.nAvisos
        ? 'ajuste menor'
        : 'conforme';
  }

  /* ---------- costos ---------- */
  /* lista de materiales del disparo: explosivos por producto, cebadores y accesorios (como la hoja estándar de campo) */
  function materiales(R, cat) {
    var d = R.d,
      ml = d.malla,
      catL = cat || CATALOGO,
      ex = R.prod,
      porP = {},
      cg = R.holes.filter(function (h) {
        return h.t !== 'alivio';
      });
    cg.forEach(function (h) {
      var p =
        h.prod === ex.id
          ? ex
          : R.prodZap && h.prod === R.prodZap.id
            ? R.prodZap
            : R.cartCont && h.prod === R.cartCont.prod.id
              ? R.cartCont.prod
              : prodX(h.prod, catL) || ex;
      var o = (porP[p.id] = porP[p.id] || { prod: p, kg: 0, m: 0, cart: 0, n: 0, usos: {} });
      o.kg += h.kg - (h.cebo || 0);
      o.m += h.col || 0;
      o.cart += h.cart || 0;
      o.n++;
      o.usos[h.t === 'contorno' ? 'contorno' : h.t === 'zapatera' ? 'zapateras' : 'producción'] = 1;
    });
    var exps = Object.keys(porP)
      .map(function (k) {
        var o = porP[k];
        o.qlin = o.m ? o.kg / o.m : 0;
        o.uso = Object.keys(o.usos).join(', ');
        delete o.usos;
        if (!o.prod.cart) o.cart = 0;
        return o;
      })
      .sort(function (a, b) {
        return b.kg - a.kg;
      });
    var nCeb = cg.filter(function (h) {
        return h.cebo > 0;
      }).length,
      kgCeb = cg.reduce(function (s2, h) {
        return s2 + (h.cebo || 0);
      }, 0);
    var elec = !R.serie.t,
      res = Math.ceil((cg.length * (+d.tiempos.reserva >= 0 ? +d.tiempos.reserva : 5)) / 100),
      mang =
        MANGUERAS.filter(function (m) {
          return m >= d.geom.L + 1;
        })[0] || 15;
    var linea = Math.ceil((2 * R.perim + 10) / 5) * 5,
      esp = cg.reduce(function (s2, h) {
        return s2 + (h.t === 'contorno' && h.cart > 1 && R.cartCont && !R.cartCont.continuo ? h.cart - 1 : 0);
      }, 0),
      nZ = cg.filter(function (h) {
        return h.t === 'zapatera';
      }).length;
    var acc = [
      [
        elec
          ? 'Detonadores electrónicos'
          : 'Detonadores no eléctricos (' +
            (R.serie.pre || '') +
            ', manguera ' +
            String(mang).replace('.', ',') +
            ' m)',
        cg.length,
        'u'
      ],
      ['Reserva de detonadores (' + (+d.tiempos.reserva >= 0 ? +d.tiempos.reserva : 5) + ' %)', res, 'u'],
      [elec ? 'Equipo de programación y disparo' : 'Detonador de inicio (fulminante o eléctrico)', 1, 'u'],
      [elec ? 'Cable de conexión' : 'Línea troncal (cordón detonante o tubo de choque)', linea, 'm']
    ];
    if (esp) acc.push(['Espaciadores de contorno (caña o madera)', esp, 'u']);
    if (ml.tuboZap === 'si') acc.push(['Tubos de arrastre (zapateras)', nZ, 'u']);
    if (ml.taco > 0)
      acc.push([
        'Taco de arcilla',
        cg.length,
        'barrenos × ' + String(Math.round(ml.taco * 100) / 100).replace('.', ',') + ' m'
      ]);
    return {
      exps: exps,
      cebos: {
        n: nCeb,
        kg: kgCeb,
        tipo: R.ceboTipo,
        g: R.ceboKg * 1000 || cartuchoKg(prodX('emul-cart', catL)) * 1000
      },
      acc: acc,
      det: cg.length,
      reserva: res,
      linea: linea,
      elec: elec,
      mang: mang,
      kgTotal: R.kg
    };
  }
  function costos(R) {
    var c = R.d.costos,
      ex = R.prod,
      nC = R.nCarg,
      nA = R.nAl,
      L = R.d.geom.L,
      MT = materiales(R, R.cat);
    R.mat = MT;
    var it = MT.exps.map(function (o) {
      return ['Explosivos', 'Explosivo ' + o.prod.nombre, o.kg, 'kg', o.prod.precio];
    });
    if (MT.cebos.n)
      it.push([
        'Explosivos',
        MT.cebos.tipo === 'booster' ? 'Cebos (booster)' : 'Cartuchos cebo',
        MT.cebos.n,
        'pza',
        MT.cebos.tipo === 'booster' ? c.booster : (MT.cebos.g / 1000) * prodX('emul-cart', R.cat).precio
      ]);
    it = it.concat([
      [
        'Iniciación',
        MT.elec ? 'Detonadores electrónicos' : 'Detonadores no eléctricos (con reserva)',
        nC + MT.reserva,
        'pza',
        MT.elec ? c.detElec : c.det
      ],
      ['Iniciación', 'Línea de inicio', 1, 'disparo', c.linea],
      ['Perforación', 'Perforación de producción', (R.holes.length - nA) * L, 'm', c.perf],
      ['Perforación', 'Rimado de alivios', nA * L, 'm', c.rima],
      ['Mano de obra', 'Carguío y amarre', (nC * c.manoMin) / 60, 'h-h', c.manoHH]
    ]);
    var tot = 0;
    it.forEach(function (i) {
      i[5] = i[2] * i[4];
      tot += i[5];
    });
    R.costo = {
      items: it,
      total: tot,
      porT: R.ton ? tot / R.ton : 0,
      porM: R.av ? tot / R.av : 0,
      porM3: R.vol ? tot / R.vol : 0,
      porKg: R.kg ? tot / R.kg : 0
    };
  }
  function sensibilidad(d, cat) {
    var out = [],
      b0 = disenar(d, cat).d.malla;
    for (var f = 0.7; f <= 1.301; f += 0.1) {
      var dd = JSON.parse(JSON.stringify(d));
      var eb = b0.E / b0.B;
      dd.malla.auto = false;
      dd.malla.B = b0.B * f;
      dd.malla.E = dd.malla.B * eb;
      var R = disenar(dd, cat);
      out.push({
        f: f,
        B: dd.malla.B,
        usdT: R.costo.porT,
        fc: R.fc,
        ok: R.fc >= R.fcObj * 0.7 && R.fc <= R.fcObj * 1.3
      });
    }
    return out;
  }
  function comparar(d, cat) {
    cat = cat || CATALOGO;
    return cat
      .map(function (p) {
        var dd = JSON.parse(JSON.stringify(d));
        dd.exp.id = p.id;
        var R = disenar(dd, cat);
        return {
          p: p,
          kg: R.kg,
          fc: R.fc,
          Bsug: R.Bsug,
          exp: R.costo.items[0][5],
          total: R.costo.total,
          usdT: R.costo.porT,
          apto: !(d.roca.agua !== 'seco' && (p.agua === 'Nula' || (d.roca.agua === 'inundado' && p.agua === 'Baja')))
        };
      })
      .sort(function (a, b) {
        return a.usdT - b.usdT;
      });
  }

  /* ---------- plan de carga y vale ---------- */
  var MANGUERAS = [2.4, 3.0, 3.6, 4.2, 4.8, 6.0, 7.2, 9.0, 12, 15];
  function planCarga(R) {
    var ex = R.prod,
      ck = cartuchoKg(ex),
      gr = {};
    R.holes.forEach(function (h) {
      var k = h.t === 'alivio' ? 'Alivio (vacío)' : h.g;
      gr[k] = gr[k] || {
        g: k,
        t: h.t,
        n: 0,
        kg: 0,
        col: h.col || 0,
        kgB: h.kg || 0,
        cartB: h.cart || 0,
        prodId: h.prod || '',
        paso: h.paso || 0,
        cebo: h.cebo || 0,
        per: {},
        nums: []
      };
      gr[k].n++;
      gr[k].kg += h.kg || 0;
      if (h.p && gr[k].nums.indexOf(h.p) < 0) gr[k].nums.push(h.p);
    });
    var filas = Object.keys(gr).map(function (k) {
      var o = gr[k];
      o.nums.sort(function (a, b) {
        return a - b;
      });
      o.per = o.nums
        .map(function (n) {
          return numLbl(R.serie, n);
        })
        .join(', ');
      var pp = o.prodId ? prodX(o.prodId, R.cat) : null;
      o.prodNom = pp ? pp.nombre : '';
      o.cart = o.cartB || (ck && o.kgB && o.prodId === ex.id ? Math.max(1, Math.round(o.kgB / ck)) : 0);
      o.taco = o.t === 'zapatera' ? R.d.malla.zapTaco : R.d.malla.taco;
      return o;
    });
    var totCart = filas.reduce(function (s, o) {
      return s + o.cart * o.n;
    }, 0);
    var mang =
      MANGUERAS.filter(function (m) {
        return m >= R.d.geom.L + 1;
      })[0] || 15;
    var dets = R.periodos.map(function (p) {
      return { p: p.p, lbl: p.lbl, ms: p.ms, n: p.n, kg: p.kg, mang: mang };
    });
    return {
      filas: filas,
      cartKg: ck,
      totCart: totCart,
      kgCart: totCart * ck,
      mang: mang,
      dets: dets,
      cajas: ex.pres === 'cartucho' ? Math.ceil((totCart * ck) / 25) : Math.ceil(R.kg / 25)
    };
  }

  /* ---------- calibración con datos reales ---------- */
  function ajustarVibracion(lect) {
    var pts = (lect || []).filter(function (s) {
      return s.ppv > 0 && s.dist > 0 && s.q > 0;
    });
    if (pts.length < 3) return null;
    var X = pts.map(function (s) {
        return Math.log(s.dist / Math.sqrt(s.q));
      }),
      Y = pts.map(function (s) {
        return Math.log(s.ppv);
      });
    var n = X.length,
      mx =
        X.reduce(function (a, b) {
          return a + b;
        }) / n,
      my =
        Y.reduce(function (a, b) {
          return a + b;
        }) / n,
      sxy = 0,
      sxx = 0,
      syy = 0;
    for (var i = 0; i < n; i++) {
      sxy += (X[i] - mx) * (Y[i] - my);
      sxx += (X[i] - mx) * (X[i] - mx);
      syy += (Y[i] - my) * (Y[i] - my);
    }
    if (!sxx) return null;
    var b = sxy / sxx,
      a = my - b * mx;
    return { K: Math.exp(a), beta: -b, r2: syy ? (sxy * sxy) / (sxx * syy) : 0, n: n };
  }
  /* disparo con falla de ejecución en el arranque (registrada en «Problema en campo»): su avance no mide el diseño */
  function fallaArranque(x) {
    return !!(x && x.ajustes && x.ajustes.arranque);
  }
  function eficienciaReal(disparos) {
    var ok = (disparos || []).filter(function (x) {
        return +x.perf > 0 && +x.avance > 0;
      }),
      exc = ok.filter(fallaArranque).length,
      v = ok
        .filter(function (x) {
          return !fallaArranque(x);
        })
        .map(function (x) {
          return (x.avance / x.perf) * 100;
        });
    if (!v.length) return null;
    var m =
      v.reduce(function (a, b) {
        return a + b;
      }) / v.length;
    return { media: m, n: v.length, exc: exc };
  }

  /* Biblioteca de litologías: propiedades típicas de ROCA INTACTA (no del macizo) para cuando no hay ensayos.
   Fuentes: Hoek (2007) Practical Rock Engineering; Goodman (1989); Kulhawy (1975); Hoek y Brown (1997, mi).
   ucs [mín, típico, máx] MPa · st tracción MPa · ei módulo de Young GPa · dens t/m³ · vp m/s. Reemplazar por ensayos de laboratorio en cuanto existan. */
  var LITO = [
    {
      id: 'andesita',
      n: 'Andesita',
      g: 'Ígnea volcánica',
      ucs: [100, 150, 250],
      st: 11,
      ei: 50,
      dens: 2.65,
      vp: 5200,
      mi: 25
    },
    {
      id: 'basalto',
      n: 'Basalto',
      g: 'Ígnea volcánica',
      ucs: [100, 200, 350],
      st: 14,
      ei: 65,
      dens: 2.85,
      vp: 5800,
      mi: 25
    },
    {
      id: 'dacita',
      n: 'Dacita',
      g: 'Ígnea volcánica',
      ucs: [80, 140, 220],
      st: 10,
      ei: 45,
      dens: 2.6,
      vp: 5000,
      mi: 25
    },
    {
      id: 'riolita',
      n: 'Riolita',
      g: 'Ígnea volcánica',
      ucs: [80, 150, 250],
      st: 10,
      ei: 40,
      dens: 2.55,
      vp: 4800,
      mi: 25
    },
    {
      id: 'toba',
      n: 'Toba volcánica',
      g: 'Ígnea volcánica',
      ucs: [5, 30, 80],
      st: 3,
      ei: 8,
      dens: 2.2,
      vp: 3000,
      mi: 13
    },
    {
      id: 'brecha-volc',
      n: 'Brecha volcánica',
      g: 'Ígnea volcánica',
      ucs: [40, 90, 160],
      st: 7,
      ei: 25,
      dens: 2.5,
      vp: 4200,
      mi: 19
    },
    {
      id: 'porfido',
      n: 'Pórfido (dacítico / cuarzo-monzonítico)',
      g: 'Ígnea hipabisal',
      ucs: [80, 130, 220],
      st: 9,
      ei: 45,
      dens: 2.65,
      vp: 5000,
      mi: 20
    },
    {
      id: 'granito',
      n: 'Granito',
      g: 'Ígnea intrusiva',
      ucs: [100, 170, 250],
      st: 11,
      ei: 55,
      dens: 2.65,
      vp: 5500,
      mi: 32
    },
    {
      id: 'granodiorita',
      n: 'Granodiorita',
      g: 'Ígnea intrusiva',
      ucs: [100, 160, 240],
      st: 11,
      ei: 55,
      dens: 2.7,
      vp: 5500,
      mi: 29
    },
    {
      id: 'diorita',
      n: 'Diorita',
      g: 'Ígnea intrusiva',
      ucs: [120, 180, 280],
      st: 12,
      ei: 60,
      dens: 2.8,
      vp: 5700,
      mi: 25
    },
    {
      id: 'arenisca',
      n: 'Arenisca',
      g: 'Sedimentaria',
      ucs: [20, 70, 170],
      st: 5,
      ei: 20,
      dens: 2.45,
      vp: 3800,
      mi: 17
    },
    { id: 'lutita', n: 'Lutita', g: 'Sedimentaria', ucs: [10, 40, 100], st: 3, ei: 12, dens: 2.5, vp: 3200, mi: 6 },
    {
      id: 'conglomerado',
      n: 'Conglomerado',
      g: 'Sedimentaria',
      ucs: [30, 85, 150],
      st: 6,
      ei: 25,
      dens: 2.5,
      vp: 4000,
      mi: 21
    },
    { id: 'caliza', n: 'Caliza', g: 'Sedimentaria', ucs: [50, 100, 200], st: 8, ei: 50, dens: 2.65, vp: 5200, mi: 10 },
    { id: 'marmol', n: 'Mármol', g: 'Metamórfica', ucs: [60, 110, 200], st: 8, ei: 55, dens: 2.7, vp: 5500, mi: 9 },
    {
      id: 'cuarcita',
      n: 'Cuarcita',
      g: 'Metamórfica',
      ucs: [150, 220, 300],
      st: 15,
      ei: 75,
      dens: 2.65,
      vp: 5800,
      mi: 20
    },
    {
      id: 'esquisto',
      n: 'Esquisto',
      g: 'Metamórfica',
      ucs: [20, 60, 150],
      st: 5,
      ei: 25,
      dens: 2.75,
      vp: 4500,
      mi: 10
    },
    { id: 'pizarra', n: 'Pizarra', g: 'Metamórfica', ucs: [50, 90, 180], st: 8, ei: 40, dens: 2.75, vp: 4800, mi: 7 },
    { id: 'gneis', n: 'Gneis', g: 'Metamórfica', ucs: [80, 140, 250], st: 9, ei: 55, dens: 2.75, vp: 5300, mi: 28 },
    { id: 'skarn', n: 'Skarn', g: 'Metamórfica', ucs: [80, 150, 250], st: 10, ei: 70, dens: 3.0, vp: 5800, mi: 20 },
    {
      id: 'veta-cuarzo',
      n: 'Veta de cuarzo',
      g: 'Mineralización',
      ucs: [100, 180, 300],
      st: 12,
      ei: 70,
      dens: 2.65,
      vp: 5800,
      mi: 20
    },
    {
      id: 'sulfuro-masivo',
      n: 'Sulfuro masivo',
      g: 'Mineralización',
      ucs: [60, 120, 200],
      st: 7,
      ei: 80,
      dens: 3.6,
      vp: 5500,
      mi: 15
    }
  ];
  function lito(id) {
    for (var i = 0; i < LITO.length; i++) if (LITO[i].id === id) return LITO[i];
    return null;
  }
  /* cobertura de la malla: barrido de la sección cada 0,20 m; hueco = distancia máxima a un barreno cargado.
   Admisible: 0,65·√(B²+E²) (el centro de un rectángulo B×E está a 0,5·√(B²+E²); se deja 30 % de holgura). */
  function cobertura(R) {
    var g = R.d.geom,
      ml = R.d.malla,
      cg = R.holes.filter(function (h) {
        return h.t !== 'alivio';
      });
    if (!cg.length) return null;
    var st = 0.2,
      m = 0.2,
      best = { hueco: 0, x: 0, y: 0 },
      r = g.W / 2,
      top = g.H + (g.forma === 'rect' ? 0 : g.W);
    for (var x = -r + m; x <= r - m + 1e-9; x += st)
      for (var y = m; y <= top; y += st) {
        if (!dentro(g, x, y, m)) continue;
        var dm = 99;
        for (var i = 0; i < cg.length; i++) {
          var dd = Math.hypot(cg[i].x - x, cg[i].y - y);
          if (dd < dm) dm = dd;
        }
        if (dm > best.hueco) best = { hueco: dm, x: x, y: y };
      }
    best.adm = 0.65 * Math.hypot(ml.B, ml.E);
    return best;
  }
  /* ---------- optimizador para campo ----------
   Toma un diseño (por ejemplo el estándar de Pro) y corrige lo que el propio motor observa: agua, contorno, taco, pase según
   la roca (tiempo de autosoporte), arranque, malla (burden/espaciamiento) y vibración. Prueba variantes y se queda con la de
   menos observaciones; cada cambio lleva su justificación. */
  var PASE = { IV: 2.5, V: 1.5 };
  /* pase de la mina (Ajustes de la app, config/pro.pase): avance máximo por disparo por clase de roca; vacío = valor por defecto */
  function paseDe(op) {
    var o = {},
      m = (op && op.pase) || {},
      src = {};
    ['I', 'II', 'III', 'IV', 'V'].forEach(function (c) {
      var v = m[c] == null || m[c] === '' ? NaN : +String(m[c]).replace(',', '.');
      if (isFinite(v) && v >= 0.5 && v <= 8) {
        o[c] = v;
        src[c] = 'mina';
      } else if (PASE[c]) {
        o[c] = PASE[c];
        src[c] = 'ref';
      }
    });
    o._src = src;
    return o;
  }
  function claseRMR(r) {
    r = +r;
    return r > 80 ? 'I' : r > 60 ? 'II' : r > 40 ? 'III' : r > 20 ? 'IV' : 'V';
  }
  /* exceso del burden sobre el que rompe la carga (Langefors–Holmberg): con más de 30 % la malla no rompe aunque la energía total parezca razonable */
  function excB(R) {
    return R.Bsug > 0 ? R.d.malla.B / R.Bsug - 1 : 0;
  }
  function puntaje(R) {
    var s = 0,
      ml = R.d.malla,
      bd = ml.B / (ml.d / 1000);
    R.alertas.forEach(function (a) {
      if (a.nivel === 'error') s += 10;
      else if (a.nivel === 'aviso') s += 1;
    });
    if (bd > 32) s += (bd - 32) * 2;
    if (bd < 18) s += (18 - bd) * 2;
    s += Math.max(0, excB(R) - 0.15) * 20;
    return s + Math.min(3, Math.abs((R.fcEq || R.fc) / R.fcObj - 1));
  }
  function cl0(o) {
    return JSON.parse(JSON.stringify(o));
  }
  function optimizar(d0, cat, op) {
    cat = cat || CATALOGO;
    var PS = paseDe(op);
    var d = cl0(d0),
      cam = [],
      run = function (x) {
        return disenar(cl0(x), cat);
      },
      R0 = run(d0),
      ml = d.malla,
      ex = prodX(d.exp.id, cat) || CATALOGO[0];
    if (
      d.roca.agua &&
      d.roca.agua !== 'seco' &&
      (ex.agua === 'Nula' || (d.roca.agua === 'inundado' && ex.agua === 'Baja'))
    ) {
      d.exp.id = 'emul-cart';
      d.exp.rho = null;
      cam.push({
        k: 'agua',
        t: 'Explosivo: ' + ex.nombre + ' → emulsión encartuchada.',
        p: 'Hay agua en los barrenos y el ' + ex.nombre + ' no la resiste.'
      });
      ex = prodX('emul-cart', cat);
    }
    if (d.exp.zap && d.exp.zap !== 'auto') {
      var pz = d.exp.zap === 'igual' ? ex : prodX(d.exp.zap, cat);
      if (pz && (pz.agua === 'Nula' || pz.agua === 'Baja')) {
        d.exp.zap = 'auto';
        cam.push({
          k: 'zap',
          t: 'Zapateras: ' + pz.nombre + ' → emulsión encartuchada.',
          p: 'El agua se junta en el piso; el ' + pz.nombre + ' no la resiste y la zapatera falla.'
        });
      }
    }
    if (
      R0.alertas.some(function (a) {
        return a.k === 'acopl' && a.nivel !== 'ok';
      }) &&
      ex.cart
    ) {
      var am = Math.floor(Math.min(1, ((ex.cart[0] * 25.4) / ml.d) * 1.12) * 100) / 100;
      cam.push({
        k: 'acopl',
        t: 'Acoplamiento: ' + r2(ml.acopl) + ' → ' + r2(am) + '.',
        p:
          'Un cartucho de ' +
          ex.cart[0] +
          '" atacado no llena más que eso en Ø' +
          ml.d +
          ' mm; la carga por metro queda como se carga de verdad.'
      });
      ml.acopl = am;
    }
    if (ml.contMod !== 'recorte' && R0.contorno && R0.contorno.ratio > 2) {
      var q0 = R0.qCont;
      ml.contMod = 'recorte';
      if (!ml.contTipo) ml.contTipo = 'recorte';
      d.exp.cont = d.exp.cont || 'contorno';
      var Rc = run(d);
      cam.push({
        k: 'cont',
        t:
          'Contorno: ' +
          (d0.malla.contMod === 'completa' ? 'columna completa' : (d0.malla.contornoPct || 50) + ' % de la columna') +
          ' (' +
          r2(q0) +
          ' kg/m) → recorte con cartuchos de baja densidad (' +
          r2(Rc.qCont) +
          ' kg/m).',
        p:
          'Recorte ≈ 90·Ø² kg/m (Holmberg): corta en la línea de diseño' +
          (R0.dano.sobre - Rc.dano.sobre >= 0.05
            ? ' y baja la sobreexcavación de ' + r2(R0.dano.sobre) + ' a ' + r2(Rc.dano.sobre) + ' m.'
            : '.')
      });
    }
    var tc = ml.taco / (ml.d / 1000);
    if (tc < 10 || tc > 22) {
      var nt = Math.round(((ml.d * 15) / 1000) * 20) / 20;
      cam.push({
        k: 'taco',
        t: 'Taco: ' + r2(ml.taco) + ' → ' + r2(nt) + ' m.',
        p: 'Taco de 10 a 22 veces el diámetro; 15 × ' + ml.d + ' mm evita el soplado sin dejar pata.'
      });
      ml.taco = nt;
    }
    var cl = claseRMR(d.roca.rmr),
      pm = PS[cl],
      ef = (+d.geom.eff || 90) / 100;
    if (pm && d.geom.L * ef > pm + 0.01) {
      var L0 = d.geom.L,
        nL = Math.round((pm / ef) * 100) / 100;
      d.geom.L = nL;
      cam.push({
        k: 'pase',
        t: 'Perforación: ' + r2(L0) + ' → ' + r2(nL) + ' m (avance ≈ ' + r2(pm) + ' m por disparo).',
        p:
          PS._src[cl] === 'mina'
            ? 'Estándar de la mina: en roca clase ' +
              cl +
              ' (RMR ' +
              d.roca.rmr +
              ') el avance máximo es ' +
              r2(pm) +
              ' m por disparo, con sostenimiento en cada ciclo.'
            : 'Roca clase ' +
              cl +
              ' (RMR ' +
              d.roca.rmr +
              '): el techo abierto debe sostenerse antes de su tiempo de autosoporte (Bieniawski 1989). Avance máximo ' +
              r2(pm) +
              ' m con sostenimiento en cada ciclo.'
      });
    }
    var R = run(d);
    if (R.Lmax < d.geom.L - 0.005 && !R.corte.cuna) {
      var n0 = d.corte.nAliv,
        ok = false;
      for (var n = n0 + 1; n <= 6 && !ok; n++) {
        d.corte.nAliv = n;
        R = run(d);
        ok = R.Lmax >= d.geom.L - 0.005;
      }
      if (ok)
        cam.push({
          k: 'corte',
          t: 'Arranque: ' + n0 + ' → ' + d.corte.nAliv + ' alivios de ' + d.corte.dAliv + ' mm.',
          p:
            'Con ' +
            n0 +
            ' alivio(s) el arranque rompe hasta ' +
            r2(run(Object.assign(cl0(d), { corte: Object.assign({}, d.corte, { nAliv: n0 }) })).Lmax) +
            ' m y se perforan ' +
            r2(d.geom.L) +
            ' m (Holmberg); con ' +
            d.corte.nAliv +
            ' rompe ' +
            r2(R.Lmax) +
            ' m.'
        });
      else {
        d.corte.nAliv = n0;
        R = run(d);
        var L1 = d.geom.L,
          nL2 = Math.floor(R.Lmax * 20) / 20;
        d.geom.L = nL2;
        cam.push({
          k: 'corte',
          t: 'Perforación: ' + r2(L1) + ' → ' + r2(nL2) + ' m.',
          p:
            'El arranque de ' +
            n0 +
            ' alivio(s) de ' +
            d.corte.dAliv +
            ' mm solo rompe ' +
            r2(R.Lmax) +
            ' m (Holmberg): perforar más deja tacos en el fondo.'
        });
      }
    }
    /* arranque con menos carga que la mínima de Holmberg: se busca el cambio más corto (explosivo de columna y, si el avance lo permite, menos alivios) que lo resuelva */
    var q1Mal = function (Rx) {
      return Rx.alertas.some(function (a) {
        return a.k === 'q1' && a.nivel === 'error';
      });
    };
    R = run(d);
    if (q1Mal(R) && !R.corte.cuna) {
      var bq = null,
        nA0 = d.corte.nAliv,
        exq = prodX(d.exp.id, cat) || CATALOGO[0];
      cat
        .filter(function (p) {
          return (
            p.id === exq.id ||
            (p.id !== 'contorno' &&
              !(
                d.roca.agua &&
                d.roca.agua !== 'seco' &&
                (p.agua === 'Nula' || (d.roca.agua === 'inundado' && p.agua === 'Baja'))
              ))
          );
        })
        .forEach(function (p) {
          for (var na = nA0; na >= Math.max(1, nA0 - 2); na--) {
            var x = cl0(d);
            x.corte.nAliv = na;
            x.malla.auto = true;
            if (p.id !== exq.id) {
              x.exp.id = p.id;
              x.exp.rho = null;
              x.malla.acopl = p.cart
                ? Math.floor(Math.min(1, ((p.cart[0] * 25.4) / x.malla.d) * 1.12) * 100) / 100
                : 0.9;
            }
            var Rx = run(x);
            if (q1Mal(Rx) || Rx.Lmax < x.geom.L - 0.005) continue;
            var sx =
              puntaje(Rx) +
              (p.id === exq.id ? 0 : p.pres !== exq.pres ? 6 : p.id.split('-')[0] === exq.id.split('-')[0] ? 0.5 : 4) +
              (nA0 - na) * 0.3;
            if (!bq || sx < bq.s - 1e-9) bq = { s: sx, x: x, R: Rx, p: p, na: na };
          }
        });
      if (bq) {
        var q1a = R.q1,
          qa = R.q;
        d.corte.nAliv = bq.na;
        d.exp.id = bq.x.exp.id;
        d.exp.rho = bq.x.exp.rho;
        d.malla.acopl = bq.x.malla.acopl;
        ml = d.malla;
        var tq = [];
        if (bq.p.id !== exq.id) tq.push(exq.nombre + ' → ' + bq.p.nombre);
        if (bq.na !== nA0) tq.push(nA0 + ' → ' + bq.na + ' alivios');
        ex = bq.p;
        R = bq.R;
        cam.push({
          k: 'q1',
          t: 'Carga del arranque: ' + tq.join('; ') + '.',
          p:
            'Con ' +
            r2(qa) +
            ' kg/m el arranque no llega al mínimo de Holmberg (' +
            r2(q1a) +
            ' kg/m) y puede congelarse. Así carga ' +
            r2(bq.R.q) +
            ' kg/m para un mínimo de ' +
            r2(bq.R.q1) +
            ' kg/m, y el corte sigue rompiendo ' +
            r2(bq.R.Lmax) +
            ' m.'
        });
      }
    }
    /* malla: diseño actual, automática (Langefors–Holmberg) y variantes de ±20 % sobre la automática; gana la de menos observaciones */
    var cur = cl0(d),
      Rcur = run(cur),
      best = { d: cur, R: Rcur, s: puntaje(Rcur), lbl: null };
    var au = cl0(d);
    au.malla.auto = true;
    var Ra = run(au),
      Bb = Ra.d.malla.B,
      Eb = Ra.d.malla.E,
      cands = [[au, 'automática']];
    /* burden acotado a 18–32 veces el diámetro (práctica de campo) y espaciamiento 1,15–1,25 · burden */
    var bLo = Math.ceil(((18 * ml.d) / 1000) * 20) / 20,
      bHi = Math.floor(((32 * ml.d) / 1000) * 20) / 20,
      seen = {};
    [0.8, 0.9, 1.1, 1.2]
      .map(function (f) {
        return [Math.round(Bb * f * 20) / 20, Eb / Bb];
      })
      .concat([
        [bHi, 1.15],
        [bHi, 1.25],
        [Math.round(((bLo + bHi) / 2) * 20) / 20, 1.2]
      ])
      .forEach(function (c) {
        var B = Math.min(bHi, Math.max(bLo, c[0])),
          Ex = Math.round(B * Math.min(1.5, Math.max(1, c[1])) * 20) / 20,
          k = B + '|' + Ex;
        if (seen[k]) return;
        seen[k] = 1;
        var x = cl0(d);
        x.malla.auto = false;
        x.malla.B = B;
        x.malla.E = Ex;
        cands.push([x, 'ajustada']);
      });
    cands.forEach(function (c) {
      var Rx = run(c[0]),
        sx = puntaje(Rx);
      if (excB(Rx) <= 0.3 && sx < best.s - 0.05) {
        best = { d: c[0], R: Rx, s: sx, lbl: c[1] };
      }
    });
    /* si el factor de carga sigue fuera del objetivo, se prueba otro explosivo de columna (menos o más energía por metro) */
    var fcOut = function (Rx) {
      return Rx.alertas.some(function (a) {
        return a.k === 'fc' && a.nivel === 'error';
      });
    };
    if (fcOut(best.R)) {
      var exB = null,
        alto = (best.R.fcEq || best.R.fc) > best.R.fcObj,
        en0 = best.R.q * (best.R.prod.rws || 100);
      cat
        .filter(function (p) {
          var qp =
            cargaLineal(ml.d, p.cart ? Math.min(1, ((p.cart[0] * 25.4) / ml.d) * 1.12) : 1, p.rho) * (p.rws || 100);
          return (
            (alto ? qp < en0 : qp > en0) &&
            !(
              d.roca.agua &&
              d.roca.agua !== 'seco' &&
              (p.agua === 'Nula' || (d.roca.agua === 'inundado' && p.agua === 'Baja'))
            )
          );
        })
        .forEach(function (p) {
          cands
            .filter(function (c, i) {
              return i === 0 || c[0].malla.B >= bHi - 0.001 || i === cands.length - 1;
            })
            .forEach(function (c) {
              var x = cl0(c[0]);
              x.exp.id = p.id;
              x.exp.rho = null;
              if (p.cart)
                x.malla.acopl = Math.min(
                  +x.malla.acopl || 0.9,
                  Math.floor(Math.min(1, ((p.cart[0] * 25.4) / x.malla.d) * 1.12) * 100) / 100
                );
              var Rx = run(x),
                sx = puntaje(Rx);
              if (!fcOut(Rx) && excB(Rx) <= 0.3 && !(q1Mal(Rx) && !q1Mal(best.R)) && sx < best.s - 0.5) {
                best = { d: x, R: Rx, s: sx, lbl: c[1] };
                exB = p;
              }
            });
        });
      if (exB)
        cam.push({
          k: 'exp',
          t: 'Explosivo de columna: ' + ex.nombre + ' → ' + exB.nombre + '.',
          p:
            'Con ' +
            ex.nombre +
            ' (' +
            r2(Rcur.q) +
            ' kg/m) el factor de carga queda fuera del objetivo para esta roca aun con la malla en su límite práctico; ' +
            exB.nombre +
            ' da ' +
            r2(best.R.q) +
            ' kg/m.'
        });
    }
    if (best.lbl) {
      var B0 = Rcur.d.malla.B,
        E0 = Rcur.d.malla.E;
      d = best.d;
      R = best.R;
      cam.push({
        k: 'malla',
        t:
          'Malla: burden ' +
          r2(B0) +
          ' → ' +
          r2(R.d.malla.B) +
          ' m, espaciamiento ' +
          r2(E0) +
          ' → ' +
          r2(R.d.malla.E) +
          ' m (' +
          Rcur.holes.length +
          ' → ' +
          R.holes.length +
          ' barrenos).',
        p:
          'Langefors–Holmberg con la roca (c = ' +
          r2(R.c) +
          ') y ' +
          r2(R.q) +
          ' kg/m de ' +
          R.prod.nombre +
          ': factor de carga ' +
          r2(Rcur.fcEq || Rcur.fc) +
          ' → ' +
          r2(R.fcEq || R.fc) +
          ' kg/m³ (objetivo ' +
          r2(R.fcObj * 0.7) +
          '–' +
          r2(R.fcObj * 1.3) +
          ').'
      });
    } else R = Rcur;
    if (R.serieCorta) {
      var sN = null;
      ['LP', 'ELEC'].forEach(function (k) {
        if (sN || k === d.tiempos.serie) return;
        var x = cl0(d);
        x.tiempos.serie = k;
        var Rs = run(x);
        if (!Rs.serieCorta && puntaje(Rs) < puntaje(R)) sN = { x: x, R: Rs, k: k };
      });
      if (sN) {
        cam.push({
          k: 'serie',
          t: 'Detonadores: ' + (SERIES[d.tiempos.serie] || {}).nombre + ' → ' + SERIES[sN.k].nombre + '.',
          p: 'La serie anterior no tiene números suficientes y los últimos barrenos saldrían juntos.'
        });
        d = sN.x;
        R = sN.R;
      }
    }
    if (
      R.alertas.some(function (a) {
        return a.k === 'vib' && a.nivel === 'error';
      }) &&
      d.tiempos.serie !== 'ELEC'
    ) {
      var x2 = cl0(d);
      x2.tiempos.serie = 'ELEC';
      var Rv = run(x2);
      if (puntaje(Rv) < puntaje(R)) {
        cam.push({
          k: 'vib',
          t: 'Detonadores: ' + (SERIES[d.tiempos.serie] || {}).nombre + ' → electrónicos.',
          p:
            'La carga por retardo da ' +
            Math.round(R.ppv) +
            ' mm/s; con un barreno por tiempo baja a ' +
            Math.round(Rv.ppv) +
            ' mm/s (límite ' +
            d.vibr.lim +
            ').'
        });
        d = x2;
        R = Rv;
      }
    }
    var resta = R.alertas.filter(function (a) {
      return a.nivel !== 'ok';
    });
    var notas = [];
    if (fcOut(R)) {
      var bdF = R.d.malla.B / (R.d.malla.d / 1000),
        alt = (R.fcEq || R.fc) > R.fcObj;
      notas.push(
        alt
          ? 'Energía alta para esta roca' +
              (bdF >= 30 ? ' con la malla ya en su límite práctico (burden ' + Math.round(bdF) + ' × Ø)' : '') +
              ': para bajarla usa cartuchos de menor diámetro espaciados con taco intermedio, o una broca más chica.'
          : 'Energía baja para esta roca: cierra la malla o usa un explosivo de mayor potencia.'
      );
    }
    var ne = function (Rx, n) {
        return Rx.alertas.filter(function (a) {
          return a.nivel === n;
        }).length;
      },
      e1 = ne(R, 'error'),
      e0 = ne(R0, 'error'),
      w1 = ne(R, 'aviso'),
      w0 = ne(R0, 'aviso');
    return {
      d: d,
      R: R,
      antes: R0,
      cambios: cam,
      resta: resta,
      notas: notas,
      mejora: cam.length > 0 && (e1 < e0 || (e1 === e0 && w1 < w0))
    };
  }
  var API = {
    kpiDisparo: kpiDisparo,
    kpiResumen: kpiResumen,
    KPIS: KPIS,
    REFS: REFS,
    formulasUsadas: formulasUsadas,
    variantesCuele: variantesCuele,
    revisionLit: revisionLit,
    cunaV: cunaV,
    lmaxPhi: lmaxPhi,
    phiNecesario: phiNecesario,
    CATALOGO: CATALOGO,
    SERIES: SERIES,
    CORTES: CORTES,
    CORTES_EN_FILA: CORTES_EN_FILA,
    defaults: defaults,
    disenar: disenar,
    sensibilidad: sensibilidad,
    comparar: comparar,
    planCarga: planCarga,
    materiales: materiales,
    arco: arco,
    perfilPts: perfilPts,
    numLbl: numLbl,
    area: area,
    area: area,
    dentro: dentro,
    ppv: ppv,
    qAdm: qAdm,
    ajustarVibracion: ajustarVibracion,
    eficienciaReal: eficienciaReal,
    paseDe: paseDe,
    fallaArranque: fallaArranque,
    corteAvance: corteAvance,
    cargaLineal: cargaLineal,
    cartuchoKg: cartuchoKg,
    kRoca: kRoca,
    LITO: LITO,
    CLASES: CLASES,
    rmrDe: rmrDe,
    claseDe: claseDe,
    dispersion: dispersion,
    lito: lito,
    factorA: factorA,
    optimizar: optimizar,
    cobertura: cobertura,
    PASE: PASE
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.SVE = API;
})(this);
