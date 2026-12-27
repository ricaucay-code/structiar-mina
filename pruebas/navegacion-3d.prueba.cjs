/* Ventilación: girar, acercar y mover el modelo sin perderlo de vista */
const vis = p => p.evaluate(() => __vent.V.visible());
require('./servidor.cjs')('navegación 3D', async ({ navegador: b, url: U, ok }) => {
  const abre = async () => {
    const c = await b.newContext({ viewport: { width: 1600, height: 900 }, serviceWorkers: 'block' });
    const p = await c.newPage();
    p.setDefaultTimeout(9000);
    p.on('pageerror', e => ok('sin errores', false, e.message));
    await p.goto(U + 'vent/');
    await p.waitForFunction(
      () => window.__vent && __vent.GL() && __vent.GL().hay() && document.querySelector('#carga').hidden,
      null,
      { timeout: 45000 }
    );
    await p.waitForTimeout(900);
    return p;
  };
  {
    const p = await abre();
    const r = await (await p.$('#cv')).boundingBox();
    const cx = r.x + r.width / 2,
      cy = r.y + r.height / 2;
    // punto de la mina bajo el cursor: queda fijo al girar
    const q = await p.evaluate(() => {
      const P = __vent.P(),
        V = __vent.V;
      for (const n of P.nodos) {
        if (n.sup) continue;
        const s = V.pantalla ? V.pantalla(n.id) : null;
        if (s && s.x > 300 && s.x < 800 && s.y > 200 && s.y < 500) return { id: n.id, x: s.x, y: s.y };
      }
    });
    await p.mouse.move(r.x + q.x + 20, r.y + q.y + 1);
    await p.mouse.down();
    for (let i = 1; i <= 12; i++) await p.mouse.move(r.x + q.x + 20 + i * 15, r.y + q.y + 1 + i * 6);
    await p.mouse.up();
    const d = await p.evaluate(q => {
      const s = __vent.V.pantalla(q.id);
      return Math.hypot(s.x - q.x, s.y - q.y);
    }, q);
    ok('al girar, lo que está bajo el cursor no se mueve (px)', d < 40, +d.toFixed(1));
    // arrastres al azar
    let fuera = 0,
      k = 0,
      sd = 7;
    const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let j = 0; j < 70; j++) {
      const x = r.x + 60 + rn() * (r.width - 160),
        y = r.y + 60 + rn() * (r.height - 180),
        b = rn() < 0.5 ? 'left' : 'right';
      await p.mouse.move(x, y);
      if (rn() < 0.35) {
        await p.mouse.wheel(0, rn() < 0.5 ? -600 : 500);
      } else {
        await p.mouse.down({ button: b });
        await p.mouse.move(x + (rn() - 0.5) * 1500, y + (rn() - 0.5) * 900, { steps: 3 });
        await p.mouse.up({ button: b });
      }
      k++;
      if (!(await vis(p))) fuera++;
    }
    ok('70 giros, arrastres y zooms al azar: siempre hay mina a la vista', fuera === 0, fuera + '/' + k);
    for (let i = 0; i < 12; i++) {
      await p.keyboard.press('ArrowRight');
    }
    ok('las flechas no la sacan de pantalla', await vis(p));
    await p.keyboard.press('e');
    await p.waitForTimeout(700);
    const e0 = await p.evaluate(() => __vent.V.estado());
    await p.mouse.dblclick(r.x + r.width * 0.3, r.y + r.height * 0.42);
    await p.waitForTimeout(800);
    const e1 = await p.evaluate(() => __vent.V.estado());
    ok('doble clic acerca', e1.s > e0.s * 1.5, [e0.s.toFixed(3), e1.s.toFixed(3)]);
    ok('y deja mina en el centro', await vis(p));
    await p.keyboard.press('q');
    await p.waitForTimeout(700);
    const e2 = await p.evaluate(() => __vent.V.estado());
    ok(
      'Q vuelve a la vista anterior',
      Math.abs(e2.s - e0.s) < 1e-6 && Math.hypot(e2.x - e0.x, e2.y - e0.y) < 2,
      Math.hypot(e2.x - e0.x, e2.y - e0.y).toFixed(2) + ' m'
    );
    // seleccionar y centrar
    await p.evaluate(() => {
      const l = __vent.P().labores.find(l => l.et !== 'diseno' && ETAPAS.trabaja(l, null, __vent.S.fecha));
      __vent.S.sel = { t: 'l', id: l.id };
    });
    await p.keyboard.press('c');
    await p.waitForTimeout(700);
    ok('C lleva a lo seleccionado', (await p.evaluate(() => __vent.V.estado().s)) > e0.s * 2);
    const a = await p.evaluate(() => __vent.V.estado());
    await p.keyboard.press('2');
    await p.waitForTimeout(700);
    const c = await p.evaluate(() => __vent.V.estado());
    ok(
      'cambiar a planta conserva el lugar',
      Math.hypot(a.x - c.x, a.y - c.y) < 80 && c.s === a.s,
      Math.hypot(a.x - c.x, a.y - c.y).toFixed(0) + ' m'
    );
    const m = await (await p.$('#mapita')).boundingBox();
    await p.mouse.click(m.x + m.width * 0.7, m.y + m.height * 0.5);
    await p.waitForTimeout(700);
    const g = await p.evaluate(() => __vent.V.estado());
    ok(
      'el mini-mapa lleva a otra parte',
      Math.hypot(g.x - c.x, g.y - c.y) > 200 && (await vis(p)),
      Math.hypot(g.x - c.x, g.y - c.y).toFixed(0) + ' m'
    );
    for (let i = 0; i < 40; i++) await p.mouse.wheel(0, 900);
    await p.keyboard.press('1');
    await p.waitForTimeout(600);
    ok('alejar al máximo no la pierde', await vis(p));
    await p.keyboard.press('e');
    await p.keyboard.press('h');
    const y0 = await p.evaluate(() => __vent.V.cam.yaw);
    await p.mouse.move(cx, cy);
    await p.mouse.down();
    await p.mouse.move(cx + 90, cy);
    await p.mouse.up();
    ok('con la mano se mueve sin girar', (await p.evaluate(() => __vent.V.cam.yaw)) === y0);
  }
});
