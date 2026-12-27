/* Sesión simulada: registros rechazados, sin señal, reintento y cierre de sesión */
const fs = require('fs');
const MID = '11111111-1111-4111-8111-111111111111',
  UID = '22222222-2222-4222-8222-222222222222';
require('./servidor.cjs')('sesión', async ({ navegador: b, url: U, ok }) => {
  for (const [w, h, cs] of [
    [1366, 820, 'light'],
    [390, 844, 'dark'],
    [1366, 820, 'dark'],
    [390, 844, 'light']
  ]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, colorScheme: cs, serviceWorkers: 'block' });
    let rechaza = true,
      nuevo = false,
      docs = {},
      off = false;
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
        if (off) return rt.abort();
        if (q.method() === 'OPTIONS') return rt.fulfill({ status: 200, headers: H });
        const j = (o, s = 200) =>
          rt.fulfill({ status: s, headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify(o) });
        if (/\/auth\/v1\/logout/.test(u.pathname)) return rt.fulfill({ status: 204, headers: H });
        if (/\/auth\/v1\/user/.test(u.pathname)) return j({ id: UID, email: 'rec-sim@structiar.test' });
        if (/miembros/.test(u.pathname)) {
          const uno = /minas/.test(u.search);
          const m = {
            user_id: UID,
            rol: 'admin',
            nombre: 'Rec Sim',
            email: 'rec-sim@structiar.test',
            mina_id: MID,
            minas: {
              id: MID,
              nombre: 'Mina Sim',
              owner: UID,
              creado: '2026-12-01',
              trial_fin: '2027-12-01',
              plan: null
            }
          };
          return /rol&/.test(u.search) && !uno && /vnd.pgrst.object/.test(q.headers().accept || '')
            ? j({ rol: 'admin' })
            : j([m]);
        }
        if (/\/docs$/.test(u.pathname)) {
          if (q.method() === 'GET') {
            const id = (u.searchParams.get('id') || '').replace('eq.', ''),
              cl = (u.searchParams.get('coll') || '').replace('eq.', '');
            if (/updated_at/.test(u.search)) return j(nuevo ? [{ updated_at: '2099-01-01T00:00:00Z' }] : []);
            return j(
              Object.values(docs)
                .filter(d => d.coll === cl && (!id || d.id === id))
                .map(d => ({ id: d.id, data: d.data }))
            );
          }
          if (rechaza) return j({ code: '42501', message: 'new row violates row-level security policy' }, 403);
          const d = q.postDataJSON();
          if (d) docs[d.coll + d.id] = d;
          return j([], 201);
        }
        return j(null);
      }
    );
    await c.addInitScript(
      ([U]) => {
        const exp = Math.floor(Date.now() / 1000) + 86400,
          b = o => btoa(JSON.stringify(o)).replace(/=/g, '');
        if (!sessionStorage.x) {
          sessionStorage.x = 1;
          localStorage.setItem(
            'sb-qxcqzdytpcwgzsaaabsx-auth-token',
            JSON.stringify({
              access_token: b({ alg: 'HS256' }) + '.' + b({ sub: U, exp }) + '.x',
              refresh_token: 'r',
              token_type: 'bearer',
              expires_in: 86400,
              expires_at: exp,
              user: { id: U, email: 'rec-sim@structiar.test', user_metadata: {} }
            })
          );
        }
      },
      [UID]
    );
    const p = await c.newPage();
    const er = [];
    p.on('pageerror', e => er.push(e.message));
    p.on('dialog', d => d.accept());
    await p.goto(U);
    await p.waitForFunction(() => window.__structiarNo && window.__mina, null, { timeout: 20000 });
    await p.waitForTimeout(700);
    const L = w + ' ' + cs + ': ';
    const db = () => 0;
    const reg = id =>
      p.evaluate(async id => {
        const k = 'sm-out-' + __mina.id,
          o = JSON.parse(localStorage.getItem(k) || '[]');
        o.push({
          op: 'set',
          coll: 'disparos',
          id,
          data: { fecha: '2026-12-25', frente: 'f1', nota: '=1+1' },
          ts: Date.now()
        });
        localStorage.setItem(k, JSON.stringify(o));
      }, id);
    await reg('r1');
    await reg('r2');
    await p.reload();
    await p.waitForFunction(() => window.__structiarNo && window.__mina);
    await p.evaluate(() => window.dispatchEvent(new Event('online')));
    await p.waitForFunction(() => __structiarNo.n() === 2, null, { timeout: 9000 }).catch(() => {});
    ok(L + 'los rechazados se conservan', await p.evaluate(() => __structiarNo.n() === 2 && __structiarPend() === 0));
    await p.waitForTimeout(300);
    ok(L + 'aviso visible con motivo', await p.isVisible('#noBar'), (await p.textContent('#noBar')).slice(0, 230));
    ok(L + 'sin desborde', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await p.reload();
    await p.waitForFunction(() => window.__structiarNo && window.__mina);
    ok(L + 'siguen tras recargar', (await p.evaluate(() => __structiarNo.n())) === 2);
    await p.click('[data-a=noRe]');
    await p.waitForTimeout(600);
    ok(L + 'reintento rechazado no pierde nada', (await p.evaluate(() => __structiarNo.n())) === 2);
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-a=noDl]')]);
    const t = fs.readFileSync(await d.path(), 'utf8');
    ok(L + 'copia descargada completa', t.split('\n').length === 3 && /r1/.test(t) && /r2/.test(t));
    rechaza = false;
    nuevo = true;
    await p.click('[data-a=noRe]');
    await p.waitForTimeout(700);
    ok(L + 'no pisa una versión más nueva', (await p.evaluate(() => __structiarNo.n())) === 2 && !docs.disparosr1);
    nuevo = false;
    await p.click('[data-a=noRe]');
    await p.waitForTimeout(900);
    ok(
      L + 'al reactivarse, se envían',
      (await p.evaluate(() => __structiarNo.n())) === 0 &&
        !!docs.disparosr1 &&
        !!docs.disparosr2 &&
        !(await p.isVisible('#noBar')),
      [
        Object.keys(docs),
        await p.evaluate(() => [
          __structiarNo.n(),
          document.querySelector('#noBar').hidden,
          document.querySelector('#toast').textContent
        ])
      ]
    );
    for (const v of ['turno', 'voladura', 'mina', 'gerencia'])
      (await p.evaluate(v => {
        location.hash = v;
      }, v),
        await p.waitForTimeout(200));
    ok(L + 'sin errores', !er.length, er);
    await c.close();
  }
});
