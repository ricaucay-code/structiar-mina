/* Verificación del reconocimiento de diseños con minas inventadas de respuesta conocida. Uso: node verificar.cjs */
require('../../app/vent/engine-vent.js');
const X = require('../../app/vent/diseno.js');
const M = require('./mina-inventada.cjs');
const V = globalThis.VENT;
let total = 0;
let mal = 0;
function ok(texto, bien, detalle) {
  total++;
  if (bien) return;
  mal++;
  console.log('FALLA ' + texto, detalle === undefined ? '' : JSON.stringify(detalle));
}
const cerca = (a, b, t) => Math.abs(a - b) <= t;

[
  { niveles: 4, dz: 25, n: 10, paso: 15, giro: 0.4 },
  { niveles: 3, dz: 20, n: 7, paso: 12, giro: 1.57 },
  { niveles: 6, dz: 30, n: 14, paso: 20, giro: -0.02, hueco: 2.5 },
  { niveles: 5, dz: 15, n: 9, paso: 10, giro: 2.6 }
].forEach(c => {
  const q = 'subniveles ' + JSON.stringify(c) + ': ';
  const d = X.leer(M.dxf(M.subniveles(c)));
  const t = d.D.tipos;
  const N = c.niveles;
  ok(q + 'método', d.D.metodo.id === 'sls', d.D.metodo);
  ok(q + 'separación', cerca(d.D.metodo.paso, c.paso, 0.2), d.D.metodo.paso);
  ok(q + 'altura', cerca(d.D.metodo.h, c.dz, 0.2), d.D.metodo.h);
  ok(
    q + 'niveles',
    d.D.niveles.length === N,
    d.D.niveles.map(n => n.n)
  );
  ok(q + 'cruceros', t.crucero.n === N * c.n, t.crucero);
  ok(q + 'slots', t.slot.n === 2 * N * c.n, t.slot);
  ok(q + 'galerías', t.galeria.n === N, t.galeria);
  ok(q + 'nichos', t.nicho.n === N, t.nicho);
  ok(q + 'chimeneas', cerca(t.chimenea.m, (N - 1) * c.dz, 0.1), t.chimenea);
  ok(
    q + 'rampas',
    cerca(t.rampa.m, (N - 1) * Math.hypot(60 * Math.PI, c.dz) + Math.hypot(300, 36), 0.02 * t.rampa.m),
    t.rampa
  );
  ok(q + 'conectada', d.D.partes.length === 1, d.D.partes);
  ok(q + 'huecos cerrados', c.hueco ? d.R.huecos.length > 0 : !d.R.huecos.length, d.R.huecos.length);
  ok(q + 'tajos', d.D.tajos.length === (N - 1) * c.n && d.D.tajos.every(x => cerca(x.L, 40, 0.5)), d.D.tajos.length);
  ok(q + 'boca más alta', cerca(d.bocas[0].z, 1000 + (N - 1) * c.dz + 36, 0.1), d.bocas[0]);

  /* la red conserva los metros y el motor de ventilación la resuelve con el caudal pedido */
  const fondo = d.R.N.reduce((m, p, i) => (p[2] < d.R.N[m][2] ? i : m), 0);
  const r = X.aRed(d.R, d.D, { sec: X.SECCIONES.grande, bocas: [d.bocas[0].nodo, fondo] });
  const m = r.ramas.reduce((s, b) => s + b.L, 0);
  const m0 = Object.values(t).reduce((s, x) => s + x.m, 0);
  ok(q + 'metros', cerca(m, m0, 0.001 * m0 + 0.05 * r.ramas.length), [m, m0]);
  ok(
    q + 'secciones',
    r.ramas.every(b => b.w === X.SECCIONES.grande[b.tipo][0] && b.L > 0)
  );
  const alta = r.nodos.filter(n => n.sup).sort((a, b) => b.z - a.z)[0];
  const b = r.ramas.find(x => x.a === alta.id || x.b === alta.id);
  b.fan = { tipo: 'fijo', q: b.b === alta.id ? 60 : -60 };
  const s = V.resolver(r, { msnm: 1000, tExt: 20, tInt: 20 });
  ok(q + 'aire resuelto', s.ok && cerca(Math.abs(s.ramas[b.id].q), 60, 0.01), s.err);
});

/* volumen de un cruce: dos labores de 4 × 4 que se cruzan ocupan 4 m menos que su suma; en T, 2 m menos */
const nodo = (id, x, y) => ({ id, x, y, z: 0 });
const tramo = (id, a, b) => ({ id, a, b, w: 4, h: 4 });
const N5 = [nodo('o', 0, 0), nodo('e', 50, 0), nodo('w', -50, 0), nodo('n', 0, 50), nodo('s', 0, -50)];
const suma = o => Object.values(o).reduce((s, x) => s + x, 0);
const brazos = ['e', 'w', 'n', 's'].map(k => tramo(k, 'o', k));
ok('cruce en X', cerca(suma(X.solapes(N5, brazos)), 4, 1e-9));
ok('cruce en T', cerca(suma(X.solapes(N5, brazos.slice(0, 3))), 2, 1e-9));
ok('codo: sin descuento', suma(X.solapes(N5, brazos.slice(1, 3))) === 0);

const cp = X.leer(M.dxf(M.camaras()));
ok('cámaras: método', cp.D.metodo.id === 'cp', cp.D.metodo);
ok('cámaras: sin tajos de subnivel', !cp.D.tajos.length);
ok('cámaras: 64 cruces', cp.R.N.length === 64, cp.R.N.length);

const de = X.leer(M.dxf(M.desarrollo()));
ok('desarrollo: no inventa método', de.D.metodo.id === '', de.D.metodo);
ok('desarrollo: una rampa', de.D.tipos.rampa.n === 1 && !de.D.tipos.crucero.n, de.D.tipos);
ok('archivo sin líneas', X.leer(M.dxf([])) === null);

/* red grande: lo que viaja a la nube vuelve idéntico y cabe */
(async () => {
  const d = X.leer(M.dxf(M.subniveles({ niveles: 12, n: 40, paso: 15 })));
  const r = X.aRed(d.R, d.D, {});
  const P = { nombre: 'x', nodos: r.nodos, ramas: r.ramas, labores: [] };
  P.ramas[3].fan = { tipo: 'curva', p0: 1500.123, qm: 80 };
  P.ramas[5].L = 12.3456789;
  P.ramas[7].n = 'Galería 007';
  delete P.ramas[9].zona;
  const e = await V.empaca(P);
  ok('red grande comprimida', !!e.gz && !e.ramas && JSON.stringify(P).length > 300000, JSON.stringify(P).length);
  ok('red grande cabe en la nube', JSON.stringify(e).length < 60000, JSON.stringify(e).length);
  ok('red grande vuelve idéntica', JSON.stringify(orden(await V.desempaca(e))) === JSON.stringify(orden(P)));
  console.log(total - mal + ' de ' + total + ' comprobaciones correctas');
  process.exit(mal ? 1 : 0);
})();
function orden(o) {
  if (!o || typeof o !== 'object') return o;
  if (Array.isArray(o)) return o.map(orden);
  return Object.fromEntries(
    Object.keys(o)
      .sort()
      .map(k => [k, orden(o[k])])
  );
}
