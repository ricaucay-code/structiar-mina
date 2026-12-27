/* Ventilación: la mina de ejemplo abre completa y nunca pisa la red propia */
require('./servidor.cjs')('ejemplo de ventilación', async ({ navegador: b, url: U, ok }) => {
  const f = async (w, h, mb) => {
    const c = await b.newContext({
      viewport: { width: w, height: h },
      isMobile: !!mb,
      hasTouch: !!mb,
      serviceWorkers: 'block'
    });
    const p = await c.newPage();
    const er = [];
    p.on('pageerror', e => er.push(e.message));
    p.on('dialog', d => d.accept());
    const t0 = Date.now(),
      L = w + ': ';
    await p.goto(U + 'vent/');
    await p.waitForFunction(() => window.__vent && document.querySelector('#carga').hidden, null, { timeout: 60000 });
    await p.waitForTimeout(2500);
    const st = () =>
      p.evaluate(() => ({
        n: __vent.P().ramas.length,
        lab: __vent.P().labores.length,
        demo: !!__vent.P().demo,
        A: __vent.A().length,
        f: __vent.S.fecha,
        ls: Object.keys(localStorage).filter(k => /structiar-vent/.test(k)).length
      }));
    const guardado = () =>
      p.evaluate(() => Object.entries(localStorage).filter(k => /structiar-vent/.test(k[0]))[0][1]);
    let s = await st();
    ok(L + 'abre la mina completa', s.n === 515 && s.lab === 242 && s.demo && s.A === 45, [s, Date.now() - t0]);
    ok(L + 'sin desborde', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    if (!mb) {
      await p.evaluate(() => {
        const i = document.querySelector('[data-f] input, input[data-k=msnm]');
        i.value = '500';
        i.dispatchEvent(new Event('change', { bubbles: true }));
      });
      await p.waitForTimeout(900);
      s = await st();
      ok(L + 'cambiar el ejemplo no guarda', s.ls === 0 && s.demo, s);
      for (const t of ['req', 'sim', 'ctl', 'eta', 'inf', 'modelo']) {
        await p.click('[data-t=' + t + ']');
        await p.waitForTimeout(500);
      }
      ok(L + 'pestañas sin errores', !er.length, er);
      await p.click('#ban [data-a=nueva]');
      await p.waitForTimeout(300);
      await p.fill('#nf [data-k=nombre]', 'Mi mina');
      await p.evaluate(() => document.querySelector('#nf').requestSubmit());
      await p.waitForTimeout(1500);
      s = await st();
      ok(L + 'mi red nace limpia y se guarda', s.n < 30 && !s.demo && s.A === 0 && s.ls === 1 && !s.f, s);
      await p.reload();
      await p.waitForFunction(() => window.__vent);
      await p.waitForTimeout(1500);
      s = await st();
      ok(L + 'al volver abre mi red', s.n < 30 && !s.demo, s);
      await p.click('[data-a=archivo]');
      await p.click('[data-a=ej]');
      await p.waitForFunction(() => __vent.P().demo && document.querySelector('#carga').hidden, null, {
        timeout: 60000
      });
      await p.waitForTimeout(800);
      ok(
        L + 'ver ejemplo no pisa mi red',
        JSON.parse(await guardado()).P.nombre === 'Mi mina' && (await p.isVisible('[data-a=volverred]'))
      );
      await p.click('[data-a=volverred]');
      await p.waitForTimeout(3000);
      await p.waitForFunction(() => window.__vent);
      s = await st();
      ok(L + 'volver a mi red', s.n < 30 && !s.demo, s);
    }
    ok(L + 'sin errores', !er.length, er);
    await c.close();
  };
  await f(1440, 900);
  await f(390, 844, 1);
  const c = await b.newContext({ viewport: { width: 1200, height: 800 }, serviceWorkers: 'block' });
  await c.route('**/ejemplo-mina.json*', r => r.abort());
  const p = await c.newPage();
  await p.goto(U + 'vent/');
  await p.waitForFunction(() => window.__vent && document.querySelector('#carga').hidden, null, { timeout: 30000 });
  ok('sin conexión queda el ejemplo simple', await p.evaluate(() => __vent.P().ramas.length < 30));
});
