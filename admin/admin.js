(function () {
  'use strict';
  var C = window.STRUCTIAR_CFG,
    sb = supabase.createClient(C.url, C.key),
    M = document.getElementById('m'),
    N = document.getElementById('nav'),
    D = document.getElementById('d'),
    A = null,
    V = 'minas',
    F = 'todas',
    Q = '',
    sel = null;
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function login(msg) {
    M.innerHTML =
      '<form class="login panel"><h2 style="margin:0">Administración</h2>' +
      (msg ? '<div class="pill bad">' + esc(msg) + '</div>' : '') +
      '<label>Correo<input type="email" id="e" autocomplete="username" required></label><label>Contraseña<input type="password" id="p" autocomplete="current-password" required></label><button>Ingresar</button></form>';
    M.querySelector('form').onsubmit = async function (ev) {
      ev.preventDefault();
      var r = await sb.auth.signInWithPassword({
        email: document.getElementById('e').value,
        password: document.getElementById('p').value
      });
      if (r.error) return login('Correo o contraseña incorrectos');
      boot();
    };
  }
  /* verificación en dos pasos: si la cuenta tiene un código activo, el panel (y la base) lo exigen */
  function codigo(t, x, fin) {
    N.hidden = true;
    M.innerHTML =
      '<form class="login panel"><h2 style="margin:0">' +
      t +
      '</h2>' +
      (x || '') +
      '<input id="c2" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" placeholder="Código de 6 cifras" required><button>Confirmar</button><div class="pill bad" id="e2" hidden></div></form>';
    M.querySelector('form').onsubmit = async function (ev) {
      ev.preventDefault();
      var b = M.querySelector('form button');
      b.disabled = true;
      var r = await fin(document.getElementById('c2').value.trim());
      b.disabled = false;
      if (r.error) {
        var e = document.getElementById('e2');
        e.hidden = false;
        e.textContent = 'Código no válido. Espera el siguiente e inténtalo otra vez.';
      } else boot();
    };
  }
  async function pide2() {
    var a = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (a.error || a.data.nextLevel !== 'aal2' || a.data.currentLevel === 'aal2') return false;
    var f = await sb.auth.mfa.listFactors(),
      id = ((f.data && f.data.totp) || [])[0];
    if (!id) return false;
    codigo(
      'Verificación en dos pasos',
      '<p class="note" style="margin:0">Escribe el código de tu app de autenticación.</p>',
      function (c) {
        return sb.auth.mfa.challengeAndVerify({ factorId: id.id, code: c });
      }
    );
    return true;
  }
  async function activa2() {
    var f = await sb.auth.mfa.listFactors();
    for (var x of (f.data && f.data.all) || [])
      if (x.status !== 'verified') await sb.auth.mfa.unenroll({ factorId: x.id });
    var r = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Panel ' + Date.now() });
    if (r.error) {
      alert('No se pudo activar: ' + r.error.message);
      return;
    }
    codigo(
      'Activar verificación en dos pasos',
      '<p class="note" style="margin:0">Escanea este código con Google Authenticator, Microsoft Authenticator o Contraseñas de Apple. En el mismo equipo, copia la clave de abajo. Guárdala: sin ella no podrás entrar si pierdes el teléfono.</p><img alt="Código QR" width="200" height="200" style="background:#fff;margin:auto" src="' +
        esc(r.data.totp.qr_code) +
        '"><code style="overflow-wrap:anywhere">' +
        esc(r.data.totp.secret) +
        '</code>',
      function (c) {
        return sb.auth.mfa.challengeAndVerify({ factorId: r.data.id, code: c });
      }
    );
  }
  /* fechas en hora de Ecuador: la base guarda los vencimientos a las 23:59 de allá */
  var TZ = 'America/Guayaquil',
    DIA = 864e5,
    PL = { basico: 'Básico', pro: 'Pro', trial: 'Prueba', baja: 'Baja' },
    PR = { basico: 29, pro: 99 },
    MET = { paypal: 'PayPal', hotmart: 'Hotmart', transferencia: 'Transferencia', efectivo: 'Efectivo', otro: 'Otro' };
  function iso(x) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
      x == null ? new Date() : new Date(x)
    );
  }
  function mas(f, n) {
    return new Date(Date.parse(f + 'T12:00:00Z') + n * DIA).toISOString().slice(0, 10);
  }
  function fe(x) {
    if (!x) return '—';
    var f = x.length > 10 ? iso(x) : x;
    return new Date(f + 'T12:00:00Z').toLocaleDateString('es-EC', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC'
    });
  }
  function faltan(x) {
    return Math.round((Date.parse(iso(x)) - Date.parse(iso())) / DIA);
  }
  function usd(n) {
    return 'USD ' + Number(n || 0).toLocaleString('es-EC', { maximumFractionDigits: 2 });
  }
  function nd(n) {
    return n === 0 ? 'hoy' : n === 1 ? 'mañana' : 'en ' + n + ' días';
  }
  function plur(n, a, b) {
    return n + ' ' + (n === 1 ? a : b);
  }
  function toast(t) {
    var e = (toast.e = toast.e || document.getElementById('t'));
    (D.open ? D : document.body).appendChild(e);
    e.textContent = t;
    e.hidden = false;
    clearTimeout(toast.x);
    toast.x = setTimeout(function () {
      e.hidden = true;
    }, 4000);
  }
  function pagosDe(id) {
    return A.pagos.filter(function (p) {
      return p.mina_id === id;
    });
  }
  /* estado de una mina: k = grupo del filtro, fin = fecha que manda */
  function est(x) {
    var now = Date.now(),
      pl = x.plan,
      pagado = (pl === 'basico' || pl === 'pro') && Date.parse(x.plan_fin) > now,
      tr = Date.parse(x.trial_fin) > now;
    if (pl === 'baja')
      return x.suspension === 'papelera'
        ? { k: 'papelera', c: 'bad', t: 'En la papelera' }
        : { k: 'pausa', c: 'neu', t: x.suspendida ? 'En pausa desde el ' + fe(x.suspendida) : 'De baja' };
    var fin = pl === 'trial' ? x.trial_fin : x.plan_fin,
      n = fin ? faltan(fin) : -1;
    if (pagado) {
      var c = pagosDe(x.id).some(function (p) {
        return !p.anulado && p.hasta >= iso();
      });
      if (x.propia || !c) return { k: 'cortesia', c: n <= 7 ? 'warn' : 'neu', t: PL[pl] + ' sin pago', fin: fin, n: n };
      return { k: 'pagan', c: n <= 7 ? 'warn' : 'ok', t: PL[pl] + ' pagado', fin: fin, n: n };
    }
    if (tr) return { k: 'prueba', c: n <= 7 ? 'warn' : 'ok', t: 'En prueba', fin: x.trial_fin, n: faltan(x.trial_fin) };
    return { k: 'vencida', c: 'bad', t: pl === 'trial' ? 'Prueba vencida' : 'Plan vencido', fin: fin, n: n };
  }
  function cuando(s) {
    return !s.fin
      ? ''
      : s.n < 0 || s.k === 'vencida'
        ? 'Venció el ' + fe(s.fin)
        : s.n > 400
          ? 'Hasta ' + fe(s.fin)
          : 'Vence ' + nd(s.n) + ' · ' + fe(s.fin);
  }
  async function carga() {
    var r = await sb.rpc('admin_panel');
    if (r.error) throw r.error;
    A = r.data;
  }
  async function boot() {
    var s = (await sb.auth.getSession()).data.session;
    if (!s) return login();
    document.getElementById('out').hidden = false;
    if (await pide2()) return;
    var a = await sb.rpc('es_admin_global');
    if (!a.data) {
      M.innerHTML =
        '<div class="panel">' +
        (a.error
          ? 'No hay conexión con la base. Revisa tu internet y recarga la página.'
          : 'Esta cuenta no tiene permiso de administración.') +
        '</div>';
      return;
    }
    var al = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    boot.dos = al.data && al.data.currentLevel === 'aal2';
    try {
      await carga();
    } catch (e) {
      M.innerHTML = '<div class="panel er">No se pudieron leer las minas: ' + esc(e.message) + '</div>';
      return;
    }
    N.hidden = false;
    pinta();
  }
  function pinta() {
    N.firstElementChild.innerHTML = [
      ['minas', 'Minas'],
      ['pagos', 'Pagos'],
      ['opiniones', 'Opiniones'],
      ['historial', 'Historial']
    ]
      .map(function (x) {
        return '<button data-v="' + x[0] + '"' + (V === x[0] ? ' aria-current="page"' : '') + '>' + x[1] + '</button>';
      })
      .join('');
    M.innerHTML =
      (boot.dos
        ? ''
        : '<div class="panel row sp"><span><b>Protege este panel.</b> Con la verificación en dos pasos, nadie entra solo con tu contraseña.</span><button data-a="dos">Activar</button></div>') +
      { minas: vMinas, pagos: vPagos, opiniones: vOp, historial: vHist }[V]();
    if (V === 'minas') lista();
  }
  function vMinas() {
    var mes = iso().slice(0, 7),
      ok = A.pagos.filter(function (p) {
        return !p.anulado;
      }),
      e = A.minas.map(est),
      n = function (k) {
        return e.filter(function (s) {
          return s.k === k;
        }).length;
      },
      pv = e.filter(function (s) {
        return s.fin && s.n >= 0 && s.n <= 7 && s.k !== 'vencida';
      }).length;
    var f = [
      ['todas', 'Todas', A.minas.length - n('papelera')],
      ['vencer', 'Vencen en 7 días', pv],
      ['pagan', 'Pagan', n('pagan')],
      ['prueba', 'En prueba', n('prueba')],
      ['cortesia', 'Sin pago', n('cortesia')],
      ['vencida', 'Vencidas', n('vencida')],
      ['pausa', 'En pausa', n('pausa')],
      ['papelera', 'Papelera', n('papelera')]
    ];
    if (
      !f.some(function (x) {
        return x[0] === F && (x[2] || F === 'todas');
      })
    )
      F = 'todas';
    return (
      '<div class="nums"><div><small>Cobrado este mes</small><b>' +
      usd(
        ok
          .filter(function (p) {
            return p.fecha.slice(0, 7) === mes;
          })
          .reduce(function (s, p) {
            return s + +p.monto;
          }, 0)
      ) +
      '</b></div><div><small>Minas que pagan</small><b>' +
      n('pagan') +
      '</b></div><div><small>En prueba</small><b>' +
      n('prueba') +
      '</b></div><div><small>Vencen en 7 días</small><b>' +
      pv +
      '</b></div></div>' +
      '<div class="bus"><input type="search" id="q" aria-label="Buscar mina" placeholder="Buscar mina, persona o correo" value="' +
      esc(Q) +
      '"><div class="row fil">' +
      f
        .filter(function (x) {
          return x[2] || x[0] === 'todas';
        })
        .map(function (x) {
          return (
            '<button class="g" data-f="' +
            x[0] +
            '" aria-pressed="' +
            (F === x[0]) +
            '">' +
            x[1] +
            ' · ' +
            x[2] +
            '</button>'
          );
        })
        .join('') +
      '</div></div><div class="panel lst" id="lst"></div>'
    );
  }
  function lista() {
    var q = Q.toLowerCase().trim(),
      l = A.minas
        .map(function (x) {
          return { x: x, s: est(x) };
        })
        .filter(function (o) {
          var s = o.s;
          if (
            F === 'todas'
              ? s.k === 'papelera'
              : F === 'vencer'
                ? !(s.fin && s.n >= 0 && s.n <= 7 && s.k !== 'vencida')
                : s.k !== F
          )
            return false;
          return (
            !q ||
            [o.x.nombre, o.x.codigo, o.x.nota]
              .concat(
                o.x.gente.map(function (g) {
                  return g.nombre + ' ' + g.email;
                })
              )
              .join(' ')
              .toLowerCase()
              .includes(q)
          );
        });
    document.getElementById('lst').innerHTML =
      l
        .map(function (o) {
          var x = o.x,
            s = o.s,
            w =
              x.gente.filter(function (g) {
                return g.duena;
              })[0] ||
              x.gente[0] ||
              {};
          return (
            '<button class="mi" data-m="' +
            esc(x.id) +
            '"><span><b>' +
            esc(x.nombre) +
            '</b><span class="note">' +
            esc(w.nombre || '') +
            (w.email ? ' · ' + esc(w.email) : '') +
            '</span></span><span><span class="pill ' +
            s.c +
            '">' +
            esc(s.t) +
            '</span><span class="note">' +
            esc(cuando(s)) +
            '</span></span><span class="note">' +
            plur(x.gente.length, 'persona', 'personas') +
            ' · ' +
            plur(+x.docs, 'registro', 'registros') +
            '<br>' +
            (x.ultimo ? 'Último: ' + fe(x.ultimo) : 'Sin registros') +
            '</span><i>Abrir</i></button>'
          );
        })
        .join('') || '<p class="note" style="padding:18px">No hay minas con ese filtro.</p>';
  }
  function tablaP(l, con) {
    return l.length
      ? '<div class="tbl"><table><thead><tr><th>Fecha</th>' +
          (con ? '<th>Mina</th>' : '') +
          '<th class="n">Monto</th><th>Plan</th><th>Medio</th><th></th></tr></thead><tbody>' +
          l
            .map(function (p) {
              return (
                '<tr' +
                (p.anulado ? ' class="an"' : '') +
                '><td>' +
                fe(p.fecha) +
                '</td>' +
                (con ? '<td>' + esc(p.mina) + '</td>' : '') +
                '<td class="n">' +
                usd(p.monto) +
                '</td><td>' +
                PL[p.plan] +
                ' hasta ' +
                fe(p.hasta) +
                '</td><td>' +
                esc(MET[p.metodo] || p.metodo) +
                (p.ref ? '<div class="note">' + esc(p.ref) + '</div>' : '') +
                (p.nota ? '<div class="note">' + esc(p.nota) + '</div>' : '') +
                '</td><td>' +
                (p.anulado
                  ? '<span class="pill neu">Anulado</span>'
                  : '<button class="g" data-anula="' + +p.id + '">Anular</button>') +
                '</td></tr>'
              );
            })
            .join('') +
          '</tbody></table></div>'
      : '<p class="note">Aún no hay pagos registrados.</p>';
  }
  function vPagos() {
    var ok = A.pagos.filter(function (p) {
        return !p.anulado;
      }),
      m = {};
    ok.forEach(function (p) {
      var k = p.fecha.slice(0, 7);
      m[k] = (m[k] || 0) + +p.monto;
    });
    return (
      '<div class="panel"><div class="row sp" style="margin-bottom:12px"><div><h2>Pagos</h2><p class="note">Para registrar uno, abre la mina y toca «Registrar pago».</p></div>' +
      (A.pagos.length ? '<button class="g" data-a="csv">Descargar para Excel</button>' : '') +
      '</div>' +
      tablaP(A.pagos, true) +
      '</div>' +
      (ok.length
        ? '<div class="panel"><h3>Cobrado por mes</h3><table><tbody>' +
          Object.keys(m)
            .sort()
            .reverse()
            .map(function (k) {
              return (
                '<tr><td>' +
                new Date(k + '-15T12:00:00Z').toLocaleDateString('es-EC', {
                  month: 'long',
                  year: 'numeric',
                  timeZone: 'UTC'
                }) +
                '</td><td class="n">' +
                usd(m[k]) +
                '</td></tr>'
              );
            })
            .join('') +
          '</tbody></table></div>'
        : '')
    );
  }
  function vOp() {
    return (
      '<div class="panel"><h2>Opiniones</h2><ul class="li">' +
      (A.opiniones
        .map(function (f) {
          return (
            '<li>' +
            (f.nota ? '<b>' + +f.nota + ' de 5</b> · ' : '') +
            esc(f.texto || '') +
            '<div class="note">' +
            esc([f.mina, f.vista, fe(f.creado)].filter(Boolean).join(' · ')) +
            '</div></li>'
          );
        })
        .join('') || '<li class="note">Aún no hay opiniones.</li>') +
      '</ul></div>'
    );
  }
  function vHist() {
    return (
      '<div class="panel"><h2>Historial</h2><p class="note">Todo lo que se cambia desde este panel.</p><ul class="li">' +
      (A.historial
        .map(function (h) {
          return (
            '<li><b>' +
            esc(h.accion) +
            '</b> · ' +
            esc(h.mina || '') +
            (h.detalle ? '<div>' + esc(h.detalle) + '</div>' : '') +
            '<div class="note">' +
            esc(new Date(h.creado).toLocaleString('es-EC', { timeZone: TZ, dateStyle: 'medium', timeStyle: 'short' })) +
            '</div></li>'
          );
        })
        .join('') || '<li class="note">Aún no hay cambios.</li>') +
      '</ul></div>'
    );
  }
  /* ficha de la mina */
  function mina() {
    return A.minas.filter(function (x) {
      return x.id === sel;
    })[0];
  }
  function cab(t, sub, vuelve) {
    return (
      '<div class="dh"><div><h2 id="dt">' +
      esc(t) +
      '</h2>' +
      (sub || '') +
      '</div><button class="g" data-a="' +
      (vuelve ? 'ficha' : 'cierra') +
      '">' +
      (vuelve ? 'Volver' : 'Cerrar') +
      '</button></div>'
    );
  }
  function abre(h) {
    var t = toast.e;
    D.innerHTML = h;
    if (t && !t.hidden) D.appendChild(t);
    if (!D.open) D.showModal();
    D.scrollTop = 0;
  }
  function ficha() {
    var x = mina();
    if (!x) {
      D.close();
      return;
    }
    var s = est(x),
      b = function (a, t, c) {
        return '<button' + (c ? ' class="' + c + '"' : '') + ' data-a="' + a + '">' + t + '</button>';
      },
      dt = function (a, v) {
        return '<div><small>' + a + '</small>' + v + '</div>';
      };
    var ac = x.propia
      ? b('plazo', 'Cambiar fecha', 'g')
      : s.k === 'papelera'
        ? b('reactiva', 'Restaurar') + b('elimina', 'Eliminar para siempre', 'd')
        : s.k === 'pausa'
          ? b('reactiva', 'Reactivar') + b('pago', 'Registrar pago', 'g') + b('papelera', 'Enviar a la papelera', 'd')
          : b('pago', 'Registrar pago') +
            b('plazo', 'Ampliar plazo', 'g') +
            b('plan', 'Cambiar plan', 'g') +
            b('pausa', 'Pausar', 'g') +
            b('papelera', 'Enviar a la papelera', 'd');
    abre(
      cab(
        x.nombre,
        '<div class="row"><span class="pill ' +
          s.c +
          '">' +
          esc(s.t) +
          '</span><span class="note">' +
          esc(cuando(s)) +
          '</span></div>'
      ) +
        '<div class="db"><div class="row">' +
        ac +
        '</div>' +
        (x.propia
          ? '<p class="av">Es tu propia mina: no se puede pausar ni eliminar, para que no la pierdas por error.</p>'
          : s.k === 'papelera'
            ? '<p class="av">Nadie puede registrar en esta mina. Sus datos siguen guardados hasta que la elimines para siempre.</p>'
            : s.k === 'pausa'
              ? '<p class="av">Su gente puede ver los datos, pero no registrar.</p>'
              : '') +
        '<div class="dat">' +
        dt('Código para unirse', esc(x.codigo)) +
        dt('Creada', fe(x.creado)) +
        dt('Registros', +x.docs + ' (' + +x.regs7 + ' en 7 días)') +
        dt('Último registro', fe(x.ultimo)) +
        '</div>' +
        '<section><h3>Pagos</h3>' +
        tablaP(pagosDe(x.id)) +
        '</section><section><h3>Personas</h3><ul class="li">' +
        (x.gente
          .map(function (g) {
            return (
              '<li><b>' +
              esc(g.nombre || 'Sin nombre') +
              '</b> · ' +
              (g.duena
                ? 'titular'
                : esc({ admin: 'administra', colaborador: 'registra', lector: 'solo lee' }[g.rol] || g.rol)) +
              '<div class="note">' +
              esc(g.email || '') +
              ' · ' +
              (g.visto ? 'usó la app el ' + fe(g.visto) : 'sin uso registrado') +
              '</div></li>'
            );
          })
          .join('') || '<li class="note">No queda nadie en esta mina.</li>') +
        '</ul></section>' +
        '<form data-fo="nota"><section><h3>Nota privada</h3><textarea name="nota" maxlength="500" aria-label="Nota privada" placeholder="Solo la ves tú: acuerdos, a quién llamar, próximos pasos">' +
        esc(x.nota || '') +
        '</textarea><div><button class="g">Guardar nota</button></div></section></form></div>'
    );
  }
  function form(t, fo, cuerpo, boton, c) {
    abre(
      cab(t, '<p class="note">' + esc(mina().nombre) + '</p>', 1) +
        '<form class="db" data-fo="' +
        fo +
        '">' +
        cuerpo +
        '<div class="er" data-er hidden></div><div class="row"><button' +
        (c ? ' class="' + c + '"' : '') +
        '>' +
        boton +
        '</button><button type="button" class="g" data-a="ficha">Cancelar</button></div></form>'
    );
  }
  function opc(o, v) {
    return Object.keys(o)
      .map(function (k) {
        return '<option value="' + k + '"' + (k === v ? ' selected' : '') + '>' + esc(o[k]) + '</option>';
      })
      .join('');
  }
  function base(x) {
    var s = est(x);
    return s.fin && s.n > 0 && s.k !== 'vencida' ? iso(s.fin) : iso();
  }
  function atajos(x, l) {
    return (
      '<div class="row">' +
      l
        .map(function (o) {
          return '<button type="button" class="g" data-mas="' + mas(base(x), o[0]) + '">' + o[1] + '</button>';
        })
        .join('') +
      '</div>'
    );
  }
  var ACC = {
    pago: function (x) {
      var pl = x.plan === 'pro' || x.plan_previo === 'pro' ? 'pro' : 'basico';
      form(
        'Registrar pago',
        'pago',
        '<div class="fg"><label>Plan<select name="plan">' +
          opc({ basico: 'Básico · USD 29', pro: 'Pro · USD 99' }, pl) +
          '</select></label><label>Monto recibido (USD)<input name="monto" type="number" inputmode="decimal" min="0.01" max="100000" step="0.01" value="' +
          PR[pl] +
          '" required></label><label>Medio de pago<select name="metodo">' +
          opc(MET, 'paypal') +
          '</select></label><label>Fecha del pago<input name="fecha" type="date" value="' +
          iso() +
          '" max="' +
          iso() +
          '" required></label><label>Número de transacción (opcional)<input name="ref" maxlength="80" autocomplete="off"></label><label>Cubre hasta<input name="hasta" type="date" value="' +
          mas(base(x), 30) +
          '" required></label></div>' +
          atajos(x, [
            [30, '1 mes'],
            [90, '3 meses'],
            [180, '6 meses'],
            [365, '1 año']
          ]) +
          '<label>Nota (opcional)<input name="nota" maxlength="300"></label><p class="av">Confirma antes en PayPal, Hotmart o tu banco que el dinero llegó. Los días se suman a los que le quedan' +
          (x.plan === 'baja' ? ', y la mina se reactiva' : '') +
          '.</p>',
        'Guardar y activar'
      );
    },
    plazo: function (x) {
      form(
        x.propia ? 'Cambiar fecha' : 'Ampliar plazo',
        'plazo',
        '<p>' +
          esc(cuando(est(x))) +
          '</p>' +
          atajos(x, [
            [7, '+7 días'],
            [15, '+15 días'],
            [30, '+30 días'],
            [90, '+90 días']
          ]) +
          '<label>Nueva fecha final<input name="fin" type="date" value="' +
          mas(base(x), x.propia ? 0 : 15) +
          '" min="' +
          iso() +
          '" required></label><p class="av">' +
          (x.plan === 'trial'
            ? 'La prueba sigue gratis y con todo incluido hasta esa fecha.'
            : 'Mantiene el plan ' + PL[x.plan] + ' sin registrar un pago.') +
          ' También puedes elegir una fecha más cercana para acortarlo.</p>',
        'Guardar fecha'
      );
    },
    plan: function (x) {
      form(
        'Cambiar plan',
        'plan',
        '<div class="fg"><label>Plan<select name="plan">' +
          opc({ basico: 'Básico', pro: 'Pro' }, x.plan === 'pro' ? 'pro' : 'basico') +
          '</select></label><label>Hasta<input name="fin" type="date" value="' +
          mas(base(x), x.plan === 'trial' ? 30 : 0) +
          '" min="' +
          iso() +
          '" required></label></div><p class="av">Úsalo para dar un plan de cortesía o corregir un error. No cuenta como ingreso; si te pagaron, usa «Registrar pago».</p>',
        'Cambiar plan'
      );
    },
    pausa: function (x) {
      form(
        'Pausar la mina',
        'pausa',
        '<p>Su gente podrá ver los datos, pero no registrar nada nuevo. No se borra nada y puedes reactivarla cuando quieras.</p>',
        'Pausar'
      );
    },
    papelera: function (x) {
      form(
        'Enviar a la papelera',
        'papelera',
        '<p>La mina deja de aceptar registros y sale de tu lista. Sus ' +
          +x.docs +
          ' registros se conservan y puedes restaurarla.</p><p class="av">Para borrarla del todo, ábrela después desde el filtro «Papelera».</p>',
        'Enviar a la papelera',
        'd'
      );
    },
    reactiva: function (x) {
      var n = x.suspendida ? Math.floor((Date.now() - Date.parse(x.suspendida)) / DIA) : 0;
      form(
        x.suspension === 'papelera' ? 'Restaurar la mina' : 'Reactivar la mina',
        'reactiva',
        '<p>Vuelve al estado que tenía: ' +
          esc((PL[x.plan_previo] || 'Prueba').toLowerCase()) +
          '.</p>' +
          (n
            ? '<label>Días que estuvo detenida<select name="dev"><option value="1">Devolverle esos ' +
              plur(n, 'día', 'días') +
              '</option><option value="0">No devolverlos</option></select></label>'
            : ''),
        x.suspension === 'papelera' ? 'Restaurar' : 'Reactivar'
      );
    },
    elimina: function (x) {
      form(
        'Eliminar para siempre',
        'elimina',
        '<p class="er">Se borran ' +
          plur(+x.docs, 'registro', 'registros') +
          ' y el acceso de ' +
          plur(x.gente.length, 'persona', 'personas') +
          '. No se puede deshacer.</p><p>Se conservan los pagos en tu historial. Las cuentas de las personas siguen existiendo, sin mina.</p><label>Para confirmar, escribe el nombre de la mina: ' +
          esc(x.nombre) +
          '<input name="nombre" autocomplete="off" autocapitalize="off" required></label>',
        'Eliminar para siempre',
        'd'
      );
    }
  };
  var ENV = {
    pago: function (x, f) {
      return [
        'admin_pago',
        {
          p_mina: x.id,
          p_plan: f.plan,
          p_monto: +f.monto,
          p_metodo: f.metodo,
          p_ref: f.ref,
          p_fecha: f.fecha,
          p_hasta: f.hasta,
          p_nota: f.nota
        },
        'Pago registrado. La mina ya está activa.'
      ];
    },
    plazo: function (x, f) {
      return ['admin_plazo', { p_mina: x.id, p_fin: f.fin }, 'Nueva fecha: ' + fe(f.fin)];
    },
    plan: function (x, f) {
      return [
        'admin_plan',
        { p_mina: x.id, p_plan: f.plan, p_fin: f.fin },
        'Plan ' + PL[f.plan] + ' hasta el ' + fe(f.fin)
      ];
    },
    pausa: function (x) {
      return ['admin_suspender', { p_mina: x.id, p_tipo: 'pausa' }, 'Mina en pausa'];
    },
    papelera: function (x) {
      return ['admin_suspender', { p_mina: x.id, p_tipo: 'papelera' }, 'Mina en la papelera'];
    },
    reactiva: function (x, f) {
      return ['admin_reactivar', { p_mina: x.id, p_devolver: f.dev !== '0' }, 'Mina activa otra vez'];
    },
    elimina: function (x, f) {
      return ['admin_eliminar', { p_mina: x.id, p_nombre: f.nombre }, 'Mina eliminada'];
    },
    nota: function (x, f) {
      return ['admin_nota', { p_mina: x.id, p_nota: f.nota }, 'Nota guardada'];
    },
    anula: function (x, f, el) {
      return ['admin_anular_pago', { p_pago: +el.dataset.id }, 'Pago anulado'];
    }
  };
  async function envia(el) {
    var c = ENV[el.dataset.fo](mina(), Object.fromEntries(new FormData(el)), el),
      b = el.querySelector('button:not([type=button])'),
      er = el.querySelector('[data-er]');
    b.disabled = true;
    if (er) er.hidden = true;
    var r = await sb.rpc(c[0], c[1]);
    if (r.error) {
      b.disabled = false;
      var t = /check constraint/.test(r.error.message)
        ? 'Revisa el monto y los datos: hay un valor fuera de lo permitido.'
        : /fetch/i.test(r.error.message)
          ? 'No hay conexión. No se guardó nada.'
          : r.error.message;
      if (er) {
        er.textContent = t;
        er.hidden = false;
      } else toast(t);
      return;
    }
    var m = c[2];
    if (c[0] === 'admin_anular_pago')
      m = r.data
        ? 'Pago anulado. La mina volvió al plan que tenía antes.'
        : 'Pago anulado. El plan no cambió: revísalo en la mina.';
    try {
      await carga();
    } catch (e) {
      toast('Se guardó, pero no pude actualizar la lista. Recarga la página.');
      D.close();
      return;
    }
    pinta();
    toast(m);
    if (mina()) ficha();
    else D.close();
  }
  function anula(id) {
    var p = A.pagos.filter(function (q) {
      return q.id === id;
    })[0];
    if (!p) return;
    if (!D.open) sel = null;
    abre(
      cab('Anular pago', '<p class="note">' + esc(p.mina) + '</p>', !!sel) +
        '<form class="db" data-fo="anula" data-id="' +
        +p.id +
        '"><p>' +
        usd(p.monto) +
        ' del ' +
        fe(p.fecha) +
        ', ' +
        esc(MET[p.metodo] || '') +
        '.</p><p class="av">Deja de contar como ingreso y la mina vuelve al plan que tenía antes, si nada lo cambió después. Esto no devuelve el dinero: el reembolso se hace en PayPal, Hotmart o tu banco.</p><div class="er" data-er hidden></div><div><button class="d">Anular pago</button></div></form>'
    );
  }
  function csv() {
    var c = function (v) {
        v = String(v == null ? '' : v);
        if (/^[=+\-@\t\r]/.test(v)) v = "'" + v;
        return '"' + v.replace(/"/g, '""') + '"';
      },
      t =
        '\ufeff' +
        [['Fecha', 'Mina', 'Monto USD', 'Plan', 'Cubre hasta', 'Medio', 'Transacción', 'Nota', 'Estado']]
          .concat(
            A.pagos.map(function (p) {
              return [
                p.fecha,
                p.mina,
                p.monto,
                PL[p.plan],
                p.hasta,
                MET[p.metodo],
                p.ref,
                p.nota,
                p.anulado ? 'Anulado' : 'Válido'
              ];
            })
          )
          .map(function (r) {
            return r.map(c).join(';');
          })
          .join('\r\n'),
      a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv' }));
    a.download = 'structiar-pagos-' + iso() + '.csv';
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
    }, 5000);
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var d = b.dataset;
    if (d.v) {
      V = d.v;
      pinta();
    } else if (d.f) {
      F = d.f;
      pinta();
    } else if (d.m) {
      sel = d.m;
      ficha();
    } else if (d.anula) anula(+d.anula);
    else if (d.mas) {
      var i = D.querySelector('[name=hasta],[name=fin]');
      i.value = d.mas;
    } else if (d.a === 'dos') activa2();
    else if (d.a === 'csv') csv();
    else if (d.a === 'cierra') D.close();
    else if (d.a === 'ficha') ficha();
    else if (ACC[d.a]) ACC[d.a](mina());
  });
  document.addEventListener('input', function (e) {
    if (e.target.id === 'q') {
      Q = e.target.value;
      lista();
    }
  });
  D.addEventListener('close', function () {
    if (toast.e) document.body.appendChild(toast.e);
  });
  D.addEventListener('change', function (e) {
    if (e.target.name === 'plan') {
      var m = D.querySelector('[name=monto]');
      if (m) m.value = PR[e.target.value];
    }
  });
  D.addEventListener('submit', function (e) {
    e.preventDefault();
    if (ENV[e.target.dataset.fo]) envia(e.target);
  });
  document.getElementById('out').onclick = async function () {
    await sb.auth.signOut();
    location.reload();
  };
  boot();
})();
