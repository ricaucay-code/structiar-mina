/* Ventilación: la mina modelo inventada, con su plan, su circuito de aire y los sólidos 3D */
require('./servidor.cjs')('mina modelo', async ({ navegador, url, ok }) => {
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
      serviceWorkers: 'block'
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

    /* mina modelo, de principio a fin */
    await p.goto(url + 'vent/?ir=modelo');
    await libre();
    await p.waitForTimeout(500);
    const m = await lee(() => {
      const P = __vent.P();
      return {
        ramas: P.ramas.length,
        tajos: P.tajos.length,
        conFecha: P.tajos.filter(t => t.fin).length,
        hechos: P.tajos.filter(t => t.hecho).length,
        fans: P.ramas.filter(b => b.fan).length,
        aire: P.aire,
        real: !!P.real,
        labores: P.labores.length,
        colgados: P.ramas.filter(b => !P.nodos.some(n => n.id === b.a) || !P.nodos.some(n => n.id === b.b)).length
      };
    });
    ok(L + 'mina modelo con tajos y fechas', m.tajos > 150 && m.conFecha + m.hechos === m.tajos, m);
    ok(L + 'circuito de aire cargado', m.aire && m.fans >= 1 && m.labores > 3 && !m.colgados, m);
    ok(L + 'lo excavado medido', m.real && m.hechos === 5, m);
    ok(
      L + 'cada labor por excavar aparece en su mes',
      await lee(() => __vent.P().ramas.every(b => b.av > 0.97 || b.nuevo || !!b.ini)),
      await lee(() =>
        __vent
          .P()
          .ramas.filter(b => !(b.av > 0.97) && !b.nuevo && !b.ini)
          .map(b => b.n + ' ' + b.av)
          .slice(0, 9)
      )
    );
    ok(
      L + 'el aire entra por las dos rampas y sale por la chimenea',
      m.aire.bocas.length === 3 &&
        m.aire.bocas.filter(b => b.q > 0 && /^Boca/.test(b.n)).length === 2 &&
        /Salida/.test(m.aire.bocas[2].n),
      m.aire.bocas
    );
    const reglas = await p.$$eval('#mpReg li', l => l.map(x => x.textContent));
    ok(
      L + 'todas las reglas de secuencia se cumplen',
      reglas.length >= 5 && reglas.every(x => /^Cumple/.test(x)),
      reglas
    );
    ok(L + 'avisa que es inventada', /inventada/i.test(await p.textContent('#ban')));
    ok(
      L + 'sólidos a la vista con botón de tajos',
      await lee(() => !document.querySelector('#bSol').hidden && !document.querySelector('#bTj').hidden)
    );
    await foto('modelo');
    ok(
      L + 'nada se sale de la pantalla',
      await lee(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)
    );

    /* lo que se ve en la línea de tiempo también cumple: ningún mes con dos vecinos abiertos */
    const abiertos = await lee(() => {
      const T = __vent.P().tajos.filter(t => !t.hecho);
      return T.reduce(
        (s, a, i) => s + T.slice(0, i).filter(b => PLANMINA.relacion(a, b) && a.ini < b.fin && b.ini < a.fin).length,
        0
      );
    });
    ok(L + 'ningún mes muestra dos tajos vecinos abiertos', abiertos === 0, abiertos);

    /* línea de tiempo, color real y plan */
    await lee(() => document.querySelectorAll('button[data-mes]')[3].click());
    await p.waitForTimeout(400);
    ok(L + 'el botón de un mes mueve la línea de tiempo', await lee(() => !!__vent.S.fecha));
    await foto('mes');
    await accion('mpVer');
    await p.waitForTimeout(400);
    ok(L + 'leyenda de diseño contra real', /Según diseño/.test(await p.textContent('body')));
    await foto('real');
    await p.fill('#mpF [data-k=ton]', '5');
    await p.click('#mpF .btn');
    ok(L + 'producción fuera de rango: avisa', /Producción/.test(await p.textContent('#mpE')));
    await p.fill('#mpF [data-k=ton]', '30000');
    await p.click('#mpF .btn');
    await p.waitForFunction(() => __vent.P().plan.o.ton === 30000 && document.querySelector('#mpF'));
    await p.waitForTimeout(500);
    ok(L + 'recalcula con el ritmo pedido', /30/.test(await p.textContent('.kp')));
    /* otro método: de arriba abajo y sin relleno */
    await p.selectOption('#mpF [data-k=metodo]', 'hund');
    await p.click('#mpF .btn');
    await p.waitForFunction(() =>
      /De arriba abajo: el nivel/.test(document.querySelector('#mpReg')?.textContent || '')
    );
    ok(L + 'hundimiento: cumple sus propias reglas', !/mal/.test(await p.textContent('#mpReg')));
    await p.selectOption('#mpF [data-k=metodo]', 'ps');
    await p.click('#mpF .btn');
    await p.waitForFunction(() => /secundario/.test(document.querySelector('#mpReg')?.textContent || ''));
    await accion('mpLleva');
    await p.waitForSelector('#mpL');
    const tl = await p.textContent('#dlg');
    ok(L + 'llevar a Planificación: avisa y pide cuenta', /inventados/.test(tl) && /Entra con tu cuenta/.test(tl), tl);
    await foto('llevar');
    await p.click('#dlg [data-a=cerrar]');
    await p.click('#mpA .btn');
    await p.waitForFunction(() => /Circuito de aire/.test(document.querySelector('#dlg').textContent), null, {
      timeout: 30000
    });
    ok(L + 'compara varias disposiciones', (await p.$$('#mpD li')).length >= 4);
    await foto('aire');
    const r0 = await lee(() => __vent.P().ramas.length);
    await accion('mpCarga');
    await p.waitForTimeout(600);
    ok(L + 'cargar otra vez no duplica chimeneas', Math.abs((await lee(() => __vent.P().ramas.length)) - r0) < 60, r0);
    await foto('circuito');
    ok(L + 'sin errores', !errores.length, errores.slice(0, 5));
    await c.close();
  }
});
