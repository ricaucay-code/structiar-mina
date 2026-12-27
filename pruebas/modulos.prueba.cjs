/* Los cuatro módulos a siete anchos de pantalla: menú completo, sin desborde y sin errores */
require('./servidor.cjs')('módulos', async ({ navegador: b, url: U, ok }) => {
  await Promise.all(
    [1920, 1366, 1240, 1100, 820, 768, 390].map(async w => {
      const p = await (await b.newContext({ viewport: { width: w, height: 850 }, serviceWorkers: 'block' })).newPage();
      const er = [];
      p.on('pageerror', e => er.push(e.message));
      p.setDefaultTimeout(40000);
      await p.goto(U);
      await p.click('[data-a=demo]');
      await p.waitForTimeout(1500);
      const lado = await p.evaluate(() =>
        [...document.querySelectorAll('#sNav > *,#bNav > *')]
          .filter(e => e.offsetParent || e.getClientRects().length)
          .map(e => e.textContent.trim())
      );
      ok(w + ' menú', lado.some(x => x === 'Per&Vol') && lado.some(x => /^Ventil/.test(x)), lado);
      const D = () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      ok(w + ' app', (await D()) <= 0, await D());
      const cor = await p.evaluate(() =>
        [...document.querySelectorAll('#bNav a span,#sNav a span')]
          .filter(
            e =>
              e.getClientRects().length &&
              (e.getBoundingClientRect().right > innerWidth || e.scrollWidth > e.parentElement.clientWidth + 1)
          )
          .map(e => e.textContent)
      );
      ok(w + ' menú sin cortes', !cor.length, cor);
      for (const v of ['plan', 'pizarra', 'turno', 'equipos', 'voladura', 'mina']) {
        await p.evaluate(v => {
          document
            .querySelector(
              (document.querySelector('#sNav').getClientRects().length ? '#sNav' : '#bNav') + ' [data-v=' + v + ']'
            )
            .click();
        }, v);
        await p.waitForTimeout(200);
        ok(w + ' ' + v, (await p.isVisible('#v-' + v)) && (await D()) <= 0, await D());
      }
      await p.evaluate(() =>
        [...document.querySelectorAll('a[href="vent/"]')].find(a => a.getClientRects().length).click()
      );
      await p.waitForURL('**/vent/');
      ok(w + ' a ventilación', true);
      await p.waitForTimeout(600);
      ok(
        w + ' vent',
        (await D()) <= 0 &&
          (await p.evaluate(() => document.querySelector('.hrow').getBoundingClientRect().height)) <
            (w >= 820 ? 75 : 130),
        await D()
      );
      if (await p.isVisible('.mods')) {
        await p.click('.mods a[href="../pro/"]');
      } else await p.goto(U + 'pro/');
      await p.waitForTimeout(1200);
      ok(w + ' pro', (await D()) <= 0, await D());
      if (w >= 1240)
        ok(
          w + ' cabecera pro',
          (await p.evaluate(() => document.querySelector('.hrow').getBoundingClientRect().height)) < 75,
          await p.evaluate(() => document.querySelector('.hrow').getBoundingClientRect().height)
        );
      const tx = await p.evaluate(() => document.title + document.body.innerText);
      ok(w + ' sin nombre antiguo', !/voladura pro/i.test(tx));
      ok(w + ' errores', !er.length, er);
    })
  );
});
