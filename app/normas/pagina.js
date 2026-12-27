(function () {
  var N = NORMAS_MINA,
    $ = function (i) {
      return document.getElementById(i);
    },
    ES = { oficial: 'texto oficial', citado: 'citado', practica: 'práctica' },
    nf = function (v) {
      return String(v).replace('.', ',');
    };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  $('pais').innerHTML = ['EC', 'PE', 'CO', 'INT']
    .map(function (k) {
      return '<option value="' + k + '">' + esc(N.PAIS[k].n) + '</option>';
    })
    .join('');
  try {
    var q = new URLSearchParams(location.search).get('pais');
    if (N.PAIS[q]) $('pais').value = q;
  } catch (e) {}
  function pinta() {
    var p = $('pais').value,
      z = +$('alt').value || 0,
      P = N.PAIS[p];
    $('crit').innerHTML =
      '<table class="st"><thead><tr><th>Criterio</th><th class="r">Usa la app</th><th class="r">Internacional</th><th class="r">' +
      esc(P.n) +
      '</th><th>Fuente que manda</th></tr></thead><tbody>' +
      Object.keys(N.C)
        .map(function (k) {
          var c = N.C[k],
            e = N.efectivo(k, p, z),
            b = N.piso(p, k, z);
          if (!e) return '';
          return (
            '<tr><td><b>' +
            esc(c.n) +
            '</b> <span class="m">' +
            esc(c.u) +
            '</span></td><td class="r" data-l="Usa la app"><b>' +
            nf(e.v) +
            '</b></td><td class="r" data-l="Internacional">' +
            (c.int ? nf(c.int.v) : '—') +
            '</td><td class="r" data-l="' +
            esc(P.n) +
            '">' +
            (b ? nf(b.v) : '—') +
            '</td><td>' +
            (e.de === 'pais' ? esc(P.n) + ', ' : '') +
            esc(e.f) +
            ' <span class="m">(' +
            ES[e.est] +
            ')</span></td></tr>'
          );
        })
        .join('') +
      '</tbody></table>';
    $('ref').textContent =
      P.n +
      ': ' +
      P.ref +
      '.' +
      (P.aforo ? ' Aforo: ' + P.aforo + '.' : '') +
      ' «—» significa que no encontramos un valor en esa norma.';
    var f = +$('fr').value || 0,
      d = +$('di').value || 0;
    $('ppv').innerHTML =
      '<table><thead><tr><th>Estructura y norma</th><th class="r">Límite (mm/s)</th><th>Fuente</th></tr></thead><tbody>' +
      Object.keys(N.PPV)
        .map(function (k) {
          var x = N.PPV[k];
          return (
            '<tr><td>' +
            esc(x.n) +
            '</td><td class="r"><b>' +
            nf(N.ppvLim(k, f, d)) +
            '</b></td><td class="m">' +
            ES[x.est] +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table>';
  }
  $('req').innerHTML =
    '<table class="st"><thead><tr><th>Módulo</th><th>Requisito</th><th>Referencia</th><th>En la ley andina</th><th>En la app</th></tr></thead><tbody>' +
    N.REQ.map(function (r) {
      return (
        '<tr><td class="m">' +
        esc(r[0]) +
        '</td><td>' +
        esc(r[1]) +
        '</td><td><a href="' +
        esc(r[3]) +
        '" target="_blank" rel="noopener">' +
        esc(r[2]) +
        '</a></td><td data-l="Ley andina">' +
        esc(r[4]) +
        '</td><td data-l="En la app">' +
        esc(r[5]) +
        '</td></tr>'
      );
    }).join('') +
    '</tbody></table>';
  ['pais', 'alt', 'fr', 'di'].forEach(function (i) {
    $(i).addEventListener('input', pinta);
  });
  pinta();
})();
