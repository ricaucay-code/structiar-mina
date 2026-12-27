/* Ejecuta todas las pruebas de pantalla, dos a la vez. node pruebas/todas.cjs [nombre…] */
const fs = require('fs');
const { spawn } = require('child_process');

const pedidas = process.argv.slice(2);
const cola = fs
  .readdirSync(__dirname)
  .filter(f => f.endsWith('.prueba.cjs') && (!pedidas.length || pedidas.includes(f.replace('.prueba.cjs', ''))));
let fallos = 0;

if (!cola.length) {
  console.log('No hay pruebas con ese nombre');
  process.exit(1);
}
function siguiente() {
  const archivo = cola.shift();
  if (!archivo) return Promise.resolve();
  return new Promise(listo => {
    const proceso = spawn(process.execPath, [__dirname + '/' + archivo], { stdio: 'inherit' });
    const limite = setTimeout(() => proceso.kill(), 240000);
    proceso.on('exit', codigo => {
      clearTimeout(limite);
      if (codigo !== 0) {
        fallos++;
        console.log('NO PASA ' + archivo);
      }
      listo();
    });
  }).then(siguiente);
}
Promise.all([siguiente(), siguiente()]).then(() => {
  console.log(fallos ? 'Archivos con fallos: ' + fallos : 'Todas las pruebas de pantalla pasan');
  process.exit(fallos ? 1 : 0);
});
