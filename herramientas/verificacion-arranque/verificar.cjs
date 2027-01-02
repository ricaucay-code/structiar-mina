/* Comprueba la disposición de los alivios y los taladros puestos, movidos o retirados a mano
   (app/pro/engine-arranque.js y app/pro/engine-edicion.js). Uso: node herramientas/verificacion-arranque/verificar.cjs */
const E = require('../../app/pro/engine.js');
const A = require('../../app/pro/engine-arranque.js');
const X = require('../../app/pro/engine-edicion.js');
globalThis.SVE = E;
require('../../app/pro/engine-taladros.js');
let ok = 0,
  mal = 0;
const B = (n, c, d) => {
  if (c) return ok++;
  mal++;
  console.log('FALLA', n, d === undefined ? '' : JSON.stringify(d));
};
const cerca = (a, b, t = 1e-9) => Math.abs(a - b) <= t;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/* ---- disposiciones ---- */
const casos = Object.entries(A.POR_NUMERO).flatMap(([n, ids]) => ids.map(id => [+n, id]));
for (const [n, id] of casos)
  for (const D of [0.064, 0.089, 0.102, 0.127]) {
    const L = [n, id, D].join(' '),
      sep = A.separacion(D, 3, null),
      p = A.alivios(n, id, sep);
    B(L + ': número de alivios', p.length === n, p.length);
    B(
      L + ': centrados',
      cerca(
        p.reduce((s, q) => s + q.x, 0),
        0
      ) &&
        cerca(
          p.reduce((s, q) => s + q.y, 0),
          0
        )
    );
    const pares = p.flatMap((a, i) => p.slice(i + 1).map(b => dist(a, b)));
    B(L + ': separación mínima', !pares.length || cerca(Math.min(...pares), sep), [Math.min(...pares), sep]);
    B(L + ': queda roca entre alivios', !pares.length || Math.min(...pares) - D >= 0.05 - 1e-9);
    /* en fila = todos sobre una misma recta; con tres o más no puede pasar y con dos no va horizontal ni vertical */
    if (n > 2)
      B(
        L + ': no van en fila',
        p.some(
          (c, i) => i > 1 && Math.abs((p[1].x - p[0].x) * (c.y - p[0].y) - (p[1].y - p[0].y) * (c.x - p[0].x)) > 1e-4
        )
      );
    if (n === 2) B(L + ': en diagonal', Math.abs(p[0].x - p[1].x) > 0.03 && Math.abs(p[0].y - p[1].y) > 0.03);
    const s1 = A.primeraSeccion({
        n,
        disposicion: id,
        sep,
        equivalente: D * Math.sqrt(n),
        diametro: D,
        cargado: 0.045
      }),
      d = s1.cargados.map(c => Math.min(...s1.alivios.map(a => dist(a, c))));
    B(L + ': cuatro cargados', s1.cargados.length === 4);
    B(L + ': cargados a 1,5·Ø o más', Math.min(...d) >= 1.5 * D - 1e-9, d);
    B(L + ': ninguno a más de 2,5·Ø o 4 diámetros de carga', Math.max(...d) <= Math.max(2.5 * D, 0.19), d);
    if (n !== 3) B(L + ': todos a la misma distancia', Math.max(...d) - Math.min(...d) < 1e-9, d);
  }
B('pide una disposición que no sirve para ese número', A.elegir(3, 'cuadrado') === 'triangulo');
B('sin alivios', A.elegir(0, 'rombo') === null && A.alivios(0, 'rombo', 0.2).length === 0);
B('datos a medio escribir', A.elegir('', 'auto') === null && A.elegir(9, 'auto') === 'hexagono');
B('separación escrita', A.separacion(0.1, 3, 0.3) === 0.3 && cerca(A.separacion(0.1, 3, 0.01), 0.11));

/* ---- diseño completo ---- */
const diseno = (cambios = {}) => {
  const d = E.defaults();
  Object.assign(d.geom, { W: 5, H: 5.5, L: 4.5 });
  d.malla.d = 45;
  d.corte.dAliv = 102;
  Object.entries(cambios).forEach(([k, v]) => {
    if (v && typeof v === 'object' && !Array.isArray(v) && k !== 'edicion') Object.assign(d[k], v);
    else d[k] = v;
  });
  return d;
};
const calcula = d => E.disenar(d, E.CATALOGO);
for (const [n, id] of casos)
  for (const [W, H] of [
    [5, 5.5],
    [3, 3],
    [4, 4]
  ]) {
    const R = calcula(diseno({ geom: { W, H, L: W > 3 ? 3.5 : 2.4 }, corte: { nAliv: n, disp: id } })),
      L = [n, id, W].join(' ');
    B(L + ': disposición usada', R.corte.disp === id);
    B(L + ': alivios en la malla', R.nAl === n);
    B(L + ': Ø equivalente', cerca(R.phiEq, 0.102 * Math.sqrt(n)));
    B(L + ': sin taladros sin cara libre', R.sinCara === 0, R.sinCara);
    R.corte.secs.forEach((s, k) => {
      if (k) B(L + ': secciones giradas 45°', cerca(Math.abs(s.ang - R.corte.secs[k - 1].ang), Math.PI / 4));
      const q = R.holes.filter(h => h.t === 'arranque' && h.sec === s.n).length;
      B(L + ': sección completa, sin uno, o ninguna', k < 2 ? q === 4 : q === 0 || q >= 3, [s.n, q]);
    });
  }
/* un diseño guardado antes no cambia: sus alivios siguen en fila hasta que el usuario elija otra disposición */
{
  const d = diseno();
  delete d.corte.disp;
  const R = calcula(d),
    al = R.holes.filter(h => h.t === 'alivio');
  B('diseño anterior: alivios como se guardaron', R.corte.disp === null && al[0].y === al[1].y);
  B('diseño anterior: 1,15·Ø entre centros', cerca(dist(al[0], al[1]), 0.102 * 1.15));
}

/* ---- cambios a mano ---- */
const d0 = diseno(),
  R0 = calcula(d0),
  C0 = { x: R0.cx, y: R0.cy },
  con = edicion => calcula(diseno({ edicion }));
const suma = R =>
  cerca(
    R.kg,
    R.holes.reduce((s, h) => s + (h.kg || 0), 0),
    1e-6
  ) && R.nCarg + R.nAl === R.holes.length;
B('sin cambios no hay edición', R0.edicion === null && con({ quitar: [], agregar: [] }).edicion === null);

for (const tipo of Object.keys(X.TIPOS)) {
  const punto =
    tipo === 'zapatera' ? { x: 0.4, y: 0.15 } : tipo === 'contorno' ? { x: 2.35, y: 2.15 } : { x: 0.55, y: 2.6 };
  const e = X.agregar(null, tipo, punto.x, punto.y, C0),
    R = con(e),
    h = R.holes.find(o => o.manual);
  B(tipo + ': se agrega uno', R.holes.length === R0.holes.length + 1 && !!h && h.t === tipo);
  B(tipo + ': donde se pidió', cerca(h.x, punto.x, 1e-3) && cerca(h.y, punto.y, 1e-3), h);
  B(tipo + ': carga y secuencia', tipo === 'alivio' ? h.kg === 0 : h.kg > 0 && h.ms > 0 && h.p > 0, h);
  B(tipo + ': totales cuadran', suma(R));
  B(tipo + ': su explosivo entra al total', cerca(R.kg - R0.kg, h.kg, 1e-6), [R.kg - R0.kg, h.kg]);
  B(tipo + ': los metros suben', cerca(R.perfM - R0.perfM, 4.5));
  B(tipo + ': coordenadas en el archivo', E.TAL.taladros(R).length === R.holes.length);
  const q = con(X.quitar(e, h, C0));
  B(tipo + ': al quitarlo vuelve la malla', q.holes.length === R0.holes.length && cerca(q.kg, R0.kg));
}
R0.holes.forEach(h => {
  const R = con(X.quitar(null, h, C0));
  B('quitar ' + h.id, R.holes.length === R0.holes.length - 1 && !R.holes.some(o => o.t === h.t && dist(o, h) < 1e-6));
  B('quitar ' + h.id + ': totales', suma(R) && isFinite(R.fc) && isFinite(R.costo.total));
});
{
  const h = R0.holes.find(o => o.t === 'destrozo'),
    e = X.mover(null, h, h.x + 0.2, h.y + 0.1, C0),
    R = con(e),
    m = R.holes.find(o => o.manual);
  B('mover', R.holes.length === R0.holes.length && cerca(m.x, h.x + 0.2, 1e-3) && cerca(m.y, h.y + 0.1, 1e-3));
  B('mover cuenta como movido', JSON.stringify(X.cuenta(e)) === '{"agregados":0,"movidos":1,"retirados":0}');
  const e2 = X.mover(e, m, 0.5, 4.3, C0);
  B('mover otra vez no duplica', e2.agregar.length === 1 && e2.quitar.length === 1 && X.cuenta(e2).movidos === 1);
  B('mover no toca la edición recibida', cerca(e.agregar[0].x, h.x + 0.2, 1e-3));
  const e3 = X.quitar(
    e2,
    con(e2).holes.find(o => o.manual),
    C0
  );
  B(
    'quitar un movido cuenta como retirado',
    JSON.stringify(X.cuenta(e3)) === '{"agregados":0,"movidos":0,"retirados":1}'
  );
  const f = R0.guias.filas.find(x => x.k === h.fila),
    g = R.guias.filas.find(x => x.k === h.fila);
  B('la tabla de marcación resta el taladro', g.n === f.n - 1);
}
/* los cambios del arranque acompañan al corte */
{
  const a = R0.holes.find(o => o.t === 'arranque' && o.sec === 2),
    e = X.mover(null, a, a.x + 0.05, a.y, C0),
    R = calcula(diseno({ edicion: e, corte: { dx: 0.3, y: 1.8 } })),
    m = R.holes.find(o => o.manual);
  B(
    'el corte se mueve con sus cambios',
    cerca(m.x - R.cx, a.x + 0.05 - R0.cx, 1e-3) && cerca(m.y - R.cy, a.y - R0.cy, 1e-3)
  );
  B('sigue en su sección', m.sec === 2 && R.edicion.sinLugar === 0);
  B('al cambiar de arranque se sueltan', !X.hay(X.sinCorte(e)));
}
/* alivio: agregar o quitar escariados cambia el avance que da el corte */
{
  const al = R0.holes.filter(o => o.t === 'alivio'),
    menos = con(X.quitar(null, al[0], C0)),
    mas = con(X.agregar(null, 'alivio', R0.cx, R0.cy, C0));
  B('un alivio menos', cerca(menos.phiEq, 0.102) && menos.Lmax < R0.Lmax, menos.phiEq);
  B('un alivio más', cerca(mas.phiEq, 0.102 * Math.sqrt(3)) && mas.Lmax > R0.Lmax, mas.phiEq);
  let e = null;
  al.forEach(h => (e = X.quitar(e, h, C0)));
  B(
    'sin alivios avisa',
    con(e).alertas.some(x => x.nivel === 'error' && /sin taladros de alivio/.test(x.txt))
  );
}
/* avisos */
{
  const h = R0.holes.find(o => o.t === 'destrozo'),
    junto = con(X.agregar(null, 'destrozo', h.x + 0.06, h.y, C0));
  B(
    'avisa si dos taladros casi se tocan',
    junto.alertas.some(x => x.k === 'edicion' && /menos de 5 cm/.test(x.txt))
  );
  let e = null;
  R0.holes.filter(o => o.t === 'destrozo' && o.y > 3).forEach(o => (e = X.quitar(e, o, C0)));
  B(
    'avisa si queda roca sin romper',
    con(e).alertas.some(x => x.k === 'edicion' && /Queda roca a/.test(x.txt))
  );
  const otra = calcula(diseno({ edicion: e, geom: { W: 3, H: 3 } }));
  B(
    'cambió la sección: avisa y no inventa',
    otra.edicion.sinLugar > 0 && otra.alertas.some(x => /ya no coincide/.test(x.txt))
  );
  const fuera = con({ agregar: [{ t: 'destrozo', x: 9, y: 1 }] });
  B(
    'un punto fuera de la sección no se perfora',
    fuera.holes.length === R0.holes.length && fuera.edicion.sinLugar === 1
  );
}
/* datos dañados o a medio guardar */
for (const e of [
  null,
  {},
  [],
  'x',
  { quitar: 'no', agregar: 5 },
  {
    quitar: [null, {}, { t: 'otro', x: 1, y: 1 }],
    agregar: [
      { t: 'destrozo', x: null, y: 2 },
      { t: 'destrozo', x: 'a', y: 2 }
    ]
  }
]) {
  const R = con(e);
  B('edición dañada no altera la malla ' + JSON.stringify(e), R.holes.length === R0.holes.length && cerca(R.kg, R0.kg));
}
/* cuña en V: un taladro agregado toma el ángulo de su V */
{
  const R = calcula(diseno({ corte: { tipo: 'cuna' } })),
    c = { x: R.cx, y: R.cy },
    v = R.holes.find(o => o.sec === 1),
    R2 = calcula(diseno({ corte: { tipo: 'cuna' }, edicion: X.agregar(null, 'arranque', v.x, v.y + 0.3, c) })),
    m = R2.holes.find(o => o.manual);
  B('cuña: ángulo de sus vecinos', m.inc === v.inc && m.sec === 1, m);
  B('cuña: coordenadas', E.TAL.taladros(R2).length === R2.holes.length);
}

/* ---- calidad de la roca ---- */
B('GSI 60 es RMR 65', E.rmrDe({ clasif: 'gsi', gsi: 60 }) === 65);
B('Q 1 es RMR 44', E.rmrDe({ clasif: 'q', q: 1 }) === 44 && E.rmrDe({ clasif: 'q', q: 10 }) === 65);
B('límites', E.rmrDe({ clasif: 'q', q: 1000 }) === 95 && E.rmrDe({ clasif: 'q', q: 0.001 }) === 10);
B('falta el dato', E.rmrDe({ clasif: 'gsi' }) === null && E.rmrDe({ clasif: 'vista', clase: '' }) === null);
B('RMR directo', E.rmrDe({ rmr: 57 }) === 57);
Object.keys(E.CLASES).forEach(k => B('clase ' + k, E.claseDe(E.CLASES[k].rmr) === k));
B(
  'electrónico: 0,1 %',
  E.dispersion({ serie: 'ELEC', disp: 3 }) === 0.1 && E.dispersion({ serie: 'MS', disp: 3 }) === 3
);

console.log('arranque: ' + ok + ' de ' + (ok + mal) + ' correctas');
process.exit(mal ? 1 : 0);
