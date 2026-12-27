/* Pruebas de app/focos.js. Uso: node herramientas/verificacion-focos/verificar.cjs */
require('../../app/focos.js');
const F = globalThis.FOCOS;
let ok = 0,
  mal = 0;
const B = (n, c) => {
    if (c) ok++;
    else {
      mal++;
      console.log('FALLA', n);
    }
  },
  hoy = '2026-12-22',
  ts = d => Date.parse(d + 'T15:00:00');
const fr = [{ id: 'a' }, { id: 'b' }, { id: 'x', activo: false }],
  R = (d, o) => F.riesgo({ frentes: fr, ...d }, { hoy, ...o }),
  v = x => ({ frente: 'a', fecha: '2026-12-20', ts: ts('2026-12-20'), sdesc: 'x', ...x });
B('vacío', R({}).length === 0);
B('alto manda', R({ visitas: [v({ sev: 'alto' })] })[0].niv === 'bad');
B('medio solo', R({ visitas: [v({ sev: 'medio' })] })[0].niv === 'n');
B('tres iguales', R({ visitas: [1, 2, 3].map(() => v({ sev: 'medio' })) })[0].niv === 'warn');
B(
  'bajos no acumulan',
  R({ visitas: [1, 2, 3, 4].map(() => v({ sev: 'bajo' })).concat(v({ sev: 'medio' })) })[0].niv === 'n'
);
B(
  'dos tipos',
  R({
    visitas: [v({ sev: 'medio' })],
    controles: [{ frente: 'a', causa: 'Condición de roca', fecha: hoy, ts: ts(hoy) }]
  })[0].niv === 'warn'
);
B('causa ajena', R({ controles: [{ frente: 'a', causa: 'Falta de agua', fecha: hoy }] }).length === 0);
B(
  'ventana 7 días',
  R({ visitas: [v({ sev: 'alto', fecha: '2026-12-15' })] }).length === 0 &&
    R({ visitas: [v({ sev: 'alto', fecha: '2026-12-16' })] }).length === 1
);
B('futuro fuera', R({ visitas: [v({ sev: 'alto', fecha: '2026-12-23' })] }).length === 0);
B('frente inactivo', R({ visitas: [v({ sev: 'alto', frente: 'x' })] }).length === 0);
B('frente borrado va a la mina', R({ visitas: [v({ sev: 'alto', frente: 'zz' })] })[0].k === 'mina');
const d = { frente: 'a', fecha: '2026-12-19', ts: ts('2026-12-19'), qa: { fall: 1, tsq: ts('2026-12-21') } };
B('tiro fallado', R({ disparos: [d] })[0].sen[0].fecha === '2026-12-21');
B('sin fallo', R({ disparos: [{ ...d, qa: { fall: 0 } }] }).length === 0);
B('sobrerotura', R({ disparos: [{ ...d, qa: { fall: 0 } }] }, { sobre: () => true })[0].sen[0].tipo === 'Sobrerotura');
const T = x => ({ id: 't', foco: 'fr:a', col: 'hacer', fecha: hoy, ...x });
B('acción abierta', R({ disparos: [d], tareas: [T()] })[0].acc.id === 't');
B('cierre', R({ disparos: [d], tareas: [T({ col: 'hecho', hechoTs: ts('2026-12-22') })] }).length === 0);
B(
  'evaluado tras el cierre reabre',
  R({ disparos: [d], tareas: [T({ col: 'hecho', hechoTs: ts('2026-12-20') })] }).length === 1
);
B(
  'cierre de otro frente',
  R({ disparos: [d], tareas: [T({ foco: 'fr:b', col: 'hecho', hechoTs: ts(hoy) })] }).length === 1
);
B(
  'mismo día después',
  R({ visitas: [v({ sev: 'alto', fecha: hoy, ts: ts(hoy) + 1 })], tareas: [T({ col: 'hecho', hechoTs: ts(hoy) })] })
    .length === 1
);
B(
  'tarea vencida sobrevive al cierre',
  R({
    tareas: [
      { id: 'q', frente: 'a', tipo: 'Seguridad', col: 'curso', fecha: '2026-12-01', titulo: 't' },
      T({ col: 'hecho', hechoTs: ts(hoy) })
    ]
  })[0].sen[0].tipo === 'Tarea de seguridad vencida'
);
B(
  'gas',
  R({ turnos: [{ fecha: hoy, seg: { gas: { co: 50 }, ts: 1 } }] }, { gas: g => (g && g.co > 25 ? ['CO'] : []) })[0]
    .niv === 'bad'
);
B(
  'unidad',
  R({ unidades: [{ id: 'u', cur: { ex: [{ mot: 'Roca de mala calidad / caída', f: hoy }] } }] })[0].k === 'un:u'
);
const L = R({ visitas: [v({ sev: 'medio' }), v({ sev: 'alto', frente: 'b' })] });
B('orden', L[0].k === 'fr:b');
/* horómetro: al azar contra la cuenta directa */
let s = 5;
const r = () => (s = (s * 16807) % 2147483647) / 2147483647,
  md = n => new Date(Date.parse(hoy + 'T12:00:00Z') - n * 864e5).toISOString().slice(0, 10);
for (let i = 0; i < 500; i++) {
  const p = 2 + 18 * r(),
    c = 100 + 400 * r(),
    h = 1000 + 4000 * r(),
    u = h - c * 1.3 * r(),
    e = Math.floor(4 * r()),
    m = F.mant(
      {
        hor: h,
        pmH: c,
        pmU: u,
        horL: [
          [md(e + 10), h - 10 * p],
          [md(e + 5), h - 5 * p],
          [md(e), h]
        ]
      },
      hoy
    ),
    f = u + c - h - p * e;
  B('faltan horas', Math.abs(m.falta - f) < 1e-6 && Math.abs(m.ritmo - p) < 1e-6);
  B('nivel', m.niv === (f <= 0 ? 'bad' : f <= c * 0.1 || f / p <= 7 ? 'warn' : 'ok'));
}
B('sin plan', F.mant({ hor: 10 }, hoy) === null && F.mant({ pmH: 10 }, hoy) === null);
B('una lectura no da ritmo', F.mant({ hor: 10, pmH: 250, pmU: 0, horL: [[hoy, 10]] }, hoy).dias === null);
B('no baja', F.lectura({ hor: 100 }, hoy, 99) === null);
B('reemplaza el día', F.lectura({ hor: 5, horL: [[hoy, 5]] }, hoy, 7).horL.length === 1);
B(
  'tope 20',
  F.lectura({ hor: 5, horL: Array.from({ length: 30 }, (_, i) => [md(40 - i), i / 9]) }, hoy, 7).horL.length === 20
);
const now = Date.parse(hoy + 'T12:00:00Z'),
  P = (n, c) => ({
    equipo: 'e',
    causa: c,
    inicio: new Date(now - n * 864e5).toISOString(),
    fin: new Date(now - n * 864e5 + 36e5).toISOString()
  });
B('repite', F.repite([P(1, 'M'), P(9, 'M'), P(29, 'M'), P(2, 'E')], 'e', now, () => false)[0].h === 3);
B('fuera de 30', F.repite([P(1, 'M'), P(9, 'M'), P(31, 'M')], 'e', now, () => false).length === 0);
B('excluye', F.repite([P(1, 'M'), P(2, 'M'), P(3, 'M')], 'e', now, () => true).length === 0);
console.log(ok + ' de ' + (ok + mal) + ' comprobaciones correctas');
process.exit(mal ? 1 : 0);
