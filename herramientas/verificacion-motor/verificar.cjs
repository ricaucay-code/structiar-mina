/* Verificación independiente del motor de cálculo de Structiar Per&Vol.
   Cada fórmula se reprograma aquí desde su fuente (sin usar el código del motor) y se compara con lo que entrega el motor.
   Uso: node herramientas/verificacion-motor/verificar.cjs [--json salida.json]
   Fuentes: López Jimeno et al., Manual de perforación y voladura de rocas (Holmberg 1982; Langefors y Kihlström 1963);
   Persson, Holmberg y Lee (1994); Cunningham (1987); Barton et al. (1974); Bieniawski (1976, 1989); Potvin (1988). */
'use strict';
const path = require('path'),
  fs = require('fs');
const P = path.join(__dirname, '../../app/pro/');
const E = require(P + 'engine.js');
global.SVE = E;
const L = require(P + 'engine-lh.js');
const G = require(P + 'engine-geo.js');
const GM = require(P + 'engine-geomec.js');
const R_ = { grupos: [] };
let grupo = null;
function g(nombre, fuente) {
  grupo = { nombre, fuente, casos: 0, ok: 0, fallas: [], maxErr: 0 };
  R_.grupos.push(grupo);
}
function cmp(desc, motor, ref, tolRel = 1e-6, tolAbs = 1e-9) {
  grupo.casos++;
  const e = Math.abs(motor - ref),
    rel = e / Math.max(Math.abs(ref), 1e-12);
  if (!(isFinite(motor) && isFinite(ref)) || (e > tolAbs && rel > tolRel)) {
    grupo.fallas.push({ desc, motor, ref, errRel: rel });
    return false;
  }
  grupo.ok++;
  grupo.maxErr = Math.max(grupo.maxErr, e <= tolAbs ? 0 : rel);
  return true;
}
function si(desc, cond, info) {
  grupo.casos++;
  if (cond) {
    grupo.ok++;
    return true;
  }
  grupo.fallas.push({ desc, info });
  return false;
}
let seed = 12345;
const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  },
  U = (a, b) => a + (b - a) * rnd(),
  pick = a => a[Math.floor(rnd() * a.length)];
const PI = Math.PI;

/* ---------- referencias independientes ---------- */
const ref = {
  qLin: (dmm, acopl, rho) => (PI / 4) * Math.pow((dmm / 1000) * acopl, 2) * rho * 1000, // kg/m
  Lmax: phi => 0.15 + 34.1 * phi - 39.4 * phi * phi, // Holmberg (Ø2 en m)
  phiEq: (dmm, n) => (dmm / 1000) * Math.sqrt(n),
  Ep: Lp => 0.01 * Lp + 0.02, // desviación angular 10 mm/m + emboquille 20 mm
  Bsec: (W, q, s, d, c) => 0.088 * Math.sqrt((W * q * s) / (d * c)), // Holmberg, secciones 2+
  Wsig: (B, W) => Math.SQRT2 * (B + W / 2),
  q1: (d, a, phi, c, s) => (55 * d * Math.pow(a / phi, 1.5) * (a - phi / 2) * (c / 0.4)) / s, // concentración mínima 1.ª sección
  cbar: (c, B) => (B >= 1.4 ? c + 0.05 : c + 0.07 / B), // Langefors
  Blang: (q, s, cb, f, SB) => 0.9 * Math.sqrt((q * s) / (cb * f * SB)),
  ppv: (K, b, D, Q) => K * Math.pow(D / Math.sqrt(Q), -b),
  x50: (A, K, Q, rws) => A * Math.pow(K, -0.8) * Math.pow(Q, 1 / 6) * Math.pow(115 / rws, 19 / 30), // Kuz-Ram (cm)
  nCun: (B, dmm, SB, W, Lc, H) => (2.2 - (14 * B) / dmm) * Math.sqrt((1 + SB) / 2) * (1 - W / B) * (Lc / H),
  p80: (x50, n) => x50 * Math.pow(Math.log(5) / Math.log(2), 1 / n),
  qBarton: (rqd, jn, jr, ja, jw, srf) => (Math.max(10, rqd) / jn) * (jr / ja) * (jw / srf),
  rmrQ: q => 9 * Math.log(q) + 44,
  areaHerr: (W, H) => W * (H - W / 2) + (PI * W * W) / 8,
  perimHerr: (W, H) => 2 * (H - W / 2) + (PI * W) / 2,
  HR: (a, b) => (a * b) / (2 * (a + b))
};

/* ===== 1. Fórmulas básicas ===== */
g('Carga lineal del explosivo', 'q = π/4·(d·acoplamiento)²·ρ');
for (let i = 0; i < 500; i++) {
  const d = U(25, 115),
    a = U(0.5, 1),
    rho = U(0.8, 1.4);
  cmp(`d ${d.toFixed(1)} a ${a.toFixed(2)} ρ ${rho.toFixed(2)}`, E.cargaLineal(d, a, rho), ref.qLin(d, a, rho));
}
g('Avance máximo por alivio (Holmberg)', 'L = 0,15 + 34,1·Ø₂ − 39,4·Ø₂², Ø₂ = Ø·√n');
for (let i = 0; i < 500; i++) {
  const dA = U(51, 127),
    n = 1 + Math.floor(U(0, 4)),
    c = E.corteAvance(dA, n),
    ph = ref.phiEq(dA, n);
  cmp('Ø equivalente', c.phiEq, ph);
  if (ph <= 0.25) cmp(`Lmax Ø ${dA.toFixed(0)}×${n}`, c.Lmax, ref.Lmax(ph));
  const Lq = U(0.8, 4.5),
    pn = E.phiNecesario(Lq);
  if (pn)
    si(`Ø necesario para ${Lq.toFixed(2)} m es el mínimo`, ref.Lmax(pn) >= Lq - 1e-9 && ref.Lmax(pn - 0.001) < Lq);
}
g('Vibración: ley de propagación y carga admisible', 'PPV = K·(D/√Q)^−β; Q_adm despejado');
for (let i = 0; i < 500; i++) {
  const K = U(200, 2000),
    b = U(1.2, 2),
    D = U(10, 300),
    Q = U(0.5, 80),
    lim = U(10, 150);
  cmp('PPV', E.ppv(K, b, D, Q), ref.ppv(K, b, D, Q));
  cmp('PPV(Q_adm) = límite', ref.ppv(K, b, D, E.qAdm(K, b, D, lim)), lim, 1e-9);
}
g('Geometría de la sección', 'Rectángulo y herradura con bóveda semicircular (flecha = W/2)');
for (let i = 0; i < 300; i++) {
  const W = U(1.5, 8),
    H = U(W / 2 + 0.5, 9);
  cmp('área herradura', E.area({ forma: 'herradura', W, H }), ref.areaHerr(W, H));
  cmp('área rect', E.area({ forma: 'rect', W, H }), W * H);
}
g('Clasificación geomecánica', 'Q de Barton (1974); RMR = 9·ln Q + 44 (Bieniawski 1976)');
for (let i = 0; i < 300; i++) {
  const rqd = U(0, 100),
    jn = pick([0.5, 2, 3, 4, 6, 9, 12, 15, 20]),
    jr = pick([0.5, 1, 1.5, 2, 3, 4]),
    ja = pick([0.75, 1, 2, 3, 4, 6, 8]),
    jw = pick([1, 0.66, 0.5, 0.33]),
    srf = pick([1, 2.5, 5, 10]);
  const q = GM.qBarton({ rqd, jn, jr, ja, jw, srf }).q,
    qr = ref.qBarton(rqd, jn, jr, ja, jw, srf);
  cmp('Q', q, qr);
  cmp('RMR(Q)', GM.rmrDeQ(qr), ref.rmrQ(qr));
  cmp('Q(RMR(Q))', GM.qDeRmr(ref.rmrQ(qr)), qr, 1e-9);
}

/* ===== 2. Diseño de frente completo: se recalcula cada paso ===== */
const formas = ['herradura', 'rect'],
  cortes = ['quemado2', 'quemado1', 'quemadoH'],
  exps = ['emul-cart', 'emul-cart-15', 'dinamita-sg', 'dinamita-g', 'anfo', 'emul-granel'];
const casos = [];
for (let i = 0; i < 400; i++) {
  const d = E.defaults();
  d.geom.forma = pick(formas);
  d.geom.W = +U(2.1, 5.5).toFixed(1);
  d.geom.H = +Math.max(d.geom.W * 0.8, U(2.1, 5.5)).toFixed(1);
  d.geom.L = +U(1.2, 4).toFixed(2);
  d.malla.d = pick([32, 36, 38, 41, 45, 51]);
  d.corte.tipo = pick(cortes);
  d.corte.nAliv = 1 + Math.floor(U(0, 4));
  d.corte.dAliv = pick([64, 76, 89, 102, 127]);
  /* un tercio sin disposición: así se guardaban los diseños anteriores y deben calcularse igual */
  if (i % 3 === 0) delete d.corte.disp;
  else d.corte.disp = ['auto', 'rombo', 'cuadrado', 'triangulo'][i % 4];
  d.roca.rmr = Math.round(U(20, 90));
  d.roca.ucs = Math.round(U(20, 220));
  d.roca.estructura = pick(['masiva', 'moderada', 'fracturada']);
  d.exp.id = pick(exps);
  casos.push(d);
}
const DIS = casos.map(d => ({ d, R: E.disenar(d, E.CATALOGO) }));
g(
  'Burden de Langefors por zona',
  'B = 0,9·√(q·s / (c̄·f·S/B)), c̄ = c + 0,05 (B ≥ 1,4) o c + 0,07/B; práctico B − (0,05 + 0,03·L)'
);
DIS.forEach(({ R }) => {
  const q = R.q,
    s = R.prod.rws / 100,
    c = R.c,
    ep = 0.05 + 0.03 * R.d.geom.L;
  cmp('error de perforación', R.errP, ep);
  R.zonasH.forEach(z => {
    let B = ref.Blang(q, s, c + 0.05, z.f, z.sb);
    for (let k = 0; k < 30; k++) B = ref.Blang(q, s, ref.cbar(c, B), z.f, z.sb);
    cmp(z.zona + ' Bmáx', z.Bmax, B, 2e-3);
    cmp(z.zona + ' B práctico', z.B, Math.max(0.25, B - ep), 3e-3);
    cmp(z.zona + ' E = S/B·B', z.E, z.B * z.sb, 1e-9);
  });
});
g('Malla automática', 'B = burden práctico redondeado hacia abajo a 5 cm; E = 1,15·B a 5 cm');
DIS.forEach(({ R }) => {
  const m = R.d.malla;
  cmp('B auto', m.B, Math.max(0.3, Math.floor(R.Bsug * 20 + 1e-6) / 20));
  cmp('E auto', m.E, Math.max(0.3, Math.round(m.B * 1.15 * 20) / 20));
});
g(
  'Cuele de barrenos paralelos (Holmberg)',
  'a = 1,5·Ø₂ (mín. 4·d); B = 0,088·√(W·q·s/(d·c)) − E_p, B ≤ 2·W; W siguiente = √2·(B + W/2); se agregan secciones hasta W ≥ √L'
);
DIS.forEach(({ d, R }) => {
  const C = R.corte;
  if (!C.secs || C.cuna) return;
  const dh = d.malla.d / 1000,
    s = R.prod.rws / 100,
    Lp = R.d.geom.L,
    ep = ref.Ep(Lp),
    sepA = (d.corte.dAliv / 1000) * 1.15,
    na = d.corte.nAliv;
  const nueva = d.corte.disp && d.corte.tipo !== 'quemadoH';
  const a1 = Math.max(1.5 * R.phiEq, 4 * dh) + (!nueva && na > 1 ? sepA * 0.25 : 0);
  if (nueva) {
    /* medido sobre la malla: todos los cargados a la misma distancia del centro y a 1,5·Ø o más del alivio más cercano */
    const D = d.corte.dAliv / 1000,
      vacios = R.holes.filter(h => h.t === 'alivio'),
      alVacio = R.holes
        .filter(h => h.t === 'arranque' && h.sec === 1)
        .map(h => Math.min(...vacios.map(v => Math.hypot(v.x - h.x, v.y - h.y))));
    si('cargado a 1,5·Ø o más del alivio', Math.min(...alVacio) >= 1.5 * D - 1e-6, { alVacio, D });
    si('ningún cargado lejos del vacío', Math.max(...alVacio) <= Math.max(2.5 * D, 4 * dh) + 1e-6, { alVacio, D });
    si('1.ª sección a 1,5·Ø₂ o lo mínimo para no pegarse al alivio', C.secs[0].dist >= a1 - 1e-9);
    si('no se aleja sin necesidad', C.secs[0].dist < a1 + 1e-9 || Math.min(...alVacio) < 1.5 * D + 0.0011, {
      dist: C.secs[0].dist,
      a1
    });
  } else cmp('a (1.ª sección)', C.secs[0].dist, a1, 1e-9);
  cmp('W1 = a·√2', C.secs[0].W, C.secs[0].dist * Math.SQRT2, 1e-9);
  for (let k = 1; k < C.secs.length; k++) {
    const W = C.secs[k - 1].W,
      Bt = ref.Bsec(W, R.q, s, dh, R.c),
      Bp = Math.max(0.15, Math.min(2 * W, Bt) - ep);
    cmp(`B sección ${k + 1}`, C.secs[k].B, Bp, 1e-9);
    cmp(`W sección ${k + 1}`, C.secs[k].W, ref.Wsig(Bp, W), 1e-9);
    si(`B ≤ 2·W sección ${k + 1}`, C.secs[k].B <= 2 * W + 1e-9);
  }
  const maxS = d.corte.tipo === 'quemado1' ? 1 : d.corte.tipo === 'quemadoH' ? 3 : 4,
    last = C.secs[C.secs.length - 1];
  si('regla de parada √L', C.secs.length === maxS || last.W >= Math.sqrt(Lp) - 1e-9, {
    n: C.secs.length,
    W: last.W,
    raiz: Math.sqrt(Lp)
  });
  if (C.secs.length > 1) si('no sobra una sección', C.secs[C.secs.length - 2].W < Math.sqrt(Lp) + 1e-9);
  cmp('Lmax del corte', R.Lmax, ref.Lmax(Math.min(0.25, Math.max(0.02, R.phiEq))), 1e-9);
});
g(
  'Concentración mínima en la 1.ª sección del cuele (Holmberg)',
  'q₁ = 55·d·(a/Ø₂)^1,5·(a − Ø₂/2)·(c/0,4)/s; la carga disponible debe alcanzarla o el motor debe avisar'
);
DIS.forEach(({ d, R }) => {
  const C = R.corte;
  if (!C.secs || C.cuna) return;
  const a = C.secs[0].dist,
    q1 = ref.q1(d.malla.d / 1000, a, R.phiEq, R.c, R.prod.rws / 100),
    av = R.alertas.find(x => x.k === 'q1');
  si(`q ${R.q.toFixed(2)} ≥ q₁ ${q1.toFixed(2)} kg/m, o aviso`, R.q >= q1 - 1e-9 || (av && av.nivel !== 'ok'), {
    q: R.q,
    q1
  });
});
g(
  'Contorno con recorte',
  'E = 15·d redondeado a 5 cm (precorte 10·d); q mínimo = 90·d² kg/m (Persson, Holmberg y Lee). Reparto por tramos con n entero: el vecino más cercano queda entre 0,6·E y 1,4·E (lado corto = más barrenos, conservador)'
);
DIS.forEach(({ d, R }) => {
  const dm = d.malla.d / 1000;
  cmp('q mínimo de recorte', R.qMin, 90 * dm * dm, 1e-9);
  const cont = R.holes.filter(h => h.t === 'contorno');
  if (cont.length > 2) {
    const espC = Math.max(0.25, Math.floor((R.d.malla.contTipo === 'precorte' ? 10 : 15) * dm * 20 + 1e-6) / 20);
    cont.forEach((a, i) => {
      let m = 1e9;
      cont.forEach((b, j) => {
        if (j !== i) m = Math.min(m, Math.hypot(a.x - b.x, a.y - b.y));
      });
      si(
        `vecino de contorno entre 0,6 y 1,4·${espC} m`,
        m >= 0.6 * espC - 1e-6 && (m <= 1.4 * espC + 1e-6 || R.d.geom.W < 30 * dm),
        {
          m,
          espC,
          W: R.d.geom.W,
          H: R.d.geom.H,
          f: R.d.geom.forma,
          d: R.d.malla.d,
          g: a.g,
          x: +a.x.toFixed(2),
          y: +a.y.toFixed(2),
          ct: R.d.malla.contTipo
        }
      );
    });
  }
});
g(
  'Balance del disparo',
  'Σ kg por barreno = total; volumen = área·L·eficiencia; factor de carga = kg/volumen; toneladas = volumen·densidad'
);
DIS.forEach(({ d, R }) => {
  const cg = R.holes.filter(h => h.t !== 'alivio');
  cmp(
    'kg total',
    R.kg,
    cg.reduce((s, h) => s + h.kg, 0),
    1e-9
  );
  si('barrenos cargados', R.nCarg === cg.filter(h => h.kg > 0).length, { nCarg: R.nCarg });
  const A = E.area(R.d.geom),
    av = (R.d.geom.L * R.d.geom.eff) / 100;
  cmp('área', R.A, A, 1e-9);
  cmp('volumen', R.vol, A * av, 1e-9);
  cmp('factor de carga', R.fc, R.kg / (A * av), 1e-9);
  cmp('toneladas', R.ton, A * av * d.roca.dens, 1e-9);
  cg.forEach(h => {
    const taco = h.t === 'zapatera' ? R.d.malla.zapTaco : R.d.malla.taco;
    si('columna + taco ≤ perforación', (h.col || 0) + taco <= R.d.geom.L + 0.01, { t: h.t, col: h.col });
  });
  cg.filter(h => h.cart && h.t !== 'contorno').forEach(h => {
    const p = E.CATALOGO.find(x => x.id === h.prod),
      kc = p && p.cart ? (PI / 4) * Math.pow(p.cart[0] * 0.0254, 2) * p.cart[1] * 0.0254 * p.rho * 1000 : 0;
    if (kc)
      si(
        'cartuchos ≈ kg/kg por cartucho (±½ cartucho)',
        Math.abs(h.cart * kc - (h.kg - (h.cebo || 0))) <= 0.5 * kc + 1e-6,
        { t: h.t, cart: h.cart, kg: h.kg, kc }
      );
  });
});
g(
  'Barrenos dentro de la sección y sin choques',
  'todos los barrenos dentro del perfil; ninguno a menos de 0,25 m de otro (salvo alivios y cuele)'
);
DIS.forEach(({ R }) => {
  const gg = R.d.geom;
  R.holes.forEach(h =>
    si('dentro del perfil', E.dentro(gg, h.x, h.y, 0) || h.t === 'alivio', { t: h.t, x: h.x, y: h.y })
  );
  const hs = R.holes.filter(h => h.t !== 'alivio');
  for (let i = 0; i < hs.length; i++)
    for (let j = i + 1; j < hs.length; j++) {
      if (hs[i].t === 'arranque' && hs[j].t === 'arranque') continue;
      const dd = Math.hypot(hs[i].x - hs[j].x, hs[i].y - hs[j].y);
      if (dd < 0.2) si('separación ≥ 0,20 m', false, { a: hs[i].t, b: hs[j].t, d: dd });
    }
});
g(
  'Fragmentación Kuz-Ram',
  'X50 = A·K^−0,8·Q^(1/6)·(115/RWS)^(19/30); n de Cunningham (1987); P80 = X50·(ln5/ln2)^(1/n)'
);
DIS.forEach(({ d, R }) => {
  const K = R.fc,
    Q = R.nCarg ? R.kg / R.nCarg : 0,
    x = ref.x50(R.frag.A, K, Q, R.prod.rws);
  cmp('X50', R.frag.X50, x, 1e-9);
  const m = R.d.malla,
    n = Math.min(
      2.2,
      Math.max(0.6, ref.nCun(m.B, m.d, m.E / m.B, 0.05 * m.B, Math.max(0.1, R.d.geom.L - m.taco), R.d.geom.L))
    );
  cmp('n', R.frag.n, n, 1e-9);
  cmp('P80', R.frag.P80, ref.p80(x, n), 1e-9);
});
g('Vibración del disparo', 'PPV con la carga máxima por retardo del diseño');
DIS.forEach(({ d, R }) => {
  const v = R.d.vibr || d.vibr;
  if (R.kgRet && R.kgRet.nom > 0) cmp('PPV', R.ppv, ref.ppv(v.K, v.beta, v.dist, R.kgRet.nom), 1e-6);
});
g('Robustez', '400 diseños al azar: sin NaN ni infinitos y con estado definido');
DIS.forEach(({ R }) => {
  for (const k of ['A', 'vol', 'kg', 'fc', 'q', 'Bmax', 'Bsug', 'Lmax', 'ppv']) {
    si(k + ' finito', isFinite(R[k]), { k, v: R[k] });
  }
  si('estado', ['conforme', 'ajuste menor', 'revisar'].includes(R.estado), R.estado);
  si('X50 finito', isFinite(R.frag.X50) && isFinite(R.frag.P80));
});

/* ===== 3. Monotonía física ===== */
g(
  'Tendencias físicas',
  'roca más competente → c mayor → burden menor; sección mayor → factor de carga menor; alivio mayor → avance máximo mayor; más distancia → menos vibración'
);
for (let i = 0; i < 60; i++) {
  const d = E.defaults();
  d.geom.W = +U(2.4, 5).toFixed(1);
  d.geom.H = d.geom.W;
  const r1 = E.disenar(
      Object.assign(JSON.parse(JSON.stringify(d)), { roca: Object.assign({}, d.roca, { rmr: 30 }) }),
      E.CATALOGO
    ),
    r2 = E.disenar(
      Object.assign(JSON.parse(JSON.stringify(d)), { roca: Object.assign({}, d.roca, { rmr: 80 }) }),
      E.CATALOGO
    );
  si('c(RMR 80) > c(RMR 30)', r2.c > r1.c);
  si('Bmáx(RMR 80) < Bmáx(RMR 30)', r2.Bmax < r1.Bmax);
  si('barrenos(RMR 80) ≥ barrenos(RMR 30)', r2.holes.length >= r1.holes.length, {
    a: r1.holes.length,
    b: r2.holes.length
  });
  const dS = JSON.parse(JSON.stringify(d));
  dS.geom.W = d.geom.W + 1.5;
  dS.geom.H = d.geom.H + 1.5;
  const rS = E.disenar(dS, E.CATALOGO),
    r0 = E.disenar(d, E.CATALOGO);
  si('factor de carga: sección mayor → menor', rS.fcEq < r0.fcEq + 0.05, { chica: r0.fcEq, grande: rS.fcEq });
}
for (let p = 0.05; p < 0.25; p += 0.005)
  si(
    'Lmax crece con Ø₂',
    ref.Lmax(p + 0.005) > ref.Lmax(p) && E.corteAvance((p + 0.005) * 1000, 1).Lmax > E.corteAvance(p * 1000, 1).Lmax
  );
for (let D = 10; D < 300; D += 10)
  si('PPV baja con la distancia', E.ppv(1140, 1.6, D + 10, 10) < E.ppv(1140, 1.6, D, 10));

/* ===== 4. Taladros largos ===== */
g(
  'Taladros largos: Mathews y radio hidráulico',
  'N′ = Q′·A·B·C; RH = área/perímetro de la caja (largo × alto inclinado)'
);
for (let i = 0; i < 200; i++) {
  const d = L.defaultsLH();
  d.veta.q = U(0.5, 40);
  d.veta.A = U(0.1, 1);
  d.veta.B = U(0.2, 1);
  d.veta.C = U(2, 8);
  d.veta.dip = U(45, 90);
  d.bloque.H = U(8, 25);
  d.bloque.largo = U(10, 80);
  const M = L.mathews(d),
    alto = d.bloque.H / Math.sin((d.veta.dip * PI) / 180);
  cmp("N'", M.Np, d.veta.q * d.veta.A * d.veta.B * d.veta.C, 1e-9);
  cmp('RH', M.HR, ref.HR(d.bloque.largo, alto), 1e-9);
}
g(
  'Optimizador',
  'Secciones de 5×4,5 a 9×5,5 m con cartucho delgado: sin errores, burden ≤ 1,3·sugerido, carga ≥ 0,7·objetivo, no cambia el diseño recibido'
);
for (const [W, H] of [
  [5, 4.5],
  [7, 5],
  [9, 5.5]
])
  for (const Q of [1, 9, 32])
    for (const id of ['anfo', 'emul-cart'])
      for (const agua of ['seco', 'inundado']) {
        const x = E.defaults();
        Object.assign(x.geom, { forma: 'rect', W, H, L: 3.9 });
        x.malla.d = 45;
        Object.assign(x.corte, { dAliv: 102, nAliv: 3 });
        Object.assign(x.roca, { rmr: 9 * Math.log(Q) + 44, ucs: 100, q: Q, cModo: 'qrcs', dens: 3.3, agua });
        x.exp.id = id;
        const antes = JSON.stringify(x),
          o = E.optimizar(x),
          R = o.R,
          n = `${W}x${H} Q${Q} ${id} ${agua}`;
        si('sin errores ' + n, !R.alertas.some(a => a.nivel === 'error'), {
          e: R.alertas.filter(a => a.nivel === 'error').map(a => a.k)
        });
        si('burden ' + n, R.d.malla.B <= 1.3 * R.Bsug + 1e-9, { B: R.d.malla.B, s: R.Bsug });
        si('carga ' + n, (R.fcEq || R.fc) >= 0.7 * R.fcObj, { fc: R.fc, o: R.fcObj });
        si('avance ' + n, R.Lmax >= R.d.geom.L - 0.006, { L: R.Lmax });
        si('entrada intacta', JSON.stringify(x) === antes);
        if (agua === 'inundado') si('resiste agua ' + n, !['Nula', 'Baja'].includes(R.prod.agua), { p: R.prod.id });
      }

g('Taladros largos: anillo', 'kg del anillo = Σ kg de taladros; factor de potencia = kg/t; Kuz-Ram del anillo');
for (let i = 0; i < 120; i++) {
  const d = L.defaultsLH();
  d.veta.w = +U(1, 12).toFixed(1);
  d.veta.dip = Math.round(U(55, 90));
  d.perf.d = pick([64, 76, 89, 102]);
  d.veta.rmr = Math.round(U(30, 80));
  d.perf.auto = rnd() < 0.5;
  const R = L.disenarLH(d);
  cmp(
    'kg anillo',
    R.A.kg,
    R.A.holes.reduce((s, h) => s + h.kg, 0),
    1e-9
  );
  cmp('t anillo', R.tonAn, R.Z.area * R.d.perf.B * R.d.bloque.densMin, 1e-9);
  cmp('kg/t', R.pfAn, R.A.kg / R.tonAn, 1e-9);
  si('sin NaN', [R.pfAn, R.dil, R.frag.X50, R.frag.P80].every(isFinite), { pf: R.pfAn, dil: R.dil });
  const an = R.A,
    carg = an.holes.filter(h => h.kg > 0),
    K = an.kg / (R.Z.area * R.d.perf.B),
    Q = an.kg / carg.length;
  if (carg.length && !(+(R.d.frag || {}).A > 0))
    cmp('X50 anillo', R.frag.X50, ref.x50(R.frag.A, K, Q, R.prod.rws || 100), 1e-9);
}

/* ---------- resumen ---------- */
let tc = 0,
  to = 0;
console.log('\nVerificación independiente del motor · Structiar Per&Vol\n');
R_.grupos.forEach(x => {
  tc += x.casos;
  to += x.ok;
  console.log(
    (x.fallas.length ? '✗' : '✓') +
      ' ' +
      x.nombre +
      ' — ' +
      x.ok +
      '/' +
      x.casos +
      (x.maxErr ? '  (error relativo máx. ' + x.maxErr.toExponential(1) + ')' : '')
  );
  x.fallas
    .slice(0, 4)
    .forEach(f =>
      console.log(
        '    · ' + f.desc + '  ' + JSON.stringify(f.info !== undefined ? f.info : { motor: f.motor, ref: f.ref })
      )
    );
});
console.log('\nTotal: ' + to + ' de ' + tc + ' comprobaciones correctas');
R_.total = { casos: tc, ok: to, fecha: new Date().toISOString().slice(0, 10) };
const ix = process.argv.indexOf('--json');
if (ix > 0) fs.writeFileSync(process.argv[ix + 1], JSON.stringify(R_, null, 1));
process.exitCode = to === tc ? 0 : 1;
