(function () {
  'use strict';
  var S = window.STRUCTIAR_CFG || {};
  var BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  function $(s) {
    return document.querySelector(s);
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var sb = null;
  try {
    sb = window.supabase.createClient(S.url, S.key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
  } catch (e) {}
  function cget(k) {
    try {
      return JSON.parse(localStorage.getItem(k));
    } catch (e) {
      return null;
    }
  }
  function cset(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {}
  }
  /* al salir de la cuenta no quedan datos de la mina en el equipo (celulares y tabletas compartidos) */
  function limpiaEquipo() {
    try {
      Object.keys(localStorage).forEach(function (k) {
        if (/^sm-(c|ctx|out|no)-/.test(k)) localStorage.removeItem(k);
      });
    } catch (e) {}
  }
  function isNet(e) {
    return (
      !navigator.onLine ||
      (!(e && e.code) && /Failed to fetch|NetworkError|Load failed|network/i.test((e && e.message) || ''))
    );
  }
  var REF = '';
  try {
    REF = new URL(S.url).hostname.split('.')[0];
  } catch (e) {}
  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    var h = document.getElementById('instHint');
    if (h) h.innerHTML = instHTML();
    if (window.__structiarTeam) window.__structiarTeam();
  });
  function standalone() {
    return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
  }
  function instHTML() {
    if (standalone()) return '';
    if (deferred) return '<button class="lnk" type="button" data-a="install">Instalar la app en este equipo</button>';
    if (/iphone|ipad|ipod/i.test(navigator.userAgent))
      return 'Para instalarla en iPhone: abre en Safari, toca Compartir y luego "Añadir a pantalla de inicio".';
    return '';
  }
  if ('serviceWorker' in navigator)
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  var resolveCtx,
    ctxP = new Promise(function (r) {
      resolveCtx = r;
    });
  var DL = {
    save: function (o) {
      return new Promise(function (res, rej) {
        try {
          var b = o.data instanceof Blob ? o.data : new Blob([o.data]);
          var u = URL.createObjectURL(b),
            a = document.createElement('a');
          a.href = u;
          a.download = String(o.filename || 'archivo').replace(/[\\/:*?"<>|]+/g, '-');
          document.body.appendChild(a);
          a.click();
          setTimeout(function () {
            URL.revokeObjectURL(u);
            a.remove();
          }, 2000);
          res();
        } catch (e) {
          rej({ code: 'error' });
        }
      });
    }
  };
  window.claude = {
    use: function (n) {
      if (n === 'db')
        return ctxP.then(function (c) {
          return c.db;
        });
      if (n === 'user')
        return ctxP.then(function (c) {
          return c.user;
        });
      if (n === 'downloads') return Promise.resolve(DL);
      return Promise.resolve(null);
    }
  };
  document.documentElement.classList.add('hosted');
  document.addEventListener('DOMContentLoaded', function () {
    document.body.classList.add('hosted');
  });

  /* ---------- estado de sesión y mina ---------- */
  var uid = null,
    email = '',
    rol = null,
    mina = null,
    members = [],
    authMode = /[?&]alta=1/.test(location.search) ? 'signup' : 'login',
    authMsg = null;
  function show(on) {
    $('#auth').hidden = !on;
  }
  function card(h) {
    $('#authCard').innerHTML = h;
  }
  function errMsg(e) {
    var m = (e && (e.message || e.error_description)) || 'Ocurrió un error';
    if (/Invalid login/i.test(m)) return 'Correo o contraseña incorrectos.';
    if (/already registered/i.test(m)) return 'Ese correo ya tiene cuenta. Ingresa con tu contraseña.';
    if (/Email not confirmed/i.test(m)) return 'Confirma tu correo: te enviamos un enlace.';
    if (/Password should be/i.test(m))
      return 'La contraseña es muy corta o muy simple: usa al menos 10 caracteres, con letras y números.';
    if (/known to be weak|pwned|leaked/i.test(m))
      return 'Esa contraseña es muy conocida y fácil de adivinar. Elige otra.';
    if (/should be different/i.test(m)) return 'La contraseña nueva debe ser distinta de la anterior.';
    if (/rate limit/i.test(m)) return 'Demasiados intentos. Espera unos minutos.';
    if (/Failed to fetch|NetworkError/i.test(m)) return 'Sin conexión. Revisa tu señal e intenta de nuevo.';
    return m;
  }
  function renderAuth() {
    var msg = authMsg ? '<div class="msg' + (authMsg.err ? ' err' : '') + '">' + esc(authMsg.t) + '</div>' : '';
    if (authMode === 'reset') {
      card(
        '<h2>Recuperar contraseña</h2><p class="lead">Te enviamos un enlace para crear una nueva.</p><form data-f="reset">' +
          msg +
          '<label class="f">Correo<input type="email" id="aEmail" required autocomplete="email"></label><button class="btn" type="submit">Enviar enlace</button><button class="lnk" type="button" data-a="login">Volver a ingresar</button></form>'
      );
      return;
    }
    if (authMode === 'newpass') {
      card(
        '<h2>Nueva contraseña</h2><form data-f="newpass">' +
          msg +
          '<label class="f">Contraseña nueva (mínimo 10 caracteres)<input type="password" id="aPass" minlength="10" required autocomplete="new-password"></label><button class="btn" type="submit">Guardar</button></form>'
      );
      return;
    }
    var su = authMode === 'signup';
    card(
      '<div class="tabs2"><button type="button" data-a="login" class="' +
        (su ? '' : 'on') +
        '">Ingresar</button><button type="button" data-a="signup" class="' +
        (su ? 'on' : '') +
        '">Crear cuenta</button></div>' +
        '<form data-f="' +
        (su ? 'signup' : 'login') +
        '">' +
        msg +
        (su
          ? '<label class="f">Tu nombre<input id="aName" required maxlength="80" autocomplete="name" placeholder="Ej.: Juan Pérez"></label>'
          : '') +
        '<label class="f">Correo<input type="email" id="aEmail" required autocomplete="email"></label><label class="f">Contraseña' +
        (su ? ' (mínimo 10 caracteres)' : '') +
        '<input type="password" id="aPass"' +
        (su ? ' minlength="10"' : '') +
        ' required autocomplete="' +
        (su ? 'new-password' : 'current-password') +
        '"></label>' +
        '<button class="btn" type="submit">' +
        (su ? 'Crear cuenta y empezar la prueba' : 'Ingresar') +
        '</button>' +
        (su ? '' : '<button class="lnk" type="button" data-a="reset">Olvidé mi contraseña</button>') +
        '</form>' +
        (su ? '' : '<button class="lnk" type="button" data-a="demo">Ver una mina de ejemplo sin cuenta</button>') +
        '<p class="fine">' +
        (su
          ? 'Prueba gratis sin tarjeta: las primeras 10 minas tienen 30 días con todo, Pro incluido. Tus datos son privados de tu mina.'
          : '¿Te invitaron? Ingresa o crea tu cuenta y luego escribe el código de tu mina.') +
        '</p><p class="fine" id="instHint">' +
        instHTML() +
        '</p>'
    );
  }
  function renderSetup() {
    var msg = authMsg ? '<div class="msg' + (authMsg.err ? ' err' : '') + '">' + esc(authMsg.t) + '</div>' : '';
    card(
      '<h2>Tu mina</h2><p class="lead">Crea el espacio de tu mina o únete al de tu equipo.</p>' +
        msg +
        '<form data-f="crear"><label class="f">Nombre de la mina o labor<input id="aMina" required maxlength="80" placeholder="Ej.: Mina San José · Nivel 3"></label><button class="btn" type="submit">Crear mi mina y empezar la prueba</button></form>' +
        '<div style="text-align:center;color:var(--mute);font-size:13px;margin:14px 0">o</div>' +
        '<form data-f="unir"><label class="f">Código que te dio tu jefe<input id="aCode" required maxlength="12" placeholder="ABCD-1234" style="text-transform:uppercase"></label><button class="btn ghost" type="submit">Unirme a la mina</button></form>' +
        '<p class="fine"><button class="lnk" type="button" data-a="logout">Salir (' +
        esc(email) +
        ')</button></p>'
    );
  }
  /* si el administrador cambia el rol de esta persona, la app lo aplica sin esperar a que recargue */
  var rolChk = 0;
  function watchRol() {
    if (rolChk) return;
    rolChk = setInterval(chkRol, 60000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) chkRol();
    });
  }
  async function chkRol() {
    if (!mina || !uid || !navigator.onLine) return;
    try {
      var r = await sb.from('miembros').select('rol').eq('user_id', uid).eq('mina_id', mina.id).maybeSingle();
      if (r.error) return;
      var nr = r.data ? r.data.rol : null;
      if (nr !== rol) {
        toastX(
          nr
            ? 'Tu rol en la mina cambió a ' +
                ({ admin: 'Administrador', colaborador: 'Colaborador', lector: 'Lector' }[nr] || nr) +
                '. Actualizando…'
            : 'Ya no tienes acceso a esta mina.'
        );
        setTimeout(function () {
          location.reload();
        }, 1800);
      }
    } catch (e) {}
  }
  async function loadMina() {
    var r = await sb
      .from('miembros')
      .select('rol,nombre,mina_id,minas(id,nombre,owner,creado,trial_fin,pro_fin,plan,plan_fin)')
      .eq('user_id', uid)
      .limit(1);
    if (r.error) throw r.error;
    var m = r.data && r.data[0];
    if (!m) {
      mina = null;
      rol = null;
      return false;
    }
    mina = m.minas;
    rol = m.rol;
    watchRol();
    if (rol === 'admin') {
      try {
        var cq = await sb.rpc('ver_codigo', { p_mina: mina.id });
        if (!cq.error && cq.data) mina.codigo = cq.data;
      } catch (e) {}
    }
    window.__mina = mina;
    window.__rol = rol;
    await loadMembers();
    return true;
  }
  async function loadMembers() {
    var r = await sb.from('miembros').select('user_id,rol,nombre,email,unido').eq('mina_id', mina.id).order('unido');
    members = r.data || [];
  }
  async function afterAuth() {
    var ok = false;
    try {
      ok = await loadMina();
      if (ok) cset('sm-ctx-' + uid, { mina: mina, rol: rol, members: members });
    } catch (e) {
      var c = isNet(e) ? cget('sm-ctx-' + uid) : null;
      if (c && c.mina) {
        mina = c.mina;
        rol = c.rol;
        members = c.members || [];
        window.__mina = mina;
        window.__rol = rol;
        ok = true;
      } else {
        card(
          '<div class="msg err">' +
            esc(
              isNet(e)
                ? 'Sin conexión. La primera vez necesitas señal para entrar; después la app abre sin señal.'
                : errMsg(e)
            ) +
            '</div><p class="fine"><button class="lnk" type="button" data-a="retry">Reintentar</button> · <button class="lnk" type="button" data-a="refresh">Actualizar la app</button></p>'
        );
        show(true);
        return;
      }
    }
    if (!ok) {
      authMsg = null;
      renderSetup();
      show(true);
      return;
    }
    show(false);
    startCtx();
  }
  var started = false;
  function startCtx() {
    if (started) return;
    started = true;
    var meName =
      (
        members.filter(function (x) {
          return x.user_id === uid;
        })[0] || {}
      ).nombre || email.split('@')[0];
    var user = {
      id: async function () {
        return uid;
      },
      canEdit: async function () {
        return rol === 'admin';
      },
      can: async function (n) {
        return n === 'data.write' ? rol !== 'lector' : null;
      },
      isOwner: function () {
        return mina.owner === uid;
      },
      me: async function () {
        return { id: uid, name: meName, avatarUrl: BLANK };
      },
      profiles: async function (ids) {
        var o = {};
        (Array.isArray(ids) ? ids : [ids]).forEach(function (i) {
          var m = members.filter(function (x) {
            return x.user_id === i;
          })[0];
          o[i] = { id: i, name: m ? m.nombre || (m.email || '').split('@')[0] : '', avatarUrl: BLANK, isMe: i === uid };
        });
        return o;
      }
    };
    resolveCtx({ db: mkDb(mina.id), user: user });
    sb.channel('lic-' + mina.id)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'minas', filter: 'id=eq.' + mina.id },
        function (p) {
          if (p.new && p.new.id) {
            var nw = Object.assign({}, p.new);
            delete nw.codigo;
            delete nw.nota;
            mina = Object.assign({}, mina, nw);
            window.__mina = mina;
            window.dispatchEvent(new Event('structiar-lic'));
          }
        }
      )
      .subscribe();
    setInterval(function () {
      window.dispatchEvent(new Event('structiar-lic'));
    }, 60000);
    addFootLogout();
  }
  function addFootLogout() {
    var f = document.querySelector('aside.side .foot');
    if (f && !f.querySelector('[data-a=logout]')) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'fbk';
      b.dataset.a = 'logout';
      b.textContent = 'Salir';
      f.appendChild(b);
    }
  }

  /* ---------- adaptador de base de datos ---------- */
  function mkErr(e) {
    var c = e && e.code;
    return {
      code:
        c === '42501' || /row-level security|permission denied/i.test((e && e.message) || '')
          ? 'invalid_argument'
          : c === 'P0001' && /llena/.test(e.message)
            ? 'quota_exceeded'
            : 'unavailable',
      message: e && e.message
    };
  }
  function mkDb(mid) {
    var subs = [];
    function snapDocs(s) {
      return {
        docs: Object.keys(s.map).map(function (k) {
          var d = s.map[k];
          return {
            id: k,
            data: function () {
              return d;
            },
            exists: true
          };
        }),
        size: Object.keys(s.map).length,
        empty: !Object.keys(s.map).length,
        metadata: { fromCache: false, hasPendingWrites: false }
      };
    }
    function pass(s, row) {
      return !s.since || String((row.data && row.data.fecha) || '').slice(0, 10) >= s.since;
    }
    var CK = 'sm-c-' + mid + '-',
      OK = 'sm-out-' + mid,
      NK = 'sm-no-' + mid,
      no = cget(NK) || [],
      reint = false,
      out = cget(OK) || [],
      warned = false,
      flushing = false;
    async function fetchColl(s) {
      var all = {},
        from = 0;
      try {
        for (;;) {
          var q = sb.from('docs').select('id,data').eq('mina_id', mid).eq('coll', s.coll);
          if (s.since) q = q.gte('fecha', s.since);
          var r = await q.order('id').range(from, from + 999);
          if (r.error) throw r.error;
          r.data.forEach(function (x) {
            all[x.id] = x.data;
          });
          if (r.data.length < 1000) break;
          from += 1000;
        }
      } catch (e) {
        if (!isNet(e)) throw e;
        var c = cget(CK + s.coll) || {};
        all = {};
        Object.keys(c).forEach(function (k) {
          if (pass(s, { data: c[k] })) all[k] = c[k];
        });
        s.map = all;
        var sn = snapDocs(s);
        sn.metadata.fromCache = true;
        s.next(sn);
        return;
      }
      out.forEach(function (x) {
        if (x.coll !== s.coll) return;
        if (x.op === 'del') delete all[x.id];
        else all[x.id] = x.data;
      });
      s.map = all;
      cset(CK + s.coll, all);
      s.next(snapDocs(s));
    }
    async function fetchDoc(s) {
      var r;
      try {
        r = await sb.from('docs').select('data').eq('mina_id', mid).eq('coll', s.coll).eq('id', s.id).maybeSingle();
        if (r.error) throw r.error;
      } catch (e) {
        if (!isNet(e)) throw e;
        s.val = cget(CK + s.coll + '/' + s.id);
        var sn = docSnap(s);
        sn.metadata.fromCache = true;
        s.next(sn);
        return;
      }
      s.val = r.data ? r.data.data : null;
      cset(CK + s.coll + '/' + s.id, s.val);
      s.next(docSnap(s));
    }
    function docSnap(s) {
      return {
        id: s.id,
        exists: s.val != null,
        data: function () {
          return s.val;
        },
        metadata: { fromCache: false, hasPendingWrites: false }
      };
    }
    function localApply(op, t, data) {
      subs.forEach(function (s) {
        if (s.coll !== t.coll) return;
        if (s.id) {
          if (s.id === t.id) {
            s.val = op === 'del' ? null : data;
            cset(CK + s.coll + '/' + s.id, s.val);
          }
        } else {
          if (op === 'del') delete s.map[t.id];
          else s.map[t.id] = data;
          cset(CK + s.coll, s.map);
        }
      });
    }
    function queue(op, t, data) {
      out = out.filter(function (x) {
        return !(x.coll === t.coll && x.id === t.id);
      });
      out.push({ op: op, coll: t.coll, id: t.id, data: data, ts: Date.now() });
      cset(OK, out);
      localApply(op, t, data);
      pendEv();
      if (!warned) {
        warned = true;
        toastX('Sin señal: se guarda en este equipo y se envía al volver la conexión.');
      }
    }
    function send(x) {
      return x.op === 'del'
        ? sb.from('docs').delete().eq('mina_id', mid).eq('coll', x.coll).eq('id', x.id)
        : sb.from('docs').upsert({ mina_id: mid, coll: x.coll, id: x.id, data: x.data });
    }
    async function flush() {
      if (flushing || !out.length) return;
      flushing = true;
      var sent = 0,
        lost = 0;
      while (out.length) {
        var r;
        try {
          r = await send(out[0]);
        } catch (e) {
          r = { error: e };
        }
        if (r.error && isNet(r.error)) break;
        if (r.error) {
          guardaNo(out[0], motivo(r.error));
          lost++;
        } else sent++;
        out.shift();
        cset(OK, out);
      }
      flushing = false;
      pendEv();
      if (sent || lost) {
        toastX(
          sent +
            (sent === 1 ? ' registro enviado' : ' registros enviados') +
            (lost
              ? ' · ' + lost + (lost === 1 ? ' no aceptado, sigue' : ' no aceptados, siguen') + ' en este equipo'
              : '')
        );
        subs.forEach(refetch);
      }
      if (!out.length) warned = false;
    }
    /* lo que la base no acepta (plan vencido, permiso retirado…) se conserva en el equipo hasta reintentar, descargar o descartar */
    function guardaNo(x, m) {
      no = no.filter(function (k) {
        return !(k.coll === x.coll && k.id === x.id);
      });
      no.push(Object.assign({}, x, { ts: x.ts || Date.now(), m: String(m || '').slice(0, 200) }));
      cset(NK, no);
      pintaNo();
    }
    function motivo(e) {
      return (e && e.code === '42501') || /row-level security|permission denied/i.test((e && e.message) || '')
        ? 'el plan de la mina venció o cambió tu permiso para guardar.'
        : errMsg(e);
    }
    var TIPO = {
      disparos: 'disparo',
      controles: 'control',
      paradas: 'parada',
      tareas: 'tarea',
      turnos: 'turno',
      frentes: 'frente',
      equipos: 'equipo',
      config: 'ajuste'
    };
    function pintaNo() {
      var nb = document.getElementById('netBar'),
        b = document.getElementById('noBar');
      if (!nb) return;
      if (!b) {
        b = document.createElement('div');
        b.id = 'noBar';
        b.className = 'netbar';
        b.setAttribute('role', 'status');
        b.style.flexWrap = 'wrap';
        nb.insertAdjacentElement('afterend', b);
      }
      b.hidden = !no.length;
      if (!no.length) {
        b.innerHTML = '';
        return;
      }
      var c = {},
        n = no.length;
      no.forEach(function (x) {
        var t = TIPO[x.coll] || 'otro';
        c[t] = (c[t] || 0) + 1;
      });
      b.innerHTML =
        '<span style="flex:1 1 260px"><b>' +
        (n === 1 ? '1 registro no fue aceptado' : n + ' registros no fueron aceptados') +
        ' por la base.</b> ' +
        (n === 1 ? 'Sigue guardado' : 'Siguen guardados') +
        ' en este equipo (' +
        Object.keys(c)
          .map(function (t) {
            return t + ': ' + c[t];
          })
          .join(', ') +
        '). Motivo: ' +
        esc(no[n - 1].m || 'desconocido') +
        '</span><button class="btn sm" type="button" data-a="noRe"' +
        (reint ? ' disabled' : '') +
        '>' +
        (reint ? 'Enviando…' : 'Reintentar') +
        '</button><button class="btn ghost sm" type="button" data-a="noDl">Descargar copia</button><button class="btn ghost sm" type="button" data-a="noX">Descartar</button>';
    }
    /* al reintentar no se pisa una versión más nueva hecha por otra persona */
    async function reintenta() {
      if (reint || !no.length) return;
      if (!navigator.onLine) {
        toastX('Sin señal: inténtalo cuando vuelva la conexión.');
        return;
      }
      reint = true;
      pintaNo();
      var L = no.slice(),
        ok = 0;
      try {
        for (var i = 0; i < L.length; i++) {
          var x = L[i],
            r;
          try {
            r = await sb
              .from('docs')
              .select('updated_at')
              .eq('mina_id', mid)
              .eq('coll', x.coll)
              .eq('id', x.id)
              .maybeSingle();
            if (!r.error) {
              if (r.data && Date.parse(r.data.updated_at) > x.ts)
                r = {
                  error: {
                    code: 'nuevo',
                    message: 'Hay una versión más nueva de este registro en la base. Descarga la copia y compárala.'
                  }
                };
              else r = await send(x);
            }
          } catch (e) {
            r = { error: e };
          }
          if (r.error && isNet(r.error)) break;
          if (r.error) guardaNo(x, motivo(r.error));
          else {
            ok++;
            no = no.filter(function (k) {
              return k !== x;
            });
            cset(NK, no);
          }
        }
      } finally {
        reint = false;
        pintaNo();
      }
      if (ok) subs.forEach(refetch);
      toastX(
        ok
          ? ok +
              (ok === 1 ? ' registro enviado' : ' registros enviados') +
              (no.length ? ' · ' + no.length + ' sin aceptar' : '')
          : 'La base sigue sin aceptarlos. No se perdió nada.'
      );
    }
    function bajaNo() {
      function q(v) {
        v = String(v == null ? '' : v);
        if (/^[=+\-@\t\r]/.test(v)) v = "'" + v;
        return '"' + v.replace(/"/g, '""') + '"';
      }
      var f = [['Tipo', 'Id', 'Registrado', 'Fecha del registro', 'Motivo', 'Datos']].concat(
          no.map(function (x) {
            return [
              (TIPO[x.coll] || x.coll) + (x.op === 'del' ? ' (borrar)' : ''),
              x.id,
              new Date(x.ts).toLocaleString('es'),
              (x.data && x.data.fecha) || '',
              x.m,
              JSON.stringify(x.data || {})
            ];
          })
        ),
        a = document.createElement('a');
      a.href = URL.createObjectURL(
        new Blob(
          [
            '\ufeff' +
              f
                .map(function (k) {
                  return k.map(q).join(';');
                })
                .join('\n')
          ],
          { type: 'text/csv' }
        )
      );
      a.download = 'registros-sin-aceptar-' + new Date().toISOString().slice(0, 10) + '.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () {
        URL.revokeObjectURL(a.href);
      }, 4000);
    }
    window.__structiarNo = {
      n: function () {
        return no.length;
      },
      reintenta: reintenta,
      baja: bajaNo,
      quita: function () {
        if (
          !no.length ||
          !confirm(
            'Se borrará' +
              (no.length === 1 ? ' 1 registro que' : 'n ' + no.length + ' registros que') +
              ' la base no aceptó. No se puede deshacer. ¿Continuar?'
          )
        )
          return;
        no = [];
        cset(NK, no);
        pintaNo();
      }
    };
    pintaNo();
    function pendEv() {
      try {
        window.dispatchEvent(new Event('structiar-pend'));
      } catch (e) {}
    }
    window.__structiarPend = function () {
      return out.length;
    };
    window.__structiarSending = function () {
      return flushing;
    };
    setInterval(flush, 30000);
    function refetch(s) {
      (s.id ? fetchDoc(s) : fetchColl(s)).catch(function (e) {
        s.err && s.err(mkErr(e));
      });
    }
    var ch = sb
      .channel('docs-' + mid)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'docs', filter: 'mina_id=eq.' + mid },
        function (p) {
          var row = p.eventType === 'DELETE' ? p.old : p.new;
          if (!row || !row.coll) return;
          subs.forEach(function (s) {
            if (s.coll !== row.coll) return;
            if (s.id) {
              if (s.id !== row.id) return;
              s.val = p.eventType === 'DELETE' ? null : row.data;
              s.next(docSnap(s));
              return;
            }
            if (p.eventType === 'DELETE' || !pass(s, row)) delete s.map[row.id];
            else s.map[row.id] = row.data;
            s.next(snapDocs(s));
          });
        }
      );
    var wasDown = false;
    ch.subscribe(function (st) {
      if (st === 'SUBSCRIBED') {
        flush();
        if (wasDown) subs.forEach(refetch);
        wasDown = false;
      } else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') wasDown = true;
    });
    window.addEventListener('online', function () {
      if (out.length) flush();
      else subs.forEach(refetch);
    });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && wasDown) subs.forEach(refetch);
    });
    function split(path) {
      var p = String(path).split('/');
      return { coll: p[0], id: p[1] };
    }
    function docRef(path) {
      var t = split(path);
      return {
        set: function (data) {
          if (out.length || !navigator.onLine) {
            queue('set', t, data);
            flush();
            return Promise.resolve();
          }
          return send({ op: 'set', coll: t.coll, id: t.id, data: data }).then(
            function (r) {
              if (r.error) {
                if (isNet(r.error)) {
                  queue('set', t, data);
                  return;
                }
                throw mkErr(r.error);
              }
              localApply('set', t, data);
            },
            function (e) {
              queue('set', t, data);
            }
          );
        },
        merge: function (ch, dels, full) {
          if (out.length || !navigator.onLine) {
            queue('set', t, full);
            flush();
            return Promise.resolve();
          }
          return sb
            .rpc('docs_fusionar', {
              p_mina: mid,
              p_coll: t.coll,
              p_id: t.id,
              p_ch: ch,
              p_del: dels || [],
              p_full: full
            })
            .then(
              function (r) {
                if (r.error) {
                  if (isNet(r.error)) {
                    queue('set', t, full);
                    return;
                  }
                  throw mkErr(r.error);
                }
                if (r.data && typeof r.data === 'object') localApply('set', t, r.data);
              },
              function (e) {
                if (e && e.code && !isNet(e)) throw mkErr(e);
                queue('set', t, full);
              }
            );
        },
        update: function (data) {
          return this.get().then(function (s) {
            return docRef(path).set(Object.assign({}, s.data() || {}, data));
          });
        },
        delete: function () {
          if (out.length || !navigator.onLine) {
            queue('del', t);
            flush();
            return Promise.resolve();
          }
          return send({ op: 'del', coll: t.coll, id: t.id }).then(
            function (r) {
              if (r.error) {
                if (isNet(r.error)) {
                  queue('del', t);
                  return;
                }
                throw mkErr(r.error);
              }
              localApply('del', t);
            },
            function (e) {
              queue('del', t);
            }
          );
        },
        get: function () {
          var s = { coll: t.coll, id: t.id, next: function () {} };
          return fetchDoc(s).then(
            function () {
              return docSnap(s);
            },
            function (e) {
              throw mkErr(e);
            }
          );
        },
        onSnapshot: function (next, err) {
          var s = { coll: t.coll, id: t.id, next: next, err: err };
          subs.push(s);
          refetch(s);
          return function () {
            subs = subs.filter(function (x) {
              return x !== s;
            });
          };
        }
      };
    }
    function coll(c, since) {
      var q = {
        where: function (f, op, v) {
          return f === 'fecha' && (op === '>=' || op === 'gte') ? coll(c, v) : q;
        },
        orderBy: function () {
          return q;
        },
        limit: function () {
          return q;
        },
        doc: function (id) {
          return docRef(c + '/' + id);
        },
        onSnapshot: function (next, err) {
          var s = { coll: c, since: since, next: next, err: err, map: {} };
          subs.push(s);
          refetch(s);
          return function () {
            subs = subs.filter(function (x) {
              return x !== s;
            });
          };
        }
      };
      return q;
    }
    return {
      doc: docRef,
      collection: function (c) {
        return coll(c, null);
      }
    };
  }

  /* ---------- uso y opiniones ---------- */
  var usoD = null,
    usoT = null;
  window.__structiarUso = function (k) {
    if (!mina || !uid) return;
    var f = new Date().toISOString().slice(0, 10);
    if (!usoD || usoD.f !== f) usoD = { f: f, v: {}, r: 0 };
    if (k === 'reg') usoD.r++;
    else usoD.v[k] = (usoD.v[k] || 0) + 1;
    clearTimeout(usoT);
    usoT = setTimeout(function () {
      sb.rpc('registrar_uso', { p_mina: mina.id, p_vistas: usoD.v, p_regs: usoD.r }).then(
        function () {},
        function () {}
      );
    }, 15000);
  };
  window.__structiarFeedback = function (o) {
    return sb
      .from('feedback')
      .insert({
        mina_id: mina.id,
        nota: o.nota,
        texto: String(o.texto || '').slice(0, 1000),
        vista: String(o.vista || '').slice(0, 20),
        plan: String(o.plan || '').slice(0, 10),
        rol: String(o.rol || '').slice(0, 15)
      })
      .then(function (r) {
        if (r.error) throw r.error;
      });
  };

  /* ---------- equipo (vista Mina) ---------- */
  var ROLES = [
    ['admin', 'Administrador'],
    ['colaborador', 'Colaborador'],
    ['lector', 'Lector']
  ];
  window.__structiarTeam = function () {
    var box = document.getElementById('teamBox');
    if (!box || !mina) return;
    var adm = rol === 'admin';
    var L = window.__structiarLic ? window.__structiarLic() : null;
    box.innerHTML =
      '<div class="team">' +
      (adm
        ? '<div><div class="note" style="margin-bottom:6px">Código para unir a tu equipo (supervisores, perforistas, gerencia). Se registran en esta misma dirección y escriben el código.</div><span class="code">' +
          esc(mina.codigo) +
          '</span> <button class="btn ghost sm" type="button" data-a="copyCode">Copiar invitación</button> <button class="btn ghost sm" type="button" data-a="newCode">Cambiar código</button></div>'
        : '') +
      '<table><tbody>' +
      members
        .map(function (m) {
          var own = m.user_id === mina.owner,
            me = m.user_id === uid;
          return (
            '<tr><td><b>' +
            esc(m.nombre || (m.email || '').split('@')[0]) +
            '</b>' +
            (me ? ' (tú)' : '') +
            '<div class="note">' +
            esc(m.email || '') +
            '</div></td><td style="text-align:right">' +
            (adm && !own
              ? '<select data-a="rol" data-u="' +
                esc(m.user_id) +
                '">' +
                ROLES.map(function (r) {
                  return (
                    '<option value="' + r[0] + '"' + (r[0] === m.rol ? ' selected' : '') + '>' + r[1] + '</option>'
                  );
                }).join('') +
                '<option value="quitar">Quitar de la mina</option></select>'
              : '<span class="pill">' +
                esc(
                  (ROLES.filter(function (r) {
                    return r[0] === m.rol;
                  })[0] || ['', m.rol])[1]
                ) +
                (own ? ' · dueño' : '') +
                '</span>') +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table>' +
      '<div class="note"><b>Colaborador</b>: registra disparos, controles, tareas y paradas. <b>Administrador</b>: además cambia los datos de la mina y el equipo. <b>Lector</b>: solo mira.</div>' +
      '<div class="row">' +
      (deferred && !standalone()
        ? '<button class="btn sm" type="button" data-a="install">Instalar la app</button>'
        : '') +
      '<button class="btn ghost sm" type="button" data-a="logout">Salir de mi cuenta</button></div></div>';
  };
  async function act(a, el) {
    if (a === 'login' || a === 'signup' || a === 'reset') {
      authMode = a;
      authMsg = null;
      renderAuth();
      return;
    }
    if (a === 'retry') {
      location.reload();
      return;
    }
    if (a === 'refresh') {
      if (window.structiarRefresh) window.structiarRefresh();
      else location.reload();
      return;
    }
    if (a === 'demo') {
      window.__demoSinCuenta = true;
      show(false);
      resolveCtx({ db: null, user: null });
      return;
    }
    if (a === 'install') {
      if (deferred) {
        deferred.prompt();
        deferred = null;
      }
      return;
    }
    if (a === 'logout') {
      var pn = window.__structiarPend ? window.__structiarPend() : 0;
      if (pn) {
        toastX(
          'Hay ' +
            (pn === 1 ? '1 registro' : pn + ' registros') +
            ' sin enviar. Espera a tener señal y a que se envíen antes de cerrar sesión.'
        );
        return;
      }
      var nn = window.__structiarNo ? window.__structiarNo.n() : 0;
      if (
        nn &&
        !confirm(
          'Hay ' +
            (nn === 1 ? '1 registro que la base no aceptó' : nn + ' registros que la base no aceptó') +
            '. Al salir se borra' +
            (nn === 1 ? '' : 'n') +
            ' de este equipo. Descarga la copia antes si la necesitas. ¿Salir?'
        )
      )
        return;
      await sb.auth.signOut();
      limpiaEquipo();
      location.reload();
      return;
    }
    if (a === 'copyCode') {
      var t =
        'Te invito a nuestra mina en Structiar: ' +
        location.origin +
        location.pathname +
        ' · Crea tu cuenta y escribe el código ' +
        mina.codigo;
      try {
        await navigator.clipboard.writeText(t);
        toastX('Invitación copiada');
      } catch (e) {
        prompt('Copia la invitación:', t);
      }
      return;
    }
    var NO = window.__structiarNo;
    if (NO && a === 'noRe') {
      NO.reintenta();
      return;
    }
    if (NO && a === 'noDl') {
      NO.baja();
      return;
    }
    if (NO && a === 'noX') {
      NO.quita();
      return;
    }
    if (a === 'newCode') {
      if (!confirm('El código anterior dejará de servir. ¿Cambiarlo?')) return;
      var r = await sb.rpc('nuevo_codigo', { p_mina: mina.id });
      if (r.error) return toastX(errMsg(r.error));
      mina.codigo = r.data;
      window.__structiarTeam();
      return;
    }
  }
  function toastX(m) {
    var t = document.getElementById('toast');
    if (!t) {
      alert(m);
      return;
    }
    t.textContent = m;
    t.hidden = false;
    clearTimeout(toastX.t);
    toastX.t = setTimeout(function () {
      t.hidden = true;
    }, 3600);
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]');
    if (!b || b.tagName === 'SELECT') return;
    e.preventDefault();
    act(b.dataset.a, b);
  });
  document.addEventListener('change', async function (e) {
    var s = e.target;
    if (s.dataset.a !== 'rol') return;
    var v = s.value;
    if (v === 'quitar' && !confirm('¿Quitar a esta persona de la mina?')) {
      window.__structiarTeam();
      return;
    }
    var r = await sb.rpc('cambiar_rol', { p_mina: mina.id, p_user: s.dataset.u, p_rol: v });
    if (r.error) {
      toastX(errMsg(r.error));
    } else toastX(v === 'quitar' ? 'Persona quitada' : 'Rol actualizado');
    await loadMembers();
    window.__structiarTeam();
  });
  document.addEventListener('submit', async function (e) {
    var f = e.target.closest('#authCard form');
    if (!f) return;
    e.preventDefault();
    var k = f.dataset.f,
      btn = f.querySelector('button[type=submit]');
    btn.disabled = true;
    authMsg = null;
    try {
      if (k === 'login') {
        var r = await sb.auth.signInWithPassword({ email: $('#aEmail').value.trim(), password: $('#aPass').value });
        if (r.error) throw r.error;
      } else if (k === 'signup') {
        var nm = $('#aName').value.trim(),
          r2 = await sb.auth.signUp({
            email: $('#aEmail').value.trim(),
            password: $('#aPass').value,
            options: { data: { nombre: nm }, emailRedirectTo: location.origin + location.pathname }
          });
        if (r2.error) throw r2.error;
        try {
          localStorage.setItem('structiar-nombre', nm);
        } catch (x) {}
        if (!r2.data.session) {
          authMode = 'login';
          authMsg = { t: 'Te enviamos un correo para confirmar tu cuenta. Ábrelo y luego ingresa aquí.' };
          renderAuth();
          return;
        }
      } else if (k === 'reset') {
        var r3 = await sb.auth.resetPasswordForEmail($('#aEmail').value.trim(), {
          redirectTo: location.origin + location.pathname
        });
        if (r3.error) throw r3.error;
        authMode = 'login';
        authMsg = { t: 'Si el correo tiene cuenta, te llegó un enlace para crear una nueva contraseña.' };
        renderAuth();
        return;
      } else if (k === 'newpass') {
        var r4 = await sb.auth.updateUser({ password: $('#aPass').value });
        if (r4.error) throw r4.error;
        authMode = 'login';
        authMsg = { t: 'Contraseña actualizada.' };
        await afterAuth();
        return;
      } else if (k === 'crear' || k === 'unir') {
        var s = (await sb.auth.getUser()).data.user,
          nm2 =
            (s && s.user_metadata && s.user_metadata.nombre) ||
            (function () {
              try {
                return localStorage.getItem('structiar-nombre');
              } catch (x) {
                return '';
              }
            })() ||
            email.split('@')[0];
        var r5 =
          k === 'crear'
            ? await sb.rpc('crear_mina', { p_nombre: $('#aMina').value, p_nombre_usuario: nm2 })
            : await sb.rpc('unirse_mina', { p_codigo: $('#aCode').value, p_nombre_usuario: nm2 });
        if (r5.error) throw r5.error;
        if (!r5.data) throw new Error('Código no válido. Revisa el código que te dio el administrador de tu mina.');
        await afterAuth();
        return;
      }
    } catch (err) {
      authMsg = { err: 1, t: errMsg(err) };
      var esc0 = {};
      ['aEmail', 'aName', 'aMina', 'aCode'].forEach(function (i) {
        var n = document.getElementById(i);
        if (n) esc0[i] = n.value;
      });
      if (k === 'crear' || k === 'unir') renderSetup();
      else renderAuth();
      /* tras un error no se vuelve a escribir todo */ Object.keys(esc0).forEach(function (i) {
        var n = document.getElementById(i);
        if (n) n.value = esc0[i];
      });
    } finally {
      btn.disabled = false;
    }
  });
  async function init() {
    if (!sb) {
      card('<div class="msg err">No se pudo cargar la aplicación. Revisa tu conexión y recarga.</div>');
      show(true);
      return;
    }
    sb.auth.onAuthStateChange(function (ev, session) {
      if (ev === 'PASSWORD_RECOVERY') {
        authMode = 'newpass';
        renderAuth();
        show(true);
        return;
      }
      if (ev === 'SIGNED_IN' && session && !uid) {
        uid = session.user.id;
        email = session.user.email || '';
        afterAuth();
      }
      if (ev === 'SIGNED_OUT' && uid) {
        location.reload();
      }
    });
    var s = null;
    try {
      s = (await sb.auth.getSession()).data.session;
    } catch (e) {}
    if (!s) {
      var raw = cget('sb-' + REF + '-auth-token');
      if (raw && raw.user && cget('sm-ctx-' + raw.user.id)) s = { user: raw.user };
    }
    if (s) {
      uid = s.user.id;
      email = s.user.email || '';
      afterAuth();
    } else {
      renderAuth();
      show(true);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  /* diseños de Per&Vol (colección «disenos»): la app y Pro leen y guardan el MISMO diseño por frente */
  window.__disLoad = async function () {
    if (!sb || !window.__mina) return null;
    var r = await sb.from('docs').select('id,data').eq('mina_id', window.__mina.id).eq('coll', 'disenos').limit(500);
    if (r.error) throw r.error;
    var o = {};
    (r.data || []).forEach(function (x) {
      o[x.id] = Object.assign({}, x.data, { id: x.id });
    });
    return o;
  };
  window.__disSave = async function (id, doc) {
    if (!sb || !window.__mina) throw { message: 'sin mina' };
    var r = await sb.from('docs').upsert({ mina_id: window.__mina.id, coll: 'disenos', id: id, data: doc });
    if (r.error) throw r.error;
    return true;
  };
  /* registros de una colección entre dos fechas: para comparar periodos que la app ya no tiene cargados */
  window.__entreFechas = async function (coll, ini, fin) {
    if (!sb || !window.__mina) return [];
    var L = [];
    for (;;) {
      var q = sb.from('docs').select('id,data').eq('mina_id', window.__mina.id).eq('coll', coll);
      var r = await q
        .gte('fecha', ini)
        .lte('fecha', fin)
        .order('id')
        .range(L.length, L.length + 999);
      if (r.error) throw r.error;
      r.data.forEach(function (x) {
        L.push(Object.assign({}, x.data, { id: x.id }));
      });
      if (r.data.length < 1000) return L;
    }
  };
  /* todo lo que la base guarda de esta mina, comprobado contra la cuenta de la propia base */
  window.__todaLaMina = async function (avisa) {
    if (!sb || !mina) throw new Error('sin mina');
    async function cuantos() {
      var r = await sb.from('docs').select('id', { count: 'exact', head: true }).eq('mina_id', mina.id);
      if (r.error) throw r.error;
      return r.count;
    }
    /* si alguien registra algo mientras baja, la cuenta no cuadra y se vuelve a bajar */
    for (var intento = 0; intento < 3; intento++) {
      var porClave = {},
        total = await cuantos(),
        desde = 0;
      for (;;) {
        var q = sb.from('docs').select('coll,id,data,por,updated_at').eq('mina_id', mina.id);
        var r = await q
          .order('coll')
          .order('id')
          .range(desde, desde + 999);
        if (r.error) throw r.error;
        r.data.forEach(function (x) {
          porClave[x.coll + '/' + x.id] = x;
        });
        desde += r.data.length;
        avisa(desde, total);
        if (r.data.length < 1000) break;
      }
      var docs = Object.keys(porClave).map(function (k) {
        return porClave[k];
      });
      if (docs.length === total && total === (await cuantos())) {
        var e = await sb
          .from('miembros')
          .select('user_id,rol,nombre,email,unido')
          .eq('mina_id', mina.id)
          .order('unido');
        if (e.error) throw e.error;
        var m = { id: mina.id, nombre: mina.nombre, creado: mina.creado, plan: mina.plan };
        return { mina: m, equipo: e.data, docs: docs };
      }
    }
    throw new Error('cambia');
  };
  window.__uid = function () {
    return uid;
  };
})();
