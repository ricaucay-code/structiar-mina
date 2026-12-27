/* Sirve el sitio en local y abre un navegador sin acceso a internet: las pruebas nunca tocan datos reales. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const RAIZ = path.join(__dirname, '..');
const TIPOS = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg'
};

/* prueba(nombre, async ({ navegador, url, ok }) => {…}): ok(texto, condición, detalle) */
module.exports = async function prueba(nombre, pasos) {
  let total = 0;
  let mal = 0;
  const ok = (texto, bien, detalle) => {
    total++;
    if (bien) return;
    mal++;
    console.log('FALLA ' + nombre + ': ' + texto, detalle === undefined ? '' : JSON.stringify(detalle));
  };
  const servidor = http.createServer((pedido, respuesta) => {
    let archivo = path.join(RAIZ, decodeURIComponent(pedido.url.split('?')[0]));
    if (archivo.endsWith('/')) archivo += 'index.html';
    fs.readFile(archivo, (error, datos) => {
      respuesta.writeHead(error ? 404 : 200, {
        'content-type': TIPOS[path.extname(archivo)] || 'application/octet-stream'
      });
      respuesta.end(datos);
    });
  });
  await new Promise(listo => servidor.listen(0, '127.0.0.1', listo));
  const navegador = await chromium.launch({
    proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost' },
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
  });
  try {
    await pasos({ navegador, ok, url: 'http://localhost:' + servidor.address().port + '/app/' });
  } catch (e) {
    ok('termina sin interrumpirse', false, String(e.message).slice(0, 600));
  }
  await navegador.close();
  servidor.close();
  console.log(nombre + ': ' + (total - mal) + ' de ' + total + ' correctas');
  process.exit(mal || !total ? 1 : 0);
};
