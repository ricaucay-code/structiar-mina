/* Structiar · trabajo en ordenador: atajos de teclado, pantalla completa y panel lateral plegable. Común a todos los módulos.
   ESC.inicia({id, atajos:[[tecla, texto, función]], lado:bool, ajustes:function(){return html}, alCambiar:function}) */
(function () {
  'use strict';
  var R = document.documentElement,
    O = null,
    dl = null,
    aqui = null;
  var css = document.createElement('style');
  css.textContent =
    '@media(max-width:999px),(hover:none),(pointer:coarse){.solo-pc{display:none!important}}' +
    'dialog.atajos{border:1px solid var(--line);border-radius:12px;background:var(--surface);color:var(--ink);padding:20px 22px;width:min(520px,calc(100vw - 32px));max-height:85vh;overflow:auto}dialog.atajos::backdrop{background:#06101a99}dialog.atajos h2{font-size:19px;margin:0 0 10px}dialog.atajos dl{display:grid;grid-template-columns:auto 1fr;gap:8px 14px;align-items:center;margin:0 0 14px}dialog.atajos dt{justify-self:end}dialog.atajos dd{margin:0}' +
    'kbd{font:600 12.5px var(--f-m,var(--f-mono,monospace));border:1px solid var(--line);border-bottom-width:2px;border-radius:5px;padding:2px 7px;background:var(--surface2);color:var(--ink);white-space:nowrap}';
  document.head.appendChild(css);
  function guarda(k, v) {
    try {
      localStorage.setItem('sx-' + k, v);
    } catch (e) {}
  }
  function lee(k) {
    try {
      return localStorage.getItem('sx-' + k);
    } catch (e) {
      return null;
    }
  }
  function aviso() {
    if (O && O.alCambiar) O.alCambiar();
    window.dispatchEvent(new Event('resize'));
  }
  function pone(on) {
    if (R.classList.contains('completa') === on) return;
    R.classList.toggle('completa', on);
    aviso();
  }
  /* pantalla completa del navegador; si no la permite, al menos el modelo ocupa toda la ventana */
  function completa() {
    var on = !R.classList.contains('completa');
    pone(on);
    if (on && R.requestFullscreen) {
      var p = R.requestFullscreen();
      if (p && p.catch) p.catch(function () {});
    } else if (!on && document.fullscreenElement) document.exitFullscreen();
  }
  document.addEventListener('fullscreenchange', function () {
    if (document.fullscreenElement) aqui = 1;
    else if (aqui) {
      aqui = null;
      pone(false);
    }
  });
  function lado() {
    var on = R.classList.toggle('sinlado');
    guarda('lado-' + O.id, on ? '0' : '1');
    aviso();
    return !on;
  }
  function ayuda() {
    if (!dl) {
      dl = document.createElement('dialog');
      dl.className = 'atajos';
      dl.setAttribute('aria-labelledby', 'atajosT');
      document.body.appendChild(dl);
      dl.addEventListener('click', function (e) {
        if (e.target === dl || e.target.closest('[data-cierra]')) dl.close();
      });
    }
    dl.innerHTML =
      '<h2 id="atajosT">Atajos de teclado</h2><dl>' +
      O.atajos
        .concat([['?', 'Mostrar esta ayuda']])
        .map(function (a) {
          return '<dt><kbd>' + (a[3] || a[0].toUpperCase()) + '</kbd></dt><dd>' + a[1] + '</dd>';
        })
        .join('') +
      '</dl>' +
      (O.ajustes ? O.ajustes() : '') +
      '<button class="btn" type="button" data-cierra>Cerrar</button>';
    if (!dl.open) dl.showModal();
  }
  document.addEventListener('keydown', function (e) {
    if (!O || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    var t = e.target || {};
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) || t.isContentEditable || visible()) return;
    if (e.key === 'Escape' && R.classList.contains('completa') && !document.fullscreenElement) {
      completa();
      return;
    }
    if (e.key === '?') {
      e.preventDefault();
      ayuda();
      return;
    }
    var k = e.key.toLowerCase(),
      a = O.atajos.filter(function (x) {
        return x[0] === k;
      })[0];
    if (a) {
      e.preventDefault();
      a[2]();
    }
  });
  function visible() {
    return Array.prototype.some.call(
      document.querySelectorAll('dialog[open],[role=dialog][aria-modal=true]'),
      function (d) {
        return d.open || d.getClientRects().length > 0;
      }
    );
  }
  window.ESC = {
    inicia: function (o) {
      O = o;
      if (o.lado && lee('lado-' + o.id) === '0') R.classList.add('sinlado');
    },
    completa: completa,
    lado: lado,
    ayuda: ayuda,
    conLado: function () {
      return !R.classList.contains('sinlado');
    }
  };
})();
