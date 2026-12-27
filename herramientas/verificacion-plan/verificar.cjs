/* Pruebas de app/plan.js. Uso: node herramientas/verificacion-plan/verificar.cjs */
require('../../app/plan.js');
const P = globalThis.PLANC;
let ok = 0,
  mal = 0;
const B = (n, c) => {
    if (c) ok++;
    else {
      mal++;
      console.log('FALLA', n);
    }
  },
  Q = (a, b) => Math.abs(a - b) < 1e-7;
let s = 11;
const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
for (let i = 0; i < 600; i++) {
  const ef = 0.8 + 0.15 * r(),
    esp = 5 + 80 * r(),
    d = Array.from({ length: Math.floor(30 * r()) }, () => ({
      perf: r() < 0.1 ? 0 : 1.2 + 2 * r(),
      avance: r() < 0.05 ? 0 : 1 + 1.8 * r()
    })),
    v = P.varianza(esp, d, ef, 1.8),
    real = d.reduce((a, x) => a + x.avance, 0);
  B('suma exacta', Q(v.porDisparos + v.porRend, real - esp) && Q(v.dif, real - esp));
}
let v = P.varianza(
  18,
  [
    { perf: 2, avance: 1.8 },
    { perf: 2, avance: 1.8 }
  ],
  0.9
);
B('solo faltan disparos', Q(v.porRend, 0) && Q(v.porDisparos, -14.4) && Q(v.nPlan, 10));
v = P.varianza(18, Array(10).fill({ perf: 2, avance: 1.5 }), 0.9);
B('solo rendimiento', Q(v.porDisparos, 0) && Q(v.porRend, -3) && Q(v.ef, 0.75));
B('sin datos', P.varianza(18, [], 0.9) === null && P.varianza(0, [], 0.9, 2) === null);
v = P.varianza(18, [], 0.9, 2);
B('cero disparos', Q(v.porDisparos, -18) && v.porRend === 0);
const h = '2026-12-22',
  pl = [
    { frente: 'a', fecha: h, n: 2 },
    { frente: 'a', fecha: '2026-12-23', n: 2 },
    { frente: 'b', fecha: '2026-12-23', n: 1 }
  ],
  S = x => P.semana({ hoy: h, td: 2, plan: pl, ...x }),
  t = (x, k) => x.res.filter(q => q.tipo === k);
let x = S({});
B('todo listo', x.total === 3 && x.listos === 3 && !x.res.length);
B(
  'fuera de ventana',
  P.semana({
    hoy: h,
    plan: [
      { frente: 'a', fecha: '2026-12-29', n: 1 },
      { frente: 'a', fecha: '2026-12-21', n: 1 }
    ]
  }).total === 0
);
x = S({
  bloqueos: [
    { frente: 'a', txt: 'q' },
    { frente: 'z', txt: 'q' }
  ]
});
B('bloqueo', x.listos === 1 && x.res.length === 1);
B('foco', S({ focos: { b: true } }).listos === 2);
x = S({ equipos: [{ nombre: 'J', frente: 'b', estado: 'rep' }] });
B('parado', x.listos === 2 && t(x, 'parado').length === 1);
B('parado sin frente no acusa', S({ equipos: [{ nombre: 'J', estado: 'rep' }] }).listos === 3);
x = S({ equipos: [{ nombre: 'J', perf: true, estado: 'op' }] });
B('capacidad', t(x, 'capacidad').length === 1 && t(x, 'capacidad')[0].fecha === '2026-12-23' && x.listos === 1);
B('todas paradas', t(S({ equipos: [{ nombre: 'J', perf: true, estado: 'rep' }] }), 'capacidad').length === 2);
x = S({ equipos: [{ nombre: 'C', estado: 'op', dias: 1.6 }] });
B('mantenimiento', t(x, 'mant')[0].vence === '2026-12-23' && t(x, 'mant')[0].sug === h);
B('mantenimiento lejos', !S({ equipos: [{ nombre: 'C', estado: 'op', dias: 7 }] }).res.length);
B('vencido', t(S({ equipos: [{ nombre: 'C', estado: 'op', dias: -3 }] }), 'mant')[0].vencido);
B('día libre', t(S({ opera: f => f !== h }), 'libre').length === 1);
x = S({ saldo: 50, kg: { a: 15, b: 15 } });
B('explosivo', Q(x.kg, 75) && t(x, 'explosivo')[0].fecha === '2026-12-23' && Q(t(x, 'explosivo')[0].faltan, 25));
B('alcanza justo', !S({ saldo: 75, kg: { a: 15, b: 15 } }).res.length);
B('sin conteo no inventa', !S({ saldo: null, kg: { a: 15, b: 15 } }).res.length);
B(
  'graves primero',
  S({ saldo: 1, kg: { b: 9 }, equipos: [{ nombre: 'C', estado: 'op', dias: 0 }] }).res[0].niv === 'bad'
);
let H = P.cambioMeta(null, '2026-12', 60, 45, h, 'u');
H = P.cambioMeta(H, '2026-12', 45, 40, '2026-12-24', 'u');
B(
  'meta original',
  P.metaOriginal(H, '2026-12').de === 60 &&
    P.metaOriginal(H, '2026-12').n === 2 &&
    P.metaOriginal(H, '2026-11') === null
);
B(
  'mes futuro o meta nueva no cuenta',
  !P.cambioMeta([], '2027-01', 60, 45, h).length &&
    !P.cambioMeta([], '2026-12', 0, 45, h).length &&
    !P.cambioMeta([], '2026-12', 5, 5, h).length
);
B('ley de corte', Math.abs(P.leyCorte(100, 2000, 90) - 1.727971) < 1e-5);
B('ley de corte paga justo', Q((P.leyCorte(130, 2600, 88) / 31.1034768) * 2600 * 0.88, 130));
B('sin datos no hay corte', P.leyCorte(0, 2000, 90) === null && P.leyCorte(100, 2000, 120) === null);
v = P.varianza(18, Array(10).fill({ perf: 2, avance: 1.5 }), 0.9);
let y = P.ysi(v, 4, 2);
B('y si', Q(y.rend, 1.2) && Q(y.disparo, 3));
B('y si ya rinde', P.ysi(P.varianza(18, Array(5).fill({ perf: 2, avance: 1.9 }), 0.9), 4, 2).rend === 0);
/* mina publicada (NI 43-101, El Roble 2024): costo 130,11 y 74,43 USD/t, NSR 64,46 USD por 1 % Cu -> cortes 2,01 y 1,15 % */
{
  const c = { metal: 'cu', costo: 130.11, precio: 4.12, rec: 91.67, pag: (64.46 / (4.12 * 22.0462262 * 0.9167)) * 100 };
  B('corte cobre 2,01', Math.abs(P.corte(c) - 2.01) < 0.02);
  B('corte cobre 1,15', Math.abs(P.corte({ ...c, costo: 74.43 }) - 1.15) < 0.02);
  for (const [k, x] of [
    ['zn', 22.0462262],
    ['pb', 22.0462262],
    ['ag', 1 / 31.1034768]
  ])
    B('corte ' + k, Q(P.corte({ metal: k, costo: 60, precio: 1.2, rec: 90, pag: 70 }), 60 / (1.2 * x * 0.9 * 0.7)));
  B('metal desconocido = oro', P.metalDe('toString') === 'au' && P.metalDe() === 'au');
  B(
    'corte oro igual al anterior',
    Q(P.corte({ metal: 'au', costo: 100, precio: 2000, rec: 90 }), P.leyCorte(100, 2000, 90))
  );
  B('pagable sube el corte', Q(P.corte({ costo: 100, precio: 2000, rec: 90, pag: 50 }), 2 * P.leyCorte(100, 2000, 90)));
  B(
    'corte sin datos',
    P.corte({ costo: 0, precio: 4, rec: 90 }) === null && P.corte({ costo: 1, precio: 4, rec: 90, pag: 120 }) === null
  );
  const G = require('../../app/pro/engine-seq.js'),
    b = { ancho: 20, alto: 50, largo: 30, manteo: 70, densMin: 3.5, densEst: 2.7, ley: 4 },
    a = G.tajoCalc({ ...b, dilp: 20 }),
    e = G.tajoCalc({ ...b, elos: 0.5 });
  B('dilucion medida', Q(a.dil, 20) && Q(a.leyDil, 3.2) && Q(a.tonMin, e.tonMin) && a.fuenteElos === 'dilución medida');
  B(
    'ELOS sigue igual',
    e.fuenteElos === 'medido' && Q(e.relleno, (((20 + 1) * 50) / Math.sin((70 * Math.PI) / 180)) * 30)
  );
  const T = [
    { ...b, id: 'x', ley: 3, corte: 2.4, relleno: 'no' },
    { ...b, id: 'y', ley: 2.5, corte: 1.1, relleno: 'no' }
  ];
  B('prioridad por margen', G.secuenciar(T, { ton: 1000 }, 1).plan[0].items[0].id === 'y');
  B(
    'sin costo manda la ley',
    G.secuenciar(
      T.map(q => ({ ...q, corte: 0 })),
      { ton: 1000 },
      1
    ).plan[0].items[0].id === 'x'
  );
}
/* rango del cierre: con disparos simulados de dispersión conocida, el resultado cae entre p10 y p90 unas 8 de cada 10 veces */
{
  const C = require('../../app/pro/engine-ciclo.js');
  let z = 5;
  const u = () => (z = (z * 48271) % 2147483647) / 2147483647,
    po = l => {
      let k = 0,
        p = Math.exp(-l);
      for (let q = u(); q > p; q *= u()) k++;
      return k;
    };
  for (const D of [1, 3]) {
    let d = 0,
      N = 4000;
    for (let i = 0; i < N; i++) {
      const sem = () => D * po(6 / D),
        S = Array.from({ length: 8 }, sem),
        n = S.reduce((a, b) => a + b, 0);
      if (!n) {
        d++;
        continue;
      }
      const f = sem() + sem() + sem(),
        R = C.rango({ m: (n / 8) * 3, A: 1, sA: 0, n, semanas: S });
      if (f >= R.p10 - 0.5 && f <= R.p90 + 0.5) d++;
    }
    B('cobertura del rango D=' + D + ' ' + (d / N).toFixed(2), d / N > 0.76 && d / N < 0.95);
  }
  const a = C.rango({ m: 10, A: 1.8, sA: 0.2, n: 12, semanas: [6, 6] }),
    b = C.rango({ m: 10, A: 1.8, sA: 0.2, n: 48, semanas: [6, 6, 6, 6, 6, 6, 6, 6] });
  B('orden', 0 <= a.p10 && a.p10 < a.p50 && a.p50 < a.p90);
  B('frente regular = rango más angosto', b.p90 - b.p10 < a.p90 - a.p10);
  B('tope físico', C.rango({ m: 10, A: 2, n: 9, semanas: [9], tope: 12 }).p90 <= 24);
  B('sin datos', C.rango({ m: 0, A: 2 }).p90 === 0);
}
console.log(ok + ' de ' + (ok + mal) + ' comprobaciones correctas');
process.exit(mal ? 1 : 0);
