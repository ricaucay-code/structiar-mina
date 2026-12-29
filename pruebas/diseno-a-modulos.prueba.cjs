/* Del plan de mina a los otros módulos: los tajos y frentes llegan a Planificación y se diseñan en Per&Vol con sus medidas */
const MID = '11111111-1111-4111-8111-111111111111',
  UID = '22222222-2222-4222-8222-222222222222',
  YO = { id: UID, email: 'plan-sim@structiar.test', user_metadata: {} };
require('./servidor.cjs')('diseño a los módulos', async ({ navegador, url, ok }) => {
  const docs = {
    frentesya: { coll: 'frentes', id: 'ya', data: { id: 'ya', nombre: 'Rampa', tipo: 'Rampa', ancho: 3 } }
  };
  const c = await navegador.newContext({ viewport: { width: 1366, height: 850 }, serviceWorkers: 'block' });
  const H = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
    'access-control-allow-methods': '*'
  };
  await c.route(
    u => /supabase\.co/.test(u.host),
    async rt => {
      const q = rt.request(),
        u = new URL(q.url());
      if (q.method() === 'OPTIONS') return rt.fulfill({ status: 200, headers: H });
      const j = (o, s = 200) =>
        rt.fulfill({ status: s, headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify(o) });
      if (/\/auth\/v1\/user/.test(u.pathname)) return j(YO);
      if (/rpc\/pro_activo/.test(u.pathname)) return j(true);
      if (/miembros/.test(u.pathname)) {
        const m = {
          user_id: UID,
          rol: 'admin',
          nombre: 'Plan Sim',
          email: YO.email,
          mina_id: MID,
          minas: { id: MID, nombre: 'Mina Sim', owner: UID, creado: '2026-12-01', trial_fin: '2099-12-01', plan: null }
        };
        return /vnd.pgrst.object/.test(q.headers().accept || '') ? j(m) : j([m]);
      }
      if (/\/docs$/.test(u.pathname)) {
        if (q.method() === 'GET') {
          const de = k => (u.searchParams.get(k) || '').replace(/^(eq|in)\./, '');
          const cl = de('coll').replace(/[()"]/g, '').split(','),
            id = de('id');
          const r = Object.values(docs)
            .filter(d => cl.includes(d.coll) && (!id || d.id === id))
            .map(d => ({ id: d.id, coll: d.coll, data: d.data }));
          return /vnd.pgrst.object/.test(q.headers().accept || '') ? j(r[0] || null) : j(r);
        }
        [].concat(q.postDataJSON() || []).forEach(d => (docs[d.coll + d.id] = d));
        return j([], 201);
      }
      return j(null);
    }
  );
  await c.addInitScript(yo => {
    const exp = Math.floor(Date.now() / 1000) + 86400,
      b = o => btoa(JSON.stringify(o)).replace(/=/g, '');
    localStorage.setItem(
      'sb-qxcqzdytpcwgzsaaabsx-auth-token',
      JSON.stringify({
        access_token: b({ alg: 'HS256' }) + '.' + b({ sub: yo.id, exp }) + '.x',
        refresh_token: 'r',
        token_type: 'bearer',
        expires_in: 86400,
        expires_at: exp,
        user: yo
      })
    );
  }, YO);
  const errores = [];
  const abre = async (ruta, listo) => {
    const p = await c.newPage();
    p.setDefaultTimeout(12000);
    p.on('pageerror', e => errores.push(ruta + ': ' + e.message));
    p.on('dialog', d => d.accept());
    await p.goto(url + ruta);
    await p.waitForFunction(listo, null, { timeout: 40000 });
    return p;
  };

  /* 1. ventilación: el plan lleva sus frentes */
  let p = await abre('vent/?ir=modelo', () => window.__vent && document.querySelector('#carga').hidden);
  await p.evaluate(() => document.querySelector('[data-a=mpLleva]').click());
  await p.waitForSelector('#mpL');
  await p.selectOption('#mpL [data-k=n]', '6');
  await p.waitForTimeout(200);
  await p.click('#mpL .btn:not(.g)');
  await p.waitForFunction(() => /Están en Planificación/.test(document.querySelector('#toast').textContent));
  ok('dice que uno ya existía', /1 ya existían/.test(await p.textContent('#toast')), await p.textContent('#toast'));
  const F = Object.values(docs)
      .filter(d => d.coll === 'frentes')
      .map(d => d.data),
    T = F.filter(f => f.tipo === 'Tajo');
  ok('el frente que ya existía queda igual', docs.frentesya.data.ancho === 3);
  ok('llegan tajos y desarrollo', T.length >= 3 && F.length > T.length + 2, F.length);
  ok(
    'cada tajo trae medidas y sección de sus cruceros',
    T.every(f => f.ancho === 15 && f.alto === 25 && f.seq.largo > 20 && f.seq.gw === 4 && f.seq.forma > 0.5),
    T[0]
  );
  const ids = F.map(f => f.id);
  ok(
    'la precedencia apunta a un tajo que existe',
    T.every(f => !f.seq.antes || ids.includes(f.seq.antes))
  );
  const plan = await p.evaluate(() => {
    const P = __vent.P();
    return P.tajos[0].w * P.tajos[0].h;
  });
  ok('sección del tajo', plan === 375, plan);
  await p.close();

  /* 2. Planificación: la secuencia usa esos tajos */
  p = await abre('#plan', () => window.__mina && document.querySelector('#seqTajos'));
  await p.waitForFunction(() => /T\d{4}-/.test(document.querySelector('#seqTajos').textContent), null, {
    timeout: 12000
  });
  const seq = await p.evaluate(() => document.querySelector('#seqTajos').textContent);
  ok(
    'la secuencia muestra los tajos',
    T.every(f => seq.includes(f.nombre)),
    seq.slice(0, 300)
  );
  /* un tajo de 15 × 25 × 30 m con densidad 2,8 y 75 % de la caja son unas 21.000 t de mineral, no 28.000 */
  const calc = await p.evaluate(
    f =>
      SVE.SEQ.tajoCalc({
        ancho: f.ancho,
        alto: f.alto,
        largo: f.seq.largo,
        manteo: 90,
        ley: 1,
        elos: 0,
        densMin: 2.8,
        densEst: 2.7,
        forma: f.seq.forma
      }).tonMin,
    T[0]
  );
  const espera = T[0].ancho * T[0].alto * T[0].seq.largo * 2.8 * T[0].seq.forma;
  ok('tonelaje con la forma real del tajo', Math.abs(calc / espera - 1) < 0.02, [calc, espera]);
  await p.close();

  /* 3. Per&Vol: cada frente abre el diseño que le toca */
  const D = () => window.__pro || (window.SVE && document.querySelector('[data-p]'));
  p = await abre('pro/?frente=' + T[0].id, D);
  await p.waitForFunction(() => document.querySelector('[data-p="bloque.H"]'), null, { timeout: 12000 });
  const v = k => p.evaluate(k => (document.querySelector('[data-p="' + k + '"]') || {}).value, k);
  ok('tajo: taladros largos con su altura', (await v('bloque.H')) === '25', await v('bloque.H'));
  ok('tajo: ancho y sección del crucero', (await v('veta.w')) === '15' && (await v('galInf.W')) === '4', [
    await v('veta.w'),
    await v('galInf.W')
  ]);
  await p.close();
  const g = F.find(f => f.tipo === 'Galería' || f.tipo === 'Crucero');
  p = await abre('pro/?frente=' + g.id, D);
  await p.waitForFunction(() => document.querySelector('[data-p="geom.W"]'), null, { timeout: 12000 });
  ok(
    'desarrollo: diseño de frente con su sección',
    +(await v('geom.W')) === g.ancho && +(await v('geom.H')) === g.alto
  );
  ok('desarrollo de jumbo: taladros de 45 mm y 3,7 m', +(await v('malla.d')) === 45 && +(await v('geom.L')) === 3.7, [
    await v('malla.d'),
    await v('geom.L')
  ]);
  ok('sin errores', !errores.length, errores.slice(0, 5));
});
