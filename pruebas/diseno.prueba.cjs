/* Ventilación: importar las líneas centrales de un diseño, revisar lo que se entendió y cargarlo */
const M = require('../herramientas/verificacion-diseno/mina-inventada.cjs');
require('./servidor.cjs')('diseño importado', async ({ navegador, url, ok }) => {
  for (const [ancho, alto, tema] of [
    [1366, 850, 'light'],
    [390, 800, 'dark']
  ]) {
    const L = ancho + ' px: ';
    const c = await navegador.newContext({
      viewport: { width: ancho, height: alto },
      colorScheme: tema,
      serviceWorkers: 'block'
    });
    const p = await c.newPage();
    p.setDefaultTimeout(15000);
    const errores = [];
    p.on('pageerror', e => errores.push(e.message));
    await p.goto(url + 'vent/');
    await p.waitForFunction(() => window.__vent && document.querySelector('#carga').hidden, null, { timeout: 45000 });
    const accion = a => p.evaluate(a => document.querySelector('[data-a=' + a + ']').click(), a);
    const sube = async lineas => {
      await accion('archivo');
      await p.click('#dlg [data-a=dxf]');
      await p.setInputFiles('#file', {
        name: 'inventada.dxf',
        mimeType: 'text/plain',
        buffer: Buffer.from(M.dxf(lineas))
      });
    };
    const antes = await p.evaluate(() => __vent.P().ramas.length);

    await sube(M.subniveles({ niveles: 4, n: 10 }));
    await p.waitForSelector('#dis');
    const texto = await p.textContent('#dlg');
    ok(L + 'dice el método', /subniveles transversal/.test(texto), texto.slice(0, 200));
    ok(L + 'dice los niveles', /en 4 niveles/.test(texto), texto.slice(0, 300));
    ok(
      L + 'el diálogo cabe',
      await p.evaluate(
        () => document.querySelector('#dlg').scrollWidth <= document.querySelector('#dlg').clientWidth + 1
      )
    );
    ok(L + 'no elige bocas por su cuenta', !(await p.$('#dis [data-boca]:checked')));

    await p.selectOption('#dis [data-k=flota]', 'grande');
    ok(L + 'la flota cambia las secciones', (await p.inputValue('#dis [data-t0=rampa] [data-h]')) === '5,5');
    await p.fill('#dis [data-t0=crucero] [data-w]', '');
    await p.click('#dis .btn:not(.g)');
    ok(
      L + 'sección vacía: avisa y no carga',
      /cruceros/.test(await p.textContent('#disE')) && antes === (await p.evaluate(() => __vent.P().ramas.length))
    );
    await p.fill('#dis [data-t0=crucero] [data-w]', '4,2');
    await p.uncheck('#dis [data-t0=nicho] [data-si]');
    await p.check('#dis [data-boca] >> nth=0');
    await p.click('#dis .btn:not(.g)');
    await p.waitForTimeout(600);
    const r = await p.evaluate(() => {
      const P = __vent.P();
      return {
        ramas: P.ramas.length,
        crucero: P.ramas.filter(b => b.tipo === 'crucero').every(b => b.w === 4.2 && b.h === 5),
        nichos: P.ramas.filter(b => b.tipo === 'nicho').length,
        bocas: P.nodos.filter(n => n.sup).length,
        zona: P.ramas.filter(b => b.zona).length,
        panel: document.querySelector('#side').textContent,
        leyenda: document.querySelector('#leg').textContent,
        ancho: document.documentElement.scrollWidth - innerWidth
      };
    });
    ok(L + 'carga la red', r.ramas > 100 && r.zona > 50, r.ramas);
    ok(L + 'respeta la sección escrita', r.crucero);
    ok(L + 'no carga lo desmarcado', r.nichos === 0, r.nichos);
    ok(L + 'marca la boca elegida', r.bocas === 1, r.bocas);
    ok(
      L + 'panel y leyenda por tipo',
      /Diseño importado/.test(r.panel) && /Cruceros de tajo/.test(r.leyenda),
      r.leyenda
    );
    ok(L + 'sin desborde ni valores rotos', r.ancho < 1 && !/NaN|undefined/.test(r.panel), r.ancho);
    await sube(M.desarrollo());
    await p.waitForSelector('#dis');
    ok(L + 'sin tajos: no inventa método', /Sin patrón de tajeo/.test(await p.textContent('#dlg')));
    await p.click('#dis .btn:not(.g)');
    await p.waitForTimeout(400);
    const otra = await p.evaluate(() => __vent.P().ramas.length);
    await accion('undo');
    const vuelve = await p.evaluate(() => __vent.P().ramas.length);
    ok(L + 'deshacer devuelve el diseño anterior', otra < 10 && vuelve === r.ramas, [otra, vuelve]);
    await sube(M.camaras());
    await p.waitForSelector('#dis');
    ok(L + 'reconoce cámaras y pilares', /Cámaras y pilares/.test(await p.textContent('#dlg')));
    await p.click('#dis [data-a=cerrar]');
    await sube([]);
    await p.waitForTimeout(500);
    ok(L + 'archivo sin líneas: no abre nada', !(await p.isVisible('#dis')));
    ok(L + 'sin errores', !errores.length, errores);
    await c.close();
  }
});
