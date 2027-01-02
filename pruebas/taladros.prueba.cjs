/* Per&Vol: coordenadas de boca y fondo de cada taladro, en frente y en tajo, con la ubicación vacía o a medio escribir */
const fs = require('fs');
const path = require('path');
globalThis.SVE = require('../app/pro/engine.js');
require('../app/pro/engine-taladros.js');
const T = SVE.TAL;
const FOTOS = process.env.FOTOS;

require('./servidor.cjs')('taladros', async ({ navegador, url, ok }) => {
  for (const [ancho, alto, tema] of [
    [1366, 820, 'light'],
    [1366, 820, 'dark'],
    [390, 844, 'light'],
    [390, 844, 'dark']
  ])
    for (const tipo of ['frente', 'tajo']) {
      const L = [ancho, tema, tipo].join(' ') + ': ';
      const contexto = await navegador.newContext({
        viewport: { width: ancho, height: alto },
        colorScheme: tema,
        serviceWorkers: 'block',
        acceptDownloads: true
      });
      const p = await contexto.newPage();
      const errores = [];
      p.on('pageerror', e => errores.push(e.message));
      p.setDefaultTimeout(15000);
      await p.goto(url + 'pro/');
      await p.waitForSelector('#pTal', { state: 'attached' });
      if (tipo === 'tajo') await p.evaluate(() => document.querySelector('[data-tipo="larga"]').click());
      const clave = tipo === 'tajo' ? 'bloque.H' : 'geom.W';
      await p.waitForFunction(k => document.querySelector('[data-p="' + k + '"]'), clave);
      await p.waitForSelector('#pTal', { state: 'attached' });
      const dice = patron =>
        p.waitForFunction(x => new RegExp(x).test((document.querySelector('#pTal') || {}).textContent), patron);
      const escribe = (k, v) =>
        p.evaluate(
          ([k, v]) => {
            const campo = document.querySelector('[data-p="' + k + '"]');
            campo.value = v;
            campo.dispatchEvent(new Event('input', { bubbles: true }));
          },
          [k, v]
        );
      const baja = async accion => {
        const [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-a=' + accion + ']')]);
        return { nombre: d.suggestedFilename(), texto: fs.readFileSync(await d.path(), 'utf8') };
      };

      await dice('Sin ubicar en la mina');
      const n = +(await p.innerText('#pTal small')).match(/\d+/)[0];
      let a = await baja('talCsv');
      let F = T.lee(a.texto);
      ok(L + 'nombre del archivo', /^Taladros-.+\.csv$/.test(a.nombre), a.nombre);
      ok(L + 'todos los taladros', F.length === n && n > 5, [F.length, n]);
      ok(L + 'sin ubicar no inventa coordenadas', !('boca_este' in F[0]) && isFinite(F[0].fondo_z));

      await escribe('loc.e', '781234.5');
      await dice('le falta norte y cota');
      await escribe('loc.n', '-');
      await escribe('loc.n', '9712345');
      await dice('le falta cota');
      await escribe('loc.z', '0');
      await dice('En coordenadas de la mina');
      await escribe(tipo === 'tajo' ? 'rumbo' : 'geom.rumbo', '90');
      await dice('rumbo 90°');
      a = await baja('talExcel');
      F = T.lee(a.texto);
      ok(L + 'Excel: coma decimal', a.texto.includes(';') && /\d,\d{3}/.test(a.texto) && !/\d\.\d/.test(a.texto));
      ok(
        L + 'cerca del punto dado',
        F.every(t => Math.hypot(t.boca_este - 781234.5, t.boca_norte - 9712345) < 120 && t.boca_cota >= 0),
        F[0]
      );
      const t = F.find(x => x.tipo === 'arranque' || x.tipo === 'produccion');
      ok(L + 'dirección', tipo === 'tajo' ? Math.abs(t.fondo_este - t.boca_este) < 0.002 : t.azimut_grados === 90, t);
      if (tipo === 'tajo') {
        const x = k =>
          p.evaluate(
            k => +[...document.querySelectorAll('#svgS text')].find(e => e.textContent === k).getAttribute('x'),
            k
          );
        ok(L + 'la caja techo queda a la izquierda', (await x('ALTO')) < (await x('BAJO')));
        const primero = F[0].boca_este;
        await p.evaluate(() => {
          const campo = document.querySelector('[data-p="loc.sentido"]');
          campo.value = 'contra';
          campo.dispatchEvent(new Event('input', { bubbles: true }));
        });
        await dice('en contra del rumbo');
        F = T.lee((await baja('talCsv')).texto);
        ok(L + 'en contra del rumbo', F[0].boca_este < 781234.5 && primero > 781234.5, [primero, F[0].boca_este]);
      }
      ok(L + 'sin desborde', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      ok(L + 'sin errores', !errores.length, errores);
      if (FOTOS) {
        await p.locator('#pTal').screenshot({ path: path.join(FOTOS, 'tal-' + ancho + tema + tipo + '.png') });
        if (tipo === 'tajo' && ancho > 1000)
          await p.locator('#svgS').screenshot({ path: path.join(FOTOS, 'seccion-' + tema + '.png') });
      }
      await contexto.close();
    }
});
