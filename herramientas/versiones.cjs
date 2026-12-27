/* Sello de versión de cada script: ?v= es la huella de su contenido, así el navegador nunca mezcla archivos de dos
   versiones. También deja en app/sw.js la lista de archivos que la app guarda para trabajar sin señal.
   node herramientas/versiones.cjs              actualiza
   node herramientas/versiones.cjs --comprobar  falla si algo quedó sin sellar */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execSync } = require('child_process');

const raiz = path.join(__dirname, '..');
const comprobar = process.argv.includes('--comprobar');
const huella = texto => crypto.createHash('sha1').update(texto).digest('hex').slice(0, 8);
const problemas = [];

function guardar(archivo, nuevo) {
  const actual = fs.readFileSync(archivo, 'utf8');
  if (actual === nuevo) return;
  if (comprobar) problemas.push(path.relative(raiz, archivo) + ' tiene versiones sin actualizar');
  else fs.writeFileSync(archivo, nuevo);
}

function sellar(archivo, patron) {
  const texto = fs.readFileSync(archivo, 'utf8').replace(patron, (todo, antes, ruta, despues) => {
    const destino = path.join(path.dirname(archivo), ruta);
    if (!fs.existsSync(destino)) {
      problemas.push(path.relative(raiz, archivo) + ' pide ' + ruta + ', que no existe');
      return todo;
    }
    return antes + ruta + '?v=' + huella(fs.readFileSync(destino)) + despues;
  });
  guardar(archivo, texto);
}

/* primero los datos que un script pide por su cuenta: cambian la huella de ese script */
sellar(path.join(raiz, 'app/vent/vent.js'), /(fetch\(['"])([\w./-]+)\?v=\w+(['"])/g);

const paginas = execSync('git ls-files --cached --others --exclude-standard "*.html"', { cwd: raiz, encoding: 'utf8' })
  .split('\n')
  .filter(Boolean);
paginas.forEach(p =>
  sellar(path.join(raiz, p), /(<script\b[^>]*\bsrc=")((?!https?:|[^"]*vendor\/)[^"?]+)(?:\?v=\w+)?(")/g)
);

/* la app sin señal: los mismos scripts que carga app/index.html */
const inicio = fs.readFileSync(path.join(raiz, 'app/index.html'), 'utf8');
const scripts = [...inicio.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(m => m[1]);
const lista = ['./', ...scripts, 'icons/icon-192.png', 'manifest.webmanifest'];
const sw = path.join(raiz, 'app/sw.js');
const cache = 'structiar-' + huella(inicio);
guardar(
  sw,
  fs
    .readFileSync(sw, 'utf8')
    .replace(/const C = '[^']*';/, "const C = '" + cache + "';")
    .replace(/const SHELL = \[[^\]]*\];/, 'const SHELL = [\n' + lista.map(x => "  '" + x + "'").join(',\n') + '\n];')
);
if (!fs.readFileSync(sw, 'utf8').includes(cache) && !comprobar) problemas.push('app/sw.js no tiene la forma esperada');

if (problemas.length) {
  console.log(problemas.join('\n'));
  if (comprobar) console.log('Ejecuta: npm run versiones');
  process.exit(1);
}
console.log('Versiones al día: ' + paginas.length + ' páginas y ' + lista.length + ' archivos para trabajar sin señal');
