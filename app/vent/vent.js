/* Structiar · Ventilación (beta) · aplicación */
(function () {
  'use strict';
  var E = window.VENT,
    CFG = window.STRUCTIAR_CFG || {},
    sb = null;
  try {
    sb = supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true } });
  } catch (e) {}
  function $(s) {
    return document.querySelector(s);
  }
  function $$(s) {
    return Array.prototype.slice.call(document.querySelectorAll(s));
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fx(n, d) {
    n = +n;
    return isFinite(n)
      ? n.toLocaleString('es-EC', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 })
      : '—';
  }
  function fM(kw) {
    var h = E.motor(kw);
    return fx(h, h % 1 ? 1 : 0);
  }
  function num(v) {
    if (v == null || String(v).trim() === '') return '';
    var n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.'));
    return isFinite(n) ? n : '';
  }
  function sv(v) {
    return v == null || v === '' ? '' : String(v).replace('.', ',');
  }
  function uid(p) {
    return (p || '') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }
  function hoy() {
    var d = new Date();
    return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  }
  function clon(o) {
    return JSON.parse(JSON.stringify(o));
  }
  var tt;
  function toast(t) {
    var e = $('#toast');
    e.textContent = t;
    e.hidden = false;
    clearTimeout(tt);
    tt = setTimeout(function () {
      e.hidden = true;
    }, 3800);
  }

  /* ---------- estado ---------- */
  var ET = window.ETAPAS,
    S = {
      fecha: null,
      zona: null,
      vida: null,
      tab: 'modelo',
      modo: 'ver',
      sel: null,
      color: 'aire',
      mina: null,
      rol: null,
      uid: null,
      nube: null,
      lab: null,
      base: null,
      gas: null,
      gi: 0,
      play: false
    },
    P = null,
    A = [],
    sol = null,
    cr = null,
    req = null,
    cal = {},
    esc0 = { off: {}, s: {}, cerr: {} },
    hist = [],
    fut = [],
    V;
  function nuevo() {
    return {
      v: 1,
      nombre: '',
      pais: 'PE',
      base: 'int',
      msnm: 2500,
      tExt: 15,
      tInt: 20,
      guardia: '',
      tGuardia: '',
      madera: '',
      kwh: 0.12,
      horas: 8000,
      eta: 70,
      crit: {},
      nodos: [],
      ramas: [],
      labores: [],
      ts: 0
    };
  }
  function ejemplo() {
    var p = nuevo();
    p.nombre = 'Mina de ejemplo';
    p.ejemplo = true;
    p.msnm = 2400;
    p.guardia = 18;
    var r = E.generar({ niveles: 2, dz: 50, prof: 60, largo: 320, w: 3.5, h: 3.5, D: 1.8 });
    p.nodos = r.nodos;
    p.ramas = r.ramas;
    p.labores = [
      {
        id: 'l1',
        n: 'Galería 1 Norte',
        rama: 'nv1',
        pos: 0.42,
        act: true,
        w: 3,
        h: 3,
        L: 120,
        pers: 4,
        temp: 22,
        exp: 'emul',
        kg: 28,
        eq: [{ n: 'Scoop 2,5 yd³', hp: 90, n_: 1, dm: 85, fu: 60 }],
        dt: 'lona',
        D: 0.7,
        fuga: 3,
        codos: 1,
        on: true
      },
      {
        id: 'l2',
        n: 'Tajo 210',
        rama: 'nv2',
        pos: 0.35,
        act: true,
        w: 3,
        h: 3,
        L: 80,
        pers: 3,
        temp: 25,
        exp: 'anfo',
        kg: 35,
        eq: [],
        dt: 'lona',
        D: 0.7,
        fuga: 3,
        codos: 1,
        on: true
      },
      {
        id: 'l3',
        n: 'Rampa 2 Sur',
        rama: 'nv2',
        pos: 0.72,
        act: true,
        w: 3.5,
        h: 3.5,
        L: 160,
        pers: 4,
        temp: 24,
        exp: 'emul',
        kg: 42,
        eq: [{ n: 'Scoop 3,5 yd³', hp: 130, dm: 85, fu: 60 }],
        dt: 'lona',
        D: 0.9,
        fuga: 3,
        codos: 1,
        on: true
      }
    ];
    return p;
  }
  function area(l) {
    return E.area({ forma: 'arco', w: l.w, h: l.h });
  }
  function labE(l) {
    return Object.assign({}, l, { A: area(l), act: viv(l) });
  }
  /* con fecha elegida solo cuentan los tramos abiertos y los frentes de ese mes; sin fecha, todo el diseño */
  var RI = {};
  function indice() {
    RI = {};
    P.ramas.forEach(function (b) {
      RI[b.id] = b;
    });
  }
  function viv(l) {
    return ET.trabaja(l, l.rama && RI[l.rama], S.fecha);
  }
  function vivR(b) {
    return ET.abierto(b, S.fecha);
  }
  /* frentes que se listan: los del mes, o los del diseño */
  function deHoy() {
    return P.labores.filter(function (l) {
      return ET.existe(l, S.fecha);
    });
  }
  /* busca por identificador; recuerda la posición para no recorrer miles de tramos en cada consulta */
  var DON = {};
  function busca(L, id) {
    var i = DON[id];
    if (i != null && L[i] && L[i].id === id) return L[i];
    for (i = 0; i < L.length; i++)
      if (L[i].id === id) {
        DON[id] = i;
        return L[i];
      }
  }
  function rama(id) {
    return busca(P.ramas, id);
  }
  function nodo(id) {
    return busca(P.nodos, id);
  }
  function labor(id) {
    return P.labores.filter(function (b) {
      return b.id === id;
    })[0];
  }
  function largo(b) {
    if (+b.L > 0) return +b.L;
    var a = nodo(b.a),
      z = nodo(b.b);
    return a && z ? Math.hypot(a.x - z.x, a.y - z.y, (+a.z || 0) - (+z.z || 0)) : 0;
  }
  function redCalc(sin) {
    return {
      nodos: P.nodos,
      ramas: P.ramas.filter(vivR).map(function (b) {
        var c = Object.assign({}, b, { L: largo(b) });
        if (!sin) {
          if (esc0.cerr[b.id] != null) c.cerr = esc0.cerr[b.id];
          if (b.fan) {
            if (esc0.off[b.id]) c.fan = null;
            else if (b.fan.tipo === 'curva' && esc0.s[b.id]) c.fan = Object.assign({}, b.fan, { s: esc0.s[b.id] });
          }
        }
        return c;
      })
    };
  }
  function op() {
    return { msnm: P.msnm, tExt: P.tExt, tInt: P.tInt };
  }
  function escena() {
    return Object.keys(esc0.off).length || Object.keys(esc0.s).length || Object.keys(esc0.cerr).length;
  }
  /* datos completos de una labor: requerimiento, sistema y ducto */
  function datosLab(l) {
    var e = labE(l),
      r = E.reqLabor(e, cr, P.msnm),
      rho = E.densidad(P.msnm, l.temp),
      o = {
        qf: r.q / 60,
        L: +l.L || 0,
        tipo: l.dt || 'lona',
        fuga: l.fuga == null || l.fuga === '' ? 3 : l.fuga,
        codos: l.codos,
        rho: rho,
        eta: 65,
        wL: l.w,
        hL: l.h
      },
      rec = E.elegirDucto(o),
      d = +l.D > 0 ? E.ducto(Object.assign({}, o, { D: l.D, par: l.par })) : rec,
      sis = E.sistemaAux({ L: l.L, A: e.A, hp: r.hp, gas: l.gas, temp: l.temp, exp: l.exp, polvo: l.polvo }),
      b = sol && sol.ok && sol.ramas[l.rama],
      re =
        l.exp && l.exp !== 'no' && +l.kg > 0
          ? E.reingreso({ A: e.A, L: l.L, qf: r.q / 60, kg: l.kg, lkg: l.lkg, lim: cr.co })
          : null;
    return {
      r: r,
      d: d,
      rec: rec,
      sis: sis,
      re: re,
      /* un camión trabaja en el aire de paso: no lleva ducto ni ventilador auxiliar */
      vent: !l.paso && sis.sis !== 'difusion' && !!d,
      qr: b ? Math.abs(b.qmin) : null,
      rama: b
    };
  }
  var LD = {};
  function calcular() {
    indice();
    cr = E.criterios(P.pais, P.crit, P.base === 'pais' ? 'pais' : 'int');
    var bp = NMN.bajoPiso('pers', P.crit && P.crit.pers, P.pais, P.msnm);
    if (bp) cr.bajo.pers = bp;
    P.labores.forEach(function (l) {
      if (l.rama && !rama(l.rama)) l.rama = '';
    });
    req = E.reqMina(Object.assign({}, P, { labores: P.labores.map(labE) }), cr);
    sol = P.ramas.length
      ? E.resolver(redCalc(), op())
      : { ok: false, err: ['Dibuja la red o crea una con «Nueva red»'] };
    var con = {};
    P.labores.forEach(function (l) {
      /* un equipo de paso no dispara: el aire se diluye en el mismo tramo y sigue contando como fresco */
      if (viv(l) && l.rama && !l.paso) con[l.rama] = 1;
    });
    cal = sol.ok ? E.calidad(P, sol, con) : {};
    LD = {};
    P.labores.forEach(function (l) {
      LD[l.id] = datosLab(l);
    });
    if (V) V.pinta();
  }
  function ventiladores() {
    return P.ramas.filter(function (b) {
      return b.fan && vivR(b);
    });
  }
  function potencia() {
    var kw = 0,
      aux = 0;
    if (sol.ok)
      ventiladores().forEach(function (b) {
        var x = sol.ramas[b.id];
        if (x && x.fan > 0) kw += E.energia(x.fan * Math.abs(x.q), { eta: P.eta }).kw;
      });
    P.labores.forEach(function (l) {
      var d = LD[l.id];
      if (viv(l) && d && d.vent) aux += d.d.kw;
    });
    return { pri: kw, aux: aux, usd: (kw + aux) * (+P.horas || 8000) * (+P.kwh || 0) };
  }
  /* hallazgos de diseño, del más grave al menor */
  function hallazgos() {
    var h = [];
    function add(n, t, s) {
      h.push({ n: n, t: t, s: s });
    }
    if (!sol.ok) {
      sol.err.forEach(function (e) {
        add('error', e);
      });
      return h;
    }
    if (!ventiladores().length && sol.entra * 60 < req.Q) add('error', 'La red no tiene ventilador principal');
    if (req.Q > 0 && sol.entra * 60 < req.Q * 0.995)
      add('error', 'Entran ' + fx(sol.entra * 60) + ' m³/min y se requieren ' + fx(req.Q));
    P.labores.forEach(function (l) {
      if (!viv(l)) return;
      var d = LD[l.id],
        s = { t: 'l', id: l.id };
      if (!l.rama) {
        add('aviso', l.n + ': indica qué tramo le da aire', s);
        return;
      }
      if (!d.rama) return;
      var tot = P.labores
        .filter(function (k) {
          return viv(k) && k.rama === l.rama;
        })
        .reduce(function (a, k) {
          var z = LD[k.id];
          return a + (z.vent ? z.d.qv * 60 : z.r.q);
        }, 0);
      if (d.qr < tot * 0.999)
        add(
          'error',
          l.n +
            ': su tramo lleva ' +
            fx(d.qr) +
            ' m³/min y los ventiladores auxiliares toman ' +
            fx(tot) +
            '. Habría recirculación',
          s
        );
      else if (d.qr < tot * 1.3 - 1)
        add(
          'aviso',
          l.n + ': poco margen contra recirculación (tramo ' + fx(d.qr) + ', toma ' + fx(tot) + ' m³/min)',
          s
        );
      var fp = function (k) {
          return k.pos == null ? 0.35 + 0.2 * (P.labores.indexOf(k) % 3) : +k.pos;
        },
        sg = sol.ramas[l.rama].q >= 0 ? 1 : -1,
        an = P.labores.filter(function (k) {
          return k !== l && !k.paso && viv(k) && k.rama === l.rama && (fp(k) - fp(l)) * sg < 0;
        });
      if (l.paso) {
        /* el aviso que importa es el de su tramo */
      } else if (cal[l.rama]) add('aviso', l.n + ': recibe aire que ya pasó por otra labor', s);
      else if (an.length)
        add(
          'aviso',
          l.n +
            ': está aguas abajo de ' +
            an[0].n +
            ' en el mismo tramo y recibe su aire. Retira al personal antes de disparar allí',
          s
        );
      if (d.vent && d.d.alta) add('aviso', l.n + ': el ducto pide ' + fx(d.d.dp) + ' Pa; usa mayor diámetro', s);
      if (!d.d && !l.paso && d.sis.sis !== 'difusion')
        add('aviso', l.n + ': ningún ducto normal cabe en la sección; revisa el caudal o usa dos líneas', s);
      if (d.r.excede && !l.paso)
        add('aviso', l.n + ': la velocidad necesaria pasa del máximo de ' + cr.vmax + ' m/min', s);
    });
    var ve = [];
    P.ramas.forEach(function (b) {
      var x = sol.ramas[b.id];
      if (!x) return;
      var s = { t: 'r', id: b.id },
        hayL = P.labores.some(function (l) {
          return viv(l) && l.rama === b.id;
        });
      if (b.fan && b.fan.tipo === 'curva' && !esc0.off[b.id] && x.fan <= 0)
        add('error', b.n + ': el ventilador trabaja fuera de su curva', s);
      if (b.fan && b.fan.tipo === 'curva' && x.fan > 0) {
        var a = E.afin(b.fan, x.rho);
        if (a.seg && x.q < a.q0)
          add('error', b.n + ': el ventilador trabaja a la izquierda de su curva de catálogo, en zona de bombeo', s);
        else if (a.seg && x.q > a.qf * 1.001)
          add('aviso', b.n + ': el punto de trabajo queda más allá del último dato del catálogo', s);
        else if (x.fan > a.p0 * 0.9) add('aviso', b.n + ': el ventilador opera cerca del bombeo', s);
      }
      if (b.sup !== 'rb' && b.forma !== 'circ' && x.v > cr.vmax) ve.push({ b: b, v: x.v, s: s });
      if (b.forma === 'circ' && x.v > 1200) add('aviso', b.n + ': más de 20 m/s en la chimenea; revisa el diámetro', s);
      if (hayL && x.v < cr.vmin) add('aviso', b.n + ': velocidad de ' + fx(x.v, 1) + ' m/min, mínimo ' + cr.vmin, s);
    });
    ve.sort(function (a, b) {
      return b.v - a.v;
    });
    if (ve.length > 5)
      add(
        'aviso',
        ve.length +
          ' tramos (' +
          fx(
            ve.reduce(function (m, k) {
              return m + (+k.b.L || 0);
            }, 0)
          ) +
          ' m) pasan de ' +
          cr.vmax +
          ' m/min. El más alto, ' +
          ve[0].b.n +
          ' con ' +
          fx(ve[0].v),
        ve[0].s
      );
    else
      ve.forEach(function (k) {
        add('aviso', k.b.n + ': velocidad de ' + fx(k.v) + ' m/min, máximo ' + cr.vmax, k.s);
      });
    ET.revisa(P, S.fecha).forEach(function (x) {
      add(x.n, x.t, x.s);
    });
    if (sol.sueltas) add('aviso', sol.sueltas + ' tramo(s) sin conexión a superficie quedan sin aire');
    return h.sort(function (a, b) {
      return (a.n === 'error' ? 0 : 1) - (b.n === 'error' ? 0 : 1);
    });
  }

  /* ---------- guardado ---------- */
  function clave() {
    return 'structiar-vent-v1:' + ((S.mina && S.mina.id) || 'demo');
  }
  function escribe() {
    return !S.mina || S.rol === 'admin' || S.rol === 'colaborador';
  }
  var gT;
  function guardar(ya) {
    if (P.demo) {
      estadoG('Ejemplo: los cambios no se guardan');
      return;
    }
    P.ts = Date.now();
    clearTimeout(gT);
    var f = function () {
      try {
        localStorage.setItem(clave(), JSON.stringify({ P: P, A: A }));
        estadoG(S.nube ? 'Guardando…' : 'Guardado en este equipo');
      } catch (e) {
        estadoG('No se pudo guardar: memoria llena');
      }
      if (S.mina && escribe()) subir('ventilacion', 'modelo', P);
    };
    if (ya) f();
    else gT = setTimeout(f, 500);
  }
  function estadoG(t) {
    $('#save').textContent = t;
  }
  /* la nube solo acepta estas colecciones cuando la base las tenga habilitadas; si las rechaza, todo sigue en el equipo */
  function subir(coll, id, data) {
    if (!sb || !S.mina || P.demo) return Promise.resolve(false);
    /* si la red guardada en la nube no se pudo leer en este equipo, no se pisa */
    if (coll === 'ventilacion' && S.ilegible) return Promise.resolve(false);
    return (coll === 'ventilacion' ? E.empaca(data) : Promise.resolve(data)).then(function (data) {
      return sb
        .from('docs')
        .upsert({ mina_id: S.mina.id, coll: coll, id: id, data: data })
        .then(
          function (r) {
            if (r.error) {
              if (r.error.code === '23514' && coll === 'ventilacion' && S.nube !== false) {
                S.nube = false;
                setTimeout(function () {
                  if (!/INPUT|SELECT/.test((document.activeElement || {}).tagName)) pinta();
                }, 0);
              }
              estadoG(
                r.error.code === '23514'
                  ? 'Guardado en este equipo; demasiado grande para la nube'
                  : 'Guardado en este equipo; la nube no respondió'
              );
              return false;
            }
            if (coll === 'ventilacion') {
              var av = S.nube === false;
              S.nube = true;
              if (av) setTimeout(pinta, 0);
            }
            estadoG('Guardado para toda la mina');
            return true;
          },
          function () {
            estadoG('Sin conexión: guardado en este equipo');
            return false;
          }
        );
    });
  }
  function leerLocal() {
    try {
      var o = JSON.parse(localStorage.getItem(clave()));
      if (o && o.P && Array.isArray(o.P.ramas)) return o;
    } catch (e) {}
    return null;
  }
  async function bajar() {
    if (!sb || !S.mina) return;
    try {
      var all = [],
        f = 0;
      for (;;) {
        var r = await sb
          .from('docs')
          .select('coll,id,data')
          .eq('mina_id', S.mina.id)
          .in('coll', ['ventilacion', 'aforos'])
          .order('id')
          .range(f, f + 999);
        if (r.error) return;
        all = all.concat(r.data);
        if (r.data.length < 1000) break;
        f += 1000;
      }
      var m = all.filter(function (x) {
          return x.coll === 'ventilacion' && x.id === 'modelo';
        })[0],
        loc = leerLocal(),
        ids = {};
      if (m) {
        try {
          m.data = await E.desempaca(m.data);
          S.ilegible = false;
        } catch (e) {
          m = null;
          S.ilegible = true;
          toast('Este navegador no puede leer la red guardada de la mina. Actualízalo para verla.');
        }
      }
      if (m) {
        S.nube = true;
        if (!loc || (+m.data.ts || 0) >= (+loc.P.ts || 0)) P = Object.assign(nuevo(), m.data);
      }
      A.forEach(function (a) {
        ids[a.id] = a;
      });
      var ex = {};
      all.forEach(function (x) {
        if (x.coll !== 'aforos') return;
        S.nube = true;
        ex[x.id] = 1;
        var y = ids[x.id];
        if (!y || (!y.anul && x.data.anul)) ids[x.id] = Object.assign({}, x.data, { id: x.id });
      });
      A = Object.keys(ids).map(function (k) {
        return ids[k];
      });
      if (escribe()) {
        for (var i = 0; i < A.length; i++)
          if (!ex[A[i].id]) {
            if (!(await subir('aforos', A[i].id, A[i]))) break;
          }
      }
    } catch (e) {}
  }
  function foto() {
    hist.push(JSON.stringify(P));
    if (hist.length > 60) hist.shift();
    fut = [];
  }
  function cambia(sinPanel) {
    P.ejemplo = !!P.demo;
    S.gas = null;
    calcular();
    guardar();
    if (!sinPanel) pinta();
    else ligero();
  }
  function deshacer(a, b) {
    if (!a.length) return;
    b.push(JSON.stringify(P));
    P = JSON.parse(a.pop());
    S.sel = null;
    S.gas = null;
    calcular();
    guardar();
    pinta();
  }

  /* mina de ejemplo completa: vive solo en memoria, no se guarda ni se sube, y al salir vuelve lo propio */
  var AR = [];
  function sale(conTopo) {
    if (!P.demo) return;
    var a = P;
    P = nuevo();
    P.pais = a.pais;
    P.base = a.base;
    P.crit = clon(a.crit);
    P.kwh = a.kwh;
    P.ejemplo = true;
    A = AR;
    AR = [];
    hist = [];
    fut = [];
    S.fecha = S.zona = S.vida = S.sel = S.gas = null;
    esc0 = { off: {}, s: {}, cerr: {} };
    if (!conTopo) armaTopo(null);
  }
  function carga(si, t) {
    $('#carga').textContent = t || 'Cargando la mina de ejemplo…';
    $('#carga').hidden = !si;
  }
  function demo() {
    var P0 = P;
    carga(true);
    return fetch('ejemplo-mina.json?v=9be77f7d')
      .then(function (r) {
        if (!r.ok) throw 0;
        return r.json();
      })
      .then(function (o) {
        if (P !== P0) return;
        var gs = SO.abrir(o.solido);
        if (!P.demo) AR = A;
        P = Object.assign(nuevo(), o.P, { demo: true, ejemplo: true });
        A = o.A || [];
        hist = [];
        fut = [];
        S.sel = null;
        S.gas = null;
        S.zona = null;
        S.vida = null;
        S.tab = 'modelo';
        esc0 = { off: {}, s: {}, cerr: {} };
        S.fecha = '2007-12';
        return armaTopo(gs, {
          n: String(o.solido.n || '').slice(0, 80),
          alto: +o.solido.alto || 4.5,
          rel: +o.solido.rel || 0,
          t: o.solido.t
        });
      })
      .then(function () {
        calcular();
        pinta();
        estadoG('');
        V.vista('3d', true);
        V.encuadra(P.nodos, { yaw: -0.35, pit: 0.85, ya: true });
        carga(false);
        return true;
      })
      .catch(function (e) {
        console.error(e);
        carga(false);
        return false;
      });
  }

  /* ---------- colores ---------- */
  var RMP = ['#1F4E63', '#1C7A86', '#2BA79C', '#7CCB8A', '#E6E07A'];
  function rampa(u) {
    u = Math.max(0, Math.min(1, u)) * (RMP.length - 1);
    var i = Math.min(RMP.length - 2, Math.floor(u)),
      f = u - i,
      a = RMP[i],
      b = RMP[i + 1];
    function c(k) {
      return Math.round(parseInt(a.substr(k, 2), 16) * (1 - f) + parseInt(b.substr(k, 2), 16) * f);
    }
    return 'rgb(' + c(1) + ',' + c(3) + ',' + c(5) + ')';
  }
  var EC = { ok: '#5EC48C', aviso: '#E3A63B', error: '#F2826F', n: '#5F7483' };
  function valor(b) {
    var x = sol && sol.ok && sol.ramas[b.id];
    if (!x) return 0;
    return S.color === 'v' ? x.v : S.color === 'dp' ? Math.abs(x.dp) : S.color === 'kw' ? kwR(x) : Math.abs(x.qmin);
  }
  function kwR(x) {
    return Math.abs(x.R * x.q * x.q * x.q) / 1000;
  }
  var mx = 1;
  function maximo() {
    mx = 1e-6;
    P.ramas.forEach(function (b) {
      mx = Math.max(mx, valor(b));
    });
  }
  function gasDe(b) {
    if (!S.gas) return 0;
    var f = S.gas.g.t[S.gi];
    return f ? f.c[b.id] || 0 : 0;
  }
  function colorGas(p) {
    var l = S.gas ? S.gas.lim : 25;
    return p < 1 ? '#2A6F78' : p < l ? rampa(0.35 + (0.6 * p) / l) : p < l * 4 ? '#F0A04B' : '#E5533D';
  }
  function conFrente(id) {
    return P.labores.some(function (l) {
      return l.rama === id && viv(l);
    });
  }
  function etapaR(b) {
    return ET.estado(b, S.fecha, conFrente(b.id), P.cura);
  }
  function colorR(b) {
    if (S.color === 'eta') return ET.EST[etapaR(b)][1];
    if (S.color === 'tipo') return CTIPO[b.tipo] || '#4B6070';
    if (S.color === 'real') return MI.color(b);
    var x = sol && sol.ok && sol.ramas[b.id];
    if (!x) return '#4B6070';
    if (S.color === 'gas') return S.gas ? colorGas(gasDe(b)) : '#4B6070';
    if (S.color === 'ctl') {
      return EC[estadoEst('R:' + b.id).niv];
    }
    if (Math.abs(x.q) < 1e-3) return '#4B6070';
    if (S.color === 'aire') {
      var con = P.labores.some(function (l) {
        return viv(l) && l.rama === b.id;
      });
      return cal[b.id] ? '#D98A4B' : con ? '#C7B45A' : '#35B5B0';
    }
    return rampa(valor(b) / mx);
  }
  function colorL(l) {
    if (!viv(l)) return '#4B6070';
    if (S.color === 'ctl') return EC[estadoEst('L:' + l.id).niv];
    if (S.color === 'gas' && S.gas && S.gas.lab === l.id)
      return S.gi * 15 < S.gas.t0 ? '#E5533D' : colorGas(S.gas.cf(S.gas.g.t[S.gi].t));
    return '#F0C15A';
  }
  function leyenda() {
    var h = '',
      c = S.color;
    function i(a) {
      return a
        .map(function (k) {
          return '<span><i style="background:' + k[0] + '"></i>' + k[1] + '</span>';
        })
        .join('');
    }
    if (c === 'eta')
      h = S.fecha
        ? i(
            ['avance', 'prod', 'abierto', 'fragua', 'relleno', 'fijo'].map(function (k) {
              return [ET.EST[k][1], ET.EST[k][0]];
            })
          )
        : 'Elige una fecha para ver las etapas';
    else if (c === 'tipo')
      h = P.ramas.some(function (b) {
        return CTIPO[b.tipo];
      })
        ? i(
            Object.keys(TIPO)
              .filter(function (k) {
                return P.ramas.some(function (b) {
                  return b.tipo === k;
                });
              })
              .map(function (k) {
                return [CTIPO[k], TIPO[k]];
              })
          )
        : 'Importa los ejes de un diseño (DXF) para ver el tipo de cada labor';
    else if (c === 'real')
      h = P.real
        ? i(MI.leyenda.concat(cu && cuT && P.tajos.length ? [['#8C6FC4', 'Tajo extraído']] : []))
        : 'Elige los sólidos levantados en «Plan de mina» para comparar';
    else if (c === 'aire')
      h = i([
        ['#35B5B0', 'Fresco'],
        ['#C7B45A', 'Pasa por una labor'],
        ['#D98A4B', 'Usado']
      ]);
    else if (c === 'ctl')
      h = i([
        [EC.ok, 'Conforme'],
        [EC.aviso, 'Atención'],
        [EC.error, 'Actuar'],
        [EC.n, 'Sin medir']
      ]);
    else if (c === 'gas')
      h = S.gas
        ? i([
            ['#2A6F78', 'Limpio'],
            ['#F0A04B', 'Sobre ' + S.gas.lim + ' ppm'],
            ['#E5533D', 'Sobre ' + S.gas.lim * 4 + ' ppm']
          ])
        : 'Simula un disparo o un humo para ver el gas';
    else
      h =
        {
          q: 'Caudal, m³/min',
          v: 'Velocidad, m/min',
          dp: 'Caída de presión, Pa',
          kw: 'Potencia que gasta el aire, kW'
        }[c] +
        '<div class="bar" style="background:linear-gradient(90deg,' +
        RMP.join(',') +
        ')"></div><div class="r"><span>0</span><span style="margin:0">' +
        fx(mx, c === 'kw' ? 1 : 0) +
        '</span></div>';
    if (GL && mall && solV) {
      var k = mall.caja,
        t =
          'Cota de las galerías, m<div class="bar" style="background:linear-gradient(90deg,#2E7DBD,#42BDAD,#FACC73)"></div><div class="r"><span>' +
          fx(k[2]) +
          '</span><span style="margin:0">' +
          fx(k[5]) +
          '</span></div>';
      if (S.fecha && campo && c === 'eta') {
        $('#leg').innerHTML = h;
        return;
      }
      if (S.fecha && campo)
        t =
          i([
            ['#F08A3C', 'Avance reciente'],
            ['#A58BD6', 'Fraguando'],
            ['#6C5B7F', 'Relleno']
          ]) +
          '<div style="margin-top:5px">' +
          t +
          '</div>';
      h = redV ? '<div>' + h + '</div><div style="margin-top:7px">' + t + '</div>' : t;
    }
    if (cu && cuV && cuT && c !== 'real' && P.tajos && P.tajos.length)
      h +=
        '<div style="margin-top:5px">' +
        i(
          S.fecha
            ? [
                ['#EEBC59', 'Tajo en extracción'],
                ['#A68BCE', 'Extraído'],
                ['#61576E', 'Rellenado']
              ]
            : [
                ['#D9B36A', 'Tajo primario'],
                ['#B9823F', 'Tajo secundario']
              ]
        ) +
        '</div>';
    $('#leg').innerHTML = h;
  }
  function etiqueta(b) {
    var x = sol && sol.ok && sol.ramas[b.id];
    if (!x) return '';
    if (S.color === 'eta' || S.color === 'tipo') return '';
    if (S.color === 'real') return b.rw ? fx(b.rw, 1) + ' × ' + fx(b.rh, 1) : '';
    if (S.color === 'gas' && S.gas) return fx(gasDe(b)) + ' ppm';
    /* en una mina grande, los tramos sin aire no llevan número: taparían a los que sí tienen */
    if (P.ramas.length > 150 && Math.abs(x.qmin) < 1) return '';
    if (S.color === 'v') return fx(x.v) + ' m/min';
    if (S.color === 'dp') return fx(Math.abs(x.dp)) + ' Pa';
    if (S.color === 'kw') return fx(kwR(x), 1) + ' kW';
    return fx(Math.abs(x.qmin));
  }

  /* ---------- formularios ---------- */
  function inp(l, k, v, u, x) {
    return (
      '<label class="f' +
      (x === 'full' ? ' full' : '') +
      '">' +
      l +
      (u ? ' (' + u + ')' : '') +
      '<input data-k="' +
      k +
      '" inputmode="decimal" autocomplete="off" value="' +
      esc(sv(v)) +
      '"></label>'
    );
  }
  function txti(l, k, v, x) {
    return (
      '<label class="f ' +
      (x || 'full') +
      '">' +
      l +
      '<input data-k="' +
      k +
      '" data-txt="1" maxlength="60" value="' +
      esc(v) +
      '"></label>'
    );
  }
  function selc(l, k, v, o, x) {
    return (
      '<label class="f ' +
      (x || '') +
      '">' +
      l +
      '<select data-k="' +
      k +
      '">' +
      o
        .map(function (a) {
          return (
            '<option value="' +
            esc(a[0]) +
            '"' +
            (String(a[0]) === String(v == null ? '' : v) ? ' selected' : '') +
            '>' +
            esc(a[1]) +
            '</option>'
          );
        })
        .join('') +
      '</select></label>'
    );
  }
  function mesI(l, k, v) {
    return (
      '<label class="f">' +
      l +
      '<input type="month" data-k="' +
      k +
      '" data-mes="1" placeholder="AAAA-MM" value="' +
      esc(v || '') +
      '"></label>'
    );
  }
  function chk(l, k, v) {
    return '<label class="ck"><input type="checkbox" data-k="' + k + '"' + (v ? ' checked' : '') + '>' + l + '</label>';
  }
  function kp(l, v, u, c) {
    return (
      '<div class="' + (c || '') + '"><small>' + l + '</small><b>' + v + (u ? '<em>' + u + '</em>' : '') + '</b></div>'
    );
  }
  function tag(n, t) {
    return (
      '<span class="tag ' +
      n +
      '">' +
      (t || { ok: 'Conforme', aviso: 'Atención', error: 'Actuar', n: 'Sin medir' }[n]) +
      '</span>'
    );
  }
  function lista(h, max) {
    return h.length
      ? '<ul class="al">' +
          h
            .slice(0, max || 99)
            .map(function (x) {
              return (
                '<li>' +
                tag(x.n, x.n === 'error' ? 'Corregir' : 'Revisar') +
                (x.s
                  ? '<button class="lk" data-ir="' + x.s.t + ':' + x.s.id + '">' + esc(x.t) + '</button>'
                  : '<span>' + esc(x.t) + '</span>') +
                '</li>'
              );
            })
            .join('') +
          '</ul>' +
          (h.length > (max || 99) ? '<p class="note">Y ' + (h.length - max) + ' más.</p>' : '')
      : '<p>' + tag('ok') + ' La red cubre lo requerido y las velocidades están en rango.</p>';
  }

  /* ---------- panel del modelo ---------- */
  function resumen() {
    var w = potencia(),
      qa = sol.ok ? sol.entra * 60 : 0,
      cob = req.Q > 0 ? (qa / req.Q) * 100 : 0;
    return (
      '<div class="kp">' +
      kp('Aire requerido', fx(req.Q), 'm³/min') +
      kp('Aire que entra', sol.ok ? fx(qa) : '—', 'm³/min') +
      kp(
        'Cobertura',
        sol.ok && req.Q ? fx(cob) : '—',
        '%',
        !sol.ok || !req.Q ? '' : cob >= 99.5 ? 'ok' : cob >= 90 ? 'warn' : 'bad'
      ) +
      kp('Ventilador principal', sol.ok ? fx(w.pri, 1) : '—', 'kW') +
      kp('Auxiliares', fx(w.aux, 1), 'kW') +
      kp('Energía al año', sol.ok ? fx(w.usd) : '—', 'USD') +
      '</div>'
    );
  }
  function pModelo() {
    var s = S.sel;
    if (s && s.t === 'r' && rama(s.id)) return pRama(rama(s.id));
    if (s && s.t === 'n' && nodo(s.id)) return pNodo(nodo(s.id));
    if (s && s.t === 'l' && labor(s.id)) return pLab(labor(s.id));
    return (
      '<div class="panel"><h2>Estado de la red</h2>' +
      resumen() +
      lista(hallazgos(), 7) +
      '<div class="row"><button class="btn" data-a="equil">Equilibrar y dimensionar</button><button class="btn g" data-a="addlab">Agregar labor</button></div><p class="note">Equilibrar reparte el aire entre las labores, calcula la presión del ventilador principal y dónde poner reguladores.</p></div><div class="panel"><h2>Datos de la mina</h2>' +
      fMina() +
      '</div>' +
      pDiseno()
    );
  }
  function fMina() {
    return (
      '<div class="fg" data-f="mina">' +
      txti('Nombre', 'nombre', P.nombre) +
      selc('Exigencia', 'base', P.base === 'pais' ? 'pais' : 'int', [
        ['int', 'Internacional'],
        ['pais', 'Solo la ley del país']
      ]) +
      selc(
        'País (mínimo legal)',
        'pais',
        P.pais,
        Object.keys(E.NORMAS).map(function (k) {
          return [k, E.NORMAS[k].n];
        })
      ) +
      inp('Altitud', 'msnm', P.msnm, 'msnm') +
      inp('Temp. exterior', 'tExt', P.tExt, '°C') +
      inp('Temp. interior', 'tInt', P.tInt, '°C') +
      inp('Personas en la guardia mayor', 'guardia', P.guardia) +
      inp('Energía', 'kwh', P.kwh, 'USD/kWh') +
      '</div><p class="note">Sin dato de guardia se suman las personas de las labores.</p>'
    );
  }
  function curva(b) {
    var x = sol.ok && sol.ramas[b.id];
    if (!x || !b.fan || b.fan.tipo !== 'curva') return '';
    var f = E.afin(Object.assign({}, b.fan, esc0.s[b.id] ? { s: esc0.s[b.id] } : {}), x.rho),
      W = 330,
      H = 190,
      l = 44,
      r = 10,
      t = 10,
      bt = 32,
      qM = Math.max(f.qm, x.q) * 1.05,
      pM = f.p0 * 1.1,
      X = function (q) {
        return l + ((W - l - r) * q) / qM;
      },
      Y = function (p) {
        return H - bt - ((H - t - bt) * Math.max(0, p)) / pM;
      },
      d = '',
      s = '',
      k = x.q > 0 ? x.fan / (x.q * x.q) : 0;
    for (var i = 0; i <= 40; i++) {
      var q = (f.q0 || 0) + ((f.qm - (f.q0 || 0)) * i) / 40;
      d += (i ? 'L' : 'M') + X(q).toFixed(1) + ' ' + Y(E.pVent(f, q)).toFixed(1);
      var q2 = (qM * i) / 40;
      if (k * q2 * q2 <= pM) s += (s ? 'L' : 'M') + X(q2).toFixed(1) + ' ' + Y(k * q2 * q2).toFixed(1);
    }
    return (
      '<svg viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" width="100%" role="img" aria-label="Curva del ventilador y punto de operación"><path d="M' +
      l +
      ' ' +
      t +
      'V' +
      (H - bt) +
      'H' +
      (W - r) +
      '" fill="none" stroke="var(--line)"/><path d="' +
      s +
      '" fill="none" stroke="var(--mute)" stroke-dasharray="5 4" stroke-width="1.6"/><path d="' +
      d +
      '" fill="none" stroke="var(--accent)" stroke-width="2.4"/><circle cx="' +
      X(x.q) +
      '" cy="' +
      Y(x.fan) +
      '" r="5.5" fill="var(--warm)" stroke="var(--surface)" stroke-width="2"/><text x="' +
      (l - 5) +
      '" y="' +
      (t + 9) +
      '" text-anchor="end">' +
      fx(pM) +
      '</text><text x="' +
      (l - 5) +
      '" y="' +
      (H - bt) +
      '" text-anchor="end">0</text><text x="' +
      (W - r) +
      '" y="' +
      (H - bt + 14) +
      '" text-anchor="end">' +
      fx(qM * 60) +
      ' m³/min</text><text x="' +
      l +
      '" y="' +
      (H - 3) +
      '">Verde: ventilador (Pa). Gris: resistencia de la mina.</text></svg>'
    );
  }
  /* curva del fabricante: unidades del catálogo → m³/s y Pa */
  var UFAN = [
      ['cfm', 'CFM y pulg H₂O', 1 / 2118.88, 249.089],
      ['cfmpa', 'CFM y Pa', 1 / 2118.88, 1],
      ['min', 'm³/min y Pa', 1 / 60, 1],
      ['seg', 'm³/s y Pa', 1, 1]
    ],
    ptsMal = '';
  function uFan(u) {
    return (
      UFAN.filter(function (x) {
        return x[0] === u;
      })[0] || UFAN[0]
    );
  }
  function ptsTxt(f) {
    var u = uFan(f.uq);
    return f.pts
      .map(function (p) {
        return +(p[0] / u[2]).toFixed(u[0] === 'seg' ? 3 : 1) + '  ' + +(p[1] / u[3]).toFixed(2);
      })
      .join('\n');
  }
  function numCat(t) {
    return num(
      /^\d{1,3}([.,]\d{3})+$/.test(t) && t.length > 5
        ? t.replace(/[.,]/g, '')
        : /^\d{1,3}(,\d{3})+\.\d+$/.test(t)
          ? t.replace(/,/g, '')
          : t
    );
  }
  function leerPts(t, uq) {
    var u = uFan(uq);
    return String(t)
      .split(/\n/)
      .map(function (l) {
        return l.trim().split(/[\s;|]+/);
      })
      .filter(function (a) {
        return a.length > 1;
      })
      .map(function (a) {
        return [numCat(a[0]), num(a[1])];
      })
      .filter(function (a) {
        return a[0] !== '' && a[1] !== '' && a[0] >= 0;
      })
      .slice(0, 20)
      .map(function (a) {
        return [+(a[0] * u[2]).toFixed(5), +(a[1] * u[3]).toFixed(2)];
      });
  }
  function velF(f) {
    return (
      '<label class="f full">Velocidad: <b id="vsd">' +
      (f.s || 100) +
      ' %</b><input type="range" min="40" max="110" step="1" data-k="s" value="' +
      (f.s || 100) +
      '"></label>'
    );
  }
  function pRama(b) {
    var x = sol.ok && sol.ramas[b.id],
      f = b.fan,
      h =
        '<div class="panel"><div class="phd"><h2>' +
        esc(b.n) +
        '</h2><button class="btn g sm" data-a="desel">Cerrar</button></div>';
    if (x)
      h +=
        '<div class="kp">' +
        kp('Caudal', fx(Math.abs(x.qmin)), 'm³/min') +
        kp('Velocidad', fx(x.v), 'm/min') +
        kp('Caída de presión', fx(Math.abs(x.dp)), 'Pa') +
        kp('Sentido', esc((nodo(x.q >= 0 ? b.b : b.a) || {}).n || ''), '') +
        '</div>' +
        (S.base && S.base[b.id] != null && escena()
          ? '<p class="note">Antes de la simulación: ' + fx(S.base[b.id]) + ' m³/min.</p>'
          : '');
    h +=
      '<div class="fg" data-f="rama">' +
      txti('Nombre', 'n', b.n) +
      selc('Forma', 'forma', b.forma || 'arco', [
        ['arco', 'Baúl (arco)'],
        ['rect', 'Rectangular'],
        ['circ', 'Circular']
      ]) +
      selc(
        'Pared',
        'sup',
        b.sup || 'tip',
        E.KS.map(function (k) {
          return [k[0], k[1]];
        })
      ) +
      (b.forma === 'circ' ? inp('Diámetro', 'w', b.w, 'm') : inp('Ancho', 'w', b.w, 'm') + inp('Alto', 'h', b.h, 'm')) +
      '<label class="f">Longitud (m)<input data-k="L" inputmode="decimal" placeholder="' +
      fx(largo(Object.assign({}, b, { L: 0 }))) +
      ' por el dibujo" value="' +
      esc(sv(b.L)) +
      '"></label>' +
      inp('Choques X', 'X', b.X) +
      inp('Regulador', 'Rx', b.Rx, 'N·s²/m⁸') +
      inp('k propio', 'k', b.k, 'kg/m³') +
      inp('Sección medida', 'Am', b.Am, 'm²') +
      inp('Perímetro medido', 'Pm', b.Pm, 'm') +
      '</div><p class="note">Sección ' +
      fx(E.area(b), 2) +
      ' m², perímetro ' +
      fx(E.perim(b), 2) +
      ' m' +
      (x && isFinite(x.R) ? ', resistencia ' + fx(x.R, 4) + ' N·s²/m⁸' : '') +
      '. Lo medido manda sobre la forma.</p>' +
      '<h3>Etapa</h3><div class="fg c3" data-f="rama">' +
      txti('Zona', 'zona', b.zona || '', '') +
      mesI('Abre', 'ini', b.ini) +
      mesI('Se rellena o cierra', 'fin', b.fin) +
      '</div>' +
      (b.zona
        ? '<button class="lk" data-a="azona">Aplicar estas fechas a toda la zona</button>'
        : '<p class="note">Sin fechas el tramo existe siempre.</p>') +
      chk('Puerta cerrada: no pasa aire', 'cerr', b.cerr).replace('<label', '<label data-f="rama"');
    if (+b.Rx > 0) {
      var rh = x ? x.rho : 1;
      h +=
        '<p class="note">Ese regulador equivale a una abertura de unos ' +
        fx(Math.sqrt(rh / (2 * b.Rx)) / 0.61, 2) +
        ' m².</p>';
    }
    h +=
      '<h3>Ventilador</h3><div class="fg" data-f="fan">' +
      selc(
        'Tipo',
        'tipo',
        f ? (f.pts ? 'cat' : f.tipo) : '',
        [
          ['', 'Sin ventilador'],
          ['fijo', 'Caudal fijo (diseño)'],
          ['curva', 'Curva genérica (operación)'],
          ['cat', 'Curva del fabricante']
        ],
        'full'
      );
    if (f && f.tipo === 'fijo') h += inp('Caudal', 'qm3', f.q == null ? '' : +(f.q * 60).toFixed(1), 'm³/min', 'full');
    if (f && f.pts)
      h +=
        selc(
          'Unidades',
          'uq',
          f.uq || 'cfm',
          UFAN.map(function (u) {
            return [u[0], u[1]];
          })
        ) +
        inp('Densidad del catálogo', 'rc', f.rc || 1.2, 'kg/m³') +
        '<label class="f full">Puntos de la curva: caudal y presión total, uno por línea<textarea data-k="pts" data-txt="1" rows="7" spellcheck="false">' +
        esc(ptsTxt(f)) +
        '</textarea></label>' +
        (ptsMal ? '<p class="note full" style="color:var(--warm)">' + esc(ptsMal) + '</p>' : '') +
        velF(f);
    else if (f && f.tipo === 'curva')
      h +=
        inp('Presión a caudal cero', 'p0', f.p0 == null ? '' : Math.round(f.p0), 'Pa') +
        inp('Caudal a presión cero', 'qmm', f.qm == null ? '' : Math.round(f.qm * 60), 'm³/min') +
        velF(f);
    h += '</div>';
    if (f && x) {
      var e = E.energia(x.fan * Math.abs(x.q), { eta: P.eta, horas: P.horas, kwh: P.kwh });
      if (x.fan <= 0 && f.tipo === 'fijo')
        h += '<p>Este caudal no necesita ventilador: necesita un regulador de ' + fx(-x.fan) + ' Pa.</p>';
      else
        h +=
          '<div class="kp">' +
          kp('Presión', fx(x.fan), 'Pa') +
          kp('Potencia', fx(e.kw, 1), 'kW') +
          kp('Motor sugerido', fM(e.kw), 'HP') +
          kp('Energía al año', fx(e.usd), 'USD') +
          '</div>';
      h += curva(b);
      if (f.tipo === 'fijo' && x.fan > 0)
        h += '<button class="btn sm" data-a="acurva">Pasar a curva con este punto</button>';
      if (f.pts)
        h +=
          '<p class="note">Curva de catálogo llevada a la densidad de la mina: ' +
          fx(x.rho, 2) +
          ' kg/m³, ' +
          fx((100 * x.rho) / (+f.rc || 1.2)) +
          ' % de la presión de catálogo.</p>';
      else if (f.tipo === 'curva')
        h +=
          '<p class="note">Curva genérica, con la presión ya a la densidad de la mina. Para comprar u operar usa «Curva del fabricante».</p>';
    }
    if (b.forma === 'circ' && x && Math.abs(x.q) > 1) {
      var d = E.diamEcon({
        q: x.q,
        L: largo(b),
        k: E.kDe(b.sup),
        rho: x.rho,
        eta: P.eta,
        horas: P.horas,
        kwh: P.kwh,
        usdM3: P.usdM3
      });
      h +=
        '<h3>Diámetro económico</h3><p>Con este caudal conviene cerca de <b>' +
        fx(d.mejor.D, 1) +
        ' m</b>: suma ' +
        fx(d.mejor.total) +
        ' USD entre excavación y diez años de energía.</p><div class="fg" data-f="mina">' +
        inp('Costo de excavar', 'usdM3', P.usdM3 == null ? 120 : P.usdM3, 'USD/m³') +
        '</div>';
    }
    h +=
      '<div class="row"><button class="btn g sm" data-a="labaqui">Labor aquí</button><button class="btn g sm" data-a="partir">Insertar nodo</button><button class="btn g sm" data-a="girar">Invertir sentido</button><button class="btn g sm" data-a="borrar">Borrar</button></div></div>';
    return h;
  }
  function pNodo(n) {
    return (
      '<div class="panel"><div class="phd"><h2>Nodo ' +
      esc(n.n) +
      '</h2><button class="btn g sm" data-a="desel">Cerrar</button></div><div class="fg c3" data-f="nodo">' +
      txti('Nombre', 'n', n.n) +
      inp('Este', 'x', n.x, 'm') +
      inp('Norte', 'y', n.y, 'm') +
      inp('Cota', 'z', n.z, 'm') +
      '</div>' +
      chk('Boca en superficie', 'sup', n.sup).replace('<label', '<label data-f="nodo"') +
      (sol.ok && sol.nodos[n.id] && !n.sup
        ? '<p class="note">Presión relativa a superficie: ' + fx(sol.nodos[n.id].h) + ' Pa.</p>'
        : '') +
      '<div class="row"><button class="btn g sm" data-a="borrar">Borrar nodo y sus tramos</button></div></div>'
    );
  }
  var NSIS = { difusion: 'Sin ventilador (difusión)', impelente: 'Impelente', aspirante: 'Aspirante', mixto: 'Mixto' };
  function pLab(l, sola) {
    var d = LD[l.id],
      r = d.r,
      h =
        '<div class="panel"><div class="phd"><h2>' +
        esc(l.n) +
        '</h2>' +
        (sola ? '' : '<button class="btn g sm" data-a="desel">Cerrar</button>') +
        '</div>';
    h +=
      '<div class="kp">' +
      kp('Aire en el frente', fx(r.q), 'm³/min') +
      kp('Lo define', '<span style="font-size:15px">' + r.manda + '</span>') +
      kp('Ventilador auxiliar', d.vent ? fx(d.d.qv * 60) : '—', d.vent ? 'm³/min' : '') +
      kp(
        'Presión y motor',
        d.vent ? fx(d.d.dp) + ' Pa' : '—',
        d.vent ? fx(d.d.hp, d.d.hp % 1 ? 1 : 0) + ' HP' + (d.d.n > 1 ? ' × ' + d.d.n : '') : ''
      ) +
      '</div>';
    if (l.paso)
      h +=
        '<p><b>En aire de paso.</b> El equipo trabaja en un tramo por donde ya circula el aire de la mina: no lleva ducto ni ventilador auxiliar. Ese tramo debe llevar al menos lo que pide.</p>';
    else
      h +=
        '<p><b>' +
        NSIS[d.sis.sis] +
        '.</b> ' +
        d.sis.por[d.sis.sis]
          .filter(function (w) {
            return w[0] > 0;
          })
          .map(function (w) {
            return esc(w[1]);
          })
          .join('. ') +
        '.</p>';
    if (!l.paso && d.sis.sis !== 'difusion')
      h +=
        '<p class="note">Salida del ducto a no más de ' +
        fx(d.sis.sis === 'aspirante' ? d.sis.dAsp : d.sis.dImp, 1) +
        ' m del frente. ' +
        (d.rec ? 'Ducto recomendado: ' + (d.rec.n > 1 ? d.rec.n + ' × ' : '') + fx(d.rec.D, 1) + ' m.' : '') +
        (d.d ? ' Fuga total ' + fx(d.d.perd) + ' %.' : '') +
        '</p>';
    if (d.re)
      h +=
        '<p>Reingreso estimado tras el disparo: <b>' +
        fx(Math.ceil(d.re.t)) +
        ' min</b>. Mide CO, NO₂ y O₂ antes de entrar.</p>';
    h +=
      '<div class="fg" data-f="labor">' +
      txti('Nombre', 'n', l.n) +
      selc(
        'Toma aire de',
        'rama',
        l.rama,
        [['', 'Sin asignar']].concat(
          P.ramas
            .filter(function (b) {
              return vivR(b) || b.id === l.rama;
            })
            .map(function (b) {
              return [b.id, b.n];
            })
        ),
        'full'
      ) +
      inp('Ancho', 'w', l.w, 'm') +
      inp('Alto', 'h', l.h, 'm') +
      inp('Avance ciego', 'L', l.L, 'm') +
      inp('Personas', 'pers', l.pers) +
      inp('Temperatura', 'temp', l.temp, '°C') +
      selc('Explosivo', 'exp', l.exp || 'no', [
        ['no', 'Sin disparo'],
        ['emul', 'Emulsión o dinamita'],
        ['anfo', 'ANFO']
      ]) +
      inp('Carga por disparo', 'kg', l.kg, 'kg') +
      selc(
        'Ducto',
        'dt',
        l.dt || 'lona',
        E.DUCTOS.map(function (k) {
          return [k[0], k[1]];
        })
      ) +
      selc(
        'Diámetro',
        'D',
        l.D || '',
        [['', 'Automático']].concat(
          E.DIAM.map(function (k) {
            return [k, fx(k, 1) + ' m'];
          })
        )
      ) +
      inp('Fuga por 100 m', 'fuga', l.fuga == null ? 3 : l.fuga, '%') +
      mesI('Empieza', 'ini', l.ini) +
      mesI('Termina', 'fin', l.fin) +
      '</div>' +
      (l.et
        ? '<p class="note">' +
          (l.et === 'real'
            ? 'Frente tomado de los partes de voladura.'
            : l.et === 'inferido'
              ? 'Frente deducido del plano fechado y del relleno.'
              : '') +
          (l.et === 'diseno'
            ? 'Frente del diseño completo: no cuenta al elegir una fecha.'
            : ' Solo cuenta al elegir una fecha.') +
          '</p>'
        : '');
    h +=
      '<div data-f="labor">' +
      chk('Labor activa', 'act', l.act !== false) +
      chk('Hay gas en la roca', 'gas', l.gas) +
      chk('Mucho polvo o sílice', 'polvo', l.polvo) +
      '</div><h3>Equipos diésel</h3>';
    (l.eq || []).forEach(function (e, i) {
      h +=
        '<div class="fg c3" data-f="eq" data-i="' +
        i +
        '">' +
        txti('Equipo', 'n', e.n) +
        inp('Potencia', 'hp', e.hp, 'HP') +
        inp('Disponib.', 'dm', e.dm, '%') +
        inp('Utilización', 'fu', e.fu, '%') +
        '</div><button class="lk" data-a="deleq" data-i="' +
        i +
        '">Quitar equipo</button>';
    });
    h +=
      '<div class="row"><button class="btn g sm" data-a="addeq">Agregar equipo</button><button class="btn g sm" data-a="borrar">Borrar labor</button></div></div>';
    return h;
  }

  /* ---------- requerimiento y criterios ---------- */
  var NMN = window.NORMAS_MINA,
    NC = {};
  E.ESCALARES.forEach(function (k) {
    NC[k] = NMN.C[k].n + ' (' + NMN.C[k].u + ')';
  });
  var EST = { oficial: 'texto oficial', citado: 'citado por otra fuente', practica: 'práctica' };
  function rige(k) {
    return { int: 'Internacional', pais: cr.pais, igual: 'Ambos', mina: 'La mina', no: 'No aplica' }[cr.de[k]];
  }
  function origen(k) {
    var b = cr.bajo[k];
    return b
      ? tag('error', 'Bajo el mínimo legal de ' + cr.pais + ': ' + sv(b.v))
      : '<span class="note">' +
          esc(rige(k)) +
          (cr.de[k] === 'mina' || cr.de[k] === 'no' ? '' : ': ' + esc(cr.f[k]) + ' (' + EST[cr.est[k]] + ')') +
          '</span>';
  }
  function pisoT(k) {
    var p = NMN.piso(P.pais, k, P.msnm);
    return p ? sv(p.v) : '—';
  }
  function intT(k) {
    var i = NMN.C[k].int;
    return i ? sv(i.v) : '—';
  }
  function critF(k, n, ph) {
    return (
      '<label class="f" style="margin-top:9px">' +
      n +
      '<input data-k="' +
      k +
      '" inputmode="decimal" placeholder="' +
      ph +
      '" value="' +
      esc(sv(P.crit[k])) +
      '"></label>' +
      origen(k)
    );
  }
  function vReq() {
    var r = req,
      f = function (a, b, c) {
        return '<tr><td>' + a + '</td><td class="note">' + b + '</td><td class="r">' + fx(c) + '</td></tr>';
      };
    return (
      '<div class="two r"><div><div class="panel"><h2>Aire requerido: ' +
      fx(r.Q) +
      ' m³/min</h2><p class="note">' +
      fx(r.Q / 60, 1) +
      ' m³/s · ' +
      fx(r.Q * E.CFM) +
      ' cfm</p><div class="tw"><table><thead><tr><th>Componente</th><th>Cálculo</th><th class="r">m³/min</th></tr></thead><tbody>' +
      f('Personas', fx(r.N) + ' personas × ' + fx(r.F, 1) + ' m³/min a ' + fx(P.msnm) + ' msnm', r.QTr) +
      f(
        'Equipos diésel',
        r.QEqN > r.QEqE ? fx(r.hpn) + ' HP de placa × ' + fx(cr.hpn, 2) : fx(r.hp) + ' HP efectivos × ' + fx(cr.hp, 1),
        r.QEq
      ) +
      f('Temperatura', 'Labores a ' + fx(cr.tC) + ' °C o más: ' + fx(cr.vtemp) + ' m/min × sección', r.QTe) +
      f('Madera', 'Producción × factor por consumo de madera', r.QMa) +
      (r.usaEx ? f('Explosivo', 'Sin diésel, manda el aire para diluir el disparo', r.QEx) : '') +
      f('Fugas', fx(cr.fugas) + ' % de ' + fx(r.QT1), r.QFu) +
      '<tr><td><b>Total por la norma</b></td><td></td><td class="r"><b>' +
      fx(r.Qnorma) +
      '</b></td></tr>' +
      f('Comprobación por labores', 'Suma de lo que pide cada frente, más fugas', r.porLabores) +
      '</tbody></table></div><p class="note">Se usa el mayor de los dos totales' +
      (r.mandaLab ? ': aquí mandan las labores.' : '.') +
      '</p></div>' +
      '<div class="panel"><h2>Aire por labor</h2><div class="tw"><table><thead><tr><th>Labor</th><th class="r">Frente</th><th>Lo define</th><th>Sistema</th><th class="r">Ventilador</th><th class="r">Motor</th></tr></thead><tbody>' +
      deHoy()
        .map(function (l) {
          var d = LD[l.id];
          return (
            '<tr><td><button class="lk" data-ir="l:' +
            l.id +
            '">' +
            esc(l.n) +
            '</button>' +
            (!viv(l) ? ' ' + tag('n', 'Inactiva') : '') +
            '</td><td class="r">' +
            fx(d.r.q) +
            '</td><td>' +
            d.r.manda +
            '</td><td>' +
            NSIS[d.sis.sis] +
            '</td><td class="r">' +
            (d.vent ? fx(d.d.qv * 60) + ' m³/min · ' + fx(d.d.dp) + ' Pa' : '—') +
            '</td><td class="r">' +
            (d.vent ? fx(d.d.hp, d.d.hp % 1 ? 1 : 0) + ' HP' : '—') +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div><div class="row"><button class="btn g sm" data-a="addlab">Agregar labor</button></div></div>' +
      '<div class="panel"><h2>Sistema principal</h2>' +
      vMain() +
      '</div></div><div><div class="panel"><h2>Datos de la mina</h2>' +
      fMina() +
      '<div class="fg" data-f="mina" style="margin-top:9px">' +
      inp('Producción por guardia', 'tGuardia', P.tGuardia, 't') +
      inp('Consumo de madera', 'madera', P.madera, '%') +
      inp('Eficiencia del ventilador', 'eta', P.eta, '%') +
      inp('Horas al año', 'horas', P.horas) +
      '</div><div data-f="mina">' +
      chk('Hay gas en la roca', 'gasRoca', P.gasRoca) +
      '</div></div><div class="panel"><h2>Criterios</h2><p class="note">' +
      (cr.base === 'int'
        ? 'Rige el más exigente entre la referencia internacional y el mínimo legal de ' + cr.pais
        : 'Rige la ley de ' + cr.pais + '; donde no fija valor, la referencia internacional') +
      '. Escribe otro valor si tu mina exige más. <a href="../normas/">Ver todas las fuentes</a></p><div data-f="crit">' +
      critF('pers', 'Aire por persona (m³/min)', sv(E.porPersona(E.criterios(P.pais, {}, cr.base), P.msnm))) +
      E.ESCALARES.filter(function (k) {
        return cr.de[k] !== 'no';
      })
        .map(function (k) {
          return critF(k, NC[k], sv(E.criterios(P.pais, {}, cr.base)[k]));
        })
        .join('') +
      '</div><p class="note">' +
      esc(cr.ref) +
      '. Medición: trimestral en entradas y salidas principales y semestral en toda la mina (Chile, DS 132, art. 139)' +
      (NMN.PAIS[P.pais] && NMN.PAIS[P.pais].aforo ? '. ' + esc(cr.pais) + ': ' + esc(NMN.PAIS[P.pais].aforo) : '') +
      '.</p>' +
      '</div></div></div>'
    );
  }
  function vMain() {
    var m = 0;
    ventiladores().forEach(function (b) {
      var x = sol.ok && sol.ramas[b.id];
      if (x) m = Math.max(m, x.fan);
    });
    var zs = P.nodos
        .filter(function (n) {
          return n.sup;
        })
        .map(function (n) {
          return +n.z || 0;
        }),
      d = E.sistemaMain({
        Q: req.Q,
        dz: zs.length > 1 ? Math.max.apply(null, zs) - Math.min.apply(null, zs) : 0,
        hp: req.hp,
        nBocas: zs.length,
        gasRoca: P.gasRoca,
        frio: +P.tExt < 0,
        dp: m,
        nNiv: Object.keys(
          P.labores.reduce(function (o, l) {
            if (l.rama) o[l.rama] = 1;
            return o;
          }, {})
        ).length
      });
    return (
      '<p><b>' +
      {
        natural: 'Tiro natural con respaldo',
        una: 'Falta una segunda boca',
        soplante: 'Soplante: el ventilador empuja aire fresco',
        aspirante: 'Aspirante: el ventilador extrae por la chimenea'
      }[d.sis] +
      '.</b></p>' +
      d.por
        .map(function (t) {
          return '<p>' + esc(t) + '</p>';
        })
        .join('')
    );
  }

  /* ---------- equilibrio automático ----------
   1) quita ventilador principal y reguladores, 2) impone en cada tramo con labores el aire que necesita, 3) la presión que falte en el peor circuito es la del ventilador,
   4) en los demás la diferencia se convierte en regulador, 5) se comprueba resolviendo la red completa. */
  function tomas() {
    var t = {};
    P.labores.forEach(function (l) {
      if (!viv(l) || !l.rama) return;
      var d = LD[l.id];
      t[l.rama] = (t[l.rama] || 0) + Math.max(d.r.q, d.vent ? d.d.qv * 60 * 1.3 : 0);
    });
    return t;
  }
  function equilibrar() {
    if (S.fecha) {
      toast('El equilibrio automático trabaja con el diseño completo. Vuelve a «Todo el diseño» para usarlo.');
      return;
    }
    var t = tomas(),
      ks = Object.keys(t);
    if (!ks.length) {
      toast('Asigna primero cada labor al tramo que le da aire');
      return;
    }
    var s = ks.reduce(function (a, k) {
        return a + t[k];
      }, 0),
      f = Math.max(1, (req.Q * 1.02) / s),
      prin =
        S.sel && S.sel.t === 'r' && rama(S.sel.id).fan
          ? rama(S.sel.id)
          : ventiladores().filter(function (b) {
              return !t[b.id];
            })[0];
    if (!prin) {
      /* sin ventilador: el tramo que llega a la boca más alta */ var bs = P.nodos
        .filter(function (n) {
          return n.sup;
        })
        .sort(function (a, b) {
          return (+b.z || 0) - (+a.z || 0);
        })[0];
      prin =
        bs &&
        P.ramas.filter(function (b) {
          return (b.a === bs.id || b.b === bs.id) && !t[b.id];
        })[0];
    }
    if (!prin) {
      toast('Marca una boca en superficie y conéctala con un tramo para el ventilador');
      return;
    }
    foto();
    var antes = JSON.stringify(P);
    P.ramas.forEach(function (b) {
      if (b.autoRx) {
        delete b.Rx;
        delete b.autoRx;
      }
    });
    var net = redCalc(true);
    net.ramas.forEach(function (b) {
      if (b.id === prin.id) b.fan = null;
      if (t[b.id]) {
        b.fan = { tipo: 'fijo', q: (t[b.id] * f) / 60 };
        b.cerr = false;
      }
    });
    function falla(m) {
      P = JSON.parse(antes);
      hist.pop();
      calcular();
      pinta();
      toast(m);
    }
    /* el tiro natural cambia con el clima: se dimensiona sin él, salvo que juegue en contra */
    var z = E.resolver(net, Object.assign(op(), { tExt: P.tInt })),
      zn = E.resolver(net, op()),
      pk = function (y) {
        return y.ok
          ? Math.max.apply(
              null,
              ks.map(function (k) {
                return y.ramas[k].fan;
              })
            )
          : -1;
      };
    if (z.ok && pk(zn) > pk(z)) z = zn;
    if (!z.ok) {
      falla('No se pudo equilibrar: ' + z.err[0]);
      return;
    }
    /* sentido: el aire de las labores va hacia el ventilador; si el resultado sale al revés, invierte el tramo */
    var qp = z.ramas[prin.id].q;
    if (Math.abs(qp) < 1e-4) {
      falla(
        'El tramo del ventilador no recibe el aire de las labores. Selecciona otro tramo para el ventilador y repite.'
      );
      return;
    }
    if (qp < 0) {
      var u = prin.a;
      prin.a = prin.b;
      prin.b = u;
      qp = -qp;
    }
    var pm = Math.max.apply(
      null,
      ks.map(function (k) {
        return z.ramas[k].fan;
      })
    );
    if (!(pm > 0)) pm = 50;
    ks.forEach(function (k) {
      var e = pm - z.ramas[k].fan,
        q = z.ramas[k].q;
      if (e > 2) {
        rama(k).Rx = +((+rama(k).Rx || 0) + e / (q * q)).toPrecision(4);
        rama(k).autoRx = true;
      }
    });
    prin.fan = Object.assign({ tipo: 'curva' }, E.curvaDe(qp, pm));
    esc0 = { off: {}, s: {}, cerr: {} };
    calcular();
    var mal = ks.filter(function (k) {
      return !sol.ok || Math.abs(sol.ramas[k].qmin) < t[k] * f * 0.97;
    }).length;
    if (mal) {
      falla(
        'Esta red tiene más de un camino principal y el equilibrio automático no llega al reparto. Ajusta los reguladores a mano.'
      );
      return;
    }
    S.sel = { t: 'r', id: prin.id };
    S.tab = 'modelo';
    cambia();
    toast(
      'Red equilibrada: ' +
        fx(qp * 60) +
        ' m³/min a ' +
        fx(pm) +
        ' Pa, sin contar con el tiro natural. ' +
        (P.ramas.filter(function (b) {
          return b.autoRx;
        }).length || 'Sin') +
        ' regulador(es).'
    );
  }

  /* ---------- simular ---------- */
  function vSim() {
    var fs = ventiladores(),
      h =
        '<div class="panel"><h2>¿Qué pasa si…?</h2><p class="note">Cambia un ventilador o una puerta y mira el efecto al instante. El diseño guardado no se toca.</p>';
    fs.forEach(function (b) {
      h +=
        '<div style="border-top:1px solid var(--line2);padding:8px 0"><label class="ck"><input type="checkbox" data-sim="off" data-id="' +
        b.id +
        '"' +
        (esc0.off[b.id] ? '' : ' checked') +
        '>' +
        esc(b.n) +
        ': ventilador encendido</label>' +
        (b.fan.tipo === 'curva' && !esc0.off[b.id]
          ? '<label class="f">Velocidad: <b>' +
            (esc0.s[b.id] || b.fan.s || 100) +
            ' %</b><input type="range" min="40" max="110" data-sim="s" data-id="' +
            b.id +
            '" value="' +
            (esc0.s[b.id] || b.fan.s || 100) +
            '"></label>'
          : '') +
        '</div>';
    });
    if (
      fs.some(function (b) {
        return b.fan.tipo === 'curva';
      })
    )
      h +=
        '<div class="row" style="margin-bottom:10px"><button class="btn sm" data-a="velmin">Buscar la velocidad mínima</button></div>' +
        (S.vm && S.vm.s === esc0.s[S.vm.id] ? '<p>' + esc(S.vm.t) + '</p>' : '');
    else if (fs.length) h += '<p class="note">Pasa el ventilador a curva en Modelo para probar velocidades.</p>';
    h +=
      '<label class="f">Cerrar o abrir una puerta en<select data-sim="cerr"><option value="">Elige un tramo</option>' +
      P.ramas
        .map(function (b) {
          var c = esc0.cerr[b.id] != null ? esc0.cerr[b.id] : b.cerr;
          return '<option value="' + b.id + '">' + esc(b.n) + (c ? ' (cerrado: abrir)' : '') + '</option>';
        })
        .join('') +
      '</select></label>';
    if (escena() && sol.ok) {
      var base = E.resolver(redCalc(true), op());
      h +=
        '<div class="tw"><table><thead><tr><th>Labor</th><th class="r">Antes</th><th class="r">Ahora</th><th></th></tr></thead><tbody>' +
        P.labores
          .filter(function (l) {
            return viv(l) && l.rama;
          })
          .map(function (l) {
            var a = base.ok ? Math.abs(base.ramas[l.rama].qmin) : NaN,
              n = sol.ramas[l.rama] ? Math.abs(sol.ramas[l.rama].qmin) : 0,
              q = LD[l.id].vent ? LD[l.id].d.qv * 60 : LD[l.id].r.q;
            return (
              '<tr><td>' +
              esc(l.n) +
              '</td><td class="r">' +
              fx(a) +
              '</td><td class="r">' +
              fx(n) +
              '</td><td>' +
              tag(
                n < q ? 'error' : n < q * 1.3 - 1 ? 'aviso' : 'ok',
                n < q ? 'Sin aire suficiente' : n < q * 1.3 - 1 ? 'Margen bajo' : 'Cubierta'
              ) +
              '</td></tr>'
            );
          })
          .join('') +
        '</tbody></table></div>';
      var w = 0,
        w0 = 0;
      fs.forEach(function (b) {
        if (sol.ramas[b.id]) w += Math.max(0, sol.ramas[b.id].fan * sol.ramas[b.id].q);
        if (base.ok) w0 += Math.max(0, base.ramas[b.id].fan * base.ramas[b.id].q);
      });
      var dif = E.energia(Math.abs(w - w0), P).usd;
      h +=
        '<p>Potencia del aire: ' +
        fx(w0 / 1000, 1) +
        ' → ' +
        fx(w / 1000, 1) +
        ' kW. ' +
        (Math.abs(w - w0) < 1
          ? ''
          : 'A lo largo del año ' +
            (w < w0 ? 'ahorra ' : 'cuesta ') +
            fx(dif) +
            ' USD en energía' +
            (w < w0 ? ', si las labores siguen cubiertas.' : ' más.')) +
        '</p><div class="row"><button class="btn g sm" data-a="volver">Volver al diseño</button></div>';
    } else if (!sol.ok)
      h +=
        '<p>' +
        tag('error', 'Sin solución') +
        ' ' +
        esc(sol.err[0]) +
        '</p><button class="btn g sm" data-a="volver">Volver al diseño</button>';
    h +=
      '</div><div class="panel"><h2>Gases en el tiempo</h2><div class="fg" id="gasF">' +
      selc(
        'Evento',
        'ev',
        S.ev || 'disp',
        [
          ['disp', 'Disparo en una labor'],
          ['humo', 'Humo en un tramo']
        ],
        'full'
      ) +
      (S.ev === 'humo'
        ? selc(
            'Tramo',
            'gr',
            S.gr || (P.ramas[0] || {}).id,
            P.ramas.map(function (b) {
              return [b.id, b.n];
            }),
            'full'
          ) +
          inp('CO que emite', 'gm', S.gm == null ? 0.5 : S.gm, 'm³/min') +
          inp('Duración', 'gd', S.gd == null ? 30 : S.gd, 'min')
        : selc(
            'Labor',
            'gl',
            S.gl || (deHoy()[0] || {}).id,
            deHoy()
              .filter(function (l) {
                return l.rama;
              })
              .map(function (l) {
                return [l.id, l.n];
              }),
            'full'
          ) +
          inp('Explosivo', 'gk', S.gk == null ? (labor(S.gl) || P.labores[0] || {}).kg || '' : S.gk, 'kg') +
          inp('CO por kg', 'gc', S.gc == null ? 40 : S.gc, 'litros')) +
      '</div><div class="row"><button class="btn" data-a="gas">Simular</button></div>';
    if (S.gas) {
      var g = S.gas.g,
        T = g.t.length - 1;
      h +=
        '<label class="f" style="margin-top:12px">Minuto <b id="gmin">' +
        fx(g.t[S.gi].t / 60, 1) +
        '</b><input type="range" id="gt" min="0" max="' +
        T +
        '" value="' +
        S.gi +
        '"></label><button class="btn g sm" data-a="play">' +
        (S.play ? 'Pausar' : 'Reproducir') +
        '</button>' +
        grafGas() +
        '<div class="tw"><table><thead><tr><th>Tramo</th><th class="r">CO máx. (ppm)</th><th class="r">Limpio desde</th></tr></thead><tbody>' +
        P.ramas
          .filter(function (b) {
            return g.ramas[b.id] && g.ramas[b.id].max >= 1;
          })
          .sort(function (a, b) {
            return g.ramas[b.id].max - g.ramas[a.id].max;
          })
          .map(function (b) {
            var r = g.ramas[b.id];
            return (
              '<tr><td><button class="lk" data-ir="r:' +
              b.id +
              '">' +
              esc(b.n) +
              '</button></td><td class="r">' +
              fx(r.max) +
              '</td><td class="r">' +
              (r.ini == null
                ? 'No pasa el límite'
                : r.limpio
                  ? fx(Math.ceil(r.fin / 60)) + ' min'
                  : 'Más de ' + fx(g.T / 60) + ' min') +
              '</td></tr>'
            );
          })
          .join('') +
        '</tbody></table></div><p class="note">' +
        (S.gas.lab
          ? 'En la labor misma el reingreso estimado es de ' +
            fx(Math.ceil(LD[S.gas.lab] && S.gas.re ? S.gas.re.t : 0)) +
            ' min. '
          : '') +
        'Límite usado: ' +
        S.gas.lim +
        ' ppm de CO. ' +
        (S.gas.lab
          ? ''
          : 'El humo de un incendio también empuja el aire por calor y puede invertir el flujo: eso aún no se simula. ') +
        'El ingreso solo se autoriza midiendo.</p>';
    }
    return h + '</div>';
  }
  /* menor velocidad común que mantiene cubiertas las labores y el total de la mina */
  function velMin() {
    var fs = ventiladores().filter(function (b) {
      return b.fan.tipo === 'curva' && !esc0.off[b.id];
    });
    if (!fs.length) {
      toast('Enciende un ventilador de curva');
      return;
    }
    var t = tomas(),
      ks = Object.keys(t),
      r = null,
      falta = '';
    if (!ks.length) {
      toast('Asigna primero cada labor al tramo que le da aire');
      return;
    }
    /* se exige con y sin tiro natural: cambia con el clima y no se puede contar con él */
    function prueba(v) {
      var c = redCalc();
      c.ramas.forEach(function (b) {
        if (
          b.fan &&
          b.fan.tipo === 'curva' &&
          fs.some(function (f) {
            return f.id === b.id;
          })
        )
          b.fan = Object.assign({}, rama(b.id).fan, { s: v });
      });
      return [op(), Object.assign(op(), { tExt: P.tInt })].every(function (o) {
        r = E.resolver(c, o);
        if (!r.ok) {
          falta = 'la red no tiene solución';
          return false;
        }
        var k = ks.filter(function (k) {
          return !r.ramas[k] || Math.abs(r.ramas[k].qmin) < t[k] - 0.5;
        })[0];
        if (k) {
          falta = 'falta aire en ' + (rama(k) || {}).n;
          return false;
        }
        if (r.entra * 60 < req.Q - 0.5) {
          falta = 'el total de la mina baja de lo requerido';
          return false;
        }
        return true;
      });
    }
    var v = E.velMin(prueba);
    if (v == null) {
      toast('Ni al 110 % alcanza: ' + falta);
      return;
    }
    if (v > 40) prueba(v - 1);
    else falta = '';
    fs.forEach(function (b) {
      esc0.s[b.id] = v;
    });
    S.vm = {
      id: fs[0].id,
      s: v,
      t:
        'Mínimo: ' +
        v +
        ' %, unos ' +
        fx(v * 0.6) +
        ' Hz en red de 60 Hz. ' +
        (falta ? 'Por debajo, ' + falta + '.' : 'Es el límite inferior del variador.') +
        ' Vale también sin tiro natural.'
    };
    S.gas = null;
    calcular();
    pinta();
  }
  function grafGas() {
    var g = S.gas.g,
      ids = P.ramas
        .filter(function (b) {
          return g.ramas[b.id] && g.ramas[b.id].max >= 1;
        })
        .sort(function (a, b) {
          return g.ramas[b.id].max - g.ramas[a.id].max;
        })
        .slice(0, 3);
    if (!ids.length) return '';
    var W = 340,
      H = 170,
      l = 40,
      b = 22,
      m =
        Math.max.apply(
          null,
          ids.map(function (k) {
            return Math.max.apply(
              null,
              g.t.map(function (f) {
                return f.c[k.id] || 0;
              })
            );
          })
        ) * 1.08 || 1,
      X = function (i) {
        return l + ((W - l - 6) * i) / (g.t.length - 1);
      },
      Y = function (v) {
        return H - b - (H - b - 8) * Math.min(1, v / m);
      },
      co = ['var(--accent)', 'var(--warm)', 'var(--mute)'];
    return (
      '<svg viewBox="0 0 ' +
      W +
      ' ' +
      (H + ids.length * 15) +
      '" width="100%" role="img" aria-label="CO en el tiempo"><path d="M' +
      l +
      ' 8V' +
      (H - b) +
      'H' +
      (W - 6) +
      '" fill="none" stroke="var(--line)"/>' +
      (S.gas.lim < m
        ? '<path d="M' + l + ' ' + Y(S.gas.lim) + 'H' + (W - 6) + '" stroke="var(--bad)" stroke-dasharray="4 4"/>'
        : '') +
      ids
        .map(function (k, i) {
          return (
            '<path d="' +
            g.t
              .map(function (f, j) {
                return (j ? 'L' : 'M') + X(j).toFixed(1) + ' ' + Y(f.c[k.id] || 0).toFixed(1);
              })
              .join('') +
            '" fill="none" stroke="' +
            co[i] +
            '" stroke-width="2"/><path d="M' +
            l +
            ' ' +
            (H + i * 15 + 4) +
            'h16" stroke="' +
            co[i] +
            '" stroke-width="3"/><text x="' +
            (l + 22) +
            '" y="' +
            (H + i * 15 + 8) +
            '">' +
            esc(k.n) +
            '</text>'
          );
        })
        .join('') +
      '<path id="gcur" d="M' +
      X(S.gi) +
      ' 8V' +
      (H - b) +
      '" stroke="var(--ink)"/><text x="' +
      (l - 4) +
      '" y="16" text-anchor="end">' +
      fx(m) +
      '</text><text x="' +
      (l - 4) +
      '" y="' +
      (H - b) +
      '" text-anchor="end">0</text><text x="' +
      (W - 6) +
      '" y="' +
      (H - 7) +
      '" text-anchor="end">' +
      fx(g.T / 60) +
      ' min</text><text x="' +
      l +
      '" y="' +
      (H - 7) +
      '">CO, ppm</text></svg>'
    );
  }
  function simGas() {
    if (!sol.ok) {
      toast('La red no tiene solución: ' + sol.err[0]);
      return;
    }
    var f = [],
      o = {},
      lim = cr.co,
      T = 3600;
    if (S.ev === 'humo') {
      var r = S.gr || P.ramas[0].id,
        q = (S.gm == null ? 0.5 : +S.gm) / 60,
        d = (S.gd == null ? 30 : +S.gd) * 60;
      f = [
        {
          rama: r,
          m3s: function (t) {
            return t < d ? q : 0;
          }
        }
      ];
      T = Math.max(3600, d * 2);
    } else {
      var l =
        labor(S.gl) ||
        P.labores.filter(function (k) {
          return k.rama;
        })[0];
      if (!l || !l.rama) {
        toast('Asigna la labor a un tramo');
        return;
      }
      var kg = S.gk == null || S.gk === '' ? +l.kg : +S.gk,
        lk = S.gc == null || S.gc === '' ? 40 : +S.gc;
      if (!(kg > 0)) {
        toast('Indica los kilos de explosivo');
        return;
      }
      var A0 = area(l),
        qf = LD[l.id].r.q / 60,
        fu = E.fuenteDisparo({ A: A0, qf: qf, L: +l.L || 15, kg: kg, lkg: lk });
      o.lab = l.id;
      o.re = E.reingreso({ A: A0, L: l.L, qf: qf, kg: kg, lkg: lk, lim: lim });
      o.t0 = 0;
      o.cf = function (t) {
        return o.re.c0 * Math.exp((-t * qf) / o.re.V0);
      };
      f = [{ rama: l.rama, m3s: fu }];
      T = Math.max(3600, Math.min(14400, Math.ceil((o.re.t * 60 * 1.6) / 600) * 600));
    }
    var net = redCalc();
    o.g = E.gases(net, sol, f, { T: T, dt: T > 7200 ? 3 : 2, lim: lim });
    o.lim = lim;
    S.gas = o;
    S.gi = 0;
    S.color = 'gas';
    $('#cmod').value = 'gas';
    S.play = !matchMedia('(prefers-reduced-motion:reduce)').matches;
    pinta();
    anima();
  }
  var aT;
  function anima() {
    clearTimeout(aT);
    if (!S.play || !S.gas || S.tab !== 'sim') return;
    if (S.gi >= S.gas.g.t.length - 1) {
      S.play = false;
      lateral();
      return;
    }
    irGas(S.gi + 1);
    aT = setTimeout(anima, 90);
  }
  function irGas(i) {
    S.gi = i;
    var g = $('#gt');
    if (g) g.value = i;
    var m = $('#gmin');
    if (m) m.textContent = fx(S.gas.g.t[i].t / 60, 1);
    var c = $('#gcur');
    if (c) {
      var x = 40 + ((340 - 46) * i) / (S.gas.g.t.length - 1);
      c.setAttribute('d', 'M' + x + ' 8V148');
    }
    V.pinta();
  }

  /* ---------- control diario ---------- */
  function estaciones() {
    var e = [];
    P.labores.forEach(function (l) {
      if (viv(l))
        e.push({
          k: 'L:' + l.id,
          n: l.n,
          t: 'Frente',
          q: LD[l.id].r.q,
          A: area(l),
          vmin: l.exp === 'anfo' ? cr.vanfo : cr.vmin,
          vent: LD[l.id].vent
        });
    });
    P.ramas.forEach(function (b) {
      var a = nodo(b.a),
        z = nodo(b.b);
      if (!a || !z) return;
      var x = sol.ok && sol.ramas[b.id],
        bo = !!a.sup !== !!z.sup;
      if (bo || b.fan || b.est)
        e.push({
          k: 'R:' + b.id,
          n: b.n,
          t: bo && x && Math.abs(x.q) > 1e-3 ? ((a.sup ? x.q > 0 : x.q < 0) ? 'Entrada' : 'Salida') : 'Vía',
          q: x ? Math.abs(x.qmin) : 0,
          A: E.area(b),
          vent: !!b.fan,
          vmax: b.forma === 'circ' ? 1200 : null
        });
    });
    return e;
  }
  function vivas() {
    return A.filter(function (a) {
      return !a.anul;
    });
  }
  function ultima(k, f) {
    return vivas()
      .filter(function (a) {
        return a.est === k && (!f || a.fecha === f);
      })
      .sort(function (a, b) {
        return a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : b.ts - a.ts;
      })[0];
  }
  var fCtl = null;
  function estadoEst(k) {
    var u = ultima(k, fCtl || hoy());
    return u ? E.evalua(u, u.plan, cr) : { niv: 'n', al: [] };
  }
  function vCtl() {
    fCtl = fCtl || hoy();
    var es = estaciones(),
      md = es.map(function (e) {
        return { e: e, u: ultima(e.k, fCtl), s: estadoEst(e.k) };
      }),
      n = md.filter(function (x) {
        return x.s.niv !== 'n';
      }).length,
      en = 0,
      sa = 0,
      ce = 0,
      cs = 0,
      te = 0,
      ts = 0;
    md.forEach(function (x) {
      if (x.e.t === 'Entrada') te++;
      if (x.e.t === 'Salida') ts++;
      if (x.s.q == null) return;
      if (x.e.t === 'Entrada') {
        en += x.s.q;
        ce++;
      }
      if (x.e.t === 'Salida') {
        sa += x.s.q;
        cs++;
      }
    });
    var bal = ce && ce === te && cs === ts && cs ? (Math.abs(en - sa) / Math.max(en, sa)) * 100 : null,
      mal = md.filter(function (x) {
        return x.s.niv === 'error';
      }).length;
    var h =
      '<div class="panel"><div class="phd"><h2>Control del día</h2><input type="date" id="fctl" value="' +
      fCtl +
      '" max="' +
      hoy() +
      '" aria-label="Fecha" style="background:var(--surface);border:1px solid var(--line);border-radius:6px;padding:5px 8px"></div><div class="kp">' +
      kp('Estaciones medidas', n + ' de ' + es.length, '', n === es.length && n ? 'ok' : '') +
      kp('Para actuar', mal, '', mal ? 'bad' : '') +
      kp(
        'Entra y sale',
        bal == null ? '—' : fx(bal, 1),
        bal == null ? '' : '% dif.',
        bal == null ? '' : bal > cr.balance ? 'bad' : 'ok'
      ) +
      kp('Entrada medida', ce ? fx(en) : '—', ce ? 'm³/min' : '') +
      '</div>' +
      (bal == null
        ? '<p class="note">El balance aparece cuando todas las entradas y salidas del día tienen aforo.</p>'
        : '');
    h += md
      .map(function (x) {
        var e = x.e,
          u = x.u;
        return (
          '<div style="border-top:1px solid var(--line2);padding:9px 0"><div class="phd"><button class="lk" data-est="' +
          e.k +
          '" style="flex:1">' +
          esc(e.n) +
          '</button>' +
          tag(x.s.niv) +
          '</div><p class="note">' +
          e.t +
          '. ' +
          (u
            ? (x.s.q != null ? fx(x.s.q) + ' de ' + fx(u.plan.q) + ' m³/min. ' : '') +
              (u.co !== '' && u.co != null ? 'CO ' + sv(u.co) + ' ppm. ' : '') +
              (u.o2 !== '' && u.o2 != null ? 'O₂ ' + sv(u.o2) + ' %. ' : '') +
              esc(u.turno) +
              ', ' +
              esc(u.quien)
            : (e.t === 'Frente' ? 'Requiere ' : 'Diseño: ') + fx(e.q) + ' m³/min') +
          '</p>' +
          x.s.al
            .map(function (a) {
              return '<p style="font-size:13.5px">' + esc(a.t) + '</p>';
            })
            .join('') +
          (u && u.acc ? '<p class="note">Acción: ' + esc(u.acc) + '</p>' : '') +
          '</div>'
        );
      })
      .join('');
    h +=
      '<div class="row"><button class="btn" data-est="' +
      ((
        (
          md.filter(function (x) {
            return x.s.niv === 'n';
          })[0] ||
          md[0] ||
          {}
        ).e || {}
      ).k || '') +
      '"' +
      (es.length && escribe() ? '' : ' disabled') +
      '>Registrar medición</button><button class="btn g" data-a="aforos"' +
      (es.length && escribe() ? '' : ' disabled') +
      '>Cargar archivo</button><button class="btn g" data-a="csv">Descargar CSV</button></div></div>';
    var an = es
      .filter(function (e) {
        return e.k[0] === 'L' || e.vent;
      })
      .map(function (e) {
        return { e: e, a: anticipa(e) };
      })
      .filter(function (x) {
        return x.a.length;
      });
    if (an.length)
      h +=
        '<div class="panel"><h2>Para anticipar</h2><ul class="al">' +
        an
          .map(function (x) {
            return (
              '<li>' +
              tag('aviso') +
              '<span><b>' +
              esc(x.e.n) +
              '.</b> ' +
              esc(x.a.join('. ')) +
              '. Revisa ducto, ventilador y puertas.</span></li>'
            );
          })
          .join('') +
        '</ul></div>';
    return h + contraste(es) + '<div class="panel"><h2>Últimos 30 días</h2>' + tend(es) + '</div>';
  }
  /* calibración: última medición de cada vía (90 días) contra lo que calcula el modelo hoy */
  function pares(es) {
    if (!sol.ok) return [];
    var d = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10);
    return es
      .map(function (e) {
        if (e.k[0] !== 'R') return null;
        var u = vivas()
            .filter(function (a) {
              return a.est === e.k && a.fecha >= d && a.v !== '' && a.v != null;
            })
            .sort(function (a, b) {
              return a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : b.ts - a.ts;
            })[0],
          x = sol.ramas[e.k.slice(2)];
        if (!u || !x) return null;
        var q = E.evalua(u, u.plan, cr).q,
          m = Math.abs(x.qmin);
        return q == null || m < 1 ? null : { n: e.n, k: e.k, q: q, m: m, f: u.fecha, p: ((q - m) / m) * 100 };
      })
      .filter(Boolean);
  }
  function textoAjuste(j) {
    return (
      'Diferencia media de ' +
      fx(j.medio, 1) +
      ' % en ' +
      j.n +
      (j.n === 1 ? ' vía' : ' vías') +
      '; ' +
      j.dentro +
      ' de ' +
      j.n +
      ' dentro de ±15 %. ' +
      (j.n < 5
        ? 'Con cinco vías o más el resultado ya dice algo de toda la red.'
        : Math.abs(j.sesgo) > 5
          ? 'En conjunto la mina mueve ' +
            (j.sesgo > 0 ? 'más' : 'menos') +
            ' aire que el modelo (' +
            fx(j.sesgo, 1) +
            ' %).'
          : 'No hay una desviación de conjunto.')
    );
  }
  function contraste(es) {
    var f = pares(es);
    if (!f.length) return '';
    var j = E.ajuste(f),
      mal = j.n - j.dentro;
    return (
      '<div class="panel"><h2>Modelo contra mina</h2><p>' +
      textoAjuste(j) +
      '</p><div class="tw"><table><thead><tr><th>Vía</th><th class="r">Medido</th><th class="r">Modelo</th><th class="r">Diferencia</th></tr></thead><tbody>' +
      f
        .map(function (x) {
          return (
            '<tr><td><button class="lk" data-ir="r:' +
            x.k.slice(2) +
            '">' +
            esc(x.n) +
            '</button></td><td class="r">' +
            fx(x.q) +
            '</td><td class="r">' +
            fx(x.m) +
            '</td><td class="r">' +
            tag(Math.abs(x.p) > 15 ? 'error' : 'ok', (x.p > 0 ? '+' : '') + fx(x.p) + ' %') +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div><p class="note">' +
      (mal
        ? 'Con más de 15 % de diferencia, revisa la sección medida, el tipo de pared, las puertas y las fugas antes de confiar en el modelo. '
        : '') +
      'Último aforo de cada vía en 90 días contra el modelo de hoy. Caudales en m³/min.</p></div>'
    );
  }
  /* aforos desde archivo: plantilla, revisión y guardado */
  var imp = null;
  function dAfo() {
    dlg(
      '<h2>Cargar mediciones</h2><p>Trae los aforos de la libreta o del instrumento en un archivo CSV. Nada se guarda hasta que lo revises.</p><div class="row"><button class="btn" data-a="afoabrir">Elegir archivo</button><button class="btn g" data-a="afoplan">Descargar plantilla</button><button class="btn g" data-a="cerrar">Cancelar</button></div><p class="note" style="margin-top:12px">La plantilla ya trae tus estaciones. Se necesitan fecha, estación y al menos una medición. Lee velocidad en m/min, m/s o ft/min y caudal en m³/min, m³/s o cfm, según el título de la columna. Desde Excel, guarda como CSV.</p>'
    );
  }
  function afoPlan() {
    var q = function (s) {
      s = String(s);
      if (/^[=+\-@]/.test(s)) s = "'" + s;
      return '"' + s.replace(/"/g, '""') + '"';
    };
    bajarF(
      'plantilla_aforos.csv',
      '\ufefffecha;turno;estacion;velocidad_m_min;seccion_m2;o2_pct;co_ppm;no2_ppm;temp_c;bulbo_humedo_c;accion;midio\r\n' +
        estaciones()
          .map(function (e) {
            return [hoy(), 'Día', q(e.n), '', sv(+e.A.toFixed(2)), '', '', '', '', '', '', ''].join(';');
          })
          .join('\r\n'),
      'text/csv'
    );
  }
  function leeAfo(f) {
    if (f.size > 3e6) {
      toast('El archivo pasa de 3 MB');
      return;
    }
    if (/\.xlsx?$/i.test(f.name)) {
      toast('Es un libro de Excel: guárdalo como CSV y vuelve a cargarlo');
      return;
    }
    var r = new FileReader();
    r.onload = function () {
      var t;
      try {
        t = new TextDecoder('utf-8', { fatal: true }).decode(r.result);
      } catch (e) {
        t = new TextDecoder('windows-1252').decode(r.result);
      }
      var es = estaciones(),
        x = E.leerAforos(t, es, hoy());
      if (x.err) {
        toast(x.err);
        return;
      }
      var K = function (a) {
          return [a.est, a.fecha, a.turno]
            .concat(
              ['v', 'A', 'o2', 'co', 'no2', 'co2', 'h2s', 'temp', 'bh', 'dpm'].map(function (k) {
                return a[k] === '' || a[k] == null ? '' : (+a[k]).toFixed(1);
              })
            )
            .join('|');
        },
        ya = {},
        id = {};
      A.forEach(function (a) {
        ya[K(a)] = 1;
        id[a.id] = 1;
      });
      var n0 = x.filas.length,
        pl = {};
      es.forEach(function (e) {
        pl[e.k] = { q: +e.q.toFixed(1), vmin: e.vmin || 0 };
        if (e.vmax) pl[e.k].vmax = e.vmax;
      });
      x.filas = x.filas.filter(function (o) {
        var k = K(o);
        if (ya[k] || (o.idA && id[o.idA])) return false;
        ya[k] = 1;
        delete o.idA;
        o.plan = Object.assign({}, pl[o.est]);
        return true;
      });
      x.rep = n0 - x.filas.length;
      x.nom = f.name;
      imp = x;
      revAfo();
    };
    r.readAsArrayBuffer(f);
  }
  function revAfo() {
    var x = imp,
      n = x.filas.length,
      c = { ok: 0, aviso: 0, error: 0, n: 0 },
      sq = x.filas.filter(function (o) {
        return !o.quien;
      }).length,
      q = '';
    try {
      q = localStorage.getItem(LQ) || '';
    } catch (z) {}
    x.filas.forEach(function (o) {
      c[E.evalua(o, o.plan, cr).niv]++;
    });
    var es = {};
    x.filas.forEach(function (o) {
      es[o.est] = 1;
    });
    var ig = [
      x.rep ? x.rep + (x.rep === 1 ? ' ya estaba guardada' : ' ya estaban guardadas') : '',
      x.vacias ? x.vacias + ' sin datos' : '',
      x.anuladas ? x.anuladas + (x.anuladas === 1 ? ' anulada' : ' anuladas') : ''
    ].filter(Boolean);
    dlg(
      '<h2>Revisar mediciones</h2>' +
        (n
          ? '<p><b>' +
            n +
            (n === 1 ? ' medición lista' : ' mediciones listas') +
            '</b> en ' +
            Object.keys(es).length +
            ' ' +
            (Object.keys(es).length === 1 ? 'estación' : 'estaciones') +
            ', del ' +
            x.filas[0].fecha +
            ' al ' +
            x.filas[n - 1].fecha +
            '.</p><p>' +
            tag('ok') +
            ' ' +
            c.ok +
            ' &nbsp; ' +
            tag('aviso') +
            ' ' +
            c.aviso +
            ' &nbsp; ' +
            tag('error') +
            ' ' +
            c.error +
            '</p>'
          : '<p>No hay mediciones nuevas en este archivo.</p>') +
        (ig.length ? '<p class="note">Se omiten: ' + ig.join(', ') + '.</p>' : '') +
        (x.mal.length
          ? '<h2 style="margin-top:12px">' +
            x.mal.length +
            (x.mal.length === 1 ? ' fila no se puede usar' : ' filas no se pueden usar') +
            '</h2><ul class="al">' +
            x.mal
              .slice(0, 8)
              .map(function (m) {
                return (
                  '<li><span>Fila ' +
                  m.f +
                  (m.n ? ', ' + esc(m.n.slice(0, 40)) : '') +
                  ': ' +
                  esc(m.t) +
                  '.</span></li>'
                );
              })
              .join('') +
            '</ul>' +
            (x.mal.length > 8 ? '<p class="note">Y ' + (x.mal.length - 8) + ' más.</p>' : '')
          : '') +
        '<form id="af">' +
        (sq
          ? '<label class="f full">Quién midió (' +
            (sq === n ? 'el archivo no lo dice' : sq + ' filas sin nombre') +
            ')<input data-k="quien" maxlength="60" required value="' +
            esc(q) +
            '"></label>'
          : '') +
        (n ? '<p class="note">Se comparan con el aire que el modelo pide hoy.</p>' : '') +
        '<div class="row">' +
        (n ? '<button class="btn">Guardar ' + n + '</button>' : '') +
        '<button type="button" class="btn g" data-a="aforos">Elegir otro</button><button type="button" class="btn g" data-a="cerrar">Cancelar</button></div></form>'
    );
  }
  async function guardaAfo(quien) {
    var x = imp;
    if (!x || !x.filas.length) return;
    imp = null;
    var t = Date.now(),
      L = x.filas.map(function (o, i) {
        return Object.assign(o, {
          id: uid('a') + i.toString(36),
          ts: t + i,
          uid: S.uid || null,
          quien: o.quien || quien,
          orig: 'archivo'
        });
      });
    A = A.concat(L);
    fCtl = L[L.length - 1].fecha;
    P.ejemplo = !!P.demo;
    guardar(true);
    cerrar();
    S.color = 'ctl';
    pinta();
    toast(L.length + (L.length === 1 ? ' medición guardada' : ' mediciones guardadas'));
    if (!sb || !S.mina || P.demo) return;
    for (var i = 0; i < L.length; i += 200) {
      var r;
      try {
        r = await sb.from('docs').upsert(
          L.slice(i, i + 200).map(function (o) {
            return { mina_id: S.mina.id, coll: 'aforos', id: o.id, data: o };
          })
        );
      } catch (e) {
        r = { error: e };
      }
      if (r.error) {
        estadoG('Guardado en este equipo; subirá al volver a abrir');
        return;
      }
    }
    estadoG('Guardado para toda la mina');
  }
  /* anticipa: qué estaciones van hacia su límite en 30 días o menos */
  function anticipa(e) {
    var l = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10),
      d = vivas().filter(function (a) {
        return a.est === e.k && a.fecha >= l;
      }),
      o = [],
      D = function (a) {
        return +new Date(a.fecha) / 864e5;
      };
    function ver(p, lim, dir, ya, t) {
      var r = E.tendencia(p, lim, dir);
      if (!r || r.dias > 30) return;
      var u = Math.max.apply(
          null,
          p.map(function (x) {
            return x[0];
          })
        ),
        n = Math.round(u + r.dias - +new Date(hoy()) / 864e5);
      o.push(n <= 0 || r.dias === 0 ? ya : t + (n === 1 ? 'mañana' : 'en unos ' + n + ' días'));
    }
    ver(
      d
        .map(function (a) {
          return [D(a), E.evalua(a, a.plan, cr).q];
        })
        .filter(function (x) {
          return x[1] != null;
        }),
      e.q,
      -1,
      'El caudal viene bajando y ya está en el mínimo',
      'El caudal viene bajando: a este ritmo no cubre lo requerido '
    );
    [
      ['co', 'CO'],
      ['no2', 'NO₂']
    ].forEach(function (g) {
      ver(
        d
          .filter(function (a) {
            return a[g[0]] !== '' && a[g[0]] != null;
          })
          .map(function (a) {
            return [D(a), +a[g[0]]];
          }),
        cr[g[0]],
        1,
        'El ' + g[1] + ' viene subiendo y ya está en el límite',
        'El ' + g[1] + ' viene subiendo: a este ritmo llega al límite '
      );
    });
    return o;
  }
  function tend(es) {
    var k =
      S.tk &&
      es.some(function (e) {
        return e.k === S.tk;
      })
        ? S.tk
        : (es[0] || {}).k;
    if (!k) return '<p>Agrega labores para seguirlas.</p>';
    var d = vivas()
        .filter(function (a) {
          return a.est === k && a.v !== '' && a.v != null;
        })
        .sort(function (a, b) {
          return a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : a.ts - b.ts;
        }),
      lim = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
    d = d.filter(function (a) {
      return a.fecha >= lim;
    });
    var h =
      '<label class="f">Estación<select id="tk">' +
      es
        .map(function (e) {
          return '<option value="' + e.k + '"' + (e.k === k ? ' selected' : '') + '>' + esc(e.n) + '</option>';
        })
        .join('') +
      '</select></label>';
    if (d.length < 2) return h + '<p class="note">Con dos aforos o más aparece la tendencia.</p>';
    var W = 340,
      H = 160,
      l = 44,
      b = 22,
      q = d.map(function (a) {
        return E.evalua(a, a.plan, cr).q;
      }),
      m =
        Math.max.apply(
          null,
          q.concat(
            d.map(function (a) {
              return a.plan.q;
            })
          )
        ) * 1.1,
      t0 = +new Date(d[0].fecha),
      t1 = Math.max(t0 + 864e5, +new Date(d[d.length - 1].fecha)),
      X = function (a) {
        return l + 8 + ((W - l - 18) * (new Date(a.fecha) - t0)) / (t1 - t0);
      },
      Y = function (v) {
        return H - b - ((H - b - 8) * v) / m;
      };
    return (
      h +
      '<svg viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" width="100%" role="img" aria-label="Caudal medido contra requerido"><path d="M' +
      l +
      ' 8V' +
      (H - b) +
      'H' +
      (W - 6) +
      '" fill="none" stroke="var(--line)"/><path d="' +
      d
        .map(function (a, i) {
          return (i ? 'L' : 'M') + X(a) + ' ' + Y(a.plan.q);
        })
        .join('') +
      '" fill="none" stroke="var(--mute)" stroke-dasharray="5 4"/><path d="' +
      d
        .map(function (a, i) {
          return (i ? 'L' : 'M') + X(a) + ' ' + Y(q[i]);
        })
        .join('') +
      '" fill="none" stroke="var(--accent)" stroke-width="2"/>' +
      d
        .map(function (a, i) {
          return (
            '<circle cx="' +
            X(a) +
            '" cy="' +
            Y(q[i]) +
            '" r="3.6" fill="' +
            (q[i] < a.plan.q ? 'var(--bad)' : 'var(--accent)') +
            '"/>'
          );
        })
        .join('') +
      '<text x="' +
      (l - 4) +
      '" y="16" text-anchor="end">' +
      fx(m) +
      '</text><text x="' +
      (l - 4) +
      '" y="' +
      (H - b) +
      '" text-anchor="end">0</text><text x="' +
      l +
      '" y="' +
      (H - 6) +
      '">' +
      d[0].fecha.slice(5) +
      '</text><text x="' +
      (W - 6) +
      '" y="' +
      (H - 6) +
      '" text-anchor="end">' +
      d[d.length - 1].fecha.slice(5) +
      '</text></svg><p class="note">Línea: medido. Punteada: requerido el día de la medición. m³/min.</p>'
    );
  }
  var LQ = 'structiar-vent-quien';
  function dlg(h) {
    $('#dlg').innerHTML = h;
    $('#ov').hidden = false;
    var f = $('#dlg input,#dlg select');
    if (f) f.focus();
  }
  function cerrar() {
    $('#ov').hidden = true;
  }
  function dMed(k) {
    var es = estaciones(),
      e =
        es.filter(function (x) {
          return x.k === k;
        })[0] || es[0];
    if (!e) return;
    var q = '';
    try {
      q = localStorage.getItem(LQ) || '';
    } catch (z) {}
    var hs = ultima(e.k, fCtl);
    dlg(
      '<h2>Registrar medición</h2><form id="fm"><div class="fg">' +
        selc(
          'Estación',
          'est',
          e.k,
          es.map(function (x) {
            return [x.k, x.n + ' · ' + x.t];
          }),
          'full'
        ) +
        '<label class="f">Fecha<input type="date" data-k="fecha" value="' +
        (fCtl || hoy()) +
        '" max="' +
        hoy() +
        '" required></label>' +
        selc('Turno', 'turno', 'Día', [
          ['Día', 'Día'],
          ['Noche', 'Noche']
        ]) +
        inp('Velocidad del aire', 'v', '', 'm/min') +
        inp('Sección', 'A', +e.A.toFixed(2), 'm²') +
        inp('O₂', 'o2', '', '%') +
        inp('CO', 'co', '', 'ppm') +
        inp('NO₂', 'no2', '', 'ppm') +
        inp('CO₂', 'co2', '', 'ppm') +
        inp('H₂S', 'h2s', '', 'ppm') +
        inp('Temperatura', 'temp', '', '°C') +
        inp('Bulbo húmedo', 'bh', '', '°C') +
        inp('Hollín diésel', 'dpm', '', 'mg/m³') +
        (e.vent
          ? selc('Ventilador', 'vent', 'on', [
              ['on', 'Encendido'],
              ['off', 'Apagado']
            ])
          : '') +
        '<label class="f full">Quién mide<input data-k="quien" data-txt="1" maxlength="60" required value="' +
        esc(q) +
        '"></label><label class="f full">Acción tomada o nota<input data-k="acc" data-txt="1" maxlength="200"></label></div><div id="fmr" style="margin-top:10px" aria-live="polite"><p class="note">Requerido: ' +
        fx(e.q) +
        ' m³/min.</p></div><div class="row"><button class="btn">Guardar</button><button type="button" class="btn g" data-a="cerrar">Cancelar</button>' +
        (hs && escribe()
          ? '<button type="button" class="lk" data-anul="' + hs.id + '">Anular la última de esta estación</button>'
          : '') +
        '</div></form>'
    );
  }
  function leerMed() {
    var o = {};
    $$('#fm [data-k]').forEach(function (i) {
      o[i.dataset.k] = i.dataset.txt || i.tagName === 'SELECT' || i.type === 'date' ? i.value.trim() : num(i.value);
    });
    var e = estaciones().filter(function (x) {
      return x.k === o.est;
    })[0];
    o.estN = e.n;
    o.plan = { q: +e.q.toFixed(1), vmin: e.vmin || 0 };
    if (e.vmax) o.plan.vmax = e.vmax;
    return o;
  }
  function csv() {
    var c = [
        'fecha',
        'turno',
        'estacion',
        'caudal_m3min',
        'requerido_m3min',
        'velocidad_m_min',
        'seccion_m2',
        'o2_pct',
        'co_ppm',
        'no2_ppm',
        'co2_ppm',
        'h2s_ppm',
        'temp_c',
        'bulbo_humedo_c',
        'hollin_mg_m3',
        'ventilador',
        'estado',
        'observaciones',
        'accion',
        'midio',
        'registrado',
        'anulado',
        'motivo_anulacion',
        'id'
      ],
      q = function (v) {
        v = String(v == null ? '' : v);
        if (/^[=+\-@]/.test(v) && isNaN(+v)) v = "'" + v;
        return '"' + v.replace(/"/g, '""') + '"';
      };
    var t =
      '\ufeff' +
      c.join(';') +
      '\r\n' +
      A.slice()
        .sort(function (a, b) {
          return a.ts - b.ts;
        })
        .map(function (a) {
          var e = E.evalua(a, a.plan, cr);
          return [
            a.fecha,
            a.turno,
            a.estN,
            e.q == null ? '' : sv(+e.q.toFixed(1)),
            sv(a.plan.q),
            sv(a.v),
            sv(a.A),
            sv(a.o2),
            sv(a.co),
            sv(a.no2),
            sv(a.co2),
            sv(a.h2s),
            sv(a.temp),
            sv(a.bh),
            sv(a.dpm),
            a.vent === 'off' ? 'Apagado' : a.vent === 'on' ? 'Encendido' : '',
            { ok: 'Conforme', aviso: 'Atención', error: 'Actuar', n: 'Sin datos' }[e.niv],
            e.al
              .map(function (x) {
                return x.t;
              })
              .join(' | '),
            a.acc,
            a.quien,
            new Date(a.ts).toISOString(),
            a.anul ? new Date(a.anul.ts).toISOString() : '',
            a.anul ? a.anul.m : '',
            a.id
          ]
            .map(q)
            .join(';');
        })
        .join('\r\n');
    bajarF('ventilacion_control_' + hoy() + '.csv', t, 'text/csv');
  }
  function bajarF(n, t, m) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([t], { type: m }));
    a.download = n;
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
    }, 4000);
  }

  /* ---------- informe ---------- */
  function vInf() {
    var im = '';
    var c0 = S.color,
      cam = clon(V.cam);
    S.color = 'aire';
    maximo();
    try {
      im = V.foto();
    } catch (e) {}
    S.color = c0;
    maximo();
    V.pinta();
    var fa = ventiladores(),
      h30 = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10),
      m = vivas().filter(function (a) {
        return a.fecha >= h30;
      }),
      ev = m.map(function (a) {
        return E.evalua(a, a.plan, cr).niv;
      }),
      sit = hallazgos();
    function th(a) {
      return (
        '<thead><tr>' +
        a
          .map(function (x) {
            return '<th' + (x[0] === '>' ? ' class="r"' : '') + '>' + x.replace('>', '') + '</th>';
          })
          .join('') +
        '</tr></thead>'
      );
    }
    return (
      '<div class="row noprint" style="margin:0 0 12px;justify-content:center"><button class="btn" data-a="imprimir">Imprimir o guardar PDF</button></div><div class="hoja"><h1>Sistema de ventilación</h1><p>' +
      esc(P.nombre || (S.mina && S.mina.nombre) || 'Mina sin nombre') +
      ' · ' +
      new Date().toLocaleDateString('es-EC', { day: 'numeric', month: 'long', year: 'numeric' }) +
      (P.ejemplo ? ' · datos de ejemplo' : '') +
      (S.fecha ? ' · estado de la mina en ' + ET.texto(S.fecha) : '') +
      '</p>' +
      (im ? '<img src="' + im + '" alt="Red de ventilación">' : '') +
      '<h2>1. Aire requerido</h2><p>' +
      fx(req.Q) +
      ' m³/min (' +
      fx(req.Q * E.CFM) +
      ' cfm) a ' +
      fx(P.msnm) +
      ' msnm: personas ' +
      fx(req.QTr) +
      ', diésel ' +
      fx(req.QEq) +
      ', temperatura ' +
      fx(req.QTe) +
      ', madera ' +
      fx(req.QMa) +
      (req.usaEx ? ', explosivo ' + fx(req.QEx) : '') +
      ', fugas ' +
      fx(req.QFu) +
      '.' +
      (req.mandaLab ? ' Manda la suma de las labores.' : '') +
      '</p>' +
      '<h2>2. Sistema principal</h2>' +
      (sol.ok
        ? '<p>Entran ' +
          fx(sol.entra * 60) +
          ' m³/min, el ' +
          fx(req.Q ? ((sol.entra * 60) / req.Q) * 100 : 0) +
          ' % de lo requerido.</p><div class="tw"><table>' +
          th(['Ventilador', '>Caudal (m³/min)', '>Presión (Pa)', '>Potencia (kW)', '>Motor (HP)']) +
          '<tbody>' +
          fa
            .map(function (b) {
              var x = sol.ramas[b.id],
                k = E.energia(x.fan * Math.abs(x.q), P).kw;
              return (
                '<tr><td>' +
                esc(b.n) +
                '</td><td class="r">' +
                fx(Math.abs(x.qmin)) +
                '</td><td class="r">' +
                fx(x.fan) +
                '</td><td class="r">' +
                fx(k, 1) +
                '</td><td class="r">' +
                fM(k) +
                '</td></tr>'
              );
            })
            .join('') +
          '</tbody></table></div><div class="tw"><table>' +
          th([
            'Tramo',
            '>Sección (m²)',
            '>Longitud (m)',
            '>Caudal (m³/min)',
            '>Velocidad (m/min)',
            '>Presión (Pa)',
            'Aire'
          ]) +
          '<tbody>' +
          P.ramas
            .map(function (b) {
              var x = sol.ramas[b.id];
              return x
                ? '<tr><td>' +
                    esc(b.n) +
                    (+b.Rx > 0 ? ' (regulador)' : '') +
                    '</td><td class="r">' +
                    fx(x.A, 1) +
                    '</td><td class="r">' +
                    fx(largo(b)) +
                    '</td><td class="r">' +
                    fx(Math.abs(x.qmin)) +
                    '</td><td class="r">' +
                    fx(x.v) +
                    '</td><td class="r">' +
                    fx(Math.abs(x.dp)) +
                    '</td><td>' +
                    (cal[b.id] ? 'Usado' : 'Fresco') +
                    '</td></tr>'
                : '';
            })
            .join('') +
          '</tbody></table></div>'
        : '<p>' + esc(sol.err[0]) + '</p>') +
      '<h2>3. Ventilación auxiliar</h2><div class="tw"><table>' +
      th([
        'Labor',
        'Sistema',
        '>Frente (m³/min)',
        '>Ventilador (m³/min)',
        '>Presión (Pa)',
        '>Motor (HP)',
        '>Ducto (m)',
        '>Reingreso (min)'
      ]) +
      '<tbody>' +
      P.labores
        .filter(function (l) {
          return viv(l);
        })
        .map(function (l) {
          var d = LD[l.id];
          return (
            '<tr><td>' +
            esc(l.n) +
            '</td><td>' +
            NSIS[d.sis.sis] +
            '</td><td class="r">' +
            fx(d.r.q) +
            '</td><td class="r">' +
            (d.vent ? fx(d.d.qv * 60) : '—') +
            '</td><td class="r">' +
            (d.vent ? fx(d.d.dp) : '—') +
            '</td><td class="r">' +
            (d.vent ? fx(d.d.hp, d.d.hp % 1 ? 1 : 0) : '—') +
            '</td><td class="r">' +
            (d.vent ? (d.d.n > 1 ? d.d.n + ' × ' : '') + fx(+l.D || d.d.D, 1) : '—') +
            '</td><td class="r">' +
            (d.re ? fx(Math.ceil(d.re.t)) : '—') +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div>' +
      '<h2>4. Puntos por corregir</h2>' +
      (sit.length
        ? '<ul>' +
          sit
            .map(function (x) {
              return '<li>' + esc(x.t) + '</li>';
            })
            .join('') +
          '</ul>'
        : '<p>Ninguno.</p>') +
      '<h2>5. Control de los últimos 30 días</h2><p>' +
      m.length +
      ' mediciones: ' +
      ev.filter(function (x) {
        return x === 'ok';
      }).length +
      ' conformes, ' +
      ev.filter(function (x) {
        return x === 'aviso';
      }).length +
      ' de atención y ' +
      ev.filter(function (x) {
        return x === 'error';
      }).length +
      ' para actuar.</p>' +
      (function () {
        var f = pares(estaciones()),
          j = E.ajuste(f);
        return j
          ? '<p>Modelo contra mina: ' +
              textoAjuste(j) +
              '</p><div class="tw"><table>' +
              th(['Vía', 'Fecha', '>Medido (m³/min)', '>Modelo (m³/min)', '>Diferencia (%)']) +
              '<tbody>' +
              f
                .map(function (x) {
                  return (
                    '<tr><td>' +
                    esc(x.n) +
                    '</td><td>' +
                    x.f +
                    '</td><td class="r">' +
                    fx(x.q) +
                    '</td><td class="r">' +
                    fx(x.m) +
                    '</td><td class="r">' +
                    (x.p > 0 ? '+' : '') +
                    fx(x.p, 1) +
                    '</td></tr>'
                  );
                })
                .join('') +
              '</tbody></table></div>'
          : '';
      })() +
      '<h2>6. Criterios usados</h2><p class="note">' +
      (cr.base === 'int'
        ? 'Rige el más exigente entre la referencia internacional y el mínimo legal de ' + cr.pais + '.'
        : 'Rige la ley de ' + cr.pais + '; donde no fija valor, la referencia internacional.') +
      ' ' +
      esc(cr.ref) +
      '. Confirma la vigencia de cada norma antes de presentar este informe a la autoridad.</p><div class="tw"><table>' +
      th(['Criterio', '>Usado', '>Internacional', '>' + cr.pais, 'Rige', 'Fuente']) +
      '<tbody>' +
      ['pers']
        .concat(E.ESCALARES)
        .filter(function (k) {
          return cr.de[k] !== 'no';
        })
        .map(function (k) {
          return (
            '<tr><td>' +
            NMN.C[k].n +
            ' (' +
            NMN.C[k].u +
            ')</td><td class="r">' +
            (k === 'pers' ? fx(req.F, 1) : sv(cr[k])) +
            '</td><td class="r">' +
            intT(k) +
            '</td><td class="r">' +
            pisoT(k) +
            '</td><td>' +
            esc(rige(k)) +
            (cr.bajo[k] ? ' (bajo el mínimo legal)' : '') +
            '</td><td>' +
            (cr.de[k] === 'mina' ? 'Definido por la mina' : esc(cr.f[k]) + ' (' + EST[cr.est[k]] + ')') +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div><p style="margin-top:44px;display:flex;gap:40px"><span style="border-top:1px solid #111;flex:1;padding-top:5px">Ingeniero responsable</span><span style="border-top:1px solid #111;flex:1;padding-top:5px">Seguridad</span></p></div>'
    );
  }

  /* ---------- pintar ---------- */
  var TABS = [
    ['modelo', 'Modelo'],
    ['plan', 'Plan de mina'],
    ['eta', 'Etapas'],
    ['req', 'Requerimiento'],
    ['sim', 'Simular'],
    ['ctl', 'Control diario'],
    ['inf', 'Informe']
  ];
  function lateral() {
    var s = $('#side'),
      y = s.scrollTop;
    s.innerHTML =
      S.tab === 'sim'
        ? vSim()
        : S.tab === 'ctl'
          ? vCtl()
          : S.tab === 'eta'
            ? vEta()
            : S.tab === 'plan'
              ? MI.vista()
              : pModelo();
    s.scrollTop = y;
  }
  function ligero() {
    maximo();
    leyenda();
    cuerpo();
    V.pinta();
    $('#bUn').disabled = !hist.length;
    $('#bRe').disabled = !fut.length;
  }
  function pinta() {
    if (GL && campo && S.color !== tinte) {
      tinte = S.color;
      mira();
    }
    barra();
    $('#nav').innerHTML = TABS.map(function (t) {
      return (
        '<button data-t="' +
        t[0] +
        '"' +
        (S.tab === t[0] ? ' class="on" aria-current="page"' : '') +
        '>' +
        t[1] +
        '</button>'
      );
    }).join('');
    var pg = S.tab === 'req' || S.tab === 'inf';
    if (S.tab === 'inf') $('#work').hidden = false;
    if (S.tab === 'req') $('#page').innerHTML = vReq();
    if (S.tab === 'inf') $('#informe').innerHTML = vInf();
    $('#work').hidden = pg;
    $('#page').hidden = S.tab !== 'req';
    $('#informe').hidden = S.tab !== 'inf';
    if (!pg) lateral();
    $$('[data-m]').forEach(function (b) {
      b.classList.toggle('on', b.dataset.m === S.modo);
    });
    $('#cv').className = S.modo;
    $('#cmod').value = S.color;
    var t = $('#tip');
    t.hidden = S.modo === 'ver';
    t.textContent =
      S.modo === 'dib'
        ? V.desde()
          ? 'Toca el siguiente punto. Toca el mismo nodo para terminar.'
          : 'Toca un punto o un nodo para empezar el tramo.'
        : 'Arrastra un nodo. En Perfil cambias la cota.';
    var b = '';
    if (P.demo)
      b =
        '<div class="ban"><span>' +
        (P.modelo
          ? '<b>Mina modelo inventada: tajeo por subniveles.</b> Diseño, avance real, plan y circuito de aire se calculan en tu equipo. Cambia lo que quieras; aquí nada se guarda.'
          : '<b>Mina de ejemplo: Lisheen, Irlanda (datos públicos).</b> Equipos, personas y mediciones son supuestos. Mueve la línea de tiempo o toca una labor; aquí nada se guarda.') +
        '</span>' +
        (leerLocal() || S.nube
          ? '<button class="btn sm" data-a="volverred">Volver a mi red</button>'
          : '<button class="btn sm" data-a="nueva">Crear mi red</button>') +
        '</div>';
    else if (P.ejemplo)
      b =
        '<div class="ban"><span><b>Estás viendo una mina de ejemplo.</b> Toca un tramo, cambia un dato y mira cómo responde toda la red.</span><button class="btn sm" data-a="nueva">Crear mi red</button></div>';
    else if (!S.mina)
      b =
        '<div class="ban"><span>Trabajas sin cuenta: el modelo queda en este equipo. Usa Archivo para descargar una copia.</span></div>';
    else if (!escribe())
      b =
        '<div class="ban w"><span>Tu rol es de lectura: puedes simular, pero los cambios no se guardan para la mina.</span></div>';
    else if (S.nube === false)
      b =
        '<div class="ban w"><span><b>La red quedó guardada solo en este equipo.</b> Es demasiado grande para compartirla en la nube. Usa Archivo para pasar una copia; las mediciones sí se comparten.</span></div>';
    $('#ban').innerHTML = b;
    alto();
    ligero();
  }
  function elegir(h) {
    S.sel = h;
    if (h && (S.tab === 'req' || S.tab === 'inf' || S.tab === 'sim')) S.tab = 'modelo';
    pinta();
  }

  /* ---------- eventos ---------- */
  function objetivo(f, el) {
    if (f === 'mina') return P;
    if (f === 'crit') return P.crit;
    var s = S.sel;
    if (f === 'rama') return rama(s.id);
    if (f === 'fan') return rama(s.id);
    if (f === 'nodo') return nodo(s.id);
    if (f === 'labor') return labor(s.id);
    if (f === 'eq') return labor(s.id).eq[+el.closest('[data-i]').dataset.i];
  }
  var ed = null;
  function aplica(el, fin) {
    var c = el.closest('[data-f]');
    if (!c) return;
    var f = c.dataset.f,
      k = el.dataset.k,
      o = objetivo(f, el),
      v;
    if (!o || !k) return;
    var llave = f + k + (S.sel ? S.sel.id : '');
    if (ed !== llave) {
      foto();
      ed = llave;
    }
    if (el.dataset.mes) {
      if (!fin) return;
      v = el.value.trim();
      if (v && !ET.RE.test(v)) {
        toast('Escribe el mes como 2026-03');
        return;
      }
      if (v) o[k] = v;
      else delete o[k];
      rehaceCampo();
      cambia();
      return;
    }
    v = el.type === 'checkbox' ? el.checked : el.dataset.txt || el.tagName === 'SELECT' ? el.value : num(el.value);
    if (f === 'labor' && k === 'D') v = v === '' ? '' : +v;
    if (f === 'fan') {
      if (k === 'pts' && !fin) return;
      if (k === 'tipo') {
        var x = sol.ok && sol.ramas[o.id];
        ptsMal = '';
        if (!v) delete o.fan;
        else if (v === 'cat') {
          var g =
              x && o.fan && x.fan > 0
                ? o.fan.tipo === 'curva'
                  ? E.afin(o.fan, x.rho)
                  : E.curvaDe(Math.abs(x.q), x.fan)
                : E.curvaDe((req.Q || 600) / 60, 1000),
            rh = x ? x.rho : E.densidad(P.msnm);
          o.fan = {
            tipo: 'curva',
            rc: 1.2,
            uq: 'cfm',
            pts: [0.45, 0.6, 0.7, 0.8, 0.9, 0.97].map(function (c) {
              var q = g.qm * c;
              return [+q.toFixed(4), +((E.pVent(g, q) * 1.2) / rh).toFixed(1)];
            })
          };
        } else if (v === 'fijo') o.fan = { tipo: 'fijo', q: o.fan && x ? Math.abs(x.q) : (req.Q || 600) / 60 };
        else
          o.fan = Object.assign(
            { tipo: 'curva' },
            x && o.fan && x.fan > 0 ? E.curvaDe(Math.abs(x.q), x.fan) : E.curvaDe((req.Q || 600) / 60, 1000)
          );
      } else if (o.fan) {
        if (k === 'qm3') o.fan.q = (+v || 0) / 60;
        if (k === 'p0' && +v > 0) o.fan.p0 = +v;
        if (k === 'qmm' && +v > 0) o.fan.qm = +v / 60;
        if (k === 's') o.fan.s = +v;
        if (k === 'uq') o.fan.uq = v;
        if (k === 'rc' && +v > 0) o.fan.rc = +v;
        if (k === 'pts') {
          var np = leerPts(v, o.fan.uq);
          if (E.hayPts({ pts: np })) {
            o.fan.pts = np;
            ptsMal = '';
          } else
            ptsMal =
              'Hacen falta al menos dos puntos en los que la presión baje al subir el caudal. Se mantiene la curva anterior.';
        }
      }
    } else if (f === 'rama' && k === 'Rx') {
      o.Rx = v;
      delete o.autoRx;
    } else if (v === '' && f === 'crit') delete o[k];
    else if (f === 'nodo' && (k === 'x' || k === 'y' || k === 'z')) {
      if (v === '' && !fin) return;
      o[k] = +v || 0;
    } else o[k] = v;
    if (fin || el.tagName === 'SELECT' || el.type === 'checkbox') cambia();
    else {
      cambia(true);
      if (el.type === 'range') {
        var b = $('#vsd');
        if (b) b.textContent = v + ' %';
      }
    }
  }
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'gt') {
      S.play = false;
      irGas(+t.value);
      return;
    }
    if (t.closest('#fm')) {
      var o = leerMed(),
        r = E.evalua(o, o.plan, cr);
      $('#fmr').innerHTML =
        '<p>' +
        (r.niv === 'n'
          ? '<span class="note">Requerido: ' + fx(o.plan.q) + ' m³/min.</span>'
          : tag(r.niv) + ' ' + (r.q != null ? fx(r.q) + ' de ' + fx(o.plan.q) + ' m³/min. ' : '')) +
        r.al
          .map(function (a) {
            return esc(a.t);
          })
          .join('. ') +
        '</p>';
      return;
    }
    if (t.dataset.sim === 's') {
      esc0.s[t.dataset.id] = +t.value;
      t.parentNode.querySelector('b').textContent = t.value + ' %';
      S.gas = null;
      calcular();
      ligero();
      return;
    }
    if (t.closest('[data-f]') && t.tagName === 'INPUT' && t.type !== 'checkbox') aplica(t, false);
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.dataset.k === 'flota' && t.closest('#dis')) {
      flotaDis(t.value);
      return;
    }
    if (t.id === 'cmod') {
      S.color = t.value;
      pinta();
      return;
    }
    if (t.id === 'fctl') {
      fCtl = t.value || hoy();
      pinta();
      return;
    }
    if (t.id === 'tk') {
      S.tk = t.value;
      lateral();
      return;
    }
    if (t.id === 'file') {
      var fs = Array.prototype.slice.call(t.files);
      t.value = '';
      t.multiple = false;
      if (alElegir) {
        var fe = alElegir;
        alElegir = null;
        fe(fs);
      } else archivo(fs[0]);
      return;
    }
    if (t.closest('#fm')) {
      if (t.dataset.k === 'est') dMed(t.value);
      return;
    }
    if (t.dataset.sim) {
      var i = t.dataset.id;
      if (t.dataset.sim === 'off') {
        if (t.checked) delete esc0.off[i];
        else esc0.off[i] = 1;
      } else if (t.dataset.sim === 'cerr' && t.value) {
        var b = rama(t.value),
          c = esc0.cerr[t.value] != null ? esc0.cerr[t.value] : !!b.cerr;
        esc0.cerr[t.value] = !c;
        if (!!b.cerr === !c) delete esc0.cerr[t.value];
      }
      S.gas = null;
      calcular();
      pinta();
      return;
    }
    if (t.closest('#gasF')) {
      S[t.dataset.k] = t.tagName === 'SELECT' ? t.value : num(t.value);
      if (t.dataset.k === 'gl') S.gk = null;
      if (t.tagName === 'SELECT') lateral();
      return;
    }
    if (t.closest('#nf')) return;
    if (t.closest('[data-f]')) {
      var ac = document.activeElement;
      aplica(t, true);
      ed = null;
      void ac;
    }
  });
  document.addEventListener('submit', function (e) {
    e.preventDefault();
    if (e.target.id === 'af') {
      var qi = $('#af [data-k=quien]'),
        qn = qi ? qi.value.trim() : '';
      if (qi && !qn) {
        toast('Indica quién midió');
        return;
      }
      if (qn)
        try {
          localStorage.setItem(LQ, qn);
        } catch (z) {}
      guardaAfo(qn);
      return;
    }
    if (e.target.id === 'fm') {
      var o = leerMed(),
        r = E.evalua(o, o.plan, cr);
      if (!o.quien) {
        toast('Indica quién mide');
        return;
      }
      if (r.niv === 'n') {
        toast('Escribe al menos la velocidad o un gas');
        return;
      }
      if (r.niv === 'error' && !o.acc) {
        toast('Hay una condición para actuar: escribe la acción tomada');
        $('#fm [data-k=acc]').focus();
        return;
      }
      o.id = uid('a');
      o.ts = Date.now();
      o.uid = S.uid || null;
      A.push(o);
      try {
        localStorage.setItem(LQ, o.quien);
      } catch (z) {}
      fCtl = o.fecha;
      P.ejemplo = !!P.demo;
      guardar(true);
      if (S.mina) subir('aforos', o.id, o);
      cerrar();
      S.color = 'ctl';
      pinta();
      toast('Medición guardada: ' + { ok: 'conforme', aviso: 'atención', error: 'para actuar' }[r.niv]);
    }
    if (e.target.id === 'dis') {
      cargaDis();
      return;
    }
    if (e.target.id === 'nf') {
      var d = {};
      $$('#nf [data-k]').forEach(function (i) {
        d[i.dataset.k] = i.dataset.txt || i.tagName === 'SELECT' ? i.value.trim() : num(i.value);
      });
      sale();
      foto();
      var ant = P;
      P = nuevo();
      P.nombre = d.nombre;
      P.pais = d.pais;
      P.base = d.base;
      P.msnm = +d.msnm || 0;
      P.kwh = ant.kwh;
      if (ant.pais === d.pais && (ant.base || 'int') === d.base) P.crit = clon(ant.crit);
      var r2 = E.generar(d);
      P.nodos = r2.nodos;
      P.ramas = r2.ramas;
      var nv = Math.max(1, Math.min(8, Math.round(+d.niveles || 1)));
      for (var i = 1; i <= nv; i++)
        P.labores.push({
          id: uid('l'),
          n: 'Frente Nv ' + i,
          rama: 'nv' + i,
          pos: 0.45,
          act: true,
          w: +d.w || 3,
          h: +d.h || 3,
          L: 80,
          pers: +d.pers || 4,
          temp: 20,
          exp: 'emul',
          kg: 30,
          eq: +d.hp > 0 ? [{ n: 'Equipo diésel', hp: +d.hp, dm: 85, fu: 60 }] : [],
          dt: 'lona',
          fuga: 3,
          codos: 1
        });
      esc0 = { off: {}, s: {}, cerr: {} };
      S.gas = null;
      S.sel = null;
      S.tab = 'modelo';
      S.modo = 'ver';
      cerrar();
      calcular();
      equilibrar();
      S.sel = null;
      cambia();
      V.vista('3d', true);
    }
  });
  function nueva() {
    dlg(
      '<h2>Nueva red</h2><p class="note">Con estos datos se arma una red completa: rampa, niveles en paralelo y chimenea de extracción. Luego la ajustas en 3D. Reemplaza el modelo actual; puedes volver con Deshacer.</p><form id="nf"><div class="fg">' +
        txti('Nombre de la mina', 'nombre', P.ejemplo ? '' : P.nombre) +
        selc('Exigencia', 'base', P.base === 'pais' ? 'pais' : 'int', [
          ['int', 'Internacional'],
          ['pais', 'Solo la ley del país']
        ]) +
        selc(
          'País (mínimo legal)',
          'pais',
          P.pais,
          Object.keys(E.NORMAS).map(function (k) {
            return [k, E.NORMAS[k].n];
          })
        ) +
        inp('Altitud', 'msnm', P.msnm, 'msnm') +
        inp('Niveles', 'niveles', 2) +
        inp('Entre niveles', 'dz', 50, 'm') +
        inp('Profundidad del primer nivel', 'prof', 60, 'm') +
        inp('Largo de cada nivel', 'largo', 300, 'm') +
        inp('Ancho de labor', 'w', 3.5, 'm') +
        inp('Alto de labor', 'h', 3.5, 'm') +
        inp('Diámetro de chimenea', 'D', 1.8, 'm') +
        inp('Personas por frente', 'pers', 4) +
        inp('Diésel por frente', 'hp', 90, 'HP') +
        '</div><div class="row"><button class="btn">Crear y equilibrar</button><button type="button" class="btn g" data-a="vacio">Empezar en blanco</button><button type="button" class="btn g" data-a="dxf">Importar DXF</button><button type="button" class="btn g" data-a="cerrar">Cancelar</button></div></form>'
    );
  }
  function archivoM() {
    dlg(
      '<h2>Archivo</h2><div class="row"><button class="btn" data-a="exp">Descargar copia</button><button class="btn g" data-a="imp">Abrir copia</button><button class="btn g" data-a="dxf">Importar ejes (DXF)</button><button class="btn g" data-a="topo">Topografía 3D (DXF)</button><button class="btn g" data-a="ej">Ver el ejemplo</button><button class="btn g" data-a="modelo">Mina modelo por subniveles</button></div><p class="note" style="margin-top:12px">Ejes: el DXF trae el centro de las labores como líneas; reconozco rampas, niveles, tajos y método, y armo la red. Topografía: trae el contorno levantado de labores y pilares, y se ve como galerías sólidas. Los dos en metros.</p><div class="row"><button class="btn g" data-a="cerrar">Cerrar</button></div>'
    );
  }
  var tF = '',
    alElegir = null;
  function pedir(t) {
    tF = t;
    alElegir = null;
    var f = $('#file');
    f.multiple = false;
    f.accept =
      t === 'aforo' ? '.csv,.txt,text/csv,text/plain' : t === 'dxf' || t === 'topo' ? '.dxf' : '.json,application/json';
    cerrar();
    f.click();
  }
  function archivo(f) {
    if (!f) return;
    if (tF === 'aforo') {
      leeAfo(f);
      return;
    }
    if (f.size > 80e6) {
      toast('El archivo pasa de 80 MB');
      return;
    }
    toast('Leyendo ' + f.name + '…');
    var r = new FileReader();
    r.onload = function () {
      try {
        if (tF === 'topo') {
          if (/^AutoCAD Binary DXF/.test(r.result)) {
            toast('Es un DXF binario: guárdalo como DXF de texto');
            return;
          }
          var o0 = (topo && topo.o) || { alto: 4.5, rel: 0.45 };
          window.CALC.corre(LIBT, 'SOLIDO.leer', [r.result])
            .then(function (g) {
              return ponTopo(g, Object.assign({}, o0, { t: null, n: f.name.replace(/\.dxf$/i, '').slice(0, 80) })).then(
                function (ok) {
                  if (ok)
                    toast(
                      fx(mall.lab) +
                        ' labores y ' +
                        fx(mall.pil) +
                        ' pilares.' +
                        (g.mal ? ' Quité ' + fx(g.mal) + ' puntos con cota errónea.' : '')
                    );
                }
              );
            })
            .catch(function () {
              toast('No se pudo leer el archivo');
            });
        } else if (tF === 'dxf') {
          if (/^AutoCAD Binary DXF/.test(r.result)) {
            toast('Es un DXF binario: guárdalo como DXF de texto');
            return;
          }
          window.CALC.corre(LIBD, 'DISENO.leer', [r.result])
            .then(function (d) {
              $('#toast').hidden = true;
              if (d) revDis(d, f.name);
              else toast('No encontré líneas ni polilíneas en el DXF');
            })
            .catch(function () {
              toast('No se pudo leer el archivo');
            });
        } else {
          var o = JSON.parse(r.result),
            p = o.P || o;
          if (!p || !Array.isArray(p.nodos) || !Array.isArray(p.ramas)) throw 0;
          var id = /^[A-Za-z0-9_-]{1,40}$/,
            ok = function (x) {
              return x && id.test(x.id);
            };
          if (!p.nodos.every(ok) || !p.ramas.every(ok) || !(p.labores || []).every(ok)) throw 0;
          sale();
          foto();
          P = Object.assign(nuevo(), p, { demo: false, ejemplo: false });
          P.crit = P.crit && typeof P.crit === 'object' ? P.crit : {};
          P.labores = P.labores || [];
          if (!E.NORMAS[P.pais]) P.pais = 'PE';
          if (Array.isArray(o.A)) {
            var h = {};
            A.forEach(function (a) {
              h[a.id] = 1;
            });
            o.A.forEach(function (a) {
              if (ok(a) && !h[a.id] && a.plan && /^\d{4}-\d\d-\d\d$/.test(a.fecha)) A.push(a);
            });
          }
          S.sel = null;
          if (o.solido) {
            var gs = SO.abrir(o.solido);
            ponTopo(gs, {
              n: String(o.solido.n || '').slice(0, 80),
              alto: Math.min(60, Math.max(1, +o.solido.alto || 4.5)),
              rel: Math.min(1, Math.max(0, +o.solido.rel || 0)),
              t: o.solido.t
            });
          }
          S.zona = null;
          S.vida = null;
          S.fecha = ET.RE.test(P.corte || '') ? P.corte : null;
          cambia();
          V.fit();
          toast('Copia abierta');
        }
      } catch (e) {
        toast('No se pudo leer el archivo');
      }
    };
    r.readAsText(f);
  }
  /* ---------- diseño importado: lo que se entendió, para revisar antes de cargarlo ---------- */
  var LIBD = ['normas.js', 'vent/engine-vent.js', 'vent/diseno.js'],
    TIPO = window.DISENO.TIPOS,
    CTIPO = {
      rampa: '#F08A3C',
      galeria: '#4FA3C7',
      acceso: '#8FB7C9',
      crucero: '#42BDAD',
      slot: '#D77BD1',
      nicho: '#B08968',
      chimenea: '#E5533D'
    },
    MAXR = 4000,
    dis = null;
  function revDis(d, nombre) {
    dis = d;
    d.nombre = nombre.replace(/\.dxf$/i, '').slice(0, 80);
    d.flota = 'mediana';
    var ts = Object.keys(TIPO).filter(function (t) {
        return d.D.tipos[t].n;
      }),
      km = ts.reduce(function (s, t) {
        return s + d.D.tipos[t].m;
      }, 0),
      m = d.D.metodo,
      nv = d.D.niveles.length,
      hu = d.R.huecos.length,
      pa = d.D.partes.length,
      gde = d.R.S.length > 1500;
    dlg(
      '<h2>Esto entendí del diseño</h2><p><b>' +
        esc(m.n) +
        '</b></p><p class="note">' +
        esc(m.por.join('. ')) +
        '.</p><p>' +
        fx(km / 1000, 1) +
        ' km de labores' +
        (nv ? ' en ' + nv + (nv > 1 ? ' niveles' : ' nivel') : '') +
        '. ' +
        (pa > 1 ? 'Quedan ' + pa + ' partes sin conectar entre sí. ' : 'Todo queda conectado. ') +
        (hu ? 'Cerré ' + hu + (hu > 1 ? ' huecos pequeños' : ' hueco pequeño') + ' del dibujo.' : '') +
        '</p><form id="dis">' +
        '<div class="fg">' +
        selc(
          'Tamaño de equipos',
          'flota',
          d.flota,
          Object.keys(window.DISENO.SECCIONES).map(function (k) {
            return [k, window.DISENO.SECCIONES[k].n];
          })
        ) +
        '</div><div class="tw"><table><thead><tr><th>Labor</th><th class="r">Metros</th><th>Ancho × alto, m</th><th>Cargar</th></tr></thead><tbody>' +
        ts
          .map(function (t) {
            var x = d.D.tipos[t],
              c = window.DISENO.SECCIONES[d.flota][t],
              ci = t === 'chimenea';
            return (
              '<tr data-t0="' +
              t +
              '"><td><i class="ct" style="background:' +
              CTIPO[t] +
              '"></i>' +
              TIPO[t] +
              ' (' +
              fx(x.n) +
              ')</td><td class="r">' +
              fx(x.m) +
              '</td><td class="dsec"><input data-w inputmode="decimal" aria-label="' +
              (ci ? 'Diámetro' : 'Ancho') +
              ' de ' +
              TIPO[t].toLowerCase() +
              '" value="' +
              sv(c[0]) +
              '">' +
              (ci
                ? ' de diámetro'
                : ' × <input data-h inputmode="decimal" aria-label="Alto de ' +
                  TIPO[t].toLowerCase() +
                  '" value="' +
                  sv(c[1]) +
                  '">') +
              '</td><td><input type="checkbox" data-si aria-label="Cargar ' +
              TIPO[t].toLowerCase() +
              '"' +
              (gde && (t === 'slot' || t === 'nicho') ? '' : ' checked') +
              '></td></tr>'
            );
          })
          .join('') +
        '</tbody></table></div>' +
        (d.D.tajos.length
          ? '<div class="fg">' +
            inp('Largo de cada tajo', 'panel', 30, 'm') +
            inp('Pilar entre tajos', 'pilar', 0, 'm') +
            '</div><p class="note">Parto cada crucero en tajos de ese largo, desde el fondo hacia el acceso.</p>'
          : '') +
        (gde
          ? '<p class="note">Slots y nichos no conducen aire de paso: en un diseño grande van sin marcar.</p>'
          : '') +
        (d.bocas.length
          ? '<h3>¿Cuáles salen a superficie?</h3><p class="note">Son los extremos altos de rampas y galerías, sin otra labor encima. El dibujo no lo dice: márcalo tú, o hazlo después. Si las rampas de acceso no están en el dibujo, sigue sin marcar: se agregan al cargar los sólidos de lo excavado, en «Plan de mina».</p><div class="dboc">' +
            d.bocas
              .slice(0, 8)
              .map(function (b) {
                return (
                  '<label><input type="checkbox" data-boca="' +
                  b.nodo +
                  '"> ' +
                  (b.t === 'rampa' ? 'Rampa' : 'Galería') +
                  ', cota ' +
                  fx(b.z) +
                  ' m</label>'
                );
              })
              .join('') +
            '</div>'
          : '') +
        '<p class="err" id="disE" role="alert"></p><div class="row"><button class="btn">Cargar el diseño</button><button type="button" class="btn g" data-a="cerrar">Cancelar</button></div><p class="note">Reemplaza el modelo actual; puedes volver con Deshacer. Es una lectura de la geometría: revísala antes de usarla.</p></form>'
    );
  }
  function flotaDis(k) {
    $$('#dis [data-t0]').forEach(function (f) {
      var c = window.DISENO.SECCIONES[k][f.dataset.t0],
        h = f.querySelector('[data-h]');
      f.querySelector('[data-w]').value = sv(c[0]);
      if (h) h.value = sv(c[1]);
    });
  }
  function cargaDis() {
    var sec = {},
      sin = {},
      mal = '';
    $$('#dis [data-t0]').forEach(function (f) {
      var t = f.dataset.t0,
        w = num(f.querySelector('[data-w]').value),
        i = f.querySelector('[data-h]'),
        h = i ? num(i.value) : w;
      if (!f.querySelector('[data-si]').checked) sin[t] = 1;
      else if (!(w >= 0.5 && w <= 30 && h >= 0.5 && h <= 30))
        mal = 'Revisa la sección de ' + TIPO[t].toLowerCase() + '.';
      sec[t] = [w, h];
    });
    var pa = $('#dis [data-k=panel]'),
      pn = pa ? num(pa.value) : 30,
      pi = pa ? num($('#dis [data-k=pilar]').value) || 0 : 0;
    if (!mal && !(pn >= 5 && pn <= 200)) mal = 'El largo de cada tajo debe estar entre 5 y 200 m.';
    if (!mal && !(pi >= 0 && pi <= 50)) mal = 'El pilar entre tajos debe estar entre 0 y 50 m.';
    var r = mal
      ? null
      : window.DISENO.aRed(dis.R, dis.D, {
          sec: sec,
          sin: sin,
          bocas: $$('#dis [data-boca]:checked').map(function (x) {
            return +x.dataset.boca;
          })
        });
    if (r && !r.ramas.length) mal = 'Marca al menos un tipo de labor.';
    if (r && r.ramas.length > MAXR)
      mal = 'Son ' + fx(r.ramas.length) + ' tramos y el máximo es ' + fx(MAXR) + '. Quita slots o nichos.';
    if (mal) {
      $('#disE').textContent = mal;
      return;
    }
    sale();
    foto();
    var a = P,
      D = dis.D;
    P = nuevo();
    ['nombre', 'pais', 'base', 'msnm', 'tExt', 'tInt', 'kwh', 'horas', 'eta', 'crit'].forEach(function (k) {
      P[k] = a[k];
    });
    P.nombre = a.ejemplo ? dis.nombre : a.nombre || dis.nombre;
    P.nodos = r.nodos;
    P.ramas = r.ramas;
    P.diseno = { metodo: D.metodo.n, por: D.metodo.por, niveles: D.niveles.length };
    P.tajos = window.PLANMINA.tajos(D, r, { panel: pn, pilar: pi });
    var bocas = r.nodos.some(function (n) {
      return n.sup;
    });
    dis = null;
    S.sel = null;
    esc0 = { off: {}, s: {}, cerr: {} };
    S.tab = 'modelo';
    S.color = 'tipo';
    cerrar();
    cambia();
    V.vista('3d', true);
    miraTajos();
    toast(
      fx(r.ramas.length) +
        ' tramos cargados.' +
        (bocas ? ' Sigue en «Plan de mina».' : ' Ahora marca las bocas en superficie.')
    );
  }
  /* metros y volumen por tipo, con las secciones que hoy tiene la red */
  function pDiseno() {
    var t = {},
      so = window.DISENO.solapes(P.nodos, P.ramas);
    P.ramas.forEach(function (b) {
      if (!TIPO[b.tipo]) return;
      var x = (t[b.tipo] = t[b.tipo] || [0, 0]),
        l = largo(b);
      x[0] += l;
      x[1] += Math.max(0, l - so[b.id]) * E.area(b);
    });
    var k = Object.keys(TIPO).filter(function (x) {
      return t[x];
    });
    if (!k.length) return '';
    return (
      '<div class="panel"><h2>Diseño importado</h2>' +
      (P.diseno
        ? '<p><b>' + esc(P.diseno.metodo) + '</b></p><p class="note">' + esc((P.diseno.por || []).join('. ')) + '.</p>'
        : '') +
      '<div class="tw"><table><thead><tr><th>Labor</th><th class="r">Metros</th><th class="r">Excavación, m³</th></tr></thead><tbody>' +
      k
        .map(function (x) {
          return (
            '<tr><td><i class="ct" style="background:' +
            CTIPO[x] +
            '"></i>' +
            TIPO[x] +
            '</td><td class="r">' +
            fx(t[x][0]) +
            '</td><td class="r">' +
            fx(t[x][1]) +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div></div>'
    );
  }
  /* un acceso muy largo dejaría los tajos diminutos: se encuadra donde se va a minar */
  function miraTajos() {
    if (!P.tajos || !P.tajos.length) return;
    V.encuadra(
      P.tajos.concat(
        P.tajos.map(function (t) {
          return { x: t.x, y: t.y, z: t.z + t.h };
        })
      ),
      { yaw: -0.6, pit: 0.62, ya: true }
    );
  }
  /* un tajo sin alguno de sus cruceros deja de existir */
  function sinTajos() {
    if (!P.tajos) return;
    P.tajos = P.tajos.filter(function (t) {
      return t.r.concat(t.r2).every(rama);
    });
  }
  function nuevaLab(r) {
    foto();
    var l = {
      id: uid('l'),
      n: 'Labor ' + (P.labores.length + 1),
      rama: r || '',
      act: true,
      w: 3,
      h: 3,
      L: 60,
      pers: 4,
      temp: 20,
      exp: 'no',
      eq: [],
      dt: 'lona',
      fuga: 3,
      codos: 1
    };
    P.labores.push(l);
    S.sel = { t: 'l', id: l.id };
    S.tab = 'modelo';
    cambia();
  }
  var ACC = {
    aforos: dAfo,
    afoplan: afoPlan,
    afoabrir: function () {
      pedir('aforo');
    },
    undo: function () {
      deshacer(hist, fut);
    },
    redo: function () {
      deshacer(fut, hist);
    },
    desel: function () {
      elegir(null);
    },
    nueva: nueva,
    archivo: archivoM,
    cerrar: cerrar,
    equil: function () {
      calcular();
      equilibrar();
    },
    addlab: function () {
      nuevaLab('');
    },
    labaqui: function () {
      nuevaLab(S.sel.id);
    },
    vacio: function () {
      cerrar();
      sale();
      foto();
      var a = P;
      P = nuevo();
      P.pais = a.pais;
      P.base = a.base;
      P.crit = clon(a.crit);
      S.sel = null;
      S.tab = 'modelo';
      S.modo = 'dib';
      V.vista('pl', true);
      cambia();
    },
    dxf: function () {
      pedir('dxf');
    },
    imp: function () {
      pedir('json');
    },
    exp: function () {
      bajarF(
        'ventilacion_' + hoy() + '.json',
        JSON.stringify(topo ? { P: P, A: A, solido: SO.empacar(topo.g, topo.o) } : { P: P, A: A }),
        'application/json'
      );
      cerrar();
    },
    ej: function () {
      cerrar();
      if (!P.ejemplo) guardar(true);
      demo().then(function (si) {
        if (!si) toast('No se pudo abrir el ejemplo: revisa la conexión');
      });
    },
    volverred: function () {
      location.reload();
    },
    borrar: function () {
      var s = S.sel;
      foto();
      if (s.t === 'r') {
        P.ramas = P.ramas.filter(function (b) {
          return b.id !== s.id;
        });
        sinTajos();
      } else if (s.t === 'l')
        P.labores = P.labores.filter(function (b) {
          return b.id !== s.id;
        });
      else {
        P.ramas = P.ramas.filter(function (b) {
          return b.a !== s.id && b.b !== s.id;
        });
        P.nodos = P.nodos.filter(function (n) {
          return n.id !== s.id;
        });
        sinTajos();
      }
      S.sel = null;
      cambia();
      toast('Borrado. Puedes volver con Deshacer.');
    },
    partir: function () {
      var b = rama(S.sel.id),
        a = nodo(b.a),
        z = nodo(b.b);
      foto();
      var n = {
          id: uid('n'),
          n: 'N' + (P.nodos.length + 1),
          x: (a.x + z.x) / 2,
          y: (a.y + z.y) / 2,
          z: ((+a.z || 0) + (+z.z || 0)) / 2
        },
        c = clon(b);
      c.id = uid('r');
      c.a = n.id;
      c.n = b.n + ' (2)';
      delete c.fan;
      delete c.Rx;
      delete c.autoRx;
      delete c.cerr;
      c.X = '';
      if (+b.L > 0) {
        b.L = +(b.L / 2).toFixed(1);
        c.L = b.L;
      }
      b.b = n.id;
      P.nodos.push(n);
      P.ramas.push(c);
      S.sel = { t: 'n', id: n.id };
      cambia();
    },
    girar: function () {
      var b = rama(S.sel.id),
        a = b.a;
      foto();
      b.a = b.b;
      b.b = a;
      cambia();
    },
    acurva: function () {
      var b = rama(S.sel.id),
        x = sol.ramas[b.id];
      foto();
      if (x.q < 0) {
        var a = b.a;
        b.a = b.b;
        b.b = a;
      }
      b.fan = Object.assign({ tipo: 'curva' }, E.curvaDe(Math.abs(x.q), x.fan));
      cambia();
    },
    addeq: function () {
      var l = labor(S.sel.id);
      foto();
      (l.eq = l.eq || []).push({ n: 'Scoop', hp: 90, dm: 85, fu: 60 });
      cambia();
    },
    deleq: function (el) {
      foto();
      labor(S.sel.id).eq.splice(+el.dataset.i, 1);
      cambia();
    },
    volver: function () {
      esc0 = { off: {}, s: {}, cerr: {} };
      S.gas = null;
      calcular();
      pinta();
    },
    gas: simGas,
    velmin: velMin,
    play: function () {
      S.play = !S.play;
      if (S.play && S.gi >= S.gas.g.t.length - 1) S.gi = 0;
      lateral();
      anima();
    },
    csv: csv,
    imprimir: function () {
      window.print();
    }
  };
  document.addEventListener('click', function (e) {
    if (e.target.id === 'ov') {
      cerrar();
      return;
    }
    var t = e.target.closest('[data-a],[data-t],[data-m],[data-v],[data-ir],[data-est],[data-anul]');
    if (!t || t.disabled) return;
    var d = t.dataset;
    if (d.a) {
      ACC[d.a] && ACC[d.a](t);
      return;
    }
    if (d.t) {
      S.tab = d.t;
      S.play = false;
      if (d.t === 'ctl') S.color = 'ctl';
      else if (d.t === 'eta') S.color = 'eta';
      else if (S.color === 'ctl') S.color = 'aire';
      if (d.t !== 'eta' && S.color === 'eta') S.color = 'aire';
      if (d.t !== 'sim' && S.color === 'gas') S.color = 'aire';
      if (d.t === 'sim' && S.gas) S.color = 'gas';
      if (d.t !== 'sim' && escena()) {
        esc0 = { off: {}, s: {}, cerr: {} };
        calcular();
      }
      S.modo = 'ver';
      V.soltar();
      pinta();
      window.scrollTo(0, 0);
      return;
    }
    if (d.m) {
      S.modo = d.m;
      V.soltar();
      if (S.tab !== 'modelo') S.tab = 'modelo';
      if (d.m === 'dib') {
        V.vista('pl');
        S.sel = null;
      }
      pinta();
      return;
    }
    if (d.v) {
      if (d.v === '+') V.zoom(1.3);
      else if (d.v === '-') V.zoom(1 / 1.3);
      else if (d.v === 'fit') V.fit();
      else V.vista(d.v);
      return;
    }
    if (d.ir) {
      var p = d.ir.split(':');
      elegir({ t: p[0], id: p[1] });
      return;
    }
    if (d.est) {
      dMed(d.est);
      return;
    }
    if (d.anul) {
      var m = prompt('Motivo de la anulación. El registro queda guardado y marcado como anulado.');
      if (!m || !m.trim()) return;
      var a = A.filter(function (x) {
        return x.id === d.anul;
      })[0];
      a.anul = { m: m.trim().slice(0, 200), ts: Date.now(), uid: S.uid || null };
      guardar(true);
      if (S.mina) subir('aforos', a.id, a);
      cerrar();
      pinta();
      toast('Medición anulada');
    }
  });
  document.addEventListener('keydown', function (e) {
    var ed2 = /INPUT|SELECT|TEXTAREA/.test((e.target || {}).tagName);
    if (e.key === 'Escape') {
      if (!$('#ov').hidden) cerrar();
      else {
        V.soltar();
        S.modo = 'ver';
        elegir(null);
      }
    }
    if (ed2) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      ACC[e.shiftKey ? 'redo' : 'undo']();
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && S.sel && S.tab === 'modelo' && $('#ov').hidden) {
      e.preventDefault();
      ACC.borrar();
    }
  });

  var MI = window.MINADO({
    P: function () {
      return P;
    },
    S: S,
    cr: function () {
      return cr;
    },
    $: $,
    $$: $$,
    fx: fx,
    esc: esc,
    sv: sv,
    num: num,
    kp: kp,
    tag: tag,
    uid: uid,
    hoy: hoy,
    area: E.area,
    rama: rama,
    dlg: dlg,
    cerrar: cerrar,
    toast: toast,
    foto: foto,
    cambia: cambia,
    escribe: escribe,
    lateral: function () {
      if (S.tab === 'plan') lateral();
    },
    pinta: pinta,
    fechas: rehaceCampo,
    ir: function (f) {
      irFecha(f);
    },
    baja: bajarF,
    elige: function (tipo, varios, f) {
      pedir('solidos');
      var i = $('#file');
      i.accept = tipo;
      i.multiple = varios;
      alElegir = f;
    },
    frentes: agregaFrentes
  });
  Object.assign(ACC, MI.acc);
  /* agrega a Planificación los frentes que faltan; nunca cambia uno que ya existe */
  async function agregaFrentes(L) {
    if (!sb || !S.mina || !escribe()) throw new Error('sin permiso');
    var r = await sb.from('docs').select('id,data').eq('mina_id', S.mina.id).eq('coll', 'frentes');
    if (r.error) throw r.error;
    var ya = {},
      de = {},
      N = [],
      rep = 0;
    (r.data || []).forEach(function (d) {
      ya[
        String((d.data && d.data.nombre) || '')
          .trim()
          .toLowerCase()
      ] = d.id;
    });
    L.forEach(function (f) {
      var k = f.nombre.trim().toLowerCase();
      if (ya[k]) {
        de[f.clave] = ya[k];
        rep++;
      } else {
        de[f.clave] = uid('f');
        N.push(f);
      }
    });
    var filas = N.map(function (f) {
      var d = {
        id: de[f.clave],
        nombre: f.nombre.slice(0, 60),
        tipo: f.tipo,
        ancho: +(+f.ancho).toFixed(2),
        alto: +(+f.alto).toFixed(2),
        activo: true,
        prior: null,
        dens: f.dens || null,
        ts: Date.now()
      };
      if (f.seq) d.seq = Object.assign({}, f.seq, { antes: (f.seq.antes && de[f.seq.antes]) || null });
      return { mina_id: S.mina.id, coll: 'frentes', id: d.id, data: d };
    });
    if (filas.length) {
      var x = await sb.from('docs').insert(filas);
      if (x.error) throw x.error;
    }
    return { n: filas.length, ya: rep };
  }

  /* ---------- arranque ---------- */
  /* topografía 3D: vive en el equipo; el modelo solo guarda su nombre y ajustes */
  var SO = window.SOLIDO,
    campo = null,
    GL = null,
    topo = null,
    mall = null,
    solV = 1,
    redV = true;
  function ktopo() {
    return S.mina ? 'm_' + S.mina.id : 'local';
  }
  /* la malla se arma en otro núcleo; si entretanto llega otra topografía, vale la última pedida */
  var LIBT = ['vendor/earcut-3.3.0.js', 'vent/solido.js'],
    nT = 0,
    M3 = window.M3D;
  function muestra() {
    redV = true;
    botTopo();
    leyenda();
    V.pinta();
  }
  /* ---------- sólidos del diseño ----------
     Sin topografía cargada, el diseño se ve con su sección real y sus tajos. Se rehace solo si cambia la geometría o las
     fechas; al cambiar de color solo se repinta. */
  var cu = null,
    cuV = 1,
    cuT = true,
    cuK = '',
    cuC = '',
    cuN = 0;
  function cuClave() {
    var h = 0,
      s = 0;
    P.ramas.forEach(function (b, i) {
      s += (i + 1) * ((+b.w || 0) * 3 + (+b.h || 0) * 7) + (ET.num(b.ini) || 0) * (i % 97) + (ET.num(b.fin) || 0);
    });
    P.nodos.forEach(function (n, i) {
      h += (i + 1) * ((+n.x || 0) + 2 * (+n.y || 0) + 3 * (+n.z || 0));
    });
    (P.tajos || []).forEach(function (t, i) {
      s += (i + 1) * ((ET.num(t.ini) || 0) + (t.hecho ? 7 : 0)) + (ET.num(t.fin) || 0);
    });
    return [P.ramas.length, P.nodos.length, (P.tajos || []).length, h, s].join();
  }
  function conCuerpo() {
    return !mall && !!P.diseno && P.ramas.length > 0;
  }
  function cuMes(f) {
    var g = ET.rango(P),
      n = ET.num(f);
    return g && n != null ? n - g[0] + 1 : 0;
  }
  function cuerpo() {
    if (!conCuerpo()) {
      if (cu) {
        cu = null;
        cuK = '';
        cuN++;
        if (GL && !mall) GL.pon(null);
        botTopo();
      }
      return;
    }
    var k = cuClave();
    if (cu && k === cuK) {
      pintaCuerpo();
      return;
    }
    var n = ++cuN;
    cuK = k;
    M3.cargar()
      .then(function () {
        if (n !== cuN || !conCuerpo()) return;
        if (!GL) GL = M3.crear($('#gl'));
        if (!GL) return;
        var zs = [],
          m0 = ET.rango(P);
        P.ramas.forEach(function (b) {
          if (b.zona && zs.indexOf(b.zona) < 0) zs.push(b.zona);
        });
        var m = window.CUERPO.arma(
          P,
          function (f) {
            var x = m0 && ET.num(f);
            return x == null || !m0 ? 0 : x - m0[0] + 1;
          },
          zs
        );
        if (!m) return;
        var o = M3.cuerpos(m);
        /* primera vez que se ve este diseño: los ejes se ocultan para no tapar los sólidos */
        if (!cu) redV = false;
        cu = { m: m, o: o, zonas: zs };
        GL.pon(o, m.caja, { radio: 9 });
        cuC = '';
        pintaCuerpo();
        botTopo();
        V.pinta();
      })
      .catch(function () {});
  }
  function pintaCuerpo() {
    if (!cu || !GL) return;
    cu.o.verTajos(cuT, S.color === 'real');
    var R = P.ramas.map(colorR),
      T = (P.tajos || []).map(function (t) {
        return MI.colorT(t, S.color);
      }),
      k = R.join('') + T.join('');
    if (k !== cuC) {
      cuC = k;
      cu.o.tinta(
        function (i) {
          return R[i];
        },
        function (i) {
          return T[i];
        }
      );
    }
    GL.fecha(S.fecha ? cuMes(S.fecha) : -1, S.zona ? cu.zonas.indexOf(S.zona) + 1 : 0, S.color === 'eta');
    GL.refresca();
  }
  function armaTopo(q, o) {
    var n = ++nT;
    if (!q) {
      topo = null;
      mall = null;
      rehaceCampo();
      if (GL) GL.pon(null);
      cu = null;
      cuK = '';
      muestra();
      cuerpo();
      return Promise.resolve(false);
    }
    return Promise.all([window.CALC.corre(LIBT, 'SOLIDO.malla', [q, o]), M3.cargar()]).then(function (r) {
      var m = r[0];
      if (n !== nT || !m) return false;
      topo = { g: q, o: o };
      mall = m;
      cu = null;
      campo = ET.abreCampo(o.t) || ET.campoDe(P, m.caja);
      if (!GL) GL = M3.crear($('#gl'));
      if (GL)
        GL.pon(M3.galerias(m, campo ? Object.assign({ alto: o.alto }, campo) : null), m.caja, { radio: o.alto * 2 });
      solV = 1;
      mira();
      muestra();
      return true;
    });
  }
  function botTopo() {
    var h = !!(GL && (mall || cu)),
      v = cu ? cuV : solV;
    $('#bSol').hidden = $('#bEj').hidden = !h;
    $('#bSol').textContent = 'Galerías: ' + ['no', 'sólidas', 'transparentes'][v];
    $('#bSol').classList.toggle('on', v > 0);
    $('#bEj').classList.toggle('on', redV);
    $('#bTj').hidden = !(h && cu && P.tajos && P.tajos.length && cuV);
    $('#bTj').classList.toggle('on', cuT);
  }
  /* mina modelo: se genera en el equipo y vive en memoria, igual que la de ejemplo; se abre ya planificada y ventilada */
  function modelo() {
    var P0 = P;
    cerrar();
    carga(true, 'Creando la mina modelo…');
    return window.CALC.corre(
      ['normas.js', 'vent/engine-vent.js', 'vent/diseno.js', 'vent/plan-mina.js', 'vent/compara.js', 'vent/modelo.js'],
      'MODELO.arma',
      []
    )
      .then(function (m) {
        if (P !== P0) return;
        if (!P.ejemplo) guardar(true);
        if (!P.demo) AR = A;
        P = Object.assign(nuevo(), {
          demo: true,
          ejemplo: true,
          modelo: true,
          base: 'pais',
          nombre: 'Mina modelo por subniveles',
          msnm: 3000,
          tExt: 12,
          tInt: 18,
          nodos: m.nodos,
          ramas: m.ramas,
          tajos: m.tajos,
          diseno: m.diseno,
          plan: { ini: hoy().slice(0, 7), o: {}, flota: 'mediana' }
        });
        A = [];
        hist = [];
        fut = [];
        S.sel = S.gas = S.zona = S.vida = S.fecha = null;
        esc0 = { off: {}, s: {}, cerr: {} };
        armaTopo(null);
        MI.aplica(m.real);
        S.tab = 'plan';
        calcular();
        V.vista('3d', true);
        return MI.programa(true)
          .then(function (r) {
            return r && MI.busca({ flota: 'mediana' }, true);
          })
          .then(function () {
            S.color = 'tipo';
            pinta();
            V.encuadra(P.nodos, { yaw: -0.6, pit: 0.62, ya: true });
            carga(false);
          });
      })
      .catch(function (e) {
        console.error(e);
        carga(false);
        toast('No se pudo abrir la mina modelo');
      });
  }
  ACC.modelo = modelo;
  ACC.tajos3d = function () {
    cuT = !cuT;
    pintaCuerpo();
    botTopo();
    V.pinta();
  };
  function ponTopo(g, o) {
    if (!g.polis.length && !g.caras.length) {
      toast('El DXF no trae contornos cerrados ni caras 3D');
      return Promise.resolve(false);
    }
    return armaTopo(g, o)
      .then(function (si) {
        if (!si) {
          toast('Los contornos no forman ninguna labor');
          return false;
        }
        if (P.demo) sale(true);
        if (P.ejemplo) {
          foto();
          var a = P;
          P = nuevo();
          P.pais = a.pais;
          P.base = a.base;
          P.nombre = o.n || '';
          S.sel = null;
          S.tab = 'modelo';
          cambia();
        }
        SO.guardar(ktopo(), SO.empacar(g, o)).catch(function () {
          toast('La topografía se ve, pero no se pudo guardar en este equipo');
        });
        V.vista('3d', true);
        return true;
      })
      .catch(function (e) {
        toast('No se pudo mostrar la topografía: ' + ((e && e.message) || 'error'));
        return false;
      });
  }
  function dTopo() {
    var o = (topo && topo.o) || { alto: 4.5, rel: 0.45 },
      m = mall;
    dlg(
      '<h2>Topografía 3D</h2>' +
        (m
          ? '<p>' +
            esc(o.n || 'Topografía') +
            ': ' +
            fx(m.lab) +
            ' labores (' +
            fx(m.aL) +
            ' m²) y ' +
            fx(m.pil) +
            ' pilares (' +
            fx(m.aP) +
            ' m²).</p>'
          : '<p>Sube el DXF del levantamiento: contornos de las labores y de los pilares como polilíneas con cota, o el sólido como caras 3D. Se dibujan como galerías reales detrás de la red.</p>') +
        '<form id="ft"><div class="fg">' +
        inp('Alto de las labores', 'alto', o.alto, 'm') +
        selc('La línea levantada va', 'rel', String(o.rel), [
          ['0', 'En el piso'],
          ['0.45', 'A media altura'],
          ['1', 'En el techo']
        ]) +
        '</div><div class="row">' +
        (m
          ? '<button class="btn">Aplicar</button><button type="button" class="btn g" data-a="topoF">Cambiar DXF</button><button type="button" class="btn g" data-a="topoQ">Quitar</button>'
          : '<button type="button" class="btn" data-a="topoF">Elegir DXF</button>') +
        '<button type="button" class="btn g" data-a="cerrar">Cerrar</button></div></form><p class="note" style="margin-top:12px">Queda guardada en este equipo, no en la nube. «Descargar copia» la incluye.</p>'
    );
  }
  ACC.topo = dTopo;
  ACC.topoF = function () {
    pedir('topo');
  };
  ACC.topoQ = function () {
    if (!P.demo) SO.quitar(ktopo()).catch(function () {});
    armaTopo(null);
    cerrar();
    V.fit();
  };
  ACC.sol = function () {
    if (cu) {
      cuV = (cuV + 1) % 3;
      if (!cuV) redV = true;
    } else solV = (solV + 1) % 3;
    botTopo();
    leyenda();
    V.pinta();
  };
  ACC.ejes = function () {
    redV = !redV;
    botTopo();
    leyenda();
    V.pinta();
  };
  document.addEventListener('submit', function (e) {
    if (e.target.id !== 'ft' || !topo) return;
    var a = num($('#ft [data-k=alto]').value),
      r = num($('#ft [data-k=rel]').value);
    if (!(a >= 1 && a <= 60)) {
      toast('El alto debe estar entre 1 y 60 m');
      return;
    }
    var o = Object.assign({}, topo.o, { alto: a, rel: r });
    cerrar();
    if (P.demo) armaTopo(topo.g, o);
    else ponTopo(topo.g, o);
  });
  /* ---------- la mina en el tiempo ---------- */
  var NUBE = null,
    RV = null,
    RK = '';
  /* lo que se dibuja y se puede tocar: lo abierto en la fecha y, si hay zona aislada, solo esa zona */
  function redVista() {
    if (!S.fecha && !S.zona) return P;
    var k = [S.fecha, S.zona, P.ramas.length, P.nodos.length, hist.length, fut.length].join('|');
    if (RV && RK === k && RV.de === P) return RV;
    var us = {},
      R = P.ramas.filter(function (b) {
        var v = vivR(b) && (!S.zona || b.zona === S.zona);
        if (v) us[b.a] = us[b.b] = 1;
        return v;
      });
    RK = k;
    RV = {
      de: P,
      ramas: R,
      nodos: P.nodos.filter(function (n) {
        return us[n.id] || (!S.zona && S.modo !== 'ver');
      })
    };
    return RV;
  }
  function labVista() {
    return !S.fecha && !S.zona
      ? deHoy()
      : P.labores.filter(function (l) {
          var b = RI[l.rama];
          return b && vivR(b) && ET.existe(l, S.fecha) && (!S.zona || b.zona === S.zona);
        });
  }
  function rehaceCampo() {
    RV = null;
    S.vida = null;
    if (!mall) {
      campo = null;
      return;
    }
    if (topo && topo.o.t && ET.abreCampo(topo.o.t)) return;
    campo = ET.campoDe(P, mall.caja);
    if (GL)
      GL.pon(M3.galerias(mall, campo ? Object.assign({ alto: topo.o.alto }, campo) : null), mall.caja, {
        radio: topo.o.alto * 2
      });
  }
  /* pasa fecha y zona a la tarjeta gráfica: no rehace la malla */
  var nId = 0;
  function mira() {
    if (mall) {
      var v = mall.e.length ? mall.e : mall.v,
        T = campo ? ET.mesCampo(campo, S.fecha) : -1,
        Zn = campo && S.zona ? campo.zonas.indexOf(S.zona) + 1 : 0;
      /* solo cuenta como mina lo que existe en la fecha y zona elegidas */
      if (campo && (T >= 0 || Zn)) {
        var o = [],
          p = Math.max(1, Math.floor(v.length / 3 / 20000)) * 3;
        for (var i = 0; i + 2 < v.length; i += p) {
          var a = Math.floor((v[i] + mall.c[0] - campo.x) / campo.d),
            b = Math.floor((v[i + 1] + mall.c[1] - campo.y) / campo.d),
            k = (b * campo.w + a) * 4;
          if (
            a < 0 ||
            b < 0 ||
            a >= campo.w ||
            b >= campo.h ||
            !campo.datos[k] ||
            (T >= 0 && campo.datos[k] > T) ||
            (Zn && campo.datos[k + 2] !== Zn)
          )
            continue;
          o.push(v[i], v[i + 1], v[i + 2]);
        }
        if (o.length) v = o;
      }
      NUBE = { v: v, c: mall.c, id: ++nId };
    } else NUBE = null;
    if (GL)
      GL.fecha(
        campo ? ET.mesCampo(campo, S.fecha) : -1,
        campo && S.zona ? campo.zonas.indexOf(S.zona) + 1 : 0,
        S.color === 'eta'
      );
    MK = '';
  }
  function irFecha(f, rapido) {
    S.fecha = f;
    S.gas = null;
    if (S.sel && S.sel.t === 'r' && rama(S.sel.id) && !vivR(rama(S.sel.id))) S.sel = null;
    if (S.sel && S.sel.t === 'l' && S.tab !== 'modelo') S.sel = null;
    mira();
    var t = performance.now();
    calcular();
    tCal = performance.now() - t;
    if (rapido) {
      maximo();
      pintaCuerpo();
      V.pinta();
      barra();
    } else pinta();
  }
  var tinte = '',
    tCal = 0,
    corre = null,
    tFin;
  function moverFecha(n) {
    var g = ET.rango(P, campo);
    if (!g) return;
    n = Math.max(g[0], Math.min(g[1], n));
    irFecha(ET.fecha(n), true);
    clearTimeout(tFin);
    if (!corre)
      tFin = setTimeout(function () {
        pinta();
      }, 220);
  }
  function paraVida() {
    clearTimeout(corre);
    corre = null;
    barra();
  }
  function pasoVida() {
    var g = ET.rango(P, campo),
      n = ET.num(S.fecha);
    if (!corre || !g || document.hidden) {
      paraVida();
      return;
    }
    if (n >= g[1]) {
      corre = null;
      pinta();
      return;
    }
    moverFecha(n + 1);
    corre = setTimeout(pasoVida, Math.max(30, 130 - tCal));
  }
  ACC.vplay = function () {
    if (corre) {
      corre = (clearTimeout(corre), null);
      pinta();
      return;
    }
    var g = ET.rango(P, campo);
    if (!g) return;
    if (!S.fecha || ET.num(S.fecha) >= g[1]) S.fecha = ET.fecha(g[0]);
    corre = setTimeout(pasoVida, 40);
    barra();
  };
  ACC.vant = function () {
    moverFecha((ET.num(S.fecha) || 0) - 1);
  };
  ACC.vsig = function () {
    moverFecha((ET.num(S.fecha) || 0) + 1);
  };
  ACC.vtodo = function () {
    var g = ET.rango(P, campo);
    paraVida();
    if (!g) return;
    irFecha(
      S.fecha
        ? null
        : ET.RE.test(P.corte || '')
          ? P.corte
          : ET.fecha(Math.min(g[1], Math.max(g[0], ET.num(hoy().slice(0, 7)))))
    );
  };
  /* barra de tiempo: superficie abierta y rellena de fondo, y el mes elegido */
  var BK = '';
  function barra() {
    var g = ET.rango(P, campo),
      v = $('#vida');
    v.hidden = !g;
    $('#stage').classList.toggle('convida', !!g);
    if (!g) return;
    var k = [g.join(), campo && campo.w, P.ramas.length, topo && topo.o.n].join('|');
    if (k !== BK) {
      BK = k;
      $('#vfondo').innerHTML = fondoVida(g);
      var i = $('#vmes');
      i.min = g[0];
      i.max = g[1];
    }
    $('#vmes').value = S.fecha ? ET.num(S.fecha) : g[1];
    $('#vmes').setAttribute('aria-valuetext', S.fecha ? ET.texto(S.fecha) : 'Todo el diseño');
    $('#vtxt').textContent = S.fecha ? ET.texto(S.fecha) : 'Todo el diseño';
    $('#vtodo').classList.toggle('on', !S.fecha);
    $('#vplay').textContent = corre ? '❚❚' : '▶';
    $('#vplay').setAttribute('aria-label', corre ? 'Pausar' : 'Reproducir la vida de la mina');
    v.classList.toggle('sin', !S.fecha);
    $('#bZona').hidden = !S.zona;
    $('#bZona').textContent = S.zona ? S.zona + ' ✕' : '';
  }
  function curvaVida(g) {
    var n = g[1] - g[0] + 1,
      A = new Float64Array(n + 1),
      C = new Float64Array(n + 1);
    function p(X, m, v) {
      X[Math.max(0, Math.min(n, m - g[0]))] += v;
    }
    if (campo) {
      for (var i = 0; i < campo.datos.length; i += 4) {
        var a = campo.datos[i],
          c = campo.datos[i + 1];
        if (a) {
          p(A, campo.m0 + a - 1, 1);
          if (c) p(C, campo.m0 + c - 1, 1);
        }
      }
    } else
      P.ramas.forEach(function (b) {
        var L = largo(b);
        p(A, ET.num(b.ini) == null ? g[0] : ET.num(b.ini), L);
        if (ET.num(b.fin) != null) p(C, ET.num(b.fin), L);
      });
    for (var j = 1; j < n; j++) {
      A[j] += A[j - 1];
      C[j] += C[j - 1];
    }
    return { n: n, a: A, c: C };
  }
  function fondoVida(g) {
    var q = curvaVida(g),
      m = Math.max(1, q.a[q.n - 1]),
      d = '',
      e = '',
      i;
    for (i = 0; i < q.n; i++) {
      var x = ((i / Math.max(1, q.n - 1)) * 1000).toFixed(1);
      d += 'L' + x + ' ' + (40 - (38 * q.a[i]) / m).toFixed(1);
      e += 'L' + x + ' ' + (40 - (38 * q.c[i]) / m).toFixed(1);
    }
    var y0 = Math.ceil(g[0] / 12),
      t = '';
    for (var y = y0; y * 12 <= g[1]; y++) {
      if (g[1] - g[0] > 150 && y % 2) continue;
      t += '<span style="left:' + (((y * 12 - g[0]) / (g[1] - g[0] || 1)) * 100).toFixed(2) + '%">' + y + '</span>';
    }
    return (
      '<svg viewBox="0 0 1000 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40' +
      d +
      'V40Z" fill="#4FA3C7" opacity=".55"/><path d="M0 40' +
      e +
      'V40Z" fill="#7C6A92"/></svg><div class="an">' +
      t +
      '</div>'
    );
  }
  /* zonas: rótulo sobre el modelo, encuadre y aislamiento */
  function listaZonas() {
    return ET.zonas(P, campo, S.fecha);
  }
  var RZ = null,
    RZk = '';
  function rotulos() {
    if (S.color !== 'eta' || S.zona) return [];
    var k = S.fecha + '|' + P.ramas.length + '|' + (campo && campo.w);
    if (k !== RZk) {
      RZk = k;
      RZ = listaZonas().map(function (z) {
        return {
          n: z.n,
          x: (z.caja[0] + z.caja[3]) / 2,
          y: (z.caja[1] + z.caja[4]) / 2,
          z: z.caja[5],
          c: z.est ? ET.EST[z.est][1] : '#9FB4C1'
        };
      });
    }
    return RZ;
  }
  function puntosZona(n) {
    var N = {},
      L = [];
    P.nodos.forEach(function (q) {
      N[q.id] = q;
    });
    P.ramas.forEach(function (b) {
      if (b.zona === n) {
        if (N[b.a]) L.push(N[b.a]);
        if (N[b.b]) L.push(N[b.b]);
      }
    });
    return L;
  }
  function aisla(n) {
    S.zona = n || null;
    S.sel = null;
    mira();
    if (n) V.encuadra(puntosZona(n));
    pinta();
  }
  ACC.zver = function (el) {
    V.encuadra(puntosZona(el.dataset.z));
  };
  ACC.zais = function (el) {
    aisla(S.zona === el.dataset.z ? null : el.dataset.z);
  };
  ACC.zfin = function () {
    aisla(null);
    V.fit();
  };
  ACC.azona = function () {
    var b = rama(S.sel.id);
    foto();
    var n = 0;
    P.ramas.forEach(function (k) {
      if (k.zona !== b.zona) return;
      ['ini', 'fin'].forEach(function (c) {
        if (b[c]) k[c] = b[c];
        else delete k[c];
      });
      n++;
    });
    rehaceCampo();
    cambia();
    toast(fx(n) + ' tramos de ' + b.zona + ' con las mismas fechas. Puedes volver con Deshacer.');
  };
  ACC.corte = function () {
    foto();
    if (P.corte === S.fecha) delete P.corte;
    else P.corte = S.fecha;
    cambia();
  };
  /* mini-mapa en planta: qué hay abierto y dónde estás mirando */
  var MK = '',
    MB = null,
    MC = null,
    mapaV = true;
  function baseMapa() {
    var K = mall ? mall.caja : null,
      cv = $('#mapita'),
      W = cv.width,
      H = cv.height;
    if (!K) {
      if (!P.nodos.length) return null;
      K = [1 / 0, 1 / 0, 0, -1 / 0, -1 / 0, 0];
      P.nodos.forEach(function (n) {
        K[0] = Math.min(K[0], n.x);
        K[1] = Math.min(K[1], n.y);
        K[3] = Math.max(K[3], n.x);
        K[4] = Math.max(K[4], n.y);
      });
    }
    var s = Math.min((W - 24) / Math.max(1, K[3] - K[0]), (H - 24) / Math.max(1, K[4] - K[1])),
      cx = (K[0] + K[3]) / 2,
      cy = (K[1] + K[4]) / 2,
      o = document.createElement('canvas');
    o.width = W;
    o.height = H;
    var x = o.getContext('2d');
    MC = { s: s, cx: cx, cy: cy, W: W, H: H };
    if (campo) {
      var im = document.createElement('canvas');
      im.width = campo.w;
      im.height = campo.h;
      var c = im.getContext('2d'),
        D = c.createImageData(campo.w, campo.h),
        T = ET.mesCampo(campo, S.fecha),
        z = S.zona ? campo.zonas.indexOf(S.zona) + 1 : 0;
      for (var j = 0; j < campo.h; j++)
        for (var i = 0; i < campo.w; i++) {
          var k = (j * campo.w + i) * 4,
            a = campo.datos[k],
            f = campo.datos[k + 1],
            p = ((campo.h - 1 - j) * campo.w + i) * 4,
            q = !a
              ? null
              : T < 0
                ? [79, 163, 199]
                : a > T
                  ? [44, 62, 78]
                  : f && f <= T
                    ? [124, 106, 146]
                    : T - a < 3
                      ? [240, 138, 60]
                      : [79, 163, 199];
          if (q) {
            D.data[p] = q[0];
            D.data[p + 1] = q[1];
            D.data[p + 2] = q[2];
            D.data[p + 3] = z && campo.datos[k + 2] !== z ? 60 : 255;
          }
        }
      c.putImageData(D, 0, 0);
      x.imageSmoothingEnabled = true;
      x.drawImage(
        im,
        W / 2 + (campo.x - cx) * s,
        H / 2 - (campo.y + campo.h * campo.d - cy) * s,
        campo.w * campo.d * s,
        campo.h * campo.d * s
      );
    } else {
      var N = {};
      P.nodos.forEach(function (n) {
        N[n.id] = n;
      });
      x.strokeStyle = '#4FA3C7';
      x.lineWidth = 2;
      x.beginPath();
      P.ramas.forEach(function (b) {
        var a = N[b.a],
          z = N[b.b];
        if (!a || !z || !vivR(b)) return;
        x.moveTo(W / 2 + (a.x - cx) * s, H / 2 - (a.y - cy) * s);
        x.lineTo(W / 2 + (z.x - cx) * s, H / 2 - (z.y - cy) * s);
      });
      x.stroke();
    }
    return o;
  }
  function mapita(C, W, H) {
    var cv = $('#mapita');
    if (!mapaV || !cv.offsetParent) return;
    var kb = [S.fecha, S.zona, P.ramas.length, !!mall, hist.length].join('|'),
      k = kb + [C.yaw, C.pit, C.s, C.px, C.py, C.cx, C.cy, W, H].join();
    if (k === MK) return;
    if (MB === null || MK.indexOf(kb) !== 0) MB = baseMapa();
    MK = k;
    var x = cv.getContext('2d');
    x.clearRect(0, 0, cv.width, cv.height);
    if (!MB) return;
    x.drawImage(MB, 0, 0);
    if (C.pit < 0.2) return;
    var q = V.esquinas(mall ? (mall.caja[2] + mall.caja[5]) / 2 : C.cz);
    x.strokeStyle = '#fff';
    x.lineWidth = 3;
    x.fillStyle = '#ffffff1c';
    x.beginPath();
    q.forEach(function (p, i) {
      x[i ? 'lineTo' : 'moveTo'](MC.W / 2 + (p.x - MC.cx) * MC.s, MC.H / 2 - (p.y - MC.cy) * MC.s);
    });
    x.closePath();
    x.fill();
    x.stroke();
  }
  function tocaMapa(e) {
    if (!MC || (e.type === 'pointermove' && !e.buttons)) return;
    var r = e.target.getBoundingClientRect(),
      X = MC.cx + (((e.clientX - r.left) / r.width) * MC.W - MC.W / 2) / MC.s,
      Y = MC.cy - (((e.clientY - r.top) / r.height) * MC.H - MC.H / 2) / MC.s,
      m = 1 / 0,
      z = 0;
    P.nodos.forEach(function (n) {
      var d = Math.hypot(n.x - X, n.y - Y);
      if (d < m) {
        m = d;
        z = +n.z || 0;
      }
    });
    if (mall) z = Math.max(mall.caja[2], Math.min(mall.caja[5], z));
    V.ir(Object.assign(V.estado(), { x: X, y: Y, z: z }), e.type === 'pointermove');
  }
  $('#mapita').addEventListener('pointerdown', function (e) {
    e.preventDefault();
    e.target.setPointerCapture(e.pointerId);
    tocaMapa(e);
  });
  $('#mapita').addEventListener('pointermove', tocaMapa);
  $('#vmes').addEventListener('input', function (e) {
    paraVida();
    moverFecha(+e.target.value);
  });
  ACC.mapa = function () {
    mapaV = !mapaV;
    $('#mapita').hidden = !mapaV;
    MK = '';
    V.pinta();
  };
  ACC.vuelve = function () {
    if (!V.vuelve()) toast('No hay vista anterior');
  };
  ACC.mano = function () {
    V.mano(!V.mano());
    $('#bMano').classList.toggle('on', V.mano());
    $('#cv').classList.toggle('mano', V.mano());
  };
  /* panel Etapas */
  function vEta() {
    var g = ET.rango(P, campo),
      h = '<div class="panel">';
    if (!g)
      return (
        h +
        '<h2>La mina en el tiempo</h2><p>Una mina no trabaja toda a la vez: abre por zonas, produce, se rellena y se cierra. Pon la zona y las fechas de cada tramo y el aire se calcula solo con lo que está abierto ese mes.</p><ol style="margin:8px 0;padding-left:20px"><li>Toca un tramo en el modelo.</li><li>En «Etapa», escribe la zona, cuándo abre y cuándo se rellena.</li><li>Usa «Aplicar estas fechas a toda la zona» para no repetir.</li></ol></div>'
      );
    var f = S.fecha,
      Z = listaZonas(),
      n = P.labores.filter(viv).length,
      ab = Z.reduce(function (a, z) {
        return a + z.abierto;
      }, 0),
      re = Z.reduce(function (a, z) {
        return a + z.relleno;
      }, 0),
      ha = campo && campo.zonas.length,
      u = ha ? 'ha' : 'm',
      m3 = (P.relleno || []).reduce(function (a, q) {
        return a + (!f || q[0] <= f ? +q[1] || 0 : 0);
      }, 0);
    h +=
      '<div class="phd"><h2>' +
      (f ? 'Mina en ' + ET.texto(f) : 'Todo el diseño a la vez') +
      '</h2>' +
      (f
        ? '<button class="btn g sm" data-a="corte">' +
          (P.corte === f ? 'Quitar como fecha inicial' : 'Abrir siempre aquí') +
          '</button>'
        : '') +
      '</div>';
    if (!f)
      h +=
        '<p>Así se ve la suma de toda la vida de la mina. Nunca estuvo todo abierto a la vez: elige una fecha en la barra de abajo.</p>';
    h +=
      '<div class="kp">' +
      kp('Abierto', fx(ab, ha ? 1 : 0), u) +
      kp('Relleno y cerrado', fx(re, ha ? 1 : 0), u) +
      kp('Frentes activos', fx(n)) +
      kp('Relleno colocado', m3 ? fx(m3 / 1e6, 2) : '—', m3 ? 'Mm³' : '') +
      kp('Aire requerido', fx(req.Q), 'm³/min') +
      kp(
        'Aire que entra',
        sol.ok ? fx(sol.entra * 60) : '—',
        'm³/min',
        sol.ok && req.Q ? (sol.entra * 60 >= req.Q * 0.995 ? 'ok' : 'bad') : ''
      ) +
      '</div></div>';
    h +=
      '<div class="panel"><h2>Zonas</h2><div class="zn">' +
      Z.map(function (z) {
        function b(v, c) {
          return v > 0 ? '<i style="flex:' + v.toFixed(3) + ';background:' + c + '"></i>' : '';
        }
        return (
          '<div class="z' +
          (S.zona === z.n ? ' on' : '') +
          '"><div class="phd"><b>' +
          esc(z.n) +
          '</b><span class="note">' +
          (z.est ? ET.EST[z.est][0] : '') +
          (z.frentes ? ' · ' + z.frentes + (z.frentes > 1 ? ' frentes' : ' frente') : '') +
          '</span></div><div class="br" role="img" aria-label="Abierto ' +
          fx((z.abierto / z.tot) * 100) +
          ' %, relleno ' +
          fx((z.relleno / z.tot) * 100) +
          ' %, por abrir ' +
          fx((z.plan / z.tot) * 100) +
          ' %">' +
          b(z.avance, '#F08A3C') +
          b(z.abierto - z.avance, '#4FA3C7') +
          b(z.relleno, '#7C6A92') +
          b(z.plan, 'var(--line)') +
          '</div><div class="phd"><span class="note" style="flex:1">' +
          (isFinite(z.ini)
            ? ET.texto(ET.fecha(z.ini)) + (isFinite(z.fin) ? ' a ' + ET.texto(ET.fecha(z.fin)) : '')
            : '') +
          '</span><button class="lk" data-a="zver" data-z="' +
          esc(z.n) +
          '">Ver</button><button class="lk" data-a="zais" data-z="' +
          esc(z.n) +
          '">' +
          (S.zona === z.n ? 'Mostrar todo' : 'Aislar') +
          '</button></div></div>'
        );
      }).join('') +
      '</div><p class="note"><span class="ch" style="background:#F08A3C"></span>avance reciente <span class="ch" style="background:#4FA3C7"></span>abierto <span class="ch" style="background:#7C6A92"></span>relleno <span class="ch" style="background:var(--line)"></span>por abrir</p></div>';
    h +=
      '<div class="panel"><h2>Aire en toda la vida</h2>' +
      (S.vida
        ? grafVida()
        : '<p>Calcula la red trimestre a trimestre: cuánto aire se necesita, cuánto entra y qué frentes quedarían cortos.</p>') +
      '<div class="row"><button class="btn' +
      (S.vida ? ' g sm' : '') +
      '" data-a="vida"' +
      (S.vidaC ? ' disabled' : '') +
      ' id="bVida">' +
      (S.vidaC ? 'Calculando…' : S.vida ? 'Volver a calcular' : 'Calcular') +
      '</button></div></div>';
    var rv = ET.revisa(P, f);
    h +=
      '<div class="panel"><h2>Orden del trabajo</h2>' +
      (rv.length
        ? lista(rv, 8)
        : '<p>' + tag('ok') + ' Ningún frente trabaja en una labor cerrada, sin acceso o junto a relleno fresco.</p>') +
      '<div class="fg" data-f="mina">' +
      inp('Fraguado del relleno', 'cura', P.cura == null ? 28 : P.cura, 'días') +
      '</div></div>';
    if (P.fuentes)
      h +=
        '<div class="panel"><h2>De dónde salen las fechas</h2>' +
        P.fuentes
          .slice(0, 8)
          .map(function (t) {
            return '<p class="note">' + esc(t) + '</p>';
          })
          .join('') +
        '</div>';
    return h;
  }
  ACC.vida = function () {
    var g = ET.rango(P, campo),
      F = [],
      n,
      p = P;
    if (!g || S.vidaC) return;
    var paso = Math.max(1, Math.ceil((g[1] - g[0]) / 64));
    for (n = g[0]; n <= g[1]; n += paso) F.push(ET.fecha(n));
    S.vidaC = true;
    lateral();
    var k = Math.max(1, Math.min(window.CALC.nucleos, 8)),
      T = [];
    for (n = 0; n < k; n++)
      T.push([
        p,
        F.filter(function (x, i) {
          return i % k === n;
        })
      ]);
    window.CALC.mapa(['normas.js', 'vent/engine-vent.js', 'vent/etapas.js'], 'ETAPAS.serie', T)
      .then(function (r) {
        S.vidaC = false;
        if (P !== p) return;
        S.vida = r
          .reduce(function (a, b) {
            return a.concat(b);
          }, [])
          .sort(function (a, b) {
            return a.f < b.f ? -1 : 1;
          });
        if (S.tab === 'eta') lateral();
      })
      .catch(function (e) {
        S.vidaC = false;
        toast('No se pudo calcular: ' + ((e && e.message) || 'error'));
        lateral();
      });
  };
  function grafVida() {
    var v = S.vida,
      W = 360,
      H = 190,
      l = 48,
      b = 24,
      t = 8,
      r = 8,
      g0 = ET.num(v[0].f),
      g1 = Math.max(g0 + 1, ET.num(v[v.length - 1].f)),
      m =
        Math.max.apply(
          null,
          v.map(function (x) {
            return Math.max(x.req, x.ent || 0);
          })
        ) * 1.08 || 1,
      X = function (n) {
        return l + ((W - l - r) * (n - g0)) / (g1 - g0);
      },
      Y = function (q) {
        return H - b - ((H - b - t) * q) / m;
      },
      ln = function (k) {
        var d = '',
          p = false;
        v.forEach(function (x) {
          if (x[k] == null) {
            p = false;
            return;
          }
          d += (p ? 'L' : 'M') + X(ET.num(x.f)).toFixed(1) + ' ' + Y(x[k]).toFixed(1);
          p = true;
        });
        return d;
      },
      mal = v.filter(function (x) {
        return x.sin > 0;
      }),
      peor = v.reduce(function (a, x) {
        return x.req > a.req ? x : a;
      }, v[0]),
      fal = v.filter(function (x) {
        return x.ent == null || x.ent < x.req * 0.995;
      }).length;
    return (
      '<svg id="gVida" viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" width="100%" role="img" aria-label="Aire requerido y aire que entra en cada etapa"><path d="M' +
      l +
      ' ' +
      t +
      'V' +
      (H - b) +
      'H' +
      (W - r) +
      '" fill="none" stroke="var(--line)"/><path d="' +
      ln('ent') +
      '" fill="none" stroke="var(--accent)" stroke-width="2.4"/><path d="' +
      ln('req') +
      '" fill="none" stroke="var(--warm)" stroke-width="2"/>' +
      mal
        .map(function (x) {
          return '<circle cx="' + X(ET.num(x.f)).toFixed(1) + '" cy="' + (H - b - 4) + '" r="2.6" fill="var(--bad)"/>';
        })
        .join('') +
      (S.fecha
        ? '<path d="M' +
          X(Math.max(g0, Math.min(g1, ET.num(S.fecha)))).toFixed(1) +
          ' ' +
          t +
          'V' +
          (H - b) +
          '" stroke="var(--ink)" stroke-dasharray="3 3"/>'
        : '') +
      '<text x="' +
      (l - 5) +
      '" y="' +
      (t + 9) +
      '" text-anchor="end">' +
      fx(m) +
      '</text><text x="' +
      (l - 5) +
      '" y="' +
      (H - b) +
      '" text-anchor="end">0</text><text x="' +
      l +
      '" y="' +
      (H - 7) +
      '">' +
      ET.texto(v[0].f) +
      '</text><text x="' +
      (W - r) +
      '" y="' +
      (H - 7) +
      '" text-anchor="end">' +
      ET.texto(v[v.length - 1].f) +
      '</text></svg><p class="note"><span class="ch" style="background:var(--accent)"></span>aire que entra <span class="ch" style="background:var(--warm)"></span>aire requerido <span class="ch" style="background:var(--bad)"></span>algún frente corto, m³/min</p><p>Mayor demanda: <button class="lk" data-a="vir" data-f2="' +
      peor.f +
      '">' +
      ET.texto(peor.f) +
      '</button>, ' +
      fx(peor.req) +
      ' m³/min con ' +
      peor.n +
      ' frentes. ' +
      (fal
        ? 'En ' + fal + ' de ' + v.length + ' etapas no entra lo suficiente.'
        : 'El total alcanza en todas las etapas.') +
      (mal.length
        ? ' En ' +
          mal.length +
          ' hay frentes cuyo tramo lleva menos aire del que piden: hay que regular la red en esa etapa. La primera es <button class="lk" data-a="vir" data-f2="' +
          mal[0].f +
          '">' +
          ET.texto(mal[0].f) +
          '</button>.'
        : '') +
      '</p>'
    );
  }
  ACC.vir = function (el) {
    paraVida();
    irFecha(el.dataset.f2);
  };
  document.addEventListener('keydown', function (e) {
    if (e.code === 'Space' && !/INPUT|SELECT|TEXTAREA|BUTTON|A/.test((e.target || {}).tagName) && !$('#work').hidden) {
      e.preventDefault();
      V.espacio(true);
      $('#cv').classList.add('mano');
    }
  });
  document.addEventListener('keyup', function (e) {
    if (e.code === 'Space') {
      V.espacio(false);
      $('#cv').classList.toggle('mano', V.mano());
    }
  });
  /* ordenador: atajos, pantalla completa y panel plegable */
  ACC.full = function () {
    window.ESC.completa();
  };
  ACC.lado = function () {
    window.ESC.lado();
  };
  ACC.ayuda = function () {
    window.ESC.ayuda();
  };
  function escritorio() {
    var v = function (x) {
        return function () {
          if (!$('#work').hidden) V.vista(x);
        };
      },
      m = function (x) {
        return function () {
          $('[data-m="' + x + '"]').click();
        };
      };
    window.ESC.inicia({
      id: 'vent',
      lado: true,
      alCambiar: function () {
        botPC();
        alto();
      },
      atajos: [
        ['1', 'Vista 3D', v('3d')],
        ['2', 'Planta', v('pl')],
        ['3', 'Perfil', v('pf')],
        [
          'e',
          'Encuadrar toda la mina',
          function () {
            V.fit();
          }
        ],
        [
          'c',
          'Ir a lo seleccionado',
          function () {
            if (!S.sel || !V.enfoca(S.sel)) toast('Toca primero un tramo, un nodo o una labor');
          }
        ],
        ['q', 'Volver a la vista anterior', ACC.vuelve],
        ['h', 'Mano: arrastrar mueve en vez de girar', ACC.mano],
        ['n', 'Mini-mapa', ACC.mapa],
        ['t', 'Reproducir la vida de la mina', ACC.vplay],
        [
          'arrowleft',
          'Mover la vista',
          function () {
            V.pasea(-0.12, 0);
          },
          '← ↑ → ↓'
        ],
        [
          'arrowright',
          '',
          function () {
            V.pasea(0.12, 0);
          }
        ],
        [
          'arrowup',
          '',
          function () {
            V.pasea(0, -0.12);
          }
        ],
        [
          'arrowdown',
          '',
          function () {
            V.pasea(0, 0.12);
          }
        ],
        [
          '+',
          'Acercar',
          function () {
            V.zoom(1.3);
          }
        ],
        [
          '-',
          'Alejar',
          function () {
            V.zoom(1 / 1.3);
          }
        ],
        ['v', 'Seleccionar', m('ver')],
        ['d', 'Dibujar tramos', m('dib')],
        ['m', 'Mover nodos', m('mov')],
        [
          'g',
          'Galerías: sólidas, transparentes u ocultas',
          function () {
            if (GL && (mall || cu)) ACC.sol();
          }
        ],
        ['p', 'Mostrar u ocultar el panel de datos', ACC.lado],
        ['f', 'Pantalla completa', ACC.full],
        ['z', 'Deshacer', function () {}, 'Ctrl + Z'],
        ['supr', 'Borrar lo seleccionado', function () {}, 'Supr']
      ],
      ajustes: function () {
        return (
          '<label class="f" style="margin-bottom:14px">Calidad del modelo 3D<select id="cal3d">' +
          [
            ['auto', 'Automática, según tu equipo'],
            ['alta', 'Alta'],
            ['media', 'Media'],
            ['ligera', 'Ligera']
          ]
            .map(function (o) {
              return (
                '<option value="' + o[0] + '"' + (M3.calidad() === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'
              );
            })
            .join('') +
          '</select></label>'
        );
      }
    });
    botPC();
  }
  function botPC() {
    var c = document.documentElement.classList;
    $('#bLado').setAttribute('aria-pressed', String(!c.contains('sinlado')));
    $('#bFull').setAttribute('aria-pressed', String(c.contains('completa')));
  }
  document.addEventListener('change', function (e) {
    if (e.target.id === 'cal3d') {
      M3.ponCalidad(e.target.value);
      V.pinta();
    }
  });
  var VACIA = { nodos: [], ramas: [] };
  function visor() {
    V = window.VISOR($('#cv'), {
      fondo: function (C, w, h, d) {
        if (!GL) return false;
        var v = cu ? cuV : solV;
        GL.pinta(C, w, h, d, v === 0 ? 0 : v === 2 ? 0.38 : 1);
        return true;
      },
      caja: function () {
        return !GL ? null : mall ? mall.caja : cu ? cu.m.caja : null;
      },
      lienzo: function () {
        return GL && ((mall && solV) || (cu && cuV)) ? GL.foto() : null;
      },
      /* con los sólidos a la vista, los ejes no se dibujan pero se siguen pudiendo tocar */
      soloMarcas: function () {
        return !!(cu && cuV && !redV);
      },
      red: function () {
        return mall && !redV ? VACIA : redVista();
      },
      nube: function () {
        return mall ? NUBE : null;
      },
      contorno: function () {
        return mall ? { v: mall.e.length ? mall.e : mall.v, c: mall.c } : null;
      },
      abajo: function () {
        return ET.rango(P, campo) ? 70 : 0;
      },
      rotulos: rotulos,
      alVer: mapita,
      color: colorR,
      colorLabor: colorL,
      q: function (b) {
        var x = sol && sol.ok && sol.ramas[b.id];
        return { v: x ? (x.q >= 0 ? x.v : -x.v) : 0 };
      },
      ancho: function (b) {
        var x = sol && sol.ok && sol.ramas[b.id];
        return x ? 4 + 7 * Math.sqrt(Math.abs(x.qmin) / (qmx() || 1)) : 4;
      },
      sel: function () {
        return S.sel;
      },
      etiqueta: etiqueta,
      labores: function () {
        return mall && !redV ? [] : labVista();
      },
      fanDe: function (b) {
        return b.fan ? { on: !esc0.off[b.id] } : null;
      },
      modo: function () {
        return S.modo;
      },
      cota: function () {
        return P.nodos.length
          ? Math.min.apply(
              null,
              P.nodos.map(function (n) {
                return +n.z || 0;
              })
            )
          : 0;
      },
      alTocar: function (h) {
        if (S.modo === 'dib') {
          pinta();
          return;
        }
        elegir(h);
      },
      alMover: function (n, p, fin) {
        if (fin) {
          ed = null;
          cambia();
          return;
        }
        if (ed !== 'mv' + n.id) {
          foto();
          ed = 'mv' + n.id;
        }
        n.x = Math.round(p.x * 10) / 10;
        n.y = Math.round(p.y * 10) / 10;
        n.z = Math.round(p.z * 10) / 10;
        calcular();
        ligero();
      },
      alCrear: function (de, p, h) {
        foto();
        var id;
        if (h && h.t === 'n') id = h.id;
        else if (h && h.t === 'r') {
          S.sel = h;
          ACC.partir();
          hist.pop();
          var n0 = P.nodos[P.nodos.length - 1];
          n0.x = Math.round(p.x);
          n0.y = Math.round(p.y);
          id = n0.id;
          S.sel = null;
        } else {
          id = uid('n');
          P.nodos.push({
            id: id,
            n: 'N' + (P.nodos.length + 1),
            x: Math.round(p.x),
            y: Math.round(p.y),
            z: Math.round(p.z),
            sup: !P.nodos.length
          });
        }
        if (de && de !== id) {
          var u = P.ramas[P.ramas.length - 1] || { forma: 'arco', w: 3.5, h: 3.5, sup: 'tip' };
          P.ramas.push({
            id: uid('r'),
            n: 'Tramo ' + (P.ramas.length + 1),
            a: de,
            b: id,
            forma: u.forma === 'circ' ? 'arco' : u.forma,
            w: u.forma === 'circ' ? 3.5 : u.w,
            h: u.h || 3.5,
            sup: u.sup === 'rb' ? 'tip' : u.sup
          });
        }
        setTimeout(function () {
          cambia();
        }, 0);
        return id;
      }
    });
  }
  /* mayor caudal de la red: se busca una vez por solución, no por cada tramo dibujado */
  var qmS = null,
    qmV = 0;
  function qmx() {
    if (qmS === sol) return qmV;
    var m = 0;
    for (var k in sol.ramas) m = Math.max(m, Math.abs(sol.ramas[k].qmin));
    qmS = sol;
    qmV = m;
    return m;
  }
  function alto() {
    var d = document.documentElement.style,
      w = $('#work');
    d.setProperty('--hh', $('header').offsetHeight + 'px');
    if (!w.hidden) d.setProperty('--st', Math.round(w.getBoundingClientRect().top + window.scrollY) + 'px');
  }
  async function boot() {
    alto();
    carga(!leerLocal());
    addEventListener('resize', alto);
    escritorio();
    P = ejemplo();
    calcular();
    visor();
    if (sb) {
      try {
        var s = (await sb.auth.getSession()).data.session;
        if (s) {
          S.uid = s.user.id;
          var r = await sb.from('miembros').select('rol,mina_id,minas(id,nombre)').eq('user_id', S.uid).limit(1),
            m = r.data && r.data[0];
          if (m && m.minas) {
            S.mina = m.minas;
            S.rol = m.rol;
          }
        }
      } catch (e) {}
    }
    var l = leerLocal();
    if (l) {
      P = Object.assign(nuevo(), l.P);
      A = Array.isArray(l.A) ? l.A : [];
    } else {
      calcular();
      equilibrar();
      hist = [];
      P.ejemplo = true;
      S.sel = null;
      $('#toast').hidden = true;
      clearTimeout(gT);
    }
    await bajar();
    /* ?ir=modelo abre la mina modelo; ?ir=plan, el plan de mina de la red propia */
    var ir = (location.search.match(/[?&]ir=(plan|modelo)\b/) || [])[1];
    if (ir === 'plan' && !P.ejemplo) S.tab = 'plan';
    if (ir === 'modelo') await modelo();
    else if (!(P.ejemplo && (await demo()))) {
      carga(false);
      S.fecha = ET.RE.test(P.corte || '') ? P.corte : null;
      /* un diseño que aún no tiene ventiladores no tiene aire que mostrar */
      if (P.diseno && !ventiladores().length) S.color = 'tipo';
      calcular();
      pinta();
      V.vista('3d', true);
      miraTajos();
      SO.traer(ktopo())
        .then(function (k) {
          if (k && !topo && !nT)
            return armaTopo(SO.abrir(k), { n: k.n, alto: k.alto, rel: k.rel, t: k.t }).then(function (si) {
              if (si) V.vista('3d', true);
            });
        })
        .catch(function () {});
    }
    window.__vent = {
      P: function () {
        return P;
      },
      sol: function () {
        return sol;
      },
      S: S,
      V: V,
      LD: function () {
        return LD;
      },
      req: function () {
        return req;
      },
      A: function () {
        return A;
      },
      GL: function () {
        return GL;
      },
      ir: irFecha,
      campo: function () {
        return campo;
      },
      aisla: aisla
    };
  }
  boot();
})();
