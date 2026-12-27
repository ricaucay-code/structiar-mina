/* App principal con la mina de ejemplo: pulsa botones y llena campos al azar (siempre el mismo azar) y exige que
   ninguna pantalla falle, se desborde ni muestre valores rotos. */
require('./servidor.cjs')('recorrido', async ({ navegador, url, ok }) => {
  const recorrer = async ([ancho, semilla]) => {
    const contexto = await navegador.newContext({ viewport: { width: ancho, height: 850 }, serviceWorkers: 'block' });
    const p = await contexto.newPage();
    const errores = [];
    const rotas = new Set();
    p.on('pageerror', e => errores.push(e.message));
    p.on('dialog', d => d.accept(d.type() === 'prompt' ? 'texto' : undefined));
    await p.addInitScript(() => {
      window.print = () => {};
      window.open = () => null;
    });
    await p.goto(url);
    await p.click('[data-a=demo]');
    await p.waitForTimeout(1200);
    const revisar = async hecho => {
      const estado = await p.evaluate(() => [
        document.documentElement.scrollWidth - innerWidth,
        (document.body.innerText.match(/.{0,30}(\bNaN\b|\bundefined\b|\[object Object\]).{0,20}/) || [''])[0]
      ]);
      if (estado[0] > 1) rotas.add('desborda ' + estado[0] + ' px tras ' + hecho);
      if (estado[1]) rotas.add(estado[1] + ' tras ' + hecho);
    };
    /* Gerencia se abre desde el tablero, no desde el menú */
    const vistas = ['gerencia', 'control', 'plan', 'pizarra', 'turno', 'equipos', 'voladura', 'mina'];
    for (const v of vistas) {
      await p.evaluate(v => (location.hash = v), v);
      await p.waitForTimeout(150);
      ok(ancho + ' px: abre ' + v, await p.isVisible('#v-' + v));
      await revisar('abrir ' + v);
    }
    let s = semilla;
    const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 150; i++) {
      const hecho = await p.evaluate(
        ([a, b, c]) => {
          const visibles = [
            ...document.querySelectorAll('button,[data-act],[data-v],select,input,textarea,summary')
          ].filter(
            e =>
              e.getClientRects().length &&
              !e.disabled &&
              e.type !== 'file' &&
              !(e.tagName === 'A' && !/^#/.test(e.getAttribute('href') || '#')) &&
              !/^(askClearDemo|salir)/.test(e.dataset.act || e.dataset.a || '')
          );
          const menu = visibles.filter(e => e.matches('#sNav a,#bNav a'));
          const lista = a < 0.15 && menu.length ? menu : visibles;
          const e = lista[Math.floor(b * lista.length)];
          if (!e) return '';
          const avisar = () => ['input', 'change'].forEach(t => e.dispatchEvent(new Event(t, { bubbles: true })));
          if (e.tagName === 'SELECT') {
            e.selectedIndex = Math.floor(c * e.options.length);
            avisar();
          } else if (e.matches('textarea,input:not([type=checkbox]):not([type=radio])')) {
            if (e.type === 'date') e.value = '2026-12-' + (10 + Math.floor(c * 18));
            else if (e.type === 'number') e.value = ['', '3', '12', '0.5', '-1', '250'][Math.floor(c * 6)];
            else if (e.type !== 'month' && e.type !== 'time')
              e.value = ['', 'Prueba <b>x</b>', '45'][Math.floor(c * 3)];
            avisar();
          } else e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
          return e.tagName + JSON.stringify({ ...e.dataset });
        },
        [azar(), azar(), azar()]
      );
      await revisar(hecho);
    }
    ok(ancho + ' px, recorrido ' + semilla + ': sin errores', !errores.length, [...new Set(errores)].slice(0, 5));
    ok(ancho + ' px, recorrido ' + semilla + ': pantallas sanas', !rotas.size, [...rotas].slice(0, 5));
    await contexto.close();
  };
  for (const grupo of [
    [
      [1366, 11],
      [390, 23],
      [820, 52]
    ],
    [
      [1366, 60001],
      [390, 404],
      [1920, 3001]
    ]
  ])
    await Promise.all(grupo.map(recorrer));
});
