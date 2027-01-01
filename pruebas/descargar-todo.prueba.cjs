/* Descargar todo: más de mil registros, red comprimida, cambios mientras baja, sin señal y quién puede hacerlo */
const fs = require('fs');
const path = require('path');
require('../app/paquete.js');
require('../app/vent/engine-vent.js');
const MINA = '11111111-1111-4111-8111-111111111111';
const USUARIO = '22222222-2222-4222-8222-222222222222';
const FOTOS = process.env.FOTOS;
const dia = atras => new Date(Date.now() - atras * 864e5).toISOString().slice(0, 10);

async function registros() {
  const L = [];
  const pon = (coll, id, data) => L.push({ coll, id, data, por: USUARIO, updated_at: '2026-10-01T10:00:00Z' });
  pon('config', 'mina', { nombre: 'Mina Ñandú', turnoHoras: 12, inicio: 7, intervalo: 2 });
  pon('frentes', 'f1', { nombre: 'Rampa <1>', tipo: 'Rampa', ancho: 3, alto: 3, activo: true });
  for (let k = 0; k < 2300; k++)
    pon('disparos', 'd' + k, { fecha: dia(k % 300), frente: 'f1', turno: 0, perf: 2, avance: 1.7, nota: '=1+1' });
  pon('aforos', 'a1', { est: '1', fecha: dia(200), q: 800 });
  const nodos = [...Array(900)].map((_, i) => ({ id: i, x: i * 1.5, y: 0, z: 100, n: 'nodo ' + i }));
  const ramas = nodos.slice(1).map((n, i) => ({ id: i, a: i, b: i + 1, L: 12.5, t: 'galería' }));
  pon('ventilacion', 'modelo', await VENT.empaca({ nodos, ramas, labores: [], tajos: [], ts: 1 }));
  return L;
}

async function sesion(contexto, datos, red) {
  const permiso = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
    'access-control-allow-methods': '*',
    'access-control-expose-headers': 'content-range'
  };
  const persona = { user_id: USUARIO, rol: red.rol, nombre: 'Sim', email: 'todo-sim@structiar.test', mina_id: MINA };
  const mina = {
    id: MINA,
    nombre: 'Mina Ñandú',
    owner: USUARIO,
    creado: dia(300),
    trial_fin: '2099-01-01',
    plan: null
  };
  await contexto.route(
    u => /supabase\.co/.test(u.host),
    async ruta => {
      const pedido = ruta.request();
      const u = new URL(pedido.url());
      const responde = (o, mas) =>
        ruta.fulfill({ headers: { ...permiso, ...mas }, contentType: 'application/json', body: JSON.stringify(o) });
      if (pedido.method() === 'OPTIONS') return ruta.fulfill({ status: 200, headers: permiso });
      if (/auth\/v1\/user/.test(u.pathname)) return responde({ id: USUARIO, email: persona.email });
      if (/miembros/.test(u.pathname)) return responde([{ ...persona, minas: mina }]);
      if (!/\/docs$/.test(u.pathname)) return responde(null);
      if (pedido.method() === 'HEAD') {
        red.cuentas++;
        if (red.cortada) return ruta.abort();
        return ruta.fulfill({
          status: 200,
          headers: { ...permiso, 'content-range': '*/' + (datos.length + red.desfase) }
        });
      }
      if (pedido.method() !== 'GET') return responde(null);
      const coll = (u.searchParams.get('coll') || '').replace('eq.', '');
      const desde = +(u.searchParams.get('offset') || 0);
      const hasta = desde + +(u.searchParams.get('limit') || 1000);
      const limite = (u.searchParams.get('fecha') || '').replace('gte.', '');
      const L = datos.filter(d => (!coll || d.coll === coll) && (!limite || d.data.fecha >= limite));
      return responde(L.slice(desde, hasta));
    }
  );
  await contexto.addInitScript(
    ([id, correo]) => {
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
          user: { id, email: correo, user_metadata: {} }
        })
      );
    },
    [USUARIO, persona.email]
  );
}

require('./servidor.cjs')('descargar todo', async ({ navegador, url, ok }) => {
  const datos = await registros();
  for (const [ancho, alto, tema, rol] of [
    [1366, 820, 'light', 'admin'],
    [390, 844, 'dark', 'admin'],
    [1366, 820, 'dark', 'lector'],
    [390, 844, 'light', 'colaborador']
  ]) {
    const L = [ancho, tema, rol].join(' ') + ': ';
    const red = { rol, cortada: false, desfase: 0, cuentas: 0 };
    const contexto = await navegador.newContext({
      viewport: { width: ancho, height: alto },
      colorScheme: tema,
      serviceWorkers: 'block',
      acceptDownloads: true
    });
    await sesion(contexto, datos, red);
    const p = await contexto.newPage();
    const errores = [];
    p.on('pageerror', e => errores.push(e.message));
    p.setDefaultTimeout(20000);
    await p.goto(url + '#mina');
    await p.waitForSelector('#dataBtns button');
    ok(L + 'sin desborde', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (rol !== 'admin') {
      ok(L + 'solo el administrador la ve', !(await p.isVisible('#todoBtn')));
      ok(L + 'sin errores', !errores.length, errores);
      await contexto.close();
      continue;
    }
    const dice = async patron => {
      await p.waitForFunction(x => new RegExp(x).test(document.querySelector('#todoMsg').textContent), patron);
      return p.innerText('#todoMsg');
    };
    ok(L + 'el respaldo corto dice lo que es', /Respaldo de 60 días/.test(await p.innerText('#dataBtns')));

    const [descarga] = await Promise.all([p.waitForEvent('download'), p.click('#todoBtn')]);
    ok(L + 'nombre', descarga.suggestedFilename() === 'Mina-Nandu-' + dia(0) + '.zip', descarga.suggestedFilename());
    const mensaje = await dice('completo');
    ok(L + 'dice cuántos registros', mensaje.includes('2.304 registros'), mensaje);
    const A = PAQUETE.leeZip(new Uint8Array(fs.readFileSync(await descarga.path())));
    const J = JSON.parse(A['datos.json']);
    ok(L + 'todos los disparos', J.disparos.length === 2300 && J.disparos.some(d => d.fecha === dia(299)));
    ok(L + 'aforos', J.aforos.length === 1);
    ok(L + 'red abierta', J.ventilacion[0].nodos.length === 900 && J.ventilacion[0].ramas[5].L === 12.5);
    ok(L + 'tabla para Excel', A['excel/disparos.csv'].split('\r\n').length === 2301);
    ok(L + 'nota sin fórmula', A['excel/disparos.csv'].includes("'=1+1"));
    ok(L + 'botón listo de nuevo', await p.isEnabled('#todoBtn'));
    if (FOTOS) await p.locator('#todoBox').screenshot({ path: path.join(FOTOS, 'todo-' + ancho + tema + '.png') });

    let bajadas = 0;
    p.on('download', () => bajadas++);
    red.desfase = 1;
    red.cuentas = 0;
    await p.click('#todoBtn');
    await dice('la cuenta no cuadra');
    ok(L + 'insiste tres veces', red.cuentas === 3, red.cuentas);
    red.desfase = 0;
    red.cortada = true;
    await p.click('#todoBtn');
    await dice('Revisa la conexión');
    ok(L + 'nunca entrega un archivo a medias', bajadas === 0, bajadas);
    ok(L + 'sin errores', !errores.length, errores);
    await contexto.close();
  }

  /* sin cuenta no hay base que descargar: queda el respaldo de siempre */
  const p = await navegador.newPage();
  await p.goto(url);
  await p.click('[data-a=demo]');
  await p.waitForTimeout(800);
  await p.evaluate(() => (location.hash = '#mina'));
  await p.waitForSelector('#dataBtns button');
  ok('sin cuenta', !(await p.isVisible('#todoBtn')) && /Descargar respaldo/.test(await p.innerText('#dataBtns')));

  /* lo que promete el LEEME: «Restaurar» entiende datos.json */
  const m = { mina: { nombre: 'Mina Ñandú' }, equipo: [], docs: datos.slice(0, 50) };
  const json = PAQUETE.leeZip(PAQUETE.arma(m, new Date()))['datos.json'];
  await p.fill('#bkTxt', json);
  await p.click('[data-act=restore]');
  await p.waitForFunction(() => document.querySelector('#frTbl').innerText.includes('Rampa <1>'));
  ok('restaurar', (await p.inputValue('#mNombre')) === 'Mina Ñandú', await p.inputValue('#mNombre'));
});
