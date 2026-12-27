/* Structiar · control del plan. Funciones puras: reciben los registros y no guardan nada.
   1) varianza: separa los metros que faltan (o sobran) en dos causas que suman exacto:
        por disparos    = (disparos hechos - disparos que pedía el plan) x avance de referencia
        por rendimiento = suma de (avance real - perforado x eficiencia objetivo)
      avance de referencia = perforado medio x eficiencia objetivo.
   2) semana: revisa si lo programado en 7 días se puede hacer con lo que hay (restricciones, antes de asignar el trabajo). */
(function (root) {
  'use strict';
  function n(v) {
    v = +v;
    return isFinite(v) ? v : 0;
  }
  function mas(f, k) {
    return new Date(Date.parse(f + 'T12:00:00Z') + k * 864e5).toISOString().slice(0, 10);
  }
  /* esp: metros que el plan pedía a hoy; dis: disparos del mes; ef: eficiencia objetivo 0-1; perfRef: perforado medio si aún no hay disparos */
  function varianza(esp, dis, ef, perfRef) {
    if (!(esp > 0) || !(ef > 0)) return null;
    var N = dis.length,
      sp = 0,
      real = 0;
    /* sin longitud perforada, el disparo cuenta como de rendimiento normal: no se le achaca una pérdida que no se midió */
    dis.forEach(function (d) {
      var a = n(d.avance);
      real += a;
      sp += n(d.perf) > 0 ? n(d.perf) : a / ef;
    });
    var P = N && sp > 0 ? sp / N : n(perfRef);
    if (!(P > 0)) return null;
    var A0 = P * ef,
      N0 = esp / A0;
    return {
      dif: real - esp,
      porDisparos: (N - N0) * A0,
      porRend: real - sp * ef,
      n: N,
      nPlan: N0,
      ef: sp > 0 ? real / sp : null,
      ref: A0
    };
  }
  /* o: {hoy, td, plan:[{frente,fecha,n}], equipos:[{id,nombre,frente,estado,perf,dias}], focos:{frente:true}, bloqueos:[{frente,txt}],
       saldo (kg o null), kg:{frente:kg por disparo}, opera(f)->bool} ; dias = días hasta el mantenimiento */
  function semana(o) {
    var hoy = o.hoy,
      fin = mas(hoy, 6),
      D = {},
      R = [],
      mal = {};
    var L = (o.plan || []).filter(function (p) {
      return p.fecha >= hoy && p.fecha <= fin && n(p.n) > 0 && p.frente;
    });
    L.forEach(function (p) {
      D[p.fecha] = (D[p.fecha] || 0) + n(p.n);
    });
    function clave(p) {
      return p.frente + '|' + p.fecha;
    }
    function toca(tipo, niv, sel, x) {
      var S = L.filter(sel);
      if (!S.length) return;
      S.forEach(function (p) {
        mal[clave(p)] = 1;
      });
      R.push(
        Object.assign(
          {
            tipo: tipo,
            niv: niv,
            fecha: S.map(function (p) {
              return p.fecha;
            }).sort()[0],
            nd: S.length
          },
          x
        )
      );
    }
    var fr = {};
    L.forEach(function (p) {
      fr[p.frente] = 1;
    });
    Object.keys(fr).forEach(function (f) {
      function s(p) {
        return p.frente === f;
      }
      (o.bloqueos || [])
        .filter(function (b) {
          return b.frente === f;
        })
        .forEach(function (b) {
          toca('bloqueo', 'bad', s, { frente: f, txt: b.txt });
        });
      if (o.focos && o.focos[f]) toca('foco', 'bad', s, { frente: f });
    });
    (o.equipos || []).forEach(function (e) {
      if (e.estado === 'rep') {
        if (e.frente && fr[e.frente])
          toca(
            'parado',
            'bad',
            function (p) {
              return p.frente === e.frente;
            },
            { frente: e.frente, equipo: e.nombre }
          );
        return;
      }
      if (e.dias == null || !(e.dias < 7)) return;
      var v = mas(hoy, Math.max(0, Math.floor(e.dias))),
        m = null;
      /* día sugerido: el de menos disparos programados antes de que venza; en empate, el más cercano al vencimiento */
      for (var f = hoy; f <= v; f = mas(f, 1)) if (!m || (D[f] || 0) <= (D[m] || 0)) m = f;
      var S = L.filter(function (p) {
        return p.fecha === v && (!e.frente || p.frente === e.frente);
      });
      if (S.length)
        toca(
          'mant',
          'warn',
          function (p) {
            return S.indexOf(p) >= 0;
          },
          { frente: e.frente || null, equipo: e.nombre, vence: v, vencido: e.dias <= 0, sug: m }
        );
    });
    var np = (o.equipos || []).filter(function (e) {
        return e.perf;
      }).length,
      ok = (o.equipos || []).filter(function (e) {
        return e.perf && e.estado !== 'rep';
      }).length;
    if (np)
      Object.keys(D)
        .sort()
        .forEach(function (f) {
          var c = ok * (o.td || 2);
          if (D[f] > c)
            toca(
              'capacidad',
              'bad',
              function (p) {
                return p.fecha === f;
              },
              { pide: D[f], cap: c }
            );
        });
    if (o.opera)
      Object.keys(D)
        .sort()
        .forEach(function (f) {
          if (!o.opera(f))
            toca(
              'libre',
              'warn',
              function (p) {
                return p.fecha === f;
              },
              {}
            );
        });
    var kg = 0,
      falta = null;
    L.slice()
      .sort(function (a, b) {
        return a.fecha < b.fecha ? -1 : 1;
      })
      .forEach(function (p) {
        var k = n((o.kg || {})[p.frente]);
        kg += k * n(p.n);
        if (falta == null && o.saldo != null && k > 0 && kg > o.saldo + 1e-9) falta = p.fecha;
      });
    if (falta != null)
      toca(
        'explosivo',
        'bad',
        function (p) {
          return p.fecha >= falta && n((o.kg || {})[p.frente]) > 0;
        },
        { kg: kg, saldo: o.saldo, faltan: kg - o.saldo }
      );
    R.sort(function (a, b) {
      return (
        (a.niv === 'bad' ? 0 : 1) - (b.niv === 'bad' ? 0 : 1) || (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0)
      );
    });
    var u = {};
    L.forEach(function (p) {
      u[clave(p)] = 1;
    });
    var T = Object.keys(u).length;
    return { total: T, listos: T - Object.keys(mal).length, kg: kg, res: R };
  }
  /* cambio de meta de un mes ya empezado: se guarda el valor anterior para que el plan original siga visible */
  function cambioMeta(H, mes, de, a, hoy, quien) {
    H = Array.isArray(H) ? H.slice() : [];
    if (!(n(de) > 0) || n(de) === n(a) || mes > hoy.slice(0, 7)) return H;
    H.push({ m: mes, de: n(de), a: n(a), f: hoy, u: quien || null });
    return H.slice(-60);
  }
  function metaOriginal(H, mes) {
    var L = (Array.isArray(H) ? H : []).filter(function (x) {
      return x && x.m === mes;
    });
    return L.length ? { de: n(L[0].de), f: L[L.length - 1].f, n: L.length } : null;
  }
  /* ley de corte de equilibrio (g/t) de oro: la ley que paga justo el costo total por tonelada. costo USD/t, precio USD/oz, rec % */
  var OZ = 31.1034768;
  function leyCorte(costo, precio, rec) {
    costo = n(costo);
    precio = n(precio);
    rec = n(rec);
    return costo > 0 && precio > 0 && rec > 0 && rec <= 100 ? (costo * OZ) / ((precio * rec) / 100) : null;
  }
  /* ley de corte según el metal. c: {metal, costo USD/t, precio (USD/oz o USD/lb), rec %, pag % pagable neto}. Oro y plata en g/t y USD/oz; cobre, zinc y plomo en % y USD/lb. */
  var METAL = { au: ['Oro', 'g/t'], ag: ['Plata', 'g/t'], cu: ['Cobre', '%'], zn: ['Zinc', '%'], pb: ['Plomo', '%'] };
  function metalDe(k) {
    return Object.prototype.hasOwnProperty.call(METAL, k) ? k : 'au';
  }
  var LB1 = 22.0462262; /* libras en 1 % de una tonelada */
  function corte(c) {
    var p = n(c.pag);
    if (p < 0 || p > 100) return null;
    p = p > 0 ? p / 100 : 1;
    var u = METAL[metalDe(c.metal)][1] === '%' ? n(c.precio) * LB1 : n(c.precio) / OZ,
      r = n(c.rec);
    return n(c.costo) > 0 && u > 0 && r > 0 && r <= 100 ? n(c.costo) / (((u * r) / 100) * p) : null;
  }
  /* metros que se ganarían de aquí a fin de mes. disp: disparos que quedan al ritmo actual; sem: semanas que quedan */
  function ysi(v, disp, sem) {
    if (!v || !v.n || !(v.ef > 0)) return null;
    var a = (v.dif + v.nPlan * v.ref) / v.n;
    return { rend: Math.max(0, v.ref - a) * Math.max(0, disp), disparo: a * Math.max(0, sem) };
  }
  root.PLANC = {
    METAL: METAL,
    metalDe: metalDe,
    corte: corte,
    leyCorte: leyCorte,
    ysi: ysi,
    varianza: varianza,
    semana: semana,
    cambioMeta: cambioMeta,
    metaOriginal: metaOriginal
  };
})(typeof window !== 'undefined' ? window : globalThis);
