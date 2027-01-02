/* Structiar Per&Vol · taladros agregados, movidos o retirados a mano sobre la malla calculada.
   En el diseño se guarda solo el cambio: edicion = { quitar: [{t,x,y}], agregar: [{t,x,y}] }. Los taladros del arranque y los
   alivios se miden desde el centro del corte (c: 1), para que acompañen al corte cuando se mueve. Un taladro movido es un
   retiro más un agregado con m: 1. Distancias en metros. */
(function (root) {
  'use strict';
  var TIPOS = {
    destrozo: 'Destrozo',
    arranque: 'Arranque',
    alivio: 'Alivio',
    contorno: 'Contorno',
    zapatera: 'Zapatera'
  };
  /* un retiro vale si sigue habiendo un taladro del mismo tipo a esta distancia; si no, la malla ya cambió ahí */
  var TOLERANCIA = 0.12,
    MAXIMO = 200;

  function delCorte(tipo) {
    return tipo === 'arranque' || tipo === 'alivio';
  }
  function redondo(v) {
    return Math.round(v * 1000) / 1000;
  }
  function aPunto(h, corte) {
    return delCorte(h.t)
      ? { t: h.t, x: redondo(h.x - corte.x), y: redondo(h.y - corte.y), c: 1 }
      : { t: h.t, x: redondo(h.x), y: redondo(h.y) };
  }
  function enFrente(p, corte) {
    return p.c ? { x: p.x + corte.x, y: p.y + corte.y } : { x: +p.x, y: +p.y };
  }
  function valido(p) {
    return !!p && (TIPOS[p.t] || p.t === 'sequia') && p.x !== null && p.y !== null && isFinite(+p.x) && isFinite(+p.y);
  }
  /* lista limpia: un dato incompleto se ignora, no detiene el cálculo */
  function lista(edicion, clave) {
    var v = edicion && edicion[clave];
    return Array.isArray(v)
      ? v
          .slice(0, MAXIMO)
          .filter(valido)
          .map(function (p) {
            return Object.assign({}, p, { x: +p.x, y: +p.y });
          })
      : [];
  }
  function hay(edicion) {
    return lista(edicion, 'quitar').length + lista(edicion, 'agregar').length > 0;
  }
  function cuenta(edicion) {
    var nuevos = lista(edicion, 'agregar'),
      movidos = nuevos.filter(function (p) {
        return p.m;
      }).length;
    return {
      agregados: nuevos.length - movidos,
      movidos: movidos,
      retirados: lista(edicion, 'quitar').length - movidos
    };
  }
  function masCercano(p, taladros, limite) {
    var mejor = null,
      dMejor = limite;
    taladros.forEach(function (h) {
      var d = Math.hypot(h.x - p.x, h.y - p.y);
      if (d <= dMejor) {
        mejor = h;
        dMejor = d;
      }
    });
    return mejor;
  }

  /* un taladro nuevo toma el grupo de sus vecinos: la sección del arranque por distancia al centro, lo demás por cercanía */
  function taladroNuevo(p, punto, taladros, ctx) {
    var h = { x: punto.x, y: punto.y, t: p.t, g: TIPOS[p.t], manual: true };
    var iguales = taladros.filter(function (o) {
      return o.t === p.t;
    });
    if (p.t === 'arranque') {
      var radio = Math.hypot(punto.x - ctx.corte.x, punto.y - ctx.corte.y),
        seccion = (ctx.secciones || []).reduce(function (m, s) {
          return !m || Math.abs(s.dist - radio) < Math.abs(m.dist - radio) ? s : m;
        }, null);
      h.sec = seccion ? seccion.n : 1;
      h.g = h.sec <= (ctx.cuna ? 1 : 2) ? 'Arranque' : 'Ayudas';
      var hermano = iguales.filter(function (o) {
        return o.sec === h.sec && o.inc != null;
      })[0];
      if (hermano) h.inc = hermano.inc;
    } else if (p.t === 'contorno') {
      var vecino = masCercano(punto, iguales, Infinity);
      h.g = vecino ? vecino.g : 'Corona';
    } else if (p.t === 'zapatera') h.g = 'Zapateras';
    else if (p.t === 'sequia') h.g = 'Sequía';
    else if (p.t === 'destrozo') h.r = Math.hypot(punto.x - ctx.corte.x, punto.y - ctx.corte.y);
    return h;
  }

  /* ctx: corte {x,y}, secciones, cuna, dentro(x,y) */
  function aplicar(taladros, edicion, ctx) {
    var quedan = taladros.slice(),
      res = { taladros: quedan, quitados: [], agregados: 0, sinLugar: 0 };
    lista(edicion, 'quitar').forEach(function (p) {
      var h = masCercano(
        enFrente(p, ctx.corte),
        quedan.filter(function (o) {
          return o.t === p.t;
        }),
        TOLERANCIA
      );
      if (!h) {
        res.sinLugar++;
        return;
      }
      quedan.splice(quedan.indexOf(h), 1);
      res.quitados.push(h);
    });
    var nuevos = [];
    lista(edicion, 'agregar').forEach(function (p, i) {
      var punto = enFrente(p, ctx.corte);
      if (!ctx.dentro(punto.x, punto.y)) {
        res.sinLugar++;
        return;
      }
      var h = taladroNuevo(p, punto, taladros, ctx);
      h.edicion = i;
      nuevos.push(h);
    });
    res.agregados = nuevos.length;
    res.taladros = quedan.concat(nuevos);
    return res;
  }

  /* ---- cambios que pide la pantalla; devuelven una edición nueva y no tocan la recibida ---- */
  function copia(edicion) {
    return { quitar: lista(edicion, 'quitar'), agregar: lista(edicion, 'agregar') };
  }
  function agregar(edicion, tipo, x, y, corte) {
    var e = copia(edicion);
    e.agregar.push(aPunto({ t: tipo, x: x, y: y }, corte));
    return e;
  }
  function quitar(edicion, h, corte) {
    var e = copia(edicion);
    if (h.manual) e.agregar.splice(h.edicion, 1);
    else e.quitar.push(aPunto(h, corte));
    return e;
  }
  function mover(edicion, h, x, y, corte, tipo) {
    var e = copia(edicion),
      destino = aPunto({ t: tipo || h.t, x: x, y: y }, corte);
    if (h.manual) {
      destino.m = e.agregar[h.edicion].m;
      e.agregar[h.edicion] = destino;
    } else {
      destino.m = 1;
      e.quitar.push(aPunto(h, corte));
      e.agregar.push(destino);
    }
    return e;
  }
  /* deja solo los cambios fuera del corte: al elegir otro arranque, los del arranque anterior ya no aplican */
  function sinCorte(edicion) {
    var e = copia(edicion);
    ['quitar', 'agregar'].forEach(function (k) {
      e[k] = e[k].filter(function (p) {
        return !delCorte(p.t);
      });
    });
    return e;
  }

  /* parejas que se tocan: menos de 5 cm de roca entre paredes */
  function seTocan(taladros, diametroCarga, diametroAlivio) {
    function radio(h) {
      return (h.t === 'alivio' ? diametroAlivio : diametroCarga) / 2000;
    }
    var pares = [];
    taladros.forEach(function (a, i) {
      for (var j = i + 1; j < taladros.length; j++) {
        var b = taladros[j];
        if (!a.manual && !b.manual) continue;
        if (Math.hypot(a.x - b.x, a.y - b.y) < radio(a) + radio(b) + 0.05) pares.push([a, b]);
      }
    });
    return pares;
  }
  /* punto de la sección más alejado de cualquier taladro: ahí la roca queda sin romper */
  function mayorHueco(taladros, geom, dentro) {
    var peor = { d: 0, x: 0, y: 0 };
    for (var y = 0.1; y < geom.H; y += 0.1)
      for (var x = -geom.W / 2; x <= geom.W / 2; x += 0.1) {
        if (!dentro(x, y)) continue;
        var d = taladros.reduce(function (m, h) {
          return Math.min(m, Math.hypot(h.x - x, h.y - y));
        }, Infinity);
        if (d > peor.d) peor = { d: d, x: x, y: y };
      }
    return peor;
  }

  var API = {
    TIPOS: TIPOS,
    TOLERANCIA: TOLERANCIA,
    hay: hay,
    cuenta: cuenta,
    masCercano: masCercano,
    aplicar: aplicar,
    agregar: agregar,
    quitar: quitar,
    mover: mover,
    sinCorte: sinCorte,
    seTocan: seTocan,
    mayorHueco: mayorHueco
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else {
    root.SVE = root.SVE || {};
    root.SVE.EDI = API;
  }
})(this);
