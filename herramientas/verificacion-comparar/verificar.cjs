/* Pruebas de app/comparar.js. Uso: node herramientas/verificacion-comparar/verificar.cjs */
require('../../app/comparar.js');
const C = globalThis.COMPARA;
let ok = 0,
  mal = 0;
const B = (n, c) => {
    if (c) return ok++;
    mal++;
    console.log('FALLA', n);
  },
  Q = (a, b) => Math.abs(a - b) < 1e-9;
let s = 7;
const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
const dia = (f, k) => new Date(Date.parse(f + 'T12:00:00Z') + k * 864e5).toISOString().slice(0, 10);

const antes = { ini: '2026-10-01', fin: '2026-10-20' },
  despues = { ini: '2026-11-01', fin: '2026-11-10' },
  o = { esTajo: f => f === 'tajo', costo: () => null };
const arma = (p, dias, disparo, control) => {
  const d = { disparos: [], controles: [] };
  for (let k = 0; k < dias; k++)
    for (let i = 0; i < 2; i++) {
      const base = { fecha: dia(p.ini, k), frente: 'a' };
      if (disparo) d.disparos.push({ ...base, turno: i, ...disparo(k, i) });
      if (control) d.controles.push({ ...base, i, h: 12, ...control(k, i) });
    }
  return d;
};
const junta = (...L) => ({
  disparos: L.flatMap(x => x.disparos || []),
  controles: L.flatMap(x => x.controles || []),
  aforos: L.flatMap(x => x.aforos || [])
});
const busca = (R, k) => R.filas.find(f => f.k === k || f.l === k);

/* periodos */
let P = C.propuesta('2026-10-01', '2026-12-30');
B('30 días contra los 30 anteriores', P.despues.ini === '2026-12-01' && P.antes.ini === '2026-11-01');
B('no se pisan ni dejan hueco', dia(P.antes.fin, 1) === P.despues.ini && P.despues.fin === '2026-12-30');
P = C.propuesta('2026-12-24', '2026-12-30');
B('una semana se parte en dos', C.dias(P.antes.ini, P.antes.fin) === 3 && C.dias(P.despues.ini, P.despues.fin) === 3);
B('la mitad no sale de lo que hay', P.antes.ini >= '2026-12-24');
B('sin historia', C.dias(...Object.values(C.propuesta('', '2026-12-30').antes)) === 30);
B('fechas correctas', C.revisa(antes, despues) === '');
B('falta una fecha', /cuatro/.test(C.revisa({ ini: '', fin: '2026-10-20' }, despues)));
B('fecha a medio escribir', /cuatro/.test(C.revisa({ ini: '2026-10', fin: '2026-10-20' }, despues)));
B('al revés', /terminar/.test(C.revisa({ ini: antes.fin, fin: antes.ini }, despues)));
B('se pisan', /Después/.test(C.revisa(antes, { ini: antes.fin, fin: despues.fin })));
B('más de un año', /año/.test(C.revisa({ ini: '2024-01-01', fin: antes.fin }, despues)));

/* el doble de días no es el doble de avance: por turno da lo mismo */
let d = junta(
  arma(antes, 20, () => ({ perf: 2, avance: 1.8, kg: 18 })),
  arma(despues, 10, () => ({ perf: 2, avance: 1.8, kg: 18 }))
);
let R = C.compara(d, antes, despues, o);
B('totales distintos', Q(R.antes.metros, 72) && Q(R.despues.metros, 36));
B(
  'mismo ritmo, ningún cambio',
  R.filas.length === 4 && R.filas.every(f => f.est === 'igual' && Math.abs(f.dif) < 1e-9)
);
B('sin controles no inventa cero horas perdidas', !busca(R, 'horas') && !busca(R, 'ton') && !busca(R, 'costo'));

/* un cambio grande se reconoce y la dirección depende del indicador */
d = junta(
  arma(
    antes,
    20,
    (k, i) => ({ perf: 2, avance: 1.5 + ((k + i) % 3) * 0.05, kg: 20 }),
    (k, i) => ({ causa: 'Equipo parado', min: 60 + ((k + i) % 2) * 30, t: 30 })
  ),
  arma(
    despues,
    10,
    (k, i) => ({ perf: 2, avance: 1.8 + ((k + i) % 3) * 0.05, kg: 16 }),
    (k, i) => ({ causa: 'Falta de agua', min: 20 + ((k + i) % 2) * 10, t: 30 })
  )
);
R = C.compara(d, antes, despues, { ...o, costo: x => x.kg * 5 });
B('avance mejora', busca(R, 'avTurno').est === 'mejora' && busca(R, 'eff').est === 'mejora');
B('menos horas perdidas es mejora', busca(R, 'horas').est === 'mejora' && Q(busca(R, 'horas').a, 1.25));
B('menos costo es mejora', busca(R, 'costo').est === 'mejora');
B('el explosivo cambia, sin juicio', busca(R, 'kgm').est === 'cambia');
B('extracción igual', busca(R, 'ton').est === 'igual');
B('causas por turno', R.causas[0].causa === 'Equipo parado' && Q(R.causas[0].a, 1.25) && R.causas[0].b === 0);
B(
  'las causas suman las horas',
  Q(
    R.causas.reduce((a, c) => a + c.b, 0),
    busca(R, 'horas').b
  )
);
R = C.compara(d, despues, antes, o);
B('al revés empeora', busca(R, 'avTurno').est === 'empeora' && busca(R, 'horas').est === 'empeora');

/* razones: suma entre suma, no promedio de porcentajes */
d = junta({
  disparos: [
    { fecha: antes.ini, turno: 0, frente: 'a', perf: 1, avance: 1 },
    { fecha: antes.ini, turno: 1, frente: 'a', perf: 3, avance: 1.5 },
    { fecha: despues.ini, turno: 0, frente: 'a', perf: 0, avance: 1.2 },
    { fecha: despues.ini, turno: 0, frente: 'a', perf: 2, avance: 1.6 },
    { fecha: despues.ini, turno: 0, frente: 'tajo', perf: 12, avance: 9 }
  ],
  controles: [
    { fecha: despues.ini, i: 0, h: 6, t: 10, causa: 'x', min: 30 },
    { fecha: despues.ini, i: 0, h: 2, t: 4, causa: '', min: 90 },
    { fecha: antes.ini, i: 0, h: 2, t: 4, causa: 'x', min: -5 }
  ]
});
R = C.compara(d, antes, despues, o);
B('eficiencia del periodo', Q(busca(R, 'eff').a, 62.5) && Q(busca(R, 'eff').b, 80));
B('los tajos no suman metros', Q(R.despues.metros, 2.8) && R.despues.disparos === 2);
B(
  'pocos datos',
  R.filas.every(f => f.est === 'pocos')
);
B('extracción: última lectura del turno', Q(busca(R, 'ton').b, 10));
B('minutos sin causa no son demora', Q(busca(R, 'horas').b, 0.5) && busca(R, 'horas').a === 0);
B('un turno se cuenta una vez', R.despues.turnos === 1 && R.antes.turnos === 2);
B(
  'fuera de los periodos no cuenta',
  C.compara(d, despues, { ini: '2027-01-01', fin: '2027-01-05' }, o).filas.length === 0
);
B('mina vacía', C.compara({}, antes, despues, o).filas.length === 0);

/* con la misma mina en los dos periodos casi nunca debe anunciar un cambio (se espera cerca del 5 %) */
let falsas = 0;
for (let i = 0; i < 400; i++) {
  const ruido = () => ({ perf: 2, avance: 1.2 + 0.7 * r() });
  R = C.compara(junta(arma(antes, 20, ruido), arma(despues, 10, ruido)), antes, despues, o);
  if (busca(R, 'avTurno').est !== 'igual') falsas++;
}
B('falsas alarmas bajo 9 %: ' + falsas / 4, falsas / 400 < 0.09);

/* aire */
const afo = (est, fecha, q, plan, x) => ({ est, fecha, q, plan: { q: plan }, ts: 1, ...x });
const a0 = antes.ini,
  b0 = despues.ini;
R = C.compara(
  {
    aforos: [
      afo('1', a0, 1000, 900),
      afo('1', dia(a0, 3), 800, 900),
      afo('2', a0, 500, 600),
      afo('3', a0, 700, 600),
      afo('solo antes', a0, 5000, 100),
      afo('1', b0, 1000, 900),
      { est: '2', fecha: b0, v: 50, A: 13, plan: { q: 600 } },
      afo('3', b0, 750, 600),
      afo('3', b0, 9999, 600, { anul: { m: 'error' } }),
      afo('solo después', b0, 5000, 100)
    ]
  },
  antes,
  despues,
  o
);
let q = busca(R, 'Aire en las mismas vías'),
  c = busca(R, 'Vías con el aire requerido');
B('solo vías medidas en los dos periodos', q.nA === 3 && Q(q.a, 2100) && Q(q.b, 2400) && q.est === 'cambia');
B('requerido con la última medición', Q(c.a, 100 / 3) && Q(c.b, 100) && c.est === 'mejora');
R = C.compara({ aforos: ['1', '2', '3'].flatMap(k => [afo(k, a0, 1000, 0), afo(k, b0, 1040, 0)]) }, antes, despues, o);
B('4 % está dentro del error del aforo', R.filas.length === 1 && R.filas[0].est === 'igual');
R = C.compara({ aforos: [afo('1', a0, 500, 600), afo('1', b0, 700, 600)] }, antes, despues, o);
B('una sola vía no basta', R.filas.length === 2 && R.filas.every(f => f.est === 'pocos'));

console.log('comparar: ' + ok + ' de ' + (ok + mal) + ' correctas');
process.exit(mal ? 1 : 0);
