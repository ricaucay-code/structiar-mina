/* Verificación del plan de mina, la ventilación por niveles y la comparación con lo real. Minas inventadas.
   Uso: node plan.cjs */
require('../../app/vent/engine-vent.js');
const X = require('../../app/vent/diseno.js');
const PM = require('../../app/vent/plan-mina.js');
const PA = require('../../app/vent/plan-aire.js');
const CP = require('../../app/vent/compara.js');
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
const indice = l => Object.fromEntries(l.map(x => [x.id, x]));
function mina(c, flota) {
  const d = X.leer(M.dxf(M.subniveles(c)));
  const alta = d.bocas.slice().sort((a, b) => b.z - a.z)[0];
  const red = X.aRed(d.R, d.D, {
    sec: X.SECCIONES[flota || 'mediana'],
    sin: { slot: 1, nicho: 1 },
    bocas: [alta.nodo]
  });
  return { d, red, T: PM.tajos(d.D, red) };
}

[
  { niveles: 4, dz: 25, n: 10, paso: 15, largo: 80, giro: 0.4 },
  { niveles: 3, dz: 20, n: 7, paso: 12, largo: 60, giro: 1.57 },
  { niveles: 6, dz: 30, n: 14, paso: 20, largo: 100, giro: -0.02 }
].forEach(c => {
  const q = 'plan ' + JSON.stringify(c) + ': ';
  const { red, T } = mina(c);
  const N = indice(red.nodos);
  const B = indice(red.ramas);
  /* los slots van a 35 m y a 5 m del fondo: ese es el largo del tajo */
  const L = c.largo - 5 - 35;
  const paneles = Math.max(1, Math.ceil(L / 30 - 0.15));
  ok(q + 'número de tajos', T.length === (c.niveles - 1) * c.n * paneles, T.length);
  ok(
    q + 'volumen de las cajas',
    cerca(
      T.reduce((s, t) => s + t.w * t.h * t.L, 0),
      (c.niveles - 1) * c.n * L * c.paso * c.dz,
      0.01 * (c.niveles - 1) * c.n * L * c.paso * c.dz
    )
  );
  ok(q + 'nombres únicos', new Set(T.map(t => t.n)).size === T.length);
  /* el centro del tajo cae sobre su crucero */
  ok(
    q + 'cada tajo sobre su crucero',
    T.every(t =>
      t.r.some(id => {
        const a = N[B[id].a];
        const b = N[B[id].b];
        const l = Math.hypot(b.x - a.x, b.y - a.y);
        const d = Math.abs((b.x - a.x) * (a.y - t.y) - (a.x - t.x) * (b.y - a.y)) / l;
        if (process.env.VER) console.log(t.n, d);
        return d < 0.3;
      })
    )
  );
  const p = PM.mejor(red, T, { flota: 'mediana' });
  ok(q + 'programa', p.ok && !p.pendientes && !p.sinAcceso.length, [p.pendientes, p.sinAcceso]);
  const rese = T.reduce((s, t) => s + PM.toneladas(t).tot, 0);
  ok(q + 'toneladas completas', cerca(p.total.ton, rese, 1e-6 * rese), [p.total.ton, rese]);
  const metros = red.ramas.reduce((s, b) => s + b.L, 0);
  ok(q + 'metros completos', cerca(p.total.m, metros, 1e-6 * metros), [p.total.m, metros]);
  ok(
    q + 'no supera las capacidades',
    p.meses.every(m => m.m <= p.o.dev + 1e-6 && m.ton <= p.o.ton + 1e-6 && m.rell <= p.o.rell + 1e-6)
  );
  const PT = indice(p.tajos);
  const PR = indice(p.ramas);
  const IT = indice(T);
  ok(
    q + 'cruceros antes del tajo',
    T.every(t => t.r.concat(t.r2).every(r => PR[r].fin <= PT[t.id].ini + 1e-9))
  );
  ok(
    q + 'primarios rellenos antes que el secundario',
    T.filter(t => t.s === 'S').every(t =>
      T.filter(u => u.zona === t.zona && u.k === t.k && Math.abs(u.col - t.col) === 1).every(
        u => PT[u.id].fin + p.o.cura <= PT[t.id].ini + 1e-9
      )
    )
  );
  ok(
    q + 'en retirada: primero el panel del fondo',
    T.every(t => t.k === 1 || PT[T.find(u => u.r[0] === t.r[0] && u.k === t.k - 1).id].fin <= PT[t.id].ini)
  );
  ok(
    q + 'cada labor sale de otra ya excavada',
    p.ramas.every(r => {
      const b = B[r.id];
      if (N[b.a].sup || N[b.b].sup) return true;
      return red.ramas.some(
        x => x !== b && [x.a, x.b].some(k => k === b.a || k === b.b) && PR[x.id].fin <= r.ini + 0.25 + 1e-9
      );
    })
  );
  const F = PM.frentes(red, T, p, p.total.primera, p.total.primera + 3);
  ok(
    q + 'frentes para planificar',
    F.some(f => f.tipo === 'Tajo' && f.seq.largo > 0) && F.every(f => f.nombre && f.ancho > 0 && f.alto > 0)
  );
  ok(
    q + 'orden de los tajos sin huérfanos',
    F.every(f => !f.seq || !f.seq.antes || F.some(g => g.clave === f.seq.antes))
  );
  void IT;

  /* ---------- aire ---------- */
  const cr = V.criterios('PE', {}, 'int');
  const v = PA.ventilar(red, T, p, { flota: 'mediana', cr, msnm: 1500, tExt: 15, tInt: 22 });
  ok(q + 'plan de ventilación', v.ok && v.mejor.ok, v.err || v.fallidas);
  if (!v.ok) return;
  const net = v.mejor.net;
  const s = V.resolver(net, { msnm: 1500, tExt: 22, tInt: 22 });
  ok(q + 'la red resuelve', s.ok && s.resQ < 1e-4, s.err);
  Object.keys(v.q).forEach(z => {
    const r = net.ramas.filter(b => b.col === 'ret' && b.zona === z && b.n.startsWith('Retorno'));
    const llega = r.reduce((a, b) => a + (b.cerr ? 0 : s.ramas[b.id].q), 0);
    ok(q + 'aire en ' + z, cerca(llega, v.q[z], 0.05 * v.q[z]), [llega, v.q[z]]);
  });
  ok(
    q + 'niveles sin trabajo, cerrados',
    net.ramas.every(b => b.col !== 'ret' || !b.n.startsWith('Retorno') || v.q[b.zona] || b.cerr)
  );
  const inR = indice(net.ramas);
  ok(
    q + 'cada labor toma de un tramo con aire',
    v.mejor.labores.every(l => l.rama && (l.justo || Math.abs(s.ramas[l.rama].q) > 0.5) && inR[l.rama])
  );
  const cabezas = net.nodos.filter(k => k.sup && k.n.includes('de aire'));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  ok(
    q + 'ingreso y retorno no salen en el mismo sitio',
    cabezas.every(a => cabezas.every(b => a.n.slice(0, 6) === b.n.slice(0, 6) || dist(a, b) > 40)),
    cabezas.map(k => [k.n, k.x, k.y])
  );
  ok(q + 'ventilador en la salida de cada retorno', net.ramas.filter(b => b.fan).length === v.mejor.ret);
  ok(
    q + 'aire que entra = aire que sale = requerido',
    cerca(s.entra, s.sale, 1e-3) && cerca(s.entra, v.mejor.Q, 0.03 * v.mejor.Q),
    [s.entra, v.mejor.Q]
  );
});

/* ---------- mina modelo: el recorrido completo ---------- */
{
  const MM = require('../../app/vent/modelo.js').arma();
  const re = MM.real.res;
  ok('modelo: ocho niveles y sus tajos', MM.diseno.niveles === 8 && MM.tajos.length > 150, MM.tajos.length);
  ok(
    'modelo: lo excavado se mide',
    re.total.av > 20 && re.total.av < 45 && re.sobre[1] > 5 && re.tajos.hechos === 5,
    re
  );
  ok('modelo: mallas cerradas', MM.real.st.malas === 0);
  const a = indice(MM.ramas);
  MM.real.ramas.forEach(x => (a[x.id].av = x.av));
  const p = PM.mejor(MM, MM.tajos, {});
  ok('modelo: programa completo', p.ok && !p.pendientes && !p.sinAcceso.length, p.total);
  const falta = MM.ramas.reduce((s, b) => s + (b.av >= 0.98 ? 0 : b.L * (1 - (b.av || 0))), 0);
  ok('modelo: solo programa lo que falta', cerca(p.total.m, falta, 0.01 * falta), [p.total.m, falta]);
  const v = PA.ventilar(MM, MM.tajos, p, { cr: V.criterios('PE', {}, 'int'), msnm: 3000, tExt: 12, tInt: 18 });
  ok('modelo: circuito de aire', v.ok && v.mejor.ok, v.err);
}

/* ---------- accesos que faltan ---------- */
{
  const d = X.leer(
    M.dxf([
      [
        [0, 0, 100],
        [200, 0, 100]
      ],
      [
        [40, 20, 80],
        [200, 20, 80]
      ]
    ])
  );
  const red = X.aRed(d.R, d.D, { bocas: [0] });
  const a = PM.accesos(red);
  ok('una rampa para la parte suelta', a.length === 1 && cerca(a[0].L, 142, 1), a);
  ok(
    'sin bocas no propone nada',
    PM.accesos({ nodos: red.nodos.map(n => ({ ...n, sup: false })), ramas: red.ramas }).length === 0
  );
}

/* ---------- diseño contra real: medidas conocidas ---------- */
[false, true].forEach(malla => {
  const q = 'real ' + (malla ? 'malla' : 'caras') + ': ';
  const nodos = [
    { id: 'a', x: 500000, y: 4000000, z: 100 },
    { id: 'b', x: 500080, y: 4000060, z: 100 },
    { id: 'c', x: 500140, y: 3999980, z: 100 }
  ];
  const ramas = [
    { id: 'r1', a: 'a', b: 'b', w: 4, h: 4, L: 100, forma: 'rect', tipo: 'galeria', zona: 'Nivel 100' },
    { id: 'r2', a: 'b', b: 'c', w: 4, h: 4, L: 100, forma: 'rect', tipo: 'galeria', zona: 'Nivel 100' }
  ];
  /* r1 completa y 0,5 m más ancha y alta, corrida 0,3 m a un lado; r2 excavada a la mitad y exacta */
  const c = 0.3;
  const m = [500100, 4000006.67 - 0.0, 100];
  m[0] = 500080 + 30;
  m[1] = 4000060 - 40;
  const S = M.solidos([
    {
      p: [500000 + 0.6 * c, 4000000 - 0.8 * c, 99.9],
      q: [500080 + 0.6 * c, 4000060 - 0.8 * c, 99.9],
      w: 4.5,
      h: 4.5,
      malla
    },
    { p: [500080, 4000060, 100], q: m, w: 4, h: 4, malla, alReves: true },
    /* repetido: lo que se superpone no se cuenta dos veces */
    { p: [500080, 4000060, 100], q: m, w: 4, h: 4, malla },
    /* un tajo de 15 × 25 × 30 */
    { p: [500300, 4000000, 100], q: [500330, 4000000, 100], w: 15, h: 25, malla }
  ]);
  const T = [
    { id: 't1', x: 500315, y: 4000000, z: 100, az: 0, w: 15, h: 25, L: 30 },
    { id: 't2', x: 500400, y: 4000000, z: 100, az: 0, w: 15, h: 25, L: 30 }
  ];
  const r = CP.corre([S], { nodos, ramas }, T, { paso: 0.2 });
  ok(q + 'lee', r.ok, r.err);
  if (!r.ok) return;
  const A = indice(r.ramas);
  ok(q + 'avance', A.r1.av === 1 && cerca(A.r2.av, 0.5, 0.03), [A.r1.av, A.r2.av]);
  ok(q + 'sección', cerca(A.r1.A, 20.25, 0.7) && cerca(A.r2.A, 16, 0.6), [A.r1.A, A.r2.A]);
  ok(q + 'ancho y alto', cerca(A.r1.w, 4.5, 0.15) && cerca(A.r1.h, 4.5, 0.02), [A.r1.w, A.r1.h]);
  ok(q + 'desvío del eje', cerca(A.r1.eje, 0.3, 0.11) && A.r2.eje <= 0.1, [A.r1.eje, A.r2.eje]);
  ok(q + 'piso', cerca(A.r1.piso, -0.1, 0.01), A.r1.piso);
  ok(q + 'tajos', CP.estadoT(r.tajos[0]) === 2 && cerca(r.tajos[0].vol, 11250, 250) && r.tajos[1].vol === 0, r.tajos);
  const vol = 4.5 * 4.5 * 100 + 16 * 50 + 11250;
  ok(q + 'volumen total', cerca(r.st.vol, vol, 0.012 * vol), [r.st.vol, vol]);
  ok(q + 'mallas cerradas', r.st.malas === 0 && r.st.solidos >= (malla ? 4 : 1), r.st);
});
{
  const net = {
    nodos: [
      { id: 'a', x: 0, y: 0, z: 0 },
      { id: 'b', x: 50, y: 0, z: 0 }
    ],
    ramas: [{ id: 'r', a: 'a', b: 'b', w: 4, h: 4, L: 50, forma: 'rect' }]
  };
  ok('otras coordenadas', !CP.corre([M.solidos([{ p: [90, 90, 0], q: [140, 90, 0], w: 4, h: 4 }])], net, []).ok);
  const x = CP.corre(['0\nSECTION\n2\nENTITIES\n0\n3DSOLID\n8\n0\n0\nENDSEC\n0\nEOF\n'], net, []);
  ok('avisa de sólidos ACIS', !x.ok && /ACIS/.test(x.err), x);
}

console.log(total - mal + ' de ' + total + ' comprobaciones correctas');
process.exit(mal ? 1 : 0);
