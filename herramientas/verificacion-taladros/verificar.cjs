/* Comprueba las coordenadas de boca y fondo de cada taladro (app/pro/engine-taladros.js).
   La geometría se recalcula aquí por otro camino. Uso: node herramientas/verificacion-taladros/verificar.cjs */
const E = require('../../app/pro/engine.js');
globalThis.SVE = E;
require('../../app/pro/engine-geo.js');
E.LH = E.LH || require('../../app/pro/engine-lh.js');
require('../../app/pro/engine-taladros.js');
const T = E.TAL;
let ok = 0,
  mal = 0;
const B = (n, c, d) => {
  if (c) return ok++;
  mal++;
  console.log('FALLA', n, d === undefined ? '' : JSON.stringify(d));
};
const cerca = (a, b, t = 1e-9) => Math.abs(a - b) <= t;
const igual = (p, q, t = 1e-9) => p.every((v, i) => cerca(v, q[i], t));
const rad = g => (g * Math.PI) / 180;
const LOC = { e: 781234.567, n: 9712345.678, z: 1420.25 };
const frente = (cambios = {}, loc) => {
  const d = E.defaults();
  Object.entries(cambios).forEach(([k, v]) => Object.assign(d[k], v));
  if (loc) d.loc = loc;
  return E.disenar(d, E.CATALOGO);
};
const tajo = (cambios = {}, loc) => {
  const d = Object.assign(E.LH.defaultsLH(), { tipo: 'larga' });
  Object.entries(cambios).forEach(([k, v]) => {
    if (v && typeof v === 'object' && !Array.isArray(v)) Object.assign(d[k], v);
    else d[k] = v;
  });
  if (loc) d.loc = loc;
  return E.LH.disenarLH(d);
};

/* ida y vuelta: el archivo reconstruye la malla, con y sin ubicación, para Excel y para otros programas */
const casos = [];
for (const forma of ['herradura', 'rect'])
  for (const [W, H, L] of [
    [2, 2, 1.2],
    [3.5, 3.5, 2.4],
    [5, 5, 3.9]
  ])
    for (const tipo of ['quemado2', 'quemadoH', 'linea', 'cuna'])
      for (const [rumbo, grad] of [
        [0, 0],
        [137, 12],
        [359, -15]
      ])
        casos.push([
          [forma, W, L, tipo, rumbo].join(' '),
          loc => frente({ geom: { forma, W, H, L, rumbo, grad }, corte: { tipo } }, loc)
        ]);
for (const modo of ['asc', 'desc'])
  for (const rumbo of [0, 222])
    for (const sentido of ['rumbo', 'contra'])
      for (const estaciones of [
        [],
        [
          { x: 0, w: 2, dip: 65 },
          { x: 30, w: 4, dip: 80, off: 0.6 }
        ]
      ])
        casos.push([
          ['tajo', modo, rumbo, sentido, estaciones.length].join(' '),
          loc => tajo({ perf: { modo }, rumbo, estaciones }, loc && { ...loc, sentido })
        ]);
for (const [nombre, arma] of casos)
  for (const loc of [undefined, LOC]) {
    const R = arma(loc);
    const n = T.taladros(R).length;
    B(nombre + ' tiene taladros', n > 3, n);
    for (const excel of [false, true]) {
      const texto = T.csv(R, excel);
      const d = T.diferencia(texto, R);
      B(nombre + ' reconstruye', d <= T.TOLERANCIA, d);
      B(nombre + ' sin huecos', !/NaN|undefined|Infinity|null/.test(texto));
      const f = T.lee(texto);
      B(nombre + ' filas', f.length === n && 'boca_este' in f[0] === !!loc);
      /* otro lector, sin usar el del programa: la longitud sale de las coordenadas */
      const [cab, ...L] = texto.split('\r\n').map(l => l.split(excel ? ';' : ','));
      const v = (fila, k) => +fila[cab.indexOf(k)].replace(',', '.');
      const ejes = loc ? ['este', 'norte', 'cota'] : ['x', 'y', 'z'];
      B(
        nombre + ' longitud',
        L.every(r => {
          const dist = Math.hypot(...ejes.map(k => v(r, 'fondo_' + k) - v(r, 'boca_' + k)));
          return cerca(dist, v(r, 'longitud_m'), 0.0025);
        })
      );
    }
  }

/* el archivo que no es, se nota */
{
  const R = frente({}, LOC);
  const t = T.csv(R, false);
  B('falta una fila', T.diferencia(t.split('\r\n').slice(0, -1).join('\r\n'), R) === Infinity);
  const filas = t.split('\r\n');
  const c = filas[4].split(',');
  c[9 + 4] = (+c[9 + 4] + 0.05).toFixed(3);
  filas[4] = c.join(',');
  B('un punto corrido 5 cm', T.diferencia(filas.join('\r\n'), R) > 0.04);
  B('sin ubicación completa no inventa', T.ejes(frente({}, { e: 1, n: null, z: 3 })) === null);
  B('cota cero sí es una cota', T.ejes(frente({}, { e: 0, n: 0, z: 0 })) !== null);
}

/* frente: posición a mano */
{
  const g = { forma: 'rect', W: 4, H: 4, L: 3, rumbo: 90, grad: 0 };
  const R = frente({ geom: g, corte: { tipo: 'quemado2' } }, { e: 1000, n: 2000, z: 300 });
  const X = T.ejes(R);
  B('al este: la derecha es el sur', igual(T.aMina(X, [1, 2, 3]), [1003, 1999, 302]), T.aMina(X, [1, 2, 3]));
  const realce = 0.1 + 0.03 * 3;
  const L = T.taladros(R);
  const esquina = L.find(t => t.tipo === 'contorno' && t.boca[0] > 1.8 && t.boca[1] > 3.8);
  B('esquina abre a los dos lados', igual(esquina.fondo, [1.85 + realce, 3.85 + realce, 3]), esquina);
  const tabla = L.find(t => t.tipo === 'contorno' && t.boca[0] < -1.8 && t.boca[1] < 2);
  B('tabla abre al hastial', igual(tabla.fondo, [-1.85 - realce, tabla.boca[1], 3]), tabla);
  const zap = L.filter(t => t.tipo === 'zapatera');
  B(
    'zapateras al piso',
    zap.every(t => cerca(t.fondo[1], 0.15 - realce))
  );
  B(
    'zapatera del centro no se abre',
    cerca(zap[1].fondo[0], zap[1].boca[0]) && cerca(zap[0].fondo[0], zap[0].boca[0] - realce)
  );
  B(
    'los demás son paralelos al eje',
    L.filter(t => !/contorno|zapatera/.test(t.tipo)).every(t => igual(t.fondo, [t.boca[0], t.boca[1], 3]))
  );
  const f = T.lee(T.csv(R));
  const recto = f.find(t => t.tipo === 'arranque');
  B('azimut del arranque', recto.azimut_grados === 90 && recto.inclinacion_grados === 0, recto);
  B('diámetro del alivio', f.find(t => t.tipo === 'alivio').diametro_mm === R.d.corte.dAliv);
}
/* arco: el realce sale perpendicular a la corona */
{
  const R = frente({ geom: { forma: 'herradura', W: 4, H: 4, L: 3 } });
  const clave = T.taladros(R)
    .filter(t => t.tipo === 'contorno')
    .sort((a, b) => b.boca[1] - a.boca[1])[0];
  const abre = Math.hypot(clave.fondo[0] - clave.boca[0], clave.fondo[1] - clave.boca[1]);
  B('realce en la corona', cerca(abre, 0.19, 1e-9) && clave.fondo[1] > clave.boca[1], clave);
}
/* rampa: los barrenos suben con la gradiente */
{
  const R = frente({ geom: { rumbo: 30, grad: 12, L: 3 }, corte: { tipo: 'quemado2' } }, LOC);
  const a = T.lee(T.csv(R)).find(t => t.tipo === 'arranque');
  B('inclinación de la rampa', cerca(a.inclinacion_grados, (Math.atan(0.12) * 180) / Math.PI, 0.02), a);
  B('rumbo de la rampa', cerca(a.azimut_grados, 30, 0.03), a.azimut_grados);
  B('sube 12 %', cerca(a.fondo_cota - a.boca_cota, 3 * Math.sin(Math.atan(0.12)), 0.0011));
}
/* cuña: cada par se junta a 0,2 m en el fondo, a su propia profundidad */
{
  const R = frente({ geom: { W: 5, H: 4, L: 2.4, forma: 'rect' }, corte: { tipo: 'cuna' } });
  const C = T.taladros(R).filter((t, i) => R.holes[i].inc);
  B('hay cuña', C.length >= 4 && R.corte.cuna.cabe, C.length);
  B(
    'fondos a 10 cm del eje',
    C.every(t => cerca(Math.abs(t.fondo[0] - R.cx), 0.1, 1e-9)),
    C.slice(0, 2)
  );
  B(
    'inclinados 30° del eje',
    C.every(t => cerca(Math.abs(t.fondo[0] - t.boca[0]) / t.fondo[2], Math.tan(rad(30)), 1e-9))
  );
  B('la V mayor llega al fondo', cerca(Math.max(...C.map(t => t.fondo[2])), 2.4));
}
/* tajo: la veta buza a la derecha del rumbo y los anillos avanzan en el sentido elegido */
{
  const d = { perf: { auto: false, B: 2, E: 2.2 }, bloque: { largo: 20 }, disparo: { slot: 3 }, rumbo: 0 };
  const R = tajo(d, { e: 500, n: 800, z: 100, sentido: 'rumbo' });
  const X = T.ejes(R);
  B('al norte, la veta sube hacia el oeste', igual(T.aMina(X, [1, 5, 4]), [499, 804, 105]), T.aMina(X, [1, 5, 4]));
  const L = T.taladros(R);
  const anillos = [...new Set(L.map(t => t.anillo))];
  const pos = [...new Set(L.map(t => t.boca[2]))];
  B('anillos dentro del tajo', pos[0] === 4 && Math.max(...pos) <= 20 && anillos.length === 9, [anillos.length, pos]);
  const medio = y => (R.Z.izq(y) + R.Z.der(y)) / 2;
  const arriba = T.aMina(X, [medio(15), 15, 0]);
  const abajo = T.aMina(X, [medio(0), 0, 0]);
  const caja = T.aMina(X, [R.Z.izq(8), 8, 0]);
  B('la veta cae hacia el este', arriba[0] < abajo[0]);
  /* la caja techo está encima de la veta: a igual posición horizontal, más alta que su centro */
  const yCentro = ((abajo[0] - caja[0]) / (abajo[0] - arriba[0])) * 15;
  B('el lado izquierdo de la sección es la caja techo', 8 > yCentro, yCentro);
  const contra = T.ejes(tajo(d, { e: 500, n: 800, z: 100, sentido: 'contra' }));
  B('en contra del rumbo', igual(T.aMina(contra, [1, 5, 4]), [499, 796, 105]));
  const f = T.lee(T.csv(R))[0];
  const h = R.A.holes[0];
  B('inclinación del taladro', cerca(Math.sin(rad(f.inclinacion_grados)), h.uy, 2e-3), [f.inclinacion_grados, h.ang]);
}

console.log('taladros: ' + ok + ' de ' + (ok + mal) + ' correctas');
process.exit(mal ? 1 : 0);
