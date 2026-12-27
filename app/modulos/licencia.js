/* Plan contratado, opiniones y registro de uso */
(function () {
  'use strict';
  var MINA = window.MINA;
  var $ = MINA.$,
    D = MINA.D,
    esc = MINA.esc,
    LKEY = MINA.LKEY,
    toast = MINA.toast,
    ui = MINA.ui,
    ymd = MINA.ymd,
    IDRE = MINA.IDRE;

  /* ================= licencia, opiniones y uso ================= */
  function safeUrl(u) {
    u = String(u || '');
    return /^https:\/\/[A-Za-z0-9.-]+(\/[^\s"'<>`]*)?$/.test(u) ? u : '';
  }
  function lic() {
    var M = window.__mina;
    if (M) {
      var C = window.STRUCTIAR_CFG || {},
        now = Date.now(),
        tf = Date.parse(M.trial_fin),
        pf = Date.parse(M.pro_fin),
        pl = M.plan,
        plf = M.plan_fin ? Date.parse(M.plan_fin) : 0,
        pagado = (pl === 'basico' || pl === 'pro') && plf > now,
        enT = now < tf,
        act = pl !== 'baja' && (enT || pagado),
        pro = pl !== 'baja' && ((now < pf && act) || (pl === 'pro' && plf > now)),
        finMs = pagado ? plf : tf;
      return {
        plan: pagado ? pl : pl === 'baja' ? 'baja' : 'trial',
        pro: pro,
        venc: !act,
        dias: Math.ceil((finMs - now) / 864e5),
        proDias: Math.ceil((pf - now) / 864e5),
        proFin: new Date(pf).toLocaleDateString('es-EC', { day: 'numeric', month: 'long' }),
        fin: new Date(finMs).toISOString().slice(0, 10),
        pago: safeUrl(C.pagoBasico),
        pagoPro: safeUrl(C.pagoPro),
        wa: safeUrl(C.wa),
        hosted: true
      };
    }
    var L = D.lic;
    if (MINA.mode !== 'db' || !L || typeof L !== 'object') return { plan: 'full', pro: true, venc: false, dias: null };
    var t = ymd(new Date()),
      fin = /^\d{4}-\d{2}-\d{2}$/.test(String(L.fin || '')) ? String(L.fin) : '',
      plan = L.plan === 'pro' || L.plan === 'basico' ? L.plan : 'trial';
    var dias = fin ? Math.round((new Date(fin + 'T12:00:00') - new Date(t + 'T12:00:00')) / 864e5) : null;
    return {
      plan: plan,
      pro: plan !== 'basico',
      venc: !!fin && t > fin,
      dias: dias,
      fin: fin,
      pago: safeUrl(L.pago),
      pagoPro: safeUrl(L.pagoPro),
      wa: safeUrl(L.wa)
    };
  }
  function locked() {
    var L = lic();
    return L.venc && (!MINA.canAdmin || !!L.hosted);
  }
  window.__structiarLic = function () {
    return lic();
  };
  window.addEventListener('structiar-lic', function () {
    schedule(true);
  });
  function lockToast() {
    var L = lic();
    toast(
      L.plan === 'baja'
        ? 'El acceso de tu mina está en pausa. Tus datos están a salvo y se pueden ver.'
        : L.plan === 'trial'
          ? 'Tu prueba terminó. Tus datos están a salvo; activa un plan para seguir registrando.'
          : 'Tu plan venció. Renuévalo para seguir registrando.'
    );
  }
  function licBanner() {
    var L = lic();
    if (L.plan === 'full' || !MINA.ready) return '';
    var btn =
      (L.pago
        ? '<a class="btn sm" href="' + esc(L.pago) + '" target="_blank" rel="noopener">Pagar Básico · USD 29</a>'
        : '') +
      (L.pagoPro
        ? '<a class="btn sm" href="' + esc(L.pagoPro) + '" target="_blank" rel="noopener">Pagar Plan Pro · USD 99</a>'
        : '') +
      (L.wa ? '<a class="btn ghost sm" href="' + esc(L.wa) + '" target="_blank" rel="noopener">Escríbenos</a>' : '');
    if (L.venc)
      return (
        '<div class="banner lic end"><span><b>' +
        (L.plan === 'baja'
          ? 'El acceso de tu mina está en pausa'
          : L.plan === 'trial'
            ? 'Tu prueba terminó'
            : 'Tu plan venció') +
        '.</b> Tus datos están a salvo y se pueden ver, pero no se puede registrar. Plan Básico USD 29/mes · Plan Pro USD 99/mes (Básico + USD 70).</span><span class="r">' +
        btn +
        '</span></div>'
      );
    if (L.plan === 'trial' && L.dias != null)
      return (
        '<div class="banner lic"><span><b>Prueba gratis:</b> ' +
        (L.dias <= 1 ? 'último día' : 'te quedan ' + L.dias + ' días') +
        ' con todo incluido.' +
        (L.hosted && L.proDias > L.dias
          ? ' Si activas tu plan, el diseño y el QAQC de Per&Vol siguen gratis hasta el ' + L.proFin + '.'
          : ' También el diseño y el QAQC de Per&Vol.') +
        '</span><span class="r">' +
        (L.dias <= 2 ? btn : '') +
        '</span></div>'
      );
    if (L.plan === 'basico' && L.pro && L.proDias > 0)
      return (
        '<div class="banner lic"><span><b>Diseño y QAQC de Per&Vol gratis:</b> te quedan ' +
        L.proDias +
        (L.proDias === 1 ? ' día' : ' días') +
        '. Luego queda en tu plan Básico, o pasa al Plan Pro.</span><span class="r">' +
        (L.pagoPro
          ? '<a class="btn sm" href="' + esc(L.pagoPro) + '" target="_blank" rel="noopener">Pasar al Plan Pro</a>'
          : '') +
        (L.wa ? '<a class="btn ghost sm" href="' + esc(L.wa) + '" target="_blank" rel="noopener">Escríbenos</a>' : '') +
        '</span></div>'
      );
    if (L.dias != null && L.dias <= 5)
      return (
        '<div class="banner lic"><span><b>Tu plan ' +
        (L.plan === 'pro' ? 'Pro' : 'Básico') +
        '</b> se renueva en ' +
        Math.max(0, L.dias) +
        ' días.</span><span class="r">' +
        btn +
        '</span></div>'
      );
    return '';
  }
  var DEVK = 'structiar-dev',
    dev = null,
    usoT = null,
    usoD = null;
  function devId() {
    if (dev) return dev;
    try {
      dev = localStorage.getItem(DEVK);
    } catch (e) {}
    if (!dev || !/^[a-z0-9]{8,16}$/.test(dev)) {
      dev = Math.random().toString(36).slice(2, 12);
      try {
        localStorage.setItem(DEVK, dev);
      } catch (e) {}
    }
    return dev;
  }
  var usoBase = null;
  function uso(k) {
    if (window.__structiarUso) {
      if (MINA.mode === 'db' && MINA.canWrite) window.__structiarUso(k);
      return;
    }
    if (MINA.mode !== 'db' || !MINA.db || !MINA.canWrite || !MINA.me || !IDRE.test(String(MINA.me))) return;
    var f = ymd(new Date());
    if (!usoD || usoD.fecha !== f) usoD = { fecha: f, vistas: {}, regs: 0 };
    if (k === 'reg') usoD.regs++;
    else usoD.vistas[k] = (usoD.vistas[k] || 0) + 1;
    clearTimeout(usoT);
    usoT = setTimeout(function () {
      var ref = MINA.db.doc('uso/' + MINA.me);
      (usoBase
        ? Promise.resolve(usoBase)
        : ref.get().then(
            function (s) {
              return s.exists && s.data() && typeof s.data().dias === 'object' ? s.data().dias : {};
            },
            function () {
              return {};
            }
          )
      )
        .then(function (d) {
          var dias = Object.assign({}, d);
          var prev = dias[usoD.fecha] && usoD.fecha !== (usoBase && usoBase.__f) ? dias[usoD.fecha] : null;
          dias[usoD.fecha] = { vistas: usoD.vistas, regs: usoD.regs, disp: devId() };
          Object.keys(dias)
            .sort()
            .slice(0, -31)
            .forEach(function (x) {
              delete dias[x];
            });
          usoBase = dias;
          return ref.set({
            dias: dias,
            plan: lic().plan,
            rol: MINA.canAdmin ? 'editor' : MINA.canWrite ? 'colaborador' : 'lector',
            ts: Date.now()
          });
        })
        .catch(function () {});
    }, 15000);
  }
  var fbN = 0;
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-fx]');
    if (!b) {
      var st = e.target.closest('#fbStars button');
      if (st) {
        fbN = +st.dataset.n;
        document.querySelectorAll('#fbStars button').forEach(function (x) {
          x.classList.toggle('on', +x.dataset.n <= fbN);
        });
      }
      return;
    }
    var a = b.dataset.fx,
      d = $('#fbDlg');
    if (a === 'fbOpen') {
      if (MINA.mode !== 'db' || !MINA.db) {
        toast('Abre la página con tu cuenta para enviar tu opinión.');
        return;
      }
      fbN = 0;
      $('#fbTxt').value = '';
      document.querySelectorAll('#fbStars button').forEach(function (x) {
        x.classList.remove('on');
      });
      try {
        d.showModal();
      } catch (x) {
        d.setAttribute('open', '');
      }
    } else if (a === 'fbClose') {
      d.close ? d.close() : d.removeAttribute('open');
    } else if (a === 'fbSend') {
      var t = $('#fbTxt').value.trim().slice(0, 1000);
      if (!fbN && !t) {
        toast('Elige una nota o escribe un comentario');
        return;
      }
      if (window.__structiarFeedback) {
        window
          .__structiarFeedback({
            nota: fbN || null,
            texto: t,
            vista: ui.view,
            plan: lic().plan,
            rol: MINA.canAdmin ? 'admin' : MINA.canWrite ? 'colaborador' : 'lector'
          })
          .then(
            function () {
              toast('Gracias. Lo leemos todo');
            },
            function () {
              toast('No se pudo enviar. Intenta de nuevo.');
            }
          );
        d.close ? d.close() : d.removeAttribute('open');
        return;
      }
      if (!MINA.me || !IDRE.test(String(MINA.me))) {
        toast('Inicia sesión para enviar tu opinión.');
        return;
      }
      var ref = MINA.db.doc('feedback/' + MINA.me),
        it = {
          fecha: ymd(new Date()),
          ts: Date.now(),
          nota: fbN || null,
          texto: t,
          vista: ui.view,
          plan: lic().plan,
          rol: MINA.canAdmin ? 'editor' : MINA.canWrite ? 'colaborador' : 'lector'
        };
      ref
        .get()
        .then(
          function (sn) {
            var items = sn.exists && sn.data() && Array.isArray(sn.data().items) ? sn.data().items : [];
            return ref.set({ items: items.concat([it]).slice(-20), ts: Date.now() });
          },
          function () {
            return ref.set({ items: [it], ts: Date.now() });
          }
        )
        .then(
          function () {
            toast('Gracias. Lo leemos todo');
          },
          function () {
            toast('No se pudo enviar. Intenta de nuevo.');
          }
        );
      d.close ? d.close() : d.removeAttribute('open');
    }
  });
  function saveLocal() {
    try {
      localStorage.setItem(LKEY, JSON.stringify(D));
    } catch (e) {}
  }
  function loadLocal() {
    try {
      var r = localStorage.getItem(LKEY);
      if (r) {
        var o = JSON.parse(r);
        if (o && o.frentes) return o;
      }
    } catch (e) {}
    return null;
  }
  var rq = false,
    rFull = false;
  function schedule(full) {
    if (full) rFull = true;
    if (rq) return;
    rq = true;
    requestAnimationFrame(function () {
      rq = false;
      var f = rFull;
      rFull = false;
      MINA.render(f);
    });
  }

  /* lo que usan otros archivos */
  Object.assign(MINA, {
    lic: lic,
    licBanner: licBanner,
    loadLocal: loadLocal,
    locked: locked,
    lockToast: lockToast,
    saveLocal: saveLocal,
    schedule: schedule,
    uso: uso
  });
})();
