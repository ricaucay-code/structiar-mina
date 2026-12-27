(function () {
  function n(id) {
    var v = parseFloat(String(document.getElementById(id).value).replace(',', '.'));
    return isFinite(v) ? v : 0;
  }
  function f(x) {
    return String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }
  function calc() {
    var m = n('rM'),
      c = n('rC'),
      e = n('rE'),
      p = n('rP'),
      oM = document.getElementById('oM'),
      oV = document.getElementById('oV'),
      oX = document.getElementById('oX');
    if (!(m > 0 && c > 0 && e > 0 && p > 0)) {
      oM.textContent = '–';
      oV.textContent = '–';
      oX.textContent = 'Completa los cuatro datos.';
      return;
    }
    var ef = Math.min(100, e + p),
      dm = m * (ef / e - 1),
      v = dm * c;
    oM.textContent = dm.toFixed(1).replace('.', ',') + ' m';
    oV.textContent = 'USD ' + f(v);
    oX.textContent =
      v >= 99
        ? 'El Plan Pro se paga ' +
          (v / 99 >= 10 ? f(v / 99) : (v / 99).toFixed(1).replace('.', ',')) +
          ' veces con esa mejora.'
        : 'Con esos números, el Básico (USD 29) ordena el turno; prueba Pro gratis 30 días antes de decidir.';
  }
  ['rM', 'rC', 'rE', 'rP'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('input', calc);
  });
  calc();
})();
