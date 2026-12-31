/* Tablero del mes: comparación de dos periodos (antes y después de un cambio) y su PDF. El cálculo está en comparar.js */
(function () {
  'use strict';
  var MINA = window.MINA;
  var $ = MINA.$,
    addDays = MINA.addDays,
    arr = MINA.arr,
    cfg = MINA.cfg,
    D = MINA.D,
    esc = MINA.esc,
    f0 = MINA.f0,
    f1 = MINA.f1,
    f2 = MINA.f2,
    fDate = MINA.fDate,
    toast = MINA.toast,
    ui = MINA.ui,
    ymd = MINA.ymd,
    norm = MINA.norm,
    costoSum = MINA.costoSum,
    nowShift = MINA.nowShift,
    pdfTxt = MINA.pdfTxt;
  var CAMPOS = {
    cmpAIni: ['antes', 'ini'],
    cmpAFin: ['antes', 'fin'],
    cmpDIni: ['despues', 'ini'],
    cmpDFin: ['despues', 'fin']
  };
  var LECTURA = {
    mejora: ['ok', 'Mejora'],
    empeora: ['bad', 'Empeora'],
    igual: ['n', 'Sin cambio claro'],
    cambia: ['n', 'Cambia'],
    pocos: ['warn', 'Pocos datos']
  };
  var COMO_LEER =
    'Todo va por turno con registro o por disparo, para poder comparar periodos de distinto largo. «Sin cambio claro»: la ' +
    'diferencia cabe en la variación normal de tus datos (en el aire, menos de 5 %). «Pocos datos»: menos de ' +
    COMPARA.MIN +
    ' registros en un periodo, o menos de 3 vías aforadas en los dos.';
  var NO_CAUSA =
    'La comparación mide el cambio, no su causa: revisa también cuántos frentes, qué roca y cuántos equipos hubo en cada periodo.';
  /* registros pedidos a la nube para los periodos elegidos */
  var pedido = { clave: '', estado: '', disparos: [], controles: [], aforos: [] };

  function periodos() {
    if (!ui.comparacion) {
      var hoy = nowShift().fecha,
        fechas = arr('disparos')
          .concat(arr('controles'))
          .map(function (x) {
            return x.fecha;
          })
          .filter(Boolean)
          .sort();
      ui.comparacion = COMPARA.propuesta(fechas[0], hoy);
    }
    return ui.comparacion;
  }
  function eligeComparacion(id, valor) {
    var c = CAMPOS[id];
    if (!c) return;
    periodos()[c[0]][c[1]] = valor;
    renderComparacion();
  }
  function reintentaComparacion() {
    pedido.clave = '';
    renderComparacion();
  }

  /* la app tiene a mano 60 días; lo anterior y los aforos de Ventilación se piden al elegir los periodos */
  function pide(p) {
    var clave = [p.antes.ini, p.despues.fin].join(' ');
    if (MINA.mode !== 'db' || !window.__entreFechas || pedido.clave === clave) return;
    var limite = addDays(ymd(new Date()), -60),
      viejos = p.antes.ini < limite,
      hasta = p.despues.fin < limite ? p.despues.fin : limite;
    var nuevo = { clave: clave, estado: 'cargando', disparos: [], controles: [], aforos: [] };
    pedido = nuevo;
    Promise.all([
      viejos ? window.__entreFechas('disparos', p.antes.ini, hasta) : [],
      viejos ? window.__entreFechas('controles', p.antes.ini, hasta) : [],
      window.__entreFechas('aforos', p.antes.ini, p.despues.fin)
    ]).then(
      function (r) {
        nuevo.disparos = r[0];
        nuevo.controles = r[1];
        nuevo.aforos = r[2];
        nuevo.estado = 'listo';
        if (pedido === nuevo) MINA.schedule();
      },
      function () {
        nuevo.estado = 'error';
        if (pedido === nuevo) MINA.schedule();
      }
    );
  }
  function junta(coleccion) {
    var porId = {};
    pedido[coleccion].forEach(function (x) {
      var o = norm(coleccion, Object.assign({}, x), x.id);
      if (o) porId[o.id] = o;
    });
    return Object.keys(porId)
      .filter(function (id) {
        return !D[coleccion][id];
      })
      .map(function (id) {
        return porId[id];
      })
      .concat(arr(coleccion));
  }
  function calcula(p) {
    return COMPARA.compara(
      { disparos: junta('disparos'), controles: junta('controles'), aforos: pedido.aforos },
      p.antes,
      p.despues,
      {
        esTajo: function (id) {
          return !!D.frentes[id] && D.frentes[id].tipo === 'Tajo';
        },
        costo: function (d) {
          var c = costoSum([d]);
          return c ? c.total : null;
        }
      }
    );
  }

  function numero(v, d) {
    return v == null ? '—' : [f0, f1, f2][d](v);
  }
  function conSigno(v, d) {
    var t = numero(Math.abs(v), d);
    return Number(Math.abs(v).toFixed(d)) === 0 ? t : (v > 0 ? '+' : '−') + t;
  }
  function cambio(f) {
    return conSigno(f.dif, f.d) + (f.pct != null && f.u !== '%' ? ' (' + conSigno(f.pct, 0) + ' %)' : '');
  }
  function resumenDe(x) {
    return (
      x.turnos +
      (x.turnos === 1 ? ' turno' : ' turnos') +
      ' con registro, ' +
      x.disparos +
      (x.disparos === 1 ? ' disparo' : ' disparos') +
      ' y ' +
      f1(x.metros) +
      ' m de desarrollo'
    );
  }
  function sinAire(R) {
    if (R.aire.vias) return '';
    return R.aire.antes || R.aire.despues
      ? 'Aire: ninguna vía tiene aforos en los dos periodos.'
      : 'Aire: sin aforos en estos periodos. Se registran en Ventilación, Control diario.';
  }
  function tabla(R) {
    return (
      '<div class="tbl cards"><table><thead><tr><th>Indicador</th><th class="n">Antes</th><th class="n">Después</th>' +
      '<th class="n">Cambio</th><th>Lectura</th></tr></thead><tbody>' +
      R.filas
        .map(function (f) {
          var l = LECTURA[f.est];
          return (
            '<tr><td><b>' +
            esc(f.l) +
            '</b><small>' +
            esc(f.u) +
            '</small></td><td class="n" data-l="Antes">' +
            numero(f.a, f.d) +
            '</td><td class="n" data-l="Después">' +
            numero(f.b, f.d) +
            '</td><td class="n" data-l="Cambio">' +
            cambio(f) +
            '</td><td data-l="Lectura"><span class="pill ' +
            l[0] +
            '">' +
            l[1] +
            '</span></td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div>'
    );
  }
  function tablaCausas(R) {
    if (!R.causas.length) return '';
    return (
      '<h4>Horas perdidas por causa</h4><div class="tbl"><table><thead><tr><th>Causa</th><th class="n">Antes</th>' +
      '<th class="n">Después</th></tr></thead><tbody>' +
      R.causas
        .slice(0, 6)
        .map(function (c) {
          return (
            '<tr><td>' +
            esc(c.causa) +
            '</td><td class="n">' +
            numero(c.a, 2) +
            '</td><td class="n">' +
            numero(c.b, 2) +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div><p class="note">Horas por turno con control registrado.</p>'
    );
  }

  /* deja el resultado listo o explica por qué todavía no se puede comparar */
  function estado() {
    var p = periodos(),
      mal = COMPARA.revisa(p.antes, p.despues);
    if (mal) return { mensaje: mal };
    pide(p);
    if (pedido.estado === 'cargando') return { mensaje: 'Buscando los registros de los dos periodos…' };
    if (pedido.estado === 'error')
      return { mensaje: 'No se pudieron traer los registros de esos periodos. Revisa la conexión.', reintento: true };
    var R = calcula(p);
    if (!R.antes.turnos && !R.despues.turnos && !R.aire.vias)
      return { mensaje: 'No hay registros en ninguno de los dos periodos.' };
    if (!R.filas.length)
      return {
        mensaje: 'Solo hay registros en uno de los dos periodos. Elige fechas con turnos registrados en ambos.'
      };
    return { p: p, R: R };
  }
  function renderComparacion() {
    var e = estado(),
      p = periodos();
    Object.keys(CAMPOS).forEach(function (id) {
      var campo = $('#' + id),
        valor = p[CAMPOS[id][0]][CAMPOS[id][1]];
      if (campo !== document.activeElement && campo.value !== valor) campo.value = valor;
    });
    $('#cmpPdf').disabled = !e.R;
    if (!e.R) {
      $('#cmpRes').innerHTML =
        '<p class="empty">' +
        e.mensaje +
        (e.reintento
          ? ' <button class="btn ghost sm" type="button" data-act="cmpReintenta">Volver a intentar</button>'
          : '') +
        '</p>';
      return;
    }
    var aire = sinAire(e.R);
    $('#cmpRes').innerHTML =
      tabla(e.R) +
      '<p class="note">Antes: ' +
      resumenDe(e.R.antes) +
      '. Después: ' +
      resumenDe(e.R.despues) +
      '.' +
      (aire ? ' ' + aire : '') +
      '</p>' +
      tablaCausas(e.R) +
      '<p class="note">' +
      COMO_LEER +
      ' ' +
      NO_CAUSA +
      '</p>';
  }

  /* ---------- PDF ---------- */
  function hoja(J) {
    var doc = new J({ unit: 'mm', format: 'a4' }),
      ANCHO = 210,
      M = 16,
      y = 32;
    function salto(alto) {
      if (y + alto <= 280) return;
      doc.addPage();
      y = 20;
    }
    function letra(negrita, tam, color) {
      doc.setFont('helvetica', negrita ? 'bold' : 'normal');
      doc.setFontSize(tam);
      doc.setTextColor.apply(doc, color || [12, 30, 42]);
    }
    doc.setFillColor(11, 42, 64);
    doc.rect(0, 0, ANCHO, 22, 'F');
    letra(true, 15, [255, 255, 255]);
    doc.text('STRUCT', M, 13);
    var x0 = M + doc.getTextWidth('STRUCT');
    doc.setTextColor(0, 171, 181);
    doc.text('IAR', x0, 13);
    letra(false, 8.5, [200, 222, 228]);
    doc.text(pdfTxt('Gestión de mina · Antes y después'), M, 18);
    doc.text(pdfTxt(cfg().nombre), ANCHO - M, 13, { align: 'right' });
    return {
      doc: doc,
      titulo: function (t) {
        letra(true, 16);
        doc.text(pdfTxt(t), M, y);
        y += 8;
      },
      seccion: function (t) {
        salto(20);
        y += 4;
        letra(true, 12);
        doc.text(pdfTxt(t), M, y);
        doc.setDrawColor(0, 124, 133);
        doc.setLineWidth(0.5);
        doc.line(M, y + 2, ANCHO - M, y + 2);
        y += 8;
      },
      parrafo: function (t, gris) {
        letra(false, gris ? 9 : 10, gris ? [90, 110, 120] : null);
        doc.splitTextToSize(pdfTxt(t), ANCHO - 2 * M).forEach(function (q) {
          salto(5);
          doc.text(q, M, y);
          y += gris ? 4.4 : 5.2;
        });
        y += 1.5;
      },
      /* primera columna a la izquierda y el resto a la derecha; una columna de texto al final */
      fila: function (celdas, anchos, cabeza) {
        letra(cabeza, 9.5);
        var lineas = doc.splitTextToSize(pdfTxt(celdas[0]), anchos[0] - 3);
        salto(lineas.length * 4.4 + 2);
        var x = M;
        celdas.forEach(function (c, i) {
          if (!i) doc.text(lineas, x, y);
          else doc.text(pdfTxt(c), x + anchos[i] - 2, y, { align: 'right' });
          x += anchos[i];
        });
        y += (lineas.length - 1) * 4.4 + 2;
        doc.setDrawColor(cabeza ? 150 : 225);
        doc.setLineWidth(0.2);
        doc.line(M, y, ANCHO - M, y);
        y += 4.6;
      },
      cierra: function () {
        letra(false, 8, [90, 110, 120]);
        doc.text(pdfTxt('Generado con Structiar Mina · ' + new Date().toLocaleString('es-EC')), M, 290);
      }
    };
  }
  function rango(p) {
    return fDate(p.ini) + ' ' + p.ini.slice(0, 4) + ' al ' + fDate(p.fin) + ' ' + p.fin.slice(0, 4);
  }
  /* jsPDF no tiene el signo menos tipográfico */
  function conGuion(t) {
    return t.replace(/[−—]/g, '-');
  }
  async function pdfComparacion() {
    var e = estado();
    if (!e.R) {
      toast(e.mensaje);
      return;
    }
    toast('Preparando el PDF…');
    var J;
    try {
      J = await MINA.loadJsPDF();
    } catch (x) {
      toast('No se pudo cargar el generador de PDF. Revisa la conexión.');
      return;
    }
    var h = hoja(J),
      R = e.R,
      col = [58, 26, 26, 36, 32];
    h.titulo('Antes y después');
    h.parrafo('Antes: ' + rango(e.p.antes) + '. ' + resumenDe(R.antes) + '.');
    h.parrafo('Después: ' + rango(e.p.despues) + '. ' + resumenDe(R.despues) + '.');
    h.seccion('Indicadores');
    h.fila(['Indicador', 'Antes', 'Después', 'Cambio', 'Lectura'], col, true);
    R.filas.forEach(function (f) {
      h.fila([f.l + ' (' + f.u + ')', numero(f.a, f.d), numero(f.b, f.d), conGuion(cambio(f)), LECTURA[f.est][1]], col);
    });
    if (sinAire(R)) h.parrafo(sinAire(R), true);
    if (R.causas.length) {
      h.seccion('Horas perdidas por causa, por turno con control');
      h.fila(['Causa', 'Antes', 'Después'], [118, 30, 30], true);
      R.causas.slice(0, 8).forEach(function (c) {
        h.fila([c.causa, conGuion(numero(c.a, 2)), conGuion(numero(c.b, 2))], [118, 30, 30]);
      });
    }
    h.seccion('Cómo leerlo');
    h.parrafo(COMO_LEER, true);
    h.parrafo(NO_CAUSA, true);
    h.cierra();
    MINA.saveFile('Antes-y-despues-' + e.p.antes.ini + '-a-' + e.p.despues.fin + '.pdf', h.doc.output('blob'));
  }

  /* lo que usan otros archivos */
  Object.assign(MINA, {
    eligeComparacion: eligeComparacion,
    pdfComparacion: pdfComparacion,
    reintentaComparacion: reintentaComparacion,
    renderComparacion: renderComparacion
  });
})();
