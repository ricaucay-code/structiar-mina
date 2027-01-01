/* Structiar · toda la mina en un archivo. Funciones puras: arman tablas CSV y un ZIP, y lo vuelven a leer para comprobarlo.
   El ZIP va sin comprimir: así lo abre cualquier equipo y no hace falta ninguna librería. */
(function (root) {
  'use strict';
  /* tope de Excel por celda: 32.767 caracteres */
  var CELDA = 32000;

  /* ---------- CSV ---------- */
  function celda(c) {
    if (typeof c === 'number') c = isFinite(c) ? String(c).replace('.', ',') : '';
    c = String(c == null ? '' : c);
    /* un texto que empieza como fórmula no debe ejecutarse al abrirlo en Excel */
    if (/^[=+\-@\t\r]/.test(c) && !/^-?\d+([.,]\d+)?$/.test(c)) c = "'" + c;
    return /[;"\n\r]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c;
  }
  function esObjeto(v) {
    return !!v && typeof v === 'object' && !Array.isArray(v);
  }
  /* {plan:{av:3}} pasa a la columna plan.av; las listas van como texto JSON */
  function aplana(o, antes, sale) {
    Object.keys(o).forEach(function (k) {
      var v = o[k];
      if (esObjeto(v)) return aplana(v, antes + k + '.', sale);
      if (Array.isArray(v)) v = JSON.stringify(v);
      if (typeof v === 'boolean') v = v ? 'sí' : 'no';
      sale[antes + k] = typeof v === 'string' && v.length > CELDA ? '(muy largo: está en datos.json)' : v;
    });
    return sale;
  }
  /* nombres: {id: nombre} de frentes, equipos y personas; agrega la columna <campo>_nombre junto al identificador */
  var CON_NOMBRE = ['frente', 'equipo', 'por', 'ed', 'uid', 'guardado_por'];
  function csv(registros, nombres) {
    var columnas = [],
      vistas = new Set();
    function columna(k) {
      if (vistas.has(k)) return;
      vistas.add(k);
      columnas.push(k);
    }
    var filas = registros.map(function (r) {
      var f = aplana(r, '', {});
      Object.keys(f).forEach(function (k) {
        columna(k);
        if (CON_NOMBRE.indexOf(k) < 0 || !f[k] || !nombres || !nombres.has(f[k])) return;
        columna(k + '_nombre');
        f[k + '_nombre'] = nombres.get(f[k]);
      });
      return f;
    });
    return (
      '\ufeff' +
      [columnas]
        .concat(
          filas.map(function (f) {
            return columnas.map(function (k) {
              return f[k];
            });
          })
        )
        .map(function (r) {
          return r.map(celda).join(';');
        })
        .join('\r\n')
    );
  }

  /* ---------- ZIP ---------- */
  var TABLA = (function () {
    var t = new Uint32Array(256);
    for (var i = 0; i < 256; i++) {
      var c = i;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[i] = c >>> 0;
    }
    return t;
  })();
  function crc(b) {
    var c = 0xffffffff;
    for (var i = 0; i < b.length; i++) c = TABLA[(c ^ b[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  /* campos: lista de [bytes, valor] en el orden del formato */
  function bloque(campos, nombre) {
    var largo = campos.reduce(function (a, c) {
        return a + c[0];
      }, 0),
      b = new Uint8Array(largo + nombre.length),
      v = new DataView(b.buffer),
      p = 0;
    campos.forEach(function (c) {
      if (c[0] === 2) v.setUint16(p, c[1], true);
      else v.setUint32(p, c[1], true);
      p += c[0];
    });
    b.set(nombre, p);
    return b;
  }
  /* archivos: [{nombre, texto}] */
  function zip(archivos, fecha) {
    var hora = (fecha.getHours() << 11) | (fecha.getMinutes() << 5) | (fecha.getSeconds() >> 1),
      dia = ((fecha.getFullYear() - 1980) << 9) | ((fecha.getMonth() + 1) << 5) | fecha.getDate(),
      partes = [],
      indice = [],
      pos = 0;
    function suma(b) {
      partes.push(b);
      pos += b.length;
    }
    archivos.forEach(function (a) {
      var nombre = new TextEncoder().encode(a.nombre),
        datos = new TextEncoder().encode(a.texto);
      /* versión, nombres en UTF-8, sin comprimir, hora, día, suma de control, tamaños y largo del nombre */
      var comun = [
        [2, 20],
        [2, 0x800],
        [2, 0],
        [2, hora],
        [2, dia],
        [4, crc(datos)],
        [4, datos.length],
        [4, datos.length],
        [2, nombre.length],
        [2, 0]
      ];
      indice.push(
        bloque(
          [
            [4, 0x02014b50],
            [2, 20]
          ].concat(comun, [
            [2, 0],
            [2, 0],
            [2, 0],
            [4, 0],
            [4, pos]
          ]),
          nombre
        )
      );
      suma(bloque([[4, 0x04034b50]].concat(comun), nombre));
      suma(datos);
    });
    var inicio = pos;
    indice.forEach(suma);
    suma(
      bloque(
        [
          [4, 0x06054b50],
          [2, 0],
          [2, 0],
          [2, indice.length],
          [2, indice.length],
          [4, pos - inicio],
          [4, inicio],
          [2, 0]
        ],
        []
      )
    );
    var todo = new Uint8Array(pos),
      p = 0;
    partes.forEach(function (b) {
      todo.set(b, p);
      p += b.length;
    });
    return todo;
  }
  /* lee un ZIP hecho por zip() y comprueba la suma de control de cada archivo; devuelve {nombre: texto} */
  function leeZip(b) {
    var v = new DataView(b.buffer, b.byteOffset, b.length),
      fin = b.length - 22,
      sale = {};
    if (fin < 0 || v.getUint32(fin, true) !== 0x06054b50) throw new Error('archivo incompleto');
    var n = v.getUint16(fin + 10, true),
      p = v.getUint32(fin + 16, true);
    for (var i = 0; i < n; i++) {
      var largo = v.getUint32(p + 24, true),
        ln = v.getUint16(p + 28, true),
        nombre = new TextDecoder().decode(b.subarray(p + 46, p + 46 + ln)),
        desde = v.getUint32(p + 42, true) + 30 + ln,
        datos = b.subarray(desde, desde + largo);
      if (crc(datos) !== v.getUint32(p + 16, true)) throw new Error('archivo dañado: ' + nombre);
      sale[nombre] = new TextDecoder().decode(datos);
      p += 46 + ln;
    }
    return sale;
  }

  /* ---------- la mina completa ---------- */
  function porColeccion(docs) {
    var C = {};
    docs.forEach(function (d) {
      (C[d.coll] = C[d.coll] || []).push(d);
    });
    return C;
  }
  function cuenta(docs) {
    var C = porColeccion(docs),
      n = {};
    Object.keys(C)
      .sort()
      .forEach(function (k) {
        n[k] = C[k].length;
      });
    return n;
  }
  function conId(d) {
    return Object.assign({}, d.data, { id: d.id });
  }
  /* m: {mina, equipo, docs:[{coll,id,data,por,updated_at}]}. El formato de config, pro y las listas es el mismo del respaldo
     de la app, para que «Restaurar» también lo entienda */
  function completo(m, fecha) {
    var o = {
        app: 'structiar-mina',
        version: 3,
        exportado: fecha.toISOString(),
        mina: m.mina,
        equipo: m.equipo,
        cuenta: cuenta(m.docs),
        configuracion: {},
        guardado: {}
      },
      C = porColeccion(m.docs);
    Object.keys(C).forEach(function (k) {
      o.guardado[k] = {};
      C[k].forEach(function (d) {
        o.guardado[k][d.id] = [d.updated_at, d.por];
        if (k === 'config') o.configuracion[d.id] = d.data;
      });
      if (k !== 'config') o[k] = C[k].map(conId);
    });
    o.config = o.configuracion.mina || {};
    if (o.configuracion.pro) o.pro = o.configuracion.pro;
    return o;
  }
  function tablas(m) {
    var C = porColeccion(m.docs),
      nombres = new Map(),
      T = [];
    ['frentes', 'equipos'].forEach(function (k) {
      (C[k] || []).forEach(function (d) {
        nombres.set(d.id, d.data.nombre);
      });
    });
    m.equipo.forEach(function (x) {
      nombres.set(x.user_id, x.nombre || x.email);
    });
    function tabla(nombre, L) {
      if (L.length) T.push({ nombre: 'excel/' + nombre + '.csv', texto: csv(L, nombres) });
    }
    Object.keys(C)
      .sort()
      .forEach(function (k) {
        if (k === 'ventilacion') return;
        tabla(
          k,
          C[k].map(function (d) {
            return Object.assign({ id: d.id }, d.data, { guardado: d.updated_at, guardado_por: d.por });
          })
        );
      });
    /* la red de ventilación es un solo registro con miles de tramos: una tabla por cada lista */
    (C.ventilacion || []).forEach(function (d) {
      ['nodos', 'ramas', 'labores', 'tajos'].forEach(function (k) {
        if (Array.isArray(d.data[k])) tabla('ventilacion-' + k, d.data[k].filter(esObjeto));
      });
    });
    tabla('equipo-de-trabajo', m.equipo);
    return T;
  }
  function leeme(m, fecha) {
    var n = cuenta(m.docs);
    return [
      'STRUCTIAR MINA: TODA LA INFORMACIÓN DE LA MINA',
      '',
      'Mina: ' + m.mina.nombre,
      'Descargado: ' + fecha.toLocaleString('es-EC'),
      'Registros: ' + m.docs.length,
      '',
      'QUÉ HAY',
      'excel/       Una tabla por tipo de registro. Se abren con Excel o LibreOffice.',
      'datos.json   Todo junto y sin recortar, para guardarlo como copia o pasarlo a otro programa.',
      '',
      'REGISTROS POR TIPO'
    ]
      .concat(
        Object.keys(n).map(function (k) {
          return k + ': ' + n[k];
        })
      )
      .concat([
        '',
        'QUÉ NO ESTÁ',
        'Las fotos de la pizarra y la topografía cargada en Ventilación: se guardan solo en el teléfono u ordenador donde se',
        'cargaron. Tampoco lo que un equipo registró sin señal y todavía no ha enviado.',
        '',
        'CUIDADO',
        'El archivo incluye nombres y correos de tu equipo y los datos de producción. Guárdalo donde solo lo vea quien deba.',
        '',
        'PARA RESTAURAR',
        'En la app, Mina, Datos: pega el contenido de datos.json y pulsa Restaurar. Recupera frentes, plan, turnos, controles,',
        'disparos, equipos y paradas. La red de ventilación, los aforos y los diseños quedan en el archivo, pero ese botón no',
        'los restaura.',
        ''
      ])
      .join('\r\n');
  }
  function arma(m, fecha) {
    return zip(
      [
        { nombre: 'LEEME.txt', texto: '\ufeff' + leeme(m, fecha) },
        { nombre: 'datos.json', texto: JSON.stringify(completo(m, fecha)) }
      ].concat(tablas(m)),
      fecha
    );
  }
  /* abre el archivo ya armado y lo compara, registro por registro, con lo que se bajó de la base; devuelve el problema o '' */
  function comprueba(bytes, m) {
    var o;
    try {
      o = JSON.parse(leeZip(bytes)['datos.json']);
    } catch (e) {
      return 'El archivo no se pudo volver a leer (' + e.message + ').';
    }
    var leidos = new Map();
    Object.keys(o.cuenta).forEach(function (k) {
      if (k === 'config')
        Object.keys(o.configuracion).forEach(function (id) {
          leidos.set(k + '/' + id, JSON.stringify(Object.assign({}, o.configuracion[id], { id: id })));
        });
      else
        (o[k] || []).forEach(function (x) {
          leidos.set(k + '/' + x.id, JSON.stringify(x));
        });
    });
    var faltan = m.docs.filter(function (d) {
      return leidos.get(d.coll + '/' + d.id) !== JSON.stringify(conId(d));
    }).length;
    if (faltan || leidos.size !== m.docs.length)
      return (
        'El archivo no coincide con la base en ' +
        Math.max(faltan, Math.abs(leidos.size - m.docs.length)) +
        ' registros.'
      );
    return '';
  }
  root.PAQUETE = { celda: celda, csv: csv, zip: zip, leeZip: leeZip, cuenta: cuenta, arma: arma, comprueba: comprueba };
})(typeof window !== 'undefined' ? window : globalThis);
