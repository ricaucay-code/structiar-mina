/* Per&Vol: diseño rápido con el motor de cálculo y problemas en campo */
(function () {
  'use strict';
  var MINA = window.MINA;
  var $ = MINA.$,
    arr = MINA.arr,
    D = MINA.D,
    esc = MINA.esc,
    f0 = MINA.f0,
    f1 = MINA.f1,
    f2 = MINA.f2,
    frOpts = MINA.frOpts,
    num = MINA.num,
    toast = MINA.toast,
    ui = MINA.ui,
    uid = MINA.uid,
    clean = MINA.clean,
    enqueue = MINA.enqueue,
    lic = MINA.lic,
    locked = MINA.locked,
    lockToast = MINA.lockToast,
    saveLocal = MINA.saveLocal,
    schedule = MINA.schedule,
    densFr = MINA.densFr,
    nowShift = MINA.nowShift,
    renderPol = MINA.renderPol,
    renderReg = MINA.renderReg;

  /* ================= MÓDULO PRO · MOTOR DE CÁLCULO ================= */
  /* perfiles de perforación: qué barras, brocas y alivios son reales con cada equipo, y qué secciones atiende */
  var EQP = {
    manual: {
      n: 'Perforadora manual (jackleg)',
      barras: [4, 5, 6, 8],
      broca: [32, 45],
      rim: [38, 102],
      maxW: 4.5,
      maxH: 4
    },
    jumbo: {
      n: 'Jumbo electrohidráulico',
      barras: [8, 10, 12, 14, 16],
      broca: [41, 64],
      rim: [76, 127],
      minW: 2.8,
      minH: 2.8
    }
  };
  function eqp(P) {
    return EQP[P && P.eq] || EQP.manual;
  }
  var PRO_DEF = {
    eq: 'manual',
    barra: 6,
    broca: 38,
    rim: 64,
    nAliv: 1,
    qlin: 0.6,
    cart: 0.08,
    tolN: 5,
    tolL: 95,
    tolEff: 90,
    tolOB: 10,
    tolOB2: 15,
    tolFC: 15,
    metaConf: 85,
    std: {
      I: 'Pernos puntuales donde el estándar lo indique',
      II: 'Pernos sistemáticos de 1,5 m a 1,5 × 1,5 m',
      III: 'Pernos sistemáticos + malla electrosoldada',
      IV: 'Pernos + malla + shotcrete de 5 cm',
      V: 'Cimbras o cuadros de madera con encostillado'
    }
  };
  var ROCA = [
    ['I', 'Muy buena', 'RMR 81–100'],
    ['II', 'Buena', 'RMR 61–80'],
    ['III', 'Regular', 'RMR 41–60'],
    ['IV', 'Mala', 'RMR 21–40'],
    ['V', 'Muy mala', 'RMR 0–20']
  ];
  var PSPC = { I: 0.8, II: 0.75, III: 0.7, IV: 0.62, V: 0.55 },
    EEMP = { I: 0.55, II: 0.55, III: 0.65, IV: 0.7, V: 0.75 },
    KEMP = { I: 2, II: 2, III: 1.5, IV: 1, V: 1 };
  var FRAC = { cut: 0.85, r2: 0.75, prod: 0.65, arr: 0.75, cont: 0.45 };
  var HNAME = {
    rel: 'Alivio (vacío)',
    cut: 'Arranque',
    r2: 'Ayuda de arranque',
    prod: 'Producción',
    cont: 'Contorno',
    arr: 'Arrastre'
  };
  function pro() {
    var p = Object.assign({}, PRO_DEF, D.pro || {});
    if (!EQP[p.eq]) p.eq = 'manual';
    if (typeof p.exp !== 'string') p.exp = 'emul-cart';
    p.std = Object.assign({}, PRO_DEF.std, (D.pro && D.pro.std) || {});
    [
      'barra',
      'broca',
      'rim',
      'nAliv',
      'qlin',
      'cart',
      'tolN',
      'tolL',
      'tolEff',
      'tolOB',
      'tolOB2',
      'tolFC',
      'metaConf'
    ].forEach(function (k) {
      p[k] = num(p[k]) || PRO_DEF[k];
    });
    p.metaConf = Math.min(100, Math.max(1, p.metaConf));
    p.pase = paseLimpio(D.pro && D.pro.pase);
    return p;
  }
  function paseLimpio(m) {
    var o = {};
    ['I', 'II', 'III', 'IV', 'V'].forEach(function (c) {
      var v = m && m[c] != null && m[c] !== '' ? num(m[c]) : NaN;
      if (isFinite(v) && v >= 0.5 && v <= 8) o[c] = Math.round(v * 100) / 100;
    });
    return o;
  }
  function putPro(ch) {
    if (locked()) {
      lockToast();
      return;
    }
    D.pro = Object.assign({}, pro(), ch);
    if (MINA.mode === 'db') {
      var b = clean(D.pro);
      enqueue('config/pro', function () {
        return MINA.db.doc('config/pro').set(b);
      });
    } else saveLocal();
    schedule(true);
  }
  function secGeo(W, H) {
    var f = Math.min(0.3 * W, 0.35 * H),
      hw = H - f;
    return { W: W, H: H, f: f, hw: hw, S: W * hw + (Math.PI / 4) * W * f };
  }
  function secArea(W, H, forma) {
    if (!(W > 0 && H > 0)) return 0;
    if (forma === 'rect') return W * H;
    var E = window.SVE;
    return E && E.area ? E.area({ forma: 'herradura', W: W, H: H }) : secGeo(W, H).S;
  }
  function archY(g, x, inset) {
    var a = g.W / 2 - inset;
    if (a <= 0) return g.hw;
    var t = (x - g.W / 2) / a;
    return g.hw + Math.max(0, g.f - inset) * Math.sqrt(Math.max(0, 1 - t * t));
  }
  function inside(g, x, y, m) {
    return x >= m && x <= g.W - m && y >= m && y <= archY(g, x, m) - 0;
  }
  /* El Diseño usa el MISMO motor que Voladura Pro (Holmberg + Langefors con la roca): roca mala = menos taladros y menos carga */
  var ROCA_P = {
    I: { rmr: 90, ucs: 180, estructura: 'masiva' },
    II: { rmr: 70, ucs: 120, estructura: 'masiva' },
    III: { rmr: 50, ucs: 80, estructura: 'moderada' },
    IV: { rmr: 30, ucs: 40, estructura: 'fracturada' },
    V: { rmr: 15, ucs: 15, estructura: 'fracturada' }
  };
  var TMAP = { alivio: 'rel', arranque: 'cut', destrozo: 'prod', contorno: 'cont', zapatera: 'arr' };
  function proDis(fr, roca, P) {
    var E = window.SVE,
      d = E.defaults(),
      cls = /^(I|II|III|IV|V)$/.test(roca) ? roca : 'III',
      rp = ROCA_P[cls];
    d.geom.W = num(fr.ancho) || 2;
    d.geom.H = num(fr.alto) || 2.2;
    d.geom.L = Math.max(0.5, Math.round((P.barra * 0.3048 - 0.12) * 100) / 100);
    d.malla.d = P.broca;
    d.corte.dAliv = P.rim;
    d.corte.nAliv = Math.max(1, Math.round(P.nAliv) || 1);
    if (P.exp) d.exp.id = P.exp;
    d.roca.rmr = rp.rmr;
    d.roca.ucs = rp.ucs;
    d.roca.estructura = rp.estructura;
    d.roca.dens = densFr(fr) || 2.7;
    var gr = fr.geo && fr.geo.res;
    if (gr && gr.clase === cls && +gr.rmr > 0) {
      d.roca.rmr = Math.round(+gr.rmr);
    }
    return d;
  }
  function clsOf(rmr) {
    rmr = +rmr;
    return !(rmr > 0) ? 'III' : rmr > 80 ? 'I' : rmr > 60 ? 'II' : rmr > 40 ? 'III' : rmr > 20 ? 'IV' : 'V';
  }
  function barraOf(L) {
    return Math.round((+L + 0.12) / 0.3048);
  }
  /* diseño estándar (o el más reciente) de Pro para el frente */
  function disPro(frId) {
    var ds = ui.disenos || {};
    return (
      Object.keys(ds)
        .map(function (k) {
          return ds[k];
        })
        .filter(function (x) {
          return (
            x.frente === frId &&
            x.kind !== 'revision' &&
            (x.origen !== 'campo' || x.estado === 'aprobada') &&
            x.design &&
            x.design.geom &&
            x.design.tipo !== 'larga'
          );
        })
        .sort(function (a, b) {
          return (
            (b.estandar ? 1 : 0) - (a.estandar ? 1 : 0) ||
            String(b.actualizado || '').localeCompare(a.actualizado || '')
          );
        })[0] || null
    );
  }
  /* sin diseño propio: el estándar de Pro de la mina con la sección más parecida se usa como base (explosivo, broca, malla, roca) */
  function disSug(fr) {
    if (/tajo|tajeo|c[aá]mara|stope|caser[oó]n/i.test(String(fr.tipo || '') + ' ' + String(fr.nombre || '')))
      return null;
    var ds = ui.disenos || {},
      S0 = (+fr.ancho || 2) * (+fr.alto || 2.2);
    return (
      Object.keys(ds)
        .map(function (k) {
          return ds[k];
        })
        .filter(function (x) {
          return (
            x.estandar &&
            (x.origen !== 'campo' || x.estado === 'aprobada') &&
            x.kind !== 'revision' &&
            x.design &&
            x.design.geom &&
            x.design.tipo !== 'larga'
          );
        })
        .sort(function (a, b) {
          return (
            Math.abs(Math.log((a.design.geom.W * a.design.geom.H) / S0)) -
            Math.abs(Math.log((b.design.geom.W * b.design.geom.H) / S0))
          );
        })[0] || null
    );
  }
  /* calcula con el motor de Pro: si hay diseño de Pro se usa TAL CUAL; la roca y la barra solo cambian si las tocas aquí */
  var OPTC = {},
    OPTQ = {};
  function disGeomDe(x) {
    if (+x.secW > 0 && +x.secH > 0) return { forma: x.forma || 'herradura', W: +x.secW, H: +x.secH };
    var f = D.frentes[x.frente];
    if (f && +f.ancho > 0 && +f.alto > 0) return { forma: 'herradura', W: +f.ancho, H: +f.alto };
    return { forma: 'herradura', W: 3, H: 3 };
  }
  function engine(fr, roca, P, barra, lito) {
    var E = window.SVE,
      bp = disPro(fr.id),
      sg = bp ? null : disSug(fr),
      b0 = bp || sg,
      d,
      cls = /^(I|II|III|IV|V)$/.test(roca) ? roca : 'III',
      ch = [];
    if (b0) {
      d = JSON.parse(JSON.stringify(b0.design));
      if (sg) {
        d.frente = fr.id;
        d.nombre = '';
      }
      if (clsOf(d.roca.rmr) !== cls) {
        var rp = ROCA_P[cls];
        d.roca.rmr = rp.rmr;
        d.roca.ucs = rp.ucs;
        d.roca.estructura = rp.estructura;
        d.roca.c = null;
        ch.push('roca clase ' + cls);
      }
      if (barra && barraOf(d.geom.L) !== +barra) {
        d.geom.L = Math.max(0.5, Math.round((barra * 0.3048 - 0.12) * 100) / 100);
        ch.push('barra ' + barra + ' pies');
      }
      if ((+fr.ancho && Math.abs(+fr.ancho - d.geom.W) > 0.01) || (+fr.alto && Math.abs(+fr.alto - d.geom.H) > 0.01)) {
        d.geom.W = +fr.ancho || d.geom.W;
        d.geom.H = +fr.alto || d.geom.H;
        if (bp) ch.push('sección del frente');
      }
    } else d = proDis(fr, cls, Object.assign({}, P, { barra: barra || P.barra }));
    /* litología: UCS, tracción, Young y densidad típicos si no hay ensayos */
    if (lito != null) {
      var lt = E.lito && E.lito(lito),
        dif = (d.roca.lito || '') !== lito;
      d.roca.lito = lito || null;
      if (lt && (dif || ch.length)) {
        d.roca.ucs = lt.ucs[1];
        d.roca.st = lt.st;
        d.roca.ei = lt.ei;
        d.roca.dens = lt.dens;
        d.roca.c = null;
      }
      if (dif && bp) ch.push('roca ' + (lt ? lt.n.toLowerCase() : 'sin litología'));
    }
    /* el motor corrige lo que observa (malla, contorno, taco, pase, arranque, explosivo, vibración): se calcula aparte y se guarda en memoria */
    /* mismo cálculo que Pro: reglas de ingeniería + modelo de la mina con los disparos registrados con ficha */
    var dsp = arr('disparos').filter(function (x) {
        return x.dis;
      }),
      fid = fr.id,
      paseM = pro().pase,
      key = JSON.stringify(d) + '|' + dsp.length + '#' + JSON.stringify(paseM),
      O = OPTC[key],
      R,
      pend = false;
    if (O === undefined && E.optimizar) {
      pend = true;
      if (!OPTQ[key]) {
        OPTQ[key] = 1;
        setTimeout(function () {
          try {
            var dd = JSON.parse(key.slice(0, key.lastIndexOf('|'))),
              OP = E.OPT,
              pr = OP && OP.predDe ? OP.predDe(OP.modeloMina(dsp, fid, disGeomDe)) : null;
            OPTC[key] =
              OP && OP.optimizarPro
                ? OP.optimizarPro(dd, E.CATALOGO, pr, { pase: paseM })
                : E.optimizar(dd, E.CATALOGO, { pase: paseM });
          } catch (x) {
            OPTC[key] = null;
          }
          delete OPTQ[key];
          if (Object.keys(OPTC).length > 40) OPTC = {};
          if (ui.vTab === 'dis') renderDis(false);
        }, 40);
      }
    }
    if (O && O.mejora && !ui.disOrig) {
      d = JSON.parse(JSON.stringify(O.d));
      R = O.R;
    } else R = E.disenar(d, E.CATALOGO);
    var W = d.geom.W,
      L = d.geom.L;
    var holes = R.holes.map(function (h) {
        return {
          t: TMAP[h.t] || 'prod',
          g: h.g || '',
          x: h.x + W / 2,
          y: h.y,
          kg: +h.kg || 0,
          cart: +h.cart || 0,
          prod: h.prod || '',
          col: +h.col || 0,
          nro: h.nro,
          ms: h.ms
        };
      }),
      cnt = {};
    holes.forEach(function (h) {
      cnt[h.t] = (cnt[h.t] || 0) + 1;
    });
    var grupos = [],
      gi = {};
    holes.forEach(function (h) {
      if (h.t === 'rel') return;
      var k = h.g || HNAME[h.t];
      if (!gi[k]) {
        gi[k] = { g: k, t: h.t, n: 0, kg: 0, cart: 0, col: 0, prod: h.prod, nmin: 1e9, nmax: 0 };
        grupos.push(gi[k]);
      }
      var o = gi[k];
      o.n++;
      o.kg += h.kg;
      o.cart += h.cart;
      o.col += h.col;
      if (h.nro != null) {
        o.nmin = Math.min(o.nmin, h.nro);
        o.nmax = Math.max(o.nmax, h.nro);
      }
    });
    grupos.sort(function (a, b) {
      return (a.nmin || 1e9) - (b.nmin || 1e9);
    });
    grupos.forEach(function (o) {
      var px =
        E.CATALOGO.filter(function (x) {
          return x.id === o.prod;
        })[0] || {};
      o.kh = o.kg / o.n;
      o.ct = Math.round(o.cart / o.n);
      o.granel = px.pres === 'granel';
      o.pn = px.nombre || '';
      o.lc = o.col / o.n;
      o.taco = Math.max(0, L - o.lc);
    });
    return {
      pro: true,
      base: bp,
      sug: sg,
      cambios: ch,
      opt: O && O.mejora ? O : null,
      optPend: pend,
      R: R,
      d: d,
      W: W,
      H: d.geom.H,
      g: { S: R.A },
      pts: E.perfilPts(d.geom, 48),
      cls: clsOf(d.roca.rmr),
      L: L,
      A: R.av,
      eff: (R.av / L) * 100,
      Hc: R.Lmax,
      phi: R.phiEq,
      limita: R.Lmax < L - 0.005,
      holes: holes,
      cnt: cnt,
      N: holes.length,
      carg: R.nCarg,
      kg: R.kg,
      grupos: grupos,
      vol: R.vol,
      fc: R.fc,
      ton: R.ton,
      P: P,
      Na: d.corte.nAliv,
      dAl: d.corte.dAliv,
      dB: d.malla.d,
      prodN: R.prod && R.prod.nombre,
      barra: barraOf(L)
    };
  }
  function mallaSVG(e) {
    var Wpx = 300,
      sc = Wpx / e.W,
      Hpx = e.H * sc,
      pad = 26,
      vbW = Wpx + pad * 2,
      vbH = Hpx + pad * 2,
      X = function (x) {
        return pad + x * sc;
      },
      Y = function (y) {
        return pad + Hpx - y * sc;
      },
      p = '';
    e.pts.forEach(function (q, i) {
      p += (i ? ' L' : 'M') + X(q[0] + e.W / 2).toFixed(1) + ' ' + Y(q[1]).toFixed(1);
    });
    p += ' Z';
    var sq = !!ui.disSeq,
      out =
        '<svg viewBox="0 0 ' +
        vbW +
        ' ' +
        vbH.toFixed(0) +
        '" role="img" aria-label="Malla de perforación: ' +
        e.N +
        ' taladros"><path class="sh" d="' +
        p +
        '"/>';
    var rr = Math.max(3.2, Math.min(5.5, 0.045 * sc)),
      mal = {};
    (ui.disProb || []).forEach(function (q) {
      mal[q.i] = 1;
    });
    e.holes.forEach(function (h, i) {
      var cx = X(h.x).toFixed(1),
        cy = Y(h.y).toFixed(1);
      if (h.t === 'rel') {
        out +=
          '<circle class="h-rel" cx="' +
          cx +
          '" cy="' +
          cy +
          '" r="' +
          Math.max(rr * 1.6, (e.dAl / 1000 / 2) * sc).toFixed(1) +
          '"/>';
        return;
      }
      var sel = ui.disSel === i;
      out +=
        '<g data-act="disHole" data-i="' +
        i +
        '" style="cursor:pointer"><circle cx="' +
        cx +
        '" cy="' +
        cy +
        '" r="' +
        (rr * 2.6).toFixed(1) +
        '" fill="transparent"/>' +
        '<circle class="h-' +
        h.t +
        '" cx="' +
        cx +
        '" cy="' +
        cy +
        '" r="' +
        rr.toFixed(1) +
        '"' +
        (mal[i] ? ' style="fill:#E5484D"' : '') +
        '><title>' +
        esc(h.g || HNAME[h.t]) +
        (h.nro ? ' · retardo ' + h.nro : '') +
        '</title></circle>' +
        (sel
          ? '<circle cx="' +
            cx +
            '" cy="' +
            cy +
            '" r="' +
            (rr * 2.2).toFixed(1) +
            '" fill="none" stroke="#E5484D" stroke-width="2"/>'
          : '') +
        (sq && h.nro
          ? '<text x="' +
            (+cx + rr + 1).toFixed(1) +
            '" y="' +
            (+cy - rr - 1).toFixed(1) +
            '" font-size="9" fill="currentColor">' +
            h.nro +
            '</text>'
          : '') +
        '</g>';
    });
    out +=
      '<line class="dim" x1="' +
      X(0) +
      '" x2="' +
      X(e.W) +
      '" y1="' +
      (Y(0) + 14) +
      '" y2="' +
      (Y(0) + 14) +
      '"/><text x="' +
      X(e.W / 2) +
      '" y="' +
      (Y(0) + 24) +
      '" text-anchor="middle">' +
      f1(e.W) +
      ' m</text>';
    out +=
      '<line class="dim" x1="' +
      (X(e.W) + 12) +
      '" x2="' +
      (X(e.W) + 12) +
      '" y1="' +
      Y(0) +
      '" y2="' +
      Y(e.H) +
      '"/><text x="' +
      (X(e.W) + 16) +
      '" y="' +
      (Y(e.H / 2) + 3) +
      '" transform="rotate(90 ' +
      (X(e.W) + 16) +
      ' ' +
      Y(e.H / 2) +
      ')" text-anchor="middle">' +
      f1(e.H) +
      ' m</text>';
    return out + '</svg>';
  }
  /* ---- secuencia de salida (del motor de Pro) ---- */
  function seqHTML(e) {
    var G = [],
      gi = {};
    e.holes.forEach(function (h) {
      if (h.t === 'rel' || !h.nro) return;
      var k = h.g || HNAME[h.t];
      if (!gi[k]) {
        gi[k] = { g: k, a: 1e9, b: 0, ma: 1e9, mb: 0, n: 0 };
        G.push(gi[k]);
      }
      var o = gi[k];
      o.n++;
      o.a = Math.min(o.a, h.nro);
      o.b = Math.max(o.b, h.nro);
      if (h.ms != null) {
        o.ma = Math.min(o.ma, h.ms);
        o.mb = Math.max(o.mb, h.ms);
      }
    });
    G.sort(function (x, y) {
      return x.a - y.a;
    });
    var R = e.R,
      last = G.length
        ? Math.max.apply(
            null,
            G.map(function (o) {
              return o.mb;
            })
          )
        : 0;
    return (
      '<ol class="seq">' +
      G.map(function (o) {
        return (
          '<li><b>' +
          esc(o.g) +
          '</b> · ' +
          o.n +
          ' barreno' +
          (o.n > 1 ? 's' : '') +
          ' · n.º ' +
          o.a +
          (o.b > o.a ? '–' + o.b : '') +
          (o.ma < 1e9 ? ' · ' + f0(o.ma) + (o.mb > o.ma ? '–' + f0(o.mb) : '') + ' ms' : '') +
          '</li>'
        );
      }).join('') +
      '</ol>' +
      '<p class="note" style="margin:6px 0 0">Serie ' +
      esc((R.serie && R.serie.nombre) || R.serie || '') +
      (R.kgRet && R.kgRet.nom ? ' · máx. ' + f1(R.kgRet.nom) + ' kg por retardo' : '') +
      (R.ppv ? ' · vibración estimada ' + f0(R.ppv) + ' mm/s' : '') +
      '. Sale primero el arranque contra los alivios; cada grupo abre cara libre al siguiente.</p>'
    );
  }
  /* ---- problema en campo: decisión sustentada ---- */
  var PROB = [
    ['corto', 'Corto'],
    ['perdido', 'Tapado o perdido'],
    ['desv', 'Desviado'],
    ['agua', 'Con agua']
  ];
  function disVecino(e, i) {
    var h = e.holes[i],
      d = 1e9;
    e.holes.forEach(function (o, j) {
      if (j === i || o.t === 'rel') return;
      var x = Math.hypot(o.x - h.x, o.y - h.y);
      if (x < d) d = x;
    });
    return d;
  }
  function disBmax(e, h) {
    var z = e.R.zonasH || [],
      k = h.t === 'arr' ? 0 : h.t === 'cont' ? 3 : 1;
    return z[k] ? z[k].Bmax : null;
  }
  function disDecide(e, q) {
    var h = e.holes[q.i],
      L = e.L,
      col = h.col || 0,
      taco = Math.max(0, L - col),
      qL = col > 0 ? h.kg / col : 0,
      nm = (h.g || HNAME[h.t]) + (h.nro ? ' n.º ' + h.nro : ''),
      cut = h.t === 'cut',
      d1 = disVecino(e, q.i),
      Bm = disBmax(e, h),
      r = { nm: nm, dkg: 0, dav: 0, acc: '', why: '', nivel: 'warn' };
    if (q.tipo === 'corto') {
      var Lr = Math.min(L, num(q.v) || 0);
      if (!(Lr > 0)) {
        r.acc = 'Escribe el largo real perforado.';
        return r;
      }
      var falta = L - Lr,
        pct = (Lr / L) * 100;
      if (cut && pct < 90) {
        r.nivel = 'bad';
        r.acc = 'Reperforar hasta ' + f2(L) + ' m antes de cargar.';
        r.why =
          'El arranque crea la cara libre: todo el disparo avanza lo que avance el arranque. Con ' +
          f2(Lr) +
          ' m (' +
          f0(pct) +
          ' %) el frente rompe ≈ ' +
          f2((Lr * e.d.geom.eff) / 100) +
          ' m en vez de ' +
          f2(e.A) +
          ' m.';
        r.dav = (Lr * e.d.geom.eff) / 100 - e.A;
      } else if (h.t === 'arr' && pct < 90) {
        r.nivel = 'bad';
        r.acc = 'Reperforar la zapatera.';
        r.why =
          'Una zapatera corta deja el piso alto (' +
          f2(falta) +
          ' m de pata) y el siguiente ciclo arranca con gradiente perdida.';
      } else {
        var colN = Math.max(0, Lr - taco);
        r.nivel = pct < 80 ? 'warn' : 'ok';
        r.acc =
          'Cargar: columna ' +
          f2(colN) +
          ' m con el mismo taco de ' +
          f2(taco) +
          ' m' +
          (h.cart && col ? ' (' + Math.max(1, Math.round((h.cart * colN) / col)) + ' cartuchos)' : '') +
          '.';
        r.dkg = qL * (colN - col);
        r.why =
          'Misma carga lineal (' +
          f2(qL) +
          ' kg/m) y mismo taco: la energía por metro no cambia. ' +
          (pct < 80
            ? 'Quedará pata local de ≈ ' + f2(falta) + ' m: márcala para el siguiente ciclo.'
            : 'Diferencia menor al 20 %: no afecta el avance.');
      }
    } else if (q.tipo === 'perdido') {
      var esp = 2 * d1;
      if (cut) {
        r.nivel = 'bad';
        r.acc = 'No disparar sin reemplazo: perforar uno nuevo paralelo a ≤ 10 cm del original.';
        r.why =
          'Un arranque incompleto no abre la cara libre: el resto «congela», quedan tiros soplados y el avance cae.';
      } else if (h.t === 'cont') {
        var techo = /corona|hombro|b[oó]veda/i.test(h.g || '');
        r.nivel = techo ? 'bad' : 'warn';
        r.acc =
          'Perforar reemplazo a ≤ 10 cm del original y cargarlo igual que el contorno. No reforzar a los vecinos.';
        r.why =
          'El contorno controla la sobreexcavación: sin este barreno el espaciamiento sube a ≈ ' +
          f2(esp) +
          ' m (el doble del diseño) y el corte queda irregular' +
          (techo
            ? '; en ' +
              (h.g || 'la bóveda').toLowerCase() +
              ' eso deja roca suelta en el techo (riesgo de caída de rocas).'
            : '.') +
          ' Cargar más a los vecinos rompe más allá de la línea de diseño.';
      } else if (Bm && esp > Bm * 1.25) {
        r.nivel = 'bad';
        r.acc = 'Perforar reemplazo a ≤ 15 cm del original.';
        r.why =
          'Sin él, el espaciamiento local sube a ≈ ' +
          f2(esp) +
          ' m, sobre el máximo de ' +
          f2(Bm * 1.25) +
          ' m (Langefors, E ≤ 1,25·Bmáx = ' +
          f2(Bm) +
          ' m): queda bolón o ' +
          (h.t === 'cont' ? 'roca sin cortar en el perímetro' : 'pata') +
          '.';
        r.dkg = 0;
      } else {
        r.nivel = 'warn';
        r.acc = 'Se puede disparar sin reemplazo: llenar la columna de los 2 vecinos hasta taco de 0,30 m.';
        r.why =
          'Espaciamiento local ≈ ' +
          f2(esp) +
          ' m, dentro de 1,25·Bmáx = ' +
          f2((Bm || esp) * 1.25) +
          ' m (Langefors).';
        r.dkg = -h.kg + 2 * qL * Math.max(0, taco - 0.3);
      }
    } else if (q.tipo === 'desv') {
      var dv = (num(q.v) || 0) / 100,
        cerca = q.dir !== 'lejos',
        Bf = cerca ? d1 - dv : d1 + dv;
      if (!(dv > 0)) {
        r.acc = 'Escribe la desviación en el fondo (cm).';
        return r;
      }
      if (cerca && Bf < 0.5 * d1) {
        r.nivel = cut ? 'bad' : 'warn';
        r.acc = cut
          ? 'Reperforar: en el arranque la distancia al alivio manda.'
          : 'Cargar solo hasta la mitad de la columna (fondo sin carga) y verificar que no comunique.';
        r.why =
          'En el fondo queda a ' +
          f2(Math.max(0, Bf)) +
          ' m del vecino (menos de la mitad de ' +
          f2(d1) +
          ' m): riesgo de detonación por simpatía o desensibilización.';
        r.dkg = cut ? 0 : -h.kg / 2;
      } else if (!cerca && Bm && Bf > Bm) {
        r.nivel = 'bad';
        r.acc = 'Reperforar o agregar un barreno auxiliar entre este y el vecino.';
        r.why =
          'En el fondo el burden real sube a ' +
          f2(Bf) +
          ' m, sobre el máximo de ' +
          f2(Bm) +
          ' m (Langefors): queda pata.';
      } else {
        r.nivel = 'ok';
        r.acc = 'Cargar normal.';
        r.why =
          'En el fondo queda a ' +
          f2(Bf) +
          ' m del vecino, dentro del rango del diseño' +
          (Bm ? ' (máx. ' + f2(Bm) + ' m)' : '') +
          '.';
      }
    } else if (q.tipo === 'agua') {
      var px =
        SVE.CATALOGO.filter(function (x) {
          return x.id === h.prod;
        })[0] || {};
      if (px.agua === 'Nula' || px.agua === 'Baja') {
        r.nivel = 'warn';
        r.acc = 'Soplar el barreno y cargarlo con emulsión encartuchada en lugar de ' + px.nombre + '.';
        r.why =
          px.nombre +
          ' tiene resistencia al agua ' +
          String(px.agua).toLowerCase() +
          ': mojado pierde energía y puede fallar.';
      } else {
        r.nivel = 'ok';
        r.acc = 'Soplar el barreno y cargar normal.';
        r.why = (px.nombre || 'El producto') + ' resiste el agua (' + String(px.agua || '').toLowerCase() + ').';
      }
    }
    return r;
  }
  function probHTML(e) {
    var P = ui.disProb || [],
      sel = ui.disSel,
      h = sel != null ? e.holes[sel] : null,
      dq = ui.disDraft || { tipo: 'corto' };
    var res = P.map(function (q) {
        var r = disDecide(e, q);
        return { q: q, r: r };
      }),
      dk = 0,
      da = 0;
    res.forEach(function (x) {
      dk += x.r.dkg;
      da = Math.min(da, x.r.dav);
    });
    var form = h
      ? '<div class="row w" style="gap:6px;margin:6px 0"><b>' +
        esc((h.g || HNAME[h.t]) + (h.nro ? ' · n.º ' + h.nro : '')) +
        '</b></div><div class="chips">' +
        PROB.map(function (p) {
          return (
            '<button type="button" data-act="probT" data-t="' +
            p[0] +
            '"' +
            (dq.tipo === p[0] ? ' class="on"' : '') +
            '>' +
            p[1] +
            '</button>'
          );
        }).join('') +
        '</div>' +
        (dq.tipo === 'corto'
          ? '<label class="f" style="margin-top:8px">Largo real perforado (m) · diseño ' +
            f2(e.L) +
            '<input type="number" id="probV" step="0.05" min="0" value="' +
            esc(dq.v || '') +
            '"></label>'
          : '') +
        (dq.tipo === 'desv'
          ? '<div class="fields" style="margin-top:8px"><label class="f">Desviación en el fondo (cm)<input type="number" id="probV" step="1" min="0" value="' +
            esc(dq.v || '') +
            '"></label><label class="f">Hacia<select id="probDir"><option value="cerca"' +
            (dq.dir !== 'lejos' ? ' selected' : '') +
            '>el vecino (se junta)</option><option value="lejos"' +
            (dq.dir === 'lejos' ? ' selected' : '') +
            '>afuera (se separa)</option></select></label></div>'
          : '') +
        '<div class="row w" style="margin-top:8px"><button class="btn sm" type="button" data-act="probAdd">Evaluar</button><button class="btn ghost sm" type="button" data-act="probX">Cancelar</button></div>'
      : '<p class="note" style="margin:4px 0 0">Toca el barreno con problema en el plano.</p>';
    return (
      '<div class="panel" style="margin-top:14px"><div class="ph"><h3>Problema en campo</h3><small>decisión con su porqué</small></div>' +
      form +
      (res.length
        ? '<ul class="alerts" style="margin-top:10px">' +
          res
            .map(function (x, k) {
              return (
                '<li class="' +
                x.r.nivel +
                '"><span><b>' +
                esc(x.r.nm) +
                ' · ' +
                esc(
                  (PROB.filter(function (p) {
                    return p[0] === x.q.tipo;
                  })[0] || [])[1] || ''
                ) +
                ':</b> ' +
                esc(x.r.acc) +
                '<br><small>' +
                esc(x.r.why) +
                '</small> <button type="button" class="btn ghost sm" data-act="probDel" data-k="' +
                k +
                '">Quitar</button></span></li>'
              );
            })
            .join('') +
          '</ul>' +
          '<p class="note">Con estos ajustes: explosivo ' +
          f1(e.kg + dk) +
          ' kg (' +
          (dk >= 0 ? '+' : '') +
          f1(dk) +
          ')' +
          (da < 0 ? ' · avance ≈ ' + f2(e.A + da) + ' m' : ' · avance ' + f2(e.A) + ' m') +
          '.</p><div class="row w"><button class="btn sm" type="button" data-act="probReg">Llevar al registro del disparo</button><button class="btn ghost sm" type="button" data-act="probCopy">Copiar para el reporte</button></div><p class="note" style="margin:6px 0 0">Al registrar el disparo, los ajustes quedan con él y llegan al diseño avanzado para el experto.</p>'
        : '') +
      '</div>'
    );
  }
  /* ajustes de campo → campo opcional «ajustes» del disparo (lo lee Pro) */
  function probAjustes() {
    var fr = disFrente();
    if (!fr || !(ui.disProb || []).length) return null;
    var e = engine(fr, ui.disRoca, pro(), +ui.disBarra, ui.disLito),
      dk = 0;
    var it = ui.disProb.map(function (q) {
      var r = disDecide(e, q),
        h = e.holes[q.i] || {};
      dk += r.dkg || 0;
      return {
        i: q.i,
        g: h.g || HNAME[h.t] || '',
        nm: r.nm,
        tipo: q.tipo,
        v: q.v != null && q.v !== '' && isFinite(num(q.v)) ? num(q.v) : null,
        dir: q.tipo === 'desv' ? q.dir || 'cerca' : null,
        nivel: r.nivel,
        acc: r.acc,
        dkg: Math.round((r.dkg || 0) * 100) / 100,
        cut: h.t === 'cut'
      };
    });
    return {
      frente: fr.id,
      clase: e.cls,
      diseno: { n: e.N, kg: Math.round(e.kg * 10) / 10, av: Math.round(e.A * 100) / 100, barra: e.barra },
      kgAj: Math.round((e.kg + dk) * 10) / 10,
      items: it,
      arranque: false
    };
  }
  function ajHTML(a) {
    var cut = a.items.some(function (q) {
      return q.cut;
    });
    return (
      '<div class="panel" style="margin:12px 0 0;padding:10px 12px"><div class="row w" style="justify-content:space-between"><b>Ajustes de campo · ' +
      a.items.length +
      '</b><button type="button" class="btn ghost sm" data-act="volAjX">Quitar</button></div>' +
      '<ul style="margin:6px 0 0;padding-left:18px;font-size:13px">' +
      a.items
        .map(function (q) {
          return (
            '<li>' +
            esc(q.nm) +
            ' · ' +
            esc(
              (PROB.filter(function (p) {
                return p[0] === q.tipo;
              })[0] || [])[1] || q.tipo
            ) +
            ': ' +
            esc(q.acc) +
            '</li>'
          );
        })
        .join('') +
      '</ul>' +
      '<p class="note" style="margin:6px 0 0">Explosivo con ajustes: ' +
      f1(a.kgAj) +
      ' kg (diseño ' +
      f1(a.diseno.kg) +
      ').</p>' +
      (cut
        ? '<label class="f" style="flex-direction:row;align-items:center;gap:8px;margin-top:6px"><input type="checkbox" id="vArr"' +
          (a.arranque ? ' checked' : '') +
          ' style="width:auto"> El arranque se disparó con la falla (no se reperforó)</label>'
        : '') +
      '</div>'
    );
  }
  function probTexto(e) {
    var fr = disFrente();
    return [
      '*Ajustes de voladura · ' + (fr ? fr.nombre : '') + '*',
      'Diseño: ' + e.N + ' barrenos · ' + f1(e.kg) + ' kg · ' + e.barra + ' pies'
    ]
      .concat(
        (ui.disProb || []).map(function (q) {
          var r = disDecide(e, q);
          return '- ' + r.nm + ': ' + r.acc + ' (' + r.why + ')';
        })
      )
      .join('\n');
  }
  var VT = [
    [
      'reg',
      'Registro',
      0,
      'Registro de disparos',
      'Un disparo en un minuto: calcula eficiencia, volumen, toneladas y factor de carga, y suma el avance al control del turno.'
    ],
    [
      'pol',
      'Polvorín',
      0,
      'Control de explosivos',
      'Ingresos al polvorín, consumo de cada disparo y saldo estimado desde el último conteo físico.'
    ],
    [
      'dis',
      'Diseño',
      1,
      'Diseño de malla',
      'Elige el frente y la calidad de roca. El motor calcula la malla, el arranque, la carga y el sostenimiento según el estándar de la mina.'
    ],
    [
      'qa',
      'QAQC',
      1,
      'Control de calidad del disparo',
      'Evalúa cada disparo contra su diseño en 8 criterios. Lo que no cumple se vuelve una acción en el tablero.'
    ],
    [
      'inf',
      'Informe',
      1,
      'Informe QAQC',
      'Cumplimiento por criterio y por frente, no conformidades y acciones. Descárgalo en PDF para la gerencia.'
    ],
    [
      'aj',
      'Ajustes',
      1,
      'Ajustes de Per&Vol',
      'Equipo de perforación, explosivo, tolerancias de QAQC y estándar de sostenimiento de la mina.'
    ]
  ];
  function renderVol(full) {
    var cur =
      VT.filter(function (t) {
        return t[0] === ui.vTab;
      })[0] || VT[0];
    ui.vTab = cur[0];
    $('#vTabs').innerHTML = VT.map(function (t) {
      return (
        '<button type="button" role="tab" data-act="vtab" data-t="' +
        t[0] +
        '" aria-selected="' +
        (t[0] === ui.vTab) +
        '"' +
        (t[0] === ui.vTab ? ' class="on"' : '') +
        '>' +
        t[1] +
        (t[2] && !lic().pro ? '<span class="pro">Plan Pro</span>' : '') +
        '</button>'
      );
    }).join('');
    $('#vTitle').textContent = cur[3];
    $('#vLede').textContent = cur[4];
    var lk = cur[2] && !lic().pro;
    $('#vt-lock').hidden = !lk;
    VT.forEach(function (t) {
      $('#vt-' + t[0]).hidden = lk || t[0] !== ui.vTab;
    });
    if (lk) {
      var L = lic();
      $('#vt-lock').innerHTML =
        '<h3>' +
        esc(cur[1]) +
        ' es parte del Plan Pro</h3><p>El motor de diseño de malla y el QAQC de 8 criterios con informe en PDF están en el Plan Pro: USD 99/mes por mina (Básico + USD 70).</p>' +
        (L.pagoPro
          ? '<a class="btn" href="' + esc(L.pagoPro) + '" target="_blank" rel="noopener">Pasar al Plan Pro</a> '
          : '') +
        (L.wa ? '<a class="btn ghost" href="' + esc(L.wa) + '" target="_blank" rel="noopener">Escríbenos</a>' : '');
      return;
    }
    if (ui.vTab === 'reg') renderReg(full);
    else if (ui.vTab === 'pol') renderPol(full);
    else if (ui.vTab === 'dis') renderDis(full);
    else if (ui.vTab === 'qa') MINA.renderQA(full);
    else if (ui.vTab === 'inf') MINA.renderInf();
    else MINA.renderAj(full);
  }
  /* ---- Diseño ---- */
  function disFrente() {
    if (!ui.disFr || !D.frentes[ui.disFr]) {
      var f =
        arr('frentes').filter(function (x) {
          return x.activo;
        })[0] || arr('frentes')[0];
      ui.disFr = f ? f.id : '';
      ui.disRoca = (f && f.roca) || 'III';
    }
    return D.frentes[ui.disFr] || null;
  }
  /* campo NO cambia el estándar: envía una VARIANTE a Voladura Pro para que el experto la analice y, si corresponde, actualice el estándar */
  function disVarIgual(fr, e) {
    var k =
      JSON.stringify(e.d.geom) +
      JSON.stringify(e.d.malla) +
      JSON.stringify(e.d.exp) +
      JSON.stringify(e.d.corte) +
      e.d.roca.rmr;
    var ds = ui.disenos || {};
    return (
      Object.keys(ds)
        .map(function (x) {
          return ds[x];
        })
        .filter(function (x) {
          return (
            x.frente === fr.id &&
            x.origen === 'campo' &&
            x.estado === 'pendiente' &&
            x.design &&
            JSON.stringify(x.design.geom) +
              JSON.stringify(x.design.malla) +
              JSON.stringify(x.design.exp) +
              JSON.stringify(x.design.corte) +
              (x.design.roca && x.design.roca.rmr) ===
              k
          );
        })[0] || null
    );
  }
  function disGuardar() {
    var fr = disFrente();
    if (!fr) return;
    var e = engine(fr, ui.disRoca, pro(), +ui.disBarra, ui.disLito),
      bp = e.base;
    if (bp && !e.cambios.length && !e.opt) {
      toast('Es el estándar del frente: no hay variante que enviar.');
      return;
    }
    if (!window.__disSave || !window.__mina) {
      toast('Sin conexión a la mina: la variante se envía al diseño avanzado cuando inicies sesión.');
      return;
    }
    if (disVarIgual(fr, e)) {
      toast('Esta variante ya está en el diseño avanzado, pendiente de revisión.');
      return;
    }
    var now = new Date(),
      cam = e.cambios
        .map(function (c) {
          return 'Campo cambió ' + c;
        })
        .concat(
          e.opt
            ? e.opt.cambios.map(function (c) {
                return c.t;
              })
            : []
        );
    var doc = {
      nombre: (fr.nombre + ' · variante de campo · clase ' + e.cls + ' · ' + barraOf(e.L) + ' pies').slice(0, 100),
      frente: fr.id,
      design: e.d,
      rev: 1,
      estandar: false,
      origen: 'campo',
      estado: 'pendiente',
      base: bp ? bp.id : e.sug ? e.sug.id : null,
      cambios: cam.slice(0, 20),
      resumen: {
        tipo: 'desarrollo',
        n: e.holes.filter(function (h) {
          return h.t !== 'rel';
        }).length,
        kg: +(+e.kg).toFixed(2),
        fc: +(+e.fc).toFixed(3),
        estado: e.R.estado
      },
      actualizado: now.toISOString().slice(0, 16).replace('T', ' '),
      por: window.__uid ? window.__uid() : null
    };
    toast('Enviando…');
    window.__disSave(uid(), doc).then(
      function () {
        ui.disenos = null;
        disCargar(true, true);
        toast('Variante enviada al diseño avanzado. El estándar del frente no cambia hasta que el experto la apruebe.');
      },
      function (er) {
        toast(
          /row-level|permission/i.test((er && er.message) || '')
            ? 'Sin permiso: requiere plan Pro y rol Colaborador o Administrador.'
            : 'No se pudo enviar. Revisa la conexión.'
        );
      }
    );
  }
  function probLeer() {
    var d = (ui.disDraft = ui.disDraft || { tipo: 'corto' }),
      v = $('#probV'),
      r = $('#probDir');
    if (v) d.v = v.value;
    if (r) d.dir = r.value;
  }
  function disCargar(force, keep) {
    if (!window.__disLoad || (ui.disenos && !force) || ui.disCargando) return;
    ui.disCargando = true;
    window.__disLoad().then(
      function (o) {
        ui.disenos = o || {};
        ui.disCargando = false;
        if (!keep) ui.disSync = null;
        if (ui.vTab === 'dis') renderDis(true);
      },
      function () {
        ui.disenos = {};
        ui.disCargando = false;
        if (ui.vTab === 'dis') renderDis(true);
      }
    );
  }
  function barraPara(Q, L) {
    var b = Q.barras.filter(function (x) {
      return x * 0.3048 - 0.12 >= L - 0.03;
    })[0];
    return b
      ? 'Barra de ' + b + ' pies' + (b * 0.3048 - 0.12 > L + 0.1 ? ', perforando ' + f2(L) + ' m' : '') + '.'
      : '';
  }
  function optHTML(e, Q) {
    var nd = function (t) {
      return esc(t).replace(/(\d)\.(\d)/g, '$1,$2');
    };
    if (e.optPend) return '<p class="note" style="margin-top:12px">El motor está revisando el diseño…</p>';
    if (!e.opt) return '';
    var O = e.opt,
      cnt = function (R) {
        var g = R.alertas.filter(function (a) {
            return a.nivel === 'error';
          }).length,
          w = R.alertas.filter(function (a) {
            return a.nivel === 'aviso';
          }).length;
        return g + (g === 1 ? ' grave' : ' graves') + ' y ' + w + (w === 1 ? ' aviso' : ' avisos');
      };
    if (ui.disOrig)
      return (
        '<div class="advice warn" style="margin-top:12px"><b>Diseño avanzado original</b>Tiene ' +
        cnt(O.antes) +
        '; el corregido, ' +
        cnt(O.R) +
        '. <button type="button" class="btn sm" data-act="disOrig" style="margin-top:8px">Ver el corregido</button></div>'
      );
    return (
      '<div class="advice ok" style="margin-top:12px"><b>Listo para campo: el motor corrigió el diseño avanzado</b>Mismo cálculo que el diseño avanzado' +
      (O.modelo
        ? ', afinado con el modelo de tu ' +
          (O.modelo.alcance === 'frente' ? 'frente' : 'mina') +
          ' (' +
          O.modelo.n +
          ' disparos con ficha)'
        : '') +
      '. Antes: ' +
      cnt(O.antes) +
      '. Ahora: ' +
      cnt(O.R) +
      '. Esto es lo que se ejecuta:<ol style="margin:8px 0 0;padding-left:20px">' +
      O.cambios
        .map(function (c) {
          return (
            '<li style="margin:6px 0"><b>' +
            nd(c.t) +
            '</b>' +
            (c.k === 'pase' || c.k === 'corte' ? ' ' + barraPara(Q, O.d.geom.L) : '') +
            '<small style="display:block;margin-top:2px">' +
            nd(c.p) +
            '</small></li>'
          );
        })
        .join('') +
      '</ol><button type="button" class="btn ghost sm" data-act="disOrig" style="margin-top:8px">Ver el diseño avanzado original</button></div>'
    );
  }
  function renderDis(full) {
    var fr = disFrente(),
      P = pro(),
      Q = eqp(P);
    if (window.__mina && !ui.disenos) {
      disCargar();
      $('#disOut').innerHTML = '<p class="note">Cargando los diseños de la mina…</p>';
    }
    if (!fr) {
      $('#disIn').innerHTML =
        '<div class="empty">Agrega un frente en <a href="#mina">Mina</a> para diseñar su malla.</div>';
      $('#disOut').innerHTML = '';
      return;
    }
    if (!window.SVE) {
      $('#disOut').innerHTML = '<p class="note">No se pudo cargar el motor de diseño. Recarga la página.</p>';
      return;
    }
    var bp = disPro(fr.id);
    if (ui.disSync !== fr.id + '|' + (bp ? bp.id + bp.actualizado : '')) {
      ui.disSync = fr.id + '|' + (bp ? bp.id + bp.actualizado : '');
      ui.disProb = [];
      ui.disSel = null;
      ui.disDraft = null;
      ui.disOrig = false;
      var b0 = bp || disSug(fr);
      if (b0) {
        ui.disRoca = clsOf(b0.design.roca.rmr);
        ui.disBarra = barraOf(b0.design.geom.L);
        ui.disLito = b0.design.roca.lito || '';
      } else {
        ui.disRoca = fr.roca || 'III';
        ui.disBarra = P.barra;
        ui.disLito = '';
      }
      full = true;
    }
    if (ui.disBarra == null) ui.disBarra = P.barra;
    var bars = Q.barras.slice();
    if (bars.indexOf(+ui.disBarra) < 0) {
      bars.push(+ui.disBarra);
      bars.sort(function (a, b) {
        return a - b;
      });
    }
    var e = engine(fr, ui.disRoca, P, +ui.disBarra, ui.disLito),
      std = P.std[e.cls] || '';
    if (full || !$('#disIn').innerHTML) {
      $('#disIn').innerHTML =
        '<div class="ph"><h3>Datos del frente</h3></div><div class="stack" style="gap:14px">' +
        '<label class="f">Frente<select id="dFr">' +
        frOpts(ui.disFr) +
        '</select></label>' +
        (bp
          ? '<div class="advice ok" style="margin:0"><b>Diseño avanzado' +
            (bp.estandar ? ' · estándar del frente' : '') +
            '</b>' +
            esc(bp.nombre || '') +
            (bp.rev ? ' · rev. ' + esc(bp.rev) : '') +
            (bp.actualizado ? ' · ' + esc(bp.actualizado) : '') +
            '. Lo que ves abajo es ese diseño, calculado igual.</div>'
          : e.sug
            ? '<div class="advice ok" style="margin:0"><b>Sugerencia: estándar de la mina «' +
              esc(e.sug.nombre || '') +
              '»</b>Este frente aún no tiene diseño propio. Se usan el explosivo, la broca, los alivios, la malla y la roca de ese estándar, ajustados a la sección de ' +
              f1(num(fr.ancho)) +
              ' × ' +
              f1(num(fr.alto)) +
              ' m. Envíalo al diseño avanzado como variante para que el experto defina el estándar de este frente.</div>'
            : '<div class="note">Este frente no tiene diseño avanzado y la mina aún no tiene un estándar: se arma uno con la sección del frente, la roca y tu equipo de Ajustes, con el mismo motor de Per&Vol.</div>') +
        '<div><div class="f" style="margin-bottom:6px">Calidad de roca</div><div class="rk" role="group" aria-label="Calidad de roca">' +
        ROCA.map(function (r) {
          return (
            '<button type="button" data-act="roca" data-r="' +
            r[0] +
            '"' +
            (ui.disRoca === r[0] ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') +
            '>' +
            r[0] +
            '<small>' +
            r[1] +
            '</small></button>'
          );
        }).join('') +
        '</div><p class="note" style="margin:6px 0 0">RMR ' +
        e.d.roca.rmr +
        (bp && !e.cambios.length ? ' (del diseño avanzado)' : '') +
        '. Usa el RMR del geomecánico; afínalo en el diseño avanzado.</p></div>' +
        '<label class="f">Tipo de roca<select id="dLito"><option value="">Sin elegir (UCS de la clase: ' +
        ROCA_P[ui.disRoca || 'III'].ucs +
        ' MPa)</option>' +
        (window.SVE.LITO || [])
          .map(function (l) {
            return (
              '<option value="' + l.id + '"' + (l.id === ui.disLito ? ' selected' : '') + '>' + esc(l.n) + '</option>'
            );
          })
          .join('') +
        '</select></label>' +
        (ui.disLito && window.SVE.lito(ui.disLito)
          ? (function (l) {
              return (
                '<p class="note" style="margin:-6px 0 0">' +
                esc(l.n) +
                ' (típico, roca intacta): UCS ' +
                l.ucs[1] +
                ' MPa (' +
                l.ucs[0] +
                '–' +
                l.ucs[2] +
                ') · tracción ' +
                l.st +
                ' MPa · Young ' +
                l.ei +
                ' GPa · ' +
                l.dens +
                ' t/m³. Con ensayos propios, cámbialos en el diseño avanzado.</p>'
              );
            })(window.SVE.lito(ui.disLito))
          : '') +
        '<label class="f">Barra<select id="dBarra">' +
        bars
          .map(function (b) {
            return (
              '<option value="' +
              b +
              '"' +
              (b === +ui.disBarra ? ' selected' : '') +
              '>' +
              b +
              ' pies · ' +
              f2(b * 0.3048 - 0.12) +
              ' m perforados</option>'
            );
          })
          .join('') +
        '</select></label>' +
        '<div class="note">' +
        (bp || e.sug ? 'Del diseño: ' : esc(Q.n) + ': ') +
        'broca ' +
        e.dB +
        ' mm · ' +
        e.Na +
        ' alivio(s) de ' +
        e.dAl +
        ' mm · ' +
        esc(e.prodN || '') +
        '. ' +
        (bp || e.sug
          ? 'Cámbialo en el diseño avanzado.'
          : '<button type="button" class="btn ghost sm" data-act="vtab" data-t="aj" style="margin-left:4px">Cambiar</button>') +
        '</div></div>';
    }
    var al = [];
    var camN = e.cambios.length
      ? '<p class="note" style="margin-top:12px">Cambiaste ' +
        e.cambios.join(', ') +
        ' respecto al diseño avanzado. Envíalo al diseño avanzado como variante para que el experto lo analice.</p>'
      : '';
    if (e.limita) {
      var bm = Q.barras
          .filter(function (b) {
            return arrOk(e.dAl, e.Na, b);
          })
          .pop(),
        sol = arrSol(Q, e.dAl, e.barra);
      al.push([
        'bad',
        'El arranque no rompe toda la barra: ' +
          e.Na +
          ' alivio(s) de ' +
          e.dAl +
          ' mm rompen hasta ' +
          f2(e.Hc) +
          ' m y perforas ' +
          f2(e.L) +
          ' m.' +
          (sol ? ' Para ' + e.barra + ' pies usa ' + sol + '.' : '') +
          (bm ? ' Con este arranque la barra que rompe completa es de ' + bm + ' pies.' : '')
      ]);
    }
    var W0 = num(fr.ancho),
      H0 = num(fr.alto);
    if (!bp && Q.maxW && (W0 > Q.maxW || H0 > Q.maxH))
      al.push([
        'warn',
        'Sección de ' +
          f1(W0) +
          ' × ' +
          f1(H0) +
          ' m: con perforadora manual necesitas plataforma; lo habitual es jumbo (Ajustes → Equipo de perforación).'
      ]);
    if (!bp && Q.minW && (W0 < Q.minW || H0 < Q.minH))
      al.push(['warn', 'Sección de ' + f1(W0) + ' × ' + f1(H0) + ' m: muy angosta para un jumbo.']);
    (e.R.alertas || [])
      .filter(function (a) {
        return a.nivel === 'warn' || a.nivel === 'bad' || a.nivel === 'error' || a.nivel === 'aviso';
      })
      .slice(0, 4)
      .forEach(function (a) {
        al.push([
          a.nivel === 'bad' || a.nivel === 'error' ? 'bad' : 'warn',
          esc(a.txt) + (a.acc ? ' ' + esc(a.acc) : '')
        ]);
      });
    if (!al.length)
      al.push([
        'ok',
        e.opt && !ui.disOrig
          ? 'Sin observaciones pendientes: listo para ejecutar.'
          : 'Diseño sin observaciones del motor.'
      ]);
    var T = e.grupos
      .map(function (o) {
        return (
          '<tr><td><i class="hk h-' +
          o.t +
          '"></i>' +
          esc(o.g) +
          (o.pn
            ? '<br><small class="mute">' +
              esc(o.pn.split(' (')[0].replace('Explosivo de contorno', 'Contorno').replace('encartuchada', 'enc.')) +
              '</small>'
            : '') +
          '</td><td class="n">' +
          o.n +
          '</td><td class="n">' +
          f2(o.kh) +
          '</td><td class="n">' +
          (o.granel ? 'granel' : o.ct) +
          '</td><td class="n">' +
          f2(o.taco) +
          '</td><td class="n">' +
          (o.nmax ? o.nmin + (o.nmax > o.nmin ? '–' + o.nmax : '') : '—') +
          '</td></tr>'
        );
      })
      .join('');
    $('#disOut').innerHTML =
      '<div class="ph"><h3>Para ejecutar</h3><small>' +
      esc(fr.nombre) +
      ' · ' +
      f1(e.W) +
      ' × ' +
      f1(e.H) +
      ' m · clase ' +
      esc(e.cls) +
      ' · ' +
      e.barra +
      ' pies</small></div>' +
      '<div class="sol"><div><span>Perforar</span><b>' +
      e.N +
      '</b><em>' +
      e.carg +
      ' cargados · ' +
      (e.cnt.rel || 0) +
      ' alivios de ' +
      e.dAl +
      ' mm · ' +
      f2(e.L) +
      ' m c/u</em></div><div><span>Avance esperado</span><b>' +
      f2(e.A) +
      '<small>m</small></b><em>' +
      f0(e.eff) +
      ' % de lo perforado</em></div><div><span>Explosivo</span><b>' +
      f1(e.kg) +
      '<small>kg</small></b><em>FC ' +
      f2(e.fc) +
      ' kg/m³</em></div><div><span>Material roto</span><b>' +
      f0(e.ton) +
      '<small>t</small></b><em>' +
      f1(e.vol) +
      ' m³</em></div></div>' +
      camN +
      optHTML(e, Q) +
      (al.length
        ? '<ul class="alerts" style="margin-top:12px">' +
          (e.opt && !ui.disOrig && (e.opt.resta.length || e.opt.notas.length)
            ? '<li class="ok" style="list-style:none;padding-left:0"><span><b>Lo que queda</b> (límite del equipo o de la roca, no del diseño):</span></li>' +
              e.opt.notas
                .map(function (t) {
                  return '<li class="warn"><span>' + esc(t) + '</span></li>';
                })
                .join('')
            : '') +
          al
            .map(function (a) {
              return '<li class="' + a[0] + '"><span>' + a[1] + '</span></li>';
            })
            .join('') +
          '</ul>'
        : '') +
      '<div class="malla"><div>' +
      mallaSVG(e) +
      '</div><div><div class="tbl"><table class="tcampo"><thead><tr><th>Grupo</th><th class="n">N.º</th><th class="n">kg</th><th class="n">Cart.</th><th class="n">Taco</th><th class="n">Ret.</th></tr></thead><tbody>' +
      T +
      '<tr><td><i class="hk h-rel" style="border:1px solid var(--ink)"></i>Alivio (vacío)</td><td class="n">' +
      (e.cnt.rel || 0) +
      '</td><td class="n">—</td><td class="n">—</td><td class="n">—</td><td class="n">—</td></tr></tbody></table></div>' +
      '<p class="note" style="margin:8px 0 0">Mismo cálculo que el diseño avanzado, donde también sale la hoja estándar en PDF.</p></div></div>' +
      '<div class="row w" style="margin-top:10px"><button class="btn ghost sm" type="button" data-act="disSeq">' +
      (ui.disSeq ? 'Ocultar secuencia' : 'Ver secuencia de salida') +
      '</button></div>' +
      (ui.disSeq ? seqHTML(e) : '') +
      probHTML(e) +
      '<div class="advice ok" style="margin-top:14px"><b>Sostenimiento (clase ' +
      esc(e.cls) +
      ')</b>' +
      esc(std) +
      '. Antes del siguiente ciclo.</div>' +
      '<div class="row w" style="margin-top:14px">' +
      (MINA.canWrite
        ? '<button class="btn" type="button" data-act="saveDis">' +
          (bp && !e.cambios.length && !e.opt
            ? 'Es el estándar del frente ✓'
            : disVarIgual(fr, e)
              ? 'Variante enviada ✓'
              : 'Enviar al diseño avanzado como variante') +
          '</button>'
        : '') +
      '<a class="btn ghost" href="pro/?frente=' +
      encodeURIComponent(fr.id) +
      '">Abrir en diseño avanzado</a><span class="note">El estándar lo aprueba el experto en el diseño avanzado. Lo que cambies o corrijas aquí le llega como variante para su análisis.</span></div>' +
      '<details class="calc"><summary>Ver cálculo</summary><pre>' +
      esc(
        'Motor de Per&Vol' +
          (bp ? ' · diseño «' + (bp.nombre || '') + '»' : ' · diseño nuevo') +
          '\n' +
          'Roca: RMR ' +
          e.d.roca.rmr +
          ', compresión ' +
          e.d.roca.ucs +
          ' MPa → c = ' +
          f2(e.R.c) +
          '\n' +
          'Sección ' +
          f1(e.W) +
          ' × ' +
          f1(e.H) +
          ' m → área ' +
          f2(e.R.A) +
          ' m²\n' +
          'Perforado L = ' +
          f2(e.L) +
          ' m · alivio equivalente ' +
          f0(e.phi * 1000) +
          ' mm → Holmberg rompe hasta ' +
          f2(e.Hc) +
          ' m\n' +
          'Avance = L × eficiencia ' +
          f0(e.d.geom.eff) +
          ' % = ' +
          f2(e.A) +
          ' m\n' +
          'Burden (Langefors) con q = ' +
          f2(e.R.q) +
          ' kg/m de ' +
          (e.prodN || '') +
          ':\n' +
          (e.R.zonasH || [])
            .map(function (z) {
              return '  ' + z.zona + ': B = ' + f2(z.B) + ' m, E = ' + f2(z.E) + ' m';
            })
            .join('\n') +
          '\n' +
          'Barrenos ' +
          e.N +
          ' (' +
          e.carg +
          ' cargados) · ' +
          f1(e.kg) +
          ' kg · FC ' +
          f2(e.fc) +
          ' kg/m³'
      ) +
      '</pre></details>';
  }
  /* arranque de quemado (Holmberg): ¿n alivios de d mm rompen la barra b (pies)? y la combinación mínima que sí la rompe con este equipo */
  function arrOk(d, n, b) {
    var L = Math.max(0.5, b * 0.3048 - 0.12),
      ph = (d / 1000) * Math.sqrt(n);
    return 0.15 + 34.1 * ph - 39.4 * ph * ph >= L - 0.005;
  }
  function arrSol(Q, rim, b) {
    var ds = [64, 76, 89, 102, 127].filter(function (x) {
      return x >= Q.rim[0] && x <= Q.rim[1];
    });
    if (ds.indexOf(rim) < 0 && rim >= Q.rim[0] && rim <= Q.rim[1]) ds.unshift(rim);
    var op = [];
    ds.forEach(function (d) {
      for (var n = 1; n <= 4; n++)
        if (arrOk(d, n, b)) {
          op.push([n, d]);
          break;
        }
    });
    op.sort(function (x, y) {
      return x[0] - y[0] || x[1] - y[1];
    });
    return op
      .slice(0, 2)
      .map(function (o) {
        return o[0] + ' alivio' + (o[0] > 1 ? 's' : '') + ' de ' + o[1] + ' mm';
      })
      .join(' o ');
  }
  function designSnap(e) {
    return {
      cls: e.cls,
      N: e.N,
      carg: e.carg,
      L: +e.L.toFixed(3),
      A: +e.A.toFixed(3),
      kg: +e.kg.toFixed(2),
      fc: +e.fc.toFixed(3),
      S: +e.g.S.toFixed(3),
      barra: e.P.barra,
      fecha: nowShift().fecha
    };
  }

  /* lo que usan otros archivos */
  Object.assign(MINA, {
    ajHTML: ajHTML,
    designSnap: designSnap,
    disCargar: disCargar,
    disFrente: disFrente,
    disGuardar: disGuardar,
    engine: engine,
    eqp: eqp,
    EQP: EQP,
    paseLimpio: paseLimpio,
    pro: pro,
    PRO_DEF: PRO_DEF,
    probAjustes: probAjustes,
    probLeer: probLeer,
    probTexto: probTexto,
    putPro: putPro,
    renderDis: renderDis,
    renderVol: renderVol,
    ROCA: ROCA,
    secArea: secArea
  });
})();
