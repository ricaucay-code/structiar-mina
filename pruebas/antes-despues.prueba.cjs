/* Antes y después: periodos elegidos, registros de hace más de 60 días, aforos, sin señal y PDF */
const fs = require('fs');
const path = require('path');
const MINA = '11111111-1111-4111-8111-111111111111';
const USUARIO = '22222222-2222-4222-8222-222222222222';
const FOTOS = process.env.FOTOS;

const dia = atras => new Date(Date.now() - atras * 864e5).toISOString().slice(0, 10);

/* 20 días hace tres meses y 20 días recientes: más avance, menos demoras y más aire */
function registros() {
  const L = [{ coll: 'frentes', id: 'f1', data: { nombre: 'Rampa', tipo: 'Rampa', ancho: 3, alto: 3 } }];
  const periodo = (nombre, desde, avance, minutos, caudal) => {
    for (let k = 0; k < 20; k++) {
      const fecha = dia(desde - k);
      const id = nombre + k;
      const alterna = (k % 3) * 0.05;
      const data = { fecha, frente: 'f1', turno: 0, perf: 2, avance: avance + alterna, kg: 20, ancho: 3, alto: 3 };
      L.push({ coll: 'disparos', id, data });
      const causa = k % 2 ? 'Equipo parado' : 'Falta de agua <b>';
      L.push({ coll: 'controles', id, data: { fecha, i: 0, h: 12, t: 30, causa, min: minutos + (k % 2) * 10 } });
    }
    ['1', '2', '3'].forEach(est =>
      L.push({
        coll: 'aforos',
        id: nombre + 'a' + est,
        data: { est, fecha: dia(desde), q: caudal, plan: { q: 900 }, ts: 1 }
      })
    );
  };
  periodo('a', 100, 1.5, 90, 800);
  periodo('d', 25, 1.8, 30, 1000);
  return L;
}

async function sesion(contexto, datos, red) {
  const permiso = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
    'access-control-allow-methods': '*'
  };
  await contexto.route(
    u => /supabase\.co/.test(u.host),
    async ruta => {
      const pedido = ruta.request();
      const u = new URL(pedido.url());
      const responde = o =>
        ruta.fulfill({ headers: permiso, contentType: 'application/json', body: JSON.stringify(o) });
      if (pedido.method() === 'OPTIONS') return ruta.fulfill({ status: 200, headers: permiso });
      if (/auth\/v1\/user/.test(u.pathname)) return responde({ id: USUARIO, email: 'cmp-sim@structiar.test' });
      if (/miembros/.test(u.pathname))
        return responde([
          {
            user_id: USUARIO,
            rol: 'admin',
            nombre: 'Sim',
            email: 'cmp-sim@structiar.test',
            mina_id: MINA,
            minas: {
              id: MINA,
              nombre: 'Mina Sim',
              owner: USUARIO,
              creado: dia(120),
              trial_fin: '2099-01-01',
              plan: null
            }
          }
        ]);
      if (!/\/docs$/.test(u.pathname) || pedido.method() !== 'GET') return responde(null);
      const coll = (u.searchParams.get('coll') || '').replace('eq.', '');
      const fechas = u.searchParams.getAll('fecha');
      const limite = op => (fechas.find(f => f.startsWith(op)) || '').slice(4);
      if (limite('lte.') && red.cortada) return ruta.abort();
      if (limite('lte.')) red.pedidos.push(coll);
      if (limite('lte.')) await new Promise(sigue => setTimeout(sigue, 700));
      return responde(
        datos
          .filter(d => d.coll === coll)
          .filter(d => !limite('gte.') || d.data.fecha >= limite('gte.'))
          .filter(d => !limite('lte.') || d.data.fecha <= limite('lte.'))
          .map(d => ({ id: d.id, data: d.data }))
      );
    }
  );
  await contexto.addInitScript(id => {
    const vence = Math.floor(Date.now() / 1000) + 86400;
    const parte = o => btoa(JSON.stringify(o)).replace(/=/g, '');
    localStorage.setItem(
      'sb-qxcqzdytpcwgzsaaabsx-auth-token',
      JSON.stringify({
        access_token: parte({ alg: 'HS256' }) + '.' + parte({ sub: id, exp: vence }) + '.x',
        refresh_token: 'r',
        token_type: 'bearer',
        expires_in: 86400,
        expires_at: vence,
        user: { id, email: 'cmp-sim@structiar.test', user_metadata: {} }
      })
    );
  }, USUARIO);
}

require('./servidor.cjs')('antes y después', async ({ navegador, url, ok }) => {
  for (const [ancho, alto, tema] of [
    [1366, 820, 'light'],
    [390, 844, 'dark'],
    [1366, 820, 'dark'],
    [390, 844, 'light']
  ]) {
    const L = ancho + ' ' + tema + ': ';
    const opciones = { viewport: { width: ancho, height: alto }, colorScheme: tema, serviceWorkers: 'block' };
    const abre = async contexto => {
      const p = await contexto.newPage();
      p.errores = [];
      p.on('pageerror', e => p.errores.push(e.message));
      p.setDefaultTimeout(20000);
      return p;
    };
    const texto = p => p.innerText('#cmpRes');
    const desborde = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const pon = (p, valores) =>
      p.evaluate(valores => {
        for (const id in valores) {
          const campo = document.getElementById(id);
          campo.value = valores[id];
          campo.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }, valores);

    /* mina de ejemplo, sin cuenta */
    let p = await abre(await navegador.newContext(opciones));
    await p.goto(url);
    await p.click('[data-a=demo]');
    await p.waitForTimeout(1000);
    await p.evaluate(() => (location.hash = '#gerencia'));
    await p.waitForSelector('#cmpRes table');
    ok(L + 'el ejemplo compara dos mitades', /Avance de desarrollo/.test(await texto(p)));
    ok(L + 'avisa que faltan datos', /Pocos datos/.test(await texto(p)));
    ok(L + 'dice dónde registrar el aire', /sin aforos/.test(await texto(p)));
    ok(L + 'ejemplo sin desborde', (await desborde(p)) <= 0);
    ok(L + 'ejemplo sin errores', !p.errores.length, p.errores);
    await p.context().close();

    /* mina con registros de hace más de 60 días */
    const red = { cortada: false, pedidos: [] };
    const contexto = await navegador.newContext({ ...opciones, acceptDownloads: true });
    await sesion(contexto, registros(), red);
    p = await abre(contexto);
    await p.goto(url + '#gerencia');
    await p.waitForSelector('#cmpRes table', { timeout: 30000 });
    ok(L + 'lo reciente no se vuelve a pedir', !red.pedidos.includes('disparos') && red.pedidos.includes('aforos'));

    await pon(p, { cmpAIni: '' });
    ok(L + 'fecha a medio escribir', /cuatro fechas/.test(await texto(p)) && (await p.isDisabled('#cmpPdf')));
    red.cortada = true;
    await pon(p, { cmpAIni: dia(100), cmpAFin: dia(81), cmpDIni: dia(25), cmpDFin: dia(6) });
    await p.waitForSelector('[data-act=cmpReintenta]');
    ok(L + 'sin señal lo dice y no compara', /conexión/.test(await texto(p)) && (await p.isDisabled('#cmpPdf')));
    red.cortada = false;
    await p.click('[data-act=cmpReintenta]');
    await p.waitForSelector('#cmpRes table');

    const filas = await p.evaluate(() =>
      Object.fromEntries(
        [...document.querySelectorAll('#cmpRes .cards tbody tr')].map(r => [
          r.querySelector('b').textContent,
          [...r.querySelectorAll('td')].slice(1).map(c => c.textContent)
        ])
      )
    );
    const es = (nombre, ...valores) => ok(L + nombre, String(filas[nombre]) === String(valores), filas[nombre]);
    es('Avance de desarrollo', '1,55', '1,85', '+0,30 (+19 %)', 'Mejora');
    es('Horas perdidas', '1,58', '0,58', '−1,00 (−63 %)', 'Mejora');
    es('Extracción', '30,0', '30,0', '0,0 (0 %)', 'Sin cambio claro');
    es('Aire en las mismas vías', '2.400', '3.000', '+600 (+25 %)', 'Cambia');
    es('Vías con el aire requerido', '0', '100', '+100', 'Mejora');
    ok(L + 'texto de la mina escapado', (await texto(p)).includes('Falta de agua <b>'));
    ok(L + 'sin desborde', (await desborde(p)) <= 0, await desborde(p));
    if (FOTOS)
      await p.locator('#cmpPanel').screenshot({ path: path.join(FOTOS, 'antes-despues-' + ancho + tema + '.png') });

    const [descarga] = await Promise.all([p.waitForEvent('download'), p.click('#cmpPdf')]);
    const pdf = fs.readFileSync(await descarga.path());
    ok(L + 'PDF', pdf.subarray(0, 5).toString() === '%PDF-' && pdf.length > 3000, pdf.length);
    ok(L + 'signos en el PDF', pdf.toString('latin1').includes('-1,00 \\(-63 %\\)'));
    ok(L + 'nombre del PDF', descarga.suggestedFilename() === 'Antes-y-despues-' + dia(100) + '-a-' + dia(6) + '.pdf');
    if (FOTOS) fs.writeFileSync(path.join(FOTOS, 'antes-despues.pdf'), pdf);

    await pon(p, { cmpDIni: dia(90) });
    ok(L + 'periodos que se pisan', /Después/.test(await texto(p)));
    await pon(p, { cmpDIni: dia(5), cmpDFin: dia(1) });
    await p.waitForFunction(() => !/Buscando/.test(document.querySelector('#cmpRes').innerText));
    ok(L + 'un periodo vacío', /uno de los dos/.test(await texto(p)), await texto(p));
    ok(L + 'sin errores', !p.errores.length, p.errores);
    await contexto.close();
  }
});
