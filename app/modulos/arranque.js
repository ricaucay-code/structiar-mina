/* Arranque de la aplicación */
(function () {
  'use strict';
  var MINA = window.MINA;
  var $ = MINA.$,
    addDays = MINA.addDays,
    COLL = MINA.COLL,
    D = MINA.D,
    toast = MINA.toast,
    ui = MINA.ui,
    unsub = MINA.unsub,
    WINDOWED = MINA.WINDOWED,
    ymd = MINA.ymd,
    norm = MINA.norm,
    loadLocal = MINA.loadLocal,
    saveLocal = MINA.saveLocal,
    schedule = MINA.schedule,
    applyLocal = MINA.applyLocal,
    genDemo = MINA.genDemo,
    render = MINA.render,
    setView = MINA.setView;

  /* ================= arranque ================= */
  function startLocal(note) {
    MINA.mode = 'local';
    window.__noteLocal = note || '';
    var o = window.__demoSinCuenta ? null : loadLocal();
    if (o) {
      D.config = o.config || null;
      D.pro = o.pro || null;
      COLL.forEach(function (c) {
        var m = {},
          src = o[c] || {};
        Object.keys(src).forEach(function (k) {
          var x = norm(c, Object.assign({}, src[k]), k);
          if (x) m[k] = x;
        });
        D[c] = m;
      });
    } else {
      applyLocal(genDemo());
      saveLocal();
    }
    MINA.ready = true;
    schedule(true);
  }
  function subscribe() {
    var since = addDays(ymd(new Date()), -60),
      got = {},
      need = COLL.length + 3,
      timer = setTimeout(function () {
        if (!MINA.ready) MINA.ready = true;
        MINA.offline = true;
        schedule(true);
      }, 10000);
    function mark(k, md) {
      got[k] = 1;
      if (!MINA.ready && Object.keys(got).length >= need) {
        MINA.ready = true;
        schedule(true);
      }
      if (md && !md.fromCache && Object.keys(got).length >= need) {
        clearTimeout(timer);
        MINA.offline = false;
      }
      schedule();
    }
    function err(e) {
      if (e && e.code === 'revoked') {
        toast('Se retiró tu acceso a esta mina.');
      }
      MINA.offline = true;
      MINA.ready = true;
      clearTimeout(timer);
      schedule(true);
    }
    unsub.push(
      MINA.db.doc('config/mina').onSnapshot(function (s) {
        D.config = s.exists ? s.data() : null;
        mark('config', s.metadata);
      }, err)
    );
    unsub.push(
      MINA.db.doc('config/licencia').onSnapshot(function (s) {
        D.lic = s.exists ? s.data() : null;
        mark('lic', s.metadata);
      }, err)
    );
    unsub.push(
      MINA.db.doc('config/pro').onSnapshot(function (s) {
        D.pro = s.exists ? s.data() : null;
        mark('pro', s.metadata);
      }, err)
    );
    COLL.forEach(function (c) {
      var q = MINA.db.collection(c);
      if (WINDOWED[c]) q = q.where('fecha', '>=', since);
      unsub.push(
        q.onSnapshot(function (s) {
          var m = {};
          s.docs.forEach(function (d) {
            var o = norm(c, Object.assign({}, d.data()), d.id);
            if (o) m[d.id] = o;
          });
          D[c] = m;
          mark(c, s.metadata);
        }, err)
      );
    });
  }
  async function boot() {
    if (!window.claude || typeof window.claude.use !== 'function') {
      startLocal();
      return;
    }
    render(false);
    var r = [null, null];
    try {
      r = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    } catch (e) {}
    MINA.db = r[0];
    MINA.U = r[1];
    if (!MINA.db && window.__demoSinCuenta) {
      startLocal();
      return;
    }
    if (!MINA.db) {
      startLocal(
        'Inicia sesión en Claude y abre esta página para compartir los datos con tu equipo. Por ahora se guardan solo en este equipo.'
      );
      return;
    }
    MINA.mode = 'db';
    if (MINA.U) {
      try {
        MINA.me = await MINA.U.id();
        MINA.canAdmin = !!(await MINA.U.canEdit());
        var cw = await MINA.U.can('data.write');
        MINA.canWrite = cw !== false;
        MINA.meProf = await MINA.U.me();
      } catch (e) {}
    }
    subscribe();
    schedule(true);
  }
  function fromHash() {
    var h = (location.hash || '').replace('#', '');
    setView(h || 'control');
  }
  window.addEventListener('hashchange', fromHash);
  ui.view = (location.hash || '').replace('#', '') || 'control';
  render(false);
  boot();
  setInterval(function () {
    schedule();
  }, 60000);
  /* ordenador: los módulos con los números, en el orden del menú */
  if (window.ESC) {
    var irA = function (i) {
      return function () {
        if (!$('#auth').hidden) return;
        var a = document.querySelectorAll('#sNav a')[i];
        if (a) a.click();
      };
    };
    window.ESC.inicia({
      id: 'app',
      atajos: Array.prototype.slice
        .call(document.querySelectorAll('#sNav a'), 0, 9)
        .map(function (a, i) {
          return [String(i + 1), a.textContent.trim(), irA(i)];
        })
        .concat([
          [
            'f',
            'Pantalla completa, útil para la pantalla de la sala',
            function () {
              window.ESC.completa();
            }
          ]
        ])
    });
    $('#bAtajos').addEventListener('click', function () {
      window.ESC.ayuda();
    });
  }
})();
