/* Ventilación: de un diseño propio al plan de mina, y la comparación con lo excavado */
const M = require('../herramientas/verificacion-diseno/mina-inventada.cjs');
const fs = require('fs');
require('./servidor.cjs')('plan de mina', async ({ navegador, url, ok }) => {
  const fotos = process.env.FOTOS;
  for (const [ancho, alto, tema] of [
    [1366, 850, 'light'],
    [390, 800, 'dark']
  ]) {
    const L = ancho + ' px: ';
    const c = await navegador.newContext({
      viewport: { width: ancho, height: alto },
      colorScheme: tema,
      deviceScaleFactor: 1,
      serviceWorkers: 'block',
      acceptDownloads: true
    });
    const p = await c.newPage();
    p.setDefaultTimeout(15000);
    const errores = [];
    p.on('pageerror', e => errores.push(e.message));
    const foto = async n => {
      if (fotos) await p.screenshot({ path: fotos + '/' + ancho + '-' + n + '.png' });
    };
    const lee = f => p.evaluate(f);
    const accion = a => p.evaluate(a => document.querySelector('[data-a=' + a + ']').click(), a);
    const libre = () =>
      p.waitForFunction(() => window.__vent && document.querySelector('#carga').hidden, null, { timeout: 45000 });

    await p.goto(url + 'vent/');
    await libre();
    /* diseño propio: DXF, plan, sólidos levantados y copia guardada */
    await accion('archivo');
    await p.click('#dlg [data-a=dxf]');
    await p.setInputFiles('#file', {
      name: 'inventada.dxf',
      mimeType: 'text/plain',
      buffer: Buffer.from(M.dxf(M.subniveles({ niveles: 4, n: 10 })))
    });
    await p.waitForSelector('#dis');
    await p.fill('#dis [data-k=panel]', '2');
    await p.click('#dis .btn:not(.g)');
    ok(L + 'largo de tajo absurdo: avisa', /tajo/.test(await p.textContent('#disE')));
    await p.fill('#dis [data-k=panel]', '25');
    await p.check('#dis [data-boca] >> nth=0');
    await p.click('#dis .btn:not(.g)');
    await p.waitForTimeout(500);
    ok(L + 'el diseño propio trae sus tajos', await lee(() => !__vent.P().demo && __vent.P().tajos.length > 20));
    await lee(() => document.querySelector('#nav [data-t=plan]').click());
    await p.click('#mpF .btn');
    await p.waitForFunction(() => __vent.P().plan && __vent.P().tajos.some(t => t.fin));
    await p.waitForSelector('[data-a=mpReal]');
    /* se «excavan» cuatro tramos del diseño, 20 % más anchos y altos */
    const cajas = await lee(() => {
      const P = __vent.P(),
        N = Object.fromEntries(P.nodos.map(n => [n.id, n]));
      return P.ramas
        .filter(b => b.tipo === 'galeria')
        .slice(0, 4)
        .map(b => ({
          p: [N[b.a].x, N[b.a].y, N[b.a].z],
          q: [N[b.b].x, N[b.b].y, N[b.b].z],
          w: b.w * 1.2,
          h: b.h * 1.2,
          id: b.id
        }));
    });
    await accion('mpReal');
    await p.setInputFiles('#file', [
      { name: 'a.dxf', mimeType: 'text/plain', buffer: Buffer.from(M.solidos(cajas.slice(0, 2))) },
      { name: 'b.dxf', mimeType: 'text/plain', buffer: Buffer.from(M.solidos(cajas.slice(2))) }
    ]);
    /* al terminar de medir, el plan se recalcula con lo ya excavado: se espera a que acabe */
    await p.waitForFunction(() => __vent.P().real && document.querySelector('[data-a=mpRcsv]'), null, {
      timeout: 30000
    });
    await p.waitForTimeout(500);
    await p.waitForSelector('[data-a=mpRcsv]');
    const re = await p.evaluate(
      ids =>
        __vent
          .P()
          .ramas.filter(b => ids.includes(b.id))
          .map(b => [b.av, b.rw / b.w]),
      cajas.map(x => x.id)
    );
    ok(L + 'mide avance y ancho real', re.length === 4 && re.every(x => x[0] > 0.8 && Math.abs(x[1] - 1.2) < 0.12), re);
    const [des] = await Promise.all([p.waitForEvent('download'), accion('mpRcsv')]);
    ok(L + 'tabla descargada', fs.readFileSync(await des.path(), 'utf8').split('\r\n').length > 50);
    /* se guarda y vuelve igual */
    await p.waitForTimeout(2500);
    const estado = () =>
      lee(() => {
        const P = __vent.P();
        return JSON.stringify([P.tajos.length, P.ramas.length, P.plan, P.real.total]);
      });
    const a = await estado();
    await p.goto(url + 'vent/?ir=plan');
    await libre();
    await p.waitForSelector('#mpF');
    const b = await estado();
    ok(L + 'al volver sigue todo', a === b, [a, b]);
    await foto('propio');
    ok(L + 'sin errores', !errores.length, errores.slice(0, 5));
    await c.close();
  }
});
