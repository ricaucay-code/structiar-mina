/* Structiar · focos de riesgo y mantenimiento. Funciones puras: reciben los registros de la mina y no guardan nada.
   No predice accidentes: junta señales ya registradas y aplica reglas fijas que cualquiera puede revisar.
   Nivel de un frente (7 días):
     bad  = al menos una señal grave (hallazgo alto, tiro fallado, gas fuera de límite)
     warn = dos tipos de señal distintos, o el mismo tipo tres veces
     n    = una señal aislada
   Una acción marcada «Hecho» cierra las señales anteriores a ella; lo que se registre después vuelve a abrir el foco. */
(function (root) {
  'use strict';
  var DIA = 864e5;
  function ymd(t) {
    var d = new Date(t);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function dias(a, b) {
    return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / DIA);
  }
  function mas(f, n) {
    return new Date(Date.parse(f + 'T12:00:00Z') + n * DIA).toISOString().slice(0, 10);
  }
  var ROCA = 'Condición de roca',
    AIRE = 'Ventilación / gases',
    CAIDA = 'Roca de mala calidad / caída';
  /* d: {frentes,visitas,reportes,disparos,controles,tareas,turnos,unidades} en arreglos; o: {hoy,sobre(d)->bool,gas(g)->[texto]} */
  function riesgo(d, o) {
    var hoy = o.hoy,
      ini = mas(hoy, -6),
      G = {},
      act = {};
    (d.frentes || []).forEach(function (f) {
      act[f.id] = f.activo !== false;
    });
    function en(f) {
      return !!f && f >= ini && f <= hoy;
    }
    function add(k, tipo, niv, fecha, ts, txt) {
      if (!en(fecha)) return;
      (G[k] = G[k] || []).push({ tipo: tipo, niv: niv, fecha: fecha, ts: +ts || 0, txt: txt || '' });
    }
    function fr(x) {
      return x && act[x] !== undefined ? (act[x] ? 'fr:' + x : null) : 'mina';
    }
    function causa(x, ts) {
      var k = fr(x.frente);
      if (!k) return;
      if (x.causa === ROCA) add(k, 'Condición de roca', 2, x.fecha, ts, x.nota || x.obs || '');
      if (x.causa === AIRE) add(k, 'Ventilación o gases', 2, x.fecha, ts, x.nota || x.obs || '');
    }
    (d.visitas || []).forEach(function (v) {
      var k = fr(v.frente);
      if (k && v.sev)
        add(
          k,
          'Hallazgo ' + ({ alto: 'alto', medio: 'medio', bajo: 'bajo' }[v.sev] || 'medio'),
          v.sev === 'alto' ? 3 : v.sev === 'bajo' ? 1 : 2,
          v.fecha,
          v.ts,
          v.sdesc
        );
      causa(v, v.ts);
    });
    (d.reportes || []).forEach(function (r) {
      var k = fr(r.frente);
      if (k && String(r.seg || '').trim()) add(k, 'Novedad de seguridad', 2, r.fecha, r.ts, r.seg);
      causa(r, r.ts);
    });
    (d.controles || []).forEach(function (c) {
      causa(c, c.ts);
    });
    (d.disparos || []).forEach(function (x) {
      var k = fr(x.frente),
        q = x.qa;
      if (!k || !q) return;
      var ts = +q.tsq || +x.ts || 0,
        f = +q.tsq ? ymd(+q.tsq) : x.fecha;
      if (+q.fall > 0)
        add(
          k,
          'Tiro fallado',
          3,
          f,
          ts,
          +q.fall + ' en el disparo del ' + x.fecha.slice(8) + '/' + x.fecha.slice(5, 7)
        );
      if (o.sobre && o.sobre(x)) add(k, 'Sobrerotura', 2, f, ts, '');
    });
    (d.unidades || []).forEach(function (u) {
      if (u.activo === false) return;
      ((u.cur && u.cur.ex) || []).forEach(function (e) {
        if (e.mot === CAIDA) add('un:' + u.id, 'Caída de roca', 2, e.f, u.ts, e.nota);
      });
    });
    (d.turnos || []).forEach(function (t) {
      var s = t.seg;
      if (!s) return;
      var g = o.gas ? o.gas(s.gas) : [];
      if (g.length) add('mina', 'Gas fuera de límite', 3, t.fecha, s.ts || t.ts, g.join(', '));
      if (String(s.obs || '').trim()) add('mina', 'Condición insegura', 2, t.fecha, s.ts || t.ts, s.obs);
    });
    var ab = {},
      ce = {};
    (d.tareas || []).forEach(function (t) {
      if (t.foco) {
        if (t.col === 'hecho') {
          if ((+t.hechoTs || 0) > (ce[t.foco] || 0)) ce[t.foco] = +t.hechoTs;
        } else if (!ab[t.foco] || (t.fecha || '') < (ab[t.foco].fecha || '')) ab[t.foco] = t;
        return;
      }
      if (t.col === 'hecho' || (t.tipo !== 'Seguridad' && t.tipo !== 'Sostenimiento')) return;
      var k = fr(t.frente);
      if (!k) return;
      if (t.bloq) add(k, 'Tarea de seguridad bloqueada', 2, hoy, Infinity, t.titulo);
      else if (t.fecha && t.fecha < hoy) add(k, 'Tarea de seguridad vencida', 2, hoy, Infinity, t.titulo);
    });
    return Object.keys(G)
      .map(function (k) {
        var L = G[k].filter(function (s) {
          if (!ce[k] || s.ts === Infinity) return true;
          var c = ymd(ce[k]);
          return s.fecha > c || (s.fecha === c && s.ts > ce[k]);
        });
        if (!L.length) return null;
        var T = {};
        L.forEach(function (s) {
          var t = (T[s.tipo] = T[s.tipo] || { tipo: s.tipo, niv: s.niv, n: 0, fecha: '', txt: '', ts: -1 });
          t.n++;
          if (s.fecha > t.fecha || (s.fecha === t.fecha && s.ts > t.ts)) {
            t.fecha = s.fecha;
            t.ts = s.ts;
            t.txt = s.txt;
          }
        });
        var S = Object.keys(T)
            .map(function (x) {
              return T[x];
            })
            .sort(function (a, b) {
              return b.niv - a.niv || b.n - a.n || (a.fecha < b.fecha ? 1 : -1);
            }),
          m = S.filter(function (x) {
            return x.niv >= 2;
          }),
          niv =
            S[0].niv === 3
              ? 'bad'
              : m.length >= 2 ||
                  m.some(function (x) {
                    return x.n >= 3;
                  })
                ? 'warn'
                : 'n';
        return { k: k, niv: niv, sen: S, n: L.length, acc: ab[k] || null };
      })
      .filter(Boolean)
      .sort(function (a, b) {
        var p = { bad: 0, warn: 1, n: 2 };
        return p[a.niv] - p[b.niv] || b.n - a.n || (a.k < b.k ? -1 : 1);
      });
  }

  /* mantenimiento por horómetro. e: {hor,pmH,pmU,horL:[[fecha,h]]}. Proyecta la lectura al día de hoy con el ritmo de los últimos 30 días */
  function mant(e, hoy) {
    var c = +e.pmH,
      h = +e.hor;
    if (!(c > 0) || e.hor == null || e.hor === '' || !isFinite(h)) return null;
    var u = e.pmU == null || e.pmU === '' ? h : +e.pmU,
      L = (Array.isArray(e.horL) ? e.horL : [])
        .filter(function (x) {
          return dias(x[0], hoy) <= 30 && x[0] <= hoy;
        })
        .sort(function (a, b) {
          return a[0] < b[0] ? -1 : 1;
        }),
      r = null,
      a = L[0],
      z = L[L.length - 1];
    if (L.length > 1 && dias(a[0], z[0]) >= 3 && z[1] >= a[1]) r = (z[1] - a[1]) / dias(a[0], z[0]);
    var edad = (e.horL || []).length ? dias(e.horL[e.horL.length - 1][0], hoy) : null,
      est = h + (r && edad > 0 ? r * edad : 0),
      falta = u + c - est,
      dd = r > 0 ? falta / r : null;
    return {
      falta: falta,
      dias: dd,
      ritmo: r,
      edad: edad,
      est: est,
      niv: falta <= 0 ? 'bad' : falta <= c * 0.1 || (dd != null && dd <= 7) ? 'warn' : 'ok'
    };
  }
  /* agrega una lectura; devuelve los campos por guardar, o null si la lectura baja */
  function lectura(e, hoy, h) {
    h = +h;
    if (!isFinite(h) || h < 0 || (e.hor != null && e.hor !== '' && h < +e.hor)) return null;
    var L = (Array.isArray(e.horL) ? e.horL : [])
      .filter(function (x) {
        return x[0] !== hoy;
      })
      .concat([[hoy, h]])
      .slice(-20);
    return { hor: h, horL: L };
  }
  /* fallas que se repiten: misma causa tres veces o más en 30 días. excluye: paradas que no son falla */
  function repite(paradas, eq, ahora, excluye) {
    var C = {};
    (paradas || []).forEach(function (p) {
      if (p.equipo !== eq || excluye(p)) return;
      var t = Date.parse(p.inicio);
      if (!(t >= ahora - 30 * DIA && t <= ahora)) return;
      var c = (C[p.causa] = C[p.causa] || { causa: p.causa, n: 0, h: 0 });
      c.n++;
      c.h += Math.max(0, ((p.fin ? Date.parse(p.fin) : ahora) - t) / 36e5);
    });
    return Object.keys(C)
      .map(function (k) {
        return C[k];
      })
      .filter(function (c) {
        return c.n >= 3;
      })
      .sort(function (a, b) {
        return b.n - a.n || b.h - a.h;
      });
  }
  root.FOCOS = { riesgo: riesgo, mant: mant, lectura: lectura, repite: repite };
})(typeof window !== 'undefined' ? window : globalThis);
nadieDefineEsto();
