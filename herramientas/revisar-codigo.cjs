/* Revisión del código sin ejecutarlo: sintaxis, nombres que nadie define, uso correcto del espacio común MINA
   entre los archivos de app/modulos y restos que no deben publicarse. */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const acorn = require('acorn');
const alcance = require('eslint-scope');

const raiz = path.join(__dirname, '..');
const problemas = [];
const archivos = execSync('git ls-files --cached --others --exclude-standard "app/*.js" "admin/*.js" "portada.js"', {
  cwd: raiz,
  encoding: 'utf8'
})
  .split('\n')
  .filter(f => f && !f.includes('vendor/') && fs.existsSync(path.join(raiz, f)));

const NAVEGADOR = new Set(
  (
    'window document self globalThis navigator location history screen console performance localStorage ' +
    'sessionStorage indexedDB caches clients fetch Request Response URL URLSearchParams Blob File FileReader FormData ' +
    'Image Worker importScripts setTimeout clearTimeout setInterval clearInterval requestAnimationFrame ' +
    'cancelAnimationFrame matchMedia getComputedStyle devicePixelRatio innerWidth innerHeight addEventListener ' +
    'alert confirm prompt CSS Storage Event CustomEvent ResizeObserver IntersectionObserver TextEncoder TextDecoder ' +
    'CompressionStream DecompressionStream btoa atob crypto Intl XMLSerializer module require ' +
    'Object Array String Number Boolean Date Math JSON Promise RegExp Error TypeError Function Map Set Symbol ' +
    'ArrayBuffer DataView Int8Array Uint8Array Int16Array Uint16Array Int32Array Uint32Array Float32Array ' +
    'Float64Array parseInt parseFloat isNaN isFinite NaN Infinity undefined encodeURIComponent decodeURIComponent'
  ).split(' ')
);

function recorrer(nodo, ver) {
  if (!nodo || typeof nodo !== 'object') return;
  if (Array.isArray(nodo)) return nodo.forEach(n => recorrer(n, ver));
  if (nodo.type) ver(nodo);
  for (const k in nodo) if (k !== 'loc' && k !== 'range') recorrer(nodo[k], ver);
}
const esMiembro = (n, objeto) =>
  n.type === 'MemberExpression' && !n.computed && n.object.type === 'Identifier' && n.object.name === objeto;

const propios = new Set();
const libres = [];
const ofrece = {};
const pide = [];

for (const f of archivos) {
  const texto = fs.readFileSync(path.join(raiz, f), 'utf8');
  let arbol;
  try {
    arbol = acorn.parse(texto, { ecmaVersion: 2022, locations: true, ranges: true });
  } catch (e) {
    problemas.push(f + ': ' + e.message);
    continue;
  }
  const s = alcance.analyze(arbol, { ecmaVersion: 2022 });
  s.globalScope.variables.forEach(v => propios.add(v.name));
  s.globalScope.through.forEach(r => libres.push([f, r.identifier]));
  recorrer(arbol, n => {
    if (n.type === 'DebuggerStatement') problemas.push(f + ':' + n.loc.start.line + ' deja un debugger');
    if (n.type === 'CallExpression' && n.callee.type === 'Identifier' && n.callee.name === 'eval')
      problemas.push(f + ':' + n.loc.start.line + ' usa eval');
    if (n.type === 'CallExpression' && esMiembro(n.callee, 'console') && n.callee.property.name === 'log')
      problemas.push(f + ':' + n.loc.start.line + ' deja un console.log');
    if (n.type === 'AssignmentExpression') {
      ['window', 'self', 'root', 'globalThis'].forEach(o => {
        if (esMiembro(n.left, o)) propios.add(n.left.property.name);
      });
    }
    if (n.type === 'BlockStatement' || n.type === 'Program' || n.type === 'SwitchCase') {
      const lista = n.body || n.consequent;
      const corte = lista.findIndex(x => /^(Return|Throw|Break|Continue)Statement$/.test(x.type));
      const resto = corte < 0 ? [] : lista.slice(corte + 1).filter(x => x.type !== 'FunctionDeclaration');
      if (resto.length) problemas.push(f + ':' + resto[0].loc.start.line + ' tiene código que nunca se ejecuta');
    }
    if (!f.startsWith('app/modulos/')) return;
    if (n.type === 'AssignmentExpression' && esMiembro(n.left, 'MINA')) ofrece[n.left.property.name] = f;
    if (
      n.type === 'CallExpression' &&
      esMiembro(n.callee, 'Object') &&
      n.callee.property.name === 'assign' &&
      n.arguments[0].name === 'MINA'
    )
      n.arguments[1].properties.forEach(p => {
        const nombre = p.key.name || p.key.value;
        if (ofrece[nombre]) problemas.push(f + ': ' + nombre + ' ya lo ofrece ' + ofrece[nombre]);
        ofrece[nombre] = f;
      });
    if (esMiembro(n, 'MINA')) pide.push([f, n.property.name, n.loc.start.line]);
  });
}

libres.forEach(([f, id]) => {
  if (!NAVEGADOR.has(id.name) && !propios.has(id.name) && id.name !== 'supabase')
    problemas.push(f + ':' + id.loc.start.line + ' usa «' + id.name + '», que nadie define');
});
pide.forEach(([f, n, l]) => {
  if (!ofrece[n]) problemas.push(f + ':' + l + ' pide MINA.' + n + ', que ningún archivo ofrece');
});

if (problemas.length) {
  console.log([...new Set(problemas)].join('\n'));
  process.exit(1);
}
console.log(
  'Código revisado: ' + archivos.length + ' archivos, ' + Object.keys(ofrece).length + ' nombres compartidos'
);
