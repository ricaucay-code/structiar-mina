/* Mina · Datos: descarga de toda la información de la mina en un archivo. El archivo se arma y se comprueba en paquete.js */
(function () {
  'use strict';
  var MINA = window.MINA;
  var $ = MINA.$,
    cfg = MINA.cfg,
    f0 = MINA.f0,
    ymd = MINA.ymd;
  var descarga = { activa: false, texto: '' };

  function di(texto) {
    descarga.texto = texto;
    renderTodo();
  }
  function renderTodo() {
    $('#todoBox').hidden = !(MINA.mode === 'db' && MINA.canAdmin && window.__todaLaMina);
    $('#todoBtn').disabled = descarga.activa;
    $('#todoMsg').textContent = descarga.texto;
  }

  function cargaMotorDeAire() {
    return new Promise(function (listo, falla) {
      if (window.VENT) return listo();
      var s = document.createElement('script');
      s.src = 'vent/engine-vent.js';
      s.onload = listo;
      s.onerror = falla;
      document.head.appendChild(s);
    });
  }
  /* las redes grandes se guardan comprimidas: se abren para que el archivo se pueda leer sin la app */
  async function abreRedes(docs) {
    var redes = docs.filter(function (d) {
      return d.coll === 'ventilacion' && d.data && d.data.gz;
    });
    if (!redes.length) return;
    await cargaMotorDeAire();
    for (var i = 0; i < redes.length; i++) redes[i].data = await window.VENT.desempaca(redes[i].data);
  }
  function nombreArchivo() {
    return (
      cfg()
        .nombre.normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^\w]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) +
      '-' +
      ymd(new Date()) +
      '.zip'
    );
  }
  function explica(e) {
    if (e && e.message === 'cambia')
      return 'Tu equipo está registrando datos ahora mismo y la cuenta no cuadra. Espera un momento y vuelve a intentarlo.';
    return 'No se pudo bajar toda la información. Revisa la conexión y vuelve a intentarlo. No se descargó nada a medias.';
  }
  async function descargarTodo() {
    if (descarga.activa) return;
    descarga.activa = true;
    di('Bajando los registros…');
    try {
      var m = await window.__todaLaMina(function (van, total) {
        di('Bajando los registros: ' + f0(van) + ' de ' + f0(total) + '…');
      });
      await abreRedes(m.docs);
      var bytes = PAQUETE.arma(m, new Date()),
        problema = PAQUETE.comprueba(bytes, m);
      if (problema) di(problema + ' No lo uses como copia; avísanos.');
      else if (await MINA.saveFile(nombreArchivo(), new Blob([bytes], { type: 'application/zip' }))) di(resultado(m));
      else di('El navegador no permitió guardar el archivo.');
    } catch (e) {
      di(explica(e));
    }
    descarga.activa = false;
    renderTodo();
  }
  function resultado(m) {
    var sinEnviar = window.__structiarPend ? window.__structiarPend() : 0;
    return (
      'Archivo completo: ' +
      f0(m.docs.length) +
      ' registros, los mismos que tiene la base. Las fotos no van: se guardan solo en el equipo donde se tomaron.' +
      (sinEnviar
        ? ' Este equipo tiene ' +
          f0(sinEnviar) +
          (sinEnviar === 1 ? ' registro' : ' registros') +
          ' sin enviar que no está' +
          (sinEnviar === 1 ? '' : 'n') +
          ' en el archivo.'
        : '')
    );
  }

  /* lo que usan otros archivos */
  Object.assign(MINA, { descargarTodo: descargarTodo, renderTodo: renderTodo });
})();
