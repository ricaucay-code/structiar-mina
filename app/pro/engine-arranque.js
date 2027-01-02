/* Structiar Per&Vol · disposición de los taladros de alivio (escariados) y de la primera sección del arranque.
   Los alivios se agrupan alrededor del centro del corte, nunca en fila, y los cargados de la primera sección miran a los
   huecos entre alivios, para que cada uno rompa hacia un vacío cercano. Coordenadas relativas al centro, en metros. */
(function (root) {
  'use strict';
  var PI = Math.PI,
    OCTAVO = PI / 4;

  /* giro: dirección del primer alivio; cargado: dirección del primer taladro cargado (los otros tres, cada 90°) */
  var DISPOSICIONES = {
    central: { nombre: 'Central', alivios: [1], giro: 0, cargado: 0 },
    rombo: { nombre: 'Rombo (diamante)', alivios: [2, 4, 5], giro: 0, cargado: OCTAVO },
    triangulo: { nombre: 'Triángulo', alivios: [3], giro: PI / 2, cargado: OCTAVO },
    cuadrado: { nombre: 'Cuadrado', alivios: [4, 5], giro: OCTAVO, cargado: 0 },
    hexagono: { nombre: 'Hexágono', alivios: [6], giro: PI / 2, cargado: OCTAVO }
  };
  /* la primera de cada número es la que se usa en automático */
  var POR_NUMERO = {
    1: ['central'],
    2: ['rombo'],
    3: ['triangulo'],
    4: ['rombo', 'cuadrado'],
    5: ['cuadrado', 'rombo'],
    6: ['hexagono']
  };
  var MAXIMO = 6;

  /* disposición que corresponde a n alivios: la pedida si sirve para ese número; si no, la automática */
  function elegir(n, pedida) {
    var opciones = POR_NUMERO[Math.min(MAXIMO, Math.max(0, Math.round(+n) || 0))] || [];
    return opciones.indexOf(pedida) >= 0 ? pedida : opciones[0] || null;
  }

  /* separación entre centros de alivios: 2 diámetros, y nunca menos que el diámetro más la desviación esperada al fondo */
  function separacion(diametro, largo, pedida) {
    var minima = diametro + 0.01 * largo + 0.02;
    return +pedida > 0 ? Math.max(1.1 * diametro, +pedida) : Math.max(2 * diametro, minima);
  }

  function enCirculo(n, radio, giro) {
    var puntos = [];
    for (var i = 0; i < n; i++) {
      var a = giro + (2 * PI * i) / n;
      puntos.push({ x: radio * Math.cos(a), y: radio * Math.sin(a) });
    }
    return puntos;
  }

  function alivios(n, pedida, sep) {
    var id = elegir(n, pedida);
    if (!id) return [];
    if (n === 1) return [{ x: 0, y: 0 }];
    /* dos alivios: la diagonal corta del rombo; los cargados ocupan el resto */
    if (n === 2) return enCirculo(2, sep / 2, OCTAVO);
    if (n === 5) return [{ x: 0, y: 0 }].concat(enCirculo(4, sep, DISPOSICIONES[id].giro));
    return enCirculo(n, sep / (2 * Math.sin(PI / n)), DISPOSICIONES[id].giro);
  }

  function direccionCargados(n, pedida) {
    if (n === 2) return 0;
    var id = elegir(n, pedida);
    return id ? DISPOSICIONES[id].cargado : 0;
  }

  function masCercano(p, puntos) {
    return puntos.reduce(function (min, q) {
      return Math.min(min, Math.hypot(p.x - q.x, p.y - q.y));
    }, Infinity);
  }

  /* primera sección: cuatro cargados a 1,5·Ø equivalente del centro (Holmberg) y a no menos de 1,5·Ø del alivio más cercano */
  function primeraSeccion(o) {
    var vacios = alivios(o.n, o.disposicion, o.sep),
      giro = direccionCargados(o.n, o.disposicion),
      distancia = Math.max(1.5 * o.equivalente, 4 * o.cargado);
    function cargados() {
      return enCirculo(4, distancia, giro);
    }
    function minimo() {
      return Math.min.apply(
        null,
        cargados().map(function (p) {
          return masCercano(p, vacios);
        })
      );
    }
    while (vacios.length && minimo() < 1.5 * o.diametro - 1e-9) distancia += 0.001;
    return { distancia: distancia, giro: giro, alivios: vacios, cargados: cargados() };
  }

  var API = {
    DISPOSICIONES: DISPOSICIONES,
    POR_NUMERO: POR_NUMERO,
    MAXIMO: MAXIMO,
    elegir: elegir,
    separacion: separacion,
    alivios: alivios,
    primeraSeccion: primeraSeccion,
    masCercano: masCercano
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else {
    root.SVE = root.SVE || {};
    root.SVE.ARR = API;
  }
})(this);
