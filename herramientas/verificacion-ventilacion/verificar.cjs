/* Verificación independiente del motor de ventilación. Uso: node verificar.cjs */
require('../../app/vent/engine-vent.js');
const V = globalThis.VENT;
let ok = 0,
  mal = 0;
function t(n, a, b, tol) {
  const e = Math.abs(a - b) <= (tol == null ? 1e-6 : tol) * Math.max(1, Math.abs(b));
  if (e) ok++;
  else {
    mal++;
    console.log('FALLA', n, a, '≠', b);
  }
}
let s = 7;
const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
/* caso publicado (tesis UNSCH, cuerpo a 3250 msnm): 9 personas, 14,67 m², 30 m/min, 358 HP efectivos → 1793 m³/min */
const pe = V.criterios('PE');
let r = V.reqMina({ msnm: 3250, labores: [{ pers: 9, A: 14.67, temp: 26, eq: [{ hp: 358 }] }] }, pe);
t('QTr', r.QTr, 45);
t('QTe', r.QTe, 440.1);
t('QEq', r.QEq, 1074);
t('QTo publicado', r.Qnorma, 1793.1, 2e-3);
[
  [0, 3],
  [1500, 3],
  [1501, 4],
  [3000, 4],
  [3001, 5],
  [4000, 5],
  [4001, 6]
].forEach(x => t('persona PE ' + x[0], V.porPersona(pe, x[0]), x[1]));
const co = V.criterios('CO');
t('CO 1500', V.porPersona(co, 1500), 3);
t('CO 1501', V.porPersona(co, 1501), 6);
t('CO diésel', V.reqLabor({ A: 9, eq: [{ hp: 100, dm: 80, fu: 50 }] }, co, 0).qd, 240);
[
  [0, 0],
  [19, 0],
  [20, 0.6],
  [40, 0.6],
  [41, 1],
  [70, 1],
  [71, 1.25]
].forEach(x => t('madera ' + x[0], V.factorMadera(pe, x[0]), x[1]));
/* criterios: referencia internacional contra piso de cada país */
const N = globalThis.NORMAS_MINA,
  B = (n, c) => {
    if (c) ok++;
    else {
      mal++;
      console.log('FALLA', n);
    }
  };
[
  [0, 3],
  [1500, 3],
  [1501, 4],
  [3000, 4],
  [3001, 5],
  [4000, 5],
  [4001, 6]
].forEach(x => t('persona EC ' + x[0], V.porPersona(V.criterios('EC', {}, 'int'), x[0]), x[1]));
Object.keys(N.PAIS).forEach(p => {
  [0, 1500, 2500, 3500, 4500].forEach(z =>
    Object.keys(N.C).forEach(k => {
      const e = N.efectivo(k, p, z),
        f = N.piso(p, k, z),
        i = N.C[k].int,
        s = N.C[k].s;
      if (!e) return B('vacío ' + k, !i && !f);
      if (s === 'min')
        B(
          'más exigente ' + p + k,
          (!f || e.v >= f.v) && (!i || e.v >= i.v) && ((f && e.v === f.v) || (i && e.v === i.v))
        );
      if (s === 'max')
        B(
          'más exigente ' + p + k,
          (!f || e.v <= f.v) && (!i || e.v <= i.v) && ((f && e.v === f.v) || (i && e.v === i.v))
        );
    })
  );
  const a = V.criterios(p, {}, 'int'),
    b = V.criterios(p, {}, 'pais');
  for (let q = 0; q < 60; q++) {
    const l = {
        A: 4 + 30 * rnd(),
        pers: Math.floor(12 * rnd()),
        temp: 15 + 20 * rnd(),
        exp: rnd() < 0.5 ? 'anfo' : 'emul',
        eq: [{ hp: 300 * rnd(), dm: 50 + 50 * rnd(), fu: 30 + 70 * rnd() }]
      },
      z = 4500 * rnd();
    B('internacional ≥ país ' + p, V.reqLabor(l, a, z).q >= V.reqLabor(l, b, z).q - 1e-9);
  }
});
const ei = V.criterios('EC', {}, 'int'),
  pi = V.criterios('PE', {}, 'int');
t('NO2 PE int', pi.no2, 0.2);
t('NO2 PE ley', V.criterios('PE').no2, 3);
t('balance PE', pi.balance, 10);
t('vmin PE', pi.vmin, 20);
t('vmax CO', V.criterios('CO', {}, 'int').vmax, 150);
t('vmax CO ley', V.criterios('CO').vmax, 360);
t('diésel de placa', V.reqLabor({ A: 9, eq: [{ hp: 100, n: 2, dm: 80, fu: 50 }] }, pi, 0).qd, 566);
t('diésel ley PE', V.reqLabor({ A: 9, eq: [{ hp: 100, n: 2, dm: 80, fu: 50 }] }, pe, 0).qd, 240);
t('placa cubre Ontario', Math.max(0, 0.06 * 60 * N.HPKW - ei.hpn), 0);
B(
  'avisa bajo el piso',
  V.criterios('PE', { no2: 4 }, 'int').bajo.no2 && !V.criterios('PE', { no2: 1 }, 'int').bajo.no2
);
[
  ['din-viv', 0, 5],
  ['din-viv', 10, 5],
  ['din-viv', 30, 10],
  ['din-viv', 50, 15],
  ['din-viv', 75, 17.5],
  ['din-viv', 200, 20],
  ['din-ind', 30, 30],
  ['din-sens', 100, 10],
  ['usbm-yeso', 0, 12.7],
  ['usbm-yeso', 40, 12.7],
  ['usbm-panel', 41, 50.8]
].forEach(x => t(x[0] + x[1], N.ppvLim(x[0], x[1], 50), x[2]));
t('817 cerca', N.ppvLim('us817', 0, 90), 31.8);
t('817 medio', N.ppvLim('us817', 0, 900), 25.4);
t('817 lejos', N.ppvLim('us817', 0, 2000), 19.1);
let ev = V.evalua({ v: 30, temp: 34, bh: 31, A: 9 }, null, V.criterios('CO', {}, 'int'));
B(
  'temperatura efectiva CO',
  ev.al.some(x => /efectiva de 31,4/.test(x.t) && x.n === 'error')
);
B(
  'bulbo húmedo',
  ev.al.some(x => /Bulbo húmedo/.test(x.t))
);
B('hollín', V.evalua({ dpm: 0.11 }, null, pi).niv === 'error');
/* sección medida y velocidad mínima */
for (let i = 0; i < 200; i++) {
  const w = 2 + 4 * rnd(),
    h = 2 + 3 * rnd(),
    b = { forma: ['arco', 'rect', 'circ'][i % 3], w, h, L: 100, sup: 'tip' },
    A = V.area(b),
    Pm = V.perim(b);
  t('misma sección, misma R', V.resistencia({ ...b, Am: A, Pm }, 1.1), V.resistencia(b, 1.1));
  t('perímetro escala con la raíz', V.perim({ ...b, Am: 4 * A }), 2 * Pm);
  t(
    'R con sección medida',
    V.resistencia({ ...b, Am: A * 1.2, Pm: Pm * 1.1 }, 1.2),
    (V.kDe('tip') * Pm * 1.1 * 100) / Math.pow(A * 1.2, 3)
  );
  const s0 = 40 + Math.floor(70 * rnd());
  t(
    'velocidad mínima',
    V.velMin(s => s >= s0),
    s0
  );
}
B('velocidad imposible', V.velMin(() => false) === null);
t(
  'velocidad piso',
  V.velMin(() => true),
  40
);
t(
  'velocidad techo',
  V.velMin(s => s >= 110),
  110
);
/* tendencia: recta exacta, dato atípico, ruido sin tendencia y dirección */
for (let i = 0; i < 100; i++) {
  const b = 0.5 + 5 * rnd(),
    a = 300 + 100 * rnd(),
    p = Array.from({ length: 8 }, (_, d) => [d * 2, a - b * d * 2]),
    r = V.tendencia(p, a - b * 24, -1);
  t('días hasta el mínimo', r.dias, 10);
  t('no sube', V.tendencia(p, 999, 1) === null ? 1 : 0, 1);
}
{
  const p = Array.from({ length: 9 }, (_, d) => [d, 300 - 4 * d]);
  p[4][1] = 600;
  t('resiste un dato malo', V.tendencia(p, 248, -1).b, -4);
}
B(
  'pocas lecturas',
  V.tendencia(
    [
      [0, 9],
      [2, 8],
      [4, 7],
      [6, 6]
    ],
    1,
    -1
  ) === null
);
B(
  'ya pasó',
  V.tendencia(
    [
      [0, 9],
      [1, 8],
      [2, 7],
      [3, 6],
      [4, 5]
    ],
    6,
    -1
  ).dias === 0
);
{
  let f = 0;
  for (let i = 0; i < 2000; i++)
    if (
      V.tendencia(
        Array.from({ length: 12 }, (_, d) => [d, rnd()]),
        -9,
        -1
      )
    )
      f++;
  console.log('falsas alarmas con ruido: ' + (f / 20).toFixed(1) + ' %');
  B('falsas alarmas', f / 2000 < 0.075);
}
/* sin diésel manda el explosivo si es mayor; con diésel no entra */
r = V.reqMina({ msnm: 0, labores: [{ pers: 2, A: 10, exp: 'anfo' }] }, pe);
t('explosivo', r.QT1, 250);
r = V.reqMina({ msnm: 0, labores: [{ pers: 2, A: 10, exp: 'anfo', eq: [{ hp: 10 }] }] }, pe);
t('sin explosivo', r.QT1, 36);
t('densidad 0 m', V.densidad(0, 15), 1.225, 1e-3);
t('densidad 3000 m', V.densidad(3000, -4.5), 0.9093, 2e-3);
/* red: serie, paralelo y ventilador de curva contra solución exacta */
const rama = (id, a, b, R, x) => Object.assign({ id, a, b, A: 10, P: 12, L: 0, Rx: R }, x);
let net = {
  nodos: [{ id: 's', sup: 1 }, { id: 'a' }, { id: 'b' }, { id: 'e', sup: 1 }],
  ramas: [
    rama('in', 's', 'a', 0.2),
    rama('p1', 'a', 'b', 0.5),
    rama('p2', 'a', 'b', 2),
    rama('out', 'b', 'e', 0.3, { fan: { tipo: 'fijo', q: 30 } })
  ]
};
let S = V.resolver(net, {});
t('paralelo 1', S.ramas.p1.q, 20);
t('paralelo 2', S.ramas.p2.q, 10);
t('presión fija', S.ramas.out.fan, 0.2 * 900 + 0.5 * 400 + 0.3 * 900);
net.ramas[3].fan = { tipo: 'curva', p0: 1500, qm: 60 };
S = V.resolver(net, {});
const Req = 0.2 + 0.3 + (0.5 * 4) / 9;
t('punto de operación', S.ramas.out.q, Math.sqrt(1500 / (Req + 1500 / 3600)), 1e-6);
/* tiro natural: columna de 200 m, interior más caliente */
net = {
  nodos: [
    { id: 's', sup: 1, z: 0 },
    { id: 'm', z: 0 },
    { id: 't', sup: 1, z: 200 }
  ],
  ramas: [rama('g', 's', 'm', 0.1), rama('c', 'm', 't', 0.4)]
};
S = V.resolver(net, { msnm: 0, tExt: 10, tInt: 22 });
t('tiro natural', S.ramas.c.q, Math.sqrt((9.81 * 200 * (V.densidad(0, 10) - V.densidad(0, 22))) / 0.5), 1e-6);
if (!(S.ramas.c.q > 0)) {
  mal++;
  console.log('sentido del tiro');
}
S = V.resolver(net, { msnm: 0, tExt: 30, tInt: 22 });
if (S.ramas.c.q < 0) ok++;
else {
  mal++;
  console.log('no invierte');
}
/* redes aleatorias: masa en nodos y energía en cada rama, recalculadas aquí sin usar los residuos del motor */
let noConv = 0;
for (let k = 0; k < 2000; k++) {
  const n = 4 + Math.floor(rnd() * 14),
    N = [
      { id: 'n0', sup: 1, z: 0 },
      { id: 'n1', sup: 1, z: rnd() * 300 }
    ];
  for (let i = 2; i < n; i++) N.push({ id: 'n' + i, z: -rnd() * 400 });
  const B = [];
  for (let i = 1; i < n; i++) B.push(rama('t' + i, 'n' + Math.floor(rnd() * i), 'n' + i, Math.pow(10, -3 + 4 * rnd())));
  for (let i = 0; i < n; i++) {
    const a = Math.floor(rnd() * n),
      b = Math.floor(rnd() * n);
    if (a !== b) B.push(rama('c' + i, 'n' + a, 'n' + b, Math.pow(10, -3 + 4 * rnd())));
  }
  B[Math.floor(rnd() * B.length)].fan = { tipo: 'curva', p0: 300 + 3000 * rnd(), qm: 20 + 150 * rnd() };
  if (rnd() < 0.4) {
    const x = B[B.length - 1];
    if (/^c/.test(x.id)) x.fan = { tipo: 'fijo', q: 2 + 20 * rnd() };
  }
  const o = { msnm: 3000 * rnd(), tExt: 5 + 20 * rnd(), tInt: 18 + 12 * rnd() },
    Z = V.resolver({ nodos: N, ramas: B }, o);
  if (!Z.ok) {
    noConv++;
    continue;
  }
  const bal = {};
  B.forEach(b => {
    const q = Z.ramas[b.id].q;
    bal[b.a] = (bal[b.a] || 0) - q;
    bal[b.b] = (bal[b.b] || 0) + q;
  });
  let e = 0;
  N.forEach(x => {
    if (!x.sup) e = Math.max(e, Math.abs(bal[x.id] || 0));
  });
  t('masa ' + k, e, 0, 1e-5);
  const z = i => N.find(x => x.id === i).z || 0,
    re = V.densidad(o.msnm, o.tExt),
    ri = V.densidad(o.msnm, o.tInt);
  let ep = 0;
  B.forEach(b => {
    const x = Z.ramas[b.id];
    if (b.fan && b.fan.tipo === 'fijo') return;
    const f = b.fan ? V.pVent(b.fan, x.q) : 0;
    ep = Math.max(
      ep,
      Math.abs(Z.nodos[b.a].h - Z.nodos[b.b].h + 9.81 * (ri - re) * (z(b.a) - z(b.b)) + f - b.Rx * x.q * Math.abs(x.q))
    );
  });
  t('energía ' + k, ep, 0, 1e-2);
}
console.log('redes sin solución:', noConv);
if (noConv) mal++;
/* ducto con fugas contra integración numérica */
for (let k = 0; k < 300; k++) {
  const o = {
      D: 0.4 + rnd(),
      L: 20 + 900 * rnd(),
      fuga: 0.1 + 8 * rnd(),
      qf: 0.5 + 15 * rnd(),
      k: 0.002 + 0.01 * rnd(),
      rho: 0.8 + 0.4 * rnd(),
      eta: 65
    },
    d = V.ducto(o),
    A = (Math.PI * o.D * o.D) / 4,
    re = (((o.k * Math.PI * o.D) / A ** 3) * o.rho) / 1.2;
  let q = o.qf,
    p = 0;
  const M = 4000,
    h = o.L / M,
    a = -Math.log(1 - o.fuga / 100) / 100;
  for (let i = 0; i < M; i++) {
    const qm = q * Math.exp((a * h) / 2);
    p += re * qm * qm * h;
    q *= Math.exp(a * h);
  }
  t('fuga ' + k, d.qv, q, 1e-6);
  t('presión ducto ' + k, d.dpf, p, 1e-5);
}
/* reingreso: dilución contra Euler */
{
  const R = V.reingreso({ A: 9, qf: 5, kg: 30, L: 30, lkg: 40, lim: 25 });
  let c = R.c0,
    tt = 0;
  while (c > 25) {
    c -= ((c * 5) / R.V0) * 0.01;
    tt += 0.01;
  }
  t('dilución', R.tDil * 60, tt, 1e-3);
}
/* gases: balance de masa y tiempo de recorrido */
{
  const n = {
    nodos: [{ id: 's', sup: 1 }, { id: 'a' }, { id: 'b' }, { id: 'e', sup: 1 }],
    ramas: [
      rama('i', 's', 'a', 0.1, { L: 100 }),
      rama('x', 'a', 'b', 0.5, { L: 400 }),
      rama('y', 'a', 'b', 1, { L: 200 }),
      rama('o', 'b', 'e', 0.1, { L: 300, fan: { tipo: 'fijo', q: 20 } })
    ]
  };
  const Z = V.resolver(n, {});
  const f = V.fuenteDisparo({ A: 10, qf: 5, L: 30, kg: 50 });
  const g = V.gases(n, Z, [{ rama: 'i', m3s: f }], { T: 3600, dt: 1 });
  t('gas emitido', g.emitido, 2, 1e-3);
  t('masa de gas', g.salido + g.queda, g.emitido, 1e-6);
  const g2 = V.gases(n, Z, [{ rama: 'i', m3s: () => 0.001 }], { T: 7200, dt: 1 }),
    u = g2.t[g2.t.length - 1].c;
  t('régimen permanente', u.o, (0.001 / 20) * 1e6, 1e-3);
}
/* velocidad variable: al 80 %, el caudal baja al 80 % y la presión al 64 % */
{
  const n = k => ({
      nodos: [
        { id: 's', sup: 1 },
        { id: 'e', sup: 1 }
      ],
      ramas: [rama('o', 's', 'e', 0.7, { fan: { tipo: 'curva', p0: 2000, qm: 70, s: k } })]
    }),
    a = V.resolver(n(100), {}).ramas.o,
    b = V.resolver(n(80), {}).ramas.o;
  t('afinidad q', b.q / a.q, 0.8);
  t('afinidad p', b.fan / a.fan, 0.64);
}
/* DXF: T con tramo partido y polilínea recta fundida */
{
  const L = (a, b) => `0\nLINE\n8\nEJE\n10\n${a[0]}\n20\n${a[1]}\n30\n${a[2]}\n11\n${b[0]}\n21\n${b[1]}\n31\n${b[2]}\n`,
    d = V.leerDXF(
      '0\nSECTION\n2\nENTITIES\n' +
        L([0, 0, 0], [100, 0, 0]) +
        L([50, 0, 0], [50, 80, -5]) +
        '0\nLWPOLYLINE\n8\nEJE\n70\n0\n38\n0\n10\n100\n20\n0\n10\n150\n20\n0\n10\n200\n20\n0\n0\nENDSEC\n0\nEOF\n',
      0.5
    );
  t('DXF ramas', d.ramas.length, 3);
  t('DXF nodos', d.nodos.length, 4);
  t(
    'DXF largo',
    d.ramas.reduce((s, b) => s + b.L, 0),
    280.2,
    1e-3
  );
}

/* ---------- minas reales con datos publicados (ver README.md) ---------- */
const CFM = 1 / 2118.88,
  INW = 249.089,
  rel = (a, b) => Math.abs(a / b - 1);
/* San Cristóbal (UNDAC): Anexo 38 completo. Los HP efectivos salen del caudal publicado entre 3 m³/min por HP */
{
  const c = V.criterios('PE', { fugas: 15 }),
    z = V.reqMina(
      {
        msnm: 4500,
        guardia: 443,
        labores: [1, 2, 3].map(i => ({ A: 15.28, temp: 25, eq: i > 1 ? [] : [{ hp: 27396.01 / 3 }] }))
      },
      c
    );
  t('SC personas', z.QTr, 2658);
  t('SC temperatura', z.QTe, 1375.2);
  t('SC fugas', z.QFu, 4714.38, 1e-5);
  t('SC total', z.Qnorma, 36143.59, 1e-5);
  t('SC cobertura', (41157.05 / z.Qnorma) * 100, 113.87, 1e-4);
}
/* Marcapunta Norte (UNDAC): 16 tipos de equipo con su factor; 292,9 m³/s publicados (usa 106 cfm/HP = 3,0016) */
{
  const eq = [
      [240, 8, 70],
      [78, 4, 11],
      [74, 1, 11],
      [78, 2, 11],
      [96, 1, 11],
      [145, 2, 30],
      [74, 2, 18],
      [145, 2, 50],
      [161, 1, 50],
      [140, 1, 50],
      [100, 2, 68],
      [125, 2, 55],
      [125, 1, 13],
      [80, 7, 62],
      [260, 17, 70]
    ].map(e => ({ hp: e[0], n: e[1], fu: e[2] })),
    z = V.reqMina({ msnm: 4200, guardia: 150, labores: [{ A: 20, eq }] }, V.criterios('PE', { fugas: 0 }));
  t('MN personas', z.QTr / 60, 15);
  t('MN diésel', z.QEq / 60, 277.9, 2e-3);
  t('MN total', z.suma / 60, 292.9, 2e-3);
}
/* galería de Cobriza (Continental): 22 estaciones medidas cada 20 m; caída de presión publicada en cada una, k = 0,011 */
{
  const E = [
    [0, 7.64, 3.39, 30, 101.64, 0],
    [20, 7.2, 3.01, 29.6, 88.96, 0.13],
    [40, 7.87, 3.59, 29.7, 106.72, 0.24],
    [60, 7.67, 3.41, 29.5, 100.66, 0.36],
    [80, 7.6, 3.35, 29.7, 99.48, 0.49],
    [100, 7.59, 3.34, 29.8, 99.61, 0.62],
    [120, 7.99, 3.7, 29.6, 109.66, 0.69],
    [140, 7.76, 3.49, 29.7, 103.75, 0.84],
    [160, 7.53, 3.29, 29.7, 97.82, 0.99],
    [180, 7.56, 3.31, 29.7, 98.44, 1.11],
    [200, 7.49, 3.26, 29.6, 96.46, 1.23],
    [220, 7.3, 3.09, 29.6, 91.52, 1.39],
    [240, 7.16, 2.97, 29.7, 88.24, 1.56],
    [260, 7.24, 3.05, 29.7, 90.45, 1.67],
    [280, 7.45, 3.22, 29.8, 95.87, 1.76],
    [300, 7.17, 2.99, 29.8, 89.02, 1.96],
    [320, 7.09, 2.92, 29.9, 87.31, 2.12],
    [340, 7.79, 3.52, 30, 105.64, 2.07],
    [360, 7.58, 3.33, 30, 99.93, 2.25],
    [380, 7.78, 3.51, 29.8, 104.59, 2.28],
    [400, 8, 3.71, 29.9, 110.98, 2.35],
    [420, 7.6, 3.35, 29.9, 100.15, 2.6]
  ];
  E.forEach(e =>
    B(
      'Cobriza ' + e[0] + ' m',
      Math.abs(V.resistencia({ Am: e[2], Pm: e[1], L: e[0], k: 0.011 }, 1.2) * (e[4] / 60) ** 2 - e[5]) < 0.015
    )
  );
  const n = E.map((e, i) => ({ id: 'n' + i, z: 0, sup: i === 0 || i === 21 })),
    b = E.slice(1).map((e, i) => ({ id: 'r' + i, a: 'n' + i, b: 'n' + (i + 1), L: 20, Am: e[2], Pm: e[1], k: 0.011 }));
  b[0].fan = { tipo: 'fijo', q: 98.49 / 60 };
  const z = V.resolver({ nodos: n, ramas: b }, { msnm: 0 }),
    d = b.reduce((a, x) => a + z.ramas[x.id].dp, 0);
  B('Cobriza en red', rel(d, 2.6) < 0.03);
  console.log('Cobriza, 21 tramos en serie:', d.toFixed(2), 'Pa; publicado 2,60');
}
/* Milagros, 4248 msnm (UNAMBA): curva 80° del fabricante leída de la Fig. 21 (aire estándar) contra la resistencia que da Ventsim, 26,043 N·s²/m⁸. Ventsim: 20 407 cfm y 9,7 pulg H₂O */
{
  const pts = [
      [17318, 23.39],
      [18021, 22.6],
      [19016, 21.06],
      [20010, 18.7],
      [21005, 15.65],
      [22000, 11.9],
      [22597, 9.4],
      [22995, 7.3],
      [23897, 2.77]
    ].map(p => [p[0] * CFM, p[1] * INW]),
    f = fan => {
      const x = V.resolver(
        {
          nodos: [
            { id: 'a', z: 0, sup: 1 },
            { id: 'b', z: 0, sup: 1 }
          ],
          ramas: [{ id: 'r', a: 'a', b: 'b', L: 0, w: 3, h: 3, k: 0.01, Rx: 26.04287, fan }]
        },
        { msnm: 4248, tInt: 9.75, tExt: 9.75 }
      ).ramas.r;
      return [x.q / CFM, x.fan / INW];
    },
    m = f({ tipo: 'curva', pts });
  console.log('Milagros, ventilador:', m[0].toFixed(0), 'cfm y', m[1].toFixed(2), 'pulg; Ventsim 20407 y 9,7');
  B('Milagros caudal', rel(m[0], 20407) < 0.03);
  B('Milagros presión', rel(m[1], 9.7) < 0.05);
  const sin = f({ tipo: 'curva', pts, rc: V.densidad(4248, 9.75) });
  B('sin corregir densidad se aleja', rel(sin[0], 20407) > 0.07);
  B('Milagros densidad', rel(V.densidad(4248, 9.75), 0.76) < 0.04);
  B(
    'Milagros galería',
    rel(V.resistencia({ A: 6.8, L: 43, k: 0.01 }, 0.76), 0.00852) < 0.02 ||
      rel(V.resistencia({ forma: 'arco', w: 2.74, h: 2.7, L: 43, k: 0.01 }, 0.76), 0.00852) < 0.02
  );
  const d = V.ducto({ D: 0.61, L: 350, qf: 20000 * CFM, k: 0.0037, rho: 0.753 });
  B('manga de 24 pulg y 350 m no admite 20 000 cfm', d.sobre && d.alta);
}
/* redes publicadas con resistencia y caudal por ramal; los ventiladores entran con su caudal fijo */
{
  const T = 's a,a b,a c,b d,d e,c e,b f,d g,e h,c i,f j,j g,g k,h k,h l,i l,j m,k m,l m,m t'
      .split(',')
      .map(x => x.split(' ')),
    R = [0.01, 0.08, 0.14, 0.2, 0.65, 0.2, 1.2, 1, 1, 1.2, 0.02, 0.3, 0.32, 0.33, 0.01, 1.3, 0.12, 0.08, 0.21, 0.01],
    Q0 = [
      101, 55.74, 45.26, 29.01, 2.46, 25.89, 26.73, 26.55, 28.36, 19.37, 26.73, 2.73, 29.28, 22.72, 5.63, 19.37, 24, 52,
      25, 101
    ],
    Q1 = [
      101, 54.37, 46.63, 31.86, 2.96, 26.53, 22.5, 28.9, 29.49, 20.1, 22.5, -1.5, 27.41, 24.59, 4.9, 20.1, 24, 52, 25,
      101
    ],
    red = mod => {
      const b = T.map((x, i) => ({ id: 'e' + (i + 1), a: x[0], b: x[1], L: 0, w: 3, h: 3, k: 0.01, Rx: R[i] }));
      [
        [17, 24],
        [18, 52],
        [19, 25]
      ].forEach(x => (b[x[0] - 1].fan = { tipo: 'fijo', q: x[1] }));
      if (mod) mod(b);
      return V.resolver(
        { nodos: [...new Set(T.flat())].map(i => ({ id: i, z: 0, sup: i === 's' || i === 't' })), ramas: b },
        { msnm: 0 }
      ).ramas;
    },
    dif = (z, Q) => Math.max(...Q.map((q, i) => Math.abs(z['e' + (i + 1)].q - q))),
    a = red(),
    c = red(b => {
      b[6].Rx += 421.59 / 22.5 ** 2;
    });
  console.log(
    'Red de 20 ramales y 3 ventiladores: diferencia máxima',
    dif(a, Q0).toFixed(3),
    'y regulada',
    dif(c, Q1).toFixed(3),
    'm³/s'
  );
  B('red de 20 inicial', dif(a, Q0) < 0.03);
  B('red de 20 regulada', dif(c, Q1) < 0.03);
  [
    [17, 1548.7],
    [18, 1935.6],
    [19, 1650.48]
  ].forEach(x => B('presión del ventilador ' + x[0], rel(c['e' + x[0]].fan, x[1]) < 1e-3));
}
/* red de 39 ramales y 2 ventiladores: [desde, hasta, resistencia, caudal publicado] */
{
  const D = [
    [1, 5, 0.1866, 38.18],
    [1, 2, 0.04471, 46.28],
    [1, 2, 0.08281, 34.01],
    [5, 7, 0.02175, 83.8],
    [3, 5, 0.00639, 45.62],
    [2, 3, 0.02529, 80.29],
    [3, 4, 24.2, 6.43],
    [3, 32, 0.0051, 28.23],
    [32, 6, 0.0693, 19.35],
    [4, 21, 0.59984, 1.76],
    [32, 25, 11.18, 8.89],
    [4, 26, 0.00466, 4.67],
    [25, 26, 0.06501, 41.99],
    [7, 25, 0.65803, 33.1],
    [24, 26, 0.07999, 45.34],
    [20, 21, 0.02395, 77.24],
    [24, 20, 0.04253, 23.39],
    [6, 20, 8.21455, 10.06],
    [6, 31, 0.0501, 61.82],
    [7, 9, 0.04728, 50.7],
    [23, 24, 0.1101, 39.9],
    [31, 23, 7.04802, 9.21],
    [9, 23, 0.56521, 30.69],
    [31, 8, 0.04139, 52.61],
    [19, 20, 0.02215, 43.79],
    [22, 24, 0.14658, 28.83],
    [9, 11, 0.29988, 20.01],
    [8, 19, 3.12464, 12.42],
    [8, 11, 0.04438, 40.18],
    [18, 19, 0.10513, 31.37],
    [11, 13, 0.07703, 60.2],
    [13, 22, 0.04699, 24.72],
    [13, 18, 0.02218, 35.47],
    [18, 22, 0.04853, 4.11],
    [1, 6, 0.10465, 52.53],
    [21, 27, 0.03712, 79],
    [26, 28, 0.06391, 92],
    [27, 1, 0.01896, 79],
    [28, 1, 0.01924, 92]
  ];
  const z = V.resolver(
      {
        nodos: [...new Set(D.flatMap(d => [d[0], d[1]]))].map(i => ({ id: 'n' + i, z: 0, sup: i === 1 })),
        ramas: D.map((d, i) => ({
          id: 'e' + i,
          a: 'n' + d[0],
          b: 'n' + d[1],
          L: 0,
          w: 3,
          h: 3,
          k: 0.01,
          Rx: d[2],
          ...(i > 36 ? { fan: { tipo: 'fijo', q: d[3] } } : {})
        }))
      },
      { msnm: 0 }
    ).ramas,
    e = (100 * D.reduce((s, d, i) => s + Math.abs(z['e' + i].q - d[3]), 0)) / D.reduce((s, d) => s + d[3], 0),
    kw = (z.e37.fan * z.e37.q + z.e38.fan * z.e38.q) / 1000;
  console.log(
    'Red de 39 ramales: error de correlación',
    e.toFixed(2),
    '%; potencia',
    kw.toFixed(2),
    'kW; publicado 313,61'
  );
  B('red de 39 caudales', e < 2);
  B('red de 39 potencia', rel(kw, 313.61) < 1e-4);
}
/* Marmato (NI 43-101, 2022), Tabla 16.23: [n, kW, disponibilidad %, uso %, m³/s publicado]; 0,09 m³/s por kW */
{
  const c = { ...V.criterios('CO', {}), hp: 0.09 * 60 * 0.7457, hpn: 0, vmin: 0, fugas: 10, persAj: 3 },
    T = [
      [3, 119, 20, 5.5],
      [4, 110, 20, 6.7],
      [1, 120, 20, 1.8],
      [4, 130, 20, 8],
      [2, 120, 20, 3.7],
      [4, 110, 20, 6.7],
      [2, 129, 20, 3.9],
      [2, 120, 20, 3.7],
      [1, 256, 75, 14.7],
      [1, 160, 70, 8.6],
      [5, 450, 83, 142.9],
      [2, 129, 10, 2],
      [1, 129, 10, 1],
      [1, 129, 10, 1],
      [4, 75, 10, 2.3],
      [2, 75, 10, 1.1],
      [2, 129, 10, 2],
      [1, 129, 10, 1],
      [3, 19, 10, 0.4],
      [1, 106, 10, 0.8],
      [2, 129, 10, 2],
      [2, 73, 10, 1.1]
    ],
    L = (x, i) => ({
      id: 'l' + i,
      w: 5.5,
      h: 5.5,
      pers: 0,
      temp: 18,
      exp: 'no',
      eq: [{ hp: x[1] / 0.7457, n: x[0], dm: 85, fu: x[2] }]
    });
  T.forEach((x, i) => B('Marmato equipo ' + (i + 1), Math.abs(V.reqLabor(L(x, i), c, 900).q / 60 - x[3]) < 0.06));
  const a = V.reqMina({ msnm: 900, labores: T.map(L) }, c),
    b = V.reqMina({ msnm: 900, labores: [...T, [2, 450, 83]].map(L) }, { ...c, fugas: 15 });
  console.log('Marmato: requerimiento', (a.Q / 60).toFixed(1), 'y', (b.Q / 60).toFixed(1), 'm³/s; publicado 243 y 320');
  B('Marmato inicial', rel(a.Q / 60, 243) < 0.002);
  B('Marmato final', rel(b.Q / 60, 320) < 0.002);
}
/* curva por puntos: pasa por ellos, leyes de afinidad, orden, tramo de bombeo descartado, y redes con varias curvas */
{
  const P0 = [
      [10, 3000],
      [14, 2600],
      [18, 1800],
      [21, 700]
    ],
    f = V.afin({ pts: P0 }, 1.2);
  P0.forEach(p => t('pasa por el punto', V.pVent(f, p[0]), p[1]));
  const g = V.afin({ pts: P0.slice().reverse(), s: 80 }, 0.9);
  P0.forEach(p => t('afinidad y densidad', V.pVent(g, p[0] * 0.8), p[1] * 0.64 * 0.75));
  t('presión nula en qm', V.pVent(g, g.qm), 0, 1e-6);
  t('descarta el bombeo', V.puntosDe([[4, 2500], [8, 2200], ...P0]).length, 4);
  B(
    'puntos inválidos',
    !V.hayPts({
      pts: [
        [1, 5],
        [2, 9]
      ]
    }) &&
      !V.hayPts({ pts: [] }) &&
      !V.hayPts({})
  );
  for (let i = 0; i < 150; i++) {
    const N = 6,
      no = [],
      ra = [];
    for (let a = 0; a < N; a++)
      for (let b = 0; b < N; b++) no.push({ id: a + '_' + b, z: -a * 20, sup: a === 0 && (b === 0 || b === N - 1) });
    for (let a = 0; a < N; a++)
      for (let b = 0; b < N; b++) {
        if (a + 1 < N) ra.push(rama('h' + a + '_' + b, a + '_' + b, a + 1 + '_' + b, 0.02 + 2 * rnd()));
        if (b + 1 < N) ra.push(rama('v' + a + '_' + b, a + '_' + b, a + '_' + (b + 1), 0.02 + 2 * rnd()));
      }
    for (let j = 0; j < 3; j++) {
      const q = 5 + 40 * rnd(),
        p = 500 + 3000 * rnd();
      ra[Math.floor(rnd() * ra.length)].fan = {
        tipo: 'curva',
        s: 60 + 50 * rnd(),
        pts: [
          [q, p],
          [q * 1.2, p * 0.85],
          [q * 1.35, p * 0.5],
          [q * 1.45, p * 0.12]
        ]
      };
    }
    const z = V.resolver({ nodos: no, ramas: ra }, { msnm: 4500 * rnd() });
    B('red con curvas de catálogo converge', z.ok && z.resQ < 1e-5 && z.resP < 1e-2);
  }
}
/* red generada y red grande */
for (let k = 1; k <= 8; k++) {
  const n = V.generar({ niveles: k });
  n.ramas.find(b => b.id === 'ch1').fan = { tipo: 'fijo', q: 60 };
  const Z = V.resolver(n, { msnm: 2000 });
  if (Z.ok) t('generada ' + k, Z.sale, 60, 1e-6);
  else {
    mal++;
    console.log(Z.err);
  }
}
{
  const N = [],
    B = [],
    W = 45;
  for (let i = 0; i < W; i++)
    for (let j = 0; j < W; j++)
      N.push({ id: i + '_' + j, sup: (i === 0 && j === 0) || (i === W - 1 && j === W - 1), z: -i * 5 });
  for (let i = 0; i < W; i++)
    for (let j = 0; j < W; j++) {
      if (i + 1 < W) B.push(rama('h' + i + '_' + j, i + '_' + j, i + 1 + '_' + j, 0.01 + rnd()));
      if (j + 1 < W) B.push(rama('v' + i + '_' + j, i + '_' + j, i + '_' + (j + 1), 0.01 + rnd()));
    }
  B[0].fan = { tipo: 'curva', p0: 3000, qm: 200 };
  const a = Date.now(),
    Z = V.resolver({ nodos: N, ramas: B }, {});
  console.log('red de', B.length, 'ramas:', Date.now() - a, 'ms, iteraciones', Z.it, Z.err);
  if (Z.ok) t('grande', Z.resP, 0, 1e-2);
  else mal++;
}
/* aforos desde archivo: formatos, unidades y filas que no deben entrar */
{
  const E = [
      { k: 'R:a', n: 'Rampa Principal', A: 12 },
      { k: 'R:b', n: 'Chimenea «A»', A: 3 },
      { k: 'R:c', n: 'Igual', A: 1 },
      { k: 'R:d', n: 'igual ', A: 1 }
    ],
    L = x => V.leerAforos(x, E, '2026-12-26');
  let a = L(
    '\ufefffecha;turno;estacion;velocidad_m_min;seccion_m2;co_ppm;midio\r\n26/12/2026;Noche;rampa principal;45,5;12,5;8;Ana\r\n2026-12-25;Día;"Chimenea «A»";1200;;;\r\n'
  );
  B('aforo: dos filas', a.filas.length === 2 && !a.mal.length);
  t('aforo: decimal con coma', a.filas[1].v, 45.5);
  B(
    'aforo: fecha y turno',
    a.filas[1].fecha === '2026-12-26' && a.filas[1].turno === 'Noche' && a.filas[1].quien === 'Ana'
  );
  t('aforo: sección del modelo si falta', a.filas[0].A, 3);
  t('aforo: m/s', L('Fecha,Estación,Velocidad (m/s),CO (ppm)\n01/12/2026,Rampa Principal,0.75,3').filas[0].v, 45);
  t('aforo: ft/min', L('fecha\testacion\tvelocidad ft/min\n01-12-2026\tRampa Principal\t100').filas[0].v, 30.48);
  t('aforo: caudal m³/s', L('fecha;estacion;caudal (m³/s)\n1/12/2026;Rampa Principal;10').filas[0].v, 50);
  t('aforo: caudal m³/min', L('fecha;estacion;caudal_m3min\n1/12/2026;Rampa Principal;600').filas[0].v, 50);
  t('aforo: cfm', L('fecha;estacion;caudal cfm\n1/12/2026;Rampa Principal;' + 600 * V.CFM).filas[0].v, 50, 1e-4);
  a = L(
    'fecha;estacion;velocidad_m_min;o2_pct\n31/02/2026;Rampa Principal;40;\n27/12/2026;Rampa Principal;40;\n1/12/2026;Otra;40;\n1/12/2026;Igual;40;\n1/12/2026;Rampa Principal;x4;\n1/12/2026;Rampa Principal;-4;\n1/12/2026;Rampa Principal;4000;\n1/12/2026;Rampa Principal;;30\n1/12/2026;Rampa Principal;;\n1/12/2026;Rampa Principal;40;20,9'
  );
  B(
    'aforo: ocho rechazadas, una vacía, una buena',
    a.mal.length === 8 && a.vacias === 1 && a.filas.length === 1 && a.mal[0].f === 2
  );
  B(
    'aforo: archivos ajenos',
    ['', 'hola', 'a;b\n1;2', 'fecha;estacion\n1/1/2026;Igual'].every(x => L(x).err)
  );
  B(
    'aforo: co no se confunde con co2',
    L('fecha;estacion;co2_ppm;co_ppm\n1/12/2026;Rampa Principal;900;7').filas[0].co === 7
  );
  B(
    'aforo: gases con unidad pegada',
    (x => x.o2 === 20.8 && x.no2 === 1 && x.h2s === 2 && x.co2 === 800 && x.temp === 24 && x.bh === 20)(
      L(
        'fecha;estacion;o2_pct;no2_ppm;h2s_ppm;co2_ppm;temp_c;bulbo_humedo_c\n1/12/2026;Rampa Principal;20,8;1;2;800;24;20'
      ).filas[0]
    )
  );
  B(
    'aforo: miles ambiguos no se adivinan',
    L('fecha;estacion;velocidad_m_min\n1/12/2026;Rampa Principal;1.200').mal.length === 1 &&
      L('fecha;estacion;velocidad_m_min\n1/12/2026;Rampa Principal;1,250').filas[0].v === 1.25 &&
      L('fecha,estacion,velocidad_m_s\n1/12/2026,Rampa Principal,1.250').filas[0].v === 75
  );
  a = V.ajuste([
    { q: 110, m: 100 },
    { q: 80, m: 100 },
    { q: 100, m: 100 }
  ]);
  t('ajuste medio', a.medio, 10);
  t('ajuste sesgo', a.sesgo, -10 / 3);
  t('ajuste dentro', a.dentro, 2);
  B('ajuste vacío', V.ajuste([]) === null);
}
/* guardado comprimido de redes grandes */
(async () => {
  const c2 = x => Math.round(x * 100) / 100,
    P = {
      nombre: 'Ñuñoa «prueba» · 1',
      pais: 'PE',
      ts: 5,
      crit: {},
      labores: [{ id: 'l1', n: 'Frente ó', rama: 'r1' }],
      nodos: [],
      ramas: []
    };
  for (let i = 0; i < 1200; i++) {
    P.nodos.push({
      id: 'n' + i,
      n: 'N' + i,
      x: c2(221388.3 + i * rnd()),
      y: c2(166473.8 * rnd()),
      z: c2(900 * rnd()),
      ...(i % 50 ? {} : { sup: true })
    });
    P.ramas.push({
      id: 'r' + i,
      n: 'Galería ' + i,
      a: 'n' + i,
      b: 'n' + (i + 1),
      forma: 'rect',
      w: 5,
      h: 4.5,
      L: c2(100 * rnd()),
      sup: 'tip'
    });
  }
  const e = await V.empaca(P),
    d = await V.desempaca(e);
  B('red de 1200 ramas cabe en 60 kB', JSON.stringify(e).length < 58000);
  B('vuelve idéntica', JSON.stringify(Object.entries(d).sort()) === JSON.stringify(Object.entries(P).sort()));
  B('el original no cambia', P.ramas.length === 1200 && !P.gz);
  B('nombre y fecha a la vista', e.nombre === P.nombre && e.ts === 5 && !e.ramas);
  const c = { nodos: [], ramas: [], labores: [] };
  B('la red chica no se comprime', (await V.empaca(c)) === c && (await V.desempaca(c)) === c);
  let m = 0;
  try {
    await V.desempaca({ gz: 'AAAA' });
  } catch (x) {
    m = 1;
  }
  B('dato dañado avisa', m);
  console.log(ok + ' de ' + (ok + mal) + ' comprobaciones correctas');
  process.exit(mal ? 1 : 0);
})();
