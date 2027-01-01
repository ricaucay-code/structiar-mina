/* Pruebas de app/paquete.js. Uso: node herramientas/verificacion-paquete/verificar.cjs */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
require('../../app/paquete.js');
const P = globalThis.PAQUETE;
let ok = 0,
  mal = 0;
const B = (n, c) => {
  if (c) return ok++;
  mal++;
  console.log('FALLA', n);
};
const fecha = new Date(2027, 0, 1, 9, 30, 10);

/* celdas */
B('decimal con coma', P.celda(1.5) === '1,5' && P.celda(-2.25) === '-2,25');
B('vacíos', P.celda(null) === '' && P.celda(undefined) === '' && P.celda(NaN) === '' && P.celda(0) === '0');
B('no ejecuta fórmulas', P.celda('=1+1') === "'=1+1" && P.celda('@x') === "'@x" && P.celda('-3,5') === '-3,5');
B('comillas y saltos', P.celda('a;b') === '"a;b"' && P.celda('di "x"\ny') === '"di ""x""\ny"');

/* tabla */
const L = P.csv(
  [
    { id: 'a', frente: 'f1', plan: { av: 3, t: 20 }, demo: true },
    { id: 'b', frente: 'zz', lista: [1, { x: 2 }], nota: 'ñ' },
    { id: 'c', largo: 'x'.repeat(40000) }
  ],
  new Map([['f1', 'Rampa 1']])
).split('\r\n');
B('columnas de todos los registros', L[0] === '\ufeffid;frente;frente_nombre;plan.av;plan.t;demo;lista;nota;largo');
B('fila con nombre', L[1] === 'a;f1;Rampa 1;3;20;sí;;;');
B('sin nombre conocido y con lista', L[2] === 'b;zz;;;;;"[1,{""x"":2}]";ñ;');
B('celda que Excel no acepta', /muy largo/.test(L[3]));
B('tabla vacía', P.csv([]) === '\ufeff');
B('campo con nombre de método', P.csv([{ frente: 'constructor' }], new Map()) === '\ufefffrente\r\nconstructor');

/* ZIP: lo abre un programa ajeno y cualquier byte cambiado se nota */
const z = P.zip(
  [
    { nombre: 'LEEME.txt', texto: 'hola ñandú ⛏' },
    { nombre: 'excel/vacío.csv', texto: '' },
    { nombre: 'grande.json', texto: 'x1ñ'.repeat(200000) }
  ],
  fecha
);
const r = P.leeZip(z);
B(
  'ida y vuelta',
  r['LEEME.txt'] === 'hola ñandú ⛏' && r['excel/vacío.csv'] === '' && r['grande.json'].length === 600000
);
const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'paquete-'));
const archivo = path.join(carpeta, 'mina.zip');
fs.writeFileSync(archivo, z);
const guion =
  'import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;' +
  'i=z.getinfo("LEEME.txt");print(len(z.namelist()),i.date_time,z.read(i).decode())';
let ajeno = '';
try {
  ajeno = execFileSync('python3', ['-I', '-c', guion, archivo], { encoding: 'utf8' });
} catch (e) {
  ajeno = String(e.message);
}
fs.rmSync(carpeta, { recursive: true });
B('otro programa lo abre: ' + ajeno, ajeno.trim() === '3 (2027, 1, 1, 9, 30, 10) hola ñandú ⛏');
const falla = b => {
  try {
    P.leeZip(b);
    return false;
  } catch (e) {
    return true;
  }
};
const roto = z.slice();
roto[41] ^= 1;
B('detecta un byte cambiado', falla(roto));
B('detecta un archivo cortado', falla(z.slice(0, z.length - 5)) && falla(new Uint8Array(3)));

/* mina completa, con un tipo de registro que esta versión no conoce */
const doc = (coll, id, data) => ({ coll, id, data, por: 'u1', updated_at: '2026-12-01T10:00:00Z' });
const mina = {
  mina: { id: 'm', nombre: 'Mina Ñ' },
  equipo: [{ user_id: 'u1', nombre: 'Ana', email: 'a@structiar.test', rol: 'admin' }],
  docs: [
    doc('config', 'mina', { nombre: 'Mina Ñ', turnoHoras: 12 }),
    doc('config', 'pro', { tolEff: 90 }),
    doc('config', 'licencia', { id: 'otro', x: 1 }),
    doc('frentes', 'f1', { nombre: 'Rampa' }),
    doc('disparos', 'd1', { fecha: '2026-09-01', frente: 'f1', avance: 1.7 }),
    doc('ventilacion', 'modelo', { nodos: [{ id: 1, x: 2.5 }], ramas: [{ a: 1, b: 2 }], ts: 5 }),
    doc('cosa_nueva', 'n1', { v: 1 })
  ]
};
const bytes = P.arma(mina, fecha);
const A = P.leeZip(bytes);
const J = JSON.parse(A['datos.json']);
B('comprobado', P.comprueba(bytes, mina) === '');
B('cuenta por tipo', J.cuenta.config === 3 && J.cuenta.disparos === 1 && J.cuenta.cosa_nueva === 1);
B('sirve para restaurar', J.config.turnoHoras === 12 && J.pro.tolEff === 90 && J.frentes[0].id === 'f1');
B('quién y cuándo', String(J.guardado.disparos.d1) === '2026-12-01T10:00:00Z,u1');
B('nombres en las tablas', A['excel/disparos.csv'].includes('f1;Rampa') && A['excel/disparos.csv'].includes('u1;Ana'));
B('red en tablas', A['excel/ventilacion-nodos.csv'].includes('1;2,5') && !!A['excel/ventilacion-ramas.csv']);
B('tipo desconocido también sale', !!A['excel/cosa_nueva.csv'] && /cosa_nueva: 1/.test(A['LEEME.txt']));
B('el texto dice qué no está', /fotos/.test(A['LEEME.txt']) && /sin señal/.test(A['LEEME.txt']));
const otra = { ...mina, docs: mina.docs.concat(doc('disparos', 'd2', {})) };
B('falta un registro', /1 registros/.test(P.comprueba(bytes, otra)));
otra.docs = mina.docs.map(d => (d.id === 'd1' ? doc('disparos', 'd1', { fecha: '2026-09-01' }) : d));
B('un registro distinto', /1 registros/.test(P.comprueba(bytes, otra)));
B('sobra un registro', /no coincide/.test(P.comprueba(bytes, { ...mina, docs: mina.docs.slice(1) })));
const sola = { mina: { nombre: 'x' }, equipo: [], docs: [] };
B('mina vacía', P.comprueba(P.arma(sola, fecha), sola) === '');

console.log('paquete: ' + ok + ' de ' + (ok + mal) + ' correctas');
process.exit(mal ? 1 : 0);
