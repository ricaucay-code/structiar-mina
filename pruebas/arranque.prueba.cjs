/* Per&Vol: elegir la disposición del arranque, agregar, mover y quitar taladros en el esquema, y entrada de la roca */
const FOTOS = process.env.FOTOS;

require('./servidor.cjs')('arranque', async ({ navegador, url, ok }) => {
  const revisa = async (ancho, alto, tema) => {
    const L = ancho + ' ' + tema + ': ';
    const contexto = await navegador.newContext({
      viewport: { width: ancho, height: alto },
      colorScheme: tema,
      serviceWorkers: 'block'
    });
    const p = await contexto.newPage();
    const errores = [];
    p.on('pageerror', e => errores.push(e.message));
    p.setDefaultTimeout(15000);
    await p.goto(url + 'pro/');
    await p.waitForSelector('#svgS');

    const total = () => p.locator('#svgS [data-h]').count();
    const hayTotal = n => p.waitForFunction(n => document.querySelectorAll('#svgS [data-h]').length === n, n);
    const dice = (donde, patron) =>
      p.waitForFunction(([d, x]) => new RegExp(x).test((document.querySelector(d) || {}).textContent), [donde, patron]);
    const escribe = (k, v) =>
      p.evaluate(
        ([k, v]) => {
          const campo = document.querySelector('[data-si]:not([hidden]) [data-p="' + k + '"], [data-p="' + k + '"]');
          campo.value = v;
          campo.dispatchEvent(new Event('input', { bubbles: true }));
        },
        [k, v]
      );
    const medidas = () =>
      p.evaluate(() => [
        +document.querySelector('[data-p="geom.W"]').value,
        +document.querySelector('[data-p="geom.H"]').value
      ]);
    /* punto de la galería, en metros, a píxeles de la pantalla */
    const enPantalla = async (x, y) => {
      const [W, H] = await medidas();
      return p.evaluate(
        ([x, y, W, H]) => {
          const svg = document.querySelector('#svgS');
          svg.scrollIntoView({ block: 'center' });
          const q = svg.createSVGPoint();
          q.x = (x + W / 2 + 0.6) * 100;
          q.y = (H + 0.6 - y) * 100;
          const r = q.matrixTransform(svg.getScreenCTM());
          return [r.x, r.y];
        },
        [x, y, W, H]
      );
    };
    const toca = async (x, y) => p.mouse.click(...(await enPantalla(x, y)));

    /* disposiciones */
    for (const [id, n] of [
      ['central-1', 1],
      ['triangulo-3', 3],
      ['cuadrado-4', 4],
      ['hexagono-6', 6],
      ['rombo-4', 4]
    ]) {
      await p.click('[data-a=arranque][data-id="' + id + '"]');
      await dice('#leg', 'Alivio \\(' + n + '\\)');
      ok(
        L + id + ' queda marcado',
        (await p.getAttribute('[data-a=arranque][data-id="' + id + '"]', 'aria-pressed')) === 'true' &&
          (await p.locator('#arranques [aria-pressed=true]').count()) === 1
      );
    }
    ok(
      L + 'los alivios en fila ya no se ofrecen',
      !(await p.textContent('[data-p="corte.tipo"]')).includes('en línea')
    );
    await escribe('corte.nAliv', '');
    await escribe('corte.nAliv', '3');
    await dice('#leg', 'Alivio \\(3\\)');
    ok(
      L + 'escribir el número marca su disposición',
      await p.waitForFunction(
        () => document.querySelector('[data-id="triangulo-3"]').getAttribute('aria-pressed') === 'true'
      )
    );
    await p.click('[data-a=arranque][data-id="cuna"]');
    await p.waitForFunction(() => !/Alivio/.test(document.querySelector('#leg').textContent));
    await p.click('[data-a=arranque][data-id="rombo-2"]');
    await dice('#leg', 'Alivio \\(2\\)');

    /* edición a mano */
    const n0 = await total();
    await p.click('[data-a=edAbrir]');
    await p.click('[data-uso=agregar]');
    await toca(0.55, 2.35);
    await hayTotal(n0 + 1);
    await dice('#edt', '1 agregado');
    await toca(0.55, 2.35);
    ok(L + 'no pone dos en el mismo punto', (await total()) === n0 + 1);
    await p.selectOption('[data-ed=nuevo]', 'alivio');
    await toca(0, 1.2);
    await dice('#leg', 'Alivio \\(3\\)');
    await p.click('[data-a=edDeshacer]');
    await dice('#leg', 'Alivio \\(2\\)');

    await p.click('[data-uso=mover]');
    let a = await enPantalla(0.55, 2.35);
    await p.mouse.move(...a);
    await p.mouse.down();
    await p.mouse.move(...(await enPantalla(0.75, 2.15)), { steps: 4 });
    await p.mouse.up();
    await p.waitForFunction(() => {
      const x = document.querySelector('[data-ed=x]'),
        y = document.querySelector('[data-ed=y]');
      return x && Math.abs(x.value - 0.75) < 0.051 && Math.abs(y.value - 2.15) < 0.051;
    });
    ok(L + 'mover no cambia la cantidad', (await total()) === n0 + 1);
    const posicion = async (campo, v) => {
      await p.fill('[data-ed=' + campo + ']', v);
      await p.press('[data-ed=' + campo + ']', 'Enter');
    };
    await posicion('x', '-0.6');
    await dice('#hinfo', 'x -0,60');
    await posicion('x', '');
    await p.waitForFunction(() => document.querySelector('[data-ed=x]').value === '-0.6');
    await posicion('y', '50');
    await dice('#hinfo', 'x -0,60');
    ok(L + 'un punto fuera de la sección no se acepta', (await total()) === n0 + 1);
    await p.selectOption('[data-ed=tipo]', 'contorno');
    await dice('#hinfo', '^C\\d+ ');
    await p.click('[data-a=edQuitar]');
    await hayTotal(n0);

    await p.click('[data-uso=quitar]');
    a = await p.evaluate(() => {
      const g = [...document.querySelectorAll('#svgS [data-h]')].find(g => g.querySelector('path'));
      g.scrollIntoView({ block: 'center' });
      const r = g.getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    });
    await p.mouse.click(...a);
    await hayTotal(n0 - 1);
    await dice('#edt', '1 retirado');
    if (FOTOS) await p.locator('.esqp').screenshot({ path: FOTOS + '/arranque-' + ancho + '-' + tema + '.png' });
    ok(L + 'compara con la malla calculada', new RegExp(n0 + ' → ' + (n0 - 1)).test(await p.textContent('#edt')));
    await p.click('[data-a=edCerrar]');
    await dice('#edt', 'Malla ajustada a mano: 1 retirado');

    /* el cambio viaja con el diseño: la demo no recupera su borrador, así que se deja como el de una cuenta */
    const abreGuardado = async cambio => {
      await p.evaluate(quita => {
        const d = JSON.parse(localStorage.getItem('svp-borrador'));
        if (quita) {
          delete d.corte.disp;
          delete d.edicion;
          delete d.roca.clasif;
        }
        localStorage['svp-borrador'] = JSON.stringify(d);
      }, cambio === 'anterior');
      await p.reload();
      await p.waitForSelector('#svgS');
    };
    await abreGuardado();
    ok(L + 'se conserva al volver a abrir', (await total()) === n0 - 1);
    await p.click('[data-a=edAbrir]');
    await p.click('[data-a=edVolver]');
    await hayTotal(n0);
    await p.click('[data-a=edDeshacer]');
    await hayTotal(n0 - 1);
    await p.click('[data-a=edVolver]');
    await hayTotal(n0);
    await p.click('[data-a=edCerrar]');

    /* un diseño de antes conserva sus alivios en fila hasta que se elija una disposición */
    const alivios = () =>
      p.evaluate(() =>
        [...document.querySelectorAll('#svgS [data-h] circle[fill="#1b1712"]')].map(c => +c.getAttribute('cy'))
      );
    await abreGuardado('anterior');
    await dice('#arranques', 'se guardó con los alivios en fila');
    let y = await alivios();
    ok(L + 'diseño anterior sin cambios', y.length === 2 && y[0] === y[1], y);
    await p.click('[data-a=arranque][data-id="rombo-2"]');
    await p.waitForFunction(() => {
      const c = [...document.querySelectorAll('#svgS [data-h] circle[fill="#1b1712"]')];
      return c.length === 2 && c[0].getAttribute('cy') !== c[1].getAttribute('cy');
    });
    ok(L + 'al elegir rombo se va el aviso', !(await p.locator('.arrn').count()));

    /* roca: la clasificación que usa la mina se convierte en RMR */
    await p.evaluate(() => (document.querySelector('details.step[data-s="2"]').open = true));
    ok(L + 'parte con RMR', await p.isVisible('[data-p="roca.rmr"]'));
    await p.selectOption('[data-p="roca.clasif"]', 'gsi');
    await dice('#rmrNota', 'Falta el dato');
    await escribe('roca.gsi', '60');
    await dice('#rmrNota', 'RMR 65, clase II');
    await dice('[data-sum="2"]', 'RMR 65');
    ok(L + 'solo se ve el campo elegido', !(await p.isVisible('[data-p="roca.rmr"]')));
    await p.selectOption('[data-p="roca.clasif"]', 'q');
    await escribe('roca.q', '0');
    await escribe('roca.q', '1');
    await dice('#rmrNota', 'RMR 44, clase III');
    await p.selectOption('[data-p="roca.clasif"]', 'vista');
    await p.selectOption('[data-p="roca.clase"]', 'IV');
    await dice('[data-sum="2"]', 'RMR 30 · UCS 40');
    await p.click('details.mas summary:has-text("Ensayos y constantes")');
    ok(L + 'los ensayos se despliegan', await p.isVisible('[data-p="roca.dens"]'));

    /* tajo: Q' estimado y factores calculados */
    await p.evaluate(() => document.querySelector('[data-tipo="larga"]').click());
    await p.waitForSelector('[data-p="veta.qModo"]', { state: 'attached' });
    await p.evaluate(() => (document.querySelector('details.step[data-s="2"]').open = true));
    await p.selectOption('[data-p="veta.qModo"]', 'rmr');
    await escribe('veta.rmr', '62');
    await dice('#qNota', '= 7,39');
    await p.selectOption('[data-p="veta.auto"]', 'true');
    await p.waitForFunction(() => document.querySelector('[data-p="veta.B"]').closest('[data-si]').hidden === true);
    const sobra = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    ok(L + 'sin desborde horizontal', sobra <= 0, sobra);
    ok(L + 'sin errores', !errores.length, errores.slice(0, 3));
    await contexto.close();
  };
  for (const tema of ['light', 'dark']) await Promise.all([revisa(1366, 820, tema), revisa(390, 844, tema)]);
});
