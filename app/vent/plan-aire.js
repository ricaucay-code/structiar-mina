/* Structiar · plan de ventilación a partir de un diseño. Sin interfaz.
   ventilar() reparte el aire por niveles: toma lo que trabaja en un mes del programa, prueba varias disposiciones y
   resuelve la red completa en cada una. El concepto de partida es el de las minas con rampa: el aire limpio entra por las
   rampas de acceso, recorre los niveles en trabajo y sale viciado por una chimenea a superficie con el ventilador arriba.
   Si ya hay chimeneas que salen a superficie, el retorno va por ellas. Solo se proponen más chimeneas cuando con eso no
   se cumple. Reutiliza las dibujadas; las que faltan salen marcadas como propuestas. */
(function (root) {
  'use strict';
  var E = root.VENT;
  var FLOTA = {
    grande: { cap: 1500, car: ['Cargador 14 t', 350], cam: ['Camión 40 t', 520], tc: 40, jum: ['Jumbo', 160] },
    mediana: { cap: 800, car: ['Cargador 7 t', 210], cam: ['Camión 20 t', 320], tc: 20, jum: ['Jumbo', 110] },
    pequena: { cap: 300, car: ['Cargador 3 t', 120], cam: ['Camión 10 t', 180], tc: 10, jum: ['Jumbo', 75] }
  };
  function indice(l) {
    var o = {};
    l.forEach(function (x) {
      o[x.id] = x;
    });
    return o;
  }
  function esCh(b) {
    return b.tipo === 'chimenea' || b.forma === 'circ';
  }
  function red1(x, k) {
    k = Math.pow(10, k || 0);
    return Math.round(x * k) / k;
  }
  function plano(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  function largo(b, N) {
    if (+b.L > 0) return +b.L;
    var p = N[b.a],
      q = N[b.b];
    return p && q ? Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) : 0;
  }
  function percentil(v, u) {
    v = v.slice().sort(function (a, b) {
      return a - b;
    });
    return v.length ? v[Math.min(v.length - 1, Math.max(0, Math.round(u * (v.length - 1))))] : 0;
  }
  function areaC(D) {
    return (Math.PI * D * D) / 4;
  }
  /* diámetro para una velocidad de unos 12 m/s, en pasos de 0,3 m */
  function diam(q) {
    return red1(Math.min(6, Math.max(1.5, Math.ceil(Math.sqrt((4 * q) / (Math.PI * 12)) / 0.3 - 0.05) * 0.3)), 1);
  }

  /* ---------- qué trabaja en el mes ----------
     tajos en extracción con su cargador y su parte de los camiones; frentes con jumbo y limpieza */
  function frentesMes(net, T, plan, mes, o) {
    var F = FLOTA[o.flota] || FLOTA.mediana,
      B = indice(net.ramas),
      IT = indice(T),
      m = plan.meses[mes],
      L = [],
      zc = {},
      ton = m.ton,
      dia = ton / 26,
      /* ciclo medio de camión de 1 h y 16 h efectivas por día */
      cam = Math.ceil(dia / (F.tc * 16)),
      /* tajos que se limpian a la vez: los que hacen falta para el tonelaje, con cap t/día por cargador */
      nt = Math.min(m.tajos.length, m.taj, Math.max(1, Math.ceil(dia / F.cap)));
    function eq(x, k, dm, fu) {
      return { n: (k > 1 ? k + ' × ' : '') + x[0], hp: x[1] * k, dm: dm, fu: fu };
    }
    m.tajos.slice(0, nt).forEach(function (id, i) {
      var t = IT[id],
        r = B[t.r[0]];
      zc[t.zona] = (zc[t.zona] || 0) + Math.floor(cam / nt) + (i < cam % nt ? 1 : 0);
      L.push({
        n: 'Tajo ' + t.n,
        zona: t.zona,
        en: t.r,
        w: r.w,
        h: r.h,
        pers: 3,
        exp: 'emul',
        eq: [eq(F.car, 1, 85, 75)],
        tajo: t.id
      });
    });
    /* los camiones no entran al tajo: trabajan en el aire de paso, mitad cargando en el acceso del nivel y mitad en la
       rampa. Los dos grupos cuentan en el aire del nivel, que es el que baja o sube por esa rampa */
    var enR = {};
    net.ramas.forEach(function (b) {
      if (b.tipo === 'rampa')
        [b.a, b.b].forEach(function (k) {
          (enR[k] = enR[k] || []).push(b);
        });
    });
    Object.keys(zc).forEach(function (z) {
      if (!zc[z]) return;
      var t = L.filter(function (l) {
          return l.zona === z;
        })[0],
        /* acceso del nivel: el tramo que toca la rampa */
        ac = net.ramas.filter(function (b) {
          return b.zona === z && !esCh(b) && b.tipo !== 'rampa' && !b.col && (enR[b.a] || enR[b.b]);
        })[0],
        ra = ac && (enR[ac.a] || enR[ac.b])[0],
        k = ra ? Math.ceil(zc[z] / 2) : zc[z];
      function grupo(n, en, q) {
        if (q)
          L.push({
            n: n,
            zona: z,
            en: en,
            w: B[en[0]].w,
            h: B[en[0]].h,
            pers: q,
            exp: 'no',
            paso: true,
            eq: [eq(F.cam, q, 85, 60)]
          });
      }
      grupo('Carga ' + z, ac ? [ac.id] : t.en, k);
      if (ra) grupo('Acarreo por rampa, ' + z, [ra.id], zc[z] - k);
    });
    var usa = {},
      frs = 0;
    /* los tramos seguidos de una misma rampa o crucero son un solo frente que avanza */
    var gr = [];
    m.ramas
      .map(function (id) {
        return B[id];
      })
      .filter(function (b) {
        return b && !esCh(b);
      })
      .forEach(function (b) {
        var g = { t: b.tipo, r: [b], k: {} };
        g.k[b.a] = g.k[b.b] = 1;
        if (b.tipo === 'rampa' || b.tipo === 'crucero')
          gr = gr.filter(function (x) {
            if (x.t !== b.tipo || !(x.k[b.a] || x.k[b.b])) return true;
            g.r = x.r.concat(g.r);
            Object.assign(g.k, x.k);
            return false;
          });
        gr.push(g);
      });
    gr.map(function (g) {
      g.L = g.r.reduce(function (s, b) {
        return s + (+b.L || 0);
      }, 0);
      return g;
    })
      .sort(function (a, b) {
        return b.L - a.L;
      })
      .forEach(function (g) {
        var b = g.r[0];
        if (frs >= Math.min(m.fr, o.maxFr || 12)) return;
        var k = b.zona || b.n;
        /* dos frentes por nivel como mucho: el mismo jumbo los atiende en secuencia */
        if ((usa[k] = (usa[k] || 0) + 1) > 2) return;
        frs++;
        L.push({
          n: 'Frente ' + b.n,
          zona: b.zona || '',
          en: g.r.map(function (x) {
            return x.id;
          }),
          w: b.w,
          h: b.h,
          pers: 4,
          exp: 'emul',
          eq: [eq(F.jum, 1, 85, 15), eq(F.car, 1, 85, 50)]
        });
      });
    return L;
  }
  /* mes con más potencia trabajando: para ese se dimensiona */
  function mesPico(net, T, plan, o) {
    var mejor = 0,
      v = -1;
    plan.meses.forEach(function (m, i) {
      var F = FLOTA[o.flota] || FLOTA.mediana,
        p =
          Math.min(m.taj, Math.ceil(m.ton / 26 / F.cap)) * F.car[1] * 0.75 +
          (m.ton / 26 / (F.tc * 16)) * F.cam[1] * 0.6 +
          Math.min(m.fr, 12) * F.car[1] * 0.5;
      if (p > v * 1.001) {
        v = p;
        mejor = i;
      }
    });
    return mejor;
  }

  /* ---------- red para el análisis: niveles, chimeneas y bocas ---------- */
  function leeRed(net) {
    var N = indice(net.nodos),
      z = {};
    net.ramas.forEach(function (b) {
      if (esCh(b) || !b.zona) return;
      var q = (z[b.zona] = z[b.zona] || { n: b.zona, m: 0, s: 0, nodos: {}, gal: {} }),
        l = largo(b, N);
      q.m += l;
      q.s += (l * (+N[b.a].z + +N[b.b].z)) / 2;
      [b.a, b.b].forEach(function (k) {
        q.nodos[k] = 1;
        if (b.tipo !== 'crucero' && b.tipo !== 'slot' && b.tipo !== 'nicho') q.gal[k] = 1;
      });
    });
    /* solo cuentan los nudos a los que se llega por galería o rampa desde una boca */
    var en = {},
      ok = {},
      cola = net.nodos
        .filter(function (k) {
          return k.sup;
        })
        .map(function (k) {
          return k.id;
        });
    net.ramas.forEach(function (b) {
      if (esCh(b)) return;
      (en[b.a] = en[b.a] || []).push(b.b);
      (en[b.b] = en[b.b] || []).push(b.a);
    });
    cola.forEach(function (k) {
      ok[k] = 1;
    });
    while (cola.length)
      (en[cola.pop()] || []).forEach(function (k) {
        if (ok[k]) return;
        ok[k] = 1;
        cola.push(k);
      });
    var Z = Object.keys(z)
      .map(function (k) {
        var q = z[k];
        q.z = q.s / q.m;
        q.lista = Object.keys(Object.keys(q.gal).length ? q.gal : q.nodos)
          .filter(function (i) {
            return ok[i];
          })
          .map(function (i) {
            return N[i];
          });
        return q;
      })
      .filter(function (q) {
        return q.m >= 60 && q.lista.length;
      })
      .sort(function (a, b) {
        return a.z - b.z;
      });
    return { N: N, Z: Z, ok: ok };
  }
  /* a qué nivel corresponde una labor sin nivel (una rampa): el que tenga más cerca en cota */
  function nivelDe(R, b) {
    var z = (+R.N[b.a].z + +R.N[b.b].z) / 2,
      m = null;
    R.Z.forEach(function (q) {
      if (!m || Math.abs(q.z - z) < Math.abs(m.z - z)) m = q;
    });
    return m;
  }

  /* posiciones posibles de los ejes de chimeneas, a lo largo del rumbo de la mina */
  function ejesPosibles(net, R, act) {
    var P = [],
      cx = 0,
      cy = 0,
      n = 0;
    R.Z.forEach(function (q) {
      if (!act[q.n]) return;
      q.lista.forEach(function (k) {
        P.push(k);
        cx += k.x;
        cy += k.y;
        n++;
      });
    });
    cx /= n || 1;
    cy /= n || 1;
    var a = 0,
      b = 0,
      c = 0;
    P.forEach(function (k) {
      a += (k.x - cx) * (k.x - cx);
      b += (k.x - cx) * (k.y - cy);
      c += (k.y - cy) * (k.y - cy);
    });
    var t = 0.5 * Math.atan2(2 * b, a - c),
      ux = Math.cos(t),
      uy = Math.sin(t),
      s = P.map(function (k) {
        return (k.x - cx) * ux + (k.y - cy) * uy;
      }),
      CH = net.ramas.filter(esCh).map(function (r) {
        return { x: (R.N[r.a].x + R.N[r.b].x) / 2, y: (R.N[r.a].y + R.N[r.b].y) / 2, L: largo(r, R.N) };
      });
    /* cada chimenea dibujada atrae solo a la posición que le queda más cerca: ingreso y retorno no caen en el mismo sitio */
    var US = [0.03, 0.27, 0.5, 0.73, 0.97],
      ext = percentil(s, 1) - percentil(s, 0);
    function suya(d, v) {
      return US.every(function (u) {
        return Math.abs(percentil(s, u) - d) >= Math.abs(v - d) - 1e-9;
      });
    }
    function en(u) {
      var v = percentil(s, u),
        q = P.filter(function (k, i) {
          return Math.abs(s[i] - v) < 25;
        }),
        w = percentil(
          q.map(function (k) {
            return -(k.x - cx) * uy + (k.y - cy) * ux;
          }),
          0.5
        ),
        p = { x: cx + v * ux - w * uy, y: cy + v * uy + w * ux },
        m = null,
        dm = 0;
      /* si hay chimeneas dibujadas cerca, el eje pasa por donde se acumulan más metros */
      CH.forEach(function (h) {
        var d = (h.x - cx) * ux + (h.y - cy) * uy;
        if (Math.abs(d - v) > 0.18 * ext || !suya(d, v)) return;
        var l = CH.reduce(function (x, i) {
          return x + (plano(h, i) < 40 ? i.L : 0);
        }, 0);
        if (l > dm) {
          dm = l;
          m = h;
        }
      });
      return m ? { x: m.x, y: m.y } : p;
    }
    /* chimeneas que ya salen a superficie: una por cada grupo a menos de 40 m */
    var sup = [];
    net.ramas.filter(esCh).forEach(function (r) {
      var p = R.N[r.a],
        w = R.N[r.b],
        t = p.z >= w.z ? p : w,
        l = t === p ? w : p;
      if (!t.sup || r.cerr) return;
      if (
        sup.some(function (h) {
          return plano(h, l) < 40;
        })
      )
        return;
      sup.push({ x: l.x, y: l.y, d: +r.w || 3 });
    });
    /* tan apartadas como se pueda de las que ya existen */
    function lejosDe(L) {
      return [en(0.03), en(0.97), en(0.5)].sort(function (p, w) {
        function m(k) {
          return Math.min.apply(
            null,
            L.map(function (h) {
              return plano(h, k);
            })
          );
        }
        return m(w) - m(p);
      })[0];
    }
    return {
      sup: sup.slice(0, 3),
      lejos: sup.length ? lejosDe(sup) : null,
      a: en(0.03),
      a2: en(0.27),
      c: en(0.5),
      b2: en(0.73),
      b: en(0.97),
      largo: percentil(s, 1) - percentil(s, 0)
    };
  }

  /* ---------- levantar una columna de chimeneas ----------
     De abajo arriba por los niveles indicados y hasta superficie. En cada nivel queda un tramo de conexión aparte,
     que es donde va el regulador o la puerta. */
  function columna(W, R, eje, niveles, zSup, tipo, num) {
    var C = { tipo: tipo, num: num, tramos: [], con: {}, pasos: [], pie: {} },
      ref = { x: eje.x, y: eje.y },
      prev = null,
      nom = tipo === 'ret' ? 'retorno' : 'ingreso';
    function nodoN(x, y, z, n, sup) {
      var k = { id: 'v' + ++W.id, n: n, x: red1(x, 1), y: red1(y, 1), z: red1(z, 1), sup: !!sup };
      W.nodos.push(k);
      R.N[k.id] = k;
      return k;
    }
    function ramaN(o) {
      var b = Object.assign({ id: 'w' + ++W.id, forma: 'arco', w: 4, h: 4, sup: 'tip', prop: true }, o);
      if (!b.L) b.L = red1(Math.max(1, Math.hypot(plano(R.N[b.a], R.N[b.b]), R.N[b.a].z - R.N[b.b].z)), 1);
      W.ramas.push(b);
      return b;
    }
    function cercano(q, p, lim) {
      var m = null;
      q.lista.forEach(function (k) {
        var d = plano(k, p);
        if (d <= lim && (!m || d < m[0])) m = [d, k];
      });
      return m;
    }
    /* une el nudo de la columna con el nivel; si la chimenea dibujada nace en el propio nivel, basta un tramo corto */
    function conecta(q, k, en, lim) {
      if (C.con[q.n]) return;
      var c = en && R.ok[en.id] ? [0, en] : cercano(q, k, lim || 180);
      if (!c) return;
      C.con[q.n] = ramaN({
        n: (tipo === 'ret' ? 'Retorno ' : 'Ingreso ') + num + ' · ' + q.n,
        a: tipo === 'ret' ? c[1].id : k.id,
        b: tipo === 'ret' ? k.id : c[1].id,
        L: Math.max(5, red1(c[0], 1)),
        tipo: 'acceso',
        zona: q.n,
        w: W.sec[0],
        h: W.sec[1],
        prop: c[0] > 12,
        col: tipo
      });
    }
    niveles.forEach(function (q, i) {
      var sig = niveles[i + 1],
        zf = sig ? sig.z : zSup,
        ch = null;
      /* chimenea dibujada que sale de este nivel hacia arriba, cerca del eje */
      W.ramas.forEach(function (b) {
        if (!esCh(b) || b.uso || b.prop) return;
        var p = R.N[b.a],
          s = R.N[b.b],
          lo = p.z <= s.z ? p : s,
          hi = p.z <= s.z ? s : p;
        if (Math.abs(lo.z - q.z) > 8 || hi.z - lo.z < 5 || (sig && Math.abs(hi.z - sig.z) > 8)) return;
        var d = plano(lo, ref);
        if (d <= 90 && (!ch || d < ch.d)) ch = { d: d, b: b, lo: lo, hi: hi };
      });
      if (!ch && !prev) {
        var c = cercano(q, ref, 1e9);
        /* la columna arranca junto al nivel más bajo, a un lado de la galería */
        ref = { x: c[1].x + (eje.x > c[1].x ? 1 : -1) * Math.min(12, c[0]), y: c[1].y };
      }
      var pi = ch ? ch.lo : ref,
        k;
      if (prev && plano(prev, pi) <= 6) k = prev;
      else {
        k = nodoN(pi.x, pi.y, ch ? ch.lo.z : prev ? prev.z : q.z, 'Pie ' + nom + ' ' + num + ' ' + Math.round(q.z));
        if (prev) {
          /* el tramo de abajo termina en otro punto del nivel: paso independiente entre los dos */
          C.pasos.push(
            ramaN({
              n: 'Paso de ' + nom + ' ' + num + ' · ' + q.n,
              a: prev.id,
              b: k.id,
              tipo: 'acceso',
              zona: q.n,
              w: W.sec[0],
              h: W.sec[1],
              col: tipo
            })
          );
        }
      }
      C.pie[q.n] = k;
      conecta(q, k, ch ? ch.lo : prev && prev.en);
      var t, b;
      if (ch) {
        b = ch.b;
        b.uso = tipo;
        t = ch.hi.sup
          ? nodoN(ch.hi.x, ch.hi.y, ch.hi.z, (tipo === 'ret' ? 'Salida de aire ' : 'Entrada de aire ') + num, true)
          : nodoN(ch.hi.x, ch.hi.y, ch.hi.z, 'Cabeza ' + nom + ' ' + num + ' ' + Math.round(ch.hi.z));
        t.en = ch.hi;
        b.a = k.id;
        b.b = t.id;
        b.n = 'Chimenea de ' + nom + ' ' + num + ' · ' + q.n;
        b.col = tipo;
        if (!sig && !t.sup && zSup - t.z > 5) {
          /* la dibujada no llega a superficie */
          C.tramos.push({ b: b, z: q.n });
          k = t;
          b = null;
        } else ref = t;
      }
      if (!b) {
        t = sig
          ? nodoN(k.x, k.y, zf, 'Cabeza ' + nom + ' ' + num + ' ' + Math.round(zf))
          : nodoN(k.x, k.y, zf, (tipo === 'ret' ? 'Salida de aire ' : 'Entrada de aire ') + num, true);
        b = ramaN({
          n: 'Chimenea de ' + nom + ' ' + num + ' · ' + (sig ? q.n : 'a superficie'),
          a: k.id,
          b: t.id,
          forma: 'circ',
          w: 3,
          h: 3,
          sup: 'rb',
          tipo: 'chimenea',
          X: 0.5,
          col: tipo
        });
        ref = t;
      }
      C.tramos.push({ b: b, z: q.n });
      prev = t;
    });
    C.tope = C.tramos[C.tramos.length - 1].b;
    C.lejos = function (q) {
      var c = cercano(q, C.pie[q.n], 600);
      return c ? c[0] : 1 / 0;
    };
    C.une = function (q) {
      conecta(q, C.pie[q.n], null, 600);
    };
    return C;
  }

  /* ---------- una alternativa completa ---------- */
  function prueba(net, F, q, alt, o) {
    var W = {
        nodos: net.nodos.map(function (k) {
          return Object.assign({}, k);
        }),
        ramas: net.ramas.map(function (b) {
          b = Object.assign({}, b);
          delete b.fan;
          if (b.autoRx) {
            delete b.Rx;
            delete b.autoRx;
          }
          return b;
        }),
        id: 0,
        sec: o.sec
      },
      R = leeRed(W),
      nivs = R.Z.filter(function (z) {
        return z.m >= 150 || q[z.n];
      }),
      bocas = W.nodos.filter(function (k) {
        return k.sup;
      }),
      /* cota de superficie sobre un punto: la de la boca más cercana en planta */
      zSup = function (e) {
        var b = bocas.slice().sort(function (p, w) {
          return plano(p, e) - plano(w, e);
        })[0];
        return Math.max(b ? +b.z : 0, R.Z[R.Z.length - 1].z + 20);
      },
      ret = alt.ret.map(function (e, i) {
        return columna(W, R, e, nivs, zSup(e), 'ret', i + 1);
      }),
      ing = alt.ing.map(function (e, i) {
        return columna(W, R, e, nivs, zSup(e), 'ing', i + 1);
      }),
      Q = 0,
      tap = 0;
    Object.keys(q).forEach(function (z) {
      Q += q[z];
    });
    /* chimeneas dibujadas que no entran en ningún eje: se tapan para que el aire no se salte los niveles */
    W.ramas.forEach(function (b) {
      if (esCh(b) && !b.prop && !b.uso) {
        b.cerr = true;
        b.tapa = true;
        tap++;
      }
    });
    /* un nivel corto puede quedar lejos de todos los ejes: se une con una galería al que tenga más cerca */
    nivs.forEach(function (z) {
      if (
        !q[z.n] ||
        ret.some(function (k) {
          return k.con[z.n];
        })
      )
        return;
      ret
        .slice()
        .sort(function (a, b) {
          return a.lejos(z) - b.lejos(z);
        })[0]
        .une(z);
    });
    /* caudal de retorno por nivel y eje: fijo donde trabaja gente, puerta cerrada donde no */
    var fijos = [];
    nivs.forEach(function (z) {
      var c = ret.filter(function (k) {
        return k.con[z.n];
      });
      c.forEach(function (k) {
        var b = k.con[z.n];
        if (q[z.n]) {
          b.fan = { tipo: 'fijo', q: q[z.n] / c.length };
          fijos.push({ b: b, k: k, q: q[z.n] / c.length, z: z.n });
        } else b.cerr = true;
      });
      ing.forEach(function (k) {
        if (k.con[z.n] && !q[z.n]) k.con[z.n].cerr = true;
      });
    });
    var falta = Object.keys(q).filter(function (z) {
      return !fijos.some(function (f) {
        return f.z === z;
      });
    });
    if (falta.length || !fijos.length) return { ok: false, err: 'Sin retorno en ' + falta.join(', ') };
    /* diámetros: el retorno acumula lo de cada nivel; el ingreso se reparte entre sus ejes */
    var amp = 0,
      nueva = 0,
      vol = 0;
    function mide(b, qq) {
      var D = diam(qq);
      if (b.prop) {
        b.w = b.h = D;
        nueva += b.L;
        vol += b.L * areaC(D);
      } else if (qq / areaC(+b.w || 1) > 15 && D > +b.w) {
        b.antes = +b.w;
        vol += b.L * (areaC(D) - areaC(+b.w));
        b.w = b.h = D;
        amp += +b.L;
      }
    }
    ret.forEach(function (k) {
      var ac = 0;
      k.tramos.forEach(function (t) {
        fijos.forEach(function (f) {
          if (f.k === k && f.z === t.z && !t.ya) ac += f.q;
        });
        fijos.forEach(function (f) {
          if (f.k === k && f.z === t.z) f.z0 = 1;
        });
        k.tramos.forEach(function (s) {
          if (s.z === t.z) s.ya = 1;
        });
        mide(t.b, ac);
      });
      k.q = ac;
    });
    ing.forEach(function (k) {
      k.tramos.forEach(function (t) {
        mide(t.b, (0.85 * Q) / ing.length);
      });
    });
    ret.concat(ing).forEach(function (k) {
      k.pasos.forEach(function (b) {
        nueva += b.L;
        vol += b.L * E.area(b);
      });
      Object.keys(k.con).forEach(function (z) {
        var b = k.con[z];
        if (b.prop) {
          nueva += b.L;
          vol += b.L * E.area(b);
        }
      });
    });
    var op = { msnm: o.msnm, tExt: o.tInt, tInt: o.tInt },
      s = E.resolver(W, op);
    if (!s.ok) return { ok: false, err: s.err[0] };
    /* el nivel que pide más presión manda en su ventilador; en los demás la diferencia la pone un regulador */
    ret.forEach(function (k) {
      var fs = fijos.filter(function (f) {
          return f.k === k;
        }),
        pm = Math.max.apply(
          null,
          fs
            .map(function (f) {
              return s.ramas[f.b.id].fan;
            })
            .concat(50)
        );
      fs.forEach(function (f) {
        var e = pm - s.ramas[f.b.id].fan;
        delete f.b.fan;
        if (e > 2) {
          f.b.Rx = +(e / (f.q * f.q)).toPrecision(4);
          f.b.autoRx = true;
        }
      });
      if (k.q > 0) {
        k.tope.fan = Object.assign({ tipo: 'curva' }, E.curvaDe(k.q, pm));
        k.p = pm;
      }
    });
    var z = E.resolver(W, op);
    if (!z.ok) return { ok: false, err: z.err[0] };
    var mal = fijos.filter(function (f) {
        return Math.abs(z.ramas[f.b.id].q - f.q) > 0.04 * f.q;
      }).length,
      kw = 0,
      dp = 0,
      vr = 0,
      peor = null,
      exc = 0,
      exv = 0,
      pasa = [];
    ret.forEach(function (k) {
      var x = z.ramas[k.tope.id];
      if (!k.tope.fan) return;
      kw += E.energia(x.fan * x.q, { eta: o.eta }).kw;
      dp = Math.max(dp, x.fan);
    });
    /* la galería que solo lleva a la chimenea de retorno es vía de aire viciado: ahí no trabaja gente y se admite hasta
       15 m/s, como en el resto del retorno */
    var via = {},
      gr = {};
    W.ramas.forEach(function (b) {
      if (b.cerr) return;
      (gr[b.a] = gr[b.a] || []).push(b);
      (gr[b.b] = gr[b.b] || []).push(b);
    });
    ret.forEach(function (k) {
      Object.keys(k.con).forEach(function (n) {
        var c = k.con[n],
          p = c.a;
        while (!c.cerr && gr[p].length === 2) {
          c = gr[p][0] === c ? gr[p][1] : gr[p][0];
          if (via[c.id]) break;
          via[c.id] = 1;
          p = c.a === p ? c.b : c.a;
        }
      });
    });
    W.ramas.forEach(function (b) {
      var x = z.ramas[b.id];
      if (!x || esCh(b) || b.col || (via[b.id] && x.v < 900)) return;
      if (x.v > vr) {
        vr = x.v;
        peor = b.n;
      }
      if (x.v > o.vmax) {
        exc += +b.L;
        exv += b.L * (x.v / o.vmax - 1);
        pasa.push({ id: b.id, n: b.n, z: b.zona || '', v: x.v, L: +b.L });
      }
    });
    /* cada labor toma aire del tramo con caudal suficiente más cercano por galería */
    var lab = coloca(W, z, F, o),
      duc = lab.reduce(function (m, l) {
        return Math.max(m, l.L);
      }, 0);
    /* por dónde entra y por dónde sale: caudal de cada punto en superficie */
    var sal = {};
    W.ramas.forEach(function (b) {
      var x = z.ramas[b.id];
      if (!x || b.cerr) return;
      if (R.N[b.a].sup) sal[b.a] = (sal[b.a] || 0) + x.q;
      if (R.N[b.b].sup) sal[b.b] = (sal[b.b] || 0) - x.q;
    });
    return {
      ok: !mal,
      bocas: Object.keys(sal)
        .filter(function (k) {
          return Math.abs(sal[k]) > 0.2;
        })
        .map(function (k) {
          return { id: k, n: R.N[k].n, q: sal[k] };
        })
        .sort(function (p, w) {
          return w.q - p.q;
        }),
      net: { nodos: W.nodos, ramas: W.ramas },
      labores: lab,
      Q: Q,
      kw: kw,
      dp: dp,
      vmax: vr,
      peor: peor,
      excedido: exc,
      exceso: exv,
      pasa: pasa.sort(function (a, b) {
        return b.v - a.v;
      }),
      ducto: duc,
      largos: lab.filter(function (l) {
        return l.L > 500;
      }).length,
      justos: lab.filter(function (l) {
        return l.justo;
      }).length,
      nueva: nueva,
      ampliar: amp,
      vol: vol,
      tapadas: tap,
      reguladores: W.ramas.filter(function (b) {
        return b.autoRx;
      }).length,
      ret: ret.length,
      ing: ing.length
    };
  }
  function coloca(W, z, F, o) {
    var en = {},
      N = indice(W.nodos),
      B = indice(W.ramas);
    W.ramas.forEach(function (b) {
      if (esCh(b) || b.cerr || b.col) return;
      (en[b.a] = en[b.a] || []).push(b);
      (en[b.b] = en[b.b] || []).push(b);
    });
    var toma = {};
    return F.map(function (l, i) {
      var need = (l.q / 60) * (l.paso ? 1 : 1.3),
        alt = null,
        d = {},
        cola = [],
        r = null;
      l.en.forEach(function (id) {
        [B[id].a, B[id].b].forEach(function (k) {
          d[k] = 0;
          cola.push(k);
        });
      });
      /* recorre por distancia hasta dar con un tramo de paso */
      while (cola.length && !r) {
        var im = 0;
        for (var j = 1; j < cola.length; j++) if (d[cola[j]] < d[cola[im]]) im = j;
        var k = cola.splice(im, 1)[0];
        (en[k] || []).forEach(function (b) {
          var x = z.ramas[b.id],
            w = b.a === k ? b.b : b.a,
            q = x ? Math.abs(x.q) : 0;
          if (q >= need + (toma[b.id] || 0) && (!r || d[k] < r.d)) r = { d: d[k], b: b };
          if (q > 0.5 && d[k] < 1000 && (!alt || q > alt.q * 1.05)) alt = { d: d[k], b: b, q: q };
          var v = d[k] + largo(b, N);
          if (d[w] == null || v < d[w]) {
            if (d[w] == null) cola.push(w);
            d[w] = v;
          }
        });
        if (d[k] > 2500) break;
      }
      /* ningún tramo lleva bastante aire para esta labor sola: queda en el que más lleva, con aviso */
      var justo = !r;
      if (!r) r = alt;
      if (r) toma[r.b.id] = (toma[r.b.id] || 0) + need;
      var prof = l.en.reduce(function (s, id) {
        return s + largo(B[id], N);
      }, 0);
      var x = {
        id: 'lp' + (i + 1),
        n: l.n,
        rama: r ? r.b.id : '',
        act: true,
        w: l.w,
        h: l.h,
        L: l.paso ? 0 : Math.max(10, Math.round((r ? r.d : 0) + prof)),
        pers: l.pers,
        temp: 22,
        exp: l.exp,
        eq: l.eq,
        dt: 'lona',
        fuga: 3,
        codos: 1,
        plan: true
      };
      if (l.paso) x.paso = true;
      if (justo) x.justo = true;
      return x;
    });
  }

  /* ---------- plan completo ----------
     o: {mes, flota, cr (criterios), msnm, tExt, tInt, eta, horas, kwh} */
  function ventilar(net, T, plan, o) {
    o = Object.assign({ flota: 'mediana', msnm: 0, tExt: 15, tInt: 22, eta: 70, horas: 8000, kwh: 0.12 }, o);
    o.vmax = +o.cr.vmax || 250;
    var ac = net.ramas.filter(function (b) {
      return b.tipo === 'acceso';
    })[0];
    o.sec = ac ? [ac.w, ac.h] : [4, 4];
    if (
      !net.nodos.some(function (k) {
        return k.sup;
      })
    )
      return { ok: false, err: 'Marca primero qué bocas salen a superficie' };
    var R = leeRed(net);
    if (!R.Z.length) return { ok: false, err: 'El diseño no tiene niveles reconocidos' };
    var mes = o.mes == null || !plan.meses[o.mes] ? mesPico(net, T, plan, o) : o.mes,
      F = frentesMes(net, T, plan, mes, o),
      B = indice(net.ramas),
      q = {};
    if (!F.length) return { ok: false, err: 'Ese mes no trabaja ningún frente' };
    F.forEach(function (l) {
      var x = E.reqLabor(Object.assign({}, l, { temp: 22, forma: 'arco' }), o.cr, o.msnm);
      l.q = x.q;
      l.hp = x.hp;
      if (
        !l.zona ||
        !R.Z.some(function (z) {
          return z.n === l.zona;
        })
      )
        l.zona = nivelDe(R, B[l.en[0]]).n;
      q[l.zona] = (q[l.zona] || 0) + (l.q / 60) * (1 + (+o.cr.fugas || 0) / 100);
    });
    var J = ejesPosibles(net, R, q),
      corto = J.largo < 250,
      S = J.sup,
      alts = [];
    /* g: chimeneas nuevas a superficie que pide cada disposición. Se elige la que cumple con menos */
    function alt(g, n, ret, ing) {
      alts.push({ g: g, n: n, ret: ret, ing: ing || [] });
    }
    if (S.length) {
      var ex = S.length > 1 ? 'las chimeneas existentes' : 'la chimenea existente';
      alt(0, 'Entra por las rampas, sale por ' + ex, S);
      alt(1, 'Entra por las rampas, sale por ' + ex + ' y una nueva', S.concat([J.lejos]));
      alt(1, 'Entra por las rampas y una chimenea nueva, sale por ' + ex, S, [J.lejos]);
      if (!corto) alt(2, 'Entra por las rampas y dos chimeneas nuevas, sale por ' + ex, S, [J.a2, J.b2]);
    } else {
      alt(1, 'Entra por las rampas, sale por una chimenea en un extremo', [J.b]);
      alt(1, 'Entra por las rampas, sale por una chimenea en el otro extremo', [J.a]);
      if (!corto) alt(1, 'Entra por las rampas, sale por una chimenea central', [J.c]);
      alt(2, 'Entra por las rampas y una chimenea en un extremo, sale por el otro', [J.b], [J.a]);
      alt(2, 'Entra por las rampas y una chimenea en un extremo, sale por el contrario', [J.a], [J.b]);
      if (!corto) {
        alt(2, 'Entra por las rampas, sale por dos chimeneas en los extremos', [J.a, J.b]);
        alt(3, 'Entra por las rampas y una chimenea central, sale por los dos extremos', [J.a, J.b], [J.c]);
        alt(3, 'Entra por las rampas y dos chimeneas, sale por una central', [J.c], [J.a, J.b]);
        alt(4, 'Entra por las rampas y dos chimeneas, sale por los dos extremos', [J.a, J.b], [J.a2, J.b2]);
      }
    }
    var vp = (1 - Math.pow(1.1, -10)) / 0.1,
      r = alts.map(function (a) {
        var x = prueba(net, F, q, a, o);
        x.n = a.n;
        x.g = a.g;
        if (x.net) {
          x.usd = x.kw * o.horas * o.kwh;
          /* índice para ordenar: obra a 150 USD/m³ más energía de 10 años al 10 %; no es un presupuesto */
          x.indice = (x.vol * 150 + x.usd * vp) * (x.ok ? 1 : 10);
          x.cumple = x.ok && x.excedido === 0 && x.largos === 0 && x.justos === 0;
          /* si ninguna cumple: metros pasados de velocidad, pesados por cuánto se pasan; otra chimenea debe valer la pena */
          x.pena = (x.ok ? 0 : 1e9) + (x.exceso + (x.largos + x.justos) * 50) * Math.pow(1.3, x.g);
        }
        return x;
      }),
      b = r
        .filter(function (x) {
          return x.net;
        })
        .sort(function (x, y) {
          return x.cumple === y.cumple
            ? x.cumple
              ? x.g - y.g || x.indice - y.indice
              : x.pena - y.pena || x.indice - y.indice
            : x.cumple
              ? -1
              : 1;
        });
    if (!b.length) return { ok: false, err: (r[0] && r[0].err) || 'No se pudo armar ningún circuito' };
    return {
      ok: true,
      mes: mes,
      q: q,
      mejor: b[0],
      otras: b.slice(1).map(function (x) {
        var c = Object.assign({}, x);
        delete c.net;
        delete c.labores;
        return c;
      }),
      fallidas: r
        .filter(function (x) {
          return !x.net;
        })
        .map(function (x) {
          return [x.n, x.err];
        })
    };
  }

  root.PLANAIRE = { FLOTA: FLOTA, ventilar: ventilar, mesPico: mesPico };
  if (typeof module !== 'undefined') module.exports = root.PLANAIRE;
})(typeof window !== 'undefined' ? window : globalThis);
