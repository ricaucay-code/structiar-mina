/* Structiar Per&Vol · boca y fondo de cada taladro en coordenadas de la mina, y su archivo CSV.
   Ejes locales (m), con el origen en el piso, sobre el eje de la labor:
     frente  x a la derecha mirando el avance, y perpendicular al piso, z hacia adelante (el frente está en z = 0)
     tajo    x hacia donde sube la veta, y vertical, z a lo largo del tajo desde la cara libre
   Inclinaciones: positivas hacia arriba. Azimut: desde el norte, en sentido horario. */
(function (root) {
  'use strict';
  var PI = Math.PI;
  function rad(g) {
    return (g * PI) / 180;
  }
  function numero(v) {
    return v === null || v === undefined || v === '' ? NaN : +v;
  }

  /* ---------- fondo de los barrenos de un frente ---------- */
  /* dirección de (x, y) hacia el perfil; en una esquina, que está a la misma distancia de dos lados, abre hacia ambos */
  function haciaPerfil(P, x, y) {
    var lados = [];
    for (var i = 1; i < P.length; i++) {
      var a = P[i - 1],
        ux = P[i][0] - a[0],
        uy = P[i][1] - a[1],
        t = ((x - a[0]) * ux + (y - a[1]) * uy) / (ux * ux + uy * uy || 1);
      t = Math.max(0, Math.min(1, t));
      var dx = a[0] + ux * t - x,
        dy = a[1] + uy * t - y,
        d = Math.hypot(dx, dy);
      if (d > 1e-6) lados.push({ d: d, x: dx / d, y: dy / d });
    }
    lados.sort(function (p, q) {
      return p.d - q.d;
    });
    var n = lados[0],
      otro = lados.filter(function (q) {
        return q.d - n.d < 1e-6 && q.x * n.x + q.y * n.y < 0.5;
      })[0];
    return otro ? [n.x + otro.x, n.y + otro.y] : [n.x, n.y];
  }
  function haciaAfuera(R, perfil, h) {
    if (h.t !== 'zapatera') return haciaPerfil(perfil, h.x, h.y);
    /* las zapateras de las esquinas abren también hacia el hastial */
    return [Math.abs(h.x) > R.d.geom.W / 2 - 0.25 ? Math.sign(h.x) : 0, -1];
  }
  function fondoFrente(R, perfil, h) {
    var L = +R.d.geom.L,
      cuna = R.corte && R.corte.cuna;
    /* cuña: cada par converge hacia el eje del corte con su ángulo y su propia profundidad */
    if (h.inc && cuna) {
      var v = cuna.vs[h.sec - 1];
      return [h.x + Math.sign(R.cx - h.x) * v.L * Math.tan(rad(v.ang)), h.y, v.L];
    }
    if (h.t !== 'contorno' && h.t !== 'zapatera') return [h.x, h.y, L];
    var n = haciaAfuera(R, perfil, h),
      realce = R.dano.realce;
    return [h.x + n[0] * realce, h.y + n[1] * realce, L];
  }
  function frente(R) {
    var perfil = root.SVE.perfilPts(R.d.geom, 72);
    return R.holes.map(function (h) {
      return {
        anillo: '',
        id: h.id,
        tipo: h.t,
        d: h.t === 'alivio' ? +R.d.corte.dAliv : +R.d.malla.d,
        boca: [h.x, h.y, 0],
        fondo: fondoFrente(R, perfil, h),
        kg: h.kg || 0,
        ms: h.ms == null ? '' : h.ms
      };
    });
  }

  /* ---------- todos los anillos del tajo ---------- */
  function tajo(R) {
    var d = R.d,
      anillos = R.anillos,
      T = [];
    if (!anillos) {
      anillos = [];
      for (var i = 0; i < R.nAn; i++)
        anillos.push({ n: i + 1, x: Math.max(0, +d.disparo.slot || 0) + d.perf.B * (i + 0.5), holes: R.A.holes });
      anillos = anillos.filter(function (a) {
        return a.x <= d.bloque.largo;
      });
    }
    anillos.forEach(function (a) {
      a.holes.forEach(function (h) {
        T.push({
          anillo: 'A' + a.n,
          id: h.id,
          tipo: 'produccion',
          d: +d.perf.d,
          boca: [h.x0, h.y0, a.x],
          fondo: [h.x1, h.y1, a.x],
          kg: h.kg || 0,
          ms: ''
        });
      });
    });
    return T;
  }
  function esTajo(R) {
    return R.d.tipo === 'larga';
  }
  function taladros(R) {
    return esTajo(R) ? tajo(R) : frente(R);
  }

  /* ---------- de la labor a la mina ---------- */
  /* loc: {e, n, z, sentido}. Devuelve los ejes en este, norte y cota, o null si falta alguna coordenada */
  function ejes(R) {
    var loc = R.d.loc || {},
      o = [numero(loc.e), numero(loc.n), numero(loc.z)];
    if (!o.every(isFinite)) return null;
    if (esTajo(R)) {
      /* la veta buza a la derecha del rumbo: sube hacia la izquierda */
      var r = rad(+R.d.rumbo || 0),
        s = loc.sentido === 'contra' ? -1 : 1;
      return { o: o, x: [-Math.cos(r), Math.sin(r), 0], y: [0, 0, 1], z: [s * Math.sin(r), s * Math.cos(r), 0] };
    }
    var a = rad(+R.d.geom.rumbo || 0),
      p = Math.atan((+R.d.geom.grad || 0) / 100),
      cp = Math.cos(p),
      sp = Math.sin(p);
    return {
      o: o,
      x: [Math.cos(a), -Math.sin(a), 0],
      y: [-Math.sin(a) * sp, -Math.cos(a) * sp, cp],
      z: [Math.sin(a) * cp, Math.cos(a) * cp, sp]
    };
  }
  function aMina(E, p) {
    return [0, 1, 2].map(function (i) {
      return E.o[i] + E.x[i] * p[0] + E.y[i] * p[1] + E.z[i] * p[2];
    });
  }
  function aLabor(E, q) {
    return [E.x, E.y, E.z].map(function (u) {
      return u[0] * (q[0] - E.o[0]) + u[1] * (q[1] - E.o[1]) + u[2] * (q[2] - E.o[2]);
    });
  }
  function largo(a, b) {
    return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  }
  /* azimut e inclinación del taladro entre dos puntos de la mina */
  function rumbo(a, b) {
    var de = b[0] - a[0],
      dn = b[1] - a[1],
      h = Math.hypot(de, dn);
    return {
      az: h < 1e-9 ? 0 : ((Math.atan2(de, dn) * 180) / PI + 360) % 360,
      inc: (Math.atan2(b[2] - a[2], h) * 180) / PI
    };
  }

  /* ---------- archivo ---------- */
  var COLS = ['anillo', 'taladro', 'tipo', 'diametro_mm', 'longitud_m', 'kg', 'salida_ms'],
    LOCALES = ['boca_x', 'boca_y', 'boca_z', 'fondo_x', 'fondo_y', 'fondo_z'],
    DE_MINA = ['boca_este', 'boca_norte', 'boca_cota', 'fondo_este', 'fondo_norte', 'fondo_cota'],
    ANGULOS = ['azimut_grados', 'inclinacion_grados'];
  function fijo(v, n) {
    var t = v.toFixed(n);
    return +t === 0 ? (0).toFixed(n) : t;
  }
  /* excel: separa con punto y coma y usa coma decimal; si no, coma y punto, como lo piden otros programas */
  function csv(R, excel) {
    var E = ejes(R),
      filas = [COLS.concat(LOCALES, E ? DE_MINA.concat(ANGULOS) : [])];
    taladros(R).forEach(function (t) {
      var f = [t.anillo, t.id, t.tipo, String(t.d), fijo(largo(t.boca, t.fondo), 3), fijo(t.kg, 2), String(t.ms)],
        puntos = t.boca.concat(t.fondo);
      if (E) puntos = puntos.concat(aMina(E, t.boca), aMina(E, t.fondo));
      f = f.concat(
        puntos.map(function (v) {
          return fijo(v, 3);
        })
      );
      if (E) {
        var r = rumbo(aMina(E, t.boca), aMina(E, t.fondo)),
          az = fijo(r.az, 2);
        f.push(az === '360.00' ? '0.00' : az, fijo(r.inc, 2));
      }
      filas.push(
        excel
          ? f.map(function (c, i) {
              return i > 2 ? c.replace('.', ',') : c;
            })
          : f
      );
    });
    return filas
      .map(function (f) {
        return f.join(excel ? ';' : ',');
      })
      .join('\r\n');
  }
  function lee(texto) {
    var L = String(texto)
        .replace(/^\ufeff/, '')
        .split(/\r?\n/)
        .filter(Boolean),
      sep = L[0].indexOf(';') >= 0 ? ';' : ',',
      cab = L[0].split(sep);
    return L.slice(1).map(function (l) {
      var c = l.split(sep),
        o = {};
      cab.forEach(function (k, i) {
        o[k] = i < 3 ? c[i] : numero(sep === ';' ? c[i].replace(',', '.') : c[i]);
      });
      return o;
    });
  }
  /* vuelve a leer el archivo y lo compara con el diseño, también a partir de las coordenadas de mina.
     Devuelve la mayor diferencia en metros (Infinity si falta o sobra un taladro) */
  function diferencia(texto, R) {
    var T = taladros(R),
      F = lee(texto),
      E = ejes(R),
      peor = 0;
    if (F.length !== T.length) return Infinity;
    function punto(f, K, desde) {
      return K.slice(desde, desde + 3).map(function (k) {
        return f[k];
      });
    }
    T.forEach(function (t, i) {
      var f = F[i];
      if (f.taladro !== t.id || f.anillo !== t.anillo) peor = Infinity;
      peor = Math.max(peor, largo(punto(f, LOCALES, 0), t.boca), largo(punto(f, LOCALES, 3), t.fondo));
      if (!E) return;
      peor = Math.max(
        peor,
        largo(aLabor(E, punto(f, DE_MINA, 0)), t.boca),
        largo(aLabor(E, punto(f, DE_MINA, 3)), t.fondo)
      );
    });
    return isNaN(peor) ? Infinity : peor;
  }
  root.SVE.TAL = {
    taladros: taladros,
    ejes: ejes,
    aMina: aMina,
    csv: csv,
    lee: lee,
    diferencia: diferencia,
    /* el archivo redondea cada coordenada al milímetro */
    TOLERANCIA: 0.001
  };
})(typeof window !== 'undefined' ? window : globalThis);
