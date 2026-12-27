/* Ventilación: cargar mediciones desde un archivo, revisar, guardar y comparar con el modelo */
const fs = require('fs');
require('./servidor.cjs')('aforos', async ({ navegador: b, url: U, ok }) => {
  for (const [w, h, t] of [
    [1366, 850, 'light'],
    [390, 844, 'dark']
  ]) {
    const L = w + ': ',
      c = await b.newContext({
        viewport: { width: w, height: h },
        colorScheme: t,
        serviceWorkers: 'block',
        acceptDownloads: true
      }),
      p = await c.newPage(),
      er = [];
    p.on('pageerror', e => er.push(e.message));
    p.on('dialog', d => d.accept('prueba'));
    await p.goto(U + 'vent/');
    await p.waitForFunction(() => window.__vent && document.querySelector('#carga').hidden, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => document.querySelector('[data-a=nueva]').click());
    await p.fill('#nf [data-k=nombre]', 'Prueba');
    await p.evaluate(() => document.querySelector('#nf').requestSubmit());
    await p.waitForTimeout(1500);
    await p.click('[data-t=ctl]');
    await p.waitForTimeout(500);
    const cl = s => p.evaluate(s => document.querySelector(s).click(), s);
    await cl('#side [data-a=aforos]');
    await p.waitForTimeout(200);
    let d = p.waitForEvent('download');
    await cl('[data-a=afoplan]');
    d = await d;
    let T = fs.readFileSync(await d.path(), 'utf8').split('\r\n');
    ok(L + 'plantilla con estaciones', T.length > 3, T);
    const est = T.slice(1).map(x => x.split(';')),
      mod = await p.evaluate(() => {
        const o = {};
        document.querySelectorAll('#side [data-est]').forEach(x => (o[x.textContent] = x.dataset.est));
        return o;
      });
    const sube = async (txt, nom, enc) => {
      await cl('#dlg [data-a=aforos], #side [data-a=aforos]');
      await p.waitForTimeout(100);
      await cl('[data-a=afoabrir]');
      await p.setInputFiles('#file', {
        name: nom || 'a.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(txt, enc || 'utf8')
      });
      await p.waitForTimeout(500);
      return p.textContent('#dlg');
    };
    let r = await sube(T.join('\r\n'));
    ok(L + 'plantilla vacía no guarda nada', /No hay mediciones nuevas/.test(r) && !(await p.$('#af .btn:not(.g)')), r);
    const hoy = est[0][0],
      f = [
        'fecha;turno;estacion;velocidad_m_min;seccion_m2;co_ppm',
        ...est.map(e => [hoy, 'Día', e[2], '60', e[4], '5'].join(';')),
        [hoy, 'Día', 'No existe', '60', '9', '5'].join(';'),
        '2025-01-05;Día;' + est[0][2] + ';10;9;1'
      ];
    r = await sube(f.join('\n'), 'a.csv', 'latin1');
    ok(
      L + 'revisión',
      new RegExp(est.length + 1 + ' mediciones listas').test(r) &&
        /1 fila no se puede usar/.test(r) &&
        /No existe/.test(r),
      r
    );
    ok(
      L + 'sin desborde en revisión',
      await p.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth + 1 &&
          document.querySelector('#dlg').scrollWidth <= document.querySelector('#dlg').clientWidth + 1
      )
    );
    await p.evaluate(() => document.querySelector('#af').requestSubmit());
    await p.waitForTimeout(200);
    ok(L + 'exige quién midió', (await p.evaluate(() => __vent.A().length)) === 0);
    await p.fill('#af [data-k=quien]', 'Ana');
    await p.evaluate(() => document.querySelector('#af').requestSubmit());
    await p.waitForTimeout(700);
    let A = await p.evaluate(() => __vent.A());
    ok(
      L + 'guardadas',
      A.length === est.length + 1 &&
        A.every(a => a.quien === 'Ana' && a.plan && /^[\w-]{1,64}$/.test(a.id)) &&
        new Set(A.map(a => a.id)).size === A.length,
      A.slice(0, 2)
    );
    const s = await p.textContent('#side');
    ok(L + 'modelo contra mina', /Modelo contra mina/.test(s) && /Diferencia media de/.test(s));
    ok(L + 'sin NaN', !/NaN|undefined|Infinity/.test(s));
    await p.evaluate(() =>
      [...document.querySelectorAll('#side h2')].find(x => /Modelo contra/.test(x.textContent)).scrollIntoView()
    );
    r = await sube(f.join('\n'), 'a.csv');
    ok(L + 'repetir no duplica', /No hay mediciones nuevas/.test(r) && /ya estaban guardadas/.test(r), r);
    await p.evaluate(() => document.querySelector('#dlg [data-a=cerrar]').click());
    d = p.waitForEvent('download');
    await cl('#side [data-a=csv]');
    d = await d;
    const ex = fs.readFileSync(await d.path(), 'utf8');
    r = await sube(ex);
    ok(L + 'la descarga propia no duplica', /No hay mediciones nuevas/.test(r), r);
    await p.evaluate(() => document.querySelector('#dlg [data-a=cerrar]').click());
    await p.evaluate(() => {
      const K = Object.keys(localStorage).find(k => /structiar-vent-v1/.test(k)),
        o = JSON.parse(localStorage[K]);
      o.A = [];
      localStorage[K] = JSON.stringify(o);
    });
    await p.reload();
    await p.waitForTimeout(2500);
    await p.click('[data-t=ctl]');
    r = await sube(ex);
    ok(
      L + 'la descarga propia se recupera entera',
      new RegExp(est.length + 1 + ' mediciones listas').test(r) && !/no se puede/.test(r),
      r
    );
    await p.evaluate(() => document.querySelector('#af').requestSubmit());
    await p.waitForTimeout(500);
    r = await sube('x', 'l.xlsx');
    ok(L + 'excel avisa', /guárdalo como CSV/.test(await p.textContent('#toast')));
    await p.evaluate(() => document.querySelector('#dlg [data-a=cerrar]')?.click());
    await p.click('[data-t=inf]');
    await p.waitForTimeout(700);
    const i = await p.textContent('#informe');
    ok(L + 'informe', /Modelo contra mina: Diferencia media/.test(i) && !/NaN|undefined/.test(i));
    ok(L + 'informe sin desborde', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    ok(L + 'sin errores', !er.length, er);
    await c.close();
  }
});
