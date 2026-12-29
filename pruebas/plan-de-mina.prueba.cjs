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
    /* y una chimenea de 60 m que no está en el diseño, junto a la galería más alta */
    const ch = await lee(() => {
      const P = __vent.P(),
        N = Object.fromEntries(P.nodos.map(n => [n.id, n])),
        b = P.ramas.filter(b => b.tipo === 'galeria' && b.L > 12).sort((a, b) => N[b.a].z - N[a.a].z)[0],
        p = N[b.a],
        q = N[b.b],
        l = Math.hypot(q.x - p.x, q.y - p.y),
        x = (p.x + q.x) / 2,
        y = (p.y + q.y) / 2,
        d = s => [x - (s * 6 * (q.y - p.y)) / l, y + (s * 6 * (q.x - p.x)) / l],
        lejos = c => Math.min(...P.tajos.map(t => Math.hypot(t.x - c[0], t.y - c[1]))),
        /* al lado contrario de los tajos */
        c = [d(1), d(-1)].sort((u, v) => lejos(v) - lejos(u))[0];
      return { p: [c[0] - 1.5, c[1], p.z + 1], q: [c[0] + 1.5, c[1], p.z + 1], w: 3, h: 60, id: '' };
    });
    cajas.push(ch);
    await accion('mpReal');
    await p.setInputFiles('#file', [
      { name: 'a.dxf', mimeType: 'text/plain', buffer: Buffer.from(M.solidos(cajas.slice(0, 2))) },
      { name: 'b.dxf', mimeType: 'text/plain', buffer: Buffer.from(M.solidos(cajas.slice(2))) }
    ]);
    /* al terminar de medir, el plan se recalcula con lo ya excavado: se espera a que acabe */
    await p.waitForFunction(() => __vent.P().real && document.querySelector('[data-a=mpRcsv]'), null, {
      timeout: 30000
    });
    await p.waitForSelector('#mpC');
    ok(
      L + 'pregunta si la chimenea encontrada sale a superficie',
      (await p.$$('#mpC [data-n]')).length === 1 && /60 m/.test(await p.textContent('#mpC'))
    );
    await foto('cabeza');
    await p.click('#mpC .btn');
    await p.waitForFunction(() => __vent.P().nodos.some(n => n.sup && /^Chimenea/.test(n.n)));
    await p.waitForTimeout(700);
    await p.waitForSelector('[data-a=mpRcsv]');
    ok(L + 'dice lo que agregó', /no estaban en el diseño: 1 chimenea/.test(await p.textContent('body')));
    const re = await p.evaluate(
      ids =>
        __vent
          .P()
          .ramas.filter(b => ids.includes(b.id))
          .map(b => [b.av, b.rw / b.w]),
      cajas.map(x => x.id).filter(Boolean)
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
    /* el aire sale por esa chimenea, y quitar la comparación devuelve la red a su diseño */
    await p.click('#mpA .btn');
    await p.waitForSelector('#mpD', { timeout: 30000 });
    const op = await p.textContent('#mpD');
    ok(
      L + 'propone sacar el aire por la chimenea existente',
      /sale por la chimenea existente/.test(op),
      op.slice(0, 200)
    );
    await accion('mpCarga');
    await p.waitForTimeout(500);
    await foto('aire-propio');
    await accion('mpRq');
    await p.waitForTimeout(500);
    const q = await lee(() => {
      const P = __vent.P(),
        N = new Set(P.nodos.map(n => n.id));
      return [
        P.ramas.filter(b => b.real).length,
        P.ramas.filter(b => !N.has(b.a) || !N.has(b.b)).length,
        P.labores.filter(l => l.rama && !P.ramas.some(b => b.id === l.rama)).length
      ];
    });
    ok(L + 'quitar la comparación limpia lo agregado', q.join() === '0,0,0', q);
    ok(L + 'sin errores', !errores.length, errores.slice(0, 5));
    await c.close();
  }
});
