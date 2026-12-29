/* Structiar · visor 3D de la red (canvas propio, sin librerías) */
(function () {
  'use strict';
  window.VISOR = function (cv, H) {
    /* H: {red(),color(b),q(b),ancho(b),sel(),etiqueta(b),labores(),fanDe(b),alTocar(hit,ev),alMover(n,p,fin),alCrear(a,p,b),modo()} */
    var x = cv.getContext('2d'),
      C = { yaw: -0.6, pit: 0.55, s: 1, px: 0, py: 0, cx: 0, cy: 0, cz: 0, ez: 1 },
      W = 0,
      Hh = 0,
      dpr = 1,
      sucio = true,
      fase = 0,
      ult = 0,
      desde = null,
      punt = null,
      quieto = matchMedia('(prefers-reduced-motion:reduce)').matches,
      hayAnim = false,
      piv = null,
      gira = false,
      viaje = null,
      atras = [],
      sBase = 1,
      mano = false,
      espacio = false,
      nube = null,
      nubeK = null;
    function tam() {
      var r = cv.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width;
      Hh = r.height;
      cv.width = W * dpr;
      cv.height = Hh * dpr;
      sucio = true;
    }
    function pr(p) {
      var X = p.x - C.cx,
        Y = p.y - C.cy,
        Z = ((+p.z || 0) - C.cz) * C.ez,
        a = Math.cos(C.yaw),
        b = Math.sin(C.yaw),
        u = a * X - b * Y,
        w = b * X + a * Y;
      return {
        x: W / 2 + C.px + u * C.s,
        y: Hh / 2 + C.py - (w * Math.sin(C.pit) + Z * Math.cos(C.pit)) * C.s,
        d: w * Math.cos(C.pit) - Z * Math.sin(C.pit)
      };
    }
    /* pantalla → plano horizontal a cota z; en perfil, → plano vertical que pasa por el punto base */
    function inv(sx, sy, base) {
      var u = (sx - W / 2 - C.px) / C.s,
        v = -(sy - Hh / 2 - C.py) / C.s,
        a = Math.cos(C.yaw),
        b = Math.sin(C.yaw);
      if (C.pit > 0.35) {
        var w = (v - ((base.z || 0) - C.cz) * C.ez * Math.cos(C.pit)) / Math.sin(C.pit);
        return { x: C.cx + a * u + b * w, y: C.cy - b * u + a * w, z: base.z || 0 };
      }
      var X = base.x - C.cx,
        Y = base.y - C.cy,
        w0 = b * X + a * Y;
      return {
        x: C.cx + a * u + b * w0,
        y: C.cy - b * u + a * w0,
        z: C.cz + (v - w0 * Math.sin(C.pit)) / Math.cos(C.pit) / C.ez
      };
    }
    function fit() {
      var N = H.red().nodos,
        K = H.caja && H.caja();
      if (K) {
        var ex = 2 * Math.max(K[3] - K[0], K[4] - K[1], 200);
        N = N.filter(function (n) {
          return n.x > K[0] - ex && n.x < K[3] + ex && n.y > K[1] - ex && n.y < K[4] + ex;
        });
        var q0 = H.contorno && H.contorno(),
          g0 = 0,
          G = [];
        if (q0)
          for (var gi = 0, gp = Math.max(1, Math.floor(q0.v.length / 3 / 4000)) * 3; gi + 2 < q0.v.length; gi += gp)
            G.push(q0.v[gi] + q0.c[0], q0.v[gi + 1] + q0.c[1], q0.v[gi + 2] + q0.c[2]);
        /* encuadre por el contorno real, no por su caja: aprovecha mejor la pantalla */ for (
          var e = g0;
          e < G.length;
          e += 3
        )
          N.push({ x: G[e], y: G[e + 1], z: G[e + 2] });
      }
      if (!N.length) {
        C.s = 1;
        C.px = C.py = 0;
        sucio = true;
        return;
      }
      var m = [1 / 0, 1 / 0, 1 / 0],
        M = [-1 / 0, -1 / 0, -1 / 0];
      N.forEach(function (n) {
        [n.x, n.y, +n.z || 0].forEach(function (v, i) {
          m[i] = Math.min(m[i], v);
          M[i] = Math.max(M[i], v);
        });
      });
      C.cx = (m[0] + M[0]) / 2;
      C.cy = (m[1] + M[1]) / 2;
      C.cz = (m[2] + M[2]) / 2;
      C.s = 1;
      C.px = C.py = 0;
      var a = [1 / 0, 1 / 0],
        A = [-1 / 0, -1 / 0];
      N.forEach(function (n) {
        var p = pr(n);
        a[0] = Math.min(a[0], p.x);
        A[0] = Math.max(A[0], p.x);
        a[1] = Math.min(a[1], p.y);
        A[1] = Math.max(A[1], p.y);
      });
      C.s = Math.min((W - (K ? 70 : 150)) / Math.max(20, A[0] - a[0]), (Hh - 190) / Math.max(20, A[1] - a[1]));
      if (!(C.s > 0)) C.s = 0.3;
      C.px = (W / 2 - (a[0] + A[0]) / 2) * C.s - 14;
      C.py = (Hh / 2 - (a[1] + A[1]) / 2) * C.s - (H.abajo ? H.abajo() / 2 : 0);
      sBase = C.s;
      sucio = true;
    }
    /* ---------- moverse sin perder la mina ----------
   puntos(): nube de referencia (nodos y contornos) para saber dónde hay mina. Se gira siempre alrededor de un punto de la mina, el más cercano al cursor. */
    function puntos() {
      var R = H.red().nodos,
        G = H.nube && H.nube(),
        k =
          (G ? G.v.length + '/' + (G.id || 0) : 0) +
          ':' +
          R.length +
          ':' +
          (R.length ? R[0].x + ',' + R[R.length - 1].x + ',' + R[R.length >> 1].x : '');
      if (k !== nubeK) {
        nubeK = k;
        var o = [];
        R.forEach(function (n) {
          o.push(n.x, n.y, +n.z || 0);
        });
        if (G) {
          var p = Math.max(1, Math.floor(G.v.length / 3 / 6000)) * 3;
          for (var i = 0; i + 2 < G.v.length; i += p) o.push(G.v[i] + G.c[0], G.v[i + 1] + G.c[1], G.v[i + 2] + G.c[2]);
        }
        nube = new Float64Array(o);
      }
      return nube;
    }
    /* punto de la mina más cercano a un píxel; con «dentro» solo cuentan los que ya se ven */
    function cercano(X, Y, dentro) {
      var N = puntos(),
        a = Math.cos(C.yaw),
        b = Math.sin(C.yaw),
        sp = Math.sin(C.pit),
        cp = Math.cos(C.pit),
        m = 1 / 0,
        k = -1;
      for (var i = 0; i < N.length; i += 3) {
        var x0 = N[i] - C.cx,
          y0 = N[i + 1] - C.cy,
          u = W / 2 + C.px + (a * x0 - b * y0) * C.s,
          v = Hh / 2 + C.py - ((b * x0 + a * y0) * sp + (N[i + 2] - C.cz) * C.ez * cp) * C.s;
        if (dentro && (u < 0 || v < 0 || u > W || v > Hh)) continue;
        var d = (u - X) * (u - X) + (v - Y) * (v - Y);
        if (d < m) {
          m = d;
          k = i;
        }
      }
      return k < 0 ? null : { x: N[k], y: N[k + 1], z: N[k + 2], d: Math.sqrt(m) };
    }
    /* la mina nunca sale del todo de la pantalla: si se va, el punto más cercano vuelve al borde */
    function sujeta() {
      if (!W || !puntos().length) return;
      var mx = Math.min(110, W * 0.2),
        my = Math.min(110, Hh * 0.2),
        q = cercano(W / 2, Hh / 2, true),
        p;
      if (q) {
        p = pr(q);
        if (p.x >= mx && p.x <= W - mx && p.y >= my && p.y <= Hh - my) return;
      }
      var N = nube,
        m = 1 / 0,
        bx = 0,
        by = 0;
      for (var i = 0; i < N.length; i += 3) {
        p = pr({ x: N[i], y: N[i + 1], z: N[i + 2] });
        var dx = p.x < mx ? mx - p.x : p.x > W - mx ? W - mx - p.x : 0,
          dy = p.y < my ? my - p.y : p.y > Hh - my ? Hh - my - p.y : 0,
          d = dx * dx + dy * dy;
        if (d < m) {
          m = d;
          bx = dx;
          by = dy;
          if (!d) break;
        }
      }
      C.px += bx;
      C.py += by;
    }
    function girar(dy, dp) {
      if (!piv) {
        var q = cercano(W / 2, Hh / 2, true) || cercano(W / 2, Hh / 2);
        piv = q;
      }
      var a = piv && pr(piv);
      C.yaw += dy;
      C.pit = Math.max(0.02, Math.min(1.5, C.pit + dp));
      if (a) {
        var b = pr(piv);
        C.px += a.x - b.x;
        C.py += a.y - b.y;
      }
      sucio = true;
    }
    /* vista como punto mirado en el centro de la pantalla: sirve para guardar, volver y viajar entre vistas */
    function estado() {
      var q = cercano(W / 2, Hh / 2) || { x: C.cx, y: C.cy, z: C.cz },
        c = inv(W / 2, Hh / 2, q);
      return { yaw: C.yaw, pit: C.pit, s: C.s, x: c.x, y: c.y, z: c.z };
    }
    function pone(v) {
      C.yaw = v.yaw;
      C.pit = v.pit;
      C.s = v.s;
      C.cx = v.x;
      C.cy = v.y;
      C.cz = v.z;
      C.px = C.py = 0;
      sucio = true;
    }
    function recuerda() {
      var e = estado(),
        u = atras[atras.length - 1];
      if (
        !u ||
        Math.abs(Math.log(u.s / e.s)) > 0.02 ||
        Math.hypot(u.x - e.x, u.y - e.y) * e.s > 4 ||
        Math.abs(u.yaw - e.yaw) + Math.abs(u.pit - e.pit) > 0.02
      ) {
        atras.push(e);
        if (atras.length > 40) atras.shift();
      }
    }
    function ir(v, ya) {
      var a = estado(),
        t0 = performance.now();
      function llega() {
        viaje = null;
        pone(v);
        if (!cercano(W / 2, Hh / 2, true)) sujeta();
      }
      if (quieto || ya) {
        llega();
        return;
      }
      var dy = v.yaw - a.yaw;
      dy -= Math.round(dy / 2 / Math.PI) * 2 * Math.PI;
      viaje = function (t) {
        var u = Math.min(1, (t - t0) / 420),
          e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        if (u >= 1) {
          llega();
          return;
        }
        /* al acercarse, el punto mirado llega antes que el zoom: el destino no se sale del cuadro */
        var k = a.s * Math.pow(v.s / a.s, e),
          f = Math.abs(v.s - a.s) < 1e-9 ? e : (1 / a.s - 1 / k) / (1 / a.s - 1 / v.s);
        pone({
          yaw: a.yaw + dy * e,
          pit: a.pit + (v.pit - a.pit) * e,
          s: k,
          x: a.x + (v.x - a.x) * f,
          y: a.y + (v.y - a.y) * f,
          z: a.z + (v.z - a.z) * f
        });
      };
      sucio = true;
    }
    /* encuadra una lista de puntos {x,y,z} con la orientación actual */
    function encuadra(L, o) {
      if (!L.length) return;
      o = o || {};
      recuerda();
      var g = estado(),
        yaw = o.yaw == null ? C.yaw : o.yaw,
        pit = o.pit == null ? C.pit : o.pit,
        a = Math.cos(yaw),
        b = Math.sin(yaw),
        m = [1 / 0, 1 / 0],
        M = [-1 / 0, -1 / 0],
        c = [0, 0, 0],
        k = [1 / 0, 1 / 0, 1 / 0, -1 / 0, -1 / 0, -1 / 0];
      L.forEach(function (p) {
        [p.x, p.y, +p.z || 0].forEach(function (v, i) {
          k[i] = Math.min(k[i], v);
          k[i + 3] = Math.max(k[i + 3], v);
        });
      });
      c = [(k[0] + k[3]) / 2, (k[1] + k[4]) / 2, (k[2] + k[5]) / 2];
      L.forEach(function (p) {
        var X = p.x - c[0],
          Y = p.y - c[1],
          Z = ((+p.z || 0) - c[2]) * C.ez,
          u = a * X - b * Y,
          v = (b * X + a * Y) * Math.sin(pit) + Z * Math.cos(pit);
        m[0] = Math.min(m[0], u);
        M[0] = Math.max(M[0], u);
        m[1] = Math.min(m[1], v);
        M[1] = Math.max(M[1], v);
      });
      var mg = o.min || 70,
        s = Math.min((W - 120) / Math.max(mg, M[0] - m[0]), (Hh - 190) / Math.max(mg, M[1] - m[1]));
      s = Math.max(tope(0), Math.min(12, s));
      ir({ yaw: yaw, pit: pit, s: s, x: c[0], y: c[1], z: c[2] });
    }
    /* un toque doble lleva al elemento o al punto de la mina más cercano */
    function enfoca(h) {
      var m = mapa(),
        L = [];
      if (h && h.t === 'n' && m[h.id]) L = [m[h.id]];
      else if (h && h.t === 'r') {
        var b = H.red().ramas.filter(function (r) {
          return r.id === h.id;
        })[0];
        if (b && m[b.a] && m[b.b]) L = [m[b.a], m[b.b]];
      } else if (h && h.t === 'l')
        H.labores().forEach(function (l, i) {
          if (l.id === h.id) {
            var p = posLabor(l, m, i);
            if (p) L = [p.a, p.b];
          }
        });
      if (!L.length) return false;
      encuadra(L, { min: 140 });
      return true;
    }
    function vuelve() {
      var v = atras.pop();
      if (v) ir(v);
      return !!v;
    }
    /* límites de zoom: media mina de margen hacia afuera, 60 px por metro hacia adentro */
    function tope(d) {
      return d ? 60 : sBase * 0.45;
    }
    function vista(v, todoYa) {
      var y = v === '3d' ? -0.6 : 0,
        p = v === 'pl' ? Math.PI / 2 : v === 'pf' ? 0.0001 : 0.55;
      if (!W) {
        C.yaw = y;
        C.pit = p;
        fit();
        return;
      }
      if (!todoYa) recuerda();
      /* de cerca se conserva el lugar que se está mirando; de lejos se encuadra toda la mina */
      var q = !todoYa && C.s > sBase * 1.7 && cercano(W / 2, Hh / 2, true);
      if (q) {
        ir({ yaw: y, pit: p, s: C.s, x: q.x, y: q.y, z: q.z });
        return;
      }
      viaje = null;
      C.yaw = y;
      C.pit = p;
      fit();
    }
    function todo() {
      recuerda();
      viaje = null;
      fit();
    }
    function mapa() {
      var o = {};
      H.red().nodos.forEach(function (n) {
        o[n.id] = n;
      });
      return o;
    }
    /* posición de una labor: ramal corto que sale del tramo que la alimenta */
    function posLabor(l, m, i) {
      var b = H.red().ramas.filter(function (r) {
        return r.id === l.rama;
      })[0];
      if (!b || !m[b.a] || !m[b.b]) return null;
      var a = m[b.a],
        z = m[b.b],
        f = Math.min(0.92, Math.max(0.08, l.pos == null ? 0.35 + 0.2 * (i % 3) : +l.pos)),
        dx = z.x - a.x,
        dy = z.y - a.y,
        h = Math.hypot(dx, dy) || 1,
        L = Math.max(18, Math.min(160, +l.L || 60)),
        s = i % 2 ? -1 : 1,
        p = { x: a.x + dx * f, y: a.y + dy * f, z: (+a.z || 0) + ((+z.z || 0) - (+a.z || 0)) * f };
      return { a: p, b: { x: p.x - (dy / h) * L * s, y: p.y + (dx / h) * L * s, z: p.z } };
    }
    function dibujar() {
      var R = H.red(),
        m = mapa(),
        sel = H.sel();
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (H.fondo && H.fondo(C, W, Hh, dpr)) x.clearRect(0, 0, W, Hh);
      else {
        x.fillStyle = '#0B1822';
        x.fillRect(0, 0, W, Hh);
      }
      /* malla de referencia en la cota más baja */
      if (R.nodos.length) {
        var zm = Math.min.apply(
            null,
            R.nodos.map(function (n) {
              return +n.z || 0;
            })
          ),
          g =
            [10, 20, 50, 100, 200, 500, 1000, 2000].filter(function (k) {
              return k * C.s > 34;
            })[0] || 5000,
          ex = 900 / C.s;
        ex = Math.min(ex, g * 14);
        x.strokeStyle = '#ffffff0d';
        x.lineWidth = 1;
        if (C.pit > 0.2) {
          x.beginPath();
          var ox = Math.round(C.cx / g) * g,
            oy = Math.round(C.cy / g) * g;
          for (var k = -12; k <= 12; k++) {
            if (Math.abs(k * g) > ex) continue;
            var p = pr({ x: ox + k * g, y: oy - ex, z: zm }),
              q = pr({ x: ox + k * g, y: oy + ex, z: zm });
            x.moveTo(p.x, p.y);
            x.lineTo(q.x, q.y);
            p = pr({ x: ox - ex, y: oy + k * g, z: zm });
            q = pr({ x: ox + ex, y: oy + k * g, z: zm });
            x.moveTo(p.x, p.y);
            x.lineTo(q.x, q.y);
          }
          x.stroke();
        }
      }
      var B = R.ramas
        .filter(function (b) {
          return m[b.a] && m[b.b];
        })
        .map(function (b) {
          var p = pr(m[b.a]),
            q = pr(m[b.b]);
          return { b: b, p: p, q: q, d: p.d + q.d };
        })
        /* solo lo que cae en pantalla: al acercarse a una mina grande vuelven las flechas y los números */
        .filter(function (o) {
          return (
            Math.max(o.p.x, o.q.x) > -30 &&
            Math.min(o.p.x, o.q.x) < W + 30 &&
            Math.max(o.p.y, o.q.y) > -30 &&
            Math.min(o.p.y, o.q.y) < Hh + 30
          );
        })
        .sort(function (a, b) {
          return b.d - a.d;
        });
      x.lineCap = 'round';
      hayAnim = false;
      var mucho = B.length > 700,
        solo = !!(H.soloMarcas && H.soloMarcas()),
        px =
          B.map(function (o) {
            return Math.hypot(o.q.x - o.p.x, o.q.y - o.p.y);
          }).sort(function (a, b) {
            return a - b;
          })[B.length >> 1] || 30,
        fin = B.length > 60 ? Math.min(1, Math.max(0.4, px / 22)) : 1,
        et = [];
      /* rótulos de labores y bocas: el que pisaría a otro ya escrito no se dibuja */
      /* rótulos de zona: reservan su sitio antes que los demás y suben si se pisan */
      var RT = [];
      if (H.rotulos && C.s < sBase * 3 && (W > 560 || C.s > sBase * 1.5)) {
        x.font = '600 13px "IBM Plex Sans",Arial,sans-serif';
        H.rotulos()
          .map(function (z) {
            return { z: z, p: pr(z) };
          })
          .sort(function (a, b) {
            return b.p.y - a.p.y;
          })
          .forEach(function (q) {
            var w = x.measureText(q.z.n).width + 16,
              y = q.p.y - 14,
              i = 0;
            while (
              i++ < 9 &&
              RT.some(function (k) {
                return Math.abs(k.p.x - q.p.x) < (k.w + w) / 2 + 4 && Math.abs(k.p.y - y) < 26;
              })
            )
              y -= 13;
            RT.push({ z: q.z, p: { x: q.p.x, y: y, y0: q.p.y }, w: w });
            et.push([q.p.x, y + 4, w + 6], [q.p.x, y - 8, w + 6]);
          });
      }
      function rot(t, X, Y, c, f) {
        var w = t.length * 6.8;
        if (
          !f &&
          et.some(function (k) {
            return Math.abs(k[0] - X) < (k[2] + w) / 2 + 3 && Math.abs(k[1] - Y) < 14;
          })
        )
          return;
        et.push([X, Y, w]);
        txt(t, X, Y, c);
      }
      B.forEach(function (o) {
        var b = o.b,
          w = H.ancho(b) * fin,
          c = H.color(b),
          on = sel && sel.t === 'r' && sel.id === b.id;
        if (on) {
          x.strokeStyle = '#ffffff';
          x.lineWidth = w + 6;
          x.globalAlpha = 0.9;
          ln(o.p, o.q);
          x.globalAlpha = 1;
        }
        if (!solo) {
          x.strokeStyle = '#050c12';
          x.lineWidth = w + 2.5;
          ln(o.p, o.q);
          x.strokeStyle = c;
          x.lineWidth = w;
          if (b.cerr) x.setLineDash([3, 9]);
          ln(o.p, o.q);
          x.setLineDash([]);
        }
        var q = H.q(b),
          L = Math.hypot(o.q.x - o.p.x, o.q.y - o.p.y);
        if (Math.abs(q.v) > 0.5 && L > 14 && !mucho) {
          hayAnim = true;
          var vx = (o.q.x - o.p.x) / L,
            vy = (o.q.y - o.p.y) / L,
            s = q.v > 0 ? 1 : -1,
            pas = 26,
            vel = Math.min(95, 14 + Math.sqrt(Math.abs(q.v)) * 5),
            f = (fase * vel) % pas;
          x.fillStyle = '#ffffffd9';
          x.beginPath();
          for (var t = s > 0 ? f : pas - f; t < L; t += pas) {
            if (t < 5 || t > L - 5) continue;
            var X = o.p.x + vx * t,
              Y = o.p.y + vy * t,
              z = Math.max(2.6, w * 0.42);
            x.moveTo(X + vx * z * 1.5 * s, Y + vy * z * 1.5 * s);
            x.lineTo(X - vx * z * s - vy * z, Y - vy * z * s + vx * z);
            x.lineTo(X - vx * z * s + vy * z, Y - vy * z * s - vx * z);
            x.closePath();
          }
          x.fill();
        }
        var fn = H.fanDe(b);
        if (fn) {
          vent((o.p.x * 2 + o.q.x) / 3, (o.p.y * 2 + o.q.y) / 3, fn);
          et.push([(o.p.x * 2 + o.q.x) / 3, (o.p.y * 2 + o.q.y) / 3, 26]);
        }
        if (b.cerr || +b.Rx > 0) {
          var Mx = (o.p.x + o.q.x) / 2,
            My = (o.p.y + o.q.y) / 2;
          x.fillStyle = b.cerr ? '#F2826F' : '#E3A63B';
          x.fillRect(Mx - 5, My - 5, 10, 10);
          x.strokeStyle = '#0B1822';
          x.lineWidth = 1.5;
          x.strokeRect(Mx - 5, My - 5, 10, 10);
        }
      });
      var rotL = [];
      H.labores().forEach(function (l, i) {
        var P = posLabor(l, m, i);
        if (!P) return;
        var p = pr(P.a),
          q = pr(P.b),
          on = sel && sel.t === 'l' && sel.id === l.id;
        x.strokeStyle = on ? '#fff' : '#050c12';
        x.lineWidth = on ? 10 : 7;
        ln(p, q);
        x.strokeStyle = H.colorLabor(l);
        x.lineWidth = 5;
        ln(p, q);
        x.strokeStyle = '#F4D58A';
        x.lineWidth = 1.6;
        x.setLineDash([5, 4]);
        ln(p, { x: p.x + (q.x - p.x) * 0.86, y: p.y + (q.y - p.y) * 0.86 });
        x.setLineDash([]);
        x.fillStyle = H.colorLabor(l);
        x.beginPath();
        x.arc(q.x, q.y, 6, 0, 7);
        x.fill();
        x.strokeStyle = '#fff';
        x.lineWidth = 1.4;
        x.stroke();
        rotL.push([l.n, q.x, q.y - 12, '#F4E3B8', on]);
      });
      if (!mucho || C.s > 1 || solo)
        R.nodos.forEach(function (n) {
          var on = sel && sel.t === 'n' && sel.id === n.id;
          if (solo && !n.sup && !on) return;
          var p = pr(n);
          if (n.sup) {
            x.fillStyle = on ? '#fff' : '#EAF2F6';
            x.beginPath();
            x.moveTo(p.x, p.y - 9);
            x.lineTo(p.x + 9, p.y + 6);
            x.lineTo(p.x - 9, p.y + 6);
            x.closePath();
            x.fill();
            rot(n.n, p.x, p.y - 15, '#EAF2F6', on);
          } else {
            x.fillStyle = on || desde === n.id ? '#fff' : '#8FA6B5';
            x.beginPath();
            var ra = on || desde === n.id ? 6.5 : 3.6 * fin;
            if (ra < 2) return;
            x.arc(p.x, p.y, ra, 0, 7);
            x.fill();
          }
        });
      rotL.forEach(function (r) {
        rot(r[0], r[1], r[2], r[3], r[4]);
      });
      if (gira && piv) {
        var gp = pr(piv);
        x.strokeStyle = '#ffffffcc';
        x.lineWidth = 1.6;
        x.beginPath();
        x.arc(gp.x, gp.y, 9, 0, 7);
        x.moveTo(gp.x - 15, gp.y);
        x.lineTo(gp.x - 5, gp.y);
        x.moveTo(gp.x + 5, gp.y);
        x.lineTo(gp.x + 15, gp.y);
        x.moveTo(gp.x, gp.y - 15);
        x.lineTo(gp.x, gp.y - 5);
        x.moveTo(gp.x, gp.y + 5);
        x.lineTo(gp.x, gp.y + 15);
        x.stroke();
      }
      RT.forEach(function (q) {
        var z = q.z,
          p = q.p,
          w = q.w;
        x.font = '600 13px "IBM Plex Sans",Arial,sans-serif';
        x.textAlign = 'center';
        if (Math.abs(p.y - p.y0) > 12) {
          x.strokeStyle = '#ffffff66';
          x.lineWidth = 1;
          x.beginPath();
          x.moveTo(p.x, p.y + 11);
          x.lineTo(p.x, p.y0);
          x.stroke();
        }
        x.fillStyle = '#0b1822d9';
        x.fillRect(p.x - w / 2, p.y - 12, w, 23);
        x.fillStyle = z.c;
        x.fillRect(p.x - w / 2, p.y - 12, 3, 23);
        x.fillStyle = '#EAF2F6';
        x.fillText(z.n, p.x + 1, p.y + 4);
      });
      if (H.alVer) H.alVer(C, W, Hh);
      if (desde && m[desde] && punt) {
        x.strokeStyle = '#fff';
        x.lineWidth = 2;
        x.setLineDash([6, 5]);
        ln(pr(m[desde]), punt);
        x.setLineDash([]);
      }
      var oc = [];
      if (!mucho)
        B.slice()
          .reverse()
          .forEach(function (o) {
            var L = Math.hypot(o.q.x - o.p.x, o.q.y - o.p.y),
              t = H.etiqueta(o.b);
            if (!t || L < 54) return;
            var X = (o.p.x + o.q.x * 1.15) / 2.15,
              Y = (o.p.y + o.q.y * 1.15) / 2.15 + 15,
              w = t.length * 6.6;
            if (
              oc.concat(et).some(function (k) {
                return Math.abs(k[0] - X) < (k[2] + w) / 2 + 4 && Math.abs(k[1] - Y) < 16;
              })
            )
              return;
            oc.push([X, Y, w]);
            txt(t, X, Y, '#DCE8EE', 1);
          });
    }
    function ln(p, q) {
      x.beginPath();
      x.moveTo(p.x, p.y);
      x.lineTo(q.x, q.y);
      x.stroke();
    }
    function txt(t, X, Y, c, f) {
      x.font = (f ? '600 11.5px' : '600 12px') + ' "IBM Plex Sans",Arial,sans-serif';
      x.textAlign = 'center';
      x.lineWidth = 3.5;
      x.strokeStyle = '#0B1822';
      x.lineJoin = 'round';
      x.strokeText(t, X, Y);
      x.fillStyle = c;
      x.fillText(t, X, Y);
    }
    function vent(X, Y, on) {
      if (on.on) hayAnim = true;
      x.save();
      x.translate(X, Y);
      x.fillStyle = on.on ? '#0E8C86' : '#7a2b22';
      x.strokeStyle = '#fff';
      x.lineWidth = 1.8;
      x.beginPath();
      x.arc(0, 0, 12, 0, 7);
      x.fill();
      x.stroke();
      x.rotate(on.on ? fase * 5 : 0.4);
      x.fillStyle = '#fff';
      for (var i = 0; i < 4; i++) {
        x.rotate(Math.PI / 2);
        x.beginPath();
        x.ellipse(0, -5.2, 2.3, 4.6, 0.5, 0, 7);
        x.fill();
      }
      x.restore();
    }
    function ciclo(t) {
      var d = Math.min(0.05, (t - ult) / 1000 || 0);
      ult = t;
      if (cv.offsetParent && !document.hidden) {
        if (hayAnim && !quieto) {
          fase += d;
          sucio = true;
        }
        if (viaje) {
          viaje(t);
          sucio = true;
        }
        if (sucio) {
          sucio = false;
          try {
            dibujar();
          } catch (e) {
            console.error(e);
          }
        }
      }
      requestAnimationFrame(ciclo);
    }
    function golpe(sx, sy) {
      var m = mapa(),
        best = null,
        R = H.red(),
        tol = 15;
      R.nodos.forEach(function (n) {
        var p = pr(n),
          d = Math.hypot(p.x - sx, p.y - sy);
        if (d < tol && (!best || d < best.d)) best = { t: 'n', id: n.id, d: d };
      });
      if (best) return best;
      H.labores().forEach(function (l, i) {
        var P = posLabor(l, m, i);
        if (!P) return;
        var d = seg(pr(P.a), pr(P.b), sx, sy);
        if (d < 11 && (!best || d < best.d)) best = { t: 'l', id: l.id, d: d };
      });
      if (best) return best;
      R.ramas.forEach(function (b) {
        if (!m[b.a] || !m[b.b]) return;
        var d = seg(pr(m[b.a]), pr(m[b.b]), sx, sy);
        if (d < 13 && (!best || d < best.d)) best = { t: 'r', id: b.id, d: d };
      });
      return best;
    }
    function seg(p, q, X, Y) {
      var dx = q.x - p.x,
        dy = q.y - p.y,
        l = dx * dx + dy * dy,
        u = l ? Math.max(0, Math.min(1, ((X - p.x) * dx + (Y - p.y) * dy) / l)) : 0;
      return Math.hypot(p.x + u * dx - X, p.y + u * dy - Y);
    }
    var P = {},
      ini = null,
      mov = 0,
      arr = null,
      piz = 0;
    function xy(e) {
      var r = cv.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    cv.addEventListener('pointerdown', function (e) {
      try {
        cv.setPointerCapture(e.pointerId);
      } catch (z) {}
      var p = xy(e);
      P[e.pointerId] = p;
      ini = p;
      mov = 0;
      arr = null;
      viaje = null;
      piv = cercano(p.x, p.y, true);
      if (!piv || piv.d > 260) piv = cercano(W / 2, Hh / 2, true) || cercano(W / 2, Hh / 2);
      if (Object.keys(P).length === 1 && H.modo() === 'mov') {
        var h = golpe(p.x, p.y);
        if (h && h.t === 'n') arr = h.id;
      }
      if (Object.keys(P).length === 2) {
        var k = Object.keys(P);
        piz = Math.hypot(P[k[0]].x - P[k[1]].x, P[k[0]].y - P[k[1]].y);
        mov = 99;
      }
    });
    cv.addEventListener('pointermove', function (e) {
      var p = xy(e);
      if (desde) {
        punt = p;
        sucio = true;
      }
      var o = P[e.pointerId];
      if (!o) return;
      var dx = p.x - o.x,
        dy = p.y - o.y,
        k = Object.keys(P);
      P[e.pointerId] = p;
      mov += Math.abs(dx) + Math.abs(dy);
      if (k.length === 2) {
        var d = Math.hypot(P[k[0]].x - P[k[1]].x, P[k[0]].y - P[k[1]].y);
        if (piz > 0) zoom(d / piz, (P[k[0]].x + P[k[1]].x) / 2, (P[k[0]].y + P[k[1]].y) / 2);
        piz = d;
        C.px += dx / 2;
        C.py += dy / 2;
        sujeta();
        sucio = true;
        return;
      }
      if (mov < 5) return;
      if (arr) {
        var n = H.red().nodos.filter(function (w) {
          return w.id === arr;
        })[0];
        H.alMover(n, inv(p.x, p.y, n), false);
        sucio = true;
        return;
      }
      var girarYa = e.altKey || (!mano && !espacio && C.pit <= 1.5 && C.pit >= 0.01);
      if (e.shiftKey || e.buttons === 2 || e.buttons === 4 || !girarYa) {
        C.px += dx;
        C.py += dy;
        sujeta();
      } else {
        gira = true;
        girar(dx * 0.008, dy * 0.006);
      }
      sucio = true;
    });
    function sube(e) {
      var p = xy(e),
        era = P[e.pointerId];
      delete P[e.pointerId];
      if (gira) {
        gira = false;
        sucio = true;
      }
      if (!era) return;
      if (arr) {
        var n = H.red().nodos.filter(function (w) {
          return w.id === arr;
        })[0];
        if (mov >= 5) H.alMover(n, null, true);
        else H.alTocar({ t: 'n', id: arr });
        arr = null;
        return;
      }
      if (e.type === 'pointercancel' || mov >= 7) return;
      var h = golpe(p.x, p.y);
      if (H.modo() === 'dib') {
        if (!desde) {
          if (h && h.t === 'n') {
            desde = h.id;
            H.alTocar(h);
          } else {
            var id = H.alCrear(null, inv(p.x, p.y, { x: C.cx, y: C.cy, z: H.cota() }), h);
            desde = id;
          }
        } else {
          if (h && h.t === 'n' && h.id === desde) {
            desde = null;
            H.alTocar(null);
            sucio = true;
            return;
          }
          var b = H.red().nodos.filter(function (w) {
            return w.id === desde;
          })[0];
          desde = H.alCrear(desde, inv(p.x, p.y, b), h);
        }
        punt = p;
        sucio = true;
        return;
      }
      H.alTocar(h);
    }
    cv.addEventListener('pointerup', sube);
    cv.addEventListener('pointercancel', sube);
    cv.addEventListener('contextmenu', function (e) {
      e.preventDefault();
    });
    cv.addEventListener('dblclick', function (e) {
      if (H.modo() !== 'ver') return;
      var p = xy(e),
        h = golpe(p.x, p.y);
      if (h && enfoca(h)) return;
      var q = cercano(p.x, p.y, true);
      if (q && q.d < 200) {
        recuerda();
        ir({ yaw: C.yaw, pit: C.pit, s: Math.min(12, Math.max(C.s * 2.6, sBase * 2)), x: q.x, y: q.y, z: q.z });
      }
    });
    function zoom(k, X, Y) {
      viaje = null;
      var s = Math.max(Math.min(C.s, tope(0)), Math.min(Math.max(C.s, tope(1)), C.s * k));
      if (s === C.s) return;
      k = s / C.s;
      X = X == null ? W / 2 : X;
      Y = Y == null ? Hh / 2 : Y;
      C.px = X - W / 2 - (X - W / 2 - C.px) * k;
      C.py = Y - Hh / 2 - (Y - Hh / 2 - C.py) * k;
      C.s = s;
      sujeta();
      sucio = true;
    }
    cv.addEventListener(
      'wheel',
      function (e) {
        e.preventDefault();
        var p = xy(e);
        zoom(Math.exp(-e.deltaY * 0.0014), p.x, p.y);
      },
      { passive: false }
    );
    if (window.ResizeObserver)
      new ResizeObserver(function () {
        var a = W;
        tam();
        if (!a && W) fit();
      }).observe(cv);
    tam();
    requestAnimationFrame(ciclo);
    return {
      fit: todo,
      vista: vista,
      zoom: function (k) {
        zoom(k);
      },
      encuadra: encuadra,
      enfoca: enfoca,
      vuelve: vuelve,
      hayAtras: function () {
        return atras.length > 0;
      },
      estado: estado,
      ir: ir,
      girar: function (a, b) {
        piv = null;
        girar(a, b);
      },
      pasea: function (a, b) {
        viaje = null;
        C.px -= a * W;
        C.py -= b * Hh;
        sujeta();
        sucio = true;
      },
      mano: function (v) {
        if (v != null) mano = !!v;
        return mano;
      },
      espacio: function (v) {
        espacio = !!v;
      },
      esquinas: function (z) {
        return [
          [0, 0],
          [W, 0],
          [W, Hh],
          [0, Hh]
        ].map(function (p) {
          return inv(p[0], p[1], { x: C.cx, y: C.cy, z: z });
        });
      },
      visible: function () {
        return !!cercano(W / 2, Hh / 2, true);
      },
      pinta: function () {
        sucio = true;
      },
      soltar: function () {
        desde = null;
        punt = null;
        sucio = true;
      },
      desde: function () {
        return desde;
      },
      cam: C,
      foto: function () {
        dibujar();
        var g = H.lienzo && H.lienzo();
        if (!g) return cv.toDataURL('image/png');
        var o = document.createElement('canvas');
        o.width = cv.width;
        o.height = cv.height;
        var k = o.getContext('2d');
        k.fillStyle = '#0B1822';
        k.fillRect(0, 0, o.width, o.height);
        k.drawImage(g, 0, 0, o.width, o.height);
        k.drawImage(cv, 0, 0);
        return o.toDataURL('image/png');
      },
      pantalla: function (id) {
        var n = mapa()[id];
        return n ? pr(n) : null;
      }
    };
  };
})();
