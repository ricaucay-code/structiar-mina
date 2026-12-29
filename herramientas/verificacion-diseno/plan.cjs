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
  ok(q + 'toneladas completas', cerca(p.total.ton + p.pilar, rese, 1e-6 * rese), [p.total.ton, p.pilar, rese]);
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

/* ---------- reglas de la secuencia, por método ----------
   Se comprueban aquí con la geometría de las cajas, sin usar las funciones del programa */
function abiertosJuntos(T, p) {
  const I = indice(p.tajos);
  const eje = t => t.x * Math.cos((t.az * Math.PI) / 180) + t.y * Math.sin((t.az * Math.PI) / 180);
  const lado = t => -t.x * Math.sin((t.az * Math.PI) / 180) + t.y * Math.cos((t.az * Math.PI) / 180);
  const mal = [];
  T.forEach((a, i) =>
    T.slice(0, i).forEach(b => {
      /* cajas que se tocan, aunque sea en una arista */
      if (Math.abs(eje(a) - eje(b)) > (a.L + b.L) / 2 + 0.5 || Math.abs(lado(a) - lado(b)) > (a.w + b.w) / 2 + 0.5)
        return;
      if (a.z > b.z + b.h + 0.5 || b.z > a.z + a.h + 0.5) return;
      const A = I[a.id];
      const B = I[b.id];
      const c = p.o.cura - 1e-9;
      if (A.abre < B.fin + c && B.abre < A.fin + c) mal.push([a.n, b.n]);
    })
  );
  return mal;
}
[
  { niveles: 7, dz: 25, n: 13, paso: 15, largo: 95, giro: 0.4 },
  { niveles: 5, dz: 20, n: 9, paso: 12, largo: 60, giro: 1.57 }
].forEach(c => {
  const { red, T } = mina(c);
  [
    { metodo: 'ps' },
    { metodo: 'ps', frente: 'extremos' },
    { metodo: 'ps', corona: 0, bloque: 2 },
    { metodo: 'cont' },
    { metodo: 'cont', frente: 'extremos', bloque: 3 },
    { metodo: 'hund' }
  ].forEach(o => {
    const q = 'secuencia ' + c.niveles + ' niveles ' + JSON.stringify(o) + ': ';
    const p = PM.mejor(red, T, o);
    ok(q + 'termina', p.ok && !p.pendientes, p.err || p.pendientes);
    const R = PM.revisa(T, p);
    ok(
      q + 'cumple sus reglas',
      R.every(x => !x.mal.length),
      R.map(x => [x.id, x.mal.length])
    );
    if (o.metodo !== 'hund')
      ok(
        q + 'ningún par de tajos en contacto abierto a la vez',
        !abiertosJuntos(T, p).length,
        abiertosJuntos(T, p).slice(0, 4)
      );
    else {
      const I = indice(p.tajos);
      ok(
        q + 'de arriba abajo y sin relleno',
        p.meses.every(m => !m.rell) &&
          T.every(a => T.every(b => b.col !== a.col || b.k !== a.k || b.z <= a.z || I[b.id].fin <= I[a.id].abre + 1e-9))
      );
    }
    /* la revisión no es decorativa: si se adelanta un tajo, lo dice */
    const roto = JSON.parse(JSON.stringify(p));
    roto.tajos.forEach(x => {
      if (x.abre > p.total.vida / 2) x.abre = 0.5;
    });
    ok(
      q + 'detecta una secuencia mala',
      PM.revisa(T, roto).some(x => x.mal.length)
    );
  });
});

/* ---------- bocas: el extremo alto de la rampa, nunca el fondo ---------- */
{
  const d = X.leer(
    M.dxf([
      [
        [0, 0, 100],
        [300, 0, 100]
      ],
      [
        [300, 0, 100],
        [600, 0, 140]
      ],
      [
        [0, 0, 100],
        [-300, 0, 60]
      ]
    ])
  );
  ok('boca en lo alto de la rampa', d.bocas.length === 1 && Math.abs(d.bocas[0].z - 140) < 0.5, d.bocas);
}

/* ---------- labores que existen y no están en el diseño ---------- */
[false, true].forEach(malla => {
  const q = 'existentes ' + (malla ? 'malla' : 'caras') + ': ';
  const U = [500000, 4000000];
  const e = (x, y, z) => [U[0] + x, U[1] + y, z];
  const pt = (id, x, y, z) => ({ id, n: id, x: U[0] + x, y: U[1] + y, z });
  const caja = (p, r, w, h) => ({ p, q: r, w, h, malla });
  const net = {
    nodos: [pt('a', 0, 0, 100), pt('b', 200, 0, 100), pt('c', 200, 60, 100)],
    ramas: [
      { id: 'r1', n: 'G1', a: 'a', b: 'b', w: 4, h: 4, L: 200, forma: 'rect', tipo: 'galeria', zona: 'Nivel 100' },
      { id: 'r2', n: 'C1', a: 'b', b: 'c', w: 4, h: 4, L: 60, forma: 'rect', tipo: 'crucero', zona: 'Nivel 100' }
    ]
  };
  /* galería del diseño, rampa de 300 m al 12 % que sube desde un extremo y chimenea de 3 × 3 × 60 m a mitad de galería */
  const S = M.solidos([
    caja(e(0, 0, 100), e(200, 0, 100), 4, 4),
    caja(e(2, 0, 100), e(-298, 0, 136), 4.5, 4.5),
    caja(e(98.5, 5, 101), e(101.5, 5, 101), 3, 60)
  ]);
  const r = CP.corre([S], net, [], { paso: 0.25 });
  ok(q + 'encuentra la rampa', r.ok && cerca(r.mas.m, 360, 30), r.err || r.mas.m);
  ok(q + 'una boca, en lo alto', r.mas.bocas === 1 && cerca(r.mas.nodos.find(n => n.sup).z, 136, 2.5), r.mas.nodos);
  ok(q + 'una chimenea con la cabeza libre', r.mas.chimeneas === 1 && r.mas.cabezas.length === 1, r.mas.cabezas);
  const t = CP.suma(JSON.parse(JSON.stringify(net)), r.mas, 'p_');
  const N = indice(t.nodos);
  ok(
    q + 'sin tramos colgados',
    t.ramas.every(b => N[b.a] && N[b.b]) && new Set(t.ramas.map(b => b.id)).size === t.ramas.length
  );
  /* todo queda en una sola pieza */
  const vis = new Set([t.nodos[0].id]);
  for (let i = 0; i < t.ramas.length; i++)
    t.ramas.forEach(b => {
      if (vis.has(b.a) || vis.has(b.b)) vis.add(b.a).add(b.b);
    });
  ok(
    q + 'unida a la mina',
    t.ramas.every(b => vis.has(b.a))
  );
  ok(
    q + 'metros del diseño intactos',
    cerca(
      t.ramas.filter(b => !b.real).reduce((s, b) => s + b.L, 0),
      260,
      0.2
    )
  );
  t.nodos.find(n => n.id === 'p_' + r.mas.cabezas[0].id).sup = true;
  t.ramas.forEach(b => (b.av = b.id === 'r2' ? 0 : 1));
  const p = PM.programa(t, [], { dev: 40 });
  const v = PA.ventilar(t, [], p, { mes: 0, flota: 'pequena', cr: V.criterios('PE', {}, 'pais'), msnm: 1500 });
  ok(
    q + 'entra por la rampa y sale por la chimenea',
    v.ok &&
      v.mejor.g === 0 &&
      v.mejor.bocas.length === 2 &&
      /^Boca/.test(v.mejor.bocas[0].n) &&
      v.mejor.bocas[0].q > 0 &&
      /Salida/.test(v.mejor.bocas[1].n),
    v.ok ? [v.mejor.n, v.mejor.bocas] : v.err
  );
});

/* ---------- mina modelo: el recorrido completo ---------- */
{
  const MM = require('../../app/vent/modelo.js').arma();
  const re = MM.real.res;
  ok('modelo: ocho niveles y sus tajos', MM.diseno.niveles === 8 && MM.tajos.length > 150, MM.tajos.length);
  ok(
    'modelo: lo excavado se mide',
    re.total.av > 40 && re.total.av < 55 && re.sobre[1] > 5 && re.tajos.hechos === 5,
    re
  );
  ok('modelo: mallas cerradas', MM.real.st.malas === 0);
  const a = indice(MM.ramas);
  MM.real.ramas.forEach(x => (a[x.id].av = x.av));
  const p = PM.mejor(MM, MM.tajos, {});
  ok('modelo: programa completo', p.ok && !p.pendientes && !p.sinAcceso.length, p.total);
  ok('modelo: sin tajos en contacto abiertos a la vez', !abiertosJuntos(MM.tajos, p).filter(x => x).length);
  ok(
    'modelo: cumple todas las reglas, también la del retorno de aire',
    PM.revisa(MM.tajos, p).every(x => !x.mal.length) && PM.revisa(MM.tajos, p).some(x => x.id === 'aire'),
    PM.revisa(MM.tajos, p).map(x => [x.id, x.mal.length])
  );
  ok('modelo: dos bocas y una chimenea a superficie', MM.nodos.filter(n => n.sup).length === 3);
  const falta = MM.ramas.reduce((s, b) => s + (b.av >= 0.98 ? 0 : b.L * (1 - (b.av || 0))), 0);
  ok('modelo: solo programa lo que falta', cerca(p.total.m, falta, 0.01 * falta), [p.total.m, falta]);
  const v = PA.ventilar(MM, MM.tajos, p, { cr: V.criterios('PE', {}, 'int'), msnm: 3000, tExt: 12, tInt: 18 });
  ok('modelo: circuito de aire', v.ok && v.mejor.ok, v.err);
  const w = PA.ventilar(MM, MM.tajos, p, { cr: V.criterios('PE', {}, 'pais'), msnm: 3000, tExt: 12, tInt: 18 });
  ok(
    'modelo: con las rampas y la chimenea que tiene, cumple',
    w.ok && w.mejor.cumple && w.mejor.g === 0 && w.mejor.nueva === 0,
    w.ok && [w.mejor.n, w.mejor.vmax]
  );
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
