/* Structiar · motor 3D común a todos los módulos (three.js alojado en este sitio, se carga solo al usarlo).
   M3D.cargar() → promesa. M3D.crear(lienzo) → vista con luz, sombras y sombreado de contacto.
   La cámara es la del visor: {yaw,pit,s,px,py,cx,cy,cz,ez}, ortogonal y a escala, para que las medidas sean exactas. */
(function () {
  'use strict';
  var base = document.currentScript.src.replace(/[^\/]*$/, ''),
    T = null,
    prom = null,
    KQ = 'sx-calidad3d',
    FONDO = [
      [0.0104, 0.0232, 0.0365],
      [0.0033, 0.0091, 0.016]
    ];
  function cargar() {
    if (!prom)
      prom = new Promise(function (ok, no) {
        if (window.THREE) {
          T = window.THREE;
          return ok(T);
        }
        var s = document.createElement('script');
        s.src = base + 'vendor/three-0.188.0.recorte.min.js';
        s.onload = function () {
          T = window.THREE;
          ok(T);
        };
        s.onerror = function () {
          prom = null;
          no(new Error('No se pudo cargar el motor 3D'));
        };
        document.head.appendChild(s);
      });
    return prom;
  }
  function pedida() {
    try {
      var q = localStorage.getItem(KQ);
      return NIV[q] ? q : 'auto';
    } catch (e) {
      return 'auto';
    }
  }
  /* ms: muestras de borde · som: lado del mapa de sombras · ao: muestras del sombreado de contacto · dpr: tope de densidad */
  var NIV = {
      alta: { ms: 4, som: 4096, ao: 20, dpr: 2 },
      media: { ms: 4, som: 2048, ao: 12, dpr: 1.5 },
      ligera: { ms: 0, som: 0, ao: 0, dpr: 1 }
    },
    vistas = [];
  var VS = 'varying vec2 uv2;void main(){uv2=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
  /* oclusión ambiental en pantalla: cuánta geometría cercana tapa a cada punto */
  var FAO =
    'precision highp float;varying vec2 uv2;uniform highp sampler2D tz;uniform vec2 ex,px;uniform float zf,rad;uniform int n;' +
    'vec3 P(vec2 u){return vec3((u-.5)*ex,-texture2D(tz,u).x*zf);}' +
    'void main(){vec3 p=P(uv2);if(p.z<=-zf*.99999){gl_FragColor=vec4(1.);return;}' +
    'vec3 a=P(uv2+vec2(px.x,0.))-p,b=p-P(uv2-vec2(px.x,0.)),c=P(uv2+vec2(0.,px.y))-p,d=p-P(uv2-vec2(0.,px.y));vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));' +
    'vec2 g=mod(gl_FragCoord.xy,4.);float f=(g.x*4.+g.y)*.0625,s=0.;float R2=rad*rad;' +
    'for(int i=0;i<24;i++){if(i>=n)break;float t=(float(i)+.5+f*.5)/float(n),h=t*37.699+f*6.2832;vec2 o=vec2(cos(h),sin(h))*rad*t;vec3 v=P(uv2+o/ex)-p;float vv=dot(v,v),w=max(0.,1.-vv/(R2*4.));s+=max(0.,dot(v,N)-rad*.03)/(sqrt(vv)+rad*.02)*w;}' +
    'gl_FragColor=vec4(clamp(1.-s/float(n)*1.7,0.,1.));}';
  var FC =
    'precision highp float;varying vec2 uv2;uniform sampler2D tc,ta;uniform highp sampler2D tz;uniform vec2 px;uniform float ao,zf,rad;uniform vec3 f0,f1;' +
    'void main(){vec3 c=texture2D(tc,uv2).rgb;float z=texture2D(tz,uv2).x;' +
    'if(ao>0.&&z<.99999){float s=0.,w=0.;for(int i=0;i<4;i++)for(int j=0;j<4;j++){vec2 u=uv2+(vec2(float(i),float(j))-1.5)*px;float k=abs(texture2D(tz,u).x-z)*zf<rad?1.:.02;s+=texture2D(ta,u).x*k;w+=k;}c*=mix(1.,s/w,ao);}' +
    'float m=texture2D(tc,uv2).a;c+=mix(f1,f0,uv2.y)*(1.-m);c=clamp(c,0.,1.);gl_FragColor=vec4(mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)),1.);}';
  function crear(cv) {
    var R;
    try {
      R = new T.WebGLRenderer({ canvas: cv, antialias: false, alpha: false, powerPreference: 'high-performance' });
    } catch (e) {
      return null;
    }
    R.setPixelRatio(1);
    R.autoClear = true;
    R.setClearColor(0, 0);
    R.shadowMap.type = T.PCFShadowMap;
    R.shadowMap.autoUpdate = false;
    var E = new T.Scene(),
      cam = new T.OrthographicCamera(),
      G = new T.Group(),
      sol = new T.DirectionalLight(0xfff4e2, 3.1),
      cielo = new T.HemisphereLight(0xe4eff8, 0x66747f, 2.0),
      K = null,
      rt = null,
      ra = null,
      clave = '',
      ult = null,
      tm = 0,
      tq = 0,
      lento = 0,
      UT = null,
      mov = 2,
      auto = null,
      ver = 0,
      vivo = true,
      Q = new T.Mesh(
        new T.BufferGeometry().setAttribute(
          'position',
          new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)
        ),
        null
      ),
      EQ = new T.Scene();
    Q.frustumCulled = false;
    EQ.add(Q);
    cam.matrixAutoUpdate = false;
    E.add(G, cielo, sol, sol.target);
    var U = {
      tc: { value: null },
      ta: { value: null },
      tz: { value: null },
      px: { value: new T.Vector2() },
      ex: { value: new T.Vector2() },
      zf: { value: 1 },
      rad: { value: 1 },
      n: { value: 12 },
      ao: { value: 0 },
      f0: { value: new T.Vector3().fromArray(FONDO[0]) },
      f1: { value: new T.Vector3().fromArray(FONDO[1]) }
    };
    function mat(f) {
      return new T.ShaderMaterial({
        uniforms: U,
        vertexShader: VS,
        fragmentShader: f,
        depthTest: false,
        depthWrite: false
      });
    }
    var mAO = mat(FAO),
      mC = mat(FC);
    /* sin tarjeta gráfica (dibujo por programa) o en equipos modestos se empieza más ligero; luego decide el tiempo medido */
    function inicial() {
      var g = R.getContext(),
        x = g.getExtension('WEBGL_debug_renderer_info'),
        n = x ? String(g.getParameter(x.UNMASKED_RENDERER_WEBGL)) : '';
      if (/swiftshader|llvmpipe|software|basic render/i.test(n)) return 'ligera';
      return matchMedia('(pointer:coarse)').matches ||
        (navigator.deviceMemory || 8) <= 4 ||
        (navigator.hardwareConcurrency || 8) <= 4
        ? 'media'
        : 'alta';
    }
    function nivel() {
      var q = pedida();
      if (q !== 'auto') return q;
      if (!auto) auto = inicial();
      return auto;
    }
    function lienzos(w, h, q) {
      if (rt && rt.width === w && rt.height === h && rt.samples === q.ms) return;
      if (rt) {
        rt.depthTexture.dispose();
        rt.dispose();
        ra.dispose();
      }
      rt = new T.WebGLRenderTarget(w, h, {
        type: T.HalfFloatType,
        samples: q.ms,
        depthTexture: new T.DepthTexture(w, h, T.UnsignedIntType)
      });
      ra = new T.WebGLRenderTarget(w, h, {
        depthBuffer: false,
        minFilter: T.NearestFilter,
        magFilter: T.NearestFilter
      });
      U.tc.value = rt.texture;
      U.tz.value = rt.depthTexture;
      U.ta.value = ra.texture;
      R.setSize(w, h, false);
    }
    /* C → matriz de cámara: derecha, arriba y hacia el observador en coordenadas de mina (este, norte, cota) relativas a la caja */
    function render(C, W, H, dpr, quieta) {
      var qn = nivel(),
        q = NIV[qn],
        d = Math.min(dpr, q.dpr) * (quieta || mov > 0 ? 1 : 0.6),
        w = Math.max(1, Math.round(W * d)),
        h = Math.max(1, Math.round(H * d)),
        som = q.som && (quieta || mov > 0),
        ao = q.ao && (quieta || mov > 1);
      lienzos(w, h, q);
      var a = Math.cos(C.yaw),
        b = Math.sin(C.yaw),
        s = Math.sin(C.pit),
        c = Math.cos(C.pit),
        ez = C.ez || 1,
        B = K,
        cx = (B[0] + B[3]) / 2,
        cy = (B[1] + B[4]) / 2,
        cz = (B[2] + B[5]) / 2,
        ox = cx - C.cx,
        oy = cy - C.cy,
        oz = (cz - C.cz) * ez,
        rad = Math.hypot(B[3] - B[0], B[4] - B[1], (B[5] - B[2]) * ez) / 2 + 5,
        dc = (b * ox + a * oy) * c - oz * s;
      /* origen de la escena = centro de la caja: los números quedan pequeños y no se pierde precisión */
      G.scale.z = ez;
      var D = rad + 5 - dc,
        fx = b * c,
        fy = a * c,
        fz = -s;
      cam.matrixWorld.set(
        a,
        b * s,
        -fx,
        -ox - fx * D,
        -b,
        a * s,
        -fy,
        -oy - fy * D,
        0,
        c,
        -fz,
        -oz - fz * D,
        0,
        0,
        0,
        1
      );
      cam.matrix.copy(cam.matrixWorld);
      cam.matrix.decompose(cam.position, cam.quaternion, cam.scale);
      cam.left = -(W / 2 + C.px) / C.s;
      cam.right = (W / 2 - C.px) / C.s;
      cam.top = (H / 2 + C.py) / C.s;
      cam.bottom = -(H / 2 - C.py) / C.s;
      cam.near = 0;
      cam.far = 2 * rad + 10;
      cam.updateProjectionMatrix();
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      /* luz desde arriba a la izquierda de la pantalla (convención del relieve); el mapa de sombras se ajusta a lo que se ve */
      var lx = -a * 0.62 + b * 0.42,
        ly = b * 0.62 + a * 0.42,
        lz = 0.86,
        vis = Math.hypot(W, H) / 2 / C.s / Math.max(0.35, s) + (B[5] - B[2]) * ez,
        tx = 0,
        ty = 0;
      if (vis < rad) {
        var u0 = -C.px / C.s,
          w0 = (C.py / C.s - oz * c) / Math.max(0.35, s);
        tx = a * u0 + b * w0 - ox;
        ty = -b * u0 + a * w0 - oy;
      }
      var r = Math.min(vis, rad);
      sol.target.position.set(tx, ty, 0);
      sol.position.set(tx + lx * rad * 2, ty + ly * rad * 2, lz * rad * 2);
      sol.castShadow = !!som;
      R.shadowMap.enabled = true;
      if (som) {
        var o = sol.shadow;
        if (o.mapSize.x !== q.som) {
          o.mapSize.set(q.som, q.som);
          if (o.map) {
            o.map.dispose();
            o.map = null;
          }
        }
        o.camera.left = o.camera.bottom = -r;
        o.camera.right = o.camera.top = r;
        o.camera.near = 0.1;
        o.camera.far = rad * 5;
        o.camera.updateProjectionMatrix();
        o.normalBias = ((2 * r) / q.som) * 1.6;
        o.bias = -0.0004;
        o.radius = 2.2;
        o.intensity = 0.62;
        R.shadowMap.needsUpdate = true;
      }
      G.traverse(function (x) {
        if (x.isLineSegments) x.visible = C.s > 0.35;
      });
      R.setRenderTarget(rt);
      R.render(E, cam);
      U.px.value.set(1 / w, 1 / h);
      U.ex.value.set(W / C.s, H / C.s);
      U.zf.value = cam.far;
      U.rad.value = Math.max(5 / C.s, Math.min(46 / C.s, U.radio || 9));
      U.n.value = q.ao;
      U.ao.value = ao ? 0.85 : 0;
      if (ao) {
        Q.material = mAO;
        R.setRenderTarget(ra);
        R.render(EQ, cam);
      }
      Q.material = mC;
      R.setRenderTarget(null);
      R.render(EQ, cam);
    }
    function reposo() {
      if (!vivo || !ult || !K) return;
      var t0 = performance.now();
      render(ult[0], ult[1], ult[2], ult[3], true);
      /* leer un punto obliga a terminar el cuadro: es el tiempo real de la tarjeta */
      if (pedida() === 'auto' && nivel() !== 'ligera') {
        var g = R.getContext();
        g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4));
        if (performance.now() - t0 > 260 && ++lento > 1) {
          lento = 0;
          auto = nivel() === 'alta' ? 'media' : 'ligera';
          reposo();
        }
      }
    }
    var api = {
      /* caja: [x0,y0,z0,x1,y1,z1] en coordenadas de mina; los objetos se agregan centrados en ella */
      pon: function (objs, caja, o) {
        while (G.children.length) {
          var x = G.children[0];
          G.remove(x);
          x.geometry.dispose();
          x.material.dispose();
          if (x.customDepthMaterial) x.customDepthMaterial.dispose();
        }
        K = objs && objs.length ? caja : null;
        if (UT && UT.tMt.value) UT.tMt.value.dispose();
        UT = (objs && objs.U) || null;
        if (K)
          objs.forEach(function (x) {
            G.add(x);
          });
        U.radio = o && o.radio;
        ver++;
        clave = '';
        lento = 0;
      },
      /* mes: número de mes del mapa de fechas, o -1 para ver todo; zona: número, 0 = todas */
      fecha: function (mes, zona, etapas) {
        var c = etapas && mes >= 0 ? 1 : 0;
        if (!UT) return false;
        var h = UT.tMh.value;
        if (h.x !== mes || h.y !== (zona || 0) || h.z !== c) {
          h.x = mes;
          h.y = zona || 0;
          h.z = c;
          ver++;
        }
        return true;
      },
      hay: function () {
        return !!K;
      },
      caja: function () {
        return K;
      },
      pinta: function (C, W, H, dpr, op) {
        if (!vivo || !W || !H) return;
        var k = [C.yaw, C.pit, C.s, C.px, C.py, C.cx, C.cy, C.cz, C.ez, W, H, dpr, op, ver, nivel()].join();
        if (k === clave) return;
        clave = k;
        cv.style.visibility = K && op > 0 ? '' : 'hidden';
        if (!K || !op) return;
        G.traverse(function (x) {
          if (!x.material) return;
          var t = op < 1;
          if (x.material.transparent !== t) {
            x.material.transparent = t;
            x.material.needsUpdate = true;
          }
          x.material.opacity = op;
          if (x.isMesh) x.castShadow = !t && x.userData.sombra !== false;
        });
        var n = performance.now(),
          dt = n - tm;
        tm = n;
        /* si el giro va a saltos, baja un escalón mientras se mueve y recupera todo al soltar */ if (dt < 250) {
          tq = tq ? tq * 0.85 + dt * 0.15 : dt;
          if (tq > 42 && mov > 0) {
            mov--;
            tq = 0;
          }
        } else tq = 0;
        ult = [Object.assign({}, C), W, H, dpr];
        render(ult[0], W, H, dpr, false);
        clearTimeout(api._t);
        api._t = setTimeout(reposo, 130);
      },
      /* cuadro completo ahora mismo, para copiarlo a una imagen */
      foto: function () {
        if (ult && K) render(ult[0], ult[1], ult[2], ult[3], true);
        return cv;
      },
      /* punto de mina → píxel, con la misma matriz que usa la tarjeta */
      proy: function (p) {
        if (!ult || !K) return null;
        var v = new T.Vector3(
          p[0] - (K[0] + K[3]) / 2,
          p[1] - (K[1] + K[4]) / 2,
          (p[2] - (K[2] + K[5]) / 2) * (ult[0].ez || 1)
        )
          .applyMatrix4(cam.matrixWorld.clone().invert())
          .applyMatrix4(cam.projectionMatrix);
        return { x: ((v.x + 1) / 2) * ult[1], y: ((1 - v.y) / 2) * ult[2] };
      },
      cuadros: function () {
        return R.info.render.frame;
      },
      refresca: function () {
        clave = '';
      },
      nivel: nivel,
      info: function () {
        return { nivel: nivel(), movimiento: mov, triangulos: R.info.render.triangles };
      },
      libera: function () {
        vivo = false;
        clearTimeout(api._t);
        api.pon(null);
        R.dispose();
        vistas = vistas.filter(function (v) {
          return v !== api;
        });
      }
    };
    cv.addEventListener('webglcontextlost', function (e) {
      e.preventDefault();
      vivo = false;
    });
    cv.addEventListener('webglcontextrestored', function () {
      vivo = true;
      rt = null;
      clave = '';
      if (ult) reposo();
    });
    vistas.push(api);
    return api;
  }
  /* ---------- la mina en el tiempo ----------
   El mapa de fechas guarda, por celda en planta, el mes de apertura, el de relleno y la zona. La tarjeta decide en cada píxel qué existe,
   así que mover la fecha no rehace la malla. T<0: sin fecha, se ve todo el diseño como siempre. */
  var TV = 'varying vec3 vPm;\n#include <common>',
    TB = '#include <begin_vertex>\nvPm=position;',
    TF =
      'varying vec3 vPm;uniform sampler2D tMt;uniform vec4 tMr;uniform vec2 tMn;uniform vec4 tMh;' +
      /* x: abierto, y: relleno, z: meses desde la apertura, w: meses desde el relleno; borde suave entre celdas */
      'float tMz;vec4 tMe(){vec2 g=(vPm.xy-tMr.xy)/tMr.z-.5,i=floor(g),f=g-i;vec4 o=vec4(0.);float s=0.,mz=0.,mc=0.,mx=-1.;tMz=0.;for(int k=0;k<4;k++){vec2 e=vec2(k==1||k==3?1.:0.,k>1?1.:0.),q=i+e;if(q.x<0.||q.y<0.||q.x>=tMn.x||q.y>=tMn.y)continue;vec4 v=floor(texture2D(tMt,(q+.5)/tMn)*255.+.5);if(v.x<.5)continue;' +
      'vec2 w2=mix(1.-f,f,e);float w=w2.x*w2.y+1e-4;s+=w;if(v.x<=tMh.x){o.x+=w;mz=max(mz,v.x);}if(v.y>.5&&v.y<=tMh.x){o.y+=w;mc=max(mc,v.y);}if(w>mx){mx=w;tMz=v.z;}}if(s<=0.)return vec4(1.,0.,99.,99.);return vec4(o.xy/s,tMh.x-mz,mc>0.?tMh.x-mc:99.);}\n#include <common>';
  /* parte: 0 piso · 1 pared · 2 roca del pilar · 4 tapa de relleno · 5 aristas · 6 sombra */
  function tiempo(mt, U, parte) {
    mt.onBeforeCompile = function (s) {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', TV).replace('#include <begin_vertex>', TB);
      var c =
        'if(tMh.x>=0.||tMh.y>.5){vec4 e=tMh.x>=0.?tMe():(tMe(),vec4(1.,0.,99.,99.));' +
        (parte === 4 ? 'if(tMh.x<0.||e.x<.5||e.y<.5)discard;' : parte === 5 ? '' : 'if(e.x<.5)discard;') +
        (parte === 6
          ? '}'
          : (parte === 5
              ? 'if(e.x<.5)diffuseColor.rgb=vec3(.035,.06,.085);else if(e.y>.5)diffuseColor.rgb=vec3(.16,.13,.19);'
              : '') +
            (parte === 4
              ? 'float h=step(.5,fract((vPm.x+vPm.y)*.09));diffuseColor.rgb=mix(vec3(.105,.082,.135),vec3(.135,.108,.172),h);if(e.w<1.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.22,.44),.75);'
              : '') +
            (parte === 1 ? 'if(e.y>.5)diffuseColor.rgb=vec3(.12,.095,.155);' : '') +
            (parte === 0 || parte === 1
              ? 'if(tMh.z>.5&&e.y<.5)diffuseColor.rgb=vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1)))*.25+vec3(.03,.17,.27);if(e.z<3.&&e.y<.5)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.36,.05),.88-.1*e.z);'
              : '') +
            'if(tMh.y>.5&&abs(tMz-tMh.y)>.5)diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),vec3(.02,.045,.07),.72)*.55;}');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', TF);
      s.fragmentShader =
        parte === 6
          ? s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + c)
          : s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + c);
    };
    mt.customProgramCacheKey = function () {
      return 'tm' + parte;
    };
    return mt;
  }
  /* ---------- piezas ---------- */
  function lin(c) {
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }
  /* galerías de SOLIDO.malla: piso y paredes con color por cota; pilares en roca */
  function galerias(m, F) {
    var n = m.v.length / 3,
      z0 = m.caja[2] - m.c[2],
      dz = Math.max(0.01, m.caja[5] - m.caja[2]),
      A = [0.18, 0.49, 0.74],
      B = [0.26, 0.74, 0.68],
      D = [0.98, 0.8, 0.45],
      PAL = [],
      i,
      j,
      h;
    function tono(z) {
      var h = Math.max(0, Math.min(1, (z - z0) / dz)),
        t = h < 0.5 ? h * 2 : h * 2 - 1,
        p = h < 0.5 ? A : B,
        q = h < 0.5 ? B : D;
      return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
    }
    /* tabla de 256 tonos: mismo color, sin crear un objeto por vértice */
    for (h = 0; h < 256; h++) {
      var u0 = tono(z0 + (dz * h) / 255);
      PAL.push(
        u0.map(lin),
        u0.map(function (x) {
          return lin(x * 0.86);
        })
      );
    }
    var ROC = [0.62, 0.55, 0.49].map(lin),
      TOP = [0.83, 0.76, 0.68].map(lin),
      nt = 0;
    for (i = 0; i < n; i += 3) if (m.k[i] < 0.5 || m.k[i] > 2.5) nt++;
    /* dos piezas: planos (piso y techo de pilar, luz pareja: su triangulación no es relieve) y paredes (dan sombra) */
    function pieza(plano, N, alza) {
      var v = new Float32Array(N * 9),
        nn = new Float32Array(N * 9),
        c = new Float32Array(N * 9),
        o = 0;
      for (var i = 0; i < n; i += 3) {
        var k = m.k[i];
        if ((k < 0.5 || k > 2.5) !== plano || (alza && k > 2.5)) continue;
        var q = i * 3,
          V = m.v,
          inv = plano && (V[q + 3] - V[q]) * (V[q + 7] - V[q + 1]) - (V[q + 4] - V[q + 1]) * (V[q + 6] - V[q]) < 0;
        for (var a = 0; a < 3; a++) {
          var p = (i + (inv ? 2 - a : a)) * 3,
            w =
              k < 1.5
                ? PAL[Math.max(0, Math.min(255, Math.round(((m.v[p + 2] - z0) / dz) * 255))) * 2 + (k < 0.5 ? 1 : 0)]
                : k < 2.5
                  ? ROC
                  : TOP;
          for (j = 0; j < 3; j++, o++) {
            v[o] = m.v[p + j] + ((j === 2 && alza) || 0);
            nn[o] = plano ? (j === 2 ? 1 : 0) : m.n[p + j];
            c[o] = w[j];
          }
        }
      }
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(v, 3));
      g.setAttribute('normal', new T.BufferAttribute(nn, 3));
      g.setAttribute('color', new T.BufferAttribute(c, 3));
      var x = new T.Mesh(
        g,
        new T.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.92,
          metalness: 0,
          side: T.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1
        })
      );
      x.userData.sombra = !plano;
      x.receiveShadow = true;
      if (U) {
        tiempo(x.material, U, alza ? 4 : plano ? 0 : 1);
        if (!plano) x.customDepthMaterial = tiempo(new T.MeshDepthMaterial({ side: T.DoubleSide }), U, 6);
      }
      return x;
    }
    var U = null;
    if (F) {
      var tx = new T.DataTexture(F.datos, F.w, F.h, T.RGBAFormat);
      tx.minFilter = tx.magFilter = T.NearestFilter;
      tx.needsUpdate = true;
      U = {
        tMt: { value: tx },
        tMr: { value: { x: F.x - m.c[0], y: F.y - m.c[1], z: F.d, w: 0 } },
        tMn: { value: { x: F.w, y: F.h } },
        tMh: { value: { x: -1, y: 0, z: 0, w: 0 } }
      };
    }
    var r = [];
    if (nt) r.push(pieza(true, nt));
    if (U) {
      for (i = 0, h = 0; i < n; i += 3) if (m.k[i] < 0.5) h++;
      if (h) r.push(pieza(true, h, F.alto * 0.94));
    }
    if (n / 3 - nt) r.push(pieza(false, n / 3 - nt));
    if (m.e.length) {
      var q = m.e.length / 3,
        ce = new Float32Array(q * 3);
      for (i = 0; i < q; i++) {
        var u = tono(m.e[i * 3 + 2]);
        for (j = 0; j < 3; j++) ce[i * 3 + j] = lin(u[j] * 0.55 + 0.45);
      }
      var l = new T.BufferGeometry();
      l.setAttribute('position', new T.BufferAttribute(m.e, 3));
      l.setAttribute('color', new T.BufferAttribute(ce, 3));
      var lm = new T.LineBasicMaterial({ vertexColors: true });
      if (U) tiempo(lm, U, 5);
      r.push(new T.LineSegments(l, lm));
    }
    r.U = U;
    return r;
  }
  /* sólidos del diseño (CUERPO.arma): cada vértice lleva sus meses, así que niveles superpuestos en planta
     tienen cada uno su fecha. tMh: x mes, y zona, z pintar por etapa; tTj: 0 sin tajos, 1 tajos según su etapa, 2 tajos con su color propio */
  function etapa(mt, U, tajo, linea) {
    mt.onBeforeCompile = function (s) {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', 'attribute vec4 aT;varying vec4 vT;\n#include <common>')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=aT;');
      var c =
        'if(tMh.y>.5&&abs(vT.w-tMh.y)>.5)discard;' +
        (tajo ? 'if(tTj<.5)discard;' : '') +
        'if(tMh.x>=0.&&vT.x>.5&&vT.x>tMh.x+.01)discard;';
      if (linea !== 2)
        c +=
          (tajo ? 'if(tMh.x>=0.&&tTj<1.5){' : 'if(tMh.x>=0.){') +
          (tajo
            ? linea
              ? 'if(vT.z>.5&&vT.z<=tMh.x)diffuseColor.rgb=vec3(.05,.04,.07);'
              : 'if(vT.z>.5&&vT.z<=tMh.x)diffuseColor.rgb=vec3(.12,.095,.155);else if(vT.y>.5&&vT.y<=tMh.x)diffuseColor.rgb=vec3(.38,.26,.62);else diffuseColor.rgb=vec3(.86,.50,.10);'
            : 'if(vT.z>.5&&vT.z<=tMh.x)diffuseColor.rgb=vec3(.12,.095,.155);else if(tMh.z>.5){diffuseColor.rgb=vec3(.08,.36,.57);if(vT.x>.5&&tMh.x-vT.x<3.)diffuseColor.rgb=vec3(.86,.25,.04);}') +
          '}';
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', 'varying vec4 vT;uniform vec4 tMh;uniform float tTj;\n#include <common>')
        .replace(
          linea === 2 ? '#include <clipping_planes_fragment>' : '#include <color_fragment>',
          (linea === 2 ? '#include <clipping_planes_fragment>' : '#include <color_fragment>') + '\n' + c
        );
    };
    mt.customProgramCacheKey = function () {
      return 'et' + (tajo ? 1 : 0) + (linea || 0);
    };
    return mt;
  }
  function cuerpos(m) {
    var U = {
        tMt: { value: null },
        tMh: { value: { x: -1, y: 0, z: 0, w: 0 } },
        tTj: { value: 1 }
      },
      r = [],
      G = null,
      B = null;
    function geo(q, normal) {
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(q.v, 3));
      if (normal) g.setAttribute('normal', new T.BufferAttribute(q.n, 3));
      g.setAttribute('color', new T.BufferAttribute(new Float32Array(q.v.length).fill(0.5), 3));
      g.setAttribute('aT', new T.BufferAttribute(q.t, 4));
      return g;
    }
    function pieza(q, tajo) {
      var x = new T.Mesh(
        geo(q, true),
        etapa(
          new T.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.92,
            metalness: 0,
            side: T.DoubleSide,
            polygonOffset: true,
            polygonOffsetFactor: 1,
            polygonOffsetUnits: 1
          }),
          U,
          tajo,
          0
        )
      );
      x.receiveShadow = true;
      x.customDepthMaterial = etapa(new T.MeshDepthMaterial({ side: T.DoubleSide }), U, tajo, 2);
      r.push(x);
      return x;
    }
    G = pieza(m.galerias, false);
    if (m.tajos.v.length) {
      B = pieza(m.tajos, true);
      var l = new T.LineSegments(
        geo(m.aristas, false),
        etapa(new T.LineBasicMaterial({ vertexColors: true }), U, true, 1)
      );
      l.geometry.attributes.color.array.fill(0.02);
      r.push(l);
    }
    function tinta(x, q, f) {
      var c = x.geometry.attributes.color,
        a = c.array,
        M = {};
      for (var i = 0; i < q.d.length; i++) {
        var k = q.d[i],
          w = M[k];
        if (!w) {
          var h = parseInt(String(f(k) || '#4B6070').slice(1), 16);
          w = M[k] = [lin(((h >> 16) & 255) / 255), lin(((h >> 8) & 255) / 255), lin((h & 255) / 255)];
        }
        a[i * 3] = w[0];
        a[i * 3 + 1] = w[1];
        a[i * 3 + 2] = w[2];
      }
      c.needsUpdate = true;
    }
    r.U = U;
    /* fr y ft: índice de tramo o tajo → '#RRGGBB' */
    r.tinta = function (fr, ft) {
      tinta(G, m.galerias, fr);
      if (B) tinta(B, m.tajos, ft);
    };
    r.verTajos = function (si, propio) {
      U.tTj.value = si ? (propio ? 2 : 1) : 0;
    };
    return r;
  }
  window.M3D = {
    cargar: cargar,
    cuerpos: cuerpos,
    crear: function (cv) {
      return T ? crear(cv) : null;
    },
    galerias: galerias,
    calidad: pedida,
    ponCalidad: function (q) {
      try {
        if (NIV[q]) localStorage.setItem(KQ, q);
        else localStorage.removeItem(KQ);
      } catch (e) {}
      vistas.forEach(function (v) {
        v.refresca();
      });
    }
  };
})();
