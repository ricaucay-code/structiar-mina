(function(){
'use strict';
/* ================= constantes ================= */
var LKEY='structiar-mina-v2';
var COLL=['frentes','tareas','turnos','controles','disparos','equipos','paradas','reportes','unidades','habil','visitas'];
var WINDOWED={controles:1,disparos:1,paradas:1,reportes:1,habil:1,visitas:1};
var DEF={nombre:'Mi mina',turnoHoras:12,inicio:7,intervalo:2,dens:2.7,demo:false};
var COLS=[['hacer','Por hacer','var(--mute)'],['prog','Programado','#B8740F'],['curso','En curso','var(--accent)'],['hecho','Hecho','var(--ok)']];
var TIPOS=['Avance','Producción','Sostenimiento','Mantenimiento','Seguridad','Acción','Otro'];
var CAUSAS=['Equipo parado','Falta de explosivo','Falta de aire comprimido','Falta de agua','Ventilación / gases','Personal incompleto','Condición de roca','Acarreo / volquetes','Energía','Espera de supervisión','Otra'];
var TIPOFR=['Galería','Crucero','Chimenea','Tajo','Rampa','Pique','Otro'];
var TIPOEQ=['Perforadora (jackleg)','Jumbo','Empernador','Compresora','Winche','Locomotora','Scoop','Volquete','Bomba de agua','Ventilador','Grupo electrógeno','Otro'];
var CAUSAEQ=['Falla mecánica','Falla eléctrica','Mantenimiento programado','Falta de repuesto','Llanta / rodado','Falta de operador','Otra'];
var VIEWS=[['gerencia','Gerencia','<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'],['control','Tablero','<path d="M3 13h4l3-8 4 14 3-6h4"/>'],['plan','Plan','<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="11" rx="1"/><rect x="17" y="4" width="4" height="7" rx="1"/>'],['pizarra','Pizarra','<rect x="3" y="4" width="18" height="14" rx="1.5"/><path d="M3 9h18M9 4v14M15 4v14M8 21h8"/>'],['turno','Turno','<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'],['equipos','Equipos','<circle cx="7" cy="17" r="2.5"/><circle cx="17" cy="17" r="2.5"/><path d="M4.5 17H3V9h9l3 4h4l2 2v2h-1.5M9.5 17h5"/>'],['voladura','Per&amp;Vol','<path d="M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z"/>'],['mina','Mina','<path d="M4 20V9l8-5 8 5v11"/><path d="M9 20v-6h6v6"/>']];
/* los cuatro módulos, en el mismo orden en toda la plataforma */
var GRUPOS={plan:'Planificación',turno:'Gestión y trazabilidad',voladura:'Módulos técnicos'};

/* ================= estado ================= */
var D={config:null,pro:null,lic:null};COLL.forEach(function(c){D[c]={}});
var mode='init',db=null,U=null,me=null,meProf=null,canWrite=true,canAdmin=true,ready=false,offline=false,unsub=[];
var ui={view:'control',vTab:'reg',disFr:'',disRoca:'',disBarra:null,qaId:null,infPer:'30',infFr:'',fFrente:'',fTipo:'',fResp:'',vFiltro:'',editCard:null,editFr:null,editEq:null,parFor:null,horFor:null,focoAll:false,confirm:null,tF:null,tI:null,pzF:null,pzI:null};
var vDraft=null,profs={};

/* ================= utilidades ================= */
function $(s){return document.querySelector(s)}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7)}
function num(v){var n=parseFloat(String(v==null?'':v).replace(',','.'));return isFinite(n)?n:0}
function fx(n,d){return (Math.round(n*Math.pow(10,d))/Math.pow(10,d)).toLocaleString('es-EC',{minimumFractionDigits:d,maximumFractionDigits:d})}
function f0(n){return fx(n,0)}function f1(n){return fx(n,1)}function f2(n){return fx(n,2)}
function z(n){return String(n).padStart(2,'0')}
function ymd(d){return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())}
function addDays(s,n){var d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return ymd(d)}
function fDate(s){return new Date(s+'T12:00:00').toLocaleDateString('es-EC',{weekday:'short',day:'numeric',month:'short'})}
function ago(ts){var m=Math.round((Date.now()-ts)/60000);if(m<1)return 'ahora';if(m<60)return 'hace '+m+' min';var h=Math.round(m/60);if(h<24)return 'hace '+h+' h';return 'hace '+Math.round(h/24)+' d'}
function arr(c){return Object.keys(D[c]).map(function(k){return D[c][k]})}
function cfg(){var c=Object.assign({},DEF,D.config||{});if((!c.nombre||c.nombre==='Mi mina')&&window.__mina&&window.__mina.nombre)c.nombre=String(window.__mina.nombre);c.turnoHoras=+c.turnoHoras||12;c.inicio=+c.inicio||0;c.intervalo=+c.intervalo||2;c.dens=+c.dens||2.7;return c}
var toastT;function toast(m){var t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(function(){t.hidden=true},3600)}
function copy(text,ta){function fb(){if(ta){ta.value=text;ta.focus();ta.select()}toast('Selecciona el texto y cópialo')}try{navigator.clipboard.writeText(text).then(function(){toast('Copiado')},fb)}catch(e){fb()}}
function frente(id){return D.frentes[id]||null}
function frName(id){var f=frente(id);return f?f.nombre:'General'}
function opts(list,sel,all){return (all?'<option value="">'+esc(all)+'</option>':'')+list.map(function(x){var v=Array.isArray(x)?x[0]:x,l=Array.isArray(x)?x[1]:x;return '<option value="'+esc(v)+'"'+(String(v)===String(sel==null?'':sel)?' selected':'')+'>'+esc(l)+'</option>'}).join('')}
function frOpts(sel,all){return opts(arr('frentes').sort(function(a,b){return a.nombre.localeCompare(b.nombre)}).map(function(f){return [f.id,f.nombre]}),sel,all)}

/* ================= capa de datos ================= */
var wq={};
var wN=0;window.__structiarBusy=function(){return wN>0};
function enqueue(path,fn,undo){wN++;var p=(wq[path]||Promise.resolve()).then(fn).then(function(){return true},function(e){wErr(e);if(undo){try{undo()}catch(x){}schedule()}return false});wq[path]=p;p.then(function(){wN--});return p}
function wErr(e){var c=e&&e.code;
  if(c==='invalid_argument'){canWrite=false;document.body.classList.add('ro');toast('Tu acceso es de solo lectura. Pide al dueño que te comparta como Colaborador.')}
  else if(c==='quota_exceeded')toast('La base de la mina está llena. Borra datos antiguos o de ejemplo para seguir registrando.');
  else if(c==='revoked'){toast('Se retiró tu acceso a esta mina.')}
  else toast('No se pudo guardar: la base rechazó el registro. Recarga la página e inténtalo de nuevo; si sigue, escríbenos.');}
function clean(o){return JSON.parse(JSON.stringify(o))}
var IDRE=/^[A-Za-z0-9_-]{1,64}$/,CLS=/^(I|II|III|IV|V)$/;
var NUMF={controles:['h','i','av','t','dis','min'],disparos:['turno','barra','perf','tal','talc','kg','avance','ancho','alto'],turnos:['i'],frentes:['ancho','alto','prior','dens'],reportes:['i','pct'],unidades:['N','prior','k','n'],habil:['k'],visitas:['i','cant'],equipos:['hor','pmH','pmU']};
var STRF=['nombre','titulo','tipo','resp','nota','causa','bloq','origen','fecha','frente','equipo','col','prio','estado','cierre','inicio','fin','tareaId','por','ed','act','sig','ej','queda','seg','geol','sost','zona','unidad','hora','est','und','obs','sev','sdesc','eqe','req','area','pn','foco'];
function norm(c,o,id){if(!o||typeof o!=='object'||!IDRE.test(String(id)))return null;o.id=String(id);
  Object.keys(o).forEach(function(k){if(typeof o[k]==='string'&&o[k].length>2000)o[k]=o[k].slice(0,2000)});
  STRF.forEach(function(k){if(o[k]!=null&&typeof o[k]!=='string')o[k]=String(o[k]).slice(0,300)});
  (NUMF[c]||[]).forEach(function(k){if(o[k]!=null)o[k]=num(o[k])});
  if(c==='turnos'&&o.ing!=null){o.ing=Array.isArray(o.ing)?o.ing.filter(function(x){return x&&typeof x==='object'}).slice(0,200).map(function(x){return {id:String(x.id||'').slice(0,40),kg:Math.max(0,num(x.kg)),prod:String(x.prod==null?'':x.prod).slice(0,40),guia:String(x.guia==null?'':x.guia).slice(0,60),ts:+x.ts||0}}).filter(function(x){return x.kg>0}):[]}
  if(c==='turnos'){var p=o.plan&&typeof o.plan==='object'?o.plan:{};o.plan=Object.assign({},p,{av:num(p.av),t:num(p.t),dis:num(p.dis)})}
  if(c==='tareas'&&!COLS.some(function(x){return x[0]===o.col}))o.col='hacer';
  if(c==='frentes'){if(o.roca!=null&&!CLS.test(o.roca))delete o.roca;fixDis(o,'diseno');fixSeq(o);fixGeo(o)}
  if(c==='equipos'&&o.horL!=null)o.horL=Array.isArray(o.horL)?o.horL.filter(function(x){return Array.isArray(x)&&/^\d{4}-\d{2}-\d{2}$/.test(x[0])}).slice(-20).map(function(x){return [x[0],num(x[1])]}):[];
  if(c==='unidades')fixUni(o);if(c==='habil')fixHabil(o);
  if(c==='disparos'&&o.qa!=null){if(typeof o.qa!=='object')delete o.qa;else fixDis(o.qa,'dis')}
  return o}
/* datos anidados de otros miembros: solo números o valores de una lista cerrada (evita inyección de HTML) */
function nn(v){return v==null||v===''?null:num(v)}
function fixSeq(o){var q=o.seq;if(q==null)return;if(typeof q!=='object'||Array.isArray(q)){delete o.seq;return}var r={};Object.keys(q).forEach(function(k){var v=q[k];if(k==='antes')r.antes=v==null||v===''?null:(IDRE.test(String(v))?String(v):null);else if(k==='relleno')r.relleno=v==='no'?'no':'si';else if(/^[A-Za-z]{1,20}$/.test(k))r[k]=nn(v)});o.seq=r}
function fixGeo(o){var g=o.geo;if(g==null)return;if(typeof g!=='object'||Array.isArray(g)){delete o.geo;return}var gi=g.in;if(gi!=null){if(typeof gi!=='object'||Array.isArray(gi))delete g.in;else{var r={};Object.keys(gi).forEach(function(k){var v=gi[k];if(k==='perm')r.perm=v==='temp'?'temp':v==='perm'?'perm':null;else if(/^[A-Za-z]{1,20}$/.test(k))r[k]=nn(v)});g.in=r}}}
function fixDis(h,k){var d=h[k];if(d==null)return;if(typeof d!=='object'){delete h[k];return}
  ['N','carg','L','A','kg','fc','S','barra'].forEach(function(f){if(d[f]!=null)d[f]=num(d[f])});if(d.cls!=null&&!CLS.test(d.cls))d.cls='III'}
function L6(a){return (Array.isArray(a)?a:[]).slice(0,6).map(function(x){return String(x).slice(0,200)})}
/* put(c,o,base): guarda solo los campos que cambiaron respecto de base (la versión que la persona tenía al empezar a editar)
   o, si no hay base, respecto de lo que hay en pantalla; en la base se fusionan con la versión del servidor para no pisar lo que guardó otra persona */
function put(c,o,base){if(locked()){lockToast();return Promise.resolve(false)}uso('reg');var prev=D[c][o.id];o.ts=Date.now();if(c==='tareas')cardLife(prev,o);if(me&&!o.por)o.por=me;if(me)o.ed=me;
  var ref=base||prev,ch=null,dels=[],fin=o;
  if(prev&&ref){ch={};Object.keys(o).forEach(function(k){if(k!=='id'&&JSON.stringify(o[k])!==JSON.stringify(ref[k]))ch[k]=o[k]});Object.keys(ref).forEach(function(k){if(!(k in o)&&(k in prev))dels.push(k)});
    fin=Object.assign({},prev,ch);dels.forEach(function(k){delete fin[k]})}
  D[c][o.id]=fin;var undo=function(){if(prev)D[c][o.id]=prev;else delete D[c][o.id]};
  if(mode==='db'){var body=clean(fin);delete body.id;var r=db.doc(c+'/'+o.id);
    var p=enqueue(c+'/'+o.id,function(){return ch&&r.merge?r.merge(clean(ch),dels,body):r.set(body)},undo)}else saveLocal();schedule();return p||Promise.resolve(true)}
/* historial de cada tarjeta: creada, empezada, terminada y horas bloqueada (Kanban conectado, módulo 2) */
function cardLife(prev,o){var t=o.ts;if(!prev){if(!o.creado)o.creado=t}else{['creado','inicioTs','hechoTs','bloqDesde','bloqHoras'].forEach(function(k){if(o[k]===undefined&&prev[k]!==undefined)o[k]=prev[k]})}
  if(o.col==='curso'&&!o.inicioTs)o.inicioTs=t;
  if(o.col==='hecho'&&(!prev||prev.col!=='hecho'))o.hechoTs=t;if(o.col!=='hecho'&&o.hechoTs)delete o.hechoTs;
  var b0=prev&&prev.bloq?1:0,b1=o.bloq?1:0;if(b1&&!o.bloqDesde)o.bloqDesde=t;if(!b1&&o.bloqDesde){o.bloqHoras=(+o.bloqHoras||0)+Math.max(0,(t-o.bloqDesde)/36e5);delete o.bloqDesde}}
function patch(c,id,ch){if(!D[c][id])return;put(c,Object.assign({},D[c][id],ch))}
function del(c,id){if(locked()){lockToast();return}delete D[c][id];if(mode==='db')enqueue(c+'/'+id,function(){return db.doc(c+'/'+id).delete()});else saveLocal();schedule()}
function putCfg(ch){if(locked()){lockToast();return}D.config=Object.assign({},cfg(),ch);if(mode==='db'){var b=clean(D.config),cc=clean(ch),r=db.doc('config/mina');enqueue('config/mina',function(){return r.merge?r.merge(cc,[],b):r.set(b)})}else saveLocal();schedule()}
/* ================= licencia, opiniones y uso ================= */
function safeUrl(u){u=String(u||'');return /^https:\/\/[A-Za-z0-9.-]+(\/[^\s"'<>`]*)?$/.test(u)?u:''}
function lic(){var M=window.__mina;if(M){var C=window.STRUCTIAR_CFG||{},now=Date.now(),tf=Date.parse(M.trial_fin),pf=Date.parse(M.pro_fin),pl=M.plan,plf=M.plan_fin?Date.parse(M.plan_fin):0,
    pagado=(pl==='basico'||pl==='pro')&&plf>now,enT=now<tf,act=pl!=='baja'&&(enT||pagado),pro=pl!=='baja'&&((now<pf&&act)||(pl==='pro'&&plf>now)),finMs=pagado?plf:tf;
    return {plan:pagado?pl:(pl==='baja'?'baja':'trial'),pro:pro,venc:!act,dias:Math.ceil((finMs-now)/864e5),proDias:Math.ceil((pf-now)/864e5),proFin:new Date(pf).toLocaleDateString('es-EC',{day:'numeric',month:'long'}),fin:new Date(finMs).toISOString().slice(0,10),pago:safeUrl(C.pagoBasico),pagoPro:safeUrl(C.pagoPro),wa:safeUrl(C.wa),hosted:true}}
  var L=D.lic;if(mode!=='db'||!L||typeof L!=='object')return {plan:'full',pro:true,venc:false,dias:null};
  var t=ymd(new Date()),fin=/^\d{4}-\d{2}-\d{2}$/.test(String(L.fin||''))?String(L.fin):'',plan=L.plan==='pro'||L.plan==='basico'?L.plan:'trial';
  var dias=fin?Math.round((new Date(fin+'T12:00:00')-new Date(t+'T12:00:00'))/864e5):null;
  return {plan:plan,pro:plan!=='basico',venc:!!fin&&t>fin,dias:dias,fin:fin,pago:safeUrl(L.pago),pagoPro:safeUrl(L.pagoPro),wa:safeUrl(L.wa)}}
function locked(){var L=lic();return L.venc&&(!canAdmin||!!L.hosted)}
window.__structiarLic=function(){return lic()};
window.addEventListener('structiar-lic',function(){schedule(true)});
function lockToast(){var L=lic();toast(L.plan==='baja'?'El acceso de tu mina está en pausa. Tus datos están a salvo y se pueden ver.':L.plan==='trial'?'Tu prueba terminó. Tus datos están a salvo; activa un plan para seguir registrando.':'Tu plan venció. Renuévalo para seguir registrando.')}
function licBanner(){var L=lic();if(L.plan==='full'||!ready)return '';var btn=(L.pago?'<a class="btn sm" href="'+esc(L.pago)+'" target="_blank" rel="noopener">Pagar Básico · USD 29</a>':'')+(L.pagoPro?'<a class="btn sm" href="'+esc(L.pagoPro)+'" target="_blank" rel="noopener">Pagar Plan Pro · USD 99</a>':'')+(L.wa?'<a class="btn ghost sm" href="'+esc(L.wa)+'" target="_blank" rel="noopener">Escríbenos</a>':'');
  if(L.venc)return '<div class="banner lic end"><span><b>'+(L.plan==='baja'?'El acceso de tu mina está en pausa':L.plan==='trial'?'Tu prueba terminó':'Tu plan venció')+'.</b> Tus datos están a salvo y se pueden ver, pero no se puede registrar. Plan Básico USD 29/mes · Plan Pro USD 99/mes (Básico + USD 70).</span><span class="r">'+btn+'</span></div>';
  if(L.plan==='trial'&&L.dias!=null)return '<div class="banner lic"><span><b>Prueba gratis:</b> '+(L.dias<=1?'último día':'te quedan '+L.dias+' días')+' con todo incluido.'+(L.hosted&&L.proDias>L.dias?' Si activas tu plan, el diseño y el QAQC de Per&Vol siguen gratis hasta el '+L.proFin+'.':' También el diseño y el QAQC de Per&Vol.')+'</span><span class="r">'+(L.dias<=2?btn:'')+'</span></div>';
  if(L.plan==='basico'&&L.pro&&L.proDias>0)return '<div class="banner lic"><span><b>Diseño y QAQC de Per&Vol gratis:</b> te quedan '+L.proDias+(L.proDias===1?' día':' días')+'. Luego queda en tu plan Básico, o pasa al Plan Pro.</span><span class="r">'+(L.pagoPro?'<a class="btn sm" href="'+esc(L.pagoPro)+'" target="_blank" rel="noopener">Pasar al Plan Pro</a>':'')+(L.wa?'<a class="btn ghost sm" href="'+esc(L.wa)+'" target="_blank" rel="noopener">Escríbenos</a>':'')+'</span></div>';
  if(L.dias!=null&&L.dias<=5)return '<div class="banner lic"><span><b>Tu plan '+(L.plan==='pro'?'Pro':'Básico')+'</b> se renueva en '+Math.max(0,L.dias)+' días.</span><span class="r">'+btn+'</span></div>';
  return ''}
var DEVK='structiar-dev',dev=null,usoT=null,usoD=null;
function devId(){if(dev)return dev;try{dev=localStorage.getItem(DEVK)}catch(e){}if(!dev||!/^[a-z0-9]{8,16}$/.test(dev)){dev=Math.random().toString(36).slice(2,12);try{localStorage.setItem(DEVK,dev)}catch(e){}}return dev}
var usoBase=null;
function uso(k){if(window.__structiarUso){if(mode==='db'&&canWrite)window.__structiarUso(k);return}if(mode!=='db'||!db||!canWrite||!me||!IDRE.test(String(me)))return;var f=ymd(new Date());
  if(!usoD||usoD.fecha!==f)usoD={fecha:f,vistas:{},regs:0};
  if(k==='reg')usoD.regs++;else usoD.vistas[k]=(usoD.vistas[k]||0)+1;
  clearTimeout(usoT);usoT=setTimeout(function(){var ref=db.doc('uso/'+me);
    (usoBase?Promise.resolve(usoBase):ref.get().then(function(s){return s.exists&&s.data()&&typeof s.data().dias==='object'?s.data().dias:{}},function(){return {}})).then(function(d){
      var dias=Object.assign({},d);var prev=dias[usoD.fecha]&&usoD.fecha!==(usoBase&&usoBase.__f)?dias[usoD.fecha]:null;
      dias[usoD.fecha]={vistas:usoD.vistas,regs:usoD.regs,disp:devId()};
      Object.keys(dias).sort().slice(0,-31).forEach(function(x){delete dias[x]});usoBase=dias;
      return ref.set({dias:dias,plan:lic().plan,rol:canAdmin?'editor':canWrite?'colaborador':'lector',ts:Date.now()})}).catch(function(){})},15000)}
var fbN=0;
document.addEventListener('click',function(e){var b=e.target.closest('[data-fx]');if(!b){var st=e.target.closest('#fbStars button');if(st){fbN=+st.dataset.n;document.querySelectorAll('#fbStars button').forEach(function(x){x.classList.toggle('on',+x.dataset.n<=fbN)})}return}
  var a=b.dataset.fx,d=$('#fbDlg');
  if(a==='fbOpen'){if(mode!=='db'||!db){toast('Abre la página con tu cuenta para enviar tu opinión.');return}fbN=0;$('#fbTxt').value='';document.querySelectorAll('#fbStars button').forEach(function(x){x.classList.remove('on')});try{d.showModal()}catch(x){d.setAttribute('open','')}}
  else if(a==='fbClose'){d.close?d.close():d.removeAttribute('open')}
  else if(a==='fbSend'){var t=$('#fbTxt').value.trim().slice(0,1000);if(!fbN&&!t){toast('Elige una nota o escribe un comentario');return}
    if(window.__structiarFeedback){window.__structiarFeedback({nota:fbN||null,texto:t,vista:ui.view,plan:lic().plan,rol:canAdmin?'admin':canWrite?'colaborador':'lector'}).then(function(){toast('Gracias. Lo leemos todo')},function(){toast('No se pudo enviar. Intenta de nuevo.')});d.close?d.close():d.removeAttribute('open');return}
    if(!me||!IDRE.test(String(me))){toast('Inicia sesión para enviar tu opinión.');return}
    var ref=db.doc('feedback/'+me),it={fecha:ymd(new Date()),ts:Date.now(),nota:fbN||null,texto:t,vista:ui.view,plan:lic().plan,rol:canAdmin?'editor':canWrite?'colaborador':'lector'};
    ref.get().then(function(sn){var items=sn.exists&&sn.data()&&Array.isArray(sn.data().items)?sn.data().items:[];return ref.set({items:items.concat([it]).slice(-20),ts:Date.now()})},function(){return ref.set({items:[it],ts:Date.now()})}).then(function(){toast('Gracias. Lo leemos todo')},function(){toast('No se pudo enviar. Intenta de nuevo.')});
    d.close?d.close():d.removeAttribute('open')}});
function saveLocal(){try{localStorage.setItem(LKEY,JSON.stringify(D))}catch(e){}}
function loadLocal(){try{var r=localStorage.getItem(LKEY);if(r){var o=JSON.parse(r);if(o&&o.frentes)return o}}catch(e){}return null}
var rq=false,rFull=false;function schedule(full){if(full)rFull=true;if(rq)return;rq=true;requestAnimationFrame(function(){rq=false;var f=rFull;rFull=false;render(f)})}

/* ================= turnos ================= */
function H(){return cfg().turnoHoras}
function INT(){return cfg().intervalo}
function sNames(){return H()===8?['T1','T2','T3']:['Día','Noche']}
function sLabel(i){return 'Turno '+(sNames()[i]||'')}
function sHours(i){var a=(cfg().inicio+i*H())%24,b=(a+H())%24;return z(a)+':00–'+z(b)+':00'}
function nowShift(){var d=new Date(),h=d.getHours()+d.getMinutes()/60,rel=h-cfg().inicio,f=ymd(d);
  if(rel<0){rel+=24;var y=new Date(d);y.setDate(y.getDate()-1);f=ymd(y)}var i=Math.floor(rel/H());return {fecha:f,idx:i,horas:rel-i*H()}}
function tk(f,i){return f+'_'+i}
function tGet(f,i){return D.turnos[tk(f,i)]||{id:tk(f,i),fecha:f,i:i,plan:{av:0,t:0,dis:0},cierre:''}}
function ctrlsOf(f,i){return arr('controles').filter(function(c){return c.fecha===f&&+c.i===+i}).sort(function(a,b){return a.h-b.h})}
function shotsOf(f,i){return arr('disparos').filter(function(d){return d.fecha===f&&+d.turno===+i})}
function realOf(f,i){var sh=shotsOf(f,i),av=0;sh.forEach(function(d){av+=num(d.avance)});var cs=ctrlsOf(f,i),last=cs[cs.length-1];return {av:av,dis:sh.length,t:last?num(last.t):0,shots:sh,ctrls:cs}}
function ratioClass(r){return r>=0.95?'ok':r>=0.8?'warn':'bad'}
function prevShift(f,i){return i>0?{f:f,i:i-1}:{f:addDays(f,-1),i:24/H()-1}}
function dayTotals(f){var o={av:0,t:0,dis:0,pl:0,effs:[]};for(var i=0;i<24/H();i++){var r=realOf(f,i);o.av+=r.av;o.t+=r.t;o.dis+=r.dis;o.pl+=num(tGet(f,i).plan.av);r.shots.filter(conPerf).forEach(function(d){o.effs.push(calc(d).eff)})}o.eff=o.effs.length?avg(o.effs):null;return o}
function avg(a){return a.reduce(function(x,y){return x+y},0)/a.length}

/* ================= voladura ================= */
/* costo de cada disparo con los precios unitarios de la mina (config.costos, opcional). null si no hay precios. */
var COSTK=[['Exp','exp','Explosivo'],['Acc','acc','Accesorios'],['Perf','perf','Perforación'],['Fijo','fijo','Mano de obra y equipo']];
function precios(){var C=cfg().costos||{},p={};COSTK.forEach(function(k){p[k[1]]=Math.max(0,num(C[k[1]]))});return (p.exp||p.acc||p.perf||p.fijo)?p:null}
function costoDisp(d,p){p=p||precios();if(!p)return null;var tal=num(d.tal),talc=num(d.talc)||tal;
  var o={exp:num(d.kg)*p.exp,acc:talc*p.acc,perf:tal*num(d.perf)*p.perf,fijo:p.fijo};o.total=o.exp+o.acc+o.perf+o.fijo;o.av=num(d.avance);o.cpm=o.av>0?o.total/o.av:null;return o}
function costoSum(L){var p=precios();if(!p)return null;var s={exp:0,acc:0,perf:0,fijo:0,total:0,av:0,n:0};L.forEach(function(d){var c=costoDisp(d,p);['exp','acc','perf','fijo','total','av'].forEach(function(k){s[k]+=c[k]});s.n++});s.cpm=s.av>0?s.total/s.av:null;return s}
/* sección: la misma fórmula del diseño (motor Pro, bóveda semicircular) en registro, QAQC e informes; los tajos van rectangulares */
function secForma(frId){var f=D.frentes&&D.frentes[frId];return f&&f.tipo==='Tajo'?'rect':'herradura'}
/* densidad propia del frente (sulfuros masivos, mineral pesado); si no hay, la de la mina */
function densFr(f){var x=f?num(f.dens):0;return x>0?x:cfg().dens}
function calc(d){var perf=num(d.perf),av=num(d.avance),area=secArea(num(d.ancho),num(d.alto),secForma(d.frente)),vol=area*av,kg=num(d.kg);return {eff:perf>0?av/perf*100:0,area:area,vol:vol,ton:vol*densFr(D.frentes[d.frente]),fc:vol>0?kg/vol:0,kgm:av>0?kg/av:0}}
/* sin largo perforado no hay eficiencia: el disparo no entra en promedios ni en alertas */
function conPerf(d){return num(d.perf)>0}
function effClass(e){return e>=90?'ok':e>=85?'warn':'bad'}
function effWord(e){return e>=95?'Bueno':e>=90?'Aceptable':e>=85?'Revisar':'Problema'}

/* ================= equipos ================= */
/* Indicadores de equipos (7 días, 168 h): las horas de mantenimiento (fallas y mantenimiento programado) bajan la
   disponibilidad física; las esperas operativas (falta de operador, equipo en espera) bajan la utilización. */
var CAUSA_OPER=['Falta de operador','En espera'];function esOper(p){return p.tipo==='espera'||CAUSA_OPER.indexOf(p.causa)>=0}
/* MTBF y MTTR solo con fallas (correctivo): el mantenimiento programado baja la disponibilidad pero no es una falla */
function esProg(p){return p.causa==='Mantenimiento programado'}
function eqKpi(eqId){var to=Date.now(),from=to-7*864e5,HT=168,HM=0,HP=0,HE=0,nF=0;arr('paradas').forEach(function(p){if(p.equipo!==eqId)return;var a=Math.max(new Date(p.inicio).getTime(),from),b=Math.min(p.fin?new Date(p.fin).getTime():to,to);if(b<=a)return;var hh=(b-a)/36e5;if(esOper(p))HE+=hh;else{HM+=hh;if(esProg(p))HP+=hh;else nF++}});
  HM=Math.min(HT,HM);HP=Math.min(HM,HP);HE=Math.min(HT-HM,HE);var HD=HT-HM,HO=HD-HE,HC=HM-HP;return {HT:HT,HM:HM,HP:HP,HC:HC,HE:HE,HO:HO,nF:nF,DF:HD/HT,UT:HD>0?HO/HD:0,MTTR:nF?HC/nF:null,MTBF:nF?HO/nF:null}}
function downHours(eqId,from,to){var h=0;arr('paradas').forEach(function(p){if(p.equipo!==eqId||esOper(p))return;var a=Math.max(new Date(p.inicio).getTime(),from),b=Math.min(p.fin?new Date(p.fin).getTime():Date.now(),to);if(b>a)h+=(b-a)/3600000});return h}
function availability(eqId){return eqKpi(eqId).DF}
var EST={op:['Operativo','ok'],rep:['Parado','bad'],std:['En espera','n']};

/* ================= datos de ejemplo ================= */
function genDemo(){
  var out={config:{nombre:'Mina ejemplo · Veta Esperanza',turnoHoras:12,inicio:7,intervalo:2,dens:2.7,demo:true,costos:{exp:4.5,acc:2.5,perf:3,fijo:120}}};COLL.forEach(function(c){out[c]=[]});
  var savedCfg=D.config;D.config=out.config;var now=nowShift(),today=now.fecha;D.config=savedCfg;out.config.polv={kg:300,fecha:addDays(today,-6)};
  var fr=[['Galería 2 Veta Esperanza N','Galería',2.0,2.2],['Crucero 120 Sur','Crucero',2.4,2.4],['Chimenea 3','Chimenea',1.5,1.5],['Tajo 1 Veta María','Tajo',1.2,1.8]];
  var RK=['III','II','IV','III'],MT=[40,40,15,0],mes=today.slice(0,7);
  var PZX=[[1,'Mineral','Pernos 1,8 m + malla'],[1,'Estéril','Pernos 1,8 m'],[2,'Mineral','Puntales + enrejado'],[3,'Mineral','Puntales']];
  var F=fr.map(function(x,j){var o={id:'demo-fr'+j,nombre:x[0],tipo:x[1],ancho:x[2],alto:x[3],activo:true,roca:RK[j],prior:PZX[j][0],geol:PZX[j][1],sost:PZX[j][2],demo:true};if(MT[j]){o.metas={};o.metas[mes]=MT[j]}var eg=engine(o,RK[j],Object.assign({},PRO_DEF,{barra:x[1]==='Chimenea'?5:6}));o.diseno=designSnap(eg);out.frentes.push(o);return o});
  var pat=[[0,1.80,1.70,14],[1,1.80,1.64,17],[2,1.50,1.40,6],[0,1.80,1.68,14],[1,1.80,1.60,17]];
  var causes=['Falta de aire comprimido','Equipo parado','Acarreo / volquetes','Falta de agua','Ventilación / gases','Equipo parado','Personal incompleto'];
  var t0=Date.now(),n=0;
  for(var d=-6;d<=0;d++){var f=addDays(today,d);
    for(var i=0;i<2;i++){if(d===0&&i>now.idx)continue;
      var tt={id:tk(f,i),fecha:f,i:i,plan:{av:3.4,t:36,dis:2},cierre:'',demo:true};
      /* polvorín: conteo físico al inicio de la semana y dos ingresos con guía */
      if(i===0&&(d===-5||d===-2))tt.ing=[{id:'demo-ing'+d,kg:d===-5?400:350,prod:d===-5?'Emulsión':'Dinamita',guia:d===-5?'GR-0412':'GR-0418',ts:t0-((-d)*24)*3600000}];
      out.turnos.push(tt);
      if(d===0&&i===now.idx)continue;
      var picks=((d+6)*2+i)%3===0?[pat[(d+6)%5],pat[(d+7)%5],pat[(d+8)%5]]:[pat[(d+6+i)%5],pat[(d+8+i)%5]],av=0;
      picks.forEach(function(p,j){var fz=F[p[0]],jit=((d*7+i*3+j*5)%5-2)*0.03,a=Math.max(0.9,+(p[2]+jit).toFixed(2));av+=a;n++;
        var ds=fz.diseno,tal=ds.N+((n%3)-1),kgv=+(ds.kg*(0.95+(n%5)*0.06)).toFixed(1),shot={id:'demo-d'+n,fecha:f,turno:i,frente:fz.id,barra:ds.barra,perf:p[1],tal:tal,talc:ds.carg+((n%3)-1),kg:kgv,avance:a,ancho:fz.ancho,alto:fz.alto,nota:'',ts:t0-((-d)*24+(1-i)*12)*3600000+j*600000,demo:true};
        if(n%4!==0){var ob=0.04+(n%5)*0.03;shot.qa={tal:tal,Lm:+(p[1]-(n%5===0?0.12:0)).toFixed(2),fall:n%7===0?1:(n%11===0?2:0),anchoR:+(fz.ancho*Math.sqrt(1+ob)).toFixed(2),altoR:+(fz.alto*Math.sqrt(1+ob)).toFixed(2),par:n%6===0?'Regular':'Bien',frag:n%9===0?'Bancos':(n%4===1?'Regular':'Buena'),obs:'',dis:ds,tsq:shot.ts+3600000}}
        out.disparos.push(shot)});
      var cz=causes[(d+6+i)%causes.length];
      out.controles.push({id:'demo-c'+f+i,fecha:f,i:i,h:12,av:+av.toFixed(2),t:30+((d+i+8)%4)*3,dis:picks.length,causa:cz,min:30+((d+6)*7+i*11)%5*15,nota:'',ts:t0-((-d)*24+(1-i)*12-12)*3600000,demo:true});
    }}
  var shot={id:'demo-dnow',fecha:today,turno:now.idx,frente:F[1].id,barra:6,perf:1.80,tal:26,talc:24,kg:17,avance:1.42,ancho:2.4,alto:2.4,nota:'Arranque quedó con 10 cm sin romper',ts:t0-40*60000,demo:true};
  out.disparos.push(shot);
  /* programa semanal (como lo deja «Programar semana»): días pasados cerrados y hoy en curso.
     La chimenea no tiene programa: sus disparos salen como «fuera de programa» en la adherencia. */
  [[0,3.4,2],[1,3.2,2]].forEach(function(q){var fz=F[q[0]];for(var dd=-6;dd<=4;dd++){var fd=addDays(today,dd),ts=t0-Math.max(0,-dd)*864e5;
    out.tareas.push({id:'pl-'+fz.id+'-'+fd,titulo:'Avance '+fz.nombre+' · '+q[2]+' disparos',frente:fz.id,tipo:'Avance',fecha:fd,plan:{m:q[1],n:q[2]},col:dd<0?'hecho':dd?'prog':'curso',resp:'Jefe de guardia',prio:'P2',bloq:'',
      origen:'Plan del mes: meta '+MT[q[0]]+' m · ciclo perforar, cargar, ventilar, limpiar, sostener',ts:ts,creado:ts-864e5,hechoTs:dd<0?ts:undefined,demo:true})}});
  /* pizarra de frentes: ayer completo y hoy hasta el turno actual; el turno actual con dos frentes reportados */
  (function(){var CY=['Perforar','Cargar','Disparar','Rezagar','Sostener'],EJ={Perforar:'1,8 m perforados, 28 taladros',Cargar:'17 kg cargados',Disparar:'Disparo de 1,6 m',Rezagar:'Rezaga completa',Sostener:'6 pernos y malla'},Q={Perforar:'Queda perforado, listo para cargar',Cargar:'Cargado y amarrado',Disparar:'Ventilando',Rezagar:'Frente limpio',Sostener:'Falta un paño de malla'};
    var nt=2,k=0;for(var dd=-1;dd<=0;dd++){var fd=addDays(today,dd);for(var ii=0;ii<nt;ii++){if(dd===0&&ii>now.idx)continue;F.forEach(function(fz,j){if(dd===0&&ii===now.idx&&j>1)return;
      var st=(k+ii+j*2+(dd+1)*nt)%5,act=CY[st],par=j===2&&dd===-1&&ii===1,pc=act==='Sostener'&&j===3?60:100;
      out.reportes.push({id:fd+'_'+ii+'_'+fz.id,fecha:fd,i:ii,frente:fz.id,act:par?'Parado':act,pct:par?100:pc,ej:par?'':EJ[act],queda:par?'Sin agua para perforar':Q[act],sig:par?act:pc<100?act:CY[(st+1)%5],causa:par?'Falta de agua':'',seg:j===0&&dd===0&&ii===0?'Roca suelta en la corona, se desató':'',ts:t0-((-dd)*24+(nt-ii))*3600000,demo:true})})}}})();
  out.controles.push({id:'demo-cn2',fecha:today,i:now.idx,h:2,av:0,t:5,dis:0,causa:'',min:0,nota:'',ts:t0-3*3600000,demo:true});
  out.controles.push({id:'demo-cn4',fecha:today,i:now.idx,h:4,av:1.42,t:9,dis:1,causa:'Falta de agua',min:60,nota:'Bomba del nivel 120 parada',tareaId:'demo-t8',ts:t0-90*60000,demo:true});
  function T(id,t,fr,tipo,col,resp,dd,prio,ex){var o={id:'demo-'+id,titulo:t,frente:fr,tipo:tipo,col:col,resp:resp,fecha:addDays(today,dd),prio:prio,bloq:'',origen:'',ts:t0-dd*3600000,demo:true};Object.assign(o,ex||{});out.tareas.push(o)}
  T('t1','Perforar y volar Galería 2 (2 disparos)',F[0].id,'Avance','curso','Perforista J. Rivera',0,'P1');
  T('t2','Volar Crucero 120 y desatar',F[1].id,'Avance','curso','Perforista M. Tapia',0,'P1');
  T('t3','Sostener con puntales Tajo 1',F[3].id,'Sostenimiento','prog','Enmaderador',1,'P2');
  T('t4','Cambiar manguera de aire en Chimenea 3',F[2].id,'Mantenimiento','hacer','Mecánico',1,'P2');
  T('t5','Reponer explosivo en polvorín',null,'Producción','hacer','Jefe de mina',0,'P1',{bloq:'Proveedor entrega el viernes'});
  T('t6','Revisar desatado en Chimenea 3',F[2].id,'Seguridad','prog','Supervisor',0,'P1');
  T('t7','Limpieza de mineral Tajo 1 a tolva',F[3].id,'Producción','hecho','Carretilleros',-1,'P2');
  T('t8','Reparar bomba de agua nivel 120',F[1].id,'Acción','hacer','Mecánico',0,'P1',{origen:'Desvío del control de las 4 h: Falta de agua'});
  var wk=(function(){var d=new Date(today+'T12:00:00');return addDays(today,6-(d.getDay()+6)%7)})(),wd=Math.round((new Date(wk+'T12:00:00')-new Date(today+'T12:00:00'))/864e5);
  [[0,5,8.5],[1,4,6.4],[2,3,4.2]].forEach(function(w){T('tw'+w[0],'Avance de la semana '+F[w[0]].nombre,F[w[0]].id,'Avance','prog','',wd,'P2',{plan:{n:w[1],m:w[2]}})});
  T('t9','Retirar barricada vieja',F[3].id,'Acción','hacer','Supervisor',-4,'P2',{origen:'Pizarra de frentes',creado:t0-4*864e5});
  /* habilitación de producción: tres tipos distintos, una rezaga adicional por roca mala y una unidad S/M */
  (function(){var y=addDays(today,-1),ni=now.idx,pI=ni>0?ni-1:1,pF=ni>0?today:y;
    function L(c,f,i,e,x){return {f:f,i:i,c:c,e:e||'ok',x:x?1:0}}
    out.unidades.push({id:'demo-u1',nombre:'Cámara 3 Nv 2',tipo:'Cámara',zona:'Nivel 2',N:10,prior:1,activo:true,k:4,n:3,seqP:[],sm:{},demo:true,
      cur:{seq:['T','P','C','V','VE','D','R','S'],ini:y,st:{0:{e:'ok',nota:'',f:y,i:0},1:{e:'ok',nota:'',f:y,i:0},2:{e:'ok',nota:'',f:y,i:1},3:{e:'ok',nota:'',f:y,i:1},4:{e:'ok',nota:'',f:pF,i:pI},5:{e:'ok',nota:'',f:pF,i:pI},6:{e:'ok',nota:'Rezaga completa',f:today,i:ni}},
        ex:[{c:'R',tras:6,mot:'Roca de mala calidad / caída',e:'p',nota:'Cayó material de la corona, entra el scoop otra vez',f:today,i:ni}]},
      log:[L('T',y,0),L('P',y,0),L('C',y,1),L('V',y,1),L('VE',pF,pI),L('D',pF,pI),L('R',today,ni),L('R',today,ni,'p',1)]});
    out.unidades.push({id:'demo-u2',nombre:'Veta Norte T2',tipo:'Veta (corte y relleno)',zona:'Nivel 3',N:8,prior:1,activo:true,k:2,n:1,seqP:[],sm:{},demo:true,
      cur:{seq:['P','C','V','VE','D','R','S','RL'],ini:pF,st:{0:{e:'ok',nota:'26 taladros',f:pF,i:pI},1:{e:'p',nota:'Falta cargar el arranque',f:today,i:ni}},ex:[]},
      log:[L('P',pF,pI),L('C',today,ni,'p')]});
    var smk={};smk[pF+'_'+pI]={c:'Falta de aire comprimido',nota:''};smk[today+'_'+ni]={c:'Falta de aire comprimido',nota:'Compresora en reparación'};
    out.unidades.push({id:'demo-u3',nombre:'BL 210 Nv 1',tipo:'Barrenos largos',zona:'Nivel 1',N:12,prior:2,activo:true,k:6,n:5,seqP:[],sm:smk,demo:true,
      cur:{seq:['T','PBL','C','V','VE','R'],ini:y,st:{0:{e:'ok',nota:'Fila 6 marcada',f:y,i:0},1:{e:'x',nota:'Sin aire para la perforadora',f:y,i:1}},ex:[]},
      log:[L('T',y,0),L('PBL',y,1,'x')]});
    out.unidades.push({id:'demo-u4',nombre:'Banco 1 Nv 4',tipo:'Banco / rebaje',zona:'Nivel 4',N:0,prior:3,activo:true,k:1,n:0,seqP:['P','C','V','R'],sm:{},demo:true,cur:null,log:[]});
    out.habil.push({id:'demo-u1_3',unidad:'demo-u1',k:3,fecha:addDays(today,-3),ini:addDays(today,-5),seq:['T','P','C','V','VE','D','R','S'],st:{0:{e:'ok',nota:'',f:addDays(today,-5),i:0},1:{e:'ok',nota:'',f:addDays(today,-5),i:0},2:{e:'ok',nota:'',f:addDays(today,-5),i:1},3:{e:'ok',nota:'',f:addDays(today,-5),i:1},4:{e:'ok',nota:'',f:addDays(today,-4),i:0},5:{e:'ok',nota:'',f:addDays(today,-4),i:0},6:{e:'ok',nota:'',f:addDays(today,-4),i:1},7:{e:'na',nota:'Roca II, sin sostenimiento',f:addDays(today,-3),i:0}},ex:[],demo:true});
  })();
  var E=[['Perforadora JL-01','Perforadora (jackleg)','op',F[0].id],['Perforadora JL-02','Perforadora (jackleg)','op',F[1].id],['Compresora 375 cfm','Compresora','op',null],['Winche Chimenea 3','Winche','op',F[2].id],['Bomba nivel 120','Bomba de agua','rep',F[1].id],['Locomotora L-1','Locomotora','std',null]];
  E.forEach(function(e,j){out.equipos.push({id:'demo-e'+j,nombre:e[0],tipo:e[1],estado:e[2],frente:e[3],nota:'',ts:t0-j*1000,demo:true})});
  [[2,4825,250,4590,9],[3,1310,500,1100,5]].forEach(function(q){Object.assign(out.equipos[q[0]],{hor:q[1],pmH:q[2],pmU:q[3],horL:[-12,-8,-4,0].map(function(k){return [addDays(today,k),q[1]+k*q[4]]})})});
  function P(id,eq,hAgo,dur,causa){var a=new Date(t0-hAgo*3600000);out.paradas.push({id:'demo-p'+id,equipo:'demo-e'+eq,inicio:a.toISOString(),fin:dur==null?null:new Date(a.getTime()+dur*3600000).toISOString(),causa:causa,fecha:ymd(a),ts:a.getTime(),demo:true})}
  P(1,2,130,5,'Falla mecánica');P(2,0,80,3,'Mantenimiento programado');P(3,3,50,7,'Falta de repuesto');P(4,1,30,2,'Falla mecánica');P(5,4,2.5,null,'Falla eléctrica');P(6,2,20,4,'Falla eléctrica');
  return out;
}
function applyLocal(o){D.config=o.config;COLL.forEach(function(c){D[c]={};(o[c]||[]).forEach(function(x){D[c][x.id]=x})})}
async function writeDemoDb(){
  var o=genDemo(),jobs=[];COLL.forEach(function(c){o[c].forEach(function(x){jobs.push([c,x])})});
  toast('Cargando ejemplo: '+jobs.length+' registros…');
  putCfg(o.config);
  for(var k=0;k<jobs.length;k+=6){await Promise.all(jobs.slice(k,k+6).map(function(j){var b=clean(j[1]);delete b.id;D[j[0]][j[1].id]=j[1];return db.doc(j[0]+'/'+j[1].id).set(b).catch(wErr)}));schedule()}
  toast('Ejemplo cargado. Bórralo cuando empieces con tus datos.');
}
async function clearDemo(){
  var jobs=[];COLL.forEach(function(c){arr(c).forEach(function(x){if(x.demo)jobs.push([c,x.id])})});
  jobs.forEach(function(j){delete D[j[0]][j[1]]});
  if(mode==='db'){for(var k=0;k<jobs.length;k+=6){await Promise.all(jobs.slice(k,k+6).map(function(j){return db.doc(j[0]+'/'+j[1]).delete().catch(wErr)}))}}
  var c=cfg();if(c.demo){c.demo=false;if(/ejemplo/i.test(c.nombre))c.nombre='Mi mina';putCfg(c)}else if(mode!=='db')saveLocal();
  ui.tF=null;vDraft=null;schedule(true);toast('Datos de ejemplo borrados. Agrega tus frentes en Mina.');
}

/* ================= marco ================= */
function navHTML(lado){return VIEWS.filter(function(v){return v[0]!=='gerencia'}).map(function(v){var on=ui.view===v[0]||(v[0]==='control'&&ui.view==='gerencia');return (lado&&GRUPOS[v[0]]?'<h6>'+GRUPOS[v[0]]+'</h6>':'')+(lado&&v[0]==='mina'?'<h6>Configuración</h6>':'')+'<a href="#'+v[0]+'" data-v="'+v[0]+'"'+(on?' class="on" aria-current="page"':'')+'><svg viewBox="0 0 24 24" aria-hidden="true">'+v[2]+'</svg><span>'+v[1]+'</span></a>'+(v[0]==='voladura'?'<a class="hostedOnly" href="vent/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h8a2.500 2.500 0 1 1-2.500 2.500"/></svg><span>'+(lado?'Ventilación <i>beta</i>':'Ventil.')+'</span></a>':'')}).join('')}
function setView(v){if(!VIEWS.some(function(x){return x[0]===v}))v='control';if(ui.view!==v||ready)uso(v);ui.view=v;ui.confirm=null;
  document.querySelectorAll('section.view').forEach(function(s){s.hidden=!ready||s.id!=='v-'+v});render(true);window.scrollTo(0,0)}
function render(full){
  $('#sNav').innerHTML=navHTML(1);$('#bNav').innerHTML=navHTML();
  $('#loading').hidden=ready;
  document.querySelectorAll('section.view').forEach(function(s){s.hidden=!ready||s.id!=='v-'+ui.view});
  document.body.classList.toggle('ro',!canWrite||locked());
  renderFrame();
  if(!ready)return;
  var v=ui.view;
  try{if(v==='gerencia')renderGer();else if(v==='control')renderControl();else if(v==='pizarra')renderPz(full);else if(v==='plan')renderPlan(full);else if(v==='turno')renderTurno(full);else if(v==='voladura')renderVol(full);else if(v==='equipos')renderEq(full);else renderMina(full);}catch(e){console.error(e);toast('Un registro dañado impidió mostrar esta sección. Avisa al administrador.')}
}
['structiar-pend','online','offline'].forEach(function(ev){window.addEventListener(ev,function(){if(ready)try{renderFrame()}catch(e){}})});
function renderFrame(){
  var c=cfg(),n=nowShift(),p=Math.min(100,n.horas/H()*100);
  var chip=esc(sLabel(n.idx))+' · h '+Math.min(H(),Math.floor(n.horas)+1)+'/'+H()+'<i style="--p:'+p.toFixed(0)+'%"></i>';
  $('#mChip').innerHTML=chip;$('#mMina').textContent=c.nombre;
  $('#sMina').innerHTML=esc(c.nombre)+'<small>'+esc(sLabel(n.idx))+' · '+sHours(n.idx)+'</small>';
  var s=$('#sSync');
  /* estado de la conexión, visible también en el celular: registros guardados en el equipo que aún no llegan a la base */
  var pend=mode==='db'&&window.__structiarPend?window.__structiarPend():0,sinRed=offline||!navigator.onLine,nb=$('#netBar'),pl=pend===1?'1 registro':pend+' registros';
  if(nb){var nt=mode!=='db'?'':sinRed?'<span><b>Sin señal.</b> '+(pend?pl+' guardado'+(pend>1?'s':'')+' en este equipo; se envía'+(pend>1?'n':'')+' solo'+(pend>1?'s':'')+' al volver la conexión. No cierres sesión.':'Puedes seguir registrando: se guarda en este equipo y se envía al volver la conexión.')+'</span>':pend?'<span><b>Enviando '+pl+'…</b> No cierres sesión hasta que termine.</span>':'';
    nb.hidden=!nt;nb.className='netbar'+(!sinRed&&pend?' send':'');if(nb.innerHTML!==nt)nb.innerHTML=nt}
  if(mode==='db'){s.className='sync '+(sinRed||pend?'off':'live');s.textContent=sinRed?'Sin conexión'+(pend?' · '+pl+' por enviar':': mostrando lo último guardado'):pend?'Enviando '+pl+'…':'Compartido en tiempo real'}
  else if(mode==='local'){s.className='sync off';s.textContent='Solo en este equipo'}else{s.className='sync';s.textContent='Conectando…'}
  var w=$('#sWho');if(meProf){w.innerHTML='<img alt="" src="'+esc(meProf.avatarUrl)+'"><span></span>';w.querySelector('span').textContent=(meProf.name||'Tú')+(canAdmin?' · Administrador':canWrite?' · Colaborador':' · Lector')}else w.textContent='';
  var b='';
  if(ready&&cfg().demo)b='<div class="banner"><span><b>Datos de ejemplo.</b> Así se ve una mina con una semana de trabajo.'+(mode==='db'?' Todos los que abren esta página los ven.':'')+'</span>'+((mode!=='db'||canAdmin)?(ui.confirm==='demo'?'<span class="confirm"><span>¿Borrar el ejemplo?</span><button class="btn danger sm" data-act="doClearDemo">Sí, borrar</button><button class="btn ghost sm" data-act="noConfirm">No</button></span>':'<button class="btn sm" data-act="askClearDemo">Empezar con mi mina</button>'):'')+'</div>';
  else if(ready&&mode==='db'&&!arr('frentes').length&&!arr('disparos').length)b='<div class="banner"><span><b>Mina nueva.</b> Agrega tus frentes y equipos en Mina'+(canAdmin&&!window.__mina?', o carga una semana de ejemplo para ver cómo funciona':'')+'.</span><a class="btn sm" href="#mina">Configurar mina</a>'+(canAdmin&&!window.__mina?'<button class="btn ghost sm" data-act="loadDemo">Cargar ejemplo</button>':'')+'</div>';
  if(ready&&mode==='local'&&window.__noteLocal)b+='<div class="banner warn"><span>'+esc(window.__noteLocal)+'</span></div>';
  if(ready&&offline&&mode==='db')b+='<div class="banner warn"><span>No hay conexión con la base. Lo que registres se guarda y se envía al volver la señal.</span></div>';
  b=licBanner()+b;
  $('#banner').innerHTML=b;
}

/* ================= CONTROL ================= */
function spark(vals){var v=vals.map(function(x){return x==null?0:x}),mx=Math.max.apply(null,v.concat([0.0001])),W=100,Hh=28,n=v.length;
  var pts=v.map(function(x,i){return [(i/(n-1))*W,Hh-3-(x/mx)*(Hh-6)]});
  var line=pts.map(function(p){return p[0].toFixed(1)+','+p[1].toFixed(1)}).join(' ');
  var last=pts[pts.length-1];
  return '<svg class="spark" viewBox="0 0 '+W+' '+Hh+'" preserveAspectRatio="none" aria-hidden="true"><polygon class="a" points="0,'+Hh+' '+line+' '+W+','+Hh+'"/><polyline class="l2" points="'+line+'" vector-effect="non-scaling-stroke"/><circle class="d" cx="'+last[0].toFixed(1)+'" cy="'+last[1].toFixed(1)+'" r="2.2"/></svg>'}
/* ---------- primeros pasos: una mina nueva ve su primer resultado en 5 minutos ---------- */
function onbKey(){var m=window.__mina&&window.__mina.id;return 'sm-onb-'+(m||'local')}
function onbOff(){try{return localStorage.getItem(onbKey())==='1'}catch(e){return false}}
function onbPasos(){var n=nowShift(),t=D.turnos[tk(n.fecha,n.idx)],metas=arr('turnos').some(function(x){return num(x.plan&&x.plan.av)>0});
  return [{k:'fr',ok:arr('frentes').length>0},{k:'meta',ok:metas||!!(t&&num(t.plan&&t.plan.av)>0)},{k:'dis',ok:arr('disparos').length>0}]}
function renderOnb(){var el=$('#cOnb');if(!el)return;var P=onbPasos(),hechos=P.filter(function(p){return p.ok}).length;
  if(!canWrite||cfg().demo||onbOff()||hechos===3){el.hidden=true;el.innerHTML='';return}
  if(el.contains(document.activeElement)&&/INPUT|SELECT/.test(document.activeElement.tagName))return;
  var fr=arr('frentes')[0],n=nowShift();
  function li(i,ok,tit,cuerpo){return '<li class="'+(ok?'ok':'')+'"><span class="n">'+(ok?'✓':i)+'</span><div><b>'+tit+'</b>'+(ok?'':cuerpo)+'</div></li>'}
  el.hidden=false;el.innerHTML='<div class="ph"><h3>Primeros pasos · '+hechos+' de 3</h3><button class="r btn ghost sm" type="button" data-act="onbOff">Ocultar</button></div>'+
   '<p class="note" style="margin:0">Tres pasos y ves el resultado de tu primer turno.</p><ol>'+
   li(1,P[0].ok,'Crea tu primer frente','<div class="row"><input id="onbFrN" maxlength="80" placeholder="Ej.: Galería 2 Norte"><input id="onbFrA" type="number" step="0.1" min="0" placeholder="Ancho m"><input id="onbFrH" type="number" step="0.1" min="0" placeholder="Alto m"><button class="btn sm" type="button" data-act="onbFr">Crear frente</button></div>')+
   li(2,P[1].ok,'Pon la meta de este turno','<div class="row"><input id="onbMeta" type="number" step="0.1" min="0" placeholder="Avance en m"><button class="btn sm" type="button" data-act="onbMeta">Guardar meta</button><span class="note">'+esc(sLabel(n.idx))+' de hoy</span></div>')+
   li(3,P[2].ok,'Registra tu primer disparo','<div class="row"><a class="btn sm" href="#voladura"'+(fr?'':' aria-disabled="true"')+'>Ir a Per&Vol</a><span class="note">largo perforado y avance medido: la app calcula la eficiencia</span></div>')+
   '</ol>'}
function onbFr(){var nm=$('#onbFrN').value.trim(),a=num($('#onbFrA').value),h=num($('#onbFrH').value);if(!nm){toast('Escribe el nombre del frente');$('#onbFrN').focus();return}
  if(!(a>0)||!(h>0)||a>30||h>30){toast('Escribe ancho y alto en metros');$('#onbFrA').focus();return}
  put('frentes',{id:uid(),nombre:nm.slice(0,80),tipo:'Galería',ancho:a,alto:h,activo:true});vDraft=null;toast('Frente creado');if(document.activeElement)document.activeElement.blur();renderOnb()}
function onbMeta(){var v=num($('#onbMeta').value);if(!(v>0)||v>500){toast('Escribe la meta de avance en metros');$('#onbMeta').focus();return}
  var n=nowShift(),t=Object.assign({},tGet(n.fecha,n.idx));t.plan=Object.assign({av:0,t:0,dis:0},t.plan||{},{av:v});put('turnos',t);toast('Meta guardada');if(document.activeElement)document.activeElement.blur();renderOnb()}
/* focos de riesgo: reglas en focos.js */
function focos(){return FOCOS.riesgo({frentes:arr('frentes'),visitas:arr('visitas'),reportes:arr('reportes'),disparos:arr('disparos'),controles:arr('controles'),tareas:arr('tareas'),turnos:arr('turnos'),unidades:arr('unidades')},
  {hoy:nowShift().fecha,sobre:function(d){return qaEval(d).fails.some(function(c){return c.k==='ob'})},gas:function(g){return gasEval(g).fuera}})}
function focoN(k){return k==='mina'?'Toda la mina':k.slice(0,3)==='fr:'?frName(k.slice(3)):((D.unidades[k.slice(3)]||{}).nombre||'Unidad')}
var FNIV={bad:'Atender hoy',warn:'Se acumula',n:'Vigilar'};
function focoTxt(x){return x.tipo+(x.n>1?' ×'+x.n:'')}
function renderFocos(){var L=focos(),todo=ui.focoAll,M=todo?L:L.slice(0,4);
  $('#cFocos').innerHTML=L.length?'<ul class="alerts">'+M.map(function(g){var a=g.acc,late=a&&a.fecha&&a.fecha<nowShift().fecha;return '<li class="'+g.niv+'"><div style="flex:1;min-width:0"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b>'+esc(focoN(g.k))+'</b><span class="pill '+g.niv+'">'+FNIV[g.niv]+'</span></div>'+
     '<div style="margin-top:3px">'+g.sen.map(function(x){return '<div><b style="font-weight:600">'+esc(focoTxt(x))+'</b>'+(x.txt?': '+esc(x.txt.slice(0,140)):'')+' <span class="mute">· '+fDate(x.fecha)+'</span></div>'}).join('')+'</div>'+
     (a?'<div style="margin-top:5px">Acción abierta'+(a.resp?' · '+esc(a.resp):' · <span style="color:var(--bad)">sin responsable</span>')+(a.fecha?' · <span'+(late?' style="color:var(--bad)"':'')+'>'+(late?'vencida ':'para ')+fDate(a.fecha)+'</span>':'')+' <button class="btn ghost sm" type="button" data-act="focoVer" data-id="'+esc(a.id)+'">Ver</button></div>':
       canWrite&&g.niv!=='n'?'<div style="margin-top:6px"><button class="btn sm w" type="button" data-act="focoAcc" data-id="'+esc(g.k)+'">Crear acción</button></div>':'')+'</div></li>'}).join('')+'</ul>'+
     (L.length>4?'<button class="btn ghost sm" type="button" data-act="focoAll" style="margin-top:8px">'+(todo?'Ver menos':'Ver los '+L.length)+'</button>':'')+
     '<p class="note" style="margin:10px 0 0">Junta hallazgos, tiros fallados, sobrerotura, gases y tareas vencidas. Al marcar la acción como hecha, el foco se cierra. Sin señales no significa sin riesgo: depende de lo que se registre.</p>':
    '<div class="empty">Sin señales registradas en 7 días. Salen de las visitas, la pizarra, el QAQC y el inicio de turno.</div>'}
function mantTxt(m){if(!m)return '';var v=f0(Math.abs(m.falta))+' h';return m.falta<=0?'Vencido hace '+v:'Faltan '+v+(m.dias!=null?' · unos '+f0(m.dias)+' día'+(Math.round(m.dias)===1?'':'s'):'')}
function renderControl(){renderFocos();renderOnb();
  var n=nowShift(),t=tGet(n.fecha,n.idx),r=realOf(n.fecha,n.idx),frac=Math.max(n.horas,0.5)/H();
  $('#cEye').textContent='Centro de control · '+fDate(n.fecha);$('#cTitle').textContent=sLabel(n.idx)+' · '+sHours(n.idx);
  var days=[];for(var d=-6;d<=0;d++)days.push(dayTotals(addDays(n.fecha,d)));
  function k(lbl,real,plan,unit,dec,sp){var exp=plan*Math.min(1,frac),cls=plan>0?ratioClass(exp>0?real/exp:1):'';
    return '<div class="kpi '+cls+'"><div class="l">'+lbl+'</div><div class="v">'+(dec?f1(real):f0(real))+'<small>'+unit+(plan>0?' / '+(dec?f1(plan):f0(plan)):'')+'</small></div><div class="s">'+(plan>0?'A esta hora: '+(dec?f1(exp):f0(exp))+' '+unit:'Sin meta: fíjala en Turno')+'</div>'+spark(sp)+'</div>'}
  var effs=r.shots.filter(conPerf).map(function(x){return calc(x).eff}),em=effs.length?avg(effs):null,wk=[].concat.apply([],days.map(function(x){return x.effs})),wm=wk.length?avg(wk):null;
  var eqs=arr('equipos'),op=eqs.filter(function(e){return e.estado==='op'}).length,rep=eqs.filter(function(e){return e.estado==='rep'}).length;
  $('#cKpis').innerHTML=k('Avance',r.av,num(t.plan.av),'m',1,days.map(function(x){return x.av}))+k('Extracción',r.t,num(t.plan.t),'t',0,days.map(function(x){return x.t}))+k('Disparos',r.dis,num(t.plan.dis),'',0,days.map(function(x){return x.dis}))+
    '<div class="kpi '+(em!=null?effClass(em):'')+'"><div class="l">Eficiencia de voladura</div><div class="v">'+(em!=null?f0(em):'–')+'<small>%</small></div><div class="s">Promedio semana: '+(wm!=null?f0(wm)+' %':'–')+'</div>'+spark(days.map(function(x){return x.eff}))+'</div>'+
    '<div class="kpi '+(eqs.length?(rep?'bad':'ok'):'')+'"><div class="l">Equipos operativos</div><div class="v">'+op+'<small>de '+eqs.length+'</small></div><div class="s">'+(rep?rep+' parado'+(rep>1?'s':''):'Ninguno parado')+'</div></div>';
  /* curva */
  curve('#cCurve',t,r.ctrls,n.horas);
  $('#cCurveSub').textContent=num(t.plan.av)>0?f1(r.av)+' de '+f1(num(t.plan.av))+' m':'sin meta de avance';
  /* atención */
  var al=[],nextH=Math.floor(n.horas/INT())*INT();
  if(!num(t.plan.av)&&!num(t.plan.t))al.push(['warn','El turno no tiene meta. <a href="#turno">Fíjala en Turno</a>.']);
  if(nextH>0&&!r.ctrls.some(function(c){return c.h>=nextH}))al.push(['warn','Falta el control de la hora '+nextH+'. <a href="#turno">Regístralo</a>.']);
  r.ctrls.forEach(function(c){if(c.causa&&!c.tareaId)al.push(['bad','Desvío sin acción a la hora '+esc(c.h)+': '+esc(c.causa)+'.'])});
  eqs.filter(function(e){return e.estado==='rep'}).forEach(function(e){var p=arr('paradas').filter(function(x){return x.equipo===e.id&&!x.fin})[0];al.push(['bad',esc(e.nombre)+' parado'+(p?' desde '+ago(new Date(p.inicio).getTime()).replace('hace ','hace ')+' · '+esc(p.causa):'')])});
  eqs.forEach(function(e){var m=FOCOS.mant(e,n.fecha);if(m&&m.niv==='bad')al.push(['bad','Mantenimiento de '+esc(e.nombre)+': '+mantTxt(m).toLowerCase()+'. <a href="#equipos">Ver equipos</a>.'])});
  arr('disparos').filter(function(x){return x.fecha>=addDays(n.fecha,-1)&&conPerf(x)&&calc(x).eff<85}).forEach(function(x){al.push(['bad','Disparo de '+f0(calc(x).eff)+' % en '+esc(frName(x.frente))+' ('+fDate(x.fecha)+'). Revisa el arranque.'])});
  arr('tareas').filter(function(x){return x.bloq&&x.col!=='hecho'}).forEach(function(x){al.push(['bad','Bloqueada: '+esc(x.titulo)+' · '+esc(x.bloq)])});
  arr('tareas').filter(function(x){return x.col!=='hecho'&&x.fecha&&x.fecha<n.fecha}).forEach(function(x){al.push(['warn','Atrasada desde '+fDate(x.fecha)+': '+esc(x.titulo)])});
  var pq=arr('disparos').filter(function(x){return !x.qa&&x.fecha>=addDays(n.fecha,-2)}).length;if(pq)al.push(['warn',pq+' disparo'+(pq>1?'s':'')+' sin QAQC en los últimos 3 días. <a href="#voladura" data-act="goQA">Evaluar</a>.']);
  if(arr('reportes').length){var ps=prevShift(n.fecha,n.idx),sinR=pzFrentes(ps.f).filter(function(fr){return !repOf(ps.f,ps.i,fr.id)}).length;if(sinR)al.push(['warn',sinR+' frente'+(sinR>1?'s':'')+' sin reporte del '+esc(sLabel(ps.i).toLowerCase())+' anterior. <a href="#pizarra">Ver pizarra</a>.'])}
  if(!al.length)al.push(['ok','Todo en orden: sin desvíos abiertos, equipos parados ni tareas bloqueadas.']);
  $('#cAlerts').innerHTML=al.slice(0,6).map(function(a){return '<li class="'+a[0]+'"><span>'+a[1]+'</span></li>'}).join('')+(al.length>6?'<li><span class="mute">y '+(al.length-6)+' más</span></li>':'');
  /* pareto */
  var since=addDays(n.fecha,-6),agg={},tot=0,porFr=ui.parBy==='fr';arr('controles').forEach(function(c){if(c.fecha>=since&&c.causa&&num(c.min)>0){var kk=porFr?(c.frente?frName(c.frente):'Sin frente'):c.causa;agg[kk]=(agg[kk]||0)+num(c.min);tot+=num(c.min)}});
  var seg=document.getElementById('parSeg');if(seg)seg.innerHTML='<button type="button" data-act="parBy" data-v="causa" class="'+(porFr?'':'on')+'">Por causa</button><button type="button" data-act="parBy" data-v="fr" class="'+(porFr?'on':'')+'">Por frente</button>';
  var ks=Object.keys(agg).sort(function(a,b){return agg[b]-agg[a]}),mx=ks.length?agg[ks[0]]:1,cum=0;
  $('#cPareto').innerHTML=ks.length?'<div class="hbars">'+ks.slice(0,7).map(function(k2){cum+=agg[k2];return '<div class="hb"><span class="t">'+esc(k2)+'</span><span class="v">'+f1(agg[k2]/60)+' h · '+f0(cum/tot*100)+' % acum.</span><div class="track"><i style="width:'+(agg[k2]/mx*100).toFixed(1)+'%"></i></div></div>'}).join('')+'</div><p class="note" style="margin:12px 0 0">'+f1(tot/60)+' horas perdidas en 7 días. Ataca primero la causa de arriba.</p>':'<div class="empty">Sin demoras registradas en 7 días. Se anotan en cada control del turno.</div>';
  /* equipos */
  $('#cEq').innerHTML=eqs.length?'<div class="hbars">'+eqs.sort(function(a,b){return availability(a.id)-availability(b.id)}).slice(0,7).map(function(e){var a=availability(e.id),cl=a>=0.9?'ok':a>=0.75?'warn':'bad',es=EST[e.estado]||EST.op;return '<div class="hb"><span class="t">'+esc(e.nombre)+' <span class="pill '+es[1]+'">'+es[0]+'</span></span><span class="v">'+f0(a*100)+' %</span><div class="track"><i class="'+cl+'" style="width:'+(a*100).toFixed(1)+'%"></i></div></div>'}).join('')+'</div>':'<div class="empty">Registra tus equipos para ver su disponibilidad.</div>';
  /* días */
  var mxd=1;days.forEach(function(o){mxd=Math.max(mxd,o.av,o.pl)});mxd=Math.ceil(mxd/2)*2;
  var W=560,Hh=200,L=34,B=26,T=8,bw=(W-L-6)/7,y=function(v){return T+(Hh-T-B)*(1-v/mxd)},g='';
  for(var s=0;s<=4;s++){var v=mxd*s/4;g+='<line class="grid" x1="'+L+'" x2="'+(W-2)+'" y1="'+y(v)+'" y2="'+y(v)+'"/><text x="'+(L-6)+'" y="'+(y(v)+4)+'" text-anchor="end">'+f1(v)+'</text>'}
  days.forEach(function(o,j){var f=addDays(n.fecha,j-6),x=L+j*bw+bw*0.22,w=bw*0.56;
    g+='<rect class="bar'+(j===6?' cur':'')+'" x="'+x.toFixed(1)+'" y="'+y(o.av).toFixed(1)+'" width="'+w.toFixed(1)+'" height="'+(Hh-B-y(o.av)).toFixed(1)+'" rx="2"><title>'+fDate(f)+': '+f1(o.av)+' m de '+f1(o.pl)+' m</title></rect>';
    if(o.pl>0)g+='<line class="plan" x1="'+(x-4).toFixed(1)+'" x2="'+(x+w+4).toFixed(1)+'" y1="'+y(o.pl).toFixed(1)+'" y2="'+y(o.pl).toFixed(1)+'"/>';
    g+='<text x="'+(x+w/2).toFixed(1)+'" y="'+(Hh-8)+'" text-anchor="middle">'+new Date(f+'T12:00:00').toLocaleDateString('es-EC',{weekday:'short'}).slice(0,3)+'</text>'});
  $('#cDays').innerHTML='<svg viewBox="0 0 '+W+' '+Hh+'" role="img" aria-label="Avance diario real contra plan">'+g+'</svg>';
  renderFeed();
}
function curve(sel,t,cs,hNow){
  var pl=num(t.plan.av),mx=Math.max(1,pl);cs.forEach(function(c){mx=Math.max(mx,num(c.av))});
  if(!pl&&!cs.length){$(sel).innerHTML='<div class="empty">Fija la meta de avance del turno para ver la curva plan contra real.</div>';return}
  var stp=[0.25,0.5,1,2,2.5,5,10,20,25,50,100,200,250,500].filter(function(q){return q*4>=mx})[0]||Math.ceil(mx/4),dec=stp%1?(stp*2%1?2:1):0;mx=stp*4;
  var W=560,Hh=210,L=34,B=26,T=10,R=12,x=function(h){return L+(W-L-R)*h/H()},y=function(v){return T+(Hh-T-B)*(1-v/mx)},g='';
  for(var s=0;s<=4;s++){var v=mx*s/4;g+='<line class="grid" x1="'+L+'" x2="'+(W-R)+'" y1="'+y(v)+'" y2="'+y(v)+'"/><text x="'+(L-6)+'" y="'+(y(v)+4)+'" text-anchor="end">'+fx(v,dec)+'</text>'}
  for(var h=0;h<=H();h+=INT())g+='<text x="'+x(h)+'" y="'+(Hh-8)+'" text-anchor="middle">'+h+'h</text>';
  if(pl>0){g+='<polygon class="band" points="'+x(0)+','+y(0)+' '+x(H())+','+y(pl*0.95)+' '+x(H())+','+y(Math.min(mx,pl*1.05))+'" opacity=".7"/>';g+='<line class="pl" x1="'+x(0)+'" y1="'+y(0)+'" x2="'+x(H())+'" y2="'+y(pl)+'"/>'}
  if(hNow!=null&&hNow>0&&hNow<H())g+='<line class="now" x1="'+x(hNow).toFixed(1)+'" x2="'+x(hNow).toFixed(1)+'" y1="'+T+'" y2="'+(Hh-B)+'"/>';
  if(cs.length){var p='M'+x(0)+' '+y(0);cs.forEach(function(c){p+=' L'+x(c.h).toFixed(1)+' '+y(num(c.av)).toFixed(1)});g+='<path class="rl" d="'+p+'"/>';
    cs.forEach(function(c){g+='<circle class="pt" cx="'+x(c.h).toFixed(1)+'" cy="'+y(num(c.av)).toFixed(1)+'" r="4.5"><title>'+esc(c.h)+' h: '+f1(num(c.av))+' m</title></circle>'})}
  $(sel).innerHTML='<svg viewBox="0 0 '+W+' '+Hh+'" role="img" aria-label="Avance acumulado del turno contra el plan">'+g+'</svg>';
}
var feedSeq=0;
function renderFeed(){
  var it=[];
  arr('disparos').forEach(function(d){it.push({ts:d.ts||0,by:d.por,demo:d.demo,t:'registró un disparo en '+frName(d.frente)+': '+f2(num(d.avance))+' m'+(conPerf(d)?' · '+f0(calc(d).eff)+' %':'')})});
  arr('controles').forEach(function(c){it.push({ts:c.ts||0,by:c.por,demo:c.demo,t:'control de las '+c.h+' h · '+sLabel(c.i).replace('Turno ','turno ')+(c.causa?' · '+c.causa+(num(c.min)?' ('+f0(num(c.min))+' min)':''):'')})});
  arr('tareas').forEach(function(x){it.push({ts:x.ts||0,by:x.ed||x.por,demo:x.demo,t:(x.col==='hecho'?'cerró ':'actualizó ')+'«'+x.titulo+'»'})});
  arr('paradas').forEach(function(p){var e=D.equipos[p.equipo];it.push({ts:p.ts||0,by:p.por,demo:p.demo,t:'reportó parada de '+(e?e.nombre:'un equipo')+': '+p.causa})});
  it.sort(function(a,b){return b.ts-a.ts});it=it.slice(0,8);
  var ul=$('#cFeed');
  if(!it.length){ul.innerHTML='<li style="display:block"><div class="empty">Aquí aparece lo que registra cada persona.</div></li>';return}
  $('#cFeedSub').textContent=mode==='db'?'en vivo':'este equipo';
  ul.innerHTML=it.map(function(x){return '<li><span class="av" data-u="'+esc(x.by||'')+'"></span><span><b'+(x.by?' data-n="'+esc(x.by)+'"':'')+'>'+(!x.by?(x.demo?'Ejemplo':'Alguien'):(mode==='db'?'…':'Tú'))+'</b> '+esc(x.t)+'</span><time>'+ago(x.ts)+'</time></li>'}).join('');
  if(mode==='db'&&U){var seq=++feedSeq,ids=it.map(function(x){return x.by}).filter(Boolean);
    U.profiles(ids).then(function(ps){if(seq!==feedSeq)return;Object.assign(profs,ps);
      ul.querySelectorAll('[data-n]').forEach(function(b){var p=ps[b.dataset.n];b.textContent=p?(p.isMe?'Tú':(p.name||'Alguien')):'Alguien'});
      ul.querySelectorAll('.av').forEach(function(s){var p=ps[s.dataset.u];if(p){var im=document.createElement('img');im.alt='';im.src=p.avatarUrl;s.replaceWith(im)}})})}
}

/* ================= PLAN ================= */
function respList(){var o={};arr('tareas').forEach(function(x){if(x.resp)o[x.resp]=1});return Object.keys(o).sort()}
function tipoOpts(sel,all){return opts(TIPOS.map(function(t){return [t,t==='Acción'?'Acción correctiva':t]}),sel,all)}
function cardHTML(x,actions){
  var ci=COLS.map(function(c){return c[0]}).indexOf(x.col),late=x.col!=='hecho'&&x.fecha&&x.fecha<nowShift().fecha;
  return '<article class="card ty-'+esc(x.tipo)+(x.bloq?' blk':'')+'"'+(actions&&canWrite?' draggable="true"':'')+' data-id="'+esc(x.id)+'">'+
   '<div class="ct"><span class="tag">'+esc(x.tipo==='Acción'?'Acción correctiva':x.tipo)+'</span><span class="prio '+(x.prio==='P1'?'p1':'')+'">'+esc(x.prio||'P2')+'</span></div>'+
   '<h4>'+esc(x.titulo)+'</h4><div class="meta">'+esc(x.frente?frName(x.frente):'General')+(x.resp?' · '+esc(x.resp):'')+(x.fecha?' · <span class="'+(late?'late':'')+'">'+(late?'atrasada, ':'')+fDate(x.fecha)+'</span>':'')+'</div>'+
   (x.origen?'<div class="meta">'+esc(x.origen)+'</div>':'')+(x.bloq?'<div class="why">Bloqueada: '+esc(x.bloq)+(x.bloqDesde?' · hace '+f0((Date.now()-x.bloqDesde)/36e5)+' h':'')+'</div>':'')+planCardHTML(x)+
   (actions?'<div class="acts w">'+(ci>0?'<button type="button" data-act="mv" data-d="-1" data-id="'+esc(x.id)+'" aria-label="Mover a la columna anterior">◀</button>':'')+(ci<3?'<button type="button" data-act="mv" data-d="1" data-id="'+esc(x.id)+'" aria-label="Mover a la columna siguiente">▶</button>':'')+'<button type="button" data-act="editCard" data-id="'+esc(x.id)+'">Editar</button></div>':'')+'</article>'}
/* programa de los últimos 7 días (sin hoy). Adherencia: metros hechos donde y cuando se programó, hasta lo programado
   (Σ mín(real, plan) ÷ Σ plan). Cumplimiento: metros de los frentes programados en el período (cualquier día) ÷ lo programado.
   Fuera de programa: disparos de desarrollo en un frente y día sin programa. */
function planAdh(list){var hoy=nowShift().fecha,d0=addDays(hoy,-7),pl=list.filter(function(x){return x.plan&&x.frente&&x.fecha<hoy&&x.fecha>=d0}),k={},fs={},pM=0,aM=0,ok=0;
  pl.forEach(function(x){var r=planReal(x)||{m:0},pm=num(x.plan.m);k[x.frente+'|'+x.fecha]=1;fs[x.frente]=1;pM+=pm;aM+=Math.min(r.m,pm);if(r.m>=pm*0.95)ok++});
  var rM=0,fuera=0,fM=0;arr('disparos').forEach(function(d){if(!(d.fecha<hoy&&d.fecha>=d0))return;var f=D.frentes[d.frente];if(f&&f.tipo==='Tajo')return;var m=num(d.avance);if(fs[d.frente])rM+=m;if(!k[d.frente+'|'+d.fecha]){fuera++;fM+=m}});
  return {n:pl.length,ok:ok,planM:pM,adh:pM>0?aM/pM*100:null,cump:pM>0?rM/pM*100:null,fuera:fuera,fueraM:fM}}
function adhTxt(A){return 'cumplimiento '+f0(A.cump)+' % · '+A.ok+' de '+A.n+' días'+(A.fuera?' · '+A.fuera+' disparo'+(A.fuera>1?'s':'')+' fuera de programa ('+f1(A.fueraM)+' m)':'')}
function planReal(x){if(!x.plan||!x.frente||!x.fecha)return null;var sh=arr('disparos').filter(function(d){return d.frente===x.frente&&d.fecha===x.fecha});return {m:sh.reduce(function(a,d){return a+num(d.avance)},0),n:sh.length}}
function planCardHTML(x){var r=planReal(x);if(!r)return '';var pm=num(x.plan.m),ok=pm>0&&r.m>=pm*0.95,pas=x.fecha<nowShift().fecha;
  return '<div class="meta" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><span>Programado '+f1(pm)+' m · real '+f1(r.m)+' m ('+r.n+' disparos)</span>'+(ok?'<span class="pill ok">Cumplido'+(x.col!=='hecho'?': pásala a Hecho':'')+'</span>':pas?'<span class="pill bad">No cumplido</span>':'')+'</div>'}
var WIP=2;
function kbAtencion(list){var hoy=nowShift().fecha,act=list.filter(function(x){return x.col!=='hecho'}),bq=act.filter(function(x){return x.bloq}),at=act.filter(function(x){return x.fecha&&x.fecha<hoy}),
    cur=act.filter(function(x){return x.col==='curso'&&x.frente}).reduce(function(o,x){o[x.frente]=(o[x.frente]||0)+1;return o},{}),sobre=Object.keys(cur).filter(function(k){return cur[k]>WIP}),
    sin=list.filter(function(x){if(!x.plan||x.fecha!==hoy)return false;var r=planReal(x);return r&&r.n===0}),
    sem=Date.now()-7*864e5,hechas=list.filter(function(x){return x.hechoTs&&x.hechoTs>=sem}),lead=hechas.filter(function(x){return x.creado}).map(function(x){return (x.hechoTs-x.creado)/864e5}),
    hb=list.reduce(function(a,x){return a+(+x.bloqHoras||0)+(x.bloqDesde?(Date.now()-x.bloqDesde)/36e5:0)},0),
    A=planAdh(list);
  var it=[];if(bq.length)it.push(['bad',bq.length+' bloqueada'+(bq.length>1?'s':'')]);if(at.length)it.push(['warn',at.length+' atrasada'+(at.length>1?'s':'')]);
  sobre.forEach(function(k){it.push(['warn',frName(k)+': '+cur[k]+' tareas en curso (límite '+WIP+')'])});if(sin.length)it.push(['warn',sin.length+' frente'+(sin.length>1?'s':'')+' programado'+(sin.length>1?'s':'')+' hoy sin disparo aún']);
  var h='<div class="kpis"><div class="kpi"><div class="l">Tareas cerradas (7 días)</div><div class="v">'+hechas.length+'</div><div class="s">'+(lead.length?'días por tarea: '+f1(lead.reduce(function(a,b){return a+b},0)/lead.length):'sin historial aún')+'</div></div>'+
    '<div class="kpi '+(hb>24?'warn':'')+'"><div class="l">Horas bloqueadas</div><div class="v">'+f0(hb)+'<small>h</small></div><div class="s">'+bq.length+' bloqueada'+(bq.length===1?'':'s')+' ahora</div></div>'+
    '<div class="kpi '+(A.adh!=null?(A.adh>=90?'ok':A.adh>=70?'warn':'bad'):'')+'"><div class="l">Adherencia al programa (7 días)</div><div class="v">'+(A.adh!=null?f0(A.adh)+'<small>%</small>':'—')+'</div><div class="s">'+(A.adh!=null?adhTxt(A):'sin días programados')+'</div></div></div>';
  h+=it.length?'<div class="panel" style="margin-top:10px;padding:10px 14px;display:flex;gap:8px;flex-wrap:wrap;align-items:center"><b style="font-size:13px">Necesita atención</b>'+it.map(function(x){return '<span class="pill '+x[0]+'" style="white-space:normal;max-width:100%">'+esc(x[1])+'</span>'}).join('')+'</div>':'';
  return h}
function renderPlan(full){
  $('#fFrente').innerHTML=frOpts(ui.fFrente,'Todos los frentes');$('#fTipo').innerHTML=tipoOpts(ui.fTipo,'Todos los tipos');$('#fResp').innerHTML=opts(respList(),ui.fResp,'Todos');
  var list=arr('tareas').filter(function(x){return (!ui.fFrente||x.frente===ui.fFrente)&&(!ui.fTipo||x.tipo===ui.fTipo)&&(!ui.fResp||x.resp===ui.fResp)}),po={P1:0,P2:1,P3:2};
  $('#kbAten').innerHTML=kbAtencion(list);
  $('#board').innerHTML=COLS.map(function(c){var cs=list.filter(function(x){return x.col===c[0]}).sort(function(a,b){return (b.bloq?1:0)-(a.bloq?1:0)||(po[a.prio]||1)-(po[b.prio]||1)||String(a.fecha).localeCompare(String(b.fecha))});
    if(c[0]==='hecho')cs=cs.sort(function(a,b){return (b.ts||0)-(a.ts||0)}).slice(0,15);
    return '<div class="col" data-col="'+c[0]+'" style="--c:'+c[2]+'"><header><h3>'+c[1]+'</h3><span class="cnt">'+cs.length+'</span></header>'+(cs.length?cs.map(function(x){return cardHTML(x,true)}).join(''):'<div class="empty" style="padding:12px;font-size:13px">Sin tareas</div>')+'</div>'}).join('');
  if(full)renderCardForm();renderPlanMes();renderSemRes();renderSeq();
}
/* ================= plan del mes (módulo Planificación) =================
   Meta de metros por frente (se guarda en el frente: metas['AAAA-MM']), avance real desde los disparos y
   cierre de mes esperado con Monte Carlo del ciclo con turnos (Vargas et al., TUST 2014; validado 1 %). */
var PM_OPS=[['Perforación',195,38],['Carguío y voladura',56,12],['Ventilación',90,0],['Desatado',26,7],['Limpieza',70,20],['Sostenimiento',0,0]],pmCache={};
function pmLimpiar(){if(Object.keys(pmCache).length>150)pmCache={}}
function pmMes(){return ui.pmMes||nowShift().fecha.slice(0,7)}
function pmDias(mes){var y=+mes.slice(0,4),m=+mes.slice(5,7);return new Date(y,m,0).getDate()}
/* días sin operación de la mina (config.libres: días de la semana, 0 = domingo). Sin configurar, todos los días operan. */
function libres(){var l=cfg().libres;return Array.isArray(l)?l.map(Number).filter(function(x){return x>=0&&x<=6}):[]}
function esOp(f){var L=libres();return !L.length||L.indexOf(new Date(f+'T12:00:00').getDay())<0}
function opDias(mes,d0,d1){var n=0;for(var d=d0;d<=d1;d++)if(esOp(mes+'-'+(d<10?'0':'')+d))n++;return n}
function pmFr(fr,mes){var c=cfg(),td=Math.max(1,Math.round(24/c.turnoHoras)),meta=num((fr.metas||{})[mes]),sh=arr('disparos').filter(function(d){return d.frente===fr.id}),
    del=sh.filter(function(d){return String(d.fecha).slice(0,7)===mes}),real=del.reduce(function(a,d){return a+num(d.avance)},0),
    rec=sh.filter(function(d){return num(d.avance)>0}).sort(function(a,b){return String(b.fecha).localeCompare(String(a.fecha))}).slice(0,30),
    avs=rec.map(function(d){return num(d.avance)}),mAv=avs.length?avs.reduce(function(a,b){return a+b},0)/avs.length:0,sdAv=avs.length>2?Math.sqrt(avs.reduce(function(a,b){return a+(b-mAv)*(b-mAv)},0)/(avs.length-1)):0;
  /* días y turnos contados solo en días de operación (sin domingos u otros días libres, si la mina los configuró) */
  var hoy=nowShift(),dm=pmDias(mes),dmOp=Math.max(1,opDias(mes,1,dm)),mesHoy=hoy.fecha.slice(0,7),dHoy=+hoy.fecha.slice(8,10),hoyOp=esOp(hoy.fecha),
    turnosRest=mes<mesHoy?0:mes>mesHoy?dmOp*td:Math.max(0,opDias(mes,dHoy+1,dm)*td+(hoyOp?td-1-hoy.idx:0)),
    diasPas=mes<mesHoy?dmOp:mes>mesHoy?0:opDias(mes,1,dHoy-1)+(hoyOp?Math.min(1,(hoy.idx+hoy.horas/c.turnoHoras)/td):0);
  var cic=fr.ciclo&&fr.ciclo.ops?fr.ciclo:null,ops=(cic?cic.ops:PM_OPS).filter(function(o){return +o[1]>0}).map(function(o){return {media:+o[1],desv:+o[2]||0,min:Math.max(1,+o[1]*0.35)}}),
    L=mAv||1.8*0.9,turno=cic&&cic.turno?+cic.turno:Math.round(c.turnoHoras*60*0.75);
  /* calibración con el ritmo real: si el frente ya tiene historia en el mes, se escalan los tiempos del ciclo
     para que el modelo reproduzca los disparos por turno observados */
  var cal=null;if(window.SVE&&SVE.CIC&&ops.length&&del.length>=8&&diasPas>=5){var obs=del.length/(diasPas*td),kc=JSON.stringify(['cps',ops,turno]),
      cps=pmCache[kc]||(pmCache[kc]=SVE.CIC.metrosEnTurnos({ops:ops,turno:turno,tol:60,reinicio:30,L:1,eff:100,sims:300,seed:3},40).media/40);
    if(cps>0&&obs>0){var k=Math.max(0.4,Math.min(3,cps/obs));ops=ops.map(function(o){return {media:o.media*k,desv:o.desv*k,min:o.min*k}});cal={obs:obs*td,k:k,tope:cps/obs>3}}}
  var r={fr:fr,meta:meta,real:real,n:del.length,mAv:mAv,nAv:avs.length,turnosRest:turnosRest,td:td,diasPas:diasPas,dm:dm,dmOp:dmOp,ops:ops,L:L,turno:turno,cic:!!cic,cal:cal};
  r.esperadoHoy=meta*diasPas/dmOp;r.ritmoReal=diasPas>0?real/diasPas:0;r.ritmoNec=meta>real&&turnosRest>0?(meta-real)/(turnosRest/td):0;
  if(window.SVE&&SVE.CIC&&turnosRest>0&&ops.length){var p={ops:ops,turno:turno,tol:60,reinicio:30,L:L,eff:100,effDesv:mAv>0?sdAv/mAv*100:5,sims:700,seed:7},key=JSON.stringify([p,turnosRest]);
    var M=pmCache[key]||(pmCache[key]=SVE.CIC.metrosEnTurnos(p,turnosRest));r.fc={p10:real+M.p10,p50:real+M.p50,p90:real+M.p90};
    if(meta>real){var k2=JSON.stringify([p,'L',meta-real]),S2=pmCache[k2]||(pmCache[k2]=SVE.CIC.simular(Object.assign({},p,{largo:meta-real,turnosDia:td,sims:400})));r.diasMeta=S2?S2.dias.p50*7/Math.max(1,7-libres().length):null}}
  else r.fc={p10:real,p50:real,p90:real};
  /* sin calibración, el modelo supone que se dispara en todos los turnos que quedan; si el ritmo real del mes es menor, manda el ritmo real */
  /* al inicio del mes (menos de 3 días) manda el ritmo del mes anterior; si tampoco hay, queda solo el modelo y se avisa.
     Si el ajuste del ciclo llegó a su tope (frente que dispara en menos de un turno de cada tres), también manda el ritmo real. */
  var base=null;if((!cal||cal.tope)&&turnosRest>0&&r.fc.p50>real){if(diasPas>=3)base=r.ritmoReal;
    else{var mA=String(addDays(mes+'-01',-1)).slice(0,7),dA=pmDias(mA),shA=sh.filter(function(d){return String(d.fecha).slice(0,7)===mA}),d0A=shA.reduce(function(a,d){return Math.min(a,+String(d.fecha).slice(8,10)||1)},dA),opA=opDias(mA,d0A,dA),mPrev=shA.reduce(function(a,d){return a+num(d.avance)},0);
      if(mPrev>0&&opA>0&&mes<=mesHoy){base=mPrev/opA;r.ritmoAnt=true}else r.soloModelo=true}}
  if(base!=null){var rest=turnosRest/td,mod=(r.fc.p50-real)/rest,sR=mod>0?Math.min(1,base/mod):1;
    if(sR<1){r.fc={p10:real+(r.fc.p10-real)*sR,p50:real+(r.fc.p50-real)*sR,p90:real+(r.fc.p90-real)*sR};r.porRitmo=base;if(r.diasMeta)r.diasMeta=sR>0.05?r.diasMeta/sR:null}}
  /* rango con la irregularidad real de los últimos 60 días del frente (disparos por semana) */
  if(window.SVE&&SVE.CIC&&SVE.CIC.rango&&turnosRest>0&&r.fc.p50>real&&L>0){var d60=addDays(hoy.fecha,-59),hs=sh.filter(function(d){var f=String(d.fecha).slice(0,10);return f>=d60&&f<=hoy.fecha&&num(d.avance)>0}),sem=[];
    if(hs.length){var ini=hs.reduce(function(a,d){var f=String(d.fecha).slice(0,10);return f<a?f:a},hoy.fecha),nd=Math.round((Date.parse(hoy.fecha+'T12:00:00Z')-Date.parse(ini+'T12:00:00Z'))/864e5)+1;for(var ks=0;ks<Math.max(1,Math.floor(nd/7));ks++)sem.push(0);
      hs.forEach(function(d){var g=Math.floor((Date.parse(hoy.fecha+'T12:00:00Z')-Date.parse(String(d.fecha).slice(0,10)+'T12:00:00Z'))/864e5/7);if(g<sem.length)sem[g]++})}
    var rg=SVE.CIC.rango({m:(r.fc.p50-real)/L,A:L,sA:sdAv,n:hs.length,semanas:sem,tope:turnosRest});r.fc={p10:real+rg.p10,p50:real+rg.p50,p90:real+rg.p90};r.disp=rg.D}
  r.estado=!meta?'n':r.fc.p10>=meta?'ok':r.fc.p50>=meta?'warn':'bad';return r}
/* crea o actualiza una tarjeta por día (próximos 7 días, dentro del mes) con los disparos y metros que pide la meta */
/* capacidad física: un disparo por turno en cada frente y, si hay equipos de perforación registrados, un frente por equipo
   operativo y por turno, descontando lo ya programado en otros frentes ese día */
function eqPerf(){return arr('equipos').filter(function(e){return /perfor|jumbo|jackleg/i.test((e.tipo||'')+' '+(e.nombre||''))&&!/simba|largo/i.test(e.tipo||'')&&(e.estado||'op')!=='rep'}).length}
function capDia(frId,f,td){var c=td,nE=eqPerf();if(nE>0){var otros=arr('tareas').filter(function(t){return t.fecha===f&&t.frente!==frId&&t.plan&&/^pl-/.test(t.id)}).reduce(function(a,t){return a+num(t.plan.n)},0);c=Math.min(c,Math.max(0,nE*td-otros))}return c}
function progSemana(r){if(!r||!r.meta||!canWrite)return;var hoy=nowShift().fecha,falta=Math.max(0,r.meta-r.real),ritmo=falta>0?r.ritmoNec:0,mDis=r.mAv||1.6,n=0,acc=0,prev=0,pide=0,da=0,tope=false;
  if(!falta){toast('La meta del mes ya está cumplida');return}
  for(var k=0;k<7;k++){var f=addDays(hoy,k);if(f.slice(0,7)!==hoy.slice(0,7))break;if(!esOp(f))continue;acc+=ritmo/mDis;var want=Math.round(acc)-prev,cap=capDia(r.fr.id,f,r.td||2),nd=Math.min(want,cap);prev+=nd;da+=Math.max(0,nd);if(nd<=0)continue;
    var id='pl-'+r.fr.id+'-'+f,ex=D.tareas[id];if(ex&&ex.col==='hecho')continue;
    var o=Object.assign({},ex||{id:id,col:'prog',resp:'',prio:'P2',bloq:''},{titulo:'Avance '+r.fr.nombre+' · '+nd+' disparo'+(nd>1?'s':''),frente:r.fr.id,tipo:'Avance',fecha:f,plan:{m:Math.round(nd*mDis*10)/10,n:nd},origen:'Plan del mes: meta '+f0(r.meta)+' m · ciclo perforar, cargar, ventilar, limpiar, sostener'});
    put('tareas',o);n++}
  pide=Math.round(acc);tope=da<pide;
  toast(tope?'Programado lo posible: '+f1(da*mDis)+' m de '+f1(pide*mDis)+' m que pide la meta. Con un disparo por turno'+(eqPerf()?' y los equipos de perforación operativos':'')+' no se llega: revisa la meta de '+r.fr.nombre:n?n+' días programados para '+r.fr.nombre:'Nada que programar esta semana')}
/* ================= SECUENCIA DE TAJOS (módulo 5) =================
   Para minas con o sin secuencia establecida: dimensiones, ley y orden mínimo por tajo; capacidades del mes.
   Dilución por ELOS (medido, desde N′ de la ficha geomecánica, o típico 0,5 m), validado con Gómez (2015). */
function seqCap(){var c=cfg().seq||{};return {ton:num(c.ton)||0,perf:num(c.perf)||0,relleno:num(c.relleno)||0,meses:num(c.meses)||6,costo:num(c.costo)||0,precio:num(c.precio)||0,rec:num(c.rec)||0,metal:PLANC.metalDe(c.metal),pag:num(c.pag)||0}}
function seqTajos(){return arr('frentes').filter(function(f){return f.tipo==='Tajo'&&f.activo!==false}).sort(function(a,b){return a.nombre.localeCompare(b.nombre)})}
function seqIn(f){var q=f.seq||{},d=cfg().dens;return {id:f.id,nombre:f.nombre,ancho:num(f.ancho),alto:num(f.alto),largo:num(q.largo),manteo:num(q.manteo)||75,ley:num(q.ley),antes:q.antes||null,relleno:q.relleno||'si',elos:num(q.elos)||null,
  np:f.geo&&f.geo.res&&f.geo.res.Np?num(f.geo.res.Np):null,dilp:num(q.dilp)||null,corte:PLANC.corte(num(q.costo)>0?Object.assign(seqCap(),{costo:num(q.costo)}):seqCap())||0,densMin:densFr(f),densEst:num(q.densEst)||d,tpm:num(q.tpm)||10}}
function mesLbl(k){var d=new Date(nowShift().fecha+'T12:00:00');d.setDate(1);d.setMonth(d.getMonth()+k-1);return d.toLocaleDateString('es-EC',{month:'short',year:'numeric'})}
function renderSeq(force){var box=$('#seqTajos');if(!box||!window.SVE||!SVE.SEQ)return;if(!force&&box.contains(document.activeElement)&&/INPUT|SELECT/.test(document.activeElement.tagName))return;
  var tj=seqTajos(),cap=seqCap(),mt=PLANC.METAL[cap.metal],uL=mt[1],dis=!canWrite,disA=!canAdmin;
  var h='<div class="ph"><h3>Secuencia de tajos</h3><small>qué tajo explotar cada mes, con relleno, perforación y dilución</small></div>';
  if(!tj.length){box.innerHTML=h+'<p class="empty">Aún no hay tajos. En la pestaña Mina agrega frentes de tipo <b>Tajo</b> con su ancho de veta y altura entre niveles: con eso ya puedes armar una secuencia, aunque tu mina nunca haya tenido una.</p>';return}
  function ci(k,l,u){return '<label class="f">'+l+'<input type="number" min="0" step="1" data-seqc="'+k+'" value="'+(cap[k]||'')+'" placeholder="sin límite"'+(disA?' disabled':'')+'><small class="mute">'+u+'</small></label>'}
  h+='<div class="fields">'+ci('ton','Capacidad de extracción','t por mes')+ci('perf','Perforación disponible','m por mes')+ci('relleno','Relleno disponible','m³ por mes')+
    '<label class="f">Horizonte<select data-seqc="meses"'+(disA?' disabled':'')+'>'+opts([['3','3 meses'],['6','6 meses'],['12','12 meses'],['24','24 meses'],['36','36 meses']],String(cap.meses))+'</select></label></div>'+
    '<div class="fields" style="margin-top:10px"><label class="f">Metal<select data-seqc="metal"'+(disA?' disabled':'')+'>'+opts(Object.keys(PLANC.METAL).map(function(k){return [k,PLANC.METAL[k].join(' (')+')']}),cap.metal)+'</select><small class="mute">si hay subproductos, usa ley equivalente</small></label>'+[['costo','Costo total','USD por tonelada: mina, planta y acarreo'],['precio','Precio '+(cap.metal==='ag'?'de la plata':'del '+mt[0].toLowerCase()),uL==='%'?'USD por libra':'USD por onza'],['rec','Recuperación','% en planta'],['pag','Pagable','% que cobras tras fundición, refinación y flete. Vacío = 100']].map(function(q){return '<label class="f">'+q[1]+'<input type="number" min="0" step="any" data-seqc="'+q[0]+'" value="'+(cap[q[0]]||'')+'" placeholder="opcional"'+(disA?' disabled':'')+'><small class="mute">'+q[2]+'</small></label>'}).join('')+'</div>';
  var lc=PLANC.corte(cap),lcT=function(f){var c=num((f.seq||{}).costo);return c>0?PLANC.corte(Object.assign({},cap,{costo:c})):lc};if(lc)h+='<p style="margin:10px 0 0">Ley de corte: <b>'+f2(lc)+' '+uL+'</b> <span class="mute">ya diluida. Por debajo, el tajo no paga su costo.</span></p>';
  var ins=tj.map(seqIn),R=SVE.SEQ.secuenciar(ins.filter(function(x){return x.largo>0&&x.ancho>0&&x.alto>0}),{ton:cap.ton,perf:cap.perf,relleno:cap.relleno},cap.meses),byId={};R.tajos.forEach(function(x){byId[x.id]=x});
  function ti(f,k,st,ph){var v=(f.seq||{})[k];return '<input type="number" min="0" step="'+st+'" style="width:88px;padding-left:8px;padding-right:4px" data-seq="'+esc(f.id)+'" data-k="'+k+'" value="'+esc(v!=null?v:'')+'" placeholder="'+esc(ph||'')+'"'+(dis?' disabled':'')+'>'}
  h+='<div class="tbl" style="margin-top:10px"><table><thead><tr><th>Tajo</th><th class="n">Largo (m)</th><th class="n">Manteo (°)</th><th class="n">Ley ('+uL+')</th><th>Va después de</th><th>Relleno</th><th class="n">ELOS o dilución medidos</th><th class="n">Toneladas</th><th class="n">Dilución</th><th class="n">Ley diluida</th></tr></thead><tbody>'+
   tj.map(function(f){var x=byId[f.id],q=f.seq||{},lc=lcT(f),cT=num(q.costo)||cap.costo;return '<tr><td data-l="Tajo" style="min-width:150px"><b>'+esc(f.nombre)+'</b><div class="mute" style="font-size:12px">'+f1(num(f.ancho))+' m de veta × '+f1(num(f.alto))+' m'+(x?' · '+(x.fuenteElos==='dilución medida'?x.fuenteElos:'ELOS '+f2(x.elosHW)+' m ('+x.fuenteElos+')'):'')+'</div>'+(x&&lc&&x.leyDil>0?'<div><span class="pill '+(x.leyDil<lc?'bad">no paga su costo':x.leyDil<lc*1.15?'warn">margen justo':'ok">paga')+'</span></div><div class="mute" style="font-size:12px">'+(x.leyDil<lc?'−':'+')+f0(Math.abs(x.leyDil-lc)*cT/lc)+' USD/t</div>':'')+'</td>'+
     '<td class="n" data-l="Largo (m)">'+ti(f,'largo',1)+'</td><td class="n" data-l="Manteo (°)">'+ti(f,'manteo',1,'75')+'</td><td class="n" data-l="Ley ('+uL+')">'+ti(f,'ley',0.1)+(cap.costo?'<div class="mute" style="font-size:12px">USD/t<br>'+ti(f,'costo',1,f0(cap.costo))+'</div>':'')+'</td>'+
     '<td data-l="Va después de"><select data-seq="'+esc(f.id)+'" data-k="antes"'+(dis?' disabled':'')+'><option value="">Libre</option>'+tj.filter(function(o){return o.id!==f.id}).map(function(o){return '<option value="'+esc(o.id)+'"'+(q.antes===o.id?' selected':'')+'>'+esc(o.nombre)+'</option>'}).join('')+'</select></td>'+
     '<td data-l="Relleno"><select style="min-width:68px" data-seq="'+esc(f.id)+'" data-k="relleno"'+(dis?' disabled':'')+'>'+opts([['si','Sí'],['no','No']],q.relleno||'si')+'</select></td>'+
     '<td class="n" data-l="ELOS medido (m)">'+ti(f,'elos',0.05,x&&x.fuenteElos!=='medido'?f2(x.elosHW):'')+'<div class="mute" style="font-size:12px">o dilución %<br>'+ti(f,'dilp',1,'')+'</div></td>'+
     (x?'<td class="n" data-l="Toneladas">'+f0(x.tonTot)+'<div class="mute" style="font-size:12px">'+f0(x.tonMin)+' mineral + '+f0(x.tonEst)+' estéril</div></td><td class="n" data-l="Dilución">'+f0(x.dil)+' %</td><td class="n" data-l="Ley diluida">'+f2(x.leyDil)+'</td>':'<td colspan="3" class="mute" data-l="Resultado">Falta el largo</td>')+'</tr>'}).join('')+'</tbody></table></div>';
  var tip=R.tajos.filter(function(x){return x.fuenteElos==='típico'});if(tip.length)h+='<div class="banner warn" style="margin-top:10px"><span><b>Dilución sin medir en '+tip.length+' tajo'+(tip.length>1?'s':'')+'.</b> Se usa un valor típico de 0,5 m por caja. En hundimiento por subniveles o en corte y relleno la dilución real puede ser varias veces mayor: escribe la que mide tu mina debajo del ELOS.</span></div>';
  var ociosos=R.plan.filter(function(p){return cap.ton&&p.ton<cap.ton*0.98&&(p.esperan||[]).length}),porRell=ociosos.filter(function(p){return p.esperan.some(function(e){return e.falta==='relleno'})}).length,
    tTot=R.plan.reduce(function(a,p){return a+p.ton},0),mTot=R.plan.reduce(function(a,p){return a+p.ton*p.leyDil},0);
  if(tTot>0)h+='<div class="kpis" style="margin-top:12px"><div class="kpi"><div class="l">Extracción en '+cap.meses+' meses</div><div class="v">'+f0(tTot)+'<small>t</small></div><div class="s">ley diluida media '+f2(mTot/tTot)+'</div></div>'+
    '<div class="kpi '+(ociosos.length?'warn':'ok')+'"><div class="l">Cuello de botella</div><div class="v" style="font-size:20px">'+(ociosos.length?(porRell>=ociosos.length/2?'Relleno':'Orden de tajos'):'Ninguno')+'</div><div class="s">'+(ociosos.length?ociosos.length+' mes'+(ociosos.length>1?'es':'')+' con capacidad de extracción sin usar':'la capacidad se usa completa')+'</div></div></div>';
  if(R.plan.some(function(p){return p.items.length||p.relleno.length})){
    h+='<div class="tbl" style="margin-top:12px"><table><thead><tr><th>Mes</th><th>Extracción</th><th>Relleno</th><th class="n">Toneladas</th><th class="n">Ley diluida</th><th class="n">Uso de capacidad</th><th>Nota</th></tr></thead><tbody>'+
     R.plan.map(function(p){var u=p.uso,us=[['ton','extracción'],['perf','perforación'],['rell','relleno']].filter(function(k){return u[k[0]]!=null}).map(function(k){return k[1]+' '+f0(u[k[0]]*100)+' %'}).join(' · ')||'sin límites';
      var esp=p.esperan||[],sobra=cap.ton&&p.ton<cap.ton*0.98&&esp.length?f0(cap.ton-p.ton)+' t de capacidad sin usar: '+esp.map(function(x){return x.nombre+' espera '+(x.falta==='relleno'?'el relleno de ':'la extracción de ')+x.antes}).join('; '):'';
      return '<tr><td data-l="Mes"><b>'+mesLbl(p.mes)+'</b></td><td data-l="Extracción">'+(p.items.map(function(i){return esc(i.nombre)+' '+f0(i.ton)+' t'}).join('<br>')||'—')+'</td><td data-l="Relleno">'+(p.relleno.map(function(r){return esc(r.nombre)+' '+f0(r.m3)+' m³'}).join('<br>')||'—')+'</td>'+
        '<td class="n" data-l="Toneladas">'+f0(p.ton)+'</td><td class="n" data-l="Ley diluida">'+(p.ton?f2(p.leyDil):'—')+'</td><td class="n" data-l="Uso de capacidad">'+us+'</td><td data-l="Nota">'+(p.limita.length?'<span class="pill warn">limita '+p.limita.map(function(k){return {ton:'extracción',perf:'perforación',rell:'relleno'}[k]}).join(' y ')+'</span> ':'')+(sobra?'<div class="mute" style="font-size:12px">'+esc(sobra)+'</div>':'')+'</td></tr>'}).join('')+'</tbody></table></div>'}
  if(R.pendientes.length)h+='<div class="banner warn" style="margin-top:10px"><span><b>Fuera del horizonte:</b> '+R.pendientes.map(function(p){return esc(p.nombre)+' ('+f0(p.ton)+' t · '+esc(p.motivo)+')'}).join('; ')+'. Si el motivo es el relleno o la perforación, súbela o alarga el horizonte.</span></div>';
  h+='<p class="note" style="margin-top:8px">Reglas: un tajo empezado se termina primero; un tajo solo empieza cuando el que va antes está extraído y rellenado; el relleno se hace el mes siguiente; entre los disponibles va primero el que deja más margen por tonelada (ley diluida menos su ley de corte). Estéril = ELOS de cada caja × área de la caja × densidad (Gómez, U. de Chile, 2015). Si no hay ELOS medido se usa el N′ de la ficha geomecánica, y si tampoco, 0,5 m típico. Si la mina ya mide la dilución (hundimiento, corte y relleno), escríbela en % del total extraído: manda sobre el ELOS.</p>';
  box.innerHTML=h}
document.addEventListener('change',function(e){var el=e.target;if(!el||!el.dataset)return;
  if(el.dataset.seqc){if(!canAdmin)return;var c=Object.assign({},cfg().seq||{});c[el.dataset.seqc]=el.dataset.seqc==='metal'?PLANC.metalDe(el.value):el.value===''?null:num(el.value);putCfg({seq:c});setTimeout(function(){renderSeq(true)},50);return}
  if(el.dataset.seq){if(!canWrite)return;var f=D.frentes[el.dataset.seq];if(!f)return;var q=Object.assign({},f.seq||{}),k=el.dataset.k;q[k]=(k==='antes'||k==='relleno')?(el.value||null):(el.value===''?null:Math.max(0,num(el.value)));
    if(k==='antes'&&q.antes){var cur=q.antes,guard=0;while(cur&&guard++<50){if(cur===f.id){toast('Ese orden forma un círculo: elige otro tajo');setTimeout(function(){renderSeq(true)},50);return}var fx=D.frentes[cur];cur=fx&&fx.seq?fx.seq.antes:null}}
    patch('frentes',f.id,{seq:q});setTimeout(function(){renderSeq(true)},50)}});
/* ================= GERENCIA (módulo 6): indicadores clave, todo calculado desde los módulos 1 a 5 ================= */
function gSemanas(n){var hoy=nowShift().fecha,d0=new Date(hoy+'T12:00:00'),dow=(d0.getDay()+6)%7,lun=addDays(hoy,-dow),W=[];
  for(var k=n-1;k>=0;k--){var ini=addDays(lun,-7*k),fin=addDays(ini,6),o={ini:ini,av:0,avP:0,perf:0,kg:0,vol:0,n:0};arr('disparos').forEach(function(d){if(d.fecha>=ini&&d.fecha<=fin){var c=calc(d);o.av+=num(d.avance);if(conPerf(d)){o.avP+=num(d.avance);o.perf+=num(d.perf)}if(num(d.kg)>0){o.kg+=num(d.kg);o.vol+=c.vol}o.n++}});W.push(o)}return W}
function gSpark(vals,col){if(vals.length<2)return '';var mn=Math.min.apply(null,vals),mx0=Math.max.apply(null,vals);vals=vals.map(function(v){return v-mn+(mx0-mn)*0.25});var mx=Math.max.apply(null,vals.concat([0.0001])),w=100,h=26,st=w/Math.max(1,vals.length-1);return '<svg viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="none" style="width:100%;height:26px" aria-hidden="true"><polyline fill="none" stroke="'+col+'" stroke-width="2" vector-effect="non-scaling-stroke" points="'+vals.map(function(v,i){return (i*st).toFixed(1)+','+(h-2-(v/mx)*(h-4)).toFixed(1)}).join(' ')+'"/></svg>'}
var GST={ok:'en meta',warn:'en alerta',bad:'crítico'};
function gTile(o){return '<a class="gt '+(o.st||'')+(o.lead?' lead':'')+'" href="#'+o.go+'"><span class="l">'+(o.st?'<i class="gdot" role="img" aria-label="'+GST[o.st]+'"></i>':'')+o.l+'</span><span class="v">'+o.v+'</span><span class="s">'+o.s+'</span>'+(o.lead&&o.bar!=null?'<span class="gbar"><i style="width:'+Math.max(0,Math.min(100,o.bar)).toFixed(1)+'%"></i></span>':'')+'</a>'}
function renderGer(){var hoy=nowShift().fecha,mes=hoy.slice(0,7),P=pro();
  var frs=arr('frentes').filter(function(f){return f.activo!==false&&f.tipo!=='Tajo'}),R=frs.map(function(f){return pmFr(f,mes)}),con=R.filter(function(r){return r.meta>0}),
    meta=con.reduce(function(a,r){return a+r.meta},0),real=con.reduce(function(a,r){return a+r.real},0),fc=con.reduce(function(a,r){return a+r.fc.p50},0),realTot=R.reduce(function(a,r){return a+r.real},0);
  var dm=arr('disparos').filter(function(d){return String(d.fecha).slice(0,7)===mes}),perf=dm.reduce(function(a,d){return a+num(d.perf)},0),av=dm.filter(conPerf).reduce(function(a,d){return a+num(d.avance)},0),dk=dm.filter(function(d){return num(d.kg)>0}),
    kg=dk.reduce(function(a,d){return a+num(d.kg)},0),avK=dk.reduce(function(a,d){return a+num(d.avance)},0),vol=dk.reduce(function(a,d){return a+calc(d).vol},0),eff=perf>0?av/perf*100:null,fcar=vol>0&&kg>0?kg/vol:null;
  var W=gSemanas(8),tar=arr('tareas'),A=planAdh(tar),
    eqs=arr('equipos'),ks=eqs.map(function(e){return eqKpi(e.id)}),df=ks.length?avg(ks.map(function(k){return k.DF})):null,ut=ks.length?avg(ks.map(function(k){return k.UT})):null,
    since=addDays(hoy,-6),agg={},hp=0;arr('controles').forEach(function(c){if(c.fecha>=since&&c.causa&&num(c.min)>0){agg[c.causa]=(agg[c.causa]||0)+num(c.min);hp+=num(c.min)}});
  var top=Object.keys(agg).sort(function(a,b){return agg[b]-agg[a]})[0],qw=qaWeeks(null).W||[],qs=qw.slice(-1)[0]||{},qconf=qs.n?qs.conf:null;
  var seq=null;if(window.SVE&&SVE.SEQ){var cap=seqCap(),ins=seqTajos().map(seqIn).filter(function(x){return x.largo>0&&x.ancho>0&&x.alto>0});if(ins.length){var SR=SVE.SEQ.secuenciar(ins,cap,Math.max(3,cap.meses)),t3=SR.plan.slice(0,3).reduce(function(a,p){return a+p.ton},0),oc=SR.plan.filter(function(p){return cap.ton&&p.ton<cap.ton*0.98&&(p.esperan||[]).length});seq={t3:t3,cap3:cap.ton?cap.ton*3:null,cuello:oc.length?(oc.filter(function(p){return p.esperan.some(function(e){return e.falta==='relleno'})}).length>=oc.length/2?'relleno':'orden'):null,oc:oc.length}}}
  function st3(v,ok,wa,inv){if(v==null)return '';return inv?(v<=ok?'ok':v<=wa?'warn':'bad'):(v>=ok?'ok':v>=wa?'warn':'bad')}
  var T=[
   {lead:1,l:'Avance del mes',v:meta?f0(real)+'<small>/ '+f0(meta)+' m</small>':f1(realTot)+'<small>m</small>',s:meta?'desarrollo, sin tajos · cierre esperado '+f0(fc)+' m':'pon metas por frente en Plan',st:meta?(fc>=meta?'ok':fc>=meta*0.9?'warn':'bad'):'',bar:meta?real/meta*100:null,go:'plan'},
   {l:'Eficiencia de avance',v:eff!=null?f0(eff)+'<small>%</small>':'—',s:'avance ÷ perforado · meta '+f0(P.tolEff)+' %',st:st3(eff,P.tolEff,P.tolEff-5),bar:eff,go:'voladura',sp:gSpark(W.filter(function(w){return w.perf>0}).map(function(w){return w.avP/w.perf*100}),'var(--accent)')},
   {l:'Factor de carga',v:fcar!=null?f2(fcar)+'<small>kg/m³</small>':'—',s:fcar!=null?f1(kg/Math.max(avK,0.01))+' kg por metro de avance':'sin explosivo registrado este mes',st:'',go:'voladura',sp:gSpark(W.filter(function(w){return w.vol>0}).map(function(w){return w.kg/w.vol}),'var(--mute)')},
   (function(){var cs=costoSum(dm);if(!cs)return {l:'Costo directo por metro',v:'—',s:'pon tus precios unitarios en Mina',st:'',go:'mina'};
     var top=COSTK.slice().sort(function(a,b){return cs[b[1]]-cs[a[1]]})[0],sp=gSpark(W.map(function(w){return costoSum(arr('disparos').filter(function(d){return d.fecha>=w.ini&&d.fecha<=addDays(w.ini,6)}))}).filter(function(x){return x.cpm!=null}).map(function(x){return x.cpm}),'var(--mute)');
     return {l:'Costo directo por metro',v:cs.cpm!=null?'$'+f0(cs.cpm)+'<small>USD/m</small>':'—',s:cs.cpm!=null?'perforación y voladura · mes · '+f0(cs.total)+' USD · mayor rubro: '+top[2].toLowerCase()+' ('+f0(cs[top[1]]/Math.max(cs.total,0.01)*100)+' %)':'sin avance registrado este mes',st:'',go:'gerencia',sp:sp}})(),
   {l:'Adherencia al programa',v:A.adh!=null?f0(A.adh)+'<small>%</small>':'—',s:A.adh!=null?adhTxt(A)+' · 7 días':'programa la semana desde Plan',st:A.adh!=null?st3(A.adh,90,70):'',bar:A.adh,go:'plan'},
   {l:'Disponibilidad de equipos',v:df!=null?f0(df*100)+'<small>%</small>':'—',s:ut!=null?'utilización '+f0(ut*100)+' % · 7 días':'registra tus equipos',st:df!=null?st3(df*100,90,75):'',bar:df!=null?df*100:null,go:'equipos'},
   {l:'Horas perdidas',v:f1(hp/60)+'<small>h</small>',s:top?'1.ª causa: '+esc(top)+' ('+f0(agg[top]/hp*100)+' %)':'sin demoras en 7 días',st:hp/60<=6?'ok':hp/60<=12?'warn':'bad',go:'control'},
   {l:'Conformidad QAQC',v:qconf!=null?f0(qconf)+'<small>%</small>':'—',s:qs.n?qs.n+' disparos evaluados · meta '+f0(P.metaConf)+' %':'sin evaluaciones esta semana',st:qconf!=null?st3(qconf,P.metaConf,P.metaConf-15):'',bar:qconf,go:'voladura'},
   {l:'Tajos · próximos 3 meses',v:seq?f0(seq.t3)+'<small>t</small>':'—',s:seq?(seq.cuello?'cuello de botella: '+seq.cuello+' ('+seq.oc+' meses)':'capacidad usada completa'):'arma la secuencia en Plan',st:seq?(seq.cuello?'warn':'ok'):'',bar:seq&&seq.cap3?seq.t3/seq.cap3*100:null,go:'plan'}];
  var nOk=T.filter(function(t){return t.st==='ok'}).length,nW=T.filter(function(t){return t.st==='warn'}).length,nB=T.filter(function(t){return t.st==='bad'}).length;
  $('#gTit').textContent='Resumen · '+new Date(hoy+'T12:00:00').toLocaleDateString('es-EC',{month:'long',year:'numeric'});
  $('#gSem').innerHTML='<span class="gsum"><span class="ok"><i class="gdot"></i>'+nOk+' en meta</span><span class="warn"><i class="gdot"></i>'+nW+' en alerta</span><span class="bad"><i class="gdot"></i>'+nB+' crítico'+(nB===1?'':'s')+'</span></span>';
  $('#gKpis').innerHTML=T.map(gTile).join('');
  /* avance semanal: barras con la meta semanal implícita */
  var mw=meta?meta/(pmDias(mes))*7:null,mx=Math.max.apply(null,W.map(function(w){return w.av}).concat([mw||0,1]))*1.12;
  $('#gSem8').innerHTML=(mw?'<div class="mute" style="font-size:12px;margin-bottom:4px"><span style="display:inline-block;width:16px;border-top:2px dashed var(--warn);vertical-align:middle"></span> meta '+f0(mw)+' m por semana</div>':'')+'<svg viewBox="0 0 320 150" style="width:100%;height:auto" role="img" aria-label="Avance semanal de las últimas 8 semanas">'+W.map(function(w,i){var x=12+i*38,h=w.av/mx*110;var cur=i===W.length-1;return '<rect x="'+x+'" y="'+(122-h).toFixed(1)+'" width="26" height="'+h.toFixed(1)+'" rx="2" fill="'+(cur?'var(--accent)':'var(--gbar-n)')+'"><title>'+f1(w.av)+' m</title></rect><text x="'+(x+13)+'" y="'+(116-h).toFixed(1)+'" text-anchor="middle" class="gv'+(cur?' cur':'')+'">'+(w.av?f0(w.av):'')+'</text><text x="'+(x+13)+'" y="138" text-anchor="middle" class="gx">'+fDate(w.ini).replace(/^\S+\s/,'')+'</text>'}).join('')+'<line x1="6" x2="314" y1="122.5" y2="122.5" stroke="var(--line)"/>'+
    (mw?'<line x1="6" x2="314" y1="'+(122-mw/mx*110).toFixed(1)+'" y2="'+(122-mw/mx*110).toFixed(1)+'" stroke="var(--warn)" stroke-dasharray="4 3"/>':'')+'</svg>';
  /* costo por metro por frente */
  (function(){var p=precios();if(!p){$('#gCost').innerHTML='<p class="empty">Pon los precios unitarios (explosivo, accesorios, perforación y mano de obra) en Mina para ver el costo por metro.</p>';return}
    var by={};dm.forEach(function(d){(by[d.frente]=by[d.frente]||[]).push(d)});var R2=Object.keys(by).map(function(k){return {n:frName(k),c:costoSum(by[k])}}).filter(function(r){return r.c.av>0}).sort(function(a,b){return b.c.cpm-a.c.cpm});
    if(!R2.length){$('#gCost').innerHTML='<p class="empty">Sin disparos con avance este mes.</p>';return}
    var col={exp:'var(--accent)',acc:'var(--warn)',perf:'var(--ok)',fijo:'var(--mute)'},mx=R2[0].c.cpm||1;
    $('#gCost').innerHTML='<div class="mute" style="font-size:12px;display:flex;flex-wrap:wrap;gap:10px;margin-bottom:8px">'+COSTK.map(function(k){return '<span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:'+col[k[1]]+';vertical-align:middle"></i> '+k[2]+'</span>'}).join('')+'</div><div style="display:grid;gap:10px">'+
     R2.map(function(r){var c=r.c;return '<div><div style="display:flex;justify-content:space-between;gap:8px;font-size:13px"><b style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(r.n)+'</b><span><b>$'+f0(c.cpm)+'</b> /m</span></div>'+
      '<div style="display:flex;height:10px;border-radius:5px;overflow:hidden;background:var(--line);margin-top:5px;width:'+Math.max(8,c.cpm/mx*100).toFixed(1)+'%">'+COSTK.map(function(k){return c.total>0?'<i title="'+k[2]+'" style="width:'+(c[k[1]]/c.total*100).toFixed(1)+'%;background:'+col[k[1]]+'"></i>':''}).join('')+'</div>'+
      '<div class="mute" style="font-size:12px;margin-top:3px">'+f1(c.av)+' m · '+c.n+' disparo'+(c.n===1?'':'s')+' · '+f0(c.total)+' USD</div></div>'}).join('')+'</div>'})();
  /* frentes contra su meta */
  var lbl={ok:'Llega',warn:'En riesgo',bad:'No llega'};
  $('#gFr').innerHTML=con.length?'<div style="display:grid;gap:12px">'+con.sort(function(a,b){return (a.fc.p50/a.meta)-(b.fc.p50/b.meta)}).map(function(r){var pc=Math.min(100,r.real/r.meta*100),pe=Math.min(100,r.esperadoHoy/r.meta*100),pf=Math.min(100,r.fc.p50/r.meta*100);
    return '<div><div style="display:flex;justify-content:space-between;gap:8px;font-size:13px"><b style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(r.fr.nombre)+'</b><span class="pill '+r.estado+'">'+lbl[r.estado]+'</span></div>'+
     '<div style="position:relative;height:12px;border-radius:6px;background:var(--line);margin-top:5px"><div style="position:absolute;inset:0 auto 0 0;width:'+pf+'%;border-radius:6px;background:var(--'+r.estado+');opacity:.25"></div><div style="position:absolute;inset:0 auto 0 0;width:'+pc+'%;border-radius:6px;background:var(--'+r.estado+')"></div><div title="esperado a hoy" style="position:absolute;top:-3px;bottom:-3px;left:calc('+pe+'% - 1px);width:2px;background:var(--ink)"></div></div>'+
     '<div class="mute" style="font-size:12px;margin-top:3px">'+f1(r.real)+' de '+f0(r.meta)+' m · cierre '+f0(r.fc.p50)+' m</div></div>'}).join('')+'</div>':'<p class="empty">Pon la meta del mes de cada frente en Plan.</p>'}
/* control del plan (reglas en plan.js) */
function pmVar(r,mes){if(!r.meta||r.fr.tipo==='Tajo'||mes+'-01'<addDays(nowShift().fecha,-60))return null;var P=pro(),S=arr('disparos').filter(function(d){return d.frente===r.fr.id}),
    pf=S.filter(function(d){return num(d.perf)>0}),v=PLANC.varianza(r.esperadoHoy,S.filter(function(d){return String(d.fecha).slice(0,7)===mes}),(P.tolEff||90)/100,pf.length?pf.reduce(function(a,d){return a+num(d.perf)},0)/pf.length:0);
  if(v&&r.turnosRest>0&&r.diasPas>=1)v.ysi=PLANC.ysi(v,v.n/r.diasPas*r.turnosRest/r.td,r.turnosRest/r.td/Math.max(1,7-libres().length));return v}
function pmVarTxt(v){var L=[],k=Math.round(Math.abs(v.n-v.nPlan));
  if(v.porDisparos<=-0.1)L.push('−'+f1(-v.porDisparos)+' m por disparos que no se hicieron (van '+v.n+', el plan pedía '+f0(v.nPlan)+')');else if(v.porDisparos>=0.1)L.push('+'+f1(v.porDisparos)+' m por más disparos ('+v.n+' contra '+f0(v.nPlan)+')');
  if(v.porRend<=-0.1)L.push('−'+f1(-v.porRend)+' m por bajo avance: se logra el '+f0(v.ef*100)+' % de lo perforado');else if(v.porRend>=0.1)L.push('+'+f1(v.porRend)+' m por buen avance: '+f0(v.ef*100)+' % de lo perforado');
  return L}
function pmVarHTML(R,mes){var V=R.map(function(r){return {r:r,v:pmVar(r,mes)}}).filter(function(x){return x.v});if(!V.length)return '';
  var ag={},tot=0,hoy=nowShift().fecha;arr('controles').forEach(function(c){if(String(c.fecha).slice(0,7)===mes&&c.fecha<=hoy&&c.causa&&num(c.min)>0){ag[c.causa]=(ag[c.causa]||0)+num(c.min);tot+=num(c.min)}});
  var cs=Object.keys(ag).sort(function(a,b){return ag[b]-ag[a]}).slice(0,3);
  return '<h4 style="margin:16px 0 8px">Por qué vamos así</h4><ul class="alerts">'+V.sort(function(a,b){return a.v.dif-b.v.dif}).map(function(x){var v=x.v,t=pmVarTxt(v),q=v.ysi,al=Math.abs(v.dif)<0.5,Y=[];
     if(q&&v.dif<0){if(q.rend>=0.5)Y.push('llegar al '+f0((pro().tolEff||90))+' % de avance daría '+f1(q.rend)+' m más');if(q.disparo>=0.5)Y.push('un disparo más por semana, '+f1(q.disparo)+' m más')}
     return '<li class="'+(v.dif<-0.5?(v.dif<-0.1*x.r.esperadoHoy?'bad':'warn'):'ok')+'"><div><b>'+esc(x.r.fr.nombre)+': '+(al?'al día con el plan':v.dif<0?'faltan '+f1(-v.dif)+' m a la fecha':'adelantado '+f1(v.dif)+' m')+'</b>'+t.map(function(s){return '<div>'+s+'</div>'}).join('')+(Y.length?'<div class="mute">Hasta fin de mes: '+Y.join('; ')+'.</div>':'')+'</div></li>'}).join('')+'</ul>'+
   (tot?'<p class="note" style="margin:8px 0 0">Tiempo perdido en el mes: '+f1(tot/60)+' h. Primero '+cs.map(function(c){return esc(c.toLowerCase())+' ('+f1(ag[c]/60)+' h)'}).join(', ')+'.</p>':'')}
/* ¿se puede cumplir la semana programada? */
function semRes(){var hoy=nowShift().fecha,td=Math.max(1,Math.round(24/cfg().turnoHoras)),sh=arr('disparos'),kg={},fo={};
  arr('frentes').forEach(function(f){var S=sh.filter(function(d){return d.frente===f.id&&num(d.kg)>0}).sort(function(a,b){return a.fecha<b.fecha?1:-1}).slice(0,10);if(S.length)kg[f.id]=S.reduce(function(a,d){return a+num(d.kg)},0)/S.length});
  focos().forEach(function(g){if(g.niv==='bad'&&!g.acc&&g.k.slice(0,3)==='fr:')fo[g.k.slice(3)]=true});
  var h0=ymd(new Date()),P=polvorin(cfg().polv,polIngresos(),sh,h0,addDays(h0,-60));
  return PLANC.semana({hoy:hoy,td:td,kg:kg,focos:fo,opera:esOp,saldo:P.conteo&&!P.viejo&&!P.neg?Math.max(0,P.saldo):null,
    plan:arr('tareas').filter(function(t){return /^pl-/.test(t.id)&&t.plan&&t.col!=='hecho'&&t.fecha}).map(function(t){return {frente:t.frente,fecha:t.fecha,n:num(t.plan.n)-(t.fecha===hoy?sh.filter(function(d){return d.frente===t.frente&&d.fecha===hoy}).length:0)}}),
    bloqueos:arr('tareas').filter(function(t){return t.bloq&&t.frente&&t.col!=='hecho'}).map(function(t){return {frente:t.frente,txt:t.titulo+': '+t.bloq}}),
    equipos:arr('equipos').map(function(e){var m=FOCOS.mant(e,hoy);return {nombre:e.nombre,frente:e.frente||null,estado:e.estado||'op',perf:/perfor|jumbo|jackleg/i.test((e.tipo||'')+' '+(e.nombre||''))&&!/simba|largo/i.test(e.tipo||''),dias:m?(m.falta<=0?0:m.dias):null}})})}
function resTxt(x){var d=fDate(x.fecha);return x.tipo==='bloqueo'?['Tarea bloqueada en '+frName(x.frente),x.txt]:x.tipo==='foco'?['Foco de riesgo sin acción en '+frName(x.frente),'Crea la acción en el Tablero antes de seguir con el avance.']:
  x.tipo==='parado'?['Equipo parado: '+x.equipo,'Trabaja en '+frName(x.frente)+', con '+x.nd+' día'+(x.nd>1?'s':'')+' programado'+(x.nd>1?'s':'')+'.']:
  x.tipo==='mant'?['Mantenimiento de '+x.equipo+(x.vencido?' vencido':' hacia el '+fDate(x.vence)),x.vencido?'Hay disparos programados hoy: haz el mantenimiento antes de seguir.':x.sug!==x.vence?'Ese día hay disparos. Mejor adelantarlo al '+fDate(x.sug)+', con menos programa.':'Ese día hay disparos: reserva las horas del mantenimiento.']:
  x.tipo==='capacidad'?['Demasiados disparos el '+d,'Se programaron '+x.pide+' y las perforadoras operativas alcanzan para '+x.cap+'.']:
  x.tipo==='libre'?['Disparos en día sin operación: '+d,'Muévelos a un día de trabajo.']:['El explosivo no alcanza desde el '+d,'La semana pide '+f0(x.kg)+' kg y hay '+f0(x.saldo)+' kg: faltan unos '+f0(x.faltan)+' kg.']}
function resId(x){return ('rs-'+x.tipo+'-'+(x.frente||'')+'-'+(x.equipo||'')+'-'+(x.vence||x.fecha)).replace(/[^A-Za-z0-9_-]/g,'_').slice(0,64)}
function renderSemRes(){var box=$('#semRes');if(!box)return;var S=semRes(),h='<div class="ph"><h3>¿Se puede cumplir la semana?</h3><small>próximos 7 días</small></div>';
  if(!S.total){box.innerHTML=h+'<div class="empty">Pon la meta de un frente y toca «Programar 7 días». Aquí verás qué impide cumplirlo: equipos, mantenimiento, explosivo o seguridad.</div>';return}
  h+='<p style="margin:0 0 10px"><span class="pill '+(S.listos===S.total?'ok':S.listos>=S.total*0.7?'warn':'bad')+'">'+S.listos+' de '+S.total+' jornadas listas</span> '+(S.res.length?'Resuelve esto antes de empezar cada jornada.':'Nada registrado impide cumplir lo programado.')+(S.kg?' <span class="mute">Explosivo para la semana: unos '+f0(S.kg)+' kg.</span>':'')+'</p>';
  if(S.res.length)h+='<ul class="alerts">'+S.res.map(function(x){var t=resTxt(x),ta=D.tareas[resId(x)];return '<li class="'+x.niv+'"><div style="flex:1;min-width:0"><b>'+esc(t[0])+'</b><div>'+esc(t[1])+'</div>'+(x.tipo==='bloqueo'?'':x.tipo==='foco'?'<a href="#control">Ver el foco</a>':ta?'<span class="mute">Tarea creada'+(ta.col==='hecho'?' y hecha':'')+'</span>':canWrite?'<button class="btn ghost sm" type="button" data-act="resTarea" data-id="'+esc(resId(x))+'" style="margin-top:6px">Crear tarea</button>':'')+'</div></li>'}).join('')+'</ul>';
  box.innerHTML=h}
/* meta del turno que pide el plan: lo programado ese día o, si no hay, el ritmo que falta para la meta del mes */
function metaTurno(f){var td=Math.max(1,Math.round(24/cfg().turnoHoras)),T=arr('tareas').filter(function(t){return /^pl-/.test(t.id)&&t.plan&&t.fecha===f});
  if(T.length)return {m:T.reduce(function(a,t){return a+num(t.plan.m)},0)/td,src:'programa'};if(!esOp(f))return null;
  var mes=f.slice(0,7),q=opDias(mes,+f.slice(8,10),pmDias(mes)),s=0;arr('frentes').forEach(function(x){var g=x.activo!==false&&x.tipo!=='Tajo'?num((x.metas||{})[mes]):0;if(g>0)s+=Math.max(0,g-arr('disparos').filter(function(d){return d.frente===x.id&&String(d.fecha).slice(0,7)===mes&&d.fecha<f}).reduce(function(a,d){return a+num(d.avance)},0))});
  return s>0&&q>0?{m:s/q/td,src:'meta del mes'}:null}
function renderPlanMes(force){var box=$('#planMes');if(!box)return;pmLimpiar();var mes=pmMes(),frs=arr('frentes').filter(function(f){return f.activo!==false}).sort(function(a,b){return a.nombre.localeCompare(b.nombre)});
  if(!force&&box.contains(document.activeElement)&&document.activeElement.tagName==='INPUT')return;
  var R=frs.map(function(f){return pmFr(f,mes)}),con=R.filter(function(r){return r.meta>0}),tM=con.reduce(function(a,r){return a+r.meta},0),tR=con.reduce(function(a,r){return a+r.real},0),tP=con.reduce(function(a,r){return a+r.fc.p50},0);
  var lbl={ok:'Llega',warn:'En riesgo',bad:'No llega',n:'Sin meta'};
  var h='<div class="ph"><h3>Plan del mes</h3><label class="r" style="display:flex;gap:6px;align-items:center;font-size:13px">Mes<input type="month" id="pmMes" value="'+mes+'" style="width:auto"></label></div>';
  if(!frs.length){box.innerHTML=h+'<p class="empty">Crea tus frentes en la pestaña Mina para planificar el mes.</p>';return}
  h+='<div class="kpis" style="margin-bottom:12px"><div class="kpi"><div class="l">Meta del mes</div><div class="v">'+f0(tM)+'<small>m</small></div><div class="s">'+con.length+' de '+frs.length+' frentes con meta</div></div>'+
    '<div class="kpi '+(tM?(tR>=tM*0.98?'ok':''):'')+'"><div class="l">Real acumulado</div><div class="v">'+f1(tR)+'<small>m</small></div><div class="s">'+(tM?f0(tR/tM*100)+' % de la meta':'—')+'</div></div>'+
    '<div class="kpi '+(tM?(tP>=tM?'ok':tP>=tM*0.9?'warn':'bad'):'')+'"><div class="l">Cierre esperado</div><div class="v">'+f0(tP)+'<small>m</small></div><div class="s">'+(tM?(tP>=tM?'cumple la meta':'faltan '+f0(tM-tP)+' m'):'pon una meta por frente')+'</div></div></div>';
  h+='<div class="tbl"><table><thead><tr><th>Frente</th><th class="n">Meta (m)</th><th class="n">Real</th><th style="min-width:140px">Avance contra el plan</th><th class="n">Ritmo real / necesario</th><th class="n">Cierre esperado</th><th>Estado</th></tr></thead><tbody>'+
   R.map(function(r){var pc=r.meta?Math.min(100,r.real/r.meta*100):0,pe=r.meta?Math.min(100,r.esperadoHoy/r.meta*100):0;
    return '<tr><td><b>'+esc(r.fr.nombre)+'</b><div class="mute" style="font-size:12px">'+(r.nAv?f2(r.mAv)+' m por disparo ('+r.nAv+' disparos)':'sin disparos: se asume 1,6 m por disparo')+(r.cal?' · ritmo real '+f1(r.cal.obs)+' disparos/día'+(r.cal.tope&&r.porRitmo!=null?' (muy bajo: cierre según ritmo real, '+f1(r.porRitmo)+' m/día)':''):r.meta&&r.porRitmo!=null?(r.ritmoAnt?' · inicio de mes: cierre según ritmo del mes anterior, ':' · cierre según ritmo real: ')+f1(r.porRitmo)+' m/día':r.meta&&r.soloModelo?' · sin historia: cierre solo con el modelo del ciclo, puede ser optimista':'')+'</div></td>'+
     '<td class="n" data-l="Meta del mes (m)"><input type="number" min="0" step="1" style="width:76px" data-pmeta="'+esc(r.fr.id)+'" value="'+(r.meta||'')+'"'+(canWrite?'':' disabled')+'>'+(function(o){return o&&o.de!==r.meta?'<div class="mute" style="font-size:12px">original '+f0(o.de)+' m, cambiada el '+fDate(o.f)+'</div>':''})(PLANC.metaOriginal(r.fr.metasH,mes))+'</td>'+
     '<td class="n" data-l="Real">'+f1(r.real)+' m<div class="mute" style="font-size:12px">'+r.n+' disparos</div></td>'+
     '<td data-l="Avance contra el plan">'+(r.meta?'<div style="position:relative;height:10px;border-radius:5px;background:var(--line)"><div style="position:absolute;inset:0 auto 0 0;width:'+pc+'%;border-radius:5px;background:var(--'+(r.real>=r.esperadoHoy*0.98?'ok':'warn')+')"></div><div title="Lo esperado a hoy" style="position:absolute;top:-3px;bottom:-3px;left:calc('+pe+'% - 1px);width:2px;background:var(--ink)"></div></div><div class="mute" style="font-size:12px;margin-top:3px">a hoy se esperaban '+f1(r.esperadoHoy)+' m</div>':'<span class="mute">—</span>')+'</td>'+
     '<td class="n" data-l="Ritmo real / necesario">'+f1(r.ritmoReal)+' / '+(r.meta?f1(r.ritmoNec):'—')+'<div class="mute" style="font-size:12px">m/día</div></td>'+
     '<td class="n" data-l="Cierre esperado"><b>'+f0(r.fc.p50)+' m</b><div class="mute" style="font-size:12px">'+f0(r.fc.p10)+'–'+f0(r.fc.p90)+' m</div></td>'+
     '<td data-l="Estado"><span class="pill '+r.estado+'">'+lbl[r.estado]+'</span>'+(r.meta&&canWrite&&mes===nowShift().fecha.slice(0,7)?'<div><button type="button" class="btn g sm" style="margin-top:6px" data-act="progSem" data-id="'+esc(r.fr.id)+'">Programar 7 días</button></div>':'')+(r.estado==='bad'&&r.diasMeta?'<div class="mute" style="font-size:12px">necesita '+f0(r.diasMeta)+' días más</div>':'')+'</td></tr>'}).join('')+
   '</tbody></table></div><p class="note" style="margin-top:8px">Cierre esperado: el valor central se cumple 1 de cada 2 meses; el rango va del pesimista (se supera 9 de cada 10 veces) al optimista. Se calcula simulando el ciclo de cada frente en los turnos que quedan, con su avance real por disparo. El rango suma la irregularidad real de los disparos por semana: con pocas semanas de historia sale más ancho. Supone que el frente sigue activo; si se va a detener, baja su meta. Tiempos del ciclo: Mina San Pedro, Chile (Vargas et al., 2014). Cuando el frente ya tiene 8 disparos en el mes, el ciclo se ajusta a su ritmo real de disparos por día.</p>';
  h+=pmVarHTML(R,mes);
  box.innerHTML=h}
document.addEventListener('change',function(e){var el=e.target;if(!el||!el.dataset)return;
  if(el.id==='pmMes'){ui.pmMes=/^\d{4}-\d{2}$/.test(el.value)?el.value:null;renderPlanMes(true);return}
  if(el.dataset.pmeta!=null){if(!canWrite)return;var fr=D.frentes[el.dataset.pmeta];if(!fr)return;var v=Math.max(0,Math.min(100000,num(el.value))),m=Object.assign({},fr.metas||{});if(v>0)m[pmMes()]=Math.round(v*10)/10;else delete m[pmMes()];
    var ch={metas:m},mh=PLANC.cambioMeta(fr.metasH,pmMes(),num((fr.metas||{})[pmMes()]),num(m[pmMes()]),nowShift().fecha,me);if(mh.length)ch.metasH=mh;patch('frentes',fr.id,ch);toast('Meta guardada');setTimeout(function(){renderPlanMes(true)},50)}});
function renderCardForm(){
  var box=$('#cardForm');if(ui.editCard===null){box.hidden=true;box.innerHTML='';return}
  var x=ui.editCard==='new'?{titulo:'',frente:'',tipo:'Avance',col:'hacer',resp:'',fecha:nowShift().fecha,prio:'P2',bloq:''}:D.tareas[ui.editCard];
  if(!x){ui.editCard=null;box.hidden=true;return}
  box.hidden=false;
  box.innerHTML='<form id="cf"><div class="ph"><h3>'+(ui.editCard==='new'?'Nueva tarea':'Editar tarea')+'</h3></div><div class="fields">'+
   '<label class="f full">Qué hay que hacer<input id="cTit" required value="'+esc(x.titulo)+'" placeholder="Ej.: Perforar y volar Galería 2"></label>'+
   '<label class="f">Frente<select id="cFr">'+frOpts(x.frente,'General (sin frente)')+'</select></label><label class="f">Tipo<select id="cTipo">'+tipoOpts(x.tipo)+'</select></label>'+
   '<label class="f">Columna<select id="cCol">'+opts(COLS.map(function(c){return [c[0],c[1]]}),x.col)+'</select></label><label class="f">Prioridad<select id="cPrio">'+opts([['P1','P1 · urgente'],['P2','P2 · normal'],['P3','P3 · cuando se pueda']],x.prio)+'</select></label>'+
   '<label class="f">Responsable<input id="cResp" value="'+esc(x.resp)+'" list="respL"><datalist id="respL">'+respList().map(function(r){return '<option value="'+esc(r)+'">'}).join('')+'</datalist></label><label class="f">Fecha<input type="date" id="cFecha" value="'+esc(x.fecha)+'"></label>'+
   '<label class="f full">Bloqueada por (vacío si no lo está)<input id="cBloq" value="'+esc(x.bloq)+'" placeholder="Ej.: Sin explosivo hasta el viernes"></label></div>'+
   '<div class="row" style="margin-top:14px"><button class="btn" type="submit">Guardar</button><button class="btn ghost" type="button" data-act="cancelCard">Cancelar</button>'+
   (ui.editCard!=='new'?(ui.confirm==='card'?'<span class="confirm" style="margin-left:auto"><button class="btn danger sm" type="button" data-act="delCard">Sí, borrar</button><button class="btn ghost sm" type="button" data-act="noConfirm">No</button></span>':'<button class="btn ghost" type="button" data-act="askDelCard" style="margin-left:auto">Borrar</button>'):'')+'</div></form>';
}
function moveCard(id,col){var x=D.tareas[id];if(!x||x.col===col)return;patch('tareas',id,{col:col});toast('Movida a '+COLS.filter(function(c){return c[0]===col})[0][1])}

/* ================= TURNO ================= */
function curT(){if(ui.tF===null){var n=nowShift();ui.tF=n.fecha;ui.tI=n.idx}return {f:ui.tF,i:ui.tI}}
function renderTurno(full){
  var c=curT(),t=tGet(c.f,c.i),r=realOf(c.f,c.i),n=nowShift();
  $('#intLbl').textContent=INT();
  if(document.activeElement!==$('#tFecha'))$('#tFecha').value=c.f;
  $('#tIdx').innerHTML=sNames().map(function(nm,i){return '<option value="'+i+'"'+(i===+c.i?' selected':'')+'>'+nm+' · '+sHours(i)+'</option>'}).join('');
  [['pAv','av'],['pT','t'],['pDis','dis']].forEach(function(p){var el=$('#'+p[0]);el.disabled=!canWrite;if(document.activeElement!==el)el.value=num(t.plan[p[1]])||''});
  var mt=c.f>=n.fecha&&canWrite?metaTurno(c.f):null;$('#pAvS').innerHTML=mt&&mt.m>=0.05&&Math.abs(num(t.plan.av)-mt.m)>=0.05?'<button class="lnk" type="button" data-act="usarMeta" data-id="'+(Math.round(mt.m*10)/10)+'">Usar '+f1(mt.m)+' m del '+(mt.src==='programa'?'programa':'plan del mes')+'</button>':'';
  var isNow=c.f===n.fecha&&+c.i===n.idx,isPast=c.f<n.fecha||(c.f===n.fecha&&+c.i<n.idx),frac=isNow?Math.max(n.horas,0.5)/H():isPast?1:0;
  function k(lbl,real,plan,unit,dec){var exp=plan*frac,cls=plan>0&&frac>0?ratioClass(exp>0?real/exp:1):'';return '<div class="kpi '+cls+'"><div class="l">'+lbl+'</div><div class="v">'+(dec?f1(real):f0(real))+'<small>'+unit+(plan>0?' / '+(dec?f1(plan):f0(plan)):'')+'</small></div><div class="s">'+(plan>0?f0(real/plan*100)+' % de la meta'+(isNow?' · esperado ahora '+(dec?f1(exp):f0(exp)):''):'Sin meta')+'</div></div>'}
  var lost=0;r.ctrls.forEach(function(x){lost+=num(x.min)});
  $('#tKpis').innerHTML=k('Avance',r.av,num(t.plan.av),'m',1)+k('Extracción',r.t,num(t.plan.t),'t',0)+k('Disparos',r.dis,num(t.plan.dis),'',0)+'<div class="kpi '+(lost>60?'bad':lost>0?'warn':'ok')+'"><div class="l">Tiempo perdido</div><div class="v">'+f1(lost/60)+'<small>h</small></div><div class="s">'+r.ctrls.filter(function(x){return x.causa}).length+' desvío(s) registrados</div></div>';
  segRender(c,t);
  curve('#tChart',t,r.ctrls,isNow?n.horas:null);
  var cs=r.ctrls;
  $('#tCtrl').innerHTML='<thead><tr><th>Hora</th><th class="n">Avance</th><th class="n">Extr.</th><th>Estado</th><th>Demora y acción</th><th class="w"></th></tr></thead><tbody>'+(cs.length?cs.map(function(x){
     var fr=x.h/H(),ra=[];if(num(t.plan.av)>0)ra.push(num(x.av)/(num(t.plan.av)*fr));if(num(t.plan.t)>0)ra.push(num(x.t)/(num(t.plan.t)*fr));
     var rr=ra.length?Math.min.apply(null,ra):null,cl=rr==null?'n':ratioClass(rr),ta=x.tareaId?D.tareas[x.tareaId]:null;
     return '<tr><td class="mono">'+esc(x.h)+' h</td><td class="n" data-l="Avance">'+f1(num(x.av))+' m</td><td class="n" data-l="Extracción">'+f0(num(x.t))+' t</td><td data-l="Estado"><span class="pill '+cl+'">'+(rr==null?'Sin meta':f0(rr*100)+' %')+'</span></td><td data-l="Demora y acción">'+(x.causa?'<b>'+esc(x.causa)+'</b>'+(num(x.min)?' · '+f0(num(x.min))+' min':''):'<span class="mute">—</span>')+(x.nota?'<br><small class="mute">'+esc(x.nota)+'</small>':'')+
       (ta?'<br><small>Acción: '+esc(ta.titulo)+' ('+COLS.filter(function(cc){return cc[0]===ta.col})[0][1].toLowerCase()+')</small>':(x.causa?'<br><button class="btn ghost sm w" type="button" data-act="mkAction" data-id="'+esc(x.id)+'" style="margin-top:4px">Crear acción en el tablero</button>':''))+'</td>'+
       '<td class="w">'+(ui.confirm==='ctrl'+x.id?'<span class="confirm"><button class="btn danger sm" type="button" data-act="delCtrl" data-id="'+esc(x.id)+'">Borrar</button><button class="btn ghost sm" type="button" data-act="noConfirm">No</button></span>':(canAdmin||!x.por||x.por===me?'<button class="btn ghost sm" type="button" data-act="askDelCtrl" data-id="'+esc(x.id)+'" aria-label="Borrar control">✕</button>':''))+'</td></tr>'}).join(''):'<tr><td colspan="6" class="mute">Aún no hay controles en este turno.</td></tr>')+'</tbody>';
  if(full||!$('#ctrlForm').innerHTML)ctrlForm(c,r,cs,isNow,n);
  if(document.activeElement!==$('#tCierre')){$('#tCierre').value=t.cierre||'';$('#tCierre').disabled=!canWrite}
  visRender(c,full,isNow,isPast);
  $('#tResumen').value=resumen(c.f,c.i);
}
function ctrlForm(c,r,cs,isNow,n){
  var used={};cs.forEach(function(x){used[x.h]=1});var hs=[];for(var h=INT();h<=H();h+=INT())hs.push(h);
  var sug=hs.filter(function(h){return !used[h]})[0]||H();if(isNow){var hn=Math.floor(n.horas/INT())*INT();if(hn>0)sug=hn;var lim=Math.max(INT(),Math.ceil(n.horas/INT())*INT());hs=hs.filter(function(h){return h<=lim||used[h]});if(sug>lim)sug=hs[hs.length-1]}
  var last=cs[cs.length-1];
  $('#ctrlForm').innerHTML='<h3 style="font-size:16px;margin-bottom:10px">Registrar control</h3><div class="fields">'+
   '<label class="f">Hora del turno<select id="cH">'+hs.map(function(h){return '<option value="'+h+'"'+(h===sug?' selected':'')+'>'+h+' h'+(used[h]?' (reemplaza)':'')+'</option>'}).join('')+'</select></label>'+
   '<label class="f">Avance acumulado (m)<input type="number" id="cAv" step="0.01" min="0" value="'+(Math.round(r.av*100)/100)+'"></label>'+
   '<label class="f">Extracción acumulada (t)<input type="number" id="cT" step="1" min="0" value="'+(last?num(last.t):'')+'"></label>'+
   '<label class="f">Disparos<input type="number" id="cDis" step="1" min="0" value="'+r.dis+'"></label>'+
   '<label class="f">Frente de la demora<select id="cFrD">'+frOpts((shotsOf(c.f,c.i).slice(-1)[0]||{}).frente||'','Sin frente')+'</select></label>'+
   '<label class="f">Causa de demora<select id="cCausa"><option value="">Sin demora</option>'+CAUSAS.map(function(x){return '<option>'+x+'</option>'}).join('')+'</select></label>'+
   '<label class="f">Minutos perdidos<input type="number" id="cMin" step="5" min="0" placeholder="0"></label>'+
   '<label class="f full">Nota<input id="cNota" placeholder="Qué pasó y dónde"></label></div>'+
   '<label class="row" style="margin-top:10px;font-size:14px;gap:8px"><input type="checkbox" id="cMk" checked style="width:18px;min-height:18px"> Si hay causa, crear la acción en el tablero</label>'+
   '<p class="note" style="margin:6px 0 10px">Avance y disparos vienen de las voladuras registradas en este turno.</p><button class="btn" type="submit">Guardar control</button>';
}
/* ---------- inicio de turno: verificación de seguridad (se guarda dentro del turno, campo opcional seg) ---------- */
var SEG=[['gas','Gases y ventilación medidos en los frentes (O₂, CO, NO₂, CO₂, H₂S)'],['desat','Desatado de rocas: techo y hastiales revisados antes de entrar'],['sost','Sostenimiento revisado (pernos, malla, cuadros)'],['tiros','Frentes revisados por tiros fallados del turno anterior'],['epp','Personal con EPP completo y lámpara cargada'],['eq','Inspección de pre-uso de equipos hecha'],['exp','Explosivos y accesorios separados; polvorín cerrado con llave'],['ruta','Rutas de escape, refugio y extintores libres'],['com','Comunicación con superficie probada']];
var segLoc={};function segCur(t){var a=t&&t.seg,l=t&&segLoc[t.id];return l&&(!a||(+a.ts||0)<=l.ts)?l:a}
function segEstado(t){t=t?Object.assign({},t,{seg:segCur(t)}):t;var o=(t&&t.seg&&t.seg.ok)||{},n=SEG.filter(function(x){return o[x[0]]===true}).length;return {n:n,N:SEG.length,falta:SEG.filter(function(x){return o[x[0]]!==true}),obs:(t&&t.seg&&t.seg.obs)||'',por:(t&&t.seg&&t.seg.por)||'',ts:(t&&t.seg&&t.seg.ts)||null}}
function segRender(c,t){var el=$('#tSeg');if(!el)return;var e=segEstado(t),sc=segCur(t),o=(sc&&sc.ok)||{},cls=e.n===e.N?'ok':e.n===0?'bad':'warn';
  var ae=document.activeElement&&document.activeElement.id==='segObs';
  var head='<div class="ph"><h3>Inicio de turno · seguridad</h3><span class="r pill '+cls+'">'+(e.n===e.N?'Completo ':'')+e.n+' de '+e.N+'</span></div>';
  var lista='<div class="segl">'+SEG.map(function(x){return '<label class="segi"><input type="checkbox" data-seg="'+x[0]+'"'+(o[x[0]]===true?' checked':'')+(canWrite?'':' disabled')+'><span>'+x[1]+'</span></label>'}).join('')+'</div>';
  var pie='<label class="f" style="margin-top:10px">Condición insegura u observación<input id="segObs" maxlength="300" placeholder="Ej.: Techo suelto en Galería 2, se señalizó y se desató"'+(canWrite?'':' disabled')+'></label>'+
    '<p class="note" style="margin:6px 0 0">'+(e.por?'Verificado por '+esc(e.por)+(e.ts?' · '+new Date(e.ts).toLocaleTimeString('es-EC',{hour:'2-digit',minute:'2-digit'}):'')+' · ':'')+(e.n<e.N?'No se ingresa a un frente con un punto pendiente sin corregirlo o señalizarlo.':'Todo verificado: buen turno.')+'</p>';
  var gz=gasEval(sc&&sc.gas),gasH='<div class="grid3" style="margin-top:10px">'+GASL.map(function(g){return '<label class="f">'+g[1]+' ('+g[2]+')<input type="text" inputmode="decimal" maxlength="8" autocomplete="off" data-gasf="'+g[0]+'" id="segG_'+g[0]+'" placeholder="'+g[5]+'"'+(canWrite?'':' disabled')+'></label>'}).join('')+'</div>'+
    '<p class="note" id="segGasN" style="margin:4px 0 0">'+gasNota(gz)+'</p>';
  var hh=head+lista+gasH+pie;if(el._k!==hh){el._k=hh;el.innerHTML=hh}var ob=$('#segObs');if(ob&&!ae&&ob.value!==e.obs)ob.value=e.obs;
  GASL.forEach(function(g){var ip=$('#segG_'+g[0]),v=sc&&sc.gas&&sc.gas[g[0]];if(ip&&document.activeElement!==ip){var sv=v==null?'':String(v).replace('.',',');if(gasNum(ip.value)!==gasNum(sv))ip.value=sv}})}
/* lecturas de gases al inicio de turno (campo opcional seg.gas); límites de normas.js: referencia internacional */
var GASL=[['o2','O₂','%','min','20,9'],['co','CO','ppm','max','0'],['no2','NO₂','ppm','max','0'],['co2','CO₂','ppm','max','400'],['h2s','H₂S','ppm','max','0']].map(function(g){return [g[0],g[1],g[2],g[3],NORMAS_MINA.C[g[0]].int.v,g[4]]});
var GASR=GASL.map(function(g){return g[1]+(g[3]==='min'?' ≥ ':' ≤ ')+String(g[4]).replace('.',',')+' '+g[2]}).join(', ')+'. Referencia internacional (30 CFR 57.5015 y TLV de ACGIH). <a href="normas/">Ver fuentes y mínimos de tu país</a>';
function gasNum(v){if(v===''||v==null)return null;var n=parseFloat(String(v).replace(',','.'));return isFinite(n)&&n>=0&&n<=1e5?n:null}
function gasEval(g){g=g||{};var fuera=[],n=0;GASL.forEach(function(x){var v=g[x[0]];if(v==null)return;n++;if((x[3]==='min'?v<x[4]:v>x[4])||(x[0]==='o2'&&v>23.5))fuera.push(x[1]+' '+String(v).replace('.',',')+' '+x[2])});return {n:n,fuera:fuera}}
function gasNota(z){return z.fuera.length?'<b style="color:var(--bad)">Fuera de límite: '+esc(z.fuera.join(' · '))+'.</b> Ventila y vuelve a medir antes de ingresar.':z.n?'Lecturas dentro de referencia: '+GASR:'Anota las lecturas del detector en el frente más crítico. '+GASR}
function segGuardar(campo,val){var c=curT(),t=Object.assign({},tGet(c.f,c.i)),sg=Object.assign({ok:{}},segCur(t)||{});sg.ok=Object.assign({},sg.ok);
  if(campo==='obs')sg.obs=String(val||'').slice(0,300);else if(campo.indexOf('gas:')===0){sg.gas=Object.assign({},sg.gas);var gk=campo.slice(4),gv=gasNum(val);if(gv==null)delete sg.gas[gk];else sg.gas[gk]=gv}else sg.ok[campo]=!!val;
  sg.por=(typeof meProf!=='undefined'&&meProf&&meProf.name)||sg.por||'';sg.ts=Date.now();segLoc[t.id]=sg;t.seg=sg;put('turnos',t)}
document.addEventListener('change',function(e){var el=e.target;if(!el||!el.dataset||!el.dataset.seg||!canWrite)return;segGuardar(el.dataset.seg,el.checked);var c=curT();segRender(c,tGet(c.f,c.i))});
var gasT={};document.addEventListener('input',function(e){var el=e.target;if(!el||!el.dataset||!el.dataset.gasf||!canWrite)return;var k=el.dataset.gasf,v=el.value;var n=$('#segGasN');if(n){var c0=curT(),sc0=segCur(tGet(c0.f,c0.i)),g0=Object.assign({},sc0&&sc0.gas),gv=gasNum(v);if(gv==null)delete g0[k];else g0[k]=gv;n.innerHTML=gasNota(gasEval(g0))}
  clearTimeout(gasT[k]);gasT[k]=setTimeout(function(){segGuardar('gas:'+k,v)},800)});
var segT;document.addEventListener('input',function(e){if(!e.target||e.target.id!=='segObs'||!canWrite)return;var v=e.target.value;clearTimeout(segT);segT=setTimeout(function(){segGuardar('obs',v)},800)});
/* ---------- visitas a frentes: cada supervisor registra lo que encuentra al llegar (colección visitas) ---------- */
var VEST=[['ok','Completo','ok'],['curso','En curso','n'],['pend','Pendiente','warn'],['no','No realizado','bad']];
var VSEV=[['alto','Alto','bad'],['medio','Medio','warn'],['bajo','Bajo','n']];
var VEQ=[['op','Operativo','ok'],['obs','Con observación','warn'],['par','Parado','bad']];
var VAREA=['Mantenimiento','Logística / almacén','Geomecánica','Topografía','Ventilación','Seguridad','Servicios','Otro'];
var VUND=['m','t','taladros','pernos','m³','%'];
function vFind(L,k,d){return L.filter(function(x){return x[0]===k})[0]||d}
function vEst(k){return vFind(VEST,k,['','Sin estado','n'])}
function hmNow(){var d=new Date();return z(d.getHours())+':'+z(d.getMinutes())}
function vKey(v){var m=String(v.hora||'').match(/^(\d{1,2}):(\d{2})$/),st=((cfg().inicio+(+v.i||0)*H())%24)*60;if(!m)return 9999+((v.ts||0)%1e6)/1e6;return (((+m[1])*60+(+m[2])-st)%1440+1440)%1440}
function visOf(f,i){return arr('visitas').filter(function(v){return v.fecha===f&&+v.i===+i&&v.frente}).sort(function(a,b){return vKey(a)-vKey(b)||(a.ts||0)-(b.ts||0)})}
function visLast(f,i,fr){var l=visOf(f,i).filter(function(v){return v.frente===fr});return l[l.length-1]||null}
function visQuien(v){return (me&&v.por===me)||(mode!=='db'&&!v.pn)?'Tú':(v.pn||'Supervisor')}
function fCant(v){var c=num(v.cant);return c?(c%1?f1(c):f0(c))+(v.und?' '+v.und:''):''}
function visTxt(v){return (v.act||'Visita')+' · '+vEst(v.est)[1].toLowerCase()+(fCant(v)?' · '+fCant(v):'')}
function visPill(v){var e=vEst(v.est);return '<span class="pill '+(esPar(v.act)?'bad':e[2])+'">'+esc((v.act||'Visita')+' · '+e[1].toLowerCase())+'</span>'}
var visD=null;
function visNew(fr){visD={frente:fr||'',hora:hmNow(),act:'',est:'',cant:'',und:'m',causa:'',obs:'',sev:'',sdesc:'',equipo:'',eqe:'',req:'',area:'',mas:false}}
function visChips(k,list,sel,lbl){return '<div class="chips" role="group" aria-label="'+esc(lbl)+'">'+list.map(function(x){var v=Array.isArray(x)?x[0]:x,l=Array.isArray(x)?x[1]:x,on=String(sel)===String(v);return '<button type="button" data-visc="'+k+'" data-v="'+esc(v)+'" aria-pressed="'+on+'"'+(on?' class="on"':'')+'>'+esc(l)+'</button>'}).join('')+'</div>'}
function visFrOpts(f,sel){var act=pzFrentes(f),ids={};act.forEach(function(x){ids[x.id]=1});var otros=arr('frentes').filter(function(x){return !ids[x.id]}).sort(function(a,b){return a.nombre.localeCompare(b.nombre)});
  function o(x){return '<option value="'+esc(x.id)+'"'+(x.id===sel?' selected':'')+'>'+esc(x.nombre)+'</option>'}
  return '<option value="">Elige el frente</option>'+(act.length?'<optgroup label="Frentes activos">'+act.map(o).join('')+'</optgroup>':'')+(otros.length?'<optgroup label="Otros frentes">'+otros.map(o).join('')+'</optgroup>':'')}
function visForm(c,isFut){var fm=$('#visForm');if(!fm)return;
  if(!canWrite){fm.hidden=true;fm.innerHTML='';return}fm.hidden=false;
  if(isFut){fm.innerHTML='<p class="note">Este turno todavía no empieza. Las visitas se registran durante el turno.</p>';return}
  if(!arr('frentes').length){fm.innerHTML='<div class="empty">Agrega tus frentes en <a href="#mina">Mina</a> para registrar visitas.</div>';return}
  if(!visD)visNew('');var d=visD,falta=d.est==='pend'||d.est==='no',eqs=arr('equipos').sort(function(a,b){return String(a.nombre).localeCompare(String(b.nombre))});
  fm.innerHTML='<h3 style="font-size:16px;margin-bottom:10px">Registrar visita</h3><div class="fields">'+
   '<label class="f">Frente<select id="visFr" data-vis="frente">'+visFrOpts(c.f,d.frente)+'</select></label>'+
   '<label class="f">Hora de llegada<input type="time" id="visHora" data-vis="hora" value="'+esc(d.hora)+'"></label></div>'+
   '<div class="f" style="margin:12px 0 6px">Actividad que encuentras</div>'+visChips('act',ciclo(),d.act,'Actividad')+
   '<div class="f" style="margin:12px 0 6px">Estado</div>'+visChips('est',VEST,d.est,'Estado')+
   '<div class="fields" style="margin-top:12px">'+
   '<label class="f">Cantidad<input type="number" id="visCant" data-vis="cant" step="0.1" min="0" inputmode="decimal" value="'+esc(d.cant)+'" placeholder="Opcional"></label>'+
   '<label class="f">Unidad<select data-vis="und">'+opts(VUND,d.und)+'</select></label>'+
   (falta?'<label class="f">Causa<select id="visCausa" data-vis="causa"><option value="">Elige la causa</option>'+opts(CAUSAS,d.causa)+'</select></label>':'')+
   '<label class="f full">Observación<input data-vis="obs" maxlength="300" value="'+esc(d.obs)+'" placeholder="Lo que viste y lo que se acordó en el frente"></label></div>'+
   '<details id="visMas" style="margin-top:12px"'+(d.mas?' open':'')+'><summary style="cursor:pointer;font-weight:600">Seguridad, equipo o requerimiento</summary>'+
     '<div class="f" style="margin:12px 0 6px">Hallazgo de seguridad · severidad</div>'+visChips('sev',VSEV,d.sev,'Severidad')+
     '<label class="f" style="margin-top:8px">Descripción del hallazgo<input id="visSd" data-vis="sdesc" maxlength="300" value="'+esc(d.sdesc)+'" placeholder="Qué condición, dónde y qué se hizo"></label>'+
     '<div class="fields" style="margin-top:12px"><label class="f">Equipo en el frente<select id="visEq" data-vis="equipo"><option value="">Ninguno</option>'+eqs.map(function(e){return '<option value="'+esc(e.id)+'"'+(e.id===d.equipo?' selected':'')+'>'+esc(e.nombre)+'</option>'}).join('')+'</select></label></div>'+
     (eqs.length?'<div style="margin-top:8px">'+visChips('eqe',VEQ,d.eqe,'Estado del equipo')+'</div>':'<p class="note">Registra los equipos en Equipos para elegirlos aquí.</p>')+
     '<div class="fields" style="margin-top:12px"><label class="f full">Requerimiento<input data-vis="req" maxlength="300" value="'+esc(d.req)+'" placeholder="Ej.: 20 pernos y una malla para el frente"></label>'+
     '<label class="f">Área que atiende<select data-vis="area"><option value="">Elige el área</option>'+opts(VAREA,d.area)+'</select></label></div></details>'+
   '<div class="row w" style="margin-top:14px"><button class="btn" type="submit">Guardar visita</button><span class="note">Se guarda sin señal y se envía al volver la conexión.</span></div>'}
document.addEventListener('input',function(e){var el=e.target;if(!el||!el.dataset||!el.dataset.vis||!visD)return;visD[el.dataset.vis]=el.value});
document.addEventListener('change',function(e){var el=e.target;if(!el||!el.dataset||!el.dataset.vis||!visD)return;visD[el.dataset.vis]=el.value;
  if(el.dataset.vis==='equipo'&&el.value&&!visD.eqe){visD.eqe='op';visForm(curT(),false)}});
document.addEventListener('toggle',function(e){if(e.target&&e.target.id==='visMas'&&visD)visD.mas=e.target.open},true);
document.addEventListener('click',function(e){var b=e.target.closest('[data-visc]');if(!b||!visD)return;var k=b.dataset.visc,v=b.dataset.v;
  visD[k]=visD[k]===v&&k!=='act'&&k!=='est'?'':v;if(k==='est'&&v!=='pend'&&v!=='no')visD.causa='';visForm(curT(),false);
  var nb=document.querySelector('[data-visc="'+k+'"][data-v="'+(window.CSS&&CSS.escape?CSS.escape(v):v)+'"]');if(nb)nb.focus()});
document.addEventListener('submit',function(e){if(!e.target||e.target.id!=='visForm')return;e.preventDefault();e.stopImmediatePropagation();if(!visD||!canWrite)return;
  var d=visD,c=curT();
  if(!d.frente){toast('Elige el frente que estás visitando');$('#visFr').focus();return}
  if(!/^\d{1,2}:\d{2}$/.test(d.hora||'')){toast('Indica la hora de llegada');$('#visHora').focus();return}
  if(!d.act){toast('Elige la actividad que encuentras en el frente');return}
  if(!d.est){toast('Elige el estado de la actividad');return}
  if((d.est==='pend'||d.est==='no')&&!d.causa){toast('Indica la causa: queda '+vEst(d.est)[1].toLowerCase());var cs=$('#visCausa');if(cs)cs.focus();return}
  if(d.sev&&String(d.sdesc||'').trim().length<5){visD.mas=true;visForm(c,false);toast('Describe el hallazgo de seguridad');var sd=$('#visSd');if(sd)sd.focus();return}
  if(String(d.sdesc||'').trim()&&!d.sev){visD.mas=true;visForm(c,false);toast('Marca la severidad del hallazgo: alto, medio o bajo');return}
  if(d.eqe&&!d.equipo){visD.mas=true;visForm(c,false);toast('Elige el equipo');var se=$('#visEq');if(se)se.focus();return}
  var o={id:uid(),fecha:c.f,i:+c.i,frente:d.frente,hora:d.hora,act:d.act,est:d.est,pn:(meProf&&meProf.name)||''};
  if(num(d.cant)>0){o.cant=num(d.cant);o.und=d.und||''}
  ['causa','obs','sev','sdesc','equipo','eqe','req'].forEach(function(k){var v=String(d[k]||'').trim();if(v)o[k]=v.slice(0,300)});
  if(o.req)o.area=d.area||'Otro';
  put('visitas',o);var nm=frName(o.frente);visNew('');visForm(c,false);schedule();toast('Visita a '+nm+' guardada ('+o.hora+')')},true);
function visRender(c,full,isNow,isPast){var el=$('#visRes');if(!el)return;var isFut=!isNow&&!isPast;
  if(full||!$('#visForm').innerHTML||(visD&&!canWrite))visForm(c,isFut);
  var V=visOf(c.f,c.i),F=pzFrentes(c.f),vis={},sup={};
  V.forEach(function(v){vis[v.frente]=v;var k=v.por||v.pn||'?';var s=sup[k]||(sup[k]={q:visQuien(v),n:0,fr:{},last:v,me:me&&v.por===me});s.n++;s.fr[v.frente]=1;s.last=v});
  var nV=Object.keys(vis).length,sin=F.filter(function(fr){return !vis[fr.id]});
  $('#visSub').textContent=V.length?V.length+' visita'+(V.length>1?'s':'')+' · '+nV+' frente'+(nV>1?'s':'')+(F.length?' de '+F.length+' activos':''):'';
  if(!V.length){var eh=isFut?'':'<div style="margin-top:14px;border-top:1px dashed var(--line);padding-top:12px"><p class="note" style="margin:0 0 8px">Aún no hay visitas en este turno.'+(sin.length?' Frentes activos por visitar ('+sin.length+'):':'')+'</p>'+(sin.length&&canWrite?'<div class="chips" role="group" aria-label="Frentes por visitar">'+sin.map(function(x){return '<button type="button" data-act="visOtra" data-id="'+esc(x.id)+'">'+esc(x.nombre)+'</button>'}).join('')+'</div>':sin.length?'<p>'+sin.map(function(x){return '<span class="pill warn" style="margin:0 4px 4px 0">'+esc(x.nombre)+'</span>'}).join('')+'</p>':'')+'</div>';if(el._k!==eh){el._k=eh;el.innerHTML=eh}return}
  var h='<div class="g2" style="margin-top:16px"><div><h4 class="vis-h">Supervisores</h4><ul class="vis-l">'+Object.keys(sup).map(function(k){var s=sup[k];
      return '<li><b>'+esc(s.q)+'</b> · '+Object.keys(s.fr).length+' frente'+(Object.keys(s.fr).length>1?'s':'')+' · '+s.n+' visita'+(s.n>1?'s':'')+' · última '+esc(s.last.hora)+' en '+esc(frName(s.last.frente))+
        (s.me&&canWrite&&!isFut?'<div class="chips" style="margin-top:6px" role="group" aria-label="Volver a un frente">'+Object.keys(s.fr).map(function(fr){return '<button type="button" data-act="visOtra" data-id="'+esc(fr)+'">+ '+esc(frName(fr))+'</button>'}).join('')+'</div>':'')+'</li>'}).join('')+'</ul>'+
    (sin.length?'<h4 class="vis-h">Frentes activos sin visita</h4><p>'+sin.map(function(x){return '<span class="pill warn" style="margin:0 4px 4px 0">'+esc(x.nombre)+'</span>'}).join('')+'</p>':'<p class="note">Todos los frentes activos tienen visita.</p>')+'</div>';
  var sg=V.filter(function(v){return v.sev}).sort(function(a,b){return VSEV.indexOf(vFind(VSEV,a.sev))-VSEV.indexOf(vFind(VSEV,b.sev))||vKey(a)-vKey(b)});
  var eq=V.filter(function(v){return v.equipo&&v.eqe&&v.eqe!=='op'}),rq=V.filter(function(v){return v.req});
  h+='<div><h4 class="vis-h">Seguridad</h4>'+(sg.length?'<ul class="vis-l">'+sg.map(function(v){var s=vFind(VSEV,v.sev,VSEV[2]);return '<li><span class="pill '+s[2]+'">'+s[1]+'</span> <b>'+esc(frName(v.frente))+'</b> · '+esc(v.sdesc||'')+'<small class="mute"> · '+esc(v.hora)+' · '+esc(visQuien(v))+'</small></li>'}).join('')+'</ul>':'<p class="note">Sin hallazgos registrados.</p>')+
    (eq.length?'<h4 class="vis-h">Equipos</h4><ul class="vis-l">'+eq.map(function(v){var e=D.equipos[v.equipo],s=vFind(VEQ,v.eqe,VEQ[1]);return '<li><span class="pill '+s[2]+'">'+s[1]+'</span> <b>'+esc(e?e.nombre:'Equipo')+'</b> en '+esc(frName(v.frente))+'<small class="mute"> · '+esc(v.hora)+'</small></li>'}).join('')+'</ul>':'')+
    (rq.length?'<h4 class="vis-h">Requerimientos</h4><ul class="vis-l">'+rq.slice().sort(function(a,b){return String(a.area).localeCompare(String(b.area))}).map(function(v){return '<li><b>'+esc(v.area||'Otro')+'</b> · '+esc(frName(v.frente))+': '+esc(v.req)+'<small class="mute"> · '+esc(visQuien(v))+'</small></li>'}).join('')+'</ul>':'')+'</div></div>';
  h+='<h4 class="vis-h" style="margin-top:16px">Recorrido del turno</h4><ul class="vis-l vis-r">'+V.slice().reverse().map(function(v){
      var det=[];if(fCant(v))det.push(fCant(v));if(v.causa)det.push('<b>'+esc(v.causa)+'</b>');if(v.obs)det.push(esc(v.obs));
      var own=canAdmin||(me&&v.por===me)||(!me&&mode!=='db');
      return '<li><span class="mono">'+esc(v.hora)+'</span><div><b>'+esc(frName(v.frente))+'</b> '+visPill(v)+(det.length?'<br><small>'+det.join(' · ')+'</small>':'')+'<br><small class="mute">'+esc(visQuien(v))+'</small></div>'+
        '<span>'+(!canWrite?'':ui.confirm==='vis'+v.id?'<span class="confirm"><button class="btn danger sm" type="button" data-act="delVis" data-id="'+esc(v.id)+'">Borrar</button><button class="btn ghost sm" type="button" data-act="noConfirm">No</button></span>':(own?'<button class="btn ghost sm" type="button" data-act="askDelVis" data-id="'+esc(v.id)+'" aria-label="Borrar visita">✕</button>':''))+'</span></li>'}).join('')+'</ul>';
  if(el._k!==h){el._k=h;el.innerHTML=h}}
document.addEventListener('click',function(e){var b=e.target.closest('[data-act]');if(!b)return;var a=b.dataset.act,id=b.dataset.id;
  if(a==='askDelVis'){ui.confirm='vis'+id;schedule()}
  else if(a==='delVis'){del('visitas',id);ui.confirm=null;toast('Visita borrada')}
  else if(a==='visOtra'){visNew(id);visForm(curT(),false);var fm=$('#visForm');if(fm){fm.scrollIntoView({block:'start',behavior:'smooth'})}}});
/* texto del turno: estado de cada frente según la última visita */
function visResumen(f,i){var V=visOf(f,i),L=[];if(!V.length)return L;var last={};V.forEach(function(v){last[v.frente]=v});var nS={};V.forEach(function(v){nS[v.por||v.pn]=1});
  L.push('Visitas a frentes: '+V.length+' ('+Object.keys(last).length+' frentes, '+Object.keys(nS).length+' supervisor'+(Object.keys(nS).length>1?'es':'')+')');
  Object.keys(last).map(function(k){return last[k]}).sort(function(a,b){return frName(a.frente).localeCompare(frName(b.frente))}).forEach(function(v){L.push('· '+frName(v.frente)+': '+visTxt(v)+(v.causa?' ('+v.causa+')':'')+' · '+v.hora+(v.pn?' '+v.pn:''))});
  var sg=V.filter(function(v){return v.sev});if(sg.length){L.push('Hallazgos de seguridad:');sg.forEach(function(v){L.push('· '+vFind(VSEV,v.sev,VSEV[2])[1]+' · '+frName(v.frente)+': '+v.sdesc)})}
  var eq=V.filter(function(v){return v.equipo&&v.eqe&&v.eqe!=='op'});if(eq.length)L.push('Equipos en visitas: '+eq.map(function(v){var e=D.equipos[v.equipo];return (e?e.nombre:'Equipo')+' '+vFind(VEQ,v.eqe,VEQ[1])[1].toLowerCase()+' ('+frName(v.frente)+')'}).join(', '));
  var rq=V.filter(function(v){return v.req});if(rq.length){L.push('Requerimientos:');rq.forEach(function(v){L.push('· '+(v.area||'Otro')+' · '+frName(v.frente)+': '+v.req)})}
  return L}
function resumen(f,i){
  var t=tGet(f,i),r=realOf(f,i),L=[];
  L.push('*'+cfg().nombre+'*');L.push(sLabel(i)+' · '+fDate(f)+' ('+sHours(i)+')');
  function ln(nm,re,pl,u,d){return nm+': '+(d?f1(re):f0(re))+(pl?' de '+(d?f1(pl):f0(pl)):'')+(u?' '+u:'')+(pl?' ('+f0(re/pl*100)+' %)':'')}
  var sgE=segEstado(t);if(sgE.n>0||sgE.obs)L.push('Seguridad al inicio: '+sgE.n+' de '+sgE.N+(sgE.n<sgE.N&&sgE.falta.length<=3?' (pendiente: '+sgE.falta.map(function(x){return x[1].split(/[:(]/)[0].trim().toLowerCase()}).join(', ')+')':'')+(sgE.obs?' · '+sgE.obs:''));
  L.push(ln('Avance',r.av,num(t.plan.av),'m',1));L.push(ln('Extracción',r.t,num(t.plan.t),'t',0));L.push(ln('Disparos',r.dis,num(t.plan.dis),'',0));
  if(r.shots.length){L.push('Voladuras:');r.shots.forEach(function(d){var c=calc(d);L.push('· '+frName(d.frente)+': '+f2(num(d.avance))+' m, '+f0(c.eff)+' % ('+effWord(c.eff).toLowerCase()+')')})}
  visResumen(f,i).forEach(function(x){L.push(x)});
  var ds=r.ctrls.filter(function(c){return c.causa});if(ds.length){L.push('Demoras:');ds.forEach(function(c){L.push('· '+c.h+' h: '+c.causa+(num(c.min)?' ('+f0(num(c.min))+' min)':'')+(c.nota?' · '+c.nota:''))})}
  var eq=arr('equipos').filter(function(e){return e.estado==='rep'});if(eq.length)L.push('Equipos parados: '+eq.map(function(e){return e.nombre}).join(', '));
  var bq=arr('tareas').filter(function(x){return x.bloq&&x.col!=='hecho'});if(bq.length){L.push('Bloqueos:');bq.forEach(function(x){L.push('· '+x.titulo+': '+x.bloq)})}
  var ft=frentesTxt(f,i);if(ft)L.push('\n'+ft);
  if(t.cierre)L.push('\nNovedades: '+t.cierre);
  return L.join('\n');
}
function mkAction(f,i,ctrl){var id=ctrl.id?('a'+ctrl.id).slice(0,64):uid(),sh=shotsOf(f,i),fr=ctrl.frente||(sh.length?sh[sh.length-1].frente:null);
  put('tareas',{id:id,titulo:'Resolver: '+ctrl.causa+(ctrl.nota?' ('+ctrl.nota+')':''),frente:fr,tipo:'Acción',col:'hacer',resp:'',fecha:f,prio:'P1',bloq:'',origen:'Desvío del control de las '+ctrl.h+' h · '+sLabel(i)+' '+fDate(f)});return id}
var planT;function savePlan(){clearTimeout(planT);planT=setTimeout(function(){var c=curT(),t=Object.assign({},tGet(c.f,c.i));t.plan={av:num($('#pAv').value),t:num($('#pT').value),dis:num($('#pDis').value)};put('turnos',t).then(function(ok){if(ok)toast('Meta del turno guardada')})},600)}
var cierreT;function saveCierre(){clearTimeout(cierreT);cierreT=setTimeout(function(){var c=curT(),t=Object.assign({},tGet(c.f,c.i));t.cierre=$('#tCierre').value;put('turnos',t)},800)}

/* ================= VOLADURA ================= */
function vDefault(){var n=nowShift(),f=arr('frentes').filter(function(x){return x.activo})[0]||arr('frentes')[0]||{};return {fecha:n.fecha,turno:n.idx,frente:f.id||'',barra:6,perf:1.70,tal:26,talc:26,kg:'',avance:'',ancho:f.ancho||2,alto:f.alto||2,nota:''}}
/* ---------- polvorín: saldo = conteo físico + ingresos − consumo de los disparos desde la fecha del conteo ---------- */
var POL_PROD=['Dinamita','Emulsión','ANFO','Otro'];
function polvorin(conteo,ingresos,disparos,hoy,ventana){
  var c=conteo&&isFinite(+conteo.kg)&&/^\d{4}-\d{2}-\d{2}$/.test(conteo.fecha||'')?{kg:Math.max(0,+conteo.kg),fecha:conteo.fecha}:null,desde=c?c.fecha:ventana,d7=addDays(hoy,-6);
  var ing=0,cons=0,cons7=0,av7=0,vol7=0,n7=0;
  /* el conteo físico se toma al cierre de su día: ingresos y disparos de ese día ya están dentro del conteo */
  function en(f){return (c?f>desde:f>=desde)&&f<=hoy}
  ingresos.forEach(function(x){if(en(x.fecha))ing+=x.kg});
  disparos.forEach(function(d){var kg=num(d.kg);if(!(kg>0))return;if(en(d.fecha))cons+=kg;if(d.fecha>=d7&&d.fecha<=hoy){var k=calc(d);cons7+=kg;av7+=num(d.avance);vol7+=k.vol;n7++}});
  var saldo=(c?c.kg:0)+ing-cons,dia=cons7/7;
  return {conteo:c,desde:desde,ing:ing,cons:cons,saldo:saldo,cons7:cons7,n7:n7,kgm7:av7>0?cons7/av7:null,fc7:vol7>0?cons7/vol7:null,dias:dia>0&&saldo>0?saldo/dia:null,viejo:!!c&&c.fecha<ventana,neg:!!c&&saldo<-0.05,sinBase:!c&&saldo<0}}
function polIngresos(){var r=[];arr('turnos').forEach(function(t){(t.ing||[]).forEach(function(x){r.push(Object.assign({fecha:t.fecha,i:t.i,tid:t.id},x))})});return r.sort(function(a,b){return (b.fecha+(b.ts||0)).localeCompare(a.fecha+(a.ts||0))})}
function renderPol(full){
  var hoy=ymd(new Date()),ven=addDays(hoy,-60),P=polvorin(cfg().polv,polIngresos(),arr('disparos'),hoy,ven);
  function kp(l,v,u,s,cl){return '<div class="kpi '+(cl||'')+'"><div class="l">'+l+'</div><div class="v">'+v+'<small>'+u+'</small></div><div class="s">'+s+'</div></div>'}
  $('#polKpis').innerHTML=kp('Saldo estimado',(P.conteo||P.ing)&&!P.sinBase?f1(P.saldo):'–','kg',P.conteo?'desde el conteo al cierre del '+fDate(P.conteo.fecha):P.sinBase?'consumo mayor que ingresos: haz un conteo físico':'sin conteo físico',P.neg?'bad':(P.dias!=null&&P.dias<3?'warn':''))+
    kp('Consumo 7 días',f1(P.cons7),'kg',P.n7+' disparo(s)')+
    kp('Explosivo por metro',P.kgm7!=null?f1(P.kgm7):'–','kg/m','últimos 7 días')+
    kp('Alcanza para',P.dias!=null?f0(P.dias):'–','días',P.dias!=null?'al ritmo de la última semana':'registra conteo y disparos',P.dias!=null&&P.dias<3?'warn':'');
  if(full||!$('#polForm').innerHTML){var adm=canAdmin,c=P.conteo;
    $('#polForm').innerHTML='<div class="ph"><h3>Ingreso al polvorín</h3></div>'+(canWrite?'<div class="fields">'+
      '<label class="f">Fecha<input type="date" id="pgF" value="'+hoy+'"></label>'+
      '<label class="f">Producto<select id="pgP">'+POL_PROD.map(function(p){return '<option>'+p+'</option>'}).join('')+'</select></label>'+
      '<label class="f">Cantidad (kg)<input type="number" id="pgK" step="0.1" min="0" placeholder="0"></label>'+
      '<label class="f">Guía o remisión<input id="pgG" maxlength="60" placeholder="N.º de guía"></label></div>'+
      '<div class="row" style="margin-top:12px"><button class="btn" type="button" data-act="polIng">Registrar ingreso</button></div>':'<p class="note">Tu acceso es de solo lectura.</p>')+
      '<div class="ph" style="margin-top:18px"><h3>Conteo físico</h3><small>cuenta lo que hay en el polvorín al cierre del día y anótalo: el saldo parte de aquí y descuenta desde el día siguiente</small></div>'+
      (adm?'<div class="fields"><label class="f">Fecha del conteo<input type="date" id="pcF" value="'+esc(c?c.fecha:hoy)+'"></label><label class="f">Total en polvorín (kg)<input type="number" id="pcK" step="0.1" min="0" value="'+(c?esc(c.kg):'')+'"></label></div>'+
        '<div class="row" style="margin-top:12px"><button class="btn ghost" type="button" data-act="polConteo">Guardar conteo</button></div>':
        '<p class="note">'+(c?'Último conteo: '+f1(c.kg)+' kg el '+fDate(c.fecha)+'.':'Aún no hay conteo.')+' Lo registra el administrador de la mina.</p>')}
  var al=[];if(!P.conteo)al.push('Haz un conteo físico del polvorín y anótalo: sin él, el saldo solo suma ingresos menos consumo de los últimos 60 días.');
  if(P.viejo)al.push('El último conteo tiene más de 60 días. Haz uno nuevo para que el saldo sea confiable.');
  if(P.neg)al.push('El saldo dio negativo: falta registrar un ingreso o hay un disparo con kilos mal anotados.');
  if(P.dias!=null&&P.dias<3)al.push('Quedan menos de 3 días de explosivo al ritmo actual. Programa el pedido.');
  var ls=polIngresos().slice(0,12);
  $('#polList').innerHTML='<div class="ph"><h3>Movimientos</h3><small>ingresos '+f1(P.ing)+' kg · consumo '+f1(P.cons)+' kg desde '+fDate(P.desde)+'</small></div>'+
    (al.length?'<div class="advice warn"><ul>'+al.map(function(t){return '<li>'+t+'</li>'}).join('')+'</ul></div>':'')+
    '<div class="tbl"><table><thead><tr><th>Fecha</th><th>Producto</th><th class="n">kg</th><th>Guía</th><th class="w"></th></tr></thead><tbody>'+
    (ls.length?ls.map(function(x){return '<tr><td>'+fDate(x.fecha)+'</td><td>'+esc(x.prod)+'</td><td class="n">'+f1(x.kg)+'</td><td>'+esc(x.guia||'—')+'</td><td class="w">'+(canWrite?'<button class="btn ghost sm" type="button" data-act="polDel" data-id="'+esc(x.tid+'|'+x.id)+'" aria-label="Borrar ingreso">✕</button>':'')+'</td></tr>'}).join(''):'<tr><td colspan="5" class="mute">Aún no hay ingresos registrados.</td></tr>')+
    '</tbody></table></div><p class="note" style="margin:10px 0 0">El consumo sale de los kilos de explosivo de cada disparo registrado.</p>'}
function polIng(){var f=$('#pgF').value,k=num($('#pgK').value),p=$('#pgP').value,g=$('#pgG').value.trim().slice(0,60);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(f)){toast('Elige la fecha');return}if(!(k>0)){toast('Escribe los kilos que ingresaron');$('#pgK').focus();return}if(k>100000){toast('Revisa la cantidad');return}
  var i=nowShift().fecha===f?nowShift().idx:0,t=Object.assign({},tGet(f,i));t.ing=(t.ing||[]).concat([{id:uid(),kg:k,prod:POL_PROD.indexOf(p)>=0?p:'Otro',guia:g,ts:Date.now()}]);put('turnos',t);
  $('#pgK').value='';$('#pgG').value='';toast('Ingreso de '+f1(k)+' kg registrado');renderPol(false)}
function polConteo(){var f=$('#pcF').value,k=$('#pcK').value;if(!/^\d{4}-\d{2}-\d{2}$/.test(f)){toast('Elige la fecha del conteo');return}if(k===''||!(num(k)>=0)){toast('Escribe el total contado');return}
  putCfg({polv:{kg:num(k),fecha:f}});toast('Conteo guardado');renderPol(true)}
function polDel(v){var p=String(v).split('|'),t=D.turnos[p[0]];if(!t||!confirm('¿Borrar este ingreso?'))return;var n=Object.assign({},t);n.ing=(t.ing||[]).filter(function(x){return x.id!==p[1]});put('turnos',n);renderPol(false)}
function renderReg(full){
  if(!vDraft||(vDraft.frente&&!D.frentes[vDraft.frente]))vDraft=vDefault();
  if(full||!$('#volForm').innerHTML)volForm();
  renderVolRes();renderVolTbl();
}
function volForm(){var d=vDraft,fa=$('#volForm');
  if(!arr('frentes').length){fa.innerHTML='<div class="empty">Primero agrega un frente en <a href="#mina">Mina</a>.</div>';return}
  fa.innerHTML='<div class="ph"><h3>Nuevo disparo</h3></div><div class="fields">'+
   '<label class="f full">Frente<select id="vFr">'+frOpts(d.frente)+'</select></label>'+
   '<label class="f">Fecha<input type="date" id="vFecha" value="'+esc(d.fecha)+'"></label><label class="f">Turno<select id="vTurno">'+sNames().map(function(nm,i){return '<option value="'+i+'"'+(i===+d.turno?' selected':'')+'>'+nm+'</option>'}).join('')+'</select></label>'+
   '<label class="f">Barra<select id="vBarra">'+[4,5,6,8,10,12,14,16].map(function(b){return '<option value="'+b+'"'+(b===+d.barra?' selected':'')+'>'+b+' pies · '+f2(b*0.3048)+' m</option>'}).join('')+'</select></label>'+
   '<label class="f">Largo perforado (m)<input type="number" id="vPerf" step="0.01" min="0" value="'+esc(d.perf)+'"></label>'+
   '<label class="f">Taladros perforados<input type="number" id="vTal" step="1" min="0" value="'+esc(d.tal)+'"></label><label class="f">Taladros cargados<input type="number" id="vTalc" step="1" min="0" value="'+esc(d.talc)+'"></label>'+
   '<label class="f">Explosivo (kg)<input type="number" id="vKg" step="0.1" min="0" value="'+esc(d.kg)+'" placeholder="Dinamita + ANFO"></label><label class="f">Avance medido (m)<input type="number" id="vAv" step="0.01" min="0" value="'+esc(d.avance)+'" placeholder="Tras la limpieza"></label>'+
   '<label class="f">Ancho (m)<input type="number" id="vAn" step="0.1" min="0" value="'+esc(d.ancho)+'"></label><label class="f">Alto (m)<input type="number" id="vAl" step="0.1" min="0" value="'+esc(d.alto)+'"></label>'+
   '<label class="f full">Nota<input id="vNota" value="'+esc(d.nota)+'" placeholder="Ej.: tiros cortados, roca fracturada, arranque soplado"></label></div>'+(d.ajustes&&d.ajustes.items&&d.ajustes.items.length?ajHTML(d.ajustes):'')+
   '<div class="row" style="margin-top:14px"><button class="btn" type="submit">Guardar disparo</button><span class="note">Suma al control del '+'turno '+esc(sNames()[+d.turno]||'')+'.</span></div>'}
function readVol(){var d=vDraft;if(!$('#vFr'))return;d.frente=$('#vFr').value;d.fecha=$('#vFecha').value;d.turno=+$('#vTurno').value;d.barra=+$('#vBarra').value;d.perf=$('#vPerf').value;d.tal=$('#vTal').value;d.talc=$('#vTalc').value;d.kg=$('#vKg').value;d.avance=$('#vAv').value;d.ancho=$('#vAn').value;d.alto=$('#vAl').value;d.nota=$('#vNota').value;if(d.ajustes)d.ajustes.arranque=!!($('#vArr')&&$('#vArr').checked)}
function gauge(e,cl){var R=38,C=2*Math.PI*R,p=Math.max(0,Math.min(1,e/100));return '<svg viewBox="0 0 92 92" aria-hidden="true"><circle class="trk" cx="46" cy="46" r="'+R+'"/><circle class="val '+cl+'" cx="46" cy="46" r="'+R+'" stroke-dasharray="'+(C*p).toFixed(1)+' '+C.toFixed(1)+'" transform="rotate(-90 46 46)"/><text x="46" y="53" text-anchor="middle">'+f0(e)+'%</text></svg>'}
function renderVolRes(){
  var box=$('#volRes');if(!canWrite){box.innerHTML='<div class="empty">Tu acceso es de solo lectura. Revisa los disparos en la tabla.</div>';return}
  var d=vDraft;if(!d||!num(d.perf)||!num(d.avance)){box.innerHTML='<div class="empty">Escribe el largo perforado y el avance medido para ver la eficiencia del disparo.</div>';return}
  var c=calc(d),cl=effClass(c.eff),tips=[];
  if(c.eff<85)tips.push('El arranque no rompió completo. Revisa los taladros de alivio (vacíos), su paralelismo y la carga del arranque.');
  else if(c.eff<90)tips.push('Probable arranque congelado o taladros cortos. Verifica la secuencia de retardos y el largo real de cada taladro.');
  else if(c.eff<95)tips.push('Disparo aceptable. Controla el paralelismo de la perforación para llegar a 95 %.');
  if(num(d.talc)<num(d.tal))tips.push((num(d.tal)-num(d.talc))+' taladro(s) sin cargar: confirma si son de alivio o quedaron obstruidos.');
  if(c.fc>3.5)tips.push('Factor de carga alto ('+f2(c.fc)+' kg/m³): más costo y sobrerotura. Reduce carga en los taladros de contorno.');else if(c.fc>0&&c.fc<0.9)tips.push('Factor de carga bajo ('+f2(c.fc)+' kg/m³): riesgo de bancos y mala fragmentación.');
  box.innerHTML='<div class="gauge">'+gauge(c.eff,cl)+'<div><div class="pill '+cl+'">'+effWord(c.eff)+'</div><p style="margin:6px 0 0;font-size:14px">'+f2(num(d.avance))+' m de avance con '+f2(num(d.perf))+' m perforados.</p></div></div>'+
   '<div class="res"><div><span>Volumen roto</span><b>'+f1(c.vol)+'</b> m³</div><div><span>Toneladas in situ</span><b>'+f1(c.ton)+'</b> t</div><div><span>Factor de carga</span><b>'+(c.fc?f2(c.fc):'–')+'</b> kg/m³</div><div><span>Explosivo por metro</span><b>'+(c.kgm?f1(c.kgm):'–')+'</b> kg/m</div></div>'+
   '<div class="advice '+cl+'"><b>Qué hacer</b>'+(tips.length?'<ul>'+tips.map(function(t){return '<li>'+t+'</li>'}).join('')+'</ul>':'Sigue igual: perforación pareja y arranque bien resuelto.')+'</div>'+
   '<p class="note" style="margin:10px 0 0">Eficiencia = avance ÷ largo perforado. Bandas: 95 % o más bueno · 90–95 aceptable · 85–90 revisar · bajo 85 problema.</p>'}
function renderVolTbl(){
  $('#vFiltro').innerHTML=frOpts(ui.vFiltro,'Todos los frentes');
  var ls=arr('disparos').filter(function(d){return !ui.vFiltro||d.frente===ui.vFiltro}).sort(function(a,b){return (b.fecha+b.turno).localeCompare(a.fecha+a.turno)||(b.ts||0)-(a.ts||0)}).slice(0,40);
  $('#volTbl').innerHTML='<thead><tr><th>Fecha</th><th>Frente</th><th class="n">Perforado</th><th class="n">Avance</th><th>Eficiencia</th><th class="n">FC kg/m³</th><th>QAQC</th><th class="w"></th></tr></thead><tbody>'+
   (ls.length?ls.map(function(d){var c=calc(d);return '<tr><td>'+fDate(d.fecha)+'<br><small class="mute">'+esc(sNames()[d.turno]||'')+'</small></td><td>'+esc(frName(d.frente))+(d.nota?'<br><small class="mute">'+esc(d.nota)+'</small>':'')+(d.ajustes&&d.ajustes.items&&d.ajustes.items.length?'<br><small class="mute">'+d.ajustes.items.length+' ajuste'+(d.ajustes.items.length>1?'s':'')+' de campo'+(d.ajustes.arranque?' · arranque con falla':'')+'</small>':'')+'</td><td class="n">'+(num(d.perf)>0?f2(num(d.perf)):'–')+'</td><td class="n">'+f2(num(d.avance))+'</td><td>'+(num(d.perf)>0?'<span class="pill '+effClass(c.eff)+'">'+f0(c.eff)+' %</span>':'<span class="mute">sin dato</span>')+'</td><td class="n">'+(c.fc?f2(c.fc):'–')+'</td><td>'+(d.qa?(function(r){return '<span class="pill '+(r.conforme?'ok':'bad')+'">'+(r.conforme?'Conforme':'No conforme')+'</span>'})(qaEval(d)):'<button class="btn ghost sm" data-act="qaPick" data-id="'+esc(d.id)+'">Evaluar</button>')+'</td><td class="w">'+
     (ui.confirm==='shot'+d.id?'<span class="confirm"><button class="btn danger sm" data-act="delShot" data-id="'+esc(d.id)+'">Borrar</button><button class="btn ghost sm" data-act="noConfirm">No</button></span>':'<button class="btn ghost sm" data-act="askDelShot" data-id="'+esc(d.id)+'" aria-label="Borrar disparo">✕</button>')+'</td></tr>'}).join(''):'<tr><td colspan="8" class="mute">Aún no hay disparos registrados.</td></tr>')+'</tbody>'}

/* ================= MÓDULO PRO · MOTOR DE CÁLCULO ================= */
/* perfiles de perforación: qué barras, brocas y alivios son reales con cada equipo, y qué secciones atiende */
var EQP={manual:{n:'Perforadora manual (jackleg)',barras:[4,5,6,8],broca:[32,45],rim:[38,102],maxW:4.5,maxH:4},
  jumbo:{n:'Jumbo electrohidráulico',barras:[8,10,12,14,16],broca:[41,64],rim:[76,127],minW:2.8,minH:2.8}};
function eqp(P){return EQP[P&&P.eq]||EQP.manual}
var PRO_DEF={eq:'manual',barra:6,broca:38,rim:64,nAliv:1,qlin:0.6,cart:0.08,tolN:5,tolL:95,tolEff:90,tolOB:10,tolOB2:15,tolFC:15,metaConf:85,
  std:{I:'Pernos puntuales donde el estándar lo indique',II:'Pernos sistemáticos de 1,5 m a 1,5 × 1,5 m',III:'Pernos sistemáticos + malla electrosoldada',IV:'Pernos + malla + shotcrete de 5 cm',V:'Cimbras o cuadros de madera con encostillado'}};
var ROCA=[['I','Muy buena','RMR 81–100'],['II','Buena','RMR 61–80'],['III','Regular','RMR 41–60'],['IV','Mala','RMR 21–40'],['V','Muy mala','RMR 0–20']];
var PSPC={I:0.8,II:0.75,III:0.7,IV:0.62,V:0.55},EEMP={I:0.55,II:0.55,III:0.65,IV:0.7,V:0.75},KEMP={I:2,II:2,III:1.5,IV:1,V:1};
var FRAC={cut:0.85,r2:0.75,prod:0.65,arr:0.75,cont:0.45};
var HNAME={rel:'Alivio (vacío)',cut:'Arranque',r2:'Ayuda de arranque',prod:'Producción',cont:'Contorno',arr:'Arrastre'};
function pro(){var p=Object.assign({},PRO_DEF,D.pro||{});if(!EQP[p.eq])p.eq='manual';if(typeof p.exp!=='string')p.exp='emul-cart';p.std=Object.assign({},PRO_DEF.std,(D.pro&&D.pro.std)||{});['barra','broca','rim','nAliv','qlin','cart','tolN','tolL','tolEff','tolOB','tolOB2','tolFC','metaConf'].forEach(function(k){p[k]=num(p[k])||PRO_DEF[k]});p.metaConf=Math.min(100,Math.max(1,p.metaConf));p.pase=paseLimpio(D.pro&&D.pro.pase);return p}
function paseLimpio(m){var o={};['I','II','III','IV','V'].forEach(function(c){var v=m&&m[c]!=null&&m[c]!==''?num(m[c]):NaN;if(isFinite(v)&&v>=0.5&&v<=8)o[c]=Math.round(v*100)/100});return o}
function putPro(ch){if(locked()){lockToast();return}D.pro=Object.assign({},pro(),ch);if(mode==='db'){var b=clean(D.pro);enqueue('config/pro',function(){return db.doc('config/pro').set(b)})}else saveLocal();schedule(true)}
function secGeo(W,H){var f=Math.min(0.3*W,0.35*H),hw=H-f;return {W:W,H:H,f:f,hw:hw,S:W*hw+Math.PI/4*W*f}}
function secArea(W,H,forma){if(!(W>0&&H>0))return 0;if(forma==='rect')return W*H;var E=window.SVE;return E&&E.area?E.area({forma:'herradura',W:W,H:H}):secGeo(W,H).S}
function archY(g,x,inset){var a=g.W/2-inset;if(a<=0)return g.hw;var t=(x-g.W/2)/a;return g.hw+Math.max(0,g.f-inset)*Math.sqrt(Math.max(0,1-t*t))}
function inside(g,x,y,m){return x>=m&&x<=g.W-m&&y>=m&&y<=archY(g,x,m)-0}
/* El Diseño usa el MISMO motor que Voladura Pro (Holmberg + Langefors con la roca): roca mala = menos taladros y menos carga */
var ROCA_P={I:{rmr:90,ucs:180,estructura:'masiva'},II:{rmr:70,ucs:120,estructura:'masiva'},III:{rmr:50,ucs:80,estructura:'moderada'},IV:{rmr:30,ucs:40,estructura:'fracturada'},V:{rmr:15,ucs:15,estructura:'fracturada'}};
var TMAP={alivio:'rel',arranque:'cut',destrozo:'prod',contorno:'cont',zapatera:'arr'};
function proDis(fr,roca,P){var E=window.SVE,d=E.defaults(),cls=/^(I|II|III|IV|V)$/.test(roca)?roca:'III',rp=ROCA_P[cls];
  d.geom.W=num(fr.ancho)||2;d.geom.H=num(fr.alto)||2.2;d.geom.L=Math.max(0.5,Math.round((P.barra*0.3048-0.12)*100)/100);
  d.malla.d=P.broca;d.corte.dAliv=P.rim;d.corte.nAliv=Math.max(1,Math.round(P.nAliv)||1);if(P.exp)d.exp.id=P.exp;
  d.roca.rmr=rp.rmr;d.roca.ucs=rp.ucs;d.roca.estructura=rp.estructura;d.roca.dens=densFr(fr)||2.7;
  var gr=fr.geo&&fr.geo.res;if(gr&&gr.clase===cls&&+gr.rmr>0){d.roca.rmr=Math.round(+gr.rmr)}
  return d}
function clsOf(rmr){rmr=+rmr;return !(rmr>0)?'III':rmr>80?'I':rmr>60?'II':rmr>40?'III':rmr>20?'IV':'V'}
function barraOf(L){return Math.round((+L+0.12)/0.3048)}
/* diseño estándar (o el más reciente) de Pro para el frente */
function disPro(frId){var ds=ui.disenos||{};return Object.keys(ds).map(function(k){return ds[k]}).filter(function(x){return x.frente===frId&&x.kind!=='revision'&&(x.origen!=='campo'||x.estado==='aprobada')&&x.design&&x.design.geom&&x.design.tipo!=='larga'}).sort(function(a,b){return (b.estandar?1:0)-(a.estandar?1:0)||String(b.actualizado||'').localeCompare(a.actualizado||'')})[0]||null}
/* sin diseño propio: el estándar de Pro de la mina con la sección más parecida se usa como base (explosivo, broca, malla, roca) */
function disSug(fr){if(/tajo|tajeo|c[aá]mara|stope|caser[oó]n/i.test(String(fr.tipo||'')+' '+String(fr.nombre||'')))return null;var ds=ui.disenos||{},S0=(+fr.ancho||2)*(+fr.alto||2.2);return Object.keys(ds).map(function(k){return ds[k]}).filter(function(x){return x.estandar&&(x.origen!=='campo'||x.estado==='aprobada')&&x.kind!=='revision'&&x.design&&x.design.geom&&x.design.tipo!=='larga'}).sort(function(a,b){return Math.abs(Math.log(a.design.geom.W*a.design.geom.H/S0))-Math.abs(Math.log(b.design.geom.W*b.design.geom.H/S0))})[0]||null}
/* calcula con el motor de Pro: si hay diseño de Pro se usa TAL CUAL; la roca y la barra solo cambian si las tocas aquí */
var OPTC={},OPTQ={};
function disGeomDe(x){if(+x.secW>0&&+x.secH>0)return {forma:x.forma||'herradura',W:+x.secW,H:+x.secH};var f=D.frentes[x.frente];if(f&&+f.ancho>0&&+f.alto>0)return {forma:'herradura',W:+f.ancho,H:+f.alto};return {forma:'herradura',W:3,H:3}}
function engine(fr,roca,P,barra,lito){var E=window.SVE,bp=disPro(fr.id),sg=bp?null:disSug(fr),b0=bp||sg,d,cls=/^(I|II|III|IV|V)$/.test(roca)?roca:'III',ch=[];
  if(b0){d=JSON.parse(JSON.stringify(b0.design));if(sg){d.frente=fr.id;d.nombre=''}
    if(clsOf(d.roca.rmr)!==cls){var rp=ROCA_P[cls];d.roca.rmr=rp.rmr;d.roca.ucs=rp.ucs;d.roca.estructura=rp.estructura;d.roca.c=null;ch.push('roca clase '+cls)}
    if(barra&&barraOf(d.geom.L)!==+barra){d.geom.L=Math.max(0.5,Math.round((barra*0.3048-0.12)*100)/100);ch.push('barra '+barra+' pies')}
    if(+fr.ancho&&Math.abs(+fr.ancho-d.geom.W)>0.01||+fr.alto&&Math.abs(+fr.alto-d.geom.H)>0.01){d.geom.W=+fr.ancho||d.geom.W;d.geom.H=+fr.alto||d.geom.H;if(bp)ch.push('sección del frente')}}
  else d=proDis(fr,cls,Object.assign({},P,{barra:barra||P.barra}));
  /* litología: UCS, tracción, Young y densidad típicos si no hay ensayos */
  if(lito!=null){var lt=E.lito&&E.lito(lito),dif=(d.roca.lito||'')!==lito;d.roca.lito=lito||null;if(lt&&(dif||ch.length)){d.roca.ucs=lt.ucs[1];d.roca.st=lt.st;d.roca.ei=lt.ei;d.roca.dens=lt.dens;d.roca.c=null}if(dif&&bp)ch.push('roca '+(lt?lt.n.toLowerCase():'sin litología'))}
  /* el motor corrige lo que observa (malla, contorno, taco, pase, arranque, explosivo, vibración): se calcula aparte y se guarda en memoria */
  /* mismo cálculo que Pro: reglas de ingeniería + modelo de la mina con los disparos registrados con ficha */
  var dsp=arr('disparos').filter(function(x){return x.dis}),fid=fr.id,paseM=pro().pase,key=JSON.stringify(d)+'|'+dsp.length+'#'+JSON.stringify(paseM),O=OPTC[key],R,pend=false;
  if(O===undefined&&E.optimizar){pend=true;if(!OPTQ[key]){OPTQ[key]=1;setTimeout(function(){try{var dd=JSON.parse(key.slice(0,key.lastIndexOf('|'))),OP=E.OPT,pr=OP&&OP.predDe?OP.predDe(OP.modeloMina(dsp,fid,disGeomDe)):null;OPTC[key]=OP&&OP.optimizarPro?OP.optimizarPro(dd,E.CATALOGO,pr,{pase:paseM}):E.optimizar(dd,E.CATALOGO,{pase:paseM})}catch(x){OPTC[key]=null}delete OPTQ[key];if(Object.keys(OPTC).length>40)OPTC={};if(ui.vTab==='dis')renderDis(false)},40)}}
  if(O&&O.mejora&&!ui.disOrig){d=JSON.parse(JSON.stringify(O.d));R=O.R}else R=E.disenar(d,E.CATALOGO);
  var W=d.geom.W,L=d.geom.L;
  var holes=R.holes.map(function(h){return {t:TMAP[h.t]||'prod',g:h.g||'',x:h.x+W/2,y:h.y,kg:+h.kg||0,cart:+h.cart||0,prod:h.prod||'',col:+h.col||0,nro:h.nro,ms:h.ms}}),cnt={};holes.forEach(function(h){cnt[h.t]=(cnt[h.t]||0)+1});
  var grupos=[],gi={};holes.forEach(function(h){if(h.t==='rel')return;var k=h.g||HNAME[h.t];if(!gi[k]){gi[k]={g:k,t:h.t,n:0,kg:0,cart:0,col:0,prod:h.prod,nmin:1e9,nmax:0};grupos.push(gi[k])}var o=gi[k];o.n++;o.kg+=h.kg;o.cart+=h.cart;o.col+=h.col;if(h.nro!=null){o.nmin=Math.min(o.nmin,h.nro);o.nmax=Math.max(o.nmax,h.nro)}});
  grupos.sort(function(a,b){return (a.nmin||1e9)-(b.nmin||1e9)});
  grupos.forEach(function(o){var px=E.CATALOGO.filter(function(x){return x.id===o.prod})[0]||{};o.kh=o.kg/o.n;o.ct=Math.round(o.cart/o.n);o.granel=px.pres==='granel';o.pn=px.nombre||'';o.lc=o.col/o.n;o.taco=Math.max(0,L-o.lc)});
  return {pro:true,base:bp,sug:sg,cambios:ch,opt:O&&O.mejora?O:null,optPend:pend,R:R,d:d,W:W,H:d.geom.H,g:{S:R.A},pts:E.perfilPts(d.geom,48),cls:clsOf(d.roca.rmr),L:L,A:R.av,eff:R.av/L*100,Hc:R.Lmax,phi:R.phiEq,limita:R.Lmax<L-0.005,holes:holes,cnt:cnt,N:holes.length,carg:R.nCarg,kg:R.kg,grupos:grupos,vol:R.vol,fc:R.fc,ton:R.ton,P:P,Na:d.corte.nAliv,dAl:d.corte.dAliv,dB:d.malla.d,prodN:R.prod&&R.prod.nombre,barra:barraOf(L)}}
function mallaSVG(e){
  var Wpx=300,sc=Wpx/e.W,Hpx=e.H*sc,pad=26,vbW=Wpx+pad*2,vbH=Hpx+pad*2,X=function(x){return pad+x*sc},Y=function(y){return pad+Hpx-y*sc},p='';
  e.pts.forEach(function(q,i){p+=(i?' L':'M')+X(q[0]+e.W/2).toFixed(1)+' '+Y(q[1]).toFixed(1)});p+=' Z';
  var sq=!!ui.disSeq,out='<svg viewBox="0 0 '+vbW+' '+vbH.toFixed(0)+'" role="img" aria-label="Malla de perforación: '+e.N+' taladros"><path class="sh" d="'+p+'"/>';
  var rr=Math.max(3.2,Math.min(5.5,0.045*sc)),mal={};(ui.disProb||[]).forEach(function(q){mal[q.i]=1});
  e.holes.forEach(function(h,i){var cx=X(h.x).toFixed(1),cy=Y(h.y).toFixed(1);
    if(h.t==='rel'){out+='<circle class="h-rel" cx="'+cx+'" cy="'+cy+'" r="'+Math.max(rr*1.6,e.dAl/1000/2*sc).toFixed(1)+'"/>';return}
    var sel=ui.disSel===i;
    out+='<g data-act="disHole" data-i="'+i+'" style="cursor:pointer"><circle cx="'+cx+'" cy="'+cy+'" r="'+(rr*2.6).toFixed(1)+'" fill="transparent"/>'+
      '<circle class="h-'+h.t+'" cx="'+cx+'" cy="'+cy+'" r="'+rr.toFixed(1)+'"'+(mal[i]?' style="fill:#E5484D"':'')+'><title>'+esc(h.g||HNAME[h.t])+(h.nro?' · retardo '+h.nro:'')+'</title></circle>'+
      (sel?'<circle cx="'+cx+'" cy="'+cy+'" r="'+(rr*2.2).toFixed(1)+'" fill="none" stroke="#E5484D" stroke-width="2"/>':'')+
      (sq&&h.nro?'<text x="'+(+cx+rr+1).toFixed(1)+'" y="'+(+cy-rr-1).toFixed(1)+'" font-size="9" fill="currentColor">'+h.nro+'</text>':'')+'</g>'});
  out+='<line class="dim" x1="'+X(0)+'" x2="'+X(e.W)+'" y1="'+(Y(0)+14)+'" y2="'+(Y(0)+14)+'"/><text x="'+X(e.W/2)+'" y="'+(Y(0)+24)+'" text-anchor="middle">'+f1(e.W)+' m</text>';
  out+='<line class="dim" x1="'+(X(e.W)+12)+'" x2="'+(X(e.W)+12)+'" y1="'+Y(0)+'" y2="'+Y(e.H)+'"/><text x="'+(X(e.W)+16)+'" y="'+(Y(e.H/2)+3)+'" transform="rotate(90 '+(X(e.W)+16)+' '+Y(e.H/2)+')" text-anchor="middle">'+f1(e.H)+' m</text>';
  return out+'</svg>';
}
/* ---- secuencia de salida (del motor de Pro) ---- */
function seqHTML(e){var G=[],gi={};e.holes.forEach(function(h){if(h.t==='rel'||!h.nro)return;var k=h.g||HNAME[h.t];if(!gi[k]){gi[k]={g:k,a:1e9,b:0,ma:1e9,mb:0,n:0};G.push(gi[k])}var o=gi[k];o.n++;o.a=Math.min(o.a,h.nro);o.b=Math.max(o.b,h.nro);if(h.ms!=null){o.ma=Math.min(o.ma,h.ms);o.mb=Math.max(o.mb,h.ms)}});
  G.sort(function(x,y){return x.a-y.a});var R=e.R,last=G.length?Math.max.apply(null,G.map(function(o){return o.mb})):0;
  return '<ol class="seq">'+G.map(function(o){return '<li><b>'+esc(o.g)+'</b> · '+o.n+' barreno'+(o.n>1?'s':'')+' · n.º '+o.a+(o.b>o.a?'–'+o.b:'')+(o.ma<1e9?' · '+f0(o.ma)+(o.mb>o.ma?'–'+f0(o.mb):'')+' ms':'')+'</li>'}).join('')+'</ol>'+
   '<p class="note" style="margin:6px 0 0">Serie '+esc((R.serie&&R.serie.nombre)||R.serie||'')+(R.kgRet&&R.kgRet.nom?' · máx. '+f1(R.kgRet.nom)+' kg por retardo':'')+(R.ppv?' · vibración estimada '+f0(R.ppv)+' mm/s':'')+'. Sale primero el arranque contra los alivios; cada grupo abre cara libre al siguiente.</p>'}
/* ---- problema en campo: decisión sustentada ---- */
var PROB=[['corto','Corto'],['perdido','Tapado o perdido'],['desv','Desviado'],['agua','Con agua']];
function disVecino(e,i){var h=e.holes[i],d=1e9;e.holes.forEach(function(o,j){if(j===i||o.t==='rel')return;var x=Math.hypot(o.x-h.x,o.y-h.y);if(x<d)d=x});return d}
function disBmax(e,h){var z=e.R.zonasH||[],k=h.t==='arr'?0:h.t==='cont'?3:1;return z[k]?z[k].Bmax:null}
function disDecide(e,q){var h=e.holes[q.i],L=e.L,col=h.col||0,taco=Math.max(0,L-col),qL=col>0?h.kg/col:0,nm=(h.g||HNAME[h.t])+(h.nro?' n.º '+h.nro:''),cut=h.t==='cut',d1=disVecino(e,q.i),Bm=disBmax(e,h),r={nm:nm,dkg:0,dav:0,acc:'',why:'',nivel:'warn'};
  if(q.tipo==='corto'){var Lr=Math.min(L,num(q.v)||0);if(!(Lr>0)){r.acc='Escribe el largo real perforado.';return r}var falta=L-Lr,pct=Lr/L*100;
    if(cut&&pct<90){r.nivel='bad';r.acc='Reperforar hasta '+f2(L)+' m antes de cargar.';r.why='El arranque crea la cara libre: todo el disparo avanza lo que avance el arranque. Con '+f2(Lr)+' m ('+f0(pct)+' %) el frente rompe ≈ '+f2(Lr*e.d.geom.eff/100)+' m en vez de '+f2(e.A)+' m.';r.dav=Lr*e.d.geom.eff/100-e.A}
    else if(h.t==='arr'&&pct<90){r.nivel='bad';r.acc='Reperforar la zapatera.';r.why='Una zapatera corta deja el piso alto ('+f2(falta)+' m de pata) y el siguiente ciclo arranca con gradiente perdida.'}
    else{var colN=Math.max(0,Lr-taco);r.nivel=pct<80?'warn':'ok';r.acc='Cargar: columna '+f2(colN)+' m con el mismo taco de '+f2(taco)+' m'+(h.cart&&col?' ('+Math.max(1,Math.round(h.cart*colN/col))+' cartuchos)':'')+'.';r.dkg=qL*(colN-col);
      r.why='Misma carga lineal ('+f2(qL)+' kg/m) y mismo taco: la energía por metro no cambia. '+(pct<80?'Quedará pata local de ≈ '+f2(falta)+' m: márcala para el siguiente ciclo.':'Diferencia menor al 20 %: no afecta el avance.')}}
  else if(q.tipo==='perdido'){var esp=2*d1;
    if(cut){r.nivel='bad';r.acc='No disparar sin reemplazo: perforar uno nuevo paralelo a ≤ 10 cm del original.';r.why='Un arranque incompleto no abre la cara libre: el resto «congela», quedan tiros soplados y el avance cae.'}
    else if(h.t==='cont'){var techo=/corona|hombro|b[oó]veda/i.test(h.g||'');r.nivel=techo?'bad':'warn';r.acc='Perforar reemplazo a ≤ 10 cm del original y cargarlo igual que el contorno. No reforzar a los vecinos.';
      r.why='El contorno controla la sobreexcavación: sin este barreno el espaciamiento sube a ≈ '+f2(esp)+' m (el doble del diseño) y el corte queda irregular'+(techo?'; en '+(h.g||'la bóveda').toLowerCase()+' eso deja roca suelta en el techo (riesgo de caída de rocas).':'.')+' Cargar más a los vecinos rompe más allá de la línea de diseño.'}
    else if(Bm&&esp>Bm*1.25){r.nivel='bad';r.acc='Perforar reemplazo a ≤ 15 cm del original.';r.why='Sin él, el espaciamiento local sube a ≈ '+f2(esp)+' m, sobre el máximo de '+f2(Bm*1.25)+' m (Langefors, E ≤ 1,25·Bmáx = '+f2(Bm)+' m): queda bolón o '+(h.t==='cont'?'roca sin cortar en el perímetro':'pata')+'.';r.dkg=0}
    else{r.nivel='warn';r.acc='Se puede disparar sin reemplazo: llenar la columna de los 2 vecinos hasta taco de 0,30 m.';r.why='Espaciamiento local ≈ '+f2(esp)+' m, dentro de 1,25·Bmáx = '+f2((Bm||esp)*1.25)+' m (Langefors).';r.dkg=-h.kg+2*qL*Math.max(0,taco-0.3)}}
  else if(q.tipo==='desv'){var dv=(num(q.v)||0)/100,cerca=q.dir!=='lejos',Bf=cerca?d1-dv:d1+dv;
    if(!(dv>0)){r.acc='Escribe la desviación en el fondo (cm).';return r}
    if(cerca&&Bf<0.5*d1){r.nivel=cut?'bad':'warn';r.acc=cut?'Reperforar: en el arranque la distancia al alivio manda.':'Cargar solo hasta la mitad de la columna (fondo sin carga) y verificar que no comunique.';r.why='En el fondo queda a '+f2(Math.max(0,Bf))+' m del vecino (menos de la mitad de '+f2(d1)+' m): riesgo de detonación por simpatía o desensibilización.';r.dkg=cut?0:-h.kg/2}
    else if(!cerca&&Bm&&Bf>Bm){r.nivel='bad';r.acc='Reperforar o agregar un barreno auxiliar entre este y el vecino.';r.why='En el fondo el burden real sube a '+f2(Bf)+' m, sobre el máximo de '+f2(Bm)+' m (Langefors): queda pata.'}
    else{r.nivel='ok';r.acc='Cargar normal.';r.why='En el fondo queda a '+f2(Bf)+' m del vecino, dentro del rango del diseño'+(Bm?' (máx. '+f2(Bm)+' m)':'')+'.'}}
  else if(q.tipo==='agua'){var px=SVE.CATALOGO.filter(function(x){return x.id===h.prod})[0]||{};
    if(px.agua==='Nula'||px.agua==='Baja'){r.nivel='warn';r.acc='Soplar el barreno y cargarlo con emulsión encartuchada en lugar de '+px.nombre+'.';r.why=px.nombre+' tiene resistencia al agua '+String(px.agua).toLowerCase()+': mojado pierde energía y puede fallar.'}
    else{r.nivel='ok';r.acc='Soplar el barreno y cargar normal.';r.why=(px.nombre||'El producto')+' resiste el agua ('+String(px.agua||'').toLowerCase()+').'}}
  return r}
function probHTML(e){var P=ui.disProb||[],sel=ui.disSel,h=sel!=null?e.holes[sel]:null,dq=ui.disDraft||{tipo:'corto'};
  var res=P.map(function(q){var r=disDecide(e,q);return {q:q,r:r}}),dk=0,da=0;res.forEach(function(x){dk+=x.r.dkg;da=Math.min(da,x.r.dav)});
  var form=h?'<div class="row w" style="gap:6px;margin:6px 0"><b>'+esc((h.g||HNAME[h.t])+(h.nro?' · n.º '+h.nro:''))+'</b></div><div class="chips">'+PROB.map(function(p){return '<button type="button" data-act="probT" data-t="'+p[0]+'"'+(dq.tipo===p[0]?' class="on"':'')+'>'+p[1]+'</button>'}).join('')+'</div>'+
     (dq.tipo==='corto'?'<label class="f" style="margin-top:8px">Largo real perforado (m) · diseño '+f2(e.L)+'<input type="number" id="probV" step="0.05" min="0" value="'+esc(dq.v||'')+'"></label>':'')+
     (dq.tipo==='desv'?'<div class="fields" style="margin-top:8px"><label class="f">Desviación en el fondo (cm)<input type="number" id="probV" step="1" min="0" value="'+esc(dq.v||'')+'"></label><label class="f">Hacia<select id="probDir"><option value="cerca"'+(dq.dir!=='lejos'?' selected':'')+'>el vecino (se junta)</option><option value="lejos"'+(dq.dir==='lejos'?' selected':'')+'>afuera (se separa)</option></select></label></div>':'')+
     '<div class="row w" style="margin-top:8px"><button class="btn sm" type="button" data-act="probAdd">Evaluar</button><button class="btn ghost sm" type="button" data-act="probX">Cancelar</button></div>'
    :'<p class="note" style="margin:4px 0 0">Toca el barreno con problema en el plano.</p>';
  return '<div class="panel" style="margin-top:14px"><div class="ph"><h3>Problema en campo</h3><small>decisión con su porqué</small></div>'+form+
   (res.length?'<ul class="alerts" style="margin-top:10px">'+res.map(function(x,k){return '<li class="'+x.r.nivel+'"><span><b>'+esc(x.r.nm)+' · '+esc((PROB.filter(function(p){return p[0]===x.q.tipo})[0]||[])[1]||'')+':</b> '+esc(x.r.acc)+'<br><small>'+esc(x.r.why)+'</small> <button type="button" class="btn ghost sm" data-act="probDel" data-k="'+k+'">Quitar</button></span></li>'}).join('')+'</ul>'+
    '<p class="note">Con estos ajustes: explosivo '+f1(e.kg+dk)+' kg ('+(dk>=0?'+':'')+f1(dk)+')'+(da<0?' · avance ≈ '+f2(e.A+da)+' m':' · avance '+f2(e.A)+' m')+'.</p><div class="row w"><button class="btn sm" type="button" data-act="probReg">Llevar al registro del disparo</button><button class="btn ghost sm" type="button" data-act="probCopy">Copiar para el reporte</button></div><p class="note" style="margin:6px 0 0">Al registrar el disparo, los ajustes quedan con él y llegan al diseño avanzado para el experto.</p>':'')+'</div>'}
/* ajustes de campo → campo opcional «ajustes» del disparo (lo lee Pro) */
function probAjustes(){var fr=disFrente();if(!fr||!(ui.disProb||[]).length)return null;var e=engine(fr,ui.disRoca,pro(),+ui.disBarra,ui.disLito),dk=0;
  var it=ui.disProb.map(function(q){var r=disDecide(e,q),h=e.holes[q.i]||{};dk+=r.dkg||0;return {i:q.i,g:h.g||HNAME[h.t]||'',nm:r.nm,tipo:q.tipo,v:q.v!=null&&q.v!==''&&isFinite(num(q.v))?num(q.v):null,dir:q.tipo==='desv'?(q.dir||'cerca'):null,nivel:r.nivel,acc:r.acc,dkg:Math.round((r.dkg||0)*100)/100,cut:h.t==='cut'}});
  return {frente:fr.id,clase:e.cls,diseno:{n:e.N,kg:Math.round(e.kg*10)/10,av:Math.round(e.A*100)/100,barra:e.barra},kgAj:Math.round((e.kg+dk)*10)/10,items:it,arranque:false}}
function ajHTML(a){var cut=a.items.some(function(q){return q.cut});
  return '<div class="panel" style="margin:12px 0 0;padding:10px 12px"><div class="row w" style="justify-content:space-between"><b>Ajustes de campo · '+a.items.length+'</b><button type="button" class="btn ghost sm" data-act="volAjX">Quitar</button></div>'+
   '<ul style="margin:6px 0 0;padding-left:18px;font-size:13px">'+a.items.map(function(q){return '<li>'+esc(q.nm)+' · '+esc(((PROB.filter(function(p){return p[0]===q.tipo})[0])||[])[1]||q.tipo)+': '+esc(q.acc)+'</li>'}).join('')+'</ul>'+
   '<p class="note" style="margin:6px 0 0">Explosivo con ajustes: '+f1(a.kgAj)+' kg (diseño '+f1(a.diseno.kg)+').</p>'+
   (cut?'<label class="f" style="flex-direction:row;align-items:center;gap:8px;margin-top:6px"><input type="checkbox" id="vArr"'+(a.arranque?' checked':'')+' style="width:auto"> El arranque se disparó con la falla (no se reperforó)</label>':'')+'</div>'}
function probTexto(e){var fr=disFrente();return ['*Ajustes de voladura · '+(fr?fr.nombre:'')+'*','Diseño: '+e.N+' barrenos · '+f1(e.kg)+' kg · '+e.barra+' pies'].concat((ui.disProb||[]).map(function(q){var r=disDecide(e,q);return '- '+r.nm+': '+r.acc+' ('+r.why+')'})).join('\n')}
var VT=[['reg','Registro',0,'Registro de disparos','Un disparo en un minuto: calcula eficiencia, volumen, toneladas y factor de carga, y suma el avance al control del turno.'],
  ['pol','Polvorín',0,'Control de explosivos','Ingresos al polvorín, consumo de cada disparo y saldo estimado desde el último conteo físico.'],
  ['dis','Diseño',1,'Diseño de malla','Elige el frente y la calidad de roca. El motor calcula la malla, el arranque, la carga y el sostenimiento según el estándar de la mina.'],
  ['qa','QAQC',1,'Control de calidad del disparo','Evalúa cada disparo contra su diseño en 8 criterios. Lo que no cumple se vuelve una acción en el tablero.'],
  ['inf','Informe',1,'Informe QAQC','Cumplimiento por criterio y por frente, no conformidades y acciones. Descárgalo en PDF para la gerencia.'],
  ['aj','Ajustes',1,'Ajustes de Per&Vol','Equipo de perforación, explosivo, tolerancias de QAQC y estándar de sostenimiento de la mina.']];
function renderVol(full){
  var cur=VT.filter(function(t){return t[0]===ui.vTab})[0]||VT[0];ui.vTab=cur[0];
  $('#vTabs').innerHTML=VT.map(function(t){return '<button type="button" role="tab" data-act="vtab" data-t="'+t[0]+'" aria-selected="'+(t[0]===ui.vTab)+'"'+(t[0]===ui.vTab?' class="on"':'')+'>'+t[1]+(t[2]&&!lic().pro?'<span class="pro">Plan Pro</span>':'')+'</button>'}).join('');
  $('#vTitle').textContent=cur[3];$('#vLede').textContent=cur[4];
  var lk=cur[2]&&!lic().pro;$('#vt-lock').hidden=!lk;
  VT.forEach(function(t){$('#vt-'+t[0]).hidden=lk||t[0]!==ui.vTab});
  if(lk){var L=lic();$('#vt-lock').innerHTML='<h3>'+esc(cur[1])+' es parte del Plan Pro</h3><p>El motor de diseño de malla y el QAQC de 8 criterios con informe en PDF están en el Plan Pro: USD 99/mes por mina (Básico + USD 70).</p>'+(L.pagoPro?'<a class="btn" href="'+esc(L.pagoPro)+'" target="_blank" rel="noopener">Pasar al Plan Pro</a> ':'')+(L.wa?'<a class="btn ghost" href="'+esc(L.wa)+'" target="_blank" rel="noopener">Escríbenos</a>':'');return}
  if(ui.vTab==='reg')renderReg(full);else if(ui.vTab==='pol')renderPol(full);else if(ui.vTab==='dis')renderDis(full);else if(ui.vTab==='qa')renderQA(full);else if(ui.vTab==='inf')renderInf();else renderAj(full);
}
/* ---- Diseño ---- */
function disFrente(){if(!ui.disFr||!D.frentes[ui.disFr]){var f=arr('frentes').filter(function(x){return x.activo})[0]||arr('frentes')[0];ui.disFr=f?f.id:'';ui.disRoca=f&&f.roca||'III'}return D.frentes[ui.disFr]||null}
/* campo NO cambia el estándar: envía una VARIANTE a Voladura Pro para que el experto la analice y, si corresponde, actualice el estándar */
function disVarIgual(fr,e){var k=JSON.stringify(e.d.geom)+JSON.stringify(e.d.malla)+JSON.stringify(e.d.exp)+JSON.stringify(e.d.corte)+(e.d.roca.rmr);var ds=ui.disenos||{};return Object.keys(ds).map(function(x){return ds[x]}).filter(function(x){return x.frente===fr.id&&x.origen==='campo'&&x.estado==='pendiente'&&x.design&&JSON.stringify(x.design.geom)+JSON.stringify(x.design.malla)+JSON.stringify(x.design.exp)+JSON.stringify(x.design.corte)+(x.design.roca&&x.design.roca.rmr)===k})[0]||null}
function disGuardar(){var fr=disFrente();if(!fr)return;var e=engine(fr,ui.disRoca,pro(),+ui.disBarra,ui.disLito),bp=e.base;
  if(bp&&!e.cambios.length&&!e.opt){toast('Es el estándar del frente: no hay variante que enviar.');return}
  if(!window.__disSave||!window.__mina){toast('Sin conexión a la mina: la variante se envía al diseño avanzado cuando inicies sesión.');return}
  if(disVarIgual(fr,e)){toast('Esta variante ya está en el diseño avanzado, pendiente de revisión.');return}
  var now=new Date(),cam=e.cambios.map(function(c){return 'Campo cambió '+c}).concat(e.opt?e.opt.cambios.map(function(c){return c.t}):[]);
  var doc={nombre:(fr.nombre+' · variante de campo · clase '+e.cls+' · '+barraOf(e.L)+' pies').slice(0,100),frente:fr.id,design:e.d,rev:1,estandar:false,origen:'campo',estado:'pendiente',base:bp?bp.id:(e.sug?e.sug.id:null),cambios:cam.slice(0,20),
    resumen:{tipo:'desarrollo',n:e.holes.filter(function(h){return h.t!=='rel'}).length,kg:+(+e.kg).toFixed(2),fc:+(+e.fc).toFixed(3),estado:e.R.estado},actualizado:now.toISOString().slice(0,16).replace('T',' '),por:window.__uid?window.__uid():null};
  toast('Enviando…');
  window.__disSave(uid(),doc).then(function(){ui.disenos=null;disCargar(true,true);toast('Variante enviada al diseño avanzado. El estándar del frente no cambia hasta que el experto la apruebe.')},
   function(er){toast(/row-level|permission/i.test(er&&er.message||'')?'Sin permiso: requiere plan Pro y rol Colaborador o Administrador.':'No se pudo enviar. Revisa la conexión.')})}
function probLeer(){var d=ui.disDraft=ui.disDraft||{tipo:'corto'},v=$('#probV'),r=$('#probDir');if(v)d.v=v.value;if(r)d.dir=r.value}
function disCargar(force,keep){if(!window.__disLoad||(ui.disenos&&!force)||ui.disCargando)return;ui.disCargando=true;
  window.__disLoad().then(function(o){ui.disenos=o||{};ui.disCargando=false;if(!keep)ui.disSync=null;if(ui.vTab==='dis')renderDis(true)},function(){ui.disenos={};ui.disCargando=false;if(ui.vTab==='dis')renderDis(true)})}
function barraPara(Q,L){var b=Q.barras.filter(function(x){return x*0.3048-0.12>=L-0.03})[0];return b?'Barra de '+b+' pies'+(b*0.3048-0.12>L+0.1?', perforando '+f2(L)+' m':'')+'.':''}
function optHTML(e,Q){var nd=function(t){return esc(t).replace(/(\d)\.(\d)/g,'$1,$2')};
  if(e.optPend)return '<p class="note" style="margin-top:12px">El motor está revisando el diseño…</p>';if(!e.opt)return '';var O=e.opt,cnt=function(R){var g=R.alertas.filter(function(a){return a.nivel==='error'}).length,w=R.alertas.filter(function(a){return a.nivel==='aviso'}).length;return g+(g===1?' grave':' graves')+' y '+w+(w===1?' aviso':' avisos')};
  if(ui.disOrig)return '<div class="advice warn" style="margin-top:12px"><b>Diseño avanzado original</b>Tiene '+cnt(O.antes)+'; el corregido, '+cnt(O.R)+'. <button type="button" class="btn sm" data-act="disOrig" style="margin-top:8px">Ver el corregido</button></div>';
  return '<div class="advice ok" style="margin-top:12px"><b>Listo para campo: el motor corrigió el diseño avanzado</b>Mismo cálculo que el diseño avanzado'+(O.modelo?', afinado con el modelo de tu '+(O.modelo.alcance==='frente'?'frente':'mina')+' ('+O.modelo.n+' disparos con ficha)':'')+'. Antes: '+cnt(O.antes)+'. Ahora: '+cnt(O.R)+'. Esto es lo que se ejecuta:<ol style="margin:8px 0 0;padding-left:20px">'+O.cambios.map(function(c){return '<li style="margin:6px 0"><b>'+nd(c.t)+'</b>'+((c.k==='pase'||c.k==='corte')?' '+barraPara(Q,O.d.geom.L):'')+'<small style="display:block;margin-top:2px">'+nd(c.p)+'</small></li>'}).join('')+'</ol><button type="button" class="btn ghost sm" data-act="disOrig" style="margin-top:8px">Ver el diseño avanzado original</button></div>'}
function renderDis(full){
  var fr=disFrente(),P=pro(),Q=eqp(P);if(window.__mina&&!ui.disenos){disCargar();$('#disOut').innerHTML='<p class="note">Cargando los diseños de la mina…</p>'}
  if(!fr){$('#disIn').innerHTML='<div class="empty">Agrega un frente en <a href="#mina">Mina</a> para diseñar su malla.</div>';$('#disOut').innerHTML='';return}
  if(!window.SVE){$('#disOut').innerHTML='<p class="note">No se pudo cargar el motor de diseño. Recarga la página.</p>';return}
  var bp=disPro(fr.id);
  if(ui.disSync!==fr.id+'|'+(bp?bp.id+bp.actualizado:'')){ui.disSync=fr.id+'|'+(bp?bp.id+bp.actualizado:'');ui.disProb=[];ui.disSel=null;ui.disDraft=null;ui.disOrig=false;var b0=bp||disSug(fr);if(b0){ui.disRoca=clsOf(b0.design.roca.rmr);ui.disBarra=barraOf(b0.design.geom.L);ui.disLito=b0.design.roca.lito||''}else{ui.disRoca=fr.roca||'III';ui.disBarra=P.barra;ui.disLito=''}full=true}
  if(ui.disBarra==null)ui.disBarra=P.barra;
  var bars=Q.barras.slice();if(bars.indexOf(+ui.disBarra)<0){bars.push(+ui.disBarra);bars.sort(function(a,b){return a-b})}
  var e=engine(fr,ui.disRoca,P,+ui.disBarra,ui.disLito),std=P.std[e.cls]||'';
  if(full||!$('#disIn').innerHTML){
    $('#disIn').innerHTML='<div class="ph"><h3>Datos del frente</h3></div><div class="stack" style="gap:14px">'+
     '<label class="f">Frente<select id="dFr">'+frOpts(ui.disFr)+'</select></label>'+
     (bp?'<div class="advice ok" style="margin:0"><b>Diseño avanzado'+(bp.estandar?' · estándar del frente':'')+'</b>'+esc(bp.nombre||'')+(bp.rev?' · rev. '+esc(bp.rev):'')+(bp.actualizado?' · '+esc(bp.actualizado):'')+'. Lo que ves abajo es ese diseño, calculado igual.</div>':(e.sug?'<div class="advice ok" style="margin:0"><b>Sugerencia: estándar de la mina «'+esc(e.sug.nombre||'')+'»</b>Este frente aún no tiene diseño propio. Se usan el explosivo, la broca, los alivios, la malla y la roca de ese estándar, ajustados a la sección de '+f1(num(fr.ancho))+' × '+f1(num(fr.alto))+' m. Envíalo al diseño avanzado como variante para que el experto defina el estándar de este frente.</div>':'<div class="note">Este frente no tiene diseño avanzado y la mina aún no tiene un estándar: se arma uno con la sección del frente, la roca y tu equipo de Ajustes, con el mismo motor de Per&Vol.</div>'))+
     '<div><div class="f" style="margin-bottom:6px">Calidad de roca</div><div class="rk" role="group" aria-label="Calidad de roca">'+ROCA.map(function(r){return '<button type="button" data-act="roca" data-r="'+r[0]+'"'+(ui.disRoca===r[0]?' class="on" aria-pressed="true"':' aria-pressed="false"')+'>'+r[0]+'<small>'+r[1]+'</small></button>'}).join('')+'</div><p class="note" style="margin:6px 0 0">RMR '+e.d.roca.rmr+(bp&&!e.cambios.length?' (del diseño avanzado)':'')+'. Usa el RMR del geomecánico; afínalo en el diseño avanzado.</p></div>'+
     '<label class="f">Tipo de roca<select id="dLito"><option value="">Sin elegir (UCS de la clase: '+ROCA_P[ui.disRoca||'III'].ucs+' MPa)</option>'+(window.SVE.LITO||[]).map(function(l){return '<option value="'+l.id+'"'+(l.id===ui.disLito?' selected':'')+'>'+esc(l.n)+'</option>'}).join('')+'</select></label>'+
     (ui.disLito&&window.SVE.lito(ui.disLito)?(function(l){return '<p class="note" style="margin:-6px 0 0">'+esc(l.n)+' (típico, roca intacta): UCS '+l.ucs[1]+' MPa ('+l.ucs[0]+'–'+l.ucs[2]+') · tracción '+l.st+' MPa · Young '+l.ei+' GPa · '+l.dens+' t/m³. Con ensayos propios, cámbialos en el diseño avanzado.</p>'})(window.SVE.lito(ui.disLito)):'')+
     '<label class="f">Barra<select id="dBarra">'+bars.map(function(b){return '<option value="'+b+'"'+(b===+ui.disBarra?' selected':'')+'>'+b+' pies · '+f2(b*0.3048-0.12)+' m perforados</option>'}).join('')+'</select></label>'+
     '<div class="note">'+(bp||e.sug?'Del diseño: ':esc(Q.n)+': ')+'broca '+e.dB+' mm · '+e.Na+' alivio(s) de '+e.dAl+' mm · '+esc(e.prodN||'')+'. '+(bp||e.sug?'Cámbialo en el diseño avanzado.':'<button type="button" class="btn ghost sm" data-act="vtab" data-t="aj" style="margin-left:4px">Cambiar</button>')+'</div></div>';
  }
  var al=[];
  var camN=e.cambios.length?'<p class="note" style="margin-top:12px">Cambiaste '+e.cambios.join(', ')+' respecto al diseño avanzado. Envíalo al diseño avanzado como variante para que el experto lo analice.</p>':'';
  if(e.limita){var bm=Q.barras.filter(function(b){return arrOk(e.dAl,e.Na,b)}).pop(),sol=arrSol(Q,e.dAl,e.barra);
    al.push(['bad','El arranque no rompe toda la barra: '+e.Na+' alivio(s) de '+e.dAl+' mm rompen hasta '+f2(e.Hc)+' m y perforas '+f2(e.L)+' m.'+(sol?' Para '+e.barra+' pies usa '+sol+'.':'')+(bm?' Con este arranque la barra que rompe completa es de '+bm+' pies.':'')])}
  var W0=num(fr.ancho),H0=num(fr.alto);
  if(!bp&&Q.maxW&&(W0>Q.maxW||H0>Q.maxH))al.push(['warn','Sección de '+f1(W0)+' × '+f1(H0)+' m: con perforadora manual necesitas plataforma; lo habitual es jumbo (Ajustes → Equipo de perforación).']);
  if(!bp&&Q.minW&&(W0<Q.minW||H0<Q.minH))al.push(['warn','Sección de '+f1(W0)+' × '+f1(H0)+' m: muy angosta para un jumbo.']);
  (e.R.alertas||[]).filter(function(a){return a.nivel==='warn'||a.nivel==='bad'||a.nivel==='error'||a.nivel==='aviso'}).slice(0,4).forEach(function(a){al.push([a.nivel==='bad'||a.nivel==='error'?'bad':'warn',esc(a.txt)+(a.acc?' '+esc(a.acc):'')])});
  if(!al.length)al.push(['ok',e.opt&&!ui.disOrig?'Sin observaciones pendientes: listo para ejecutar.':'Diseño sin observaciones del motor.']);
  var T=e.grupos.map(function(o){return '<tr><td><i class="hk h-'+o.t+'"></i>'+esc(o.g)+(o.pn?'<br><small class="mute">'+esc(o.pn.split(' (')[0].replace('Explosivo de contorno','Contorno').replace('encartuchada','enc.'))+'</small>':'')+'</td><td class="n">'+o.n+'</td><td class="n">'+f2(o.kh)+'</td><td class="n">'+(o.granel?'granel':o.ct)+'</td><td class="n">'+f2(o.taco)+'</td><td class="n">'+(o.nmax?o.nmin+(o.nmax>o.nmin?'–'+o.nmax:''):'—')+'</td></tr>'}).join('');
  $('#disOut').innerHTML='<div class="ph"><h3>Para ejecutar</h3><small>'+esc(fr.nombre)+' · '+f1(e.W)+' × '+f1(e.H)+' m · clase '+esc(e.cls)+' · '+e.barra+' pies</small></div>'+
   '<div class="sol"><div><span>Perforar</span><b>'+e.N+'</b><em>'+e.carg+' cargados · '+(e.cnt.rel||0)+' alivios de '+e.dAl+' mm · '+f2(e.L)+' m c/u</em></div><div><span>Avance esperado</span><b>'+f2(e.A)+'<small>m</small></b><em>'+f0(e.eff)+' % de lo perforado</em></div><div><span>Explosivo</span><b>'+f1(e.kg)+'<small>kg</small></b><em>FC '+f2(e.fc)+' kg/m³</em></div><div><span>Material roto</span><b>'+f0(e.ton)+'<small>t</small></b><em>'+f1(e.vol)+' m³</em></div></div>'+
   camN+optHTML(e,Q)+
   (al.length?'<ul class="alerts" style="margin-top:12px">'+(e.opt&&!ui.disOrig&&(e.opt.resta.length||e.opt.notas.length)?'<li class="ok" style="list-style:none;padding-left:0"><span><b>Lo que queda</b> (límite del equipo o de la roca, no del diseño):</span></li>'+e.opt.notas.map(function(t){return '<li class="warn"><span>'+esc(t)+'</span></li>'}).join(''):'')+al.map(function(a){return '<li class="'+a[0]+'"><span>'+a[1]+'</span></li>'}).join('')+'</ul>':'')+
   '<div class="malla"><div>'+mallaSVG(e)+'</div><div><div class="tbl"><table class="tcampo"><thead><tr><th>Grupo</th><th class="n">N.º</th><th class="n">kg</th><th class="n">Cart.</th><th class="n">Taco</th><th class="n">Ret.</th></tr></thead><tbody>'+T+
     '<tr><td><i class="hk h-rel" style="border:1px solid var(--ink)"></i>Alivio (vacío)</td><td class="n">'+(e.cnt.rel||0)+'</td><td class="n">—</td><td class="n">—</td><td class="n">—</td><td class="n">—</td></tr></tbody></table></div>'+
     '<p class="note" style="margin:8px 0 0">Mismo cálculo que el diseño avanzado, donde también sale la hoja estándar en PDF.</p></div></div>'+
   '<div class="row w" style="margin-top:10px"><button class="btn ghost sm" type="button" data-act="disSeq">'+(ui.disSeq?'Ocultar secuencia':'Ver secuencia de salida')+'</button></div>'+(ui.disSeq?seqHTML(e):'')+
   probHTML(e)+
   '<div class="advice ok" style="margin-top:14px"><b>Sostenimiento (clase '+esc(e.cls)+')</b>'+esc(std)+'. Antes del siguiente ciclo.</div>'+
   '<div class="row w" style="margin-top:14px">'+(canWrite?'<button class="btn" type="button" data-act="saveDis">'+(bp&&!e.cambios.length&&!e.opt?'Es el estándar del frente ✓':disVarIgual(fr,e)?'Variante enviada ✓':'Enviar al diseño avanzado como variante')+'</button>':'')+'<a class="btn ghost" href="pro/?frente='+encodeURIComponent(fr.id)+'">Abrir en diseño avanzado</a><span class="note">El estándar lo aprueba el experto en el diseño avanzado. Lo que cambies o corrijas aquí le llega como variante para su análisis.</span></div>'+
   '<details class="calc"><summary>Ver cálculo</summary><pre>'+esc(
    'Motor de Per&Vol'+(bp?' · diseño «'+(bp.nombre||'')+'»':' · diseño nuevo')+'\n'+
    'Roca: RMR '+e.d.roca.rmr+', compresión '+e.d.roca.ucs+' MPa → c = '+f2(e.R.c)+'\n'+
    'Sección '+f1(e.W)+' × '+f1(e.H)+' m → área '+f2(e.R.A)+' m²\n'+
    'Perforado L = '+f2(e.L)+' m · alivio equivalente '+f0(e.phi*1000)+' mm → Holmberg rompe hasta '+f2(e.Hc)+' m\n'+
    'Avance = L × eficiencia '+f0(e.d.geom.eff)+' % = '+f2(e.A)+' m\n'+
    'Burden (Langefors) con q = '+f2(e.R.q)+' kg/m de '+(e.prodN||'')+':\n'+
    (e.R.zonasH||[]).map(function(z){return '  '+z.zona+': B = '+f2(z.B)+' m, E = '+f2(z.E)+' m'}).join('\n')+'\n'+
    'Barrenos '+e.N+' ('+e.carg+' cargados) · '+f1(e.kg)+' kg · FC '+f2(e.fc)+' kg/m³')+'</pre></details>';
}
/* arranque de quemado (Holmberg): ¿n alivios de d mm rompen la barra b (pies)? y la combinación mínima que sí la rompe con este equipo */
function arrOk(d,n,b){var L=Math.max(0.5,b*0.3048-0.12),ph=d/1000*Math.sqrt(n);return (0.15+34.1*ph-39.4*ph*ph)>=L-0.005}
function arrSol(Q,rim,b){var ds=[64,76,89,102,127].filter(function(x){return x>=Q.rim[0]&&x<=Q.rim[1]});if(ds.indexOf(rim)<0&&rim>=Q.rim[0]&&rim<=Q.rim[1])ds.unshift(rim);
  var op=[];ds.forEach(function(d){for(var n=1;n<=4;n++)if(arrOk(d,n,b)){op.push([n,d]);break}});op.sort(function(x,y){return x[0]-y[0]||x[1]-y[1]});
  return op.slice(0,2).map(function(o){return o[0]+' alivio'+(o[0]>1?'s':'')+' de '+o[1]+' mm'}).join(' o ')}
function designSnap(e){return {cls:e.cls,N:e.N,carg:e.carg,L:+e.L.toFixed(3),A:+e.A.toFixed(3),kg:+e.kg.toFixed(2),fc:+e.fc.toFixed(3),S:+e.g.S.toFixed(3),barra:e.P.barra,fecha:nowShift().fecha}}
/* ---- QAQC ---- */
var QACT={tal:'Marcar la malla con plantilla y verificar el número de taladros antes de cargar.',L:'Perforar a la longitud completa de la barra; revisar desgaste de broca y empates.',eff:'Revisar el arranque: alivios, paralelismo y carga del arranque.',ob:'Bajar la carga del contorno (cartuchos espaciados) y mejorar el paralelismo de la periferia.',fc:'Cargar según el diseño: controlar cartuchos por taladro y entregar el explosivo por disparo.',fall:'Revisar mecha y fulminantes, limpiar taladros antes de cargar y eliminar tiros cortados con procedimiento seguro.',par:'Usar guiadores de paralelismo y reforzar la capacitación del perforista.',frag:'Revisar el burden de las ayudas y la secuencia de salida; si hay bancos, ajustar la carga de producción.'};
function qaEval(d,q){q=q||d.qa||{};var P=pro(),fr=D.frentes[d.frente],dis=q.dis||(fr&&fr.diseno)||null,out=[];
  function add(k,l,st,v,t){out.push({k:k,l:l,st:st,v:v,t:t})}
  if(dis&&num(q.tal)>0){var dv=(num(q.tal)-dis.N)/dis.N*100,ad=Math.abs(dv);add('tal','Taladros perforados',ad<=P.tolN?'ok':ad<=2*P.tolN?'warn':'fail',f0(num(q.tal))+' de '+dis.N,'±'+P.tolN+' %')}else add('tal','Taladros perforados','na',dis?'sin dato':'sin diseño','');
  var Ld=dis?dis.L:(num(d.barra)*0.3048-0.12),Lm=num(q.Lm)||num(d.perf),rl=Ld>0?Lm/Ld*100:0;add('L','Longitud perforada',rl>=P.tolL?'ok':rl>=P.tolL-5?'warn':'fail',f2(Lm)+' m · '+f0(rl)+' %','≥ '+P.tolL+' %');
  var e=calc(d).eff;if(!conPerf(d))add('eff','Eficiencia del disparo','na','sin largo perforado','≥ '+P.tolEff+' %');else add('eff','Eficiencia del disparo',e>=P.tolEff?'ok':e>=P.tolEff-5?'warn':'fail',f0(e)+' %','≥ '+P.tolEff+' %');
  if(num(q.anchoR)&&num(q.altoR)){var fo=secForma(d.frente),Sd=secArea(num(d.ancho),num(d.alto),fo),Sr=secArea(num(q.anchoR),num(q.altoR),fo),ob=(Sr/Sd-1)*100;add('ob',ob<0?'Subexcavación':'Sobrerotura',ob<-5?'warn':ob<=P.tolOB?'ok':ob<=P.tolOB2?'warn':'fail',fx(ob,1)+' %','≤ '+P.tolOB+' %')}else add('ob','Sobrerotura','na','sin medir','');
  if(dis&&dis.fc&&num(d.kg)>0){/* misma sección que el diseño: así solo compara la carga, no la forma */var fcr=+dis.S>0&&num(d.avance)>0?num(d.kg)/(dis.S*num(d.avance)):calc(d).fc,dfc=(fcr/dis.fc-1)*100;add('fc','Factor de carga',Math.abs(dfc)<=P.tolFC?'ok':Math.abs(dfc)<=2*P.tolFC?'warn':'fail',f2(fcr)+' · '+(dfc>0?'+':'')+f0(dfc)+' %','±'+P.tolFC+' %')}else add('fc','Factor de carga','na',num(d.kg)?'sin diseño':'sin kg','');
  if(q.fall!=null&&q.fall!==''){var fl=num(q.fall);add('fall','Tiros fallados o soplados',fl===0?'ok':fl===1?'warn':'fail',f0(fl),'0')}else add('fall','Tiros fallados o soplados','na','sin evaluar','0');
  add('par','Paralelismo',q.par?(q.par==='Bien'?'ok':q.par==='Regular'?'warn':'fail'):'na',q.par||'sin evaluar','Bien');
  add('frag','Fragmentación',q.frag?(q.frag==='Buena'?'ok':q.frag==='Regular'?'warn':'fail'):'na',q.frag||'sin evaluar','Buena');
  var ev=out.filter(function(c){return c.st!=='na'}),ok=ev.filter(function(c){return c.st==='ok'}).length;
  return {crit:out,score:ev.length?ok/ev.length*100:0,n:ev.length,conforme:!out.some(function(c){return c.st==='fail'}),fails:out.filter(function(c){return c.st==='fail'}),warns:out.filter(function(c){return c.st==='warn'}),dis:dis};
}
var qaDraft=null;
function qaPending(){var since=addDays(nowShift().fecha,-14);return arr('disparos').filter(function(d){return !d.qa&&d.fecha>=since}).sort(function(a,b){return (b.fecha+b.turno).localeCompare(a.fecha+a.turno)})}
function qaList(days,fr){var since=addDays(nowShift().fecha,-(days-1));return arr('disparos').filter(function(d){return d.qa&&d.fecha>=since&&(!fr||d.frente===fr)}).sort(function(a,b){return (b.fecha+b.turno).localeCompare(a.fecha+a.turno)})}
function critIcon(st){return st==='ok'?'✓':st==='warn'?'!':st==='fail'?'✕':'–'}
function renderQA(full){
  var L=qaList(30,''),ev=L.map(function(d){return qaEval(d)}),conf=ev.filter(function(x){return x.conforme}).length,obs=[],fall=0;
  L.forEach(function(d,i){var c=ev[i].crit.filter(function(x){return x.k==='ob'&&x.st!=='na'})[0];if(c)obs.push(parseFloat(c.v.replace(',','.')));fall+=num(d.qa.fall)});
  var pend=qaPending(),em=L.some(conPerf)?avg(L.filter(conPerf).map(function(d){return calc(d).eff})):null,pc=L.length?conf/L.length*100:null;
  $('#qaKpis').innerHTML='<div class="kpi '+(pc==null?'':pc>=85?'ok':pc>=70?'warn':'bad')+'"><div class="l">Disparos conformes</div><div class="v">'+(pc==null?'–':f0(pc))+'<small>%</small></div><div class="s">'+conf+' de '+L.length+' evaluados · 30 días</div></div>'+
   '<div class="kpi '+(pend.length?'warn':'ok')+'"><div class="l">Sin evaluar</div><div class="v">'+pend.length+'</div><div class="s">Disparos de los últimos 14 días</div></div>'+
   '<div class="kpi '+(em==null?'':effClass(em))+'"><div class="l">Eficiencia media</div><div class="v">'+(em==null?'–':f0(em))+'<small>%</small></div><div class="s">Disparos evaluados</div></div>'+
   '<div class="kpi '+(obs.length?(avg(obs)<=pro().tolOB?'ok':avg(obs)<=pro().tolOB2?'warn':'bad'):'')+'"><div class="l">Sobrerotura media</div><div class="v">'+(obs.length?fx(avg(obs),1):'–')+'<small>%</small></div><div class="s">'+obs.length+' disparos medidos</div></div>'+
   '<div class="kpi '+(fall?'bad':'ok')+'"><div class="l">Tiros fallados</div><div class="v">'+f0(fall)+'</div><div class="s">En 30 días</div></div>';
  if(ui.qaId&&!D.disparos[ui.qaId]){ui.qaId=null;qaDraft=null}
  if(full||!$('#qaForm').innerHTML)qaFormRender();
  qaResRender();
  $('#qaTbl').innerHTML='<thead><tr><th>Fecha</th><th>Frente</th><th>Resultado</th><th>Fuera de meta</th><th class="w"></th></tr></thead><tbody>'+(L.length?L.map(function(d,i){var r=ev[i];
    return '<tr><td>'+fDate(d.fecha)+'<br><small class="mute">'+esc(sNames()[d.turno]||'')+'</small></td><td>'+esc(frName(d.frente))+'</td><td><span class="pill '+(r.conforme?(r.warns.length?'warn':'ok'):'bad')+'">'+(r.conforme?(r.warns.length?'Con observaciones':'Conforme'):'No conforme')+'</span></td><td>'+(r.fails.concat(r.warns).map(function(c){return esc(c.l)}).join(', ')||'<span class="mute">—</span>')+'</td><td class="w"><button class="btn ghost sm" data-act="qaPick" data-id="'+esc(d.id)+'">Revisar</button></td></tr>'}).join(''):'<tr><td colspan="5" class="mute">Aún no hay disparos evaluados.</td></tr>')+'</tbody>';
}
function qaFormRender(){
  var box=$('#qaForm');
  if(!ui.qaId){var pend=qaPending();
    box.innerHTML='<div class="ph"><h3>Disparos por evaluar</h3><small>últimos 14 días</small></div>'+(pend.length?'<div class="stack" style="gap:8px">'+pend.slice(0,12).map(function(d){var c=calc(d);return '<div class="row" style="justify-content:space-between;border:1px solid var(--line2);border-radius:6px;padding:8px 10px"><span><b>'+esc(frName(d.frente))+'</b><br><small class="mute">'+fDate(d.fecha)+' · '+esc(sNames()[d.turno]||'')+' · '+f2(num(d.avance))+' m'+(num(d.perf)>0?' · '+f0(c.eff)+' %':'')+'</small></span><button class="btn sm w" data-act="qaPick" data-id="'+esc(d.id)+'">Evaluar</button></div>'}).join('')+'</div>':'<div class="empty">Todos los disparos recientes están evaluados.</div>');return}
  var d=D.disparos[ui.qaId],q=qaDraft,fr=D.frentes[d.frente],dis=(d.qa&&d.qa.dis)||(fr&&fr.diseno);
  function chips(id,vals,sel){return '<div class="chips" role="group">'+vals.map(function(v){return '<button type="button" data-act="qaChip" data-k="'+id+'" data-v="'+v+'"'+(sel===v?' class="on" aria-pressed="true"':' aria-pressed="false"')+'>'+v+'</button>'}).join('')+'</div>'}
  box.innerHTML='<div class="ph"><h3>'+esc(frName(d.frente))+'</h3><small>'+fDate(d.fecha)+' · '+esc(sLabel(d.turno))+'</small><button class="r btn ghost sm" type="button" data-act="qaClose">Volver</button></div>'+
   '<p class="note" style="margin:-4px 0 12px">'+(dis?'Diseño: '+esc(dis.N)+' taladros, '+f2(dis.L)+' m perforados, FC '+f2(dis.fc)+' kg/m³ (clase '+esc(dis.cls)+').':'Este frente no tiene diseño guardado: guárdalo en <b>Diseño</b> para comparar taladros y carga.')+'</p>'+
   '<form id="qaF"><div class="fields">'+
   '<label class="f">Taladros perforados<input type="number" id="qTal" min="0" step="1" value="'+esc(q.tal)+'"></label>'+
   '<label class="f">Largo medido promedio (m)<input type="number" id="qLm" min="0" step="0.01" value="'+esc(q.Lm)+'"></label>'+
   '<label class="f">Tiros fallados o soplados<input type="number" id="qFall" min="0" step="1" value="'+esc(q.fall)+'"></label>'+
   '<label class="f">Ancho real tras el disparo (m)<input type="number" id="qAn" min="0" step="0.05" value="'+esc(q.anchoR)+'" placeholder="Diseño '+f1(num(d.ancho))+'"></label>'+
   '<label class="f">Alto real tras el disparo (m)<input type="number" id="qAl" min="0" step="0.05" value="'+esc(q.altoR)+'" placeholder="Diseño '+f1(num(d.alto))+'"></label></div>'+
   '<div class="fields" style="margin-top:12px"><div><div class="f" style="margin-bottom:6px">Paralelismo</div>'+chips('par',['Bien','Regular','Mal'],q.par)+'</div><div><div class="f" style="margin-bottom:6px">Fragmentación</div>'+chips('frag',['Buena','Regular','Bancos'],q.frag)+'</div></div>'+
   '<label class="f" style="margin-top:12px">Observaciones<input id="qObs" value="'+esc(q.obs)+'" placeholder="Ej.: tacos de 15 cm en el hastial derecho"></label>'+
   '<div class="row w" style="margin-top:14px"><button class="btn" type="submit">Guardar evaluación</button><span class="note">La ve todo el equipo y entra al informe.</span></div></form>';
}
function qaRead(){if(!$('#qTal'))return;var q=qaDraft;q.tal=$('#qTal').value;q.Lm=$('#qLm').value;q.fall=$('#qFall').value;q.anchoR=$('#qAn').value;q.altoR=$('#qAl').value;q.obs=$('#qObs').value}
function qaResRender(){
  var box=$('#qaRes');
  if(!ui.qaId){box.innerHTML='<div class="ph"><h3>Criterios de calidad</h3></div><div class="crit">'+[['Taladros perforados','±'+pro().tolN+' % del diseño'],['Longitud perforada','≥ '+pro().tolL+' % del diseño'],['Eficiencia del disparo','≥ '+pro().tolEff+' %'],['Sobrerotura','≤ '+pro().tolOB+' % (crítico > '+pro().tolOB2+' %)'],['Factor de carga','±'+pro().tolFC+' % del diseño'],['Tiros fallados o soplados','0'],['Paralelismo','Bien'],['Fragmentación','Buena (sin bancos)']].map(function(c){return '<div class="na"><i>·</i><span>'+c[0]+'</span><span class="v">'+c[1]+'</span></div>'}).join('')+'</div><p class="note" style="margin-top:12px">Un disparo es <b>conforme</b> si ningún criterio queda en rojo. Elige un disparo para evaluarlo.</p>';return}
  var d=D.disparos[ui.qaId],r=qaEval(d,Object.assign({},qaDraft,{dis:(d.qa&&d.qa.dis)||null}));
  var R=38,C=2*Math.PI*R,cl=r.conforme?(r.warns.length?'warn':'ok'):'bad';
  box.innerHTML='<div class="score"><div class="gauge" style="margin:0"><svg viewBox="0 0 92 92" aria-hidden="true"><circle class="trk" cx="46" cy="46" r="'+R+'"/><circle class="val '+cl+'" cx="46" cy="46" r="'+R+'" stroke-dasharray="'+(C*r.score/100).toFixed(1)+' '+C.toFixed(1)+'" transform="rotate(-90 46 46)"/><text x="46" y="53" text-anchor="middle">'+f0(r.score)+'%</text></svg></div><div><span class="pill '+cl+'">'+(r.conforme?'Conforme':'No conforme')+'</span><p style="margin:6px 0 0;font-size:14px">'+r.n+' de 8 criterios evaluados.</p></div></div>'+
   '<div class="crit">'+r.crit.map(function(c){return '<div class="'+c.st+'"><i>'+critIcon(c.st)+'</i><span>'+esc(c.l)+(c.t?'<small>meta '+esc(c.t)+'</small>':'')+'</span><span class="v">'+esc(c.v)+'</span></div>'}).join('')+'</div>'+
   (r.fails.length||r.warns.length?'<div class="nc">'+r.fails.concat(r.warns).map(function(c){return '<div class="'+(c.st==='warn'?'warn':'')+'"><b>'+esc(c.l)+': '+esc(c.v)+'</b>'+esc(QACT[c.k])+'</div>'}).join('')+'</div>'+
   (r.fails.length?'<div class="row w" style="margin-top:10px"><button class="btn ghost sm" type="button" data-act="qaAction">Crear acción en el tablero</button></div>':''):'');
}
/* ---- Informe ---- */
function infData(){var days=ui.infPer==='7'?7:ui.infPer==='mes'?(+nowShift().fecha.slice(8)):30,L=qaList(days,ui.infFr),ev=L.map(function(d){return qaEval(d)});
  var keys=['tal','L','eff','ob','fc','fall','par','frag'],byK={};keys.forEach(function(k){byK[k]={l:'',n:0,ok:0,warn:0,fail:0,t:''}});
  ev.forEach(function(r){r.crit.forEach(function(c){var o=byK[c.k];o.l=c.l.replace('Subexcavación','Sobrerotura');o.t=c.t||o.t;if(c.st==='na')return;o.n++;o[c.st]++})});
  var byF={};L.forEach(function(d,i){var o=byF[d.frente]=byF[d.frente]||{n:0,conf:0,eff:[],ob:[],fall:0};o.n++;if(ev[i].conforme)o.conf++;if(conPerf(d))o.eff.push(calc(d).eff);var c=ev[i].crit.filter(function(x){return x.k==='ob'&&x.st!=='na'})[0];if(c)o.ob.push(parseFloat(c.v.replace(',','.')));o.fall+=num(d.qa.fall)});
  var conf=ev.filter(function(r){return r.conforme}).length,ncs=[];L.forEach(function(d,i){ev[i].fails.forEach(function(c){ncs.push({d:d,c:c})})});
  var cnt={};ncs.forEach(function(x){cnt[x.c.k]=(cnt[x.c.k]||0)+1});
  return {days:days,L:L,ev:ev,byK:byK,keys:keys,byF:byF,conf:conf,ncs:ncs,cnt:cnt,total:arr('disparos').filter(function(d){return d.fecha>=addDays(nowShift().fecha,-(days-1))&&(!ui.infFr||d.frente===ui.infFr)}).length};
}
function perLabel(){return ui.infPer==='7'?'Últimos 7 días':ui.infPer==='mes'?'Mes en curso':'Últimos 30 días'}
function renderInf(){
  var X=infData(),box=$('#vt-inf'),pc=X.L.length?X.conf/X.L.length*100:null,em=X.L.some(conPerf)?avg(X.L.filter(conPerf).map(function(d){return calc(d).eff})):null;
  var obs=[];X.ev.forEach(function(r){r.crit.forEach(function(c){if(c.k==='ob'&&c.st!=='na')obs.push(parseFloat(c.v.replace(',','.')))})});
  var top=Object.keys(X.cnt).sort(function(a,b){return X.cnt[b]-X.cnt[a]});
  box.innerHTML='<div class="row" style="margin-bottom:14px"><div class="chips" role="group" aria-label="Periodo">'+[['7','7 días'],['30','30 días'],['mes','Este mes']].map(function(p){return '<button type="button" data-act="infPer" data-v="'+p[0]+'"'+(ui.infPer===p[0]?' class="on"':'')+'>'+p[1]+'</button>'}).join('')+'</div>'+
   '<label class="f" style="min-width:200px;flex:0 1 240px"><select id="infFr" aria-label="Frente">'+frOpts(ui.infFr,'Todos los frentes')+'</select></label>'+
   '<span style="margin-left:auto" class="row"><button class="btn" data-act="pdfQA">Descargar PDF</button><button class="btn ghost" data-act="csvQA">CSV</button><button class="btn ghost" data-act="copyQA">Copiar resumen</button></span></div>'+
   '<div class="stack"><div class="kpis">'+
    '<div class="kpi '+(pc==null?'':pc>=85?'ok':pc>=70?'warn':'bad')+'"><div class="l">Conformidad</div><div class="v">'+(pc==null?'–':f0(pc))+'<small>%</small></div><div class="s">'+X.conf+' de '+X.L.length+' disparos evaluados</div></div>'+
    '<div class="kpi '+(X.total&&X.L.length/X.total<0.8?'warn':'ok')+'"><div class="l">Cobertura QAQC</div><div class="v">'+(X.total?f0(X.L.length/X.total*100):'–')+'<small>%</small></div><div class="s">'+X.L.length+' de '+X.total+' disparos</div></div>'+
    '<div class="kpi '+(em==null?'':effClass(em))+'"><div class="l">Eficiencia media</div><div class="v">'+(em==null?'–':f0(em))+'<small>%</small></div><div class="s">'+perLabel()+'</div></div>'+
    '<div class="kpi '+(obs.length?(avg(obs)<=pro().tolOB?'ok':avg(obs)<=pro().tolOB2?'warn':'bad'):'')+'"><div class="l">Sobrerotura media</div><div class="v">'+(obs.length?fx(avg(obs),1):'–')+'<small>%</small></div><div class="s">'+obs.length+' medidos</div></div></div>'+
   '<div class="g2"><div class="panel"><div class="ph"><h3>Cumplimiento por criterio</h3></div>'+(X.L.length?'<div class="hbars">'+X.keys.map(function(k){var o=X.byK[k],p=o.n?o.ok/o.n*100:null;return '<div class="hb"><span class="t">'+esc(o.l)+' <small class="mute">'+esc(o.t)+'</small></span><span class="v">'+(p==null?'sin datos':f0(p)+' % · '+o.ok+'/'+o.n)+'</span><div class="track"><i class="'+(p==null?'':p>=85?'ok':p>=70?'warn':'bad')+'" style="width:'+(p||0).toFixed(1)+'%"></i></div></div>'}).join('')+'</div>':'<div class="empty">Sin disparos evaluados en el periodo.</div>')+'</div>'+
   '<div class="panel"><div class="ph"><h3>No conformidades</h3><small>'+X.ncs.length+' en el periodo</small></div>'+(top.length?'<div class="nc" style="margin-top:0">'+top.map(function(k){var any=X.ncs.filter(function(x){return x.c.k===k})[0];return '<div><b>'+esc(any.c.l)+' · '+X.cnt[k]+' vez/veces</b>'+esc(QACT[k])+'</div>'}).join('')+'</div>':'<div class="empty">Sin no conformidades.</div>')+'</div></div>'+
   qaTrendPanel()+'<div class="panel"><div class="ph"><h3>Por frente</h3></div><div class="tbl"><table><thead><tr><th>Frente</th><th class="n">Evaluados</th><th>Conformidad</th><th class="n">Eficiencia</th><th class="n">Sobrerotura</th><th class="n">Fallados</th></tr></thead><tbody>'+
    (Object.keys(X.byF).length?Object.keys(X.byF).map(function(k){var o=X.byF[k],p=o.conf/o.n*100;return '<tr><td>'+esc(frName(k))+'</td><td class="n">'+o.n+'</td><td><span class="pill '+(p>=85?'ok':p>=70?'warn':'bad')+'">'+f0(p)+' %</span></td><td class="n">'+(o.eff.length?f0(avg(o.eff))+' %':'–')+'</td><td class="n">'+(o.ob.length?fx(avg(o.ob),1)+' %':'—')+'</td><td class="n">'+o.fall+'</td></tr>'}).join(''):'<tr><td colspan="6" class="mute">Sin datos.</td></tr>')+'</tbody></table></div></div></div>';
}
/* tendencia semanal de QAQC: últimas 8 semanas (lunes a domingo), conformidad contra la meta y sobrerotura contra la tolerancia */
function qaWeeks(fr){var P=pro(),hoy=nowShift().fecha,d0=new Date(hoy+'T12:00:00'),dow=(d0.getDay()+6)%7,lunes=addDays(hoy,-dow),W=[];
  for(var k=7;k>=0;k--){var ini=addDays(lunes,-7*k),fin=addDays(ini,6),L=arr('disparos').filter(function(d){return d.qa&&d.fecha>=ini&&d.fecha<=fin&&(!fr||d.frente===fr)}),ev=L.map(function(d){return qaEval(d)}),
      conf=ev.filter(function(e){return e.conforme}).length,obs=[];ev.forEach(function(e){e.crit.forEach(function(c){if(c.k==='ob'&&c.st!=='na'){var v=parseFloat(String(c.v).replace(',','.'));if(isFinite(v))obs.push(v)}})});
    W.push({ini:ini,n:L.length,conf:L.length?conf/L.length*100:null,ob:obs.length?avg(obs):null})}
  var con=W.filter(function(w){return w.conf!=null}),ok=con.filter(function(w){return w.conf>=P.metaConf}).length,racha=0;for(var i=W.length-1;i>=0;i--){if(W[i].conf==null)continue;if(W[i].conf>=P.metaConf)racha++;else break}
  var a=con.slice(-4),b=con.slice(-8,-4),tend=a.length&&b.length?avg(a.map(function(w){return w.conf}))-avg(b.map(function(w){return w.conf})):null;
  return {W:W,meta:P.metaConf,tolOB:P.tolOB,semOk:ok,semCon:con.length,racha:racha,tend:tend}}
function qaTrendPanel(){var T=qaWeeks(ui.infFr),W=T.W;if(!T.semCon)return '<div class="panel"><div class="ph"><h3>Tendencia semanal</h3></div><div class="empty">Evalúa disparos con QAQC para ver la tendencia de las últimas 8 semanas contra la meta de '+f0(T.meta)+' %.</div></div>';
  var Wd=560,H=170,pl=34,pr=34,pt=12,pb=26,bw=(Wd-pl-pr)/W.length;function Y(v){return pt+(100-v)/100*(H-pt-pb)}var obMax=Math.max(T.tolOB*2,Math.max.apply(null,W.map(function(w){return w.ob||0}))*1.1,10);function Y2(v){return pt+(1-v/obMax)*(H-pt-pb)}
  var s='<svg viewBox="0 0 '+Wd+' '+H+'" style="width:100%;height:auto;display:block" role="img" aria-label="Conformidad QAQC por semana contra la meta y sobrerotura media"><g font-size="10" fill="currentColor" opacity=".65">';
  [0,50,100].forEach(function(v){s+='<line x1="'+pl+'" x2="'+(Wd-pr)+'" y1="'+Y(v)+'" y2="'+Y(v)+'" stroke="currentColor" stroke-opacity=".15"/><text x="'+(pl-4)+'" y="'+(Y(v)+3)+'" text-anchor="end">'+v+'%</text>'});s+='</g>';
  W.forEach(function(w,i){var x=pl+i*bw+bw*0.18,bwi=bw*0.64;if(w.conf!=null)s+='<rect x="'+x.toFixed(1)+'" y="'+Y(w.conf).toFixed(1)+'" width="'+bwi.toFixed(1)+'" height="'+(Y(0)-Y(w.conf)).toFixed(1)+'" rx="3" fill="'+(w.conf>=T.meta?'var(--ok)':w.conf>=T.meta-15?'var(--warn)':'var(--bad)')+'"><title>Semana del '+w.ini+': '+f0(w.conf)+' % · '+w.n+' disparos</title></rect>';
    s+='<text x="'+(x+bwi/2).toFixed(1)+'" y="'+(H-8)+'" text-anchor="middle" font-size="10" fill="currentColor" opacity=".7">'+w.ini.slice(8)+'/'+w.ini.slice(5,7)+'</text>'});
  s+='<line x1="'+pl+'" x2="'+(Wd-pr)+'" y1="'+Y(T.meta)+'" y2="'+Y(T.meta)+'" stroke="currentColor" stroke-dasharray="5 4" stroke-width="1.5"/><text x="'+(pl+4)+'" y="'+(Y(T.meta)-4)+'" font-size="10" fill="currentColor">meta '+f0(T.meta)+' %</text>';
  var pts=W.map(function(w,i){return w.ob==null?null:[pl+i*bw+bw/2,Y2(w.ob)]}).filter(Boolean);if(pts.length>1)s+='<polyline fill="none" stroke="var(--warm,#E07B22)" stroke-width="2.2" points="'+pts.map(function(p){return p[0].toFixed(1)+','+p[1].toFixed(1)}).join(' ')+'"/>';
  pts.forEach(function(p){s+='<circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="3.5" fill="var(--warm,#E07B22)"/>'});
  [0,T.tolOB,Math.round(obMax)].forEach(function(v){s+='<text x="'+(Wd-pr+3)+'" y="'+(Y2(v)+3).toFixed(1)+'" font-size="10" fill="var(--warm,#E07B22)">'+v+'%</text>'});s+='</svg>';
  return '<div class="panel"><div class="ph"><h3>Tendencia semanal</h3><small>últimas 8 semanas'+(ui.infFr?' · '+esc(frName(ui.infFr)):'')+'</small></div>'+s+
   '<div class="mute" style="font-size:12px;display:flex;gap:12px;flex-wrap:wrap;margin:4px 0 8px"><span>Barras: conformidad (verde = cumple la meta de '+f0(T.meta)+' %)</span><span>Línea naranja: sobrerotura media (tolerancia '+f0(T.tolOB)+' %)</span></div>'+
   '<div class="kpis"><div class="kpi '+(T.semOk/T.semCon>=0.75?'ok':T.semOk/T.semCon>=0.5?'warn':'bad')+'"><div class="l">Semanas en meta</div><div class="v">'+T.semOk+'<small>/'+T.semCon+'</small></div><div class="s">meta '+f0(T.meta)+' % · se cambia en Ajustes</div></div>'+
   '<div class="kpi"><div class="l">Racha actual</div><div class="v">'+T.racha+'<small> sem.</small></div><div class="s">semanas seguidas en meta</div></div>'+
   '<div class="kpi '+(T.tend==null?'':T.tend>=0?'ok':'warn')+'"><div class="l">Tendencia</div><div class="v">'+(T.tend==null?'–':(T.tend>0?'+':'')+f0(T.tend))+'<small>'+(T.tend==null?'':' pts')+'</small></div><div class="s">últimas 4 semanas contra las 4 anteriores</div></div></div></div>'}
function qaSummaryText(X){var pc=X.L.length?X.conf/X.L.length*100:0,L=['*Informe QAQC · '+cfg().nombre+'*',perLabel()+(ui.infFr?' · '+frName(ui.infFr):''),'Disparos evaluados: '+X.L.length+' de '+X.total+' · conformes '+f0(pc)+' %'];
  X.keys.forEach(function(k){var o=X.byK[k];if(o.n)L.push('· '+o.l+': '+f0(o.ok/o.n*100)+' % cumple')});
  var top=Object.keys(X.cnt).sort(function(a,b){return X.cnt[b]-X.cnt[a]});if(top.length){L.push('Acciones:');top.slice(0,3).forEach(function(k){L.push('· '+QACT[k])})}return L.join('\n')}
function pdfTxt(s){return String(s==null?'':s).replace(/[₀-₉]/g,function(c){return String(c.charCodeAt(0)-0x2080)}).replace(/[≥]/g,'>=').replace(/[≤]/g,'<=').replace(/[–—]/g,'-').replace(/[≈]/g,'~').replace(/[✓]/g,'OK').replace(/[✕]/g,'X').replace(/[“”]/g,'"').replace(/[^\x00-\xFF]/g,'')}
function loadJsPDF(){return new Promise(function(res,rej){if(window.jspdf&&window.jspdf.jsPDF)return res(window.jspdf.jsPDF);var s=document.createElement('script');s.src='vendor/jspdf-4.2.1.umd.min.js';s.onload=function(){window.jspdf?res(window.jspdf.jsPDF):rej(new Error('jspdf'))};s.onerror=function(){rej(new Error('jspdf'))};document.head.appendChild(s)})}
async function saveFile(name,data){var dl=null;try{dl=window.claude&&await window.claude.use('downloads')}catch(e){}
  if(!dl){toast('La descarga no está disponible en esta vista. Usa Copiar resumen.');return false}
  try{await dl.save({filename:name,data:data});toast('Archivo listo: '+name);return true}catch(e){if(e&&e.code!=='declined')toast('No se pudo descargar ('+(e.code||'error')+').');return false}}
function csvCell(c){if(typeof c==='number')c=isFinite(c)?String(c).replace('.',','):'';c=String(c==null?'':c);if(/^[=+\-@\t\r]/.test(c)&&!/^-?\d+([.,]\d+)?$/.test(c))c="'"+c;return /[;"\n\r]/.test(c)?'"'+c.replace(/"/g,'""')+'"':c}
function csvFH(v){var t=Date.parse(v);if(!v||!isFinite(t))return '';var d=new Date(t),z=function(n){return (n<10?'0':'')+n};return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())+' '+z(d.getHours())+':'+z(d.getMinutes())}
function csvQuien(k){var L=arr(k==='disparos'?'disparos':k==='controles'?'controles':'paradas'),ids=[];L.forEach(function(x){[x.por,x.ed].forEach(function(u){if(u&&ids.indexOf(u)<0)ids.push(u)})});
  var nm=function(ps){return function(x,u){if(!u)return x.demo||x.sim?'Ejemplo':'';var p=ps[u];return p?(p.name||(p.isMe?'Tú':'')):(mode==='db'?'':'Este equipo')}};
  if(mode==='db'&&U&&ids.length)return U.profiles(ids).then(function(ps){Object.assign(profs,ps||{});return nm(ps||{})}).catch(function(){return nm(profs)});
  return Promise.resolve(nm(profs))}
function csvData(k){csvQuien(k).then(function(qn){csvData2(k,qn)})}
function csvTraz(x,qn){return [qn(x,x.por),csvFH(x.ts?new Date(+x.ts).toISOString():''),qn(x,x.ed||x.por),x.id||'']}
function csvData2(k,qn){var rows=[],TZ=['registrado_por','ultima_modificacion','modificado_por','id_registro'];
  if(k==='disparos'){rows.push(['fecha','turno','frente','tipo_frente','ancho_m','alto_m','barra_pies','perforado_m','taladros','taladros_cargados','explosivo_kg','avance_m','eficiencia_pct','volumen_m3','toneladas','factor_carga_kg_m3','kg_por_m','qaqc_resultado','nota','costo_usd','costo_usd_por_m'].concat(TZ));
    arr('disparos').sort(function(a,b){return String(a.fecha).localeCompare(String(b.fecha))||num(a.turno)-num(b.turno)}).forEach(function(d){var c=calc(d),fr=frente(d.frente)||{},q=d.qa?(function(){var r=qaEval(d);return (r.conforme?'Conforme':'No conforme')+' '+Math.round(r.score)+' %'})():'';rows.push([d.fecha,sNames()[d.turno]||'',frName(d.frente),fr.tipo||'',num(d.ancho),num(d.alto),num(d.barra),num(d.perf),num(d.tal),num(d.talc),num(d.kg),num(d.avance),conPerf(d)?Math.round(c.eff*10)/10:'',Math.round(c.vol*100)/100,Math.round(c.ton*10)/10,Math.round(c.fc*100)/100,Math.round(c.kgm*100)/100,q||'',d.nota||'',(function(){var k=costoDisp(d);return k?[Math.round(k.total*100)/100,k.cpm!=null?Math.round(k.cpm*100)/100:'']:['','']})()].flat().concat(csvTraz(d,qn)))})}
  else if(k==='controles'){rows.push(['fecha','turno','hora_control','avance_acum_m','extraccion_acum_t','disparos_acum','causa_demora','minutos_perdidos','nota'].concat(TZ));
    arr('controles').sort(function(a,b){return String(a.fecha).localeCompare(String(b.fecha))||num(a.i)-num(b.i)||num(a.h)-num(b.h)}).forEach(function(c){rows.push([c.fecha,sNames()[c.i]||'',num(c.h),num(c.av),num(c.t),num(c.dis),c.causa||'',num(c.min),c.nota||''].concat(csvTraz(c,qn)))})}
  else{rows.push(['equipo','tipo','inicio','fin','horas','causa','nota'].concat(TZ));
    arr('paradas').sort(function(a,b){return String(a.inicio).localeCompare(String(b.inicio))}).forEach(function(x){var e=D.equipos[x.equipo]||{},a=Date.parse(x.inicio),b=x.fin?Date.parse(x.fin):Date.now();rows.push([e.nombre||'',e.tipo||'',csvFH(x.inicio),csvFH(x.fin),isFinite(b-a)?Math.round((b-a)/36e4)/10:'',x.causa||'',x.nota||''].concat(csvTraz(x,qn)))})}
  if(rows.length<2){toast('Todavía no hay datos para exportar.');return}
  saveFile('Structiar-'+k+'-'+nowShift().fecha+'.csv','\ufeff'+rows.map(function(r){return r.map(csvCell).join(';')}).join('\n'))}
/* ---------- informe semanal de gerencia: los últimos 7 días en una sola hoja ---------- */
function semanaData(hoy){var ini=addDays(hoy,-6),P=pro(),dias=[];for(var k=0;k<7;k++)dias.push(addDays(ini,k));
  var sh=arr('disparos').filter(function(d){return d.fecha>=ini&&d.fecha<=hoy}),perf=0,av=0,avP=0,avK=0,kg=0,vol=0,bajo=0,porFr={};
  sh.forEach(function(d){var c=calc(d);av+=num(d.avance);if(conPerf(d)){perf+=num(d.perf);avP+=num(d.avance)}if(num(d.kg)>0){kg+=num(d.kg);vol+=c.vol;avK+=num(d.avance)}if(num(d.perf)>0&&c.eff<85)bajo++;
    var r=porFr[d.frente]||(porFr[d.frente]={fr:d.frente,n:0,av:0,avP:0,perf:0,kg:0});r.n++;r.av+=num(d.avance);if(conPerf(d))r.avP+=num(d.avance);r.perf+=num(d.perf);r.kg+=num(d.kg)});
  var metaAv=0,metaT=0,ext=0,turnos=0,segOk=0,segReg=0;
  dias.forEach(function(f){sNames().forEach(function(_,i){var t=D.turnos[tk(f,i)],r=realOf(f,i);if(t){metaAv+=num(t.plan&&t.plan.av);metaT+=num(t.plan&&t.plan.t);var e=segEstado(t);if(e.n>0){segReg++;if(e.n===e.N)segOk++}}
    if(t||r.dis||r.ctrls.length)turnos++;ext+=r.t})});
  var agg={},hp=0;arr('controles').forEach(function(c){if(c.fecha>=ini&&c.fecha<=hoy&&c.causa&&num(c.min)>0){agg[c.causa]=(agg[c.causa]||0)+num(c.min);hp+=num(c.min)}});
  var causas=Object.keys(agg).sort(function(a,b){return agg[b]-agg[a]}).slice(0,3).map(function(k){return {causa:k,h:agg[k]/60,pct:hp?agg[k]/hp*100:0}});
  var ks=arr('equipos').map(function(e){return {nombre:e.nombre,k:eqKpi(e.id),estado:e.estado}}),df=ks.length?avg(ks.map(function(x){return x.k.DF})):null,ut=ks.length?avg(ks.map(function(x){return x.k.UT})):null;
  var tar=arr('tareas'),cerr=tar.filter(function(x){return x.col==='hecho'&&x.hechoTs&&x.hechoTs>=new Date(ini+'T00:00:00').getTime()}),bloq=tar.filter(function(x){return x.bloq&&x.col!=='hecho'});
  var qw=(qaWeeks(null).W||[]).slice(-1)[0]||{},pol=polvorin(cfg().polv,polIngresos(),arr('disparos'),hoy,addDays(hoy,-60));
  return {ini:ini,fin:hoy,P:P,n:sh.length,perf:perf,av:av,kg:kg,vol:vol,eff:perf>0?avP/perf*100:null,fc:vol>0?kg/vol:null,kgm:avK>0?kg/avK:null,bajo:bajo,
    metaAv:metaAv,metaT:metaT,ext:ext,turnos:turnos,segOk:segOk,segReg:segReg,hp:hp/60,causas:causas,df:df,ut:ut,eqRep:ks.filter(function(x){return x.estado==='rep'}).map(function(x){return x.nombre}),nEq:ks.length,
    cs:costoSum(sh),pm:(function(){var mes=hoy.slice(0,7),L=arr('frentes').filter(function(f){return f.activo!==false&&f.tipo!=='Tajo'}).map(function(f){return pmFr(f,mes)}).filter(function(r){return r.meta>0});return {L:L,meta:L.reduce(function(a,r){return a+r.meta},0),dm:pmDias(mes)}})(),
    cerr:cerr.length,bloq:bloq,qconf:qw.n?qw.conf:null,qn:qw.n||0,pol:pol,frentes:Object.keys(porFr).map(function(k){return porFr[k]}).sort(function(a,b){return b.av-a.av})}}
async function pdfSemana(){var hoy=nowShift().fecha,S=semanaData(hoy);toast('Preparando el informe…');var J;try{J=await loadJsPDF()}catch(e){toast('No se pudo cargar el generador de PDF. Revisa la conexión.');return}
  var doc=new J({unit:'mm',format:'a4'}),W=210,M=16,y=32;
  doc.setFillColor(11,42,64);doc.rect(0,0,W,22,'F');doc.setTextColor(255,255,255);doc.setFont('helvetica','bold');doc.setFontSize(15);doc.text('STRUCT',M,13);doc.setTextColor(0,171,181);doc.text('IAR',M+doc.getTextWidth('STRUCT'),13);
  doc.setTextColor(200,222,228);doc.setFont('helvetica','normal');doc.setFontSize(8.5);doc.text(pdfTxt('Gestión de mina · Informe semanal de gerencia'),M,18);doc.text(pdfTxt(cfg().nombre),W-M,13,{align:'right'});doc.setTextColor(12,30,42);
  function h2(x){if(y>262){doc.addPage();y=20}doc.setFont('helvetica','bold');doc.setFontSize(12);doc.text(pdfTxt(x),M,y);y+=2;doc.setDrawColor(0,124,133);doc.setLineWidth(0.5);doc.line(M,y,W-M,y);y+=6;doc.setFont('helvetica','normal');doc.setFontSize(10)}
  function ln(x,b){doc.splitTextToSize(pdfTxt(x),W-2*M).forEach(function(q){if(y>280){doc.addPage();y=20}doc.setFont('helvetica',b?'bold':'normal');doc.text(q,M,y);y+=5.2})}
  function row(cols,ws,b){if(y>280){doc.addPage();y=20}var x=M;doc.setFont('helvetica',b?'bold':'normal');doc.setFontSize(9.5);cols.forEach(function(q,i){doc.text(pdfTxt(String(q)).slice(0,Math.floor(ws[i]/1.7)),x,y);x+=ws[i]});y+=5.4;if(b){doc.setDrawColor(200,210,215);doc.setLineWidth(0.2);doc.line(M,y-3.6,W-M,y-3.6)}}
  function pc(a,b){return b>0?f0(a/b*100)+' %':'-'}
  doc.setFont('helvetica','bold');doc.setFontSize(16);doc.text(pdfTxt('Semana del '+fDate(S.ini)+' al '+fDate(S.fin)),M,y);y+=6;doc.setFont('helvetica','normal');doc.setFontSize(10);doc.setTextColor(90,110,120);
  doc.text(pdfTxt(S.turnos+' turnos con registro · '+S.n+' disparos'+(meProf&&meProf.name?' · Descargado por '+meProf.name:'')),M,y);doc.setTextColor(12,30,42);y+=10;
  if(S.pm.meta){S.metaAv=S.pm.meta/S.pm.dm*7;S.metaSrc='plan del mes'}else S.metaSrc='metas de turno';
  h2('Indicadores clave');var ws=[70,38,38,32];row(['Indicador','Real','Meta','Cumplimiento'],ws,1);
  row(['Avance (m), meta: '+S.metaSrc,f1(S.av),S.metaAv?f1(S.metaAv):'-',pc(S.av,S.metaAv)],ws);
  row(['Extracción (t)',f0(S.ext),S.metaT?f0(S.metaT):'-',pc(S.ext,S.metaT)],ws);
  row(['Eficiencia de avance',S.eff!=null?f0(S.eff)+' %':'-',f0(S.P.tolEff)+' %',S.eff!=null?(S.eff>=S.P.tolEff?'En meta':'Bajo meta'):'-'],ws);
  row(['Disparos bajo 85 %',S.bajo+' de '+S.n,'0','-'],ws);
  row(['Factor de carga (kg/m3)',S.fc!=null?f2(S.fc):'-','-','-'],ws);
  row(['Explosivo por metro (kg/m)',S.kgm!=null?f1(S.kgm):'-','-','-'],ws);
  row(['Costo directo por metro (USD/m, perforación y voladura)',S.cs&&S.cs.cpm!=null?f0(S.cs.cpm):'-','-',S.cs?f0(S.cs.total)+' USD semana':'sin precios'],ws);
  row(['Horas perdidas',f1(S.hp),'-','-'],ws);
  row(['Disponibilidad de equipos',S.df!=null?f0(S.df*100)+' %':'-','90 %',S.df!=null?(S.df*100>=90?'En meta':'Bajo meta'):'-'],ws);
  row(['Seguridad al inicio del turno',S.segReg?S.segOk+' de '+S.segReg+' completos':'sin registro','100 %',S.segReg?pc(S.segOk,S.segReg):'-'],ws);
  row(['Conformidad QAQC',S.qconf!=null?f0(S.qconf)+' %':'-',f0(S.P.metaConf)+' %',S.qn?S.qn+' evaluados':'-'],ws);y+=4;
  h2('Avance por frente');if(S.frentes.length){var w2=[70,24,30,30,28];row(['Frente','Disparos','Avance m','Eficiencia','Explosivo kg'],w2,1);S.frentes.forEach(function(r){row([frName(r.fr),r.n,f1(r.av),r.perf>0?f0(r.avP/r.perf*100)+' %':'-',f1(r.kg)],w2)})}else ln('Sin disparos registrados en la semana.');y+=4;
  if(S.pm.L.length){h2('Frentes contra la meta del mes');var w3=[62,30,30,30,26];row(['Frente','Real m','Meta m','Cierre esperado','Estado'],w3,1);
    S.pm.L.forEach(function(r){row([r.fr.nombre,f1(r.real),f0(r.meta),f0(r.fc.p50)+' m',{ok:'Llega',warn:'En riesgo',bad:'No llega'}[r.estado]||'-'],w3)});y+=4}
  h2('Demoras: las 3 causas mayores');if(S.causas.length){S.causas.forEach(function(c,i){ln((i+1)+'. '+c.causa+': '+f1(c.h)+' h ('+f0(c.pct)+' % del tiempo perdido)')})}else ln('Sin demoras registradas.');y+=4;
  h2('Polvorín');var P=S.pol;ln('Consumo de la semana: '+f1(P.cons7)+' kg.'+((P.conteo||P.ing)&&!P.sinBase?' Saldo estimado: '+f1(P.saldo)+' kg'+(P.dias!=null?' (alcanza para unos '+f0(P.dias)+' días).':'.'):' Sin conteo físico registrado.'));
  if(P.neg)ln('Atención: el saldo dio negativo; falta registrar un ingreso o hay kilos mal anotados.',1);y+=4;
  h2('Equipos y acciones');ln(!S.nEq?'Sin equipos registrados.':S.eqRep.length?'Parados ahora: '+S.eqRep.join(', ')+'.':'Todos los equipos operativos.');ln('Tareas cerradas en la semana: '+S.cerr+'.');
  if(S.bloq.length){ln('Bloqueos abiertos:',1);S.bloq.slice(0,8).forEach(function(x){ln('- '+x.titulo+' ('+frName(x.frente)+'): '+x.bloq)})}y+=4;
  var FO=focos().filter(function(g){return g.niv!=='n'});h2('Focos de riesgo');if(FO.length)FO.slice(0,6).forEach(function(g){ln('- '+focoN(g.k)+' ('+FNIV[g.niv].toLowerCase()+'): '+g.sen.map(focoTxt).join(', ')+'. '+(g.acc?'Acción abierta'+(g.acc.resp?', '+g.acc.resp:', sin responsable')+'.':'Sin acción asignada.'))});else ln('Ningún frente acumula señales de riesgo registradas.');y+=4;
  var SR=semRes();if(SR.total){h2('Próximos 7 días');ln(SR.listos+' de '+SR.total+' jornadas programadas sin nada que las frene.');SR.res.slice(0,6).forEach(function(x){var t=resTxt(x);ln('- '+t[0]+'. '+t[1])});y+=4}
  h2('Lectura rápida');var L=[];if(S.metaAv)L.push(S.av>=S.metaAv?'El avance cumplió la meta de la semana.':'El avance quedó en '+pc(S.av,S.metaAv)+' de la meta.');
  if(S.bajo)L.push(S.bajo+' disparo(s) bajo 85 % de eficiencia: revisar arranque y paralelismo.');if(S.causas[0])L.push('La mayor pérdida fue "'+S.causas[0].causa+'": asignar responsable y fecha.');
  if(S.segReg&&S.segOk<S.segReg)L.push('Hubo turnos sin la verificación de seguridad completa.');if(!L.length)L.push('Sin alertas en la semana.');L.forEach(function(x){ln('- '+x)});
  doc.setFontSize(8);doc.setTextColor(90,110,120);doc.text(pdfTxt('Generado con Structiar Mina · '+new Date().toLocaleString('es-EC')),M,290);
  saveFile('Informe-semanal-'+S.ini+'-a-'+S.fin+'.pdf',doc.output('blob'))}
async function pdfTurno(){var c=curT(),t=tGet(c.f,c.i),r=realOf(c.f,c.i);toast('Preparando el PDF…');var J;try{J=await loadJsPDF()}catch(e){toast('No se pudo cargar el generador de PDF. Revisa la conexión.');return}
  var doc=new J({unit:'mm',format:'a4'}),W=210,M=16,y=32;
  doc.setFillColor(11,42,64);doc.rect(0,0,W,22,'F');doc.setTextColor(255,255,255);doc.setFont('helvetica','bold');doc.setFontSize(15);doc.text('STRUCT',M,13);doc.setTextColor(0,171,181);doc.text('IAR',M+doc.getTextWidth('STRUCT'),13);
  doc.setTextColor(200,222,228);doc.setFont('helvetica','normal');doc.setFontSize(8.5);doc.text(pdfTxt('Gestión de mina · Parte de turno'),M,18);doc.text(pdfTxt(cfg().nombre),W-M,13,{align:'right'});doc.setTextColor(12,30,42);
  function h2(x){if(y>262){doc.addPage();y=20}doc.setFont('helvetica','bold');doc.setFontSize(12);doc.text(pdfTxt(x),M,y);y+=2;doc.setDrawColor(0,124,133);doc.setLineWidth(0.5);doc.line(M,y,W-M,y);y+=6;doc.setFont('helvetica','normal');doc.setFontSize(10)}
  function ln(x,b){var parts=doc.splitTextToSize(pdfTxt(x),W-2*M);parts.forEach(function(q){if(y>280){doc.addPage();y=20}doc.setFont('helvetica',b?'bold':'normal');doc.text(q,M,y);y+=5.2})}
  function row(cols,ws,b){if(y>280){doc.addPage();y=20}var x=M;doc.setFont('helvetica',b?'bold':'normal');doc.setFontSize(9.5);cols.forEach(function(q,i){doc.text(pdfTxt(String(q)).slice(0,Math.floor(ws[i]/1.7)),x,y);x+=ws[i]});y+=5.4;if(b){doc.setDrawColor(200,210,215);doc.setLineWidth(0.2);doc.line(M,y-3.6,W-M,y-3.6)}}
  doc.setFont('helvetica','bold');doc.setFontSize(16);doc.text(pdfTxt(sLabel(c.i)+' · '+fDate(c.f)),M,y);y+=6;doc.setFont('helvetica','normal');doc.setFontSize(10);doc.setTextColor(90,110,120);doc.text(pdfTxt(sHours(c.i)+(meProf&&meProf.name?' · Descargado por '+meProf.name:'')),M,y);doc.setTextColor(12,30,42);y+=10;
  var sgP=segEstado(t);h2('Inicio de turno: seguridad ('+sgP.n+' de '+sgP.N+')');var sgo=(segCur(t)&&segCur(t).ok)||{};SEG.forEach(function(x){ln((sgo[x[0]]===true?'[x] ':'[  ] ')+x[1])});if(sgP.obs)ln('Observación: '+sgP.obs,1);if(sgP.por)ln('Verificado por '+sgP.por);y+=4;
  h2('Plan contra real');var ws=[58,34,34,34];row(['Indicador','Meta','Real','Cumplimiento'],ws,1);
  [['Avance (m)',num(t.plan.av),r.av,1],['Extracción (t)',num(t.plan.t),r.t,0],['Disparos',num(t.plan.dis),r.dis,0]].forEach(function(k){row([k[0],k[3]?f1(k[1]):f0(k[1]),k[3]?f1(k[2]):f0(k[2]),k[1]?f0(k[2]/k[1]*100)+' %':'-'],ws)});y+=4;
  h2('Voladuras del turno');if(r.shots.length){var w2=[52,22,22,22,24,22,14];row(['Frente','Perf. m','Avance m','Efic. %','Explos. kg','FC kg/m3','Tal.'],w2,1);r.shots.forEach(function(d){var k=calc(d);row([frName(d.frente),num(d.perf)>0?f2(num(d.perf)):'-',f2(num(d.avance)),num(d.perf)>0?f0(k.eff):'-',num(d.kg)>0?f1(num(d.kg)):'-',num(d.kg)>0?f2(k.fc):'-',f0(num(d.tal))],w2)})}else ln('Sin disparos registrados en el turno.');y+=4;
  h2('Controles y demoras');if(r.ctrls.length){var w3=[16,24,24,44,18,52];row(['Hora','Avance m','Extr. t','Causa de demora','Min','Nota'],w3,1);var tm=0;r.ctrls.forEach(function(x){tm+=num(x.min);row([f0(num(x.h))+' h',f1(num(x.av)),f0(num(x.t)),x.causa||'-',num(x.min)?f0(num(x.min)):'-',x.nota||''],w3)});y+=1;ln('Minutos perdidos en el turno: '+f0(tm),1)}else ln('Sin controles registrados.');y+=4;
  var VV=visOf(c.f,c.i);if(VV.length){h2('Visitas a frentes ('+VV.length+')');var w5=[13,30,26,24,20,14,51];row(['Hora','Frente','Supervisor','Actividad','Estado','Cant.','Causa / obs.'],w5,1);
    VV.forEach(function(v){row([v.hora,frName(v.frente),v.pn||'-',v.act||'-',vEst(v.est)[1],fCant(v)||'-',[v.causa,v.obs].filter(Boolean).join(' · ')||'-'],w5)});y+=2;
    var vs=VV.filter(function(v){return v.sev});if(vs.length){ln('Hallazgos de seguridad',1);vs.forEach(function(v){ln('- '+vFind(VSEV,v.sev,VSEV[2])[1]+' · '+frName(v.frente)+' ('+v.hora+'): '+v.sdesc)})}
    var vq=VV.filter(function(v){return v.req});if(vq.length){ln('Requerimientos',1);vq.forEach(function(v){ln('- '+(v.area||'Otro')+' · '+frName(v.frente)+': '+v.req)})}
    var ve=VV.filter(function(v){return v.equipo&&v.eqe&&v.eqe!=='op'});if(ve.length){ln('Equipos observados en visitas',1);ve.forEach(function(v){var e=D.equipos[v.equipo];ln('- '+(e?e.nombre:'Equipo')+': '+vFind(VEQ,v.eqe,VEQ[1])[1].toLowerCase()+' en '+frName(v.frente)+' ('+v.hora+')')})}
    y+=4}
  var eq=arr('equipos').filter(function(e){return e.estado==='rep'});h2('Equipos');ln(eq.length?'Parados al cierre: '+eq.map(function(e){return e.nombre}).join(', '):'Todos los equipos operativos al cierre.');y+=4;
  var bq=arr('tareas').filter(function(x){return x.bloq&&x.col!=='hecho'});if(bq.length){h2('Bloqueos abiertos');bq.forEach(function(x){ln('- '+x.titulo+' ('+frName(x.frente)+'): '+x.bloq)});y+=4}
  h2('Novedades y traspaso');ln(t.cierre||'Sin novedades registradas.');y+=14;
  if(y>250){doc.addPage();y=30;doc.setFont('helvetica','bold');doc.setFontSize(11);doc.setTextColor(12,30,42);doc.text(pdfTxt('Parte de turno (continuación) · firmas'),M,y);y+=22}doc.setDrawColor(120,140,150);doc.setLineWidth(0.3);doc.line(M,y,M+70,y);doc.line(W-M-70,y,W-M,y);y+=5;doc.setFontSize(9);doc.setTextColor(90,110,120);doc.text('Entrega el turno',M,y);doc.text('Recibe el turno',W-M-70,y);
  doc.setFontSize(8);doc.text(pdfTxt('Generado con Structiar Mina · '+new Date().toLocaleString('es-EC')),M,290);
  saveFile('Parte-de-turno-'+c.f+'-'+pdfTxt(sNames()[c.i]||'').replace(/[^\w\-]+/g,'-')+'.pdf',doc.output('blob'))}
async function pdfQA(){
  var X=infData();toast('Preparando el PDF…');var J;try{J=await loadJsPDF()}catch(e){toast('No se pudo cargar el generador de PDF. Revisa la conexión.');return}
  var doc=new J({unit:'mm',format:'a4'}),W=210,M=16,y=0,page=1;
  function head(){doc.setFillColor(11,42,64);doc.rect(0,0,W,22,'F');doc.setTextColor(255,255,255);doc.setFont('helvetica','bold');doc.setFontSize(15);doc.text('STRUCT',M,13);doc.setTextColor(0,171,181);doc.text('IAR',M+doc.getTextWidth('STRUCT'),13);
    doc.setTextColor(200,222,228);doc.setFont('helvetica','normal');doc.setFontSize(8.5);doc.text(pdfTxt('Gestión de mina · Informe QAQC de perforación y voladura'),M,18);doc.text(pdfTxt(cfg().nombre),W-M,13,{align:'right'});y=32;doc.setTextColor(12,30,42)}
  function foot(){doc.setFontSize(8);doc.setTextColor(120,140,150);doc.text(pdfTxt('Generado con Structiar Mina · '+new Date().toLocaleString('es-EC')),M,290);doc.text('Página '+page,W-M,290,{align:'right'});doc.setTextColor(12,30,42)}
  function need(h){if(y+h>280){foot();doc.addPage();page++;head()}}
  function h2(t){need(14);doc.setFont('helvetica','bold');doc.setFontSize(12);doc.text(pdfTxt(t),M,y);y+=2;doc.setDrawColor(0,124,133);doc.setLineWidth(0.5);doc.line(M,y,W-M,y);y+=6;doc.setFont('helvetica','normal');doc.setFontSize(9.5)}
  function table(cols,rows,ws){var x0=M;need(9);doc.setFillColor(241,244,245);doc.rect(M,y-4.5,W-2*M,7,'F');doc.setFont('helvetica','bold');doc.setFontSize(8.5);var x=x0;cols.forEach(function(c,i){doc.text(pdfTxt(c),i&&ws[i]<0?x+Math.abs(ws[i])-2:x+1,y,i&&ws[i]<0?{align:'right'}:undefined);x+=Math.abs(ws[i])});y+=6;doc.setFont('helvetica','normal');
    rows.forEach(function(r){need(6.5);x=x0;r.forEach(function(c,i){var t=pdfTxt(c);var maxw=Math.abs(ws[i])-3;while(doc.getTextWidth(t)>maxw&&t.length>3)t=t.slice(0,-2);doc.text(t,ws[i]<0?x+Math.abs(ws[i])-2:x+1,y,ws[i]<0?{align:'right'}:undefined);x+=Math.abs(ws[i])});doc.setDrawColor(225,232,235);doc.setLineWidth(0.2);doc.line(M,y+2,W-M,y+2);y+=6});y+=4}
  head();
  doc.setFont('helvetica','bold');doc.setFontSize(17);doc.text('Informe QAQC',M,y);y+=7;doc.setFont('helvetica','normal');doc.setFontSize(10);doc.text(pdfTxt(perLabel()+' · '+(ui.infFr?frName(ui.infFr):'Todos los frentes')+' · emitido '+fDate(nowShift().fecha)),M,y);y+=10;
  var pc=X.L.length?X.conf/X.L.length*100:0,em=X.L.some(conPerf)?avg(X.L.filter(conPerf).map(function(d){return calc(d).eff})):0,obs=[];X.ev.forEach(function(r){r.crit.forEach(function(c){if(c.k==='ob'&&c.st!=='na')obs.push(parseFloat(c.v.replace(',','.')))})});
  var cards=[['Conformidad',f0(pc)+' %',X.conf+' de '+X.L.length+' disparos'],['Cobertura QAQC',(X.total?f0(X.L.length/X.total*100):'0')+' %',X.L.length+' de '+X.total+' disparos'],['Eficiencia media',f0(em)+' %','avance / perforado'],['Sobrerotura media',obs.length?fx(avg(obs),1)+' %':'-',obs.length+' medidos']],cw=(W-2*M-9)/4;
  cards.forEach(function(c,i){var x=M+i*(cw+3);doc.setDrawColor(212,222,226);doc.setLineWidth(0.3);doc.roundedRect(x,y,cw,22,1.5,1.5,'S');doc.setFontSize(7.5);doc.setTextColor(85,112,122);doc.text(pdfTxt(c[0].toUpperCase()),x+3,y+5.5);doc.setTextColor(12,30,42);doc.setFont('helvetica','bold');doc.setFontSize(15);doc.text(pdfTxt(c[1]),x+3,y+13.5);doc.setFont('helvetica','normal');doc.setFontSize(7.5);doc.setTextColor(85,112,122);doc.text(pdfTxt(c[2]),x+3,y+18.5);doc.setTextColor(12,30,42)});y+=31;
  h2('Cumplimiento por criterio');table(['Criterio','Meta','Evaluados','Cumple','Alerta','No cumple','% cumple'],X.keys.map(function(k){var o=X.byK[k];return [o.l,o.t,o.n,o.ok,o.warn,o.fail,o.n?f0(o.ok/o.n*100)+' %':'-']}),[50,26,-20,-18,-18,-22,-24]);
  h2('Por frente');table(['Frente','Evaluados','Conformidad','Eficiencia','Sobrerotura','Fallados'],Object.keys(X.byF).map(function(k){var o=X.byF[k];return [frName(k),o.n,f0(o.conf/o.n*100)+' %',(o.eff.length?f0(avg(o.eff))+' %':'–'),o.ob.length?fx(avg(o.ob),1)+' %':'-',o.fall]}),[62,-20,-26,-24,-24,-22]);
  h2('Detalle de disparos');table(['Fecha','Frente','Avance','Efic.','Sobrerot.','Fallados','Resultado'],X.L.map(function(d,i){var r=X.ev[i],ob=r.crit.filter(function(c){return c.k==='ob'})[0];return [fDate(d.fecha)+' '+(sNames()[d.turno]||''),frName(d.frente),f2(num(d.avance))+' m',f0(calc(d).eff)+' %',ob.st==='na'?'-':ob.v,num(d.qa.fall),(r.conforme?'Conforme':'No conforme')+' '+f0(r.score)+' %']}),[30,50,-18,-14,-18,-16,-32]);
  h2('No conformidades y acciones');var top=Object.keys(X.cnt).sort(function(a,b){return X.cnt[b]-X.cnt[a]});
  if(!top.length){doc.text('Sin no conformidades en el periodo.',M,y);y+=6}
  top.forEach(function(k){var any=X.ncs.filter(function(x){return x.c.k===k})[0],lines=doc.splitTextToSize(pdfTxt('Acción: '+QACT[k]),W-2*M-4);need(8+lines.length*4.5);doc.setFont('helvetica','bold');doc.text(pdfTxt(any.c.l+' - '+X.cnt[k]+' caso(s)'),M,y);y+=5;doc.setFont('helvetica','normal');doc.text(lines,M+2,y);y+=lines.length*4.5+3});
  need(20);y+=4;doc.setFontSize(8.5);doc.setTextColor(85,112,122);doc.text(doc.splitTextToSize(pdfTxt('Criterios: taladros ±'+pro().tolN+' % del diseño; longitud perforada >= '+pro().tolL+' %; eficiencia >= '+pro().tolEff+' %; sobrerotura <= '+pro().tolOB+' % (crítico > '+pro().tolOB2+' %); factor de carga ±'+pro().tolFC+' % del diseño; 0 tiros fallados; paralelismo bien; fragmentación sin bancos. Un disparo es conforme si ningún criterio queda fuera de tolerancia crítica.'),W-2*M),M,y);
  foot();
  saveFile('Informe-QAQC-'+cfg().nombre.replace(/[^\w\-]+/g,'-').slice(0,40)+'-'+nowShift().fecha+'.pdf',doc.output('blob'));
}
function csvQA(){var X=infData(),rows=[['fecha','turno','frente','perforado_m','avance_m','eficiencia_pct','taladros','taladros_diseno','kg','fc_kg_m3','sobrerotura_pct','fallados','paralelismo','fragmentacion','resultado','puntaje_pct']];
  X.L.forEach(function(d,i){var r=X.ev[i],ob=r.crit.filter(function(c){return c.k==='ob'})[0],q=d.qa;rows.push([d.fecha,sNames()[d.turno]||'',frName(d.frente),num(d.perf),num(d.avance),Math.round(calc(d).eff),q.tal||'',r.dis?r.dis.N:'',num(d.kg),Math.round(calc(d).fc*100)/100,ob.st==='na'?'':parseFloat(ob.v.replace(' %','').replace(',','.')),q.fall||0,q.par||'',q.frag||'',r.conforme?'Conforme':'No conforme',Math.round(r.score)])});
  saveFile('QAQC-'+nowShift().fecha+'.csv','\ufeff'+rows.map(function(r){return r.map(csvCell).join(';')}).join('\n'))}
/* ---- Ajustes ---- */
function ajRangos(P){var q=eqp(P),w=[];if(P.broca<q.broca[0]||P.broca>q.broca[1])w.push('broca de '+P.broca+' mm (usual '+q.broca[0]+'–'+q.broca[1]+' mm)');if(P.rim<q.rim[0]||P.rim>q.rim[1])w.push('alivio de '+P.rim+' mm (usual '+q.rim[0]+'–'+q.rim[1]+' mm)');
  return w.length?'<b style="color:var(--warn,#c80)">Revisa: '+w.join(' y ')+' no es lo habitual con '+q.n.toLowerCase()+'.</b> ':''}
function ajLeer(){var std={};ROCA.forEach(function(r){std[r[0]]=$('#pStd'+r[0]).value.trim()||PRO_DEF.std[r[0]]});var eq=$('#pEq')?$('#pEq').value:'manual',bs=EQP[eq].barras,b=+$('#pBarra').value;if(bs.indexOf(b)<0)b=eq==='jumbo'?12:6;
  return {eq:eq,barra:b,broca:num($('#pBroca').value)||38,rim:num($('#pRim').value)||64,nAliv:Math.max(1,Math.round(num($('#pNal').value))||1),exp:$('#pExp')?$('#pExp').value:'emul-cart',qlin:pro().qlin,cart:pro().cart,tolN:num($('#pTolN').value)||5,tolL:num($('#pTolL').value)||95,tolEff:num($('#pTolEff').value)||90,tolOB:num($('#pTolOB').value)||10,tolOB2:num($('#pTolOB2').value)||15,tolFC:num($('#pTolFC').value)||15,metaConf:Math.min(100,Math.max(1,num($('#pMetaConf').value)||85)),std:std,pase:paseLimpio((function(){var o={};ROCA.forEach(function(r){var i=$('#pPase'+r[0]);if(i)o[r[0]]=i.value});return o})())}}
function renderAj(full){if(!full&&$('#proForm').innerHTML)return;var P=pro(),dis=!(canAdmin||mode!=='db');
  function n(id,l,v,st,mn){return '<label class="f">'+l+'<input type="number" id="'+id+'" step="'+st+'" min="'+(mn||0)+'" value="'+esc(v)+'"'+(dis?' disabled':'')+'></label>'}
  $('#proForm').innerHTML='<div class="ph"><h3>Equipo y explosivo</h3>'+(dis?'<small>Solo un administrador puede cambiar estos datos</small>':'')+'</div><div class="fields">'+
   '<label class="f">Equipo de perforación<select id="pEq"'+(dis?' disabled':'')+'>'+Object.keys(EQP).map(function(k){return '<option value="'+k+'"'+(k===P.eq?' selected':'')+'>'+EQP[k].n+'</option>'}).join('')+'</select></label>'+
   '<label class="f">Barra estándar<select id="pBarra"'+(dis?' disabled':'')+'>'+eqp(P).barras.map(function(b){return '<option value="'+b+'"'+(b===+P.barra?' selected':'')+'>'+b+' pies</option>'}).join('')+'</select></label>'+
   n('pBroca','Diámetro de broca (mm)',P.broca,1,20)+n('pRim','Diámetro del alivio (mm)',P.rim,1,20)+n('pNal','Taladros de alivio',P.nAliv,1,1)+'<label class="f">Explosivo de columna<select id="pExp"'+(dis?' disabled':'')+'>'+(window.SVE?SVE.CATALOGO:[]).map(function(x){return '<option value="'+x.id+'"'+(x.id===(P.exp||'emul-cart')?' selected':'')+'>'+esc(x.nombre)+'</option>'}).join('')+'</select></label>'+'</div>'+
   '<p class="note" style="margin:8px 0 0">'+ajRangos(P)+'El Diseño calcula burden, espaciamiento y carga con el motor de Per&Vol según la roca y este explosivo.'+(dis?'':' Los cambios se guardan solos.')+'</p>'+
   '<div class="ph" style="margin-top:18px"><h3>Tolerancias de QAQC</h3></div><div class="fields">'+n('pTolN','Taladros ± (%)',P.tolN,1)+n('pTolL','Longitud mínima (%)',P.tolL,1)+n('pTolEff','Eficiencia mínima (%)',P.tolEff,1)+n('pTolOB','Sobrerotura máxima (%)',P.tolOB,1)+n('pTolOB2','Sobrerotura crítica (%)',P.tolOB2,1)+n('pTolFC','Factor de carga ± (%)',P.tolFC,1)+n('pMetaConf','Meta de conformidad semanal (%)',P.metaConf,1)+'</div>'+
   '<div class="ph" style="margin-top:18px"><h3>Avance máximo por disparo (pase)</h3><small>por clase de roca · m</small></div><div class="fields">'+ROCA.map(function(r){var ref=window.SVE&&SVE.PASE?SVE.PASE[r[0]]:null;return '<label class="f">Clase '+r[0]+' · '+r[1]+'<input type="number" id="pPase'+r[0]+'" step="0.1" min="0.5" max="8" inputmode="decimal" value="'+(P.pase[r[0]]!=null?esc(P.pase[r[0]]):'')+'" placeholder="'+(ref?'ref. '+String(ref).replace('.',','):'sin límite')+'"'+(dis?' disabled':'')+'></label>'}).join('')+'</div>'+
   '<p class="note" style="margin:8px 0 0">Si el avance esperado supera este valor, el motor acorta la perforación (en Diseño y en el diseño avanzado). Vacío = referencia de autosoporte (Bieniawski): '+(window.SVE&&SVE.PASE?Object.keys(SVE.PASE).map(function(k){return 'clase '+k+' '+String(SVE.PASE[k]).replace('.',',')+' m'}).join(', '):'')+'; las demás clases sin límite. Valores válidos de 0,5 a 8 m.</p>'+
   '<div class="ph" style="margin-top:18px"><h3>Estándar de sostenimiento</h3><small>lo que manda la mina para cada clase de roca</small></div><div class="stack" style="gap:8px">'+ROCA.map(function(r){return '<label class="f">Clase '+r[0]+' · '+r[1]+'<input id="pStd'+r[0]+'" value="'+esc(P.std[r[0]])+'"'+(dis?' disabled':'')+'></label>'}).join('')+'</div>'+
   (dis?'':'<div class="row" style="margin-top:16px"><button class="btn" type="submit">Guardar ajustes</button></div>');
}

/* ================= EQUIPOS ================= */
function eqMant(e){var m=FOCOS.mant(e,nowShift().fecha),r=FOCOS.repite(arr('paradas'),e.id,Date.now(),function(p){return esOper(p)||esProg(p)}),h='';
  if(ui.horFor===e.id)return '<span class="confirm"><input id="horVal" type="text" inputmode="decimal" maxlength="9" style="width:110px" aria-label="Lectura del horómetro" placeholder="'+f0(num(e.hor))+' h"><button class="btn sm" type="button" data-act="horOk" data-id="'+esc(e.id)+'">Guardar</button><button class="btn ghost sm" type="button" data-act="noConfirm">Cancelar</button></span>';
  if(m)h='<span class="pill '+m.niv+'" style="white-space:normal">'+mantTxt(m)+'</span><br><small class="mute">'+f0(num(e.hor))+' h'+(m.edad>0?', leído hace '+m.edad+' día'+(m.edad>1?'s':''):'')+'</small> <button class="btn ghost sm w" type="button" data-act="horAsk" data-id="'+esc(e.id)+'">Horómetro</button>';
  else h='<span class="mute">Sin plan</span>';
  return h+r.map(function(c){return '<br><small style="color:var(--bad)">Se repite: '+esc(c.causa.toLowerCase())+' ×'+c.n+' en 30 días ('+f0(c.h)+' h)</small>'}).join('')}
function renderEq(full){
  var eqs=arr('equipos').sort(function(a,b){return a.nombre.localeCompare(b.nombre)}),op=0,rep=0,av=[];
  eqs.forEach(function(e){if(e.estado==='op')op++;if(e.estado==='rep')rep++;av.push(availability(e.id))});
  var since=Date.now()-7*86400000,pars=arr('paradas').filter(function(p){return new Date(p.inicio).getTime()>=since}),hrs=0;eqs.forEach(function(e){hrs+=downHours(e.id,since,Date.now())});
  var ma=av.length?avg(av):null;
  $('#eKpis').innerHTML='<div class="kpi '+(rep?'bad':'ok')+'"><div class="l">Operativos</div><div class="v">'+op+'<small>de '+eqs.length+'</small></div><div class="s">'+rep+' parado'+(rep===1?'':'s')+'</div></div>'+
   '<div class="kpi '+(ma==null?'':ma>=0.9?'ok':ma>=0.75?'warn':'bad')+'"><div class="l">Disponibilidad media</div><div class="v">'+(ma==null?'–':f0(ma*100))+'<small>%</small></div><div class="s">Últimos 7 días</div></div>'+
   '<div class="kpi"><div class="l">Horas en mantenimiento</div><div class="v">'+f1(hrs)+'<small>h</small></div><div class="s">'+(function(){var ab=arr('paradas').filter(function(p){return !p.fin}).length;return (pars.length?pars.length+' parada'+(pars.length>1?'s':'')+' nueva'+(pars.length>1?'s':'')+' en 7 días':'Sin paradas nuevas en 7 días')+(ab?' · '+ab+' abierta'+(ab>1?'s':''):'')})()+'</div></div>'+
    (function(){var ks=eqs.map(function(e){return eqKpi(e.id)}),ut=ks.length?avg(ks.map(function(k){return k.UT})):null;return '<div class="kpi '+(ut==null?'':ut>=0.8?'ok':ut>=0.6?'warn':'bad')+'"><div class="l">Utilización media</div><div class="v">'+(ut==null?'–':f0(ut*100))+'<small>%</small></div><div class="s">horas operando ÷ horas disponibles</div></div>'})();
  $('#eqTbl').innerHTML='<thead><tr><th>Equipo</th><th>Estado</th><th>Frente</th><th>Disponibilidad 7 d</th><th class="n">Utilización</th><th class="n">MTBF / MTTR</th><th>Mantenimiento</th><th class="w">Acción</th></tr></thead><tbody>'+(eqs.length?eqs.map(function(e){var es=EST[e.estado]||EST.op,K=eqKpi(e.id),a=K.DF,open=arr('paradas').filter(function(p){return p.equipo===e.id&&!p.fin})[0];
    var act;if(ui.parFor===e.id)act='<span class="confirm"><select id="parCausa" style="min-width:170px">'+CAUSAEQ.map(function(x){return '<option>'+x+'</option>'}).join('')+'</select><button class="btn danger sm" data-act="doStop" data-id="'+esc(e.id)+'">Reportar</button><button class="btn ghost sm" data-act="noConfirm">Cancelar</button></span>';
    else if(e.estado==='rep')act='<button class="btn sm" data-act="eqUp" data-id="'+esc(e.id)+'">Volvió a operar</button>';
    else act='<button class="btn ghost sm" data-act="askStop" data-id="'+esc(e.id)+'">Reportar parada</button>'+(e.estado==='op'?' <button class="btn ghost sm" data-act="eqStd" data-id="'+esc(e.id)+'">En espera</button>':' <button class="btn ghost sm" data-act="eqUp" data-id="'+esc(e.id)+'">Operativo</button>');
    return '<tr><td><b>'+esc(e.nombre)+'</b><br><small class="mute">'+esc(e.tipo)+'</small></td><td data-l="Estado"><span class="pill '+es[1]+'">'+es[0]+'</span>'+(open?'<br><small class="mute">'+esc(open.causa)+' · '+ago(new Date(open.inicio).getTime())+'</small>':'')+'</td><td data-l="Frente">'+esc(e.frente?frName(e.frente):'—')+'</td><td data-l="Disponibilidad 7 d" style="min-width:150px"><div class="hb"><span class="v">'+f0(a*100)+' %</span><span></span><div class="track"><i class="'+(a>=0.9?'ok':a>=0.75?'warn':'bad')+'" style="width:'+(a*100).toFixed(1)+'%"></i></div></div><small class="mute">'+f1(K.HM)+' h en mantenimiento</small></td><td class="n" data-l="Utilización">'+f0(K.UT*100)+' %<br><small class="mute">'+f1(K.HE)+' h en espera</small></td><td class="n" data-l="MTBF / MTTR">'+(K.nF?f0(K.MTBF)+' h / '+f1(K.MTTR)+' h<br><small class="mute">'+K.nF+' falla'+(K.nF>1?'s':'')+(K.HP>0.05?' · '+f1(K.HP)+' h prog.':'')+'</small>':'<span class="mute">sin fallas'+(K.HP>0.05?'<br><small>'+f1(K.HP)+' h de mant. programado</small>':'')+'</span>')+'</td><td data-l="Mantenimiento">'+eqMant(e)+'</td><td class="w">'+act+' <button class="btn ghost sm" data-act="editEq" data-id="'+esc(e.id)+'">Editar</button></td></tr>'}).join(''):'<tr><td colspan="8" class="mute">Agrega tus equipos: perforadoras, compresora, winche, bomba, locomotora…</td></tr>')+'</tbody>';
  var pl=arr('paradas').sort(function(a,b){return new Date(b.inicio)-new Date(a.inicio)}).slice(0,15);
  $('#parTbl').innerHTML='<thead><tr><th>Equipo</th><th>Causa</th><th>Inicio</th><th class="n">Duración</th></tr></thead><tbody>'+(pl.length?pl.map(function(p){var e=D.equipos[p.equipo],a=new Date(p.inicio),b=p.fin?new Date(p.fin):null,h=((b||new Date())-a)/3600000;
    return '<tr><td>'+esc(e?e.nombre:'Equipo borrado')+'</td><td>'+esc(p.causa)+'</td><td>'+a.toLocaleDateString('es-EC',{day:'numeric',month:'short'})+' '+z(a.getHours())+':'+z(a.getMinutes())+'</td><td class="n">'+f1(h)+' h'+(b?'':' <span class="pill bad">abierta</span>')+'</td></tr>'}).join(''):'<tr><td colspan="4" class="mute">Sin paradas registradas.</td></tr>')+'</tbody>';
  if(full)eqForm();
}
function eqForm(){var fm=$('#eqForm');if(ui.editEq===null){fm.hidden=true;fm.innerHTML='';return}
  var e=ui.editEq==='new'?{nombre:'',tipo:TIPOEQ[0],frente:'',estado:'op'}:D.equipos[ui.editEq];if(!e){ui.editEq=null;fm.hidden=true;return}
  fm.hidden=false;fm.innerHTML='<div class="ph"><h3>'+(ui.editEq==='new'?'Nuevo equipo':'Editar equipo')+'</h3></div><div class="fields"><label class="f">Nombre o código<input id="eN" required value="'+esc(e.nombre)+'" placeholder="Ej.: Perforadora JL-03"></label><label class="f">Tipo<select id="eT">'+opts(TIPOEQ,e.tipo)+'</select></label><label class="f">Frente asignado<select id="eF">'+frOpts(e.frente,'Sin frente fijo')+'</select></label>'+
   [['eHor','Horómetro hoy (h)',e.hor],['ePmH','Mantenimiento cada (h)',e.pmH],['ePmU','Horómetro del último mantenimiento (h)',e.pmU]].map(function(q){return '<label class="f">'+q[1]+'<input id="'+q[0]+'" type="text" inputmode="decimal" maxlength="9" placeholder="Opcional" value="'+(q[2]==null?'':String(q[2]).replace('.',','))+'"></label>'}).join('')+'</div>'+
   '<div class="row" style="margin-top:14px"><button class="btn" type="submit">Guardar equipo</button><button class="btn ghost" type="button" data-act="cancelEq">Cancelar</button>'+(ui.editEq!=='new'?(ui.confirm==='eq'?'<span class="confirm" style="margin-left:auto"><button class="btn danger sm" type="button" data-act="delEq">Sí, borrar</button><button class="btn ghost sm" type="button" data-act="noConfirm">No</button></span>':'<button class="btn ghost" type="button" data-act="askDelEq" style="margin-left:auto">Borrar</button>'):'')+'</div>'}

/* ================= MINA ================= */
function growTa(){document.querySelectorAll('textarea.grow').forEach(function(t){t.style.height='auto';t.style.height=(t.scrollHeight+2)+'px'})}
document.addEventListener('input',function(e){if(e.target&&e.target.classList&&e.target.classList.contains('grow')){e.target.style.height='auto';e.target.style.height=(e.target.scrollHeight+2)+'px'}});
function renderMina(full){setTimeout(growTa,0);
  var c=cfg(),dis=!(canAdmin||mode!=='db');
  [['mNombre',c.nombre],['mInicio',c.inicio],['mDens',c.dens]].forEach(function(p){var el=$('#'+p[0]);el.disabled=dis;if(document.activeElement!==el)el.value=p[1]});
  var ce=$('#mCiclo');if(ce){ce.disabled=dis;if(document.activeElement!==ce)ce.value=ciclo().join('\n')}
  var ht=habCfgTxt();[['mHabCod',ht.cod],['mHabTip',ht.tip],['mHabPlan',habCfg().planv]].forEach(function(p){var el=$('#'+p[0]);if(!el)return;el.disabled=dis;if(document.activeElement!==el)el.value=p[1]});$('#mHoras').value=String(c.turnoHoras);$('#mInt').value=String(c.intervalo);var mlb=$('#mLibres');if(mlb){mlb.value=libres().slice().sort().join(',');if(mlb.selectedIndex<0)mlb.value='';mlb.disabled=dis}$('#mHoras').disabled=dis;$('#mInt').disabled=dis;
  var cu=c.costos||{};COSTK.forEach(function(k){var el=$('#c'+k[0]);el.disabled=dis;if(document.activeElement!==el)el.value=num(cu[k[1]])>0?num(cu[k[1]]):''});
  $('#cfgNote').textContent=dis?(window.__mina?'Solo un administrador de la mina puede cambiar estos datos':'Solo un administrador puede cambiar estos datos'):'';
  var st={};arr('disparos').forEach(function(d){var o=st[d.frente]=st[d.frente]||{n:0,av:0,e:0};o.n++;o.av+=num(d.avance);if(conPerf(d)){o.e+=calc(d).eff;o.p=(o.p||0)+1}});
  $('#frTbl').innerHTML='<thead><tr><th>Frente</th><th>Tipo</th><th class="n">Sección m</th><th class="n">Disparos</th><th class="n">Avance m</th><th>Eficiencia</th><th>Roca</th><th>Estado</th><th class="w"></th></tr></thead><tbody>'+
   (arr('frentes').length?arr('frentes').sort(function(a,b){return a.nombre.localeCompare(b.nombre)}).map(function(f){var o=st[f.id],e=o&&o.p?o.e/o.p:0;return '<tr><td><b>'+esc(f.nombre)+'</b></td><td data-l="Tipo">'+esc(f.tipo)+'</td><td class="n" data-l="Sección m">'+f1(num(f.ancho))+' × '+f1(num(f.alto))+'</td><td class="n" data-l="Disparos">'+(o?o.n:0)+'</td><td class="n" data-l="Avance m">'+(o?f1(o.av):'0,0')+'</td><td data-l="Eficiencia">'+(o&&o.p?'<span class="pill '+effClass(e)+'">'+f0(e)+' %</span>':'<span class="mute">—</span>')+'</td><td data-l="Roca">'+(f.roca?'Clase '+esc(f.roca):'<span class="mute">—</span>')+(f.geo&&f.geo.res?'<br><small class="mute">Q '+f2(f.geo.res.q)+' · RMR '+f0(f.geo.res.rmr)+'</small>':'')+'</td><td data-l="Estado"><span class="pill '+(f.activo?'ok':'n')+'">'+(f.activo?'Activo':'Pausado')+'</span></td><td class="w">'+(canAdmin?'<button class="btn ghost sm" data-act="geoFr" data-id="'+esc(f.id)+'">Geomecánica</button> <button class="btn ghost sm" data-act="editFr" data-id="'+esc(f.id)+'">Editar</button>':'')+'</td></tr>'}).join(''):'<tr><td colspan="9" class="mute">Agrega tu primer frente para empezar.</td></tr>')+'</tbody>';
  if(full)frForm();if(window.__structiarTeam)window.__structiarTeam();
  $('#roleNote').textContent=mode==='db'?('Tu acceso: '+(canAdmin?'Administrador':canWrite?'Colaborador':'Lector')+'.'):'Ahora mismo los datos se guardan solo en este equipo. Abre la página con tu cuenta de Claude para compartirlos.';
  var b='<button class="btn sm" data-act="csvDisp">Disparos (CSV)</button><button class="btn sm" data-act="csvCtrl">Controles de turno (CSV)</button><button class="btn sm" data-act="csvPar">Paradas de equipos (CSV)</button><button class="btn ghost sm" data-act="copyBackup">Descargar respaldo</button>';
  if(mode!=='db'||canAdmin)b+='<button class="btn ghost sm" data-act="restore">Restaurar desde el texto</button>';
  if(cfg().demo&&(mode!=='db'||canAdmin))b+=ui.confirm==='demo'?'':'<button class="btn ghost sm" data-act="askClearDemo">Borrar datos de ejemplo</button>';
  else if(mode==='db'&&canAdmin&&!window.__mina&&!arr('frentes').length)b+='<button class="btn ghost sm" data-act="loadDemo">Cargar ejemplo</button>';
  $('#dataBtns').innerHTML=b;
}
/* ================= GEOMECÁNICA (módulo 4): una ficha por frente =================
   Q de Barton, RMR (medido o desde la Q), clase I–V que alimenta al resto de la app, claro máximo sin
   sostener y largo de perno (Barton), estándar de sostenimiento de la mina y N′ para tajos. */
var GEOF=[['rqd','RQD (%)',1],['jn','Jn · familias de juntas',0.5],['jr','Jr · rugosidad',0.5],['ja','Ja · alteración',0.25],['jw','Jw · agua',0.05],['srf','SRF · esfuerzos',0.5],['rmr','RMR medido (opcional)',1],['ucs','UCS (MPa)',5]];
function geoLeer(){var g={};GEOF.forEach(function(k){var v=$('#g_'+k[0]);if(v&&v.value!=='')g[k[0]]=num(v.value)});var p=$('#g_perm');g.perm=p?p.value:'perm';['A','B','C'].forEach(function(k){var v=$('#g_'+k);if(v&&v.value!=='')g[k]=num(v.value)});return g}
function geoRes(fr,g){if(!window.SVE||!SVE.GM)return null;return SVE.GM.evaluar(g,fr)}
function geoResHTML(fr,r){if(!r)return '<p class="note">Completa RQD, Jn, Jr y Ja (o el RMR medido) para calcular.</p>';var P=pro(),std=P.std[r.clase]||'';
  return '<div class="kpis" style="margin-top:12px"><div class="kpi a"><div class="l">Calidad de roca</div><div class="v">Clase '+r.clase+'</div><div class="s">'+r.claseNombre+' · RMR '+f0(r.rmr)+(r.rmrMedido!=null?' medido':' desde la Q')+'</div></div>'+
   '<div class="kpi"><div class="l">Q de Barton</div><div class="v">'+f2(r.q)+'</div><div class="s">equivale a RMR '+f0(r.rmrDeQ)+(r.difRmr!=null?' · diferencia '+f0(r.difRmr):'')+'</div></div>'+
   '<div class="kpi '+(r.necesitaSost?'warn':'ok')+'"><div class="l">Claro máximo sin sostener</div><div class="v">'+f1(r.spanMax)+'<small>m</small></div><div class="s">ancho del frente '+f1(num(fr.ancho))+' m · ESR '+f1(r.esr)+'</div></div>'+
   '<div class="kpi"><div class="l">Largo de perno</div><div class="v">'+f1(r.perno)+'<small>m</small></div><div class="s">L = 2 + 0,15 · ancho / ESR</div></div>'+(r.Np!=null?'<div class="kpi"><div class="l">N′ de estabilidad (tajo)</div><div class="v">'+f1(r.Np)+'</div><div class="s">Q′ '+f2(r.qp)+' · A · B · C</div></div>':'')+'</div>'+
   '<div class="banner '+(r.necesitaSost?'warn':'info')+'" style="margin-top:10px"><span><b>Sostenimiento:</b> '+(r.necesitaSost?'sistemático. ':'el frente es estable sin sostenimiento sistemático según Barton; aplica igual el estándar de la mina. ')+'Estándar de la mina para clase '+r.clase+': '+esc(std)+'.</span></div>'+
   (r.alertas.length?'<ul style="margin:8px 0 0;padding-left:18px">'+r.alertas.map(function(a){return '<li>'+esc(a)+'</li>'}).join('')+'</ul>':'')}
function geoForm(){var fm=$('#geoForm');if(!fm)return;var fr=ui.geoFr&&D.frentes[ui.geoFr];if(!fr){fm.hidden=true;fm.innerHTML='';return}
  var g=(fr.geo&&fr.geo.in)||{},tajo=fr.tipo==='Tajo',dis=!canWrite;
  function nf(k){return '<label class="f">'+k[1]+'<input type="number" min="0" step="'+k[2]+'" id="g_'+k[0]+'" value="'+esc(g[k[0]]!=null?g[k[0]]:'')+'"'+(dis?' disabled':'')+'></label>'}
  fm.hidden=false;fm.innerHTML='<div class="ph"><h3>Ficha geomecánica · '+esc(fr.nombre)+'</h3><small>una sola ficha por frente: la usan el diseño de voladura, el sostenimiento y la dilución</small></div>'+
   '<div class="fields">'+GEOF.map(nf).join('')+'<label class="f">Tipo de labor<select id="g_perm"'+(dis?' disabled':'')+'>'+opts([['perm','Permanente · galería, rampa, crucero (ESR 1,6)'],['temp','Temporal · tajo, subnivel (ESR 3,0)']],g.perm||(tajo?'temp':'perm'))+'</select></label>'+
   (tajo?['A','B','C'].map(function(k){return '<label class="f">Factor '+k+' (Mathews)<input type="number" min="0" step="0.05" id="g_'+k+'" value="'+esc(g[k]!=null?g[k]:'')+'"'+(dis?' disabled':'')+'></label>'}).join(''):'')+'</div>'+
   '<div id="geoRes">'+geoResHTML(fr,geoRes(fr,g))+'</div>'+
   '<p class="note">Q = (RQD/Jn)·(Jr/Ja)·(Jw/SRF), Barton et al. (1974). RMR = 9·ln Q + 44, Bieniawski (1976). Claro máximo sin sostener = 2·ESR·Q^0,4. Al guardar, la clase de roca del frente se actualiza en voladura, QAQC y el diseño avanzado.</p>'+
   '<div class="row" style="margin-top:10px">'+(dis?'':'<button class="btn" type="submit">Guardar ficha</button>')+'<button class="btn ghost" type="button" data-act="geoCancel">Cerrar</button></div>'}
document.addEventListener('input',function(e){if(!e.target||!e.target.id||e.target.id.indexOf('g_')!==0)return;var fr=ui.geoFr&&D.frentes[ui.geoFr];if(!fr)return;$('#geoRes').innerHTML=geoResHTML(fr,geoRes(fr,geoLeer()))});
document.addEventListener('change',function(e){if(e.target&&e.target.id==='g_perm'){var fr=ui.geoFr&&D.frentes[ui.geoFr];if(fr)$('#geoRes').innerHTML=geoResHTML(fr,geoRes(fr,geoLeer()))}});
function frForm(){var fm=$('#frForm');if(ui.editFr===null){fm.hidden=true;fm.innerHTML='';return}
  var f=ui.editFr==='new'?{nombre:'',tipo:'Galería',ancho:2,alto:2.2,activo:true}:D.frentes[ui.editFr];if(!f){ui.editFr=null;fm.hidden=true;return}
  fm.hidden=false;fm.innerHTML='<div class="fields"><label class="f full">Nombre del frente<input id="frN" required value="'+esc(f.nombre)+'" placeholder="Ej.: Galería 3 Veta Norte"></label><label class="f">Tipo<select id="frT">'+opts(TIPOFR,f.tipo)+'</select></label><label class="f">Ancho (m)<input type="number" id="frA" step="0.1" min="0" value="'+esc(f.ancho)+'"></label><label class="f">Alto (m)<input type="number" id="frH" step="0.1" min="0" value="'+esc(f.alto)+'"></label><label class="f">Estado<select id="frE"><option value="1"'+(f.activo?' selected':'')+'>Activo</option><option value="0"'+(!f.activo?' selected':'')+'>Pausado</option></select></label><label class="f">Prioridad<select id="frP">'+opts([['','Sin prioridad'],['1','1 · alta'],['2','2 · media'],['3','3 · baja']],f.prior?String(f.prior):'')+'</select></label><label class="f">Geología<input id="frG" maxlength="60" value="'+esc(f.geol||'')+'" placeholder="Ej.: mineral, estéril, zona 5"></label><label class="f">Densidad (t/m³)<input type="number" id="frD" step="0.01" min="0" max="8" value="'+esc(num(f.dens)>0?f.dens:'')+'" placeholder="la de la mina: '+cfg().dens+'"></label><label class="f full">Sostenimiento indicado<input id="frS" maxlength="80" value="'+esc(f.sost||'')+'" placeholder="Ej.: pernos 2,1 m + malla + shotcrete 2&quot;"></label></div>'+
   '<div class="row" style="margin-top:12px"><button class="btn" type="submit">Guardar frente</button><button class="btn ghost" type="button" data-act="cancelFr">Cancelar</button>'+(ui.editFr!=='new'?(ui.confirm==='fr'?'<span class="confirm" style="margin-left:auto"><button class="btn danger sm" type="button" data-act="delFr">Sí, borrar</button><button class="btn ghost sm" type="button" data-act="noConfirm">No</button></span>':'<button class="btn ghost" type="button" data-act="askDelFr" style="margin-left:auto">Borrar</button>'):'')+'</div>'}
function backupText(){var o={app:'structiar-mina',version:2,exportado:new Date().toISOString(),config:cfg(),pro:pro()};COLL.forEach(function(c){o[c]=arr(c)});return JSON.stringify(o)}
async function restore(txt){if(String(txt||'').length>5e6){toast('El respaldo es demasiado grande.');return}
  var o;try{o=JSON.parse(txt);if(!o||!Array.isArray(o.frentes))throw 0}catch(e){toast('Ese texto no es un respaldo de Structiar Mina. Copia el respaldo completo e inténtalo otra vez.');return}
  if(mode==='db'){var jobs=[];COLL.forEach(function(c){(o[c]||[]).forEach(function(x){x=x&&norm(c,x,x.id);if(x)jobs.push([c,x])})});putCfg(o.config||{});if(o.pro)putPro(o.pro);toast('Restaurando '+jobs.length+' registros…');
    for(var k=0;k<jobs.length;k+=6){await Promise.all(jobs.slice(k,k+6).map(function(j){var b=clean(j[1]);delete b.id;D[j[0]][j[1].id]=j[1];return db.doc(j[0]+'/'+j[1].id).set(b).catch(wErr)}));schedule()}}
  else{D.config=o.config||null;D.pro=o.pro||null;COLL.forEach(function(c){D[c]={};(o[c]||[]).forEach(function(x){x=x&&norm(c,x,x.id);if(x)D[c][x.id]=x})});saveLocal()}
  ui.tF=null;vDraft=null;schedule(true);toast('Respaldo restaurado: '+(o.frentes||[]).length+' frentes, '+(o.disparos||[]).length+' disparos');
}

/* ================= eventos ================= */
document.addEventListener('click',function(e){
  var b=e.target.closest('[data-act]');if(!b)return;var a=b.dataset.act,id=b.dataset.id;
  switch(a){
  case 'noConfirm':ui.confirm=null;ui.parFor=null;ui.horFor=null;schedule(true);return;
  case 'polIng':polIng();return;
  case 'polConteo':polConteo();return;
  case 'polDel':polDel(id);return;
  case 'vtab':ui.vTab=b.dataset.t;if(ui.view!=='voladura')location.hash='#voladura';else renderVol(true);return;
  case 'goQA':ui.vTab='qa';ui.qaId=null;if(ui.view==='voladura'){e.preventDefault();renderVol(true)}return;
  case 'roca':ui.disRoca=b.dataset.r;renderDis(true);return;
  case 'disOrig':ui.disOrig=!ui.disOrig;renderDis(false);return;
  case 'saveDis':disGuardar();return;
  case 'disSeq':ui.disSeq=!ui.disSeq;renderDis(false);return;
  case 'disHole':ui.disSel=+b.dataset.i;ui.disDraft={tipo:(ui.disDraft&&ui.disDraft.tipo)||'corto'};renderDis(false);var pz=document.querySelector('#disOut .panel:last-child');if(pz)pz.scrollIntoView({block:'nearest',behavior:'smooth'});return;
  case 'probT':probLeer();ui.disDraft.tipo=b.dataset.t;ui.disDraft.v='';renderDis(false);return;
  case 'probX':ui.disSel=null;ui.disDraft=null;renderDis(false);return;
  case 'probAdd':probLeer();var dq=ui.disDraft;if((dq.tipo==='corto'||dq.tipo==='desv')&&!(num(dq.v)>0)){toast(dq.tipo==='corto'?'Escribe el largo real':'Escribe la desviación');return}ui.disProb=(ui.disProb||[]).filter(function(x){return x.i!==ui.disSel});ui.disProb.push({i:ui.disSel,tipo:dq.tipo,v:dq.v,dir:dq.dir});ui.disSel=null;ui.disDraft=null;renderDis(false);return;
  case 'probReg':var aj=probAjustes();if(!aj){toast('Evalúa al menos un barreno con problema');return}if(!canWrite){toast('Tu acceso es de solo lectura');return}
    if(!vDraft||(vDraft.frente&&!D.frentes[vDraft.frente]))vDraft=vDefault();if($('#vFr'))readVol();vDraft.frente=aj.frente;vDraft.barra=aj.diseno.barra;vDraft.ajustes=aj;if(!num(vDraft.kg))vDraft.kg=String(aj.kgAj);
    ui.vTab='reg';$('#volForm').innerHTML='';renderVol(true);window.scrollTo(0,0);toast('Ajustes listos en el registro: completa el avance medido y guarda el disparo.');return;
  case 'volAjX':if(vDraft){readVol();vDraft.ajustes=null}$('#volForm').innerHTML='';renderVol(true);return;
  case 'probDel':(ui.disProb||[]).splice(+b.dataset.k,1);renderDis(false);return;
  case 'probCopy':copy(probTexto(engine(disFrente(),ui.disRoca,pro(),+ui.disBarra,ui.disLito)));return;if(fr.diseno&&fr.diseno.src==='pro'&&!confirm('Este frente usa el diseño avanzado como referencia del QAQC. ¿Reemplazarlo por este diseño rápido?'))return;var eg=engine(fr,ui.disRoca,Object.assign({},pro(),{barra:+ui.disBarra}));patch('frentes',fr.id,{roca:eg.cls,diseno:designSnap(eg)});toast('Diseño guardado para '+fr.nombre+': '+eg.N+' taladros'+(eg.limita?'. Ojo: el arranque no rompe toda la barra':''));return;
  case 'qaPick':var dd=D.disparos[id];if(!dd)return;ui.qaId=id;var q0=dd.qa||{};qaDraft={tal:q0.tal!=null?q0.tal:dd.tal,Lm:q0.Lm!=null?q0.Lm:dd.perf,fall:q0.fall!=null?q0.fall:0,anchoR:q0.anchoR||'',altoR:q0.altoR||'',par:q0.par||'',frag:q0.frag||'',obs:q0.obs||''};ui.vTab='qa';if(ui.view!=='voladura')location.hash='#voladura';else{renderVol(true);$('#qaForm').scrollIntoView({block:'start',behavior:'smooth'})}return;
  case 'qaClose':ui.qaId=null;qaDraft=null;renderVol(true);return;
  case 'qaChip':qaRead();qaDraft[b.dataset.k]=qaDraft[b.dataset.k]===b.dataset.v?'':b.dataset.v;b.parentNode.querySelectorAll('button').forEach(function(x){var on=x.dataset.v===qaDraft[b.dataset.k];x.classList.toggle('on',on);x.setAttribute('aria-pressed',on)});qaResRender();return;
  case 'qaAction':var dq=D.disparos[ui.qaId];if(!dq)return;qaRead();var rq2=qaEval(dq,qaDraft),tid2=uid();put('tareas',{id:tid2,titulo:'QAQC '+frName(dq.frente)+': '+rq2.fails.map(function(c){return c.l.toLowerCase()}).join(', '),frente:dq.frente,tipo:'Acción',col:'hacer',resp:'',fecha:nowShift().fecha,prio:'P1',bloq:'',origen:'No conformidad QAQC del disparo del '+fDate(dq.fecha)+' · '+rq2.fails.map(function(c){return QACT[c.k]}).join(' ')});toast('Acción creada en el tablero');return;
  case 'infPer':ui.infPer=b.dataset.v;renderInf();return;
  case 'pdfQA':pdfQA();return;
  case 'pdfTurno':pdfTurno();return;
  case 'pdfSemana':pdfSemana();return;
  case 'csvDisp':csvData('disparos');return;
  case 'csvCtrl':csvData('controles');return;
  case 'csvPar':csvData('paradas');return;
  case 'csvQA':csvQA();return;
  case 'copyQA':copy(qaSummaryText(infData()),null);return;
  case 'askClearDemo':if(window.__demoSinCuenta){location.href=location.pathname+'?alta=1';return}ui.confirm='demo';schedule(true);return;
  case 'doClearDemo':ui.confirm=null;clearDemo();return;
  case 'loadDemo':if(mode==='db')writeDemoDb();else{applyLocal(genDemo());saveLocal();schedule(true)}return;
  case 'newCard':ui.editCard='new';ui.confirm=null;renderCardForm();$('#cTit').focus();return;
  case 'editCard':ui.editCard=id;ui.cardBase=D.tareas[id]?clean(D.tareas[id]):null;ui.confirm=null;if(ui.view!=='plan')location.hash='#plan';else{renderCardForm();$('#cardForm').scrollIntoView({block:'start',behavior:'smooth'})}return;
  case 'cancelCard':ui.editCard=null;ui.confirm=null;renderCardForm();return;
  case 'askDelCard':ui.confirm='card';renderCardForm();return;
  case 'delCard':del('tareas',ui.editCard);ui.editCard=null;ui.confirm=null;renderCardForm();toast('Tarea borrada');return;
  case 'usarMeta':$('#pAv').value=id;savePlan();return;
  case 'resTarea':var rx=semRes().res.filter(function(x){return resId(x)===id})[0];if(!rx||D.tareas[id])return;var rt=resTxt(rx),ru=nowShift().fecha;put('tareas',{id:id,titulo:rt[0].slice(0,160),frente:rx.frente||null,tipo:rx.tipo==='mant'||rx.tipo==='parado'?'Mantenimiento':'Acción',col:'hacer',resp:'',fecha:rx.tipo==='mant'?(rx.vencido?ru:rx.sug):rx.fecha>ru?addDays(rx.fecha,-1):ru,prio:rx.niv==='bad'?'P1':'P2',bloq:'',origen:'Revisión de la semana: '+rt[1]});toast('Tarea creada. Asígnale un responsable.');return;
  case 'progSem':var rp=pmFr(D.frentes[id],nowShift().fecha.slice(0,7));progSemana(rp);return;
  case 'parBy':ui.parBy=b.dataset.v==='fr'?'fr':'causa';schedule(true);return;
  case 'geoFr':ui.geoFr=ui.geoFr===id?null:id;geoForm();if(ui.geoFr)$('#geoForm').scrollIntoView({block:'start',behavior:'smooth'});return;
  case 'geoCancel':ui.geoFr=null;geoForm();return;
  case 'mv':var x=D.tareas[id];if(!x)return;var ci=COLS.map(function(c){return c[0]}).indexOf(x.col)+(+b.dataset.d);if(ci>=0&&ci<4)moveCard(id,COLS[ci][0]);return;
  case 'copyPlan':var c=curT(),p=prevShift(c.f,c.i),pt=tGet(p.f,p.i),t=Object.assign({},tGet(c.f,c.i));t.plan=Object.assign({},pt.plan);put('turnos',t);toast('Meta copiada del turno anterior');return;
  case 'mkAction':var ct=D.controles[id];if(ct){var tid=mkAction(ct.fecha,ct.i,ct);patch('controles',id,{tareaId:tid});toast('Acción creada en el tablero')}return;
  case 'askDelCtrl':ui.confirm='ctrl'+id;schedule();return;
  case 'delCtrl':del('controles',id);ui.confirm=null;return;
  case 'copyCierre':copy($('#tResumen').value,$('#tResumen'));return;
  case 'askDelShot':ui.confirm='shot'+id;schedule();return;
  case 'delShot':del('disparos',id);ui.confirm=null;toast('Disparo borrado');return;
  case 'onbFr':onbFr();return;
  case 'onbMeta':onbMeta();return;
  case 'onbOff':try{localStorage.setItem(onbKey(),'1')}catch(e){}renderOnb();return;
  case 'newFrente':ui.editFr='new';ui.confirm=null;frForm();$('#frN').focus();return;
  case 'editFr':ui.editFr=id;ui.confirm=null;frForm();$('#frForm').scrollIntoView({block:'center',behavior:'smooth'});return;
  case 'cancelFr':ui.editFr=null;ui.confirm=null;frForm();return;
  case 'askDelFr':ui.confirm='fr';frForm();return;
  case 'delFr':var fid=ui.editFr;del('frentes',fid);arr('tareas').forEach(function(t2){if(t2.frente===fid)patch('tareas',t2.id,{frente:null})});ui.editFr=null;ui.confirm=null;vDraft=null;frForm();toast('Frente borrado. Sus disparos quedan en el historial.');return;
  case 'newEq':ui.editEq='new';ui.confirm=null;eqForm();$('#eN').focus();return;
  case 'editEq':ui.editEq=id;ui.confirm=null;eqForm();$('#eqForm').scrollIntoView({block:'start',behavior:'smooth'});return;
  case 'cancelEq':ui.editEq=null;ui.confirm=null;eqForm();return;
  case 'askDelEq':ui.confirm='eq';eqForm();return;
  case 'delEq':del('equipos',ui.editEq);ui.editEq=null;ui.confirm=null;eqForm();toast('Equipo borrado');return;
  case 'horAsk':ui.horFor=id;renderEq();var hi=$('#horVal');if(hi)hi.focus();return;
  case 'horOk':var hq=D.equipos[id],hn=gasNum($('#horVal').value.replace(/\s/g,''));if(!hq)return;if(hn==null){toast('Escribe la lectura del horómetro');return}var hl=FOCOS.lectura(hq,nowShift().fecha,hn);if(!hl){toast('La lectura es menor que la anterior ('+f0(num(hq.hor))+' h). Si cambiaste el horómetro, corrígelo en Editar.');return}ui.horFor=null;patch('equipos',id,hl);toast('Horómetro guardado');return;
  case 'focoAll':ui.focoAll=!ui.focoAll;renderFocos();return;
  case 'focoVer':ui.editCard=id;location.hash='#plan';schedule(true);return;
  case 'focoAcc':var fg=focos().filter(function(g){return g.k===id})[0];if(!fg||fg.acc)return;var fh=nowShift().fecha;
    put('tareas',{id:uid(),titulo:('Controlar riesgo: '+fg.sen.filter(function(x){return x.niv>=2}).map(function(x){return x.tipo.toLowerCase()}).join(', ')).slice(0,160),frente:id.slice(0,3)==='fr:'?id.slice(3):null,tipo:'Seguridad',col:'hacer',resp:'',fecha:fh,prio:fg.niv==='bad'?'P1':'P2',bloq:'',foco:id,origen:'Foco de riesgo · '+focoN(id)});toast('Acción creada en Plan. Asígnale un responsable.');return;
  case 'askStop':ui.parFor=id;schedule();return;
  case 'doStop':var cz=$('#parCausa').value,nw=new Date();arr('paradas').filter(function(p){return p.equipo===id&&!p.fin}).forEach(function(p){patch('paradas',p.id,{fin:nw.toISOString()})});put('paradas',{id:uid(),equipo:id,inicio:nw.toISOString(),fin:null,causa:cz,fecha:ymd(nw)});patch('equipos',id,{estado:'rep'});ui.parFor=null;toast('Parada reportada: '+cz);return;
  case 'eqUp':var eu=D.equipos[id],pmc=arr('paradas').some(function(p){return p.equipo===id&&!p.fin&&esProg(p)}),che={estado:'op'};if(pmc&&eu&&num(eu.pmH)>0&&eu.hor!=null){var em=FOCOS.mant(eu,nowShift().fecha);che.pmU=Math.round(em.est)}arr('paradas').filter(function(p){return p.equipo===id&&!p.fin}).forEach(function(p){patch('paradas',p.id,{fin:new Date().toISOString()})});patch('equipos',id,che);toast(che.pmU!=null?'Equipo operativo. El próximo mantenimiento cuenta desde '+f0(che.pmU)+' h':'Equipo operativo');return;
  case 'eqStd':var nw2=new Date();put('paradas',{id:uid(),equipo:id,inicio:nw2.toISOString(),fin:null,causa:'En espera',tipo:'espera',fecha:ymd(nw2)});patch('equipos',id,{estado:'std'});toast('Equipo en espera: el tiempo cuenta como utilización, no como falla');return;
  case 'copyBackup':var bt=backupText();saveFile('Respaldo-'+cfg().nombre.replace(/[^\w\-]+/g,'-').slice(0,40)+'-'+nowShift().fecha+'.json',bt).then(function(ok){if(!ok)copy(bt,$('#bkTxt'))});return;
  case 'restore':restore($('#bkTxt').value);return;
  }
});
document.addEventListener('submit',function(e){
  var f=e.target;e.preventDefault();
  if(f.id==='cf'){var o=ui.editCard==='new'?{id:uid(),origen:''}:Object.assign({},D.tareas[ui.editCard]);
    o.titulo=$('#cTit').value.trim();if(!o.titulo){$('#cTit').focus();return}
    o.frente=$('#cFr').value||null;o.tipo=$('#cTipo').value;o.col=$('#cCol').value;o.prio=$('#cPrio').value;o.resp=$('#cResp').value.trim();o.fecha=$('#cFecha').value;o.bloq=$('#cBloq').value.trim();
    put('tareas',o,ui.editCard==='new'?null:ui.cardBase);ui.editCard=null;ui.cardBase=null;ui.confirm=null;renderCardForm();toast('Tarea guardada');return}
  if(f.id==='ctrlForm'){var c=curT(),h=+$('#cH').value;
    var cid=('c'+c.f+'_'+c.i+'_'+h).replace(/[^A-Za-z0-9_-]/g,'');
    ctrlsOf(c.f,c.i).filter(function(x){return x.h===h&&x.id!==cid}).forEach(function(x){del('controles',x.id)});
    var ct={id:cid,fecha:c.f,i:+c.i,h:h,av:num($('#cAv').value),t:num($('#cT').value),dis:num($('#cDis').value),causa:$('#cCausa').value,min:num($('#cMin').value),nota:$('#cNota').value.trim(),frente:$('#cFrD')?$('#cFrD').value||null:null};
    var made=false;if(ct.causa&&$('#cMk').checked){ct.tareaId=mkAction(c.f,c.i,ct);made=true}
    put('controles',ct);if(!D.turnos[tk(c.f,c.i)])put('turnos',tGet(c.f,c.i));
    $('#ctrlForm').innerHTML='';schedule();toast('Control de las '+h+' h guardado'+(made?' y acción creada en el tablero':''));return}
  if(f.id==='volForm'){readVol();var d=vDraft;if(!d.frente){toast('Elige el frente');return}
    if(!num(d.perf)||!num(d.avance)){toast('Falta el largo perforado o el avance medido');$('#'+(!num(d.perf)?'vPerf':'vAv')).focus();return}
    var s={id:uid(),fecha:d.fecha,turno:+d.turno,frente:d.frente,barra:+d.barra,perf:num(d.perf),tal:num(d.tal),talc:num(d.talc),kg:num(d.kg),avance:num(d.avance),ancho:num(d.ancho),alto:num(d.alto),nota:d.nota.trim()},ajNo=false;
    if(d.ajustes&&d.ajustes.items&&d.ajustes.items.length){if(d.ajustes.frente===s.frente){s.ajustes=JSON.parse(JSON.stringify(d.ajustes));if(!s.ajustes.items.some(function(q){return q.cut}))s.ajustes.arranque=false}else ajNo=true}
    put('disparos',s);if(s.ajustes&&ui.disFr===s.frente){ui.disProb=[];ui.disSel=null}if(!D.turnos[tk(s.fecha,s.turno)])put('turnos',tGet(s.fecha,s.turno));
    var cc=calc(s),tk2=arr('tareas').filter(function(t){return t.frente===s.frente&&t.tipo==='Avance'&&t.col==='curso'})[0];
    vDraft=Object.assign({},d,{kg:'',avance:'',nota:'',ajustes:ajNo?d.ajustes:null});$('#volForm').innerHTML='';schedule();
    toast('Disparo guardado: '+f2(s.avance)+' m, '+f0(cc.eff)+' %. Suma al turno '+(sNames()[s.turno]||'')+'.'+(s.ajustes?' Con '+s.ajustes.items.length+' ajuste'+(s.ajustes.items.length>1?'s':'')+' de campo.':'')+(ajNo?' Los ajustes de campo son de otro frente: no se guardaron.':'')+(tk2?' Tarea en curso: '+tk2.titulo:''));return}
  if(f.id==='geoForm'){var frg=ui.geoFr&&D.frentes[ui.geoFr];if(!frg||!canWrite)return;var gi=geoLeer(),rg=geoRes(frg,gi);if(!rg){toast('Faltan datos: RQD, Jn, Jr y Ja, o el RMR medido');return}
    patch('frentes',frg.id,{geo:{in:gi,res:{q:+rg.q.toFixed(3),qp:rg.qp!=null?+rg.qp.toFixed(3):null,rmr:+rg.rmr.toFixed(1),clase:rg.clase,spanMax:+rg.spanMax.toFixed(2),perno:+rg.perno.toFixed(2),Np:rg.Np!=null?+rg.Np.toFixed(2):null,ucs:rg.ucs},fecha:nowShift().fecha},roca:rg.clase});
    ui.geoFr=null;geoForm();toast('Ficha guardada: clase '+rg.clase+' para '+frg.nombre);return}
  if(f.id==='frForm'){var nm=$('#frN').value.trim();if(!nm){$('#frN').focus();return}
    var fr=ui.editFr==='new'?{id:uid()}:Object.assign({},D.frentes[ui.editFr]);fr.nombre=nm;fr.tipo=$('#frT').value;fr.ancho=num($('#frA').value);fr.alto=num($('#frH').value);fr.activo=$('#frE').value==='1';fr.prior=num($('#frP').value)||null;fr.dens=Math.min(8,num($('#frD').value))||null;fr.geol=$('#frG').value.trim().slice(0,60);fr.sost=$('#frS').value.trim().slice(0,80);
    put('frentes',fr);ui.editFr=null;ui.confirm=null;vDraft=null;frForm();toast('Frente guardado');return}
  if(f.id==='qaF'){qaRead();var dq=D.disparos[ui.qaId];if(!dq)return;var fr0=D.frentes[dq.frente],q=Object.assign({},qaDraft,{tal:num(qaDraft.tal),Lm:num(qaDraft.Lm),fall:num(qaDraft.fall),anchoR:num(qaDraft.anchoR)||null,altoR:num(qaDraft.altoR)||null,dis:(dq.qa&&dq.qa.dis)||(fr0&&fr0.diseno)||null,por:me||null,tsq:Date.now()});
    if(dq.qa&&dq.qa.ia)q.ia=dq.qa.ia;
    var r=qaEval(dq,q);q.score=Math.round(r.score);q.ok=r.conforme;patch('disparos',dq.id,{qa:q});
    toast('Evaluación guardada: '+(r.conforme?(r.warns.length?'conforme con '+r.warns.length+' observaci'+(r.warns.length>1?'ones':'ón'):'conforme'):'no conforme · '+r.fails.length+' fuera de criterio'));ui.qaId=null;qaDraft=null;renderVol(true);return}
  if(f.id==='proForm'){putPro(ajLeer());ui.disBarra=null;toast('Ajustes guardados');return}
  if(f.id==='eqForm'){var en=$('#eN').value.trim();if(!en){$('#eN').focus();return}
    var eq=ui.editEq==='new'?{id:uid(),estado:'op'}:Object.assign({},D.equipos[ui.editEq]);eq.nombre=en;eq.tipo=$('#eT').value;eq.frente=$('#eF').value||null;
    var hv=gasNum($('#eHor').value.replace(/\s/g,'')),pv=gasNum($('#ePmH').value),uv=gasNum($('#ePmU').value),hy=nowShift().fecha;
    if(pv>0&&hv==null){toast('Escribe la lectura del horómetro para calcular el mantenimiento');$('#eHor').focus();return}
    if(uv!=null&&hv!=null&&uv>hv){toast('El último mantenimiento no puede pasar de la lectura de hoy');$('#ePmU').focus();return}
    if(hv==null){delete eq.hor;delete eq.horL}else if(eq.hor==null||hv!==num(eq.hor)){var lc=FOCOS.lectura(eq,hy,hv);Object.assign(eq,lc||{hor:hv,horL:[[hy,hv]]})}
    if(pv>0){eq.pmH=pv;eq.pmU=uv==null?hv:uv}else{delete eq.pmH;delete eq.pmU}
    put('equipos',eq);ui.editEq=null;ui.confirm=null;eqForm();toast('Equipo guardado');return}
});
var cfgTm={};function cfgLater(k,fn,ms){clearTimeout(cfgTm[k]);cfgTm[k]=setTimeout(fn,ms)}
document.addEventListener('input',function(e){var id=e.target.id;
  if(id==='pAv'||id==='pT'||id==='pDis'){savePlan();return}
  if(id==='tCierre'){var c=curT();var t=Object.assign({},tGet(c.f,c.i),{cierre:e.target.value});$('#tResumen').value=resumen(c.f,c.i).replace(/\n+Novedades:.*$/s,'')+(e.target.value?'\n\nNovedades: '+e.target.value:'');saveCierre();return}
  if(e.target.closest&&e.target.closest('#volForm')){readVol();renderVolRes();return}
  if(e.target.closest&&e.target.closest('#qaF')&&e.target.id!=='qFotos'){qaRead();qaResRender();return}
  if(/^c(Exp|Acc|Perf|Fijo)$/.test(id)){cfgLater(id,function(){var o=Object.assign({},cfg().costos||{});COSTK.forEach(function(k){var el=$('#c'+k[0]);if(el)o[k[1]]=Math.max(0,Math.round(num(el.value)*100)/100)});putCfg({costos:o})},600);return}
  if(id==='mHabCod'||id==='mHabTip'||id==='mHabPlan'){cfgLater(id,habCfgSave,900);return}
  if(id==='mCiclo'){var vc=e.target.value;cfgLater(id,function(){var l=vc.split('\n').map(function(x){return x.trim().slice(0,40)}).filter(Boolean).slice(0,20);putCfg({ciclo:l.length?l:CICLO_DEF})},800);return}
  if(id==='mNombre'||id==='mInicio'||id==='mDens'){var v=e.target.value;cfgLater(id,function(){var ch={};if(id==='mNombre')ch.nombre=v.trim()||'Mi mina';if(id==='mInicio')ch.inicio=Math.max(0,Math.min(23,Math.round(num(v))));if(id==='mDens')ch.dens=num(v)||2.7;putCfg(ch)},600)}
});
/* al volver a la app (desde Voladura Pro u otra app) se recargan los diseños: lo guardado en Pro se ve al instante */
function disRefrescar(){if(window.__mina&&ui.disenos&&ui.vTab==='dis')disCargar(true,true)}
document.addEventListener('visibilitychange',function(){if(!document.hidden)disRefrescar()});window.addEventListener('pageshow',function(ev){if(ev.persisted)disRefrescar()});
document.addEventListener('change',function(e){var pf=e.target.closest&&e.target.closest('#proForm');if(pf&&!e.target.disabled){if(locked()){lockToast();return}var eqc=e.target.id==='pEq';putPro(ajLeer());ui.disBarra=null;if(eqc)renderAj(true);else{var nt=pf.querySelector('.note');if(nt)nt.innerHTML=ajRangos(pro())+'El Diseño calcula burden, espaciamiento y carga con el motor de Per&Vol según la roca y este explosivo. Los cambios se guardan solos.'}toast('Ajuste guardado');return}});
document.addEventListener('change',function(e){var id=e.target.id;
  if(id==='fFrente'){ui.fFrente=e.target.value;renderPlan()}else if(id==='fTipo'){ui.fTipo=e.target.value;renderPlan()}else if(id==='fResp'){ui.fResp=e.target.value;renderPlan()}
  else if(id==='tFecha'){if(e.target.value){ui.tF=e.target.value;ui.confirm=null;$('#ctrlForm').innerHTML='';schedule()}}
  else if(id==='tIdx'){ui.tI=+e.target.value;ui.confirm=null;$('#ctrlForm').innerHTML='';schedule()}
  else if(id==='vFr'){readVol();var f=frente(vDraft.frente);if(f){vDraft.ancho=f.ancho;vDraft.alto=f.alto}volForm();renderVolRes()}
  else if(id==='vBarra'){readVol();vDraft.perf=(Math.round((vDraft.barra*0.3048-0.12)*20)/20).toFixed(2);volForm();renderVolRes()}
  else if(id==='vTurno'||id==='vFecha'){readVol()}
  else if(id==='vFiltro'){ui.vFiltro=e.target.value;renderVolTbl()}
  else if(id==='dFr'){ui.disFr=e.target.value;var fz=D.frentes[ui.disFr];ui.disRoca=(fz&&fz.roca)||'III';renderDis(true)}
  else if(id==='dBarra'){ui.disBarra=+e.target.value;renderDis(false)}
  else if(id==='dLito'){ui.disLito=e.target.value;renderDis(true)}
  else if(id==='infFr'){ui.infFr=e.target.value;renderInf()}
  else if(id==='mHoras'){var hh=+e.target.value;putCfg({turnoHoras:hh,intervalo:Math.min(cfg().intervalo,hh)});ui.tF=null;toast('Turnos de '+hh+' horas')}
  else if(id==='mInt'){putCfg({intervalo:+e.target.value})}
  else if(id==='mLibres'){var lv=e.target.value;putCfg({libres:lv?lv.split(',').map(Number):[]});toast(lv?'Metas y programa sin '+(lv==='0'?'domingos':'sábados ni domingos'):'Se trabaja todos los días')}
});
var dragId=null;
document.addEventListener('dragstart',function(e){var c=e.target.closest&&e.target.closest('#board .card');if(!c)return;dragId=c.dataset.id;c.classList.add('dragging');try{e.dataTransfer.setData('text/plain',dragId);e.dataTransfer.effectAllowed='move'}catch(x){}});
document.addEventListener('dragend',function(){dragId=null;document.querySelectorAll('.dragging,.col.over').forEach(function(x){x.classList.remove('dragging','over')})});
document.addEventListener('dragover',function(e){var col=e.target.closest&&e.target.closest('.col');if(!col||!dragId)return;e.preventDefault();document.querySelectorAll('.col.over').forEach(function(x){if(x!==col)x.classList.remove('over')});col.classList.add('over')});
document.addEventListener('drop',function(e){var col=e.target.closest&&e.target.closest('.col');if(!col||!dragId)return;e.preventDefault();var id=dragId;dragId=null;moveCard(id,col.dataset.col)});

/* ================= PIZARRA DE FRENTES ================= */
/* Estado de cada frente por turno: qué se hizo, en qué quedó y qué toca al siguiente turno.
   Reemplaza la pizarra escrita a mano y el reporte armado a mano en WhatsApp: el supervisor llena una ficha
   corta por frente, la pizarra del día se arma sola contra el plan de la semana y el texto para WhatsApp sale listo.
   Los pendientes son tareas del tablero (no se reescriben cada turno) y muestran su edad. */
var CICLO_DEF=['Perforar','Cargar','Disparar','Ventilar','Desatar','Rezagar','Sostener','Lanzar shotcrete','Servicios','Parado'];
function ciclo(){var c=cfg().ciclo;var l=Array.isArray(c)?c.map(function(x){return String(x==null?'':x).trim().slice(0,40)}).filter(Boolean).slice(0,20):[];return l.length?l:CICLO_DEF}
function esPar(a){return /^parad/i.test(String(a||''))}
function esDis(a){return /dispar|volad|volar/i.test(String(a||''))}
function nT(){return Math.max(1,Math.round(24/H()))}
function rid(f,i,fr){return f+'_'+i+'_'+fr}
function repOf(f,i,fr){return D.reportes[rid(f,i,fr)]||null}
function prevRep(f,i,fr){var p=prevShift(f,i);return repOf(p.f,p.i,fr)}
function cmpT(f,i){var n=nowShift();return f<n.fecha?-1:f>n.fecha?1:i<n.idx?-1:i>n.idx?1:0}
function pct(r){var p=num(r&&r.pct);return p>0&&p<100?Math.round(p):100}
function actTxt(r){return r?r.act+(pct(r)<100?' '+pct(r)+' %':''):''}
function pzFrentes(f){var used={};arr('reportes').forEach(function(r){if(r.fecha===f)used[r.frente]=1});
  return arr('frentes').filter(function(x){return x.activo||used[x.id]}).sort(function(a,b){return (num(a.prior)||9)-(num(b.prior)||9)||a.nombre.localeCompare(b.nombre)})}
function semana(f){var d=new Date(f+'T12:00:00'),w=(d.getDay()+6)%7,a=addDays(f,-w);return {a:a,b:addDays(a,6)}}
/* plan de la semana: tarjetas de Avance generadas desde Plan (plan.n disparos, plan.m metros); si no hay, la meta del mes prorrateada */
function pzSem(fr,f){var s=semana(f),o={pn:0,pm:0,rn:0,rm:0,hoyN:0,hoyT:[],conPlan:false};
  arr('tareas').forEach(function(t){if(t.frente!==fr.id||!t.plan||!t.fecha||t.fecha<s.a||t.fecha>s.b)return;o.conPlan=true;o.pn+=num(t.plan.n);o.pm+=num(t.plan.m);if(t.fecha===f)o.hoyN+=num(t.plan.n)});
  if(!o.conPlan){var mes=f.slice(0,7),meta=num((fr.metas||{})[mes]);if(meta>0){var dm=new Date(+mes.slice(0,4),+mes.slice(5,7),0).getDate();o.pm=Math.round(meta*7/dm*10)/10}}
  arr('disparos').forEach(function(d){if(d.frente!==fr.id||d.fecha<s.a||d.fecha>s.b)return;o.rn++;o.rm+=num(d.avance);if(d.fecha===f&&o.hoyT.indexOf(+d.turno)<0)o.hoyT.push(+d.turno)});
  for(var i=0;i<nT();i++){var r=repOf(f,i,fr.id);if(r&&esDis(r.act)&&pct(r)===100&&o.hoyT.indexOf(i)<0)o.hoyT.push(i)}
  o.hoyT.sort();return o}
function pendFr(frId){var now=Date.now();return arr('tareas').filter(function(t){return t.frente===frId&&t.col!=='hecho'&&t.tipo!=='Avance'}).map(function(t){return {id:t.id,titulo:t.titulo,bloq:t.bloq,dias:Math.max(0,Math.floor((now-(num(t.creado)||num(t.ts)||now))/864e5))}}).sort(function(a,b){return b.dias-a.dias})}
function sN(i){return sNames()[i]||String(i+1)}

/* ---------- fotos: se guardan solo en este teléfono (IndexedDB) y se adjuntan al compartir ---------- */
var PH={},PHU={};
function idb(){return new Promise(function(res,rej){try{var r=indexedDB.open('structiar-fotos',1);r.onupgradeneeded=function(){r.result.createObjectStore('f')};r.onsuccess=function(){res(r.result)};r.onerror=function(){rej(r.error)}}catch(e){rej(e)}})}
function phPut(k,b){PH[k]=b;if(PHU[k]){URL.revokeObjectURL(PHU[k]);delete PHU[k]}idb().then(function(d){d.transaction('f','readwrite').objectStore('f').put({b:b,ts:Date.now()},k)}).catch(function(){})}
function phDel(k){delete PH[k];if(PHU[k]){URL.revokeObjectURL(PHU[k]);delete PHU[k]}idb().then(function(d){d.transaction('f','readwrite').objectStore('f').delete(k)}).catch(function(){})}
function phUrl(k){if(!PH[k])return '';if(!PHU[k])PHU[k]=URL.createObjectURL(PH[k]);return PHU[k]}
var phLoaded=false;function phLoad(){if(phLoaded)return;phLoaded=true;idb().then(function(d){var st=d.transaction('f','readwrite').objectStore('f'),rq=st.openCursor();
  rq.onsuccess=function(){var c=rq.result;if(!c){schedule();return}if(!c.value||Date.now()-c.value.ts>5*864e5)c.delete();else PH[c.key]=c.value.b;c.continue()}}).catch(function(){})}
function shrinkImg(file){return new Promise(function(res,rej){var u=URL.createObjectURL(file),im=new Image();im.onload=function(){var s=Math.min(1,1280/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(function(b){b?res(b):rej(new Error('foto'))},'image/jpeg',0.72)};im.onerror=function(){URL.revokeObjectURL(u);rej(new Error('foto'))};im.src=u})}
function fotosDe(pref){return Object.keys(PH).filter(function(k){return k.indexOf(pref)===0}).map(function(k){var fr=D.frentes[k.slice(pref.length)];return new File([PH[k]],((fr?fr.nombre:'frente')+' '+k.slice(0,pref.length-1)).replace(/[^\wÁÉÍÓÚÑáéíóúñ .-]+/g,'_').slice(0,60)+'.jpg',{type:'image/jpeg'})})}

/* ---------- texto para WhatsApp ---------- */
/* parte único del turno: Turno (cierre) y Pizarra comparten el mismo texto; aquí va el bloque de frentes */
function frentesTxt(f,i){var F=pzFrentes(f),L=[],miss=[],par=[],seg=[],cum=0,pl=0;if(!F.length)return '';
  F.forEach(function(fr){var r=repOf(f,i,fr.id);if(!r){miss.push(fr.nombre);return}var p=prevRep(f,i,fr.id);if(p&&p.sig){pl++;if(p.sig===r.act)cum++}
    L.push('• *'+fr.nombre+'*: '+actTxt(r)+(r.ej?' · '+r.ej:'')+(r.queda?' · '+r.queda:'')+(r.sig?'\n   ↳ Sigue: '+r.sig:''));
    if(esPar(r.act))par.push('• '+fr.nombre+': '+(r.causa||'sin causa'));if(r.seg)seg.push('• '+fr.nombre+': '+r.seg)});
  var t='*Frentes* · reportados '+(F.length-miss.length)+' de '+F.length+(pl?' · plan del turno cumplido '+cum+'/'+pl:'');
  if(L.length)t+='\n\n'+L.join('\n');
  if(par.length)t+='\n\n*Parados*\n'+par.join('\n');
  if(seg.length)t+='\n\n*Seguridad*\n'+seg.join('\n');
  var P=[];F.forEach(function(fr){pendFr(fr.id).filter(function(x){return x.dias>=3}).forEach(function(x){P.push('• '+fr.nombre+': '+x.titulo+' ('+x.dias+' d)')})});
  if(P.length)t+='\n\n*Pendientes de 3 días o más*\n'+P.slice(0,15).join('\n');
  if(miss.length)t+='\n\n*Sin reporte:* '+miss.join(', ');
  return t}
function pzTxtTurno(f,i){return resumen(f,i)+'\n\n_Structiar Mina_'}
function pzTxtDia(f){var F=pzFrentes(f),tn=0,tp=0,tm=0,tpm=0,L=[];
  F.forEach(function(fr){var s=pzSem(fr,f);tn+=s.rn;tp+=s.pn;tm+=s.rm;tpm+=s.pm;var cs=[];
    for(var i=0;i<nT();i++){var r=repOf(f,i,fr.id);if(r)cs.push(sN(i)+': '+actTxt(r)+(esPar(r.act)&&r.causa?' ('+r.causa+')':''))}
    var last=null;for(var j=nT()-1;j>=0&&!last;j--)last=repOf(f,j,fr.id);
    L.push('• *'+fr.nombre+'*'+(num(fr.prior)?' (P'+num(fr.prior)+')':'')+' · vol. sem. '+s.rn+(s.pn?'/'+s.pn:'')+' · '+f1(s.rm)+(s.pm?'/'+f1(s.pm):'')+' m'+(s.hoyT.length?' · voló '+s.hoyT.map(sN).join(', '):'')+
      (cs.length?'\n   '+cs.join(' · '):'\n   sin reportes')+(last&&last.sig?'\n   ↳ Sigue: '+last.sig:''))});
  return '*Pizarra de frentes · '+fDate(f)+'*\n'+cfg().nombre+' · voladuras de la semana '+tn+(tp?'/'+tp:'')+' · '+f1(tm)+(tpm?'/'+f1(tpm):'')+' m\n\n'+L.join('\n')+'\n\n_Structiar Mina_'}
function pzShare(text,files){
  if(files&&files.length&&navigator.canShare){try{if(navigator.canShare({files:files,text:text})){navigator.share({files:files,text:text}).catch(function(){});return}}catch(e){}}
  if(navigator.share){navigator.share({text:text}).catch(function(){});return}
  var w=window.open('https://wa.me/?text='+encodeURIComponent(text),'_blank','noopener');if(!w)copy(text)}

/* ---------- vista ---------- */
var pzD=null;
function pzMode(){var m=ui.pzM==='p'?'p':'d',t=$('#pzMode');if(t)t.innerHTML=[['d','Desarrollo · frentes'],['p','Producción · habilitación']].map(function(x){return '<button type="button" role="tab" data-pzm="'+x[0]+'" aria-selected="'+(x[0]===m)+'"'+(x[0]===m?' class="on"':'')+'>'+x[1]+'</button>'}).join('');$('#pzDes').hidden=m!=='d';$('#pzPro').hidden=m!=='p';return m}
document.addEventListener('click',function(e){var b=e.target.closest('[data-pzm]');if(!b)return;ui.pzM=b.dataset.pzm;try{localStorage.setItem('structiar-pzm',ui.pzM)}catch(_){}pzD=null;habD=null;renderPz(true)});
function renderPz(full){if(ui.pzM==null){try{ui.pzM=localStorage.getItem('structiar-pzm')||'d'}catch(_){ui.pzM='d'}}if(pzMode()==='p'){renderHab(full);return}phLoad();var n=nowShift();if(!ui.pzF)ui.pzF=n.fecha;if(ui.pzI==null||ui.pzI>=nT())ui.pzI=n.idx;
  var f=ui.pzF,i=ui.pzI,F=pzFrentes(f),pref=f+'_'+i+'_',hechos=F.filter(function(fr){return repOf(f,i,fr.id)}).length,nf=Object.keys(PH).filter(function(k){return k.indexOf(pref)===0}).length,c=cmpT(f,i);
  var h='<div class="ph"><h3>Reporte del turno</h3><small>'+hechos+' de '+F.length+' frentes</small></div>'+
    '<div class="row w pzbar"><label class="f">Fecha<input type="date" id="pzF" value="'+esc(f)+'"></label><div class="chips" role="group" aria-label="Turno">'+
    sNames().slice(0,nT()).map(function(nm,k){return '<button type="button" data-pz="turno" data-i="'+k+'" aria-pressed="'+(k===i)+'"'+(k===i?' class="on"':'')+'>'+esc(nm)+'</button>'}).join('')+'</div>'+
    (f!==n.fecha||i!==n.idx?'<button type="button" class="btn ghost sm" data-pz="hoy">Turno actual</button>':'')+'</div>'+
    '<div class="gbar pzprog" role="img" aria-label="'+hechos+' de '+F.length+' frentes reportados"><i style="width:'+(F.length?hechos/F.length*100:0).toFixed(0)+'%;background:var(--'+(hechos===F.length&&F.length?'ok':'accent')+')"></i></div>';
  if(!F.length)h+='<div class="empty">Agrega tus frentes activos en <a href="#mina">Mina</a> para reportar su estado.</div>';
  else h+='<ul class="pzl">'+F.map(function(fr){var r=repOf(f,i,fr.id),p=prevRep(f,i,fr.id),k=rid(f,i,fr.id);
      var st=r?'<span class="pill '+(esPar(r.act)?'bad':pct(r)<100?'warn':'ok')+'">'+esc(actTxt(r))+'</span>':(c<=0?'<span class="pill '+(c<0?'bad':'n')+'">Falta</span>':'<span class="pill n">Por venir</span>');
      var sub=r?(r.sig?'Sigue: '+esc(r.sig):'')+(r.causa&&esPar(r.act)?(r.sig?' · ':'')+esc(r.causa):''):(p&&p.sig?'Planificado: '+esc(p.sig):'');
      var vl=visLast(f,i,fr.id);if(vl){if(!r){st=visPill(vl);sub='Visita '+esc(vl.hora)+' · '+esc(visQuien(vl))+(fCant(vl)?' · '+esc(fCant(vl)):'')+(vl.causa?' · '+esc(vl.causa):'')+(vl.sev?' · seguridad '+esc(vFind(VSEV,vl.sev,VSEV[2])[1].toLowerCase()):'')}else sub+=(sub?' · ':'')+'última visita '+esc(vl.hora)}
      return '<li><button type="button" class="pzrow" data-pz="edit" data-fr="'+esc(fr.id)+'"'+(c>0?' disabled':'')+'><span class="nm">'+esc(fr.nombre)+(PH[k]?' <svg class="ico-f" viewBox="0 0 24 24" role="img" aria-label="con foto"><title>Con foto</title><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>':'')+'<small>'+sub+'</small></span>'+st+'</button></li>'}).join('')+'</ul>';
  h+='<div class="row w" style="margin-top:12px"><button type="button" class="btn" data-pz="share" data-s="t"'+(hechos?'':' disabled')+'>Enviar parte del turno</button><button type="button" class="btn ghost" data-pz="copy" data-s="t"'+(hechos?'':' disabled')+'>Copiar texto</button>'+
    '<span class="note">'+(nf?nf+' foto'+(nf>1?'s':'')+' de este teléfono se adjuntan':'Las fotos que tomes aquí se adjuntan al mensaje')+'</span></div>';
  $('#pzRep').innerHTML=h;
  if(full||!pzD)pzForm();
  pzBoard(f)}
function pzBoard(f){var F=pzFrentes(f),T=nT(),tot={rn:0,pn:0,rm:0,pm:0},cum=0,pl=0,ns=0,fr7=Math.min(7,(new Date(f+'T12:00:00').getDay()+6)%7+1)/7;
  function rc(r,p){if(!p)return '';var x=r/(p*fr7);return x>=0.95?'okt':x>=0.75?'warnt':'badt'}
  var rows=F.map(function(fr){var s=pzSem(fr,f),P=pendFr(fr.id);['rn','pn','rm','pm'].forEach(function(k){tot[k]+=s[k]});
    var plan=[];for(var i=0;i<T;i++){var p=prevRep(f,i,fr.id);if(p&&esDis(p.sig))plan.push(i)}
    var cells='';for(var j=0;j<T;j++){var r=repOf(f,j,fr.id),pv=prevRep(f,j,fr.id),c=cmpT(f,j),cls='pzc',inner;
      if(r){var ok=pv&&pv.sig?pv.sig===r.act:null;if(ok!=null){pl++;if(ok)cum++}cls+=esPar(r.act)?' par':ok===false?' dif':'';
        inner='<b>'+esc(actTxt(r))+'</b>'+(esPar(r.act)&&r.causa?'<small class="bad">'+esc(r.causa)+'</small>':'')+(r.ej?'<small>'+esc(r.ej)+'</small>':'')+(r.sig?'<small class="nx">→ '+esc(r.sig)+'</small>':'')+(ok===false?'<small class="mute">plan: '+esc(pv.sig)+'</small>':'')}
      else if(c<=0&&visLast(f,j,fr.id)){var vj=visLast(f,j,fr.id);ns++;inner='<b>'+esc(vj.act||'Visita')+'</b><small>'+esc(vEst(vj.est)[1].toLowerCase())+(fCant(vj)?' · '+esc(fCant(vj)):'')+'</small>'+(vj.causa?'<small class="bad">'+esc(vj.causa)+'</small>':'')+'<small class="mute">visita '+esc(vj.hora)+'</small>'}
      else if(c<=0){ns++;cls+=' miss';inner=(pv&&pv.sig?'<small class="nx">plan: '+esc(pv.sig)+'</small>':'')+'<small class="bad">Sin reporte</small>'}
      else{cls+=' fut';inner=pv&&pv.sig?'<small class="nx">→ '+esc(pv.sig)+'</small>':''}
      cells+='<td class="tc" data-l="'+esc(sN(j))+'">'+(c<=0?'<button type="button" class="'+cls+'" data-pz="edit" data-fr="'+esc(fr.id)+'" data-i="'+j+'" aria-label="'+esc(fr.nombre+' · '+sLabel(j))+'">'+inner+'</button>':'<div class="'+cls+'">'+inner+'</div>')+'</td>'}
    return '<tr><th scope="row"><b>'+esc(fr.nombre)+'</b><small>'+esc(fr.tipo||'')+'</small></th>'+
      '<td class="n" data-l="Prioridad">'+(num(fr.prior)?'<span class="pill '+(num(fr.prior)===1?'bad':num(fr.prior)===2?'warn':'n')+'">'+num(fr.prior)+'</span>':'<span class="mute">—</span>')+'</td>'+
      '<td class="n" data-l="Vol. sem."><span class="'+rc(s.rn,s.pn)+'">'+s.rn+'</span>'+(s.pn?'<span class="mute">/'+s.pn+'</span>':'')+'</td>'+
      '<td class="n" data-l="Metros sem."><span class="'+rc(s.rm,s.pm)+'">'+f1(s.rm)+'</span>'+(s.pm?'<span class="mute">/'+f1(s.pm)+'</span>':'')+'</td>'+
      '<td data-l="Geomecánica">'+(fr.roca?'Clase '+esc(fr.roca):'<span class="mute">—</span>')+(fr.sost?'<small>'+esc(fr.sost)+'</small>':'')+'</td>'+
      '<td data-l="Geología">'+(fr.geol?esc(fr.geol):'<span class="mute">—</span>')+'</td>'+
      '<td class="n" data-l="Vol. día">'+(plan.length?plan.map(sN).join(' '):s.hoyN?s.hoyN+' plan':'<span class="mute">—</span>')+'</td>'+cells+
      '<td class="n tr2" data-l="Real">'+(s.hoyT.length?'<b class="okt">'+s.hoyT.map(sN).join(' ')+'</b>':'<span class="mute">—</span>')+'</td>'+
      '<td class="tr2" data-l="Pendientes">'+(P.length?'<a href="#plan" class="pend'+(P[0].dias>=3?' old':'')+'" title="'+esc(P.map(function(x){return x.titulo+' ('+x.dias+' d)'}).join(' · '))+'">'+P.length+(P[0].dias?' · '+P[0].dias+' d':'')+'</a>':'<span class="mute">—</span>')+'</td></tr>'});
  var head='<tr><th scope="col">Frente</th><th scope="col">Prior.</th><th scope="col" title="Voladuras de la semana: real / plan">Vol. sem.</th><th scope="col" title="Metros de la semana: real / plan">Metros sem.</th><th scope="col">Geomecánica</th><th scope="col">Geología</th><th scope="col" title="Turno en que se planificó volar hoy">Vol. día</th>'+
    sNames().slice(0,T).map(function(nm){return '<th scope="col">'+esc(nm)+'</th>'}).join('')+'<th scope="col" title="Turno en que se voló">Real</th><th scope="col" title="Pendientes abiertos del frente · días del más antiguo">Pend.</th></tr>';
  var foot=F.length?'<tr class="tot"><th scope="row">Total</th><td class="hm"></td><td class="n" data-l="Vol. sem."><b>'+tot.rn+'</b>'+(tot.pn?'<span class="mute">/'+tot.pn+'</span>':'')+'</td><td class="n" data-l="Metros sem."><b>'+f1(tot.rm)+'</b>'+(tot.pm?'<span class="mute">/'+f1(tot.pm)+'</span>':'')+'</td><td class="hm" colspan="'+(T+5)+'"></td></tr>':'';
  var s=semana(f),kp='<div class="row w pzk"><span class="pill n">Semana '+esc(fDate(s.a))+' – '+esc(fDate(s.b))+'</span>'+(pl?'<span class="pill '+(cum/pl>=0.85?'ok':cum/pl>=0.6?'warn':'bad')+'">Plan del turno cumplido '+cum+' de '+pl+'</span>':'')+(ns?'<span class="pill bad">'+ns+' sin reporte</span>':'')+'</div>';
  $('#pzBoard').innerHTML='<div class="ph"><h3>Pizarra del día</h3><small>'+esc(fDate(f))+'</small><span class="r row"><button type="button" class="btn ghost sm" data-pz="share" data-s="d"'+(F.length?'':' disabled')+'>Enviar pizarra</button><button type="button" class="btn ghost sm" data-pz="copy" data-s="d"'+(F.length?'':' disabled')+'>Copiar</button></span></div>'+kp+
    (F.length?'<div class="tbl pzt" style="--tcs:'+(T===3?2:3)+'"><table><thead>'+head+'</thead><tbody>'+rows.join('')+foot+'</tbody></table></div><p class="note" style="margin:8px 0 0">Toca una celda para reportar o corregir. Los números de la semana se comparan con lo esperado a la fecha. En ámbar, lo que se hizo distinto a lo que dejó planificado el turno anterior. El plan de la semana sale de Plan; lo real, de Voladura.</p>':'<div class="empty">Sin frentes activos.</div>')}

/* ---------- ficha del frente ---------- */
function pzOpen(frId,f,i){var r=repOf(f,i,frId),p=prevRep(f,i,frId),vl=r?null:visLast(f,i,frId);
  pzD={fr:frId,f:f,i:i,act:r?r.act:(vl&&vl.act)||(p&&p.sig)||'',pct:r?pct(r):vl&&vl.est==='curso'&&vl.und==='%'&&num(vl.cant)>0&&num(vl.cant)<100?Math.min(75,Math.max(25,Math.round(num(vl.cant)/25)*25)):100,sig:r?r.sig||'':'',causa:r?r.causa||'':(vl&&vl.causa)||'',ej:r?r.ej||'':(vl&&vl.obs)||'',queda:r?r.queda||'':'',seg:r?r.seg||'':(vl&&vl.sdesc)||'',nuevo:!r};pzForm();
  var fm=$('#pzForm');if(fm){fm.scrollIntoView({block:'start',behavior:'smooth'});var h=fm.querySelector('h3');if(h){h.setAttribute('tabindex','-1');h.focus({preventScroll:true})}}}
function pzChips(k,list,sel){return '<div class="chips" role="group" aria-label="'+(k==='act'?'Qué se hizo':k==='sig'?'Toca al siguiente turno':'Avance')+'">'+list.map(function(x){var v=Array.isArray(x)?x[0]:x,l=Array.isArray(x)?x[1]:x;return '<button type="button" data-pz="'+k+'" data-v="'+esc(v)+'" aria-pressed="'+(String(sel)===String(v))+'"'+(String(sel)===String(v)?' class="on"':'')+'>'+esc(l)+'</button>'}).join('')+'</div>'}
function pzForm(){var fm=$('#pzForm');if(!fm)return;if(!pzD){fm.hidden=true;fm.innerHTML='';return}
  var d=pzD,fr=D.frentes[d.fr];if(!fr){pzD=null;fm.hidden=true;return}var p=prevRep(d.f,d.i,d.fr),k=rid(d.f,d.i,d.fr),P=pendFr(d.fr),cy=ciclo();
  fm.hidden=false;fm.innerHTML='<div class="ph"><h3>'+esc(fr.nombre)+'</h3><small>'+esc(sLabel(d.i))+' · '+esc(fDate(d.f))+'</small></div>'+
   (p&&p.sig?'<p class="note pzplan">El turno anterior dejó planificado: <b>'+esc(p.sig)+'</b>'+(p.queda?' · '+esc(p.queda):'')+'</p>':'')+
   '<div class="pzq"><span class="lbl">¿Qué se hizo en el turno?</span>'+pzChips('act',cy,d.act)+'</div>'+
   '<div class="pzq"><span class="lbl">¿Cuánto avanzó esa actividad?</span>'+pzChips('pct',[['25','25 %'],['50','50 %'],['75','75 %'],['100','Terminada']],d.pct)+'</div>'+
   '<div class="pzq" id="pzCausaW"'+(esPar(d.act)?'':' hidden')+'><label class="f">Causa de la parada<select id="pzCausa">'+opts(CAUSAS,d.causa,'Elige la causa')+'</select></label></div>'+
   '<div class="fields" style="margin-top:12px"><label class="f full">Ejecutado<input id="pzEj" maxlength="160" value="'+esc(d.ej)+'" placeholder="Ej.: 2,4 m perforados, 26 taladros"></label>'+
   '<label class="f full">En qué quedó / observación<input id="pzQueda" maxlength="200" value="'+esc(d.queda)+'" placeholder="Ej.: queda con arranque perforado; falta agua"></label></div>'+
   '<div class="pzq"><span class="lbl">Toca al siguiente turno</span>'+pzChips('sig',cy,d.sig)+'</div>'+
   '<div class="fields" style="margin-top:12px"><label class="f full">Hallazgo de seguridad (opcional)<input id="pzSeg" maxlength="200" value="'+esc(d.seg)+'" placeholder="Ej.: roca suelta en la corona, se desató"></label></div>'+
   '<div class="row w pzfoto"><label class="btn ghost sm">'+(PH[k]?'Cambiar foto':'Tomar foto')+'<input type="file" accept="image/*" capture="environment" id="pzFoto" hidden></label>'+(PH[k]?'<img src="'+phUrl(k)+'" alt="Foto del frente">'+'<button type="button" class="btn ghost sm" data-pz="fotoDel">Quitar</button>':'')+'<span class="note">La foto queda en este teléfono y se adjunta al mensaje de WhatsApp.</span></div>'+
   '<div class="pzpend"><span class="lbl">Pendientes del frente</span>'+(P.length?'<ul>'+P.map(function(x){return '<li><span>'+esc(x.titulo)+' <small class="'+(x.dias>=3?'bad':'mute')+'">'+(x.dias?x.dias+' d':'hoy')+'</small>'+(x.bloq?' <small class="bad">bloqueado</small>':'')+'</span><button type="button" class="btn ghost sm" data-pz="pendOk" data-id="'+esc(x.id)+'">Hecho</button></li>'}).join('')+'</ul>':'<p class="note">Sin pendientes abiertos.</p>')+
   '<div class="row w"><input id="pzPend" maxlength="120" placeholder="Nuevo pendiente: Ej.: retirar barricada" aria-label="Nuevo pendiente"><button type="button" class="btn ghost sm" data-pz="pendAdd">Agregar</button></div></div>'+
   '<div class="row w" style="margin-top:14px"><button class="btn" type="submit">Guardar</button><button class="btn ghost" type="button" data-pz="saveNext">Guardar y siguiente</button><button class="btn ghost" type="button" data-pz="cancel">Cancelar</button>'+
   (!d.nuevo?(ui.confirm==='pz'?'<span class="confirm" style="margin-left:auto"><button class="btn danger sm" type="button" data-pz="del">Sí, borrar</button><button class="btn ghost sm" type="button" data-act="noConfirm">No</button></span>':'<button class="btn ghost" type="button" data-pz="askDel" style="margin-left:auto">Borrar</button>'):'')+'</div>'}
function pzRead(){if(!pzD)return;[['ej','pzEj'],['queda','pzQueda'],['seg','pzSeg'],['causa','pzCausa']].forEach(function(x){var el=$('#'+x[1]);if(el)pzD[x[0]]=el.value.trim()})}
function pzSave(next){pzRead();var d=pzD;if(!d)return false;if(!canWrite){toast('Tu acceso es de solo lectura.');return false}
  if(!d.act){toast('Elige qué se hizo en el turno');return false}
  if(esPar(d.act)&&!d.causa){toast('Indica la causa de la parada');var s=$('#pzCausa');if(s)s.focus();return false}
  var o={id:rid(d.f,d.i,d.fr),fecha:d.f,i:d.i,frente:d.fr,act:d.act,pct:esPar(d.act)?100:num(d.pct)||100,ej:d.ej,queda:d.queda,sig:d.sig,causa:esPar(d.act)?d.causa:'',seg:d.seg};
  if(PH[o.id])o.foto=1;put('reportes',o);
  var F=pzFrentes(d.f),nx=null;if(next){var ix=F.map(function(x){return x.id}).indexOf(d.fr);for(var j=1;j<=F.length&&!nx;j++){var c=F[(ix+j)%F.length];if(c.id!==d.fr&&!repOf(d.f,d.i,c.id))nx=c}}
  ui.confirm=null;if(nx){toast('Guardado. Sigue: '+nx.nombre);pzOpen(nx.id,d.f,d.i)}else{pzD=null;pzForm();toast(next?'Guardado. Todos los frentes del turno están reportados.':'Estado del frente guardado')}
  schedule();return true}
document.addEventListener('click',function(e){var b=e.target.closest('[data-pz]');if(!b||b.disabled)return;var a=b.dataset.pz;
  if(a==='turno'){ui.pzI=+b.dataset.i;pzD=null;habD=null;renderPz(true);return}
  if(a==='hoy'){var n=nowShift();ui.pzF=n.fecha;ui.pzI=n.idx;pzD=null;habD=null;renderPz(true);return}
  if(a==='edit'){if(!canWrite){toast('Tu acceso es de solo lectura.');return}ui.confirm=null;pzOpen(b.dataset.fr,ui.pzF,b.dataset.i!=null?+b.dataset.i:ui.pzI);return}
  if(a==='share'||a==='copy'){var f=ui.pzF,i=ui.pzI,t=b.dataset.s==='d'?pzTxtDia(f):pzTxtTurno(f,i);
    if(a==='copy'){copy(t);return}pzShare(t,b.dataset.s==='d'?fotosDe(f+'_'):fotosDe(f+'_'+i+'_'));return}
  if(!pzD)return;
  if(a==='act'||a==='sig'||a==='pct'){pzD[a]=pzD[a]===b.dataset.v&&a!=='pct'?'':b.dataset.v;b.parentNode.querySelectorAll('button').forEach(function(x){var on=x.dataset.v===String(pzD[a]);x.classList.toggle('on',on);x.setAttribute('aria-pressed',on)});
    if(a==='act'){var w=$('#pzCausaW');if(w)w.hidden=!esPar(pzD.act)}return}
  if(a==='cancel'){pzD=null;ui.confirm=null;pzForm();return}
  if(a==='saveNext'){pzSave(true);return}
  if(a==='askDel'){pzRead();ui.confirm='pz';pzForm();return}
  if(a==='del'){var k=rid(pzD.f,pzD.i,pzD.fr);del('reportes',k);phDel(k);pzD=null;ui.confirm=null;pzForm();toast('Reporte borrado');return}
  if(a==='fotoDel'){pzRead();phDel(rid(pzD.f,pzD.i,pzD.fr));pzForm();return}
  if(a==='pendOk'){pzRead();patch('tareas',b.dataset.id,{col:'hecho'});setTimeout(pzForm,0);toast('Pendiente cerrado');return}
  if(a==='pendAdd'){pzRead();var inp=$('#pzPend'),tt=inp?inp.value.trim():'';if(!tt){if(inp)inp.focus();return}
    put('tareas',{id:uid(),titulo:tt.slice(0,120),frente:pzD.fr,tipo:'Acción',col:'hacer',resp:'',prio:'P2',bloq:'',fecha:pzD.f,origen:'Pizarra de frentes · '+sLabel(pzD.i)});setTimeout(function(){pzForm();var x=$('#pzPend');if(x)x.focus()},0);return}});
document.addEventListener('submit',function(e){if(!e.target||e.target.id!=='pzForm')return;e.preventDefault();pzSave(false)});
document.addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target&&e.target.id==='pzPend'){e.preventDefault();var b=document.querySelector('[data-pz=pendAdd]');if(b)b.click()}});
document.addEventListener('change',function(e){var el=e.target;if(!el)return;
  if(el.id==='pzF'&&/^\d{4}-\d{2}-\d{2}$/.test(el.value)){ui.pzF=el.value;pzD=null;habD=null;renderPz(true);return}
  if(el.id==='pzFoto'&&el.files&&el.files[0]&&pzD){pzRead();var d=pzD;shrinkImg(el.files[0]).then(function(b){phPut(rid(d.f,d.i,d.fr),b);if(pzD===d)pzForm();schedule()},function(){toast('No se pudo leer la foto')})}});

/* ================= HABILITACIÓN DE PRODUCCIÓN ================= */
/* Matriz por unidad de producción (cámara, veta, barrenos largos, banco u otro tipo que defina la mina):
   cada unidad recorre su secuencia de pasos con acrónimos propios de la mina (R = rezaga, S = sostenimiento…).
   Cada paso queda OK, parcial, X (no habilitado) o NA, con nota. Un paso se puede repetir dentro del ciclo
   (p. ej. una rezaga adicional porque la roca es de mala calidad y cae). S/M = sin movimiento en el turno.
   El ciclo abierto vive en la unidad (colección no recortada por fecha); al cerrarlo se archiva en 'habil'. */
var HAB_COD=[['T','Topografía / marcado'],['P','Perforación'],['PBL','Perforación de barrenos largos'],['C','Carguío'],['V','Voladura'],['VE','Ventilación'],['D','Desatado'],['R','Rezaga'],['S','Sostenimiento'],['SH','Shotcrete'],['RL','Relleno'],['M','Muestreo']];
var HAB_TIP=[['Cámara',['T','P','C','V','VE','D','R','S']],['Veta (corte y relleno)',['P','C','V','VE','D','R','S','RL']],['Barrenos largos',['T','PBL','C','V','VE','R']],['Banco / rebaje',['P','C','V','VE','R']]];
var HAB_E={ok:['OK','Hecho'],p:['½','Parcial'],x:['X','No habilitado'],na:['NA','No aplica']};
var HAB_MOT=['Roca de mala calidad / caída','Sobretamaño o voladura deficiente','Derrame en la vía','Otro'];
var CODRE=/^[A-Za-z0-9ÑñÁÉÍÓÚáéíóú][A-Za-z0-9ÑñÁÉÍÓÚáéíóú\/+.]{0,5}$/,FRE=/^\d{4}-\d{2}-\d{2}$/;
function habCode(c){c=String(c==null?'':c).trim().toUpperCase();return CODRE.test(c)&&c!=='S/M'?c:''}
function habCfg(){var h=cfg().hab||{},cod=[],m={};
  (Array.isArray(h.cod)?h.cod:[]).forEach(function(x){if(!Array.isArray(x))return;var c=habCode(x[0]),n=String(x[1]==null?'':x[1]).trim().slice(0,40);if(c&&n&&!m[c]&&cod.length<30){m[c]=n;cod.push([c,n])}});
  if(!cod.length)HAB_COD.forEach(function(x){m[x[0]]=x[1];cod.push(x)});
  function sq(a){var o=[];(Array.isArray(a)?a:[]).forEach(function(c){c=habCode(c);if(c&&m[c]&&o.length<16)o.push(c)});return o}
  var tip=[];(Array.isArray(h.tip)?h.tip:[]).forEach(function(x){if(!Array.isArray(x))return;var n=String(x[0]==null?'':x[0]).trim().slice(0,40),s=sq(x[1]);if(n&&s.length&&tip.length<12&&!tip.some(function(t){return t[0]===n}))tip.push([n,s])});
  if(!tip.length)HAB_TIP.forEach(function(t){var s=sq(t[1]);if(s.length)tip.push([t[0],s])});
  if(!tip.length)tip.push(['Unidad',cod.slice(0,8).map(function(x){return x[0]})]);
  return {cod:cod,m:m,tip:tip,sq:sq,planv:String(h.planv==null?'':h.planv).slice(0,40)}}
function habN(c){return habCfg().m[c]||c}
function habEsVol(c){return c==='V'||esDis(habN(c))}
function habTipo(u){var H=habCfg();return H.tip.filter(function(t){return t[0]===u.tipo})[0]||null}
function habSeq(u){var H=habCfg(),own=H.sq(u.seqP);if(own.length)return own;var t=habTipo(u);return (t||H.tip[0])[1].slice()}
function habCur(u){var c=u.cur;if(c&&Array.isArray(c.seq)&&c.seq.length)return c;return {seq:habSeq(u),st:{},ex:[],ini:''}}
function habDone(e){return e==='ok'||e==='na'}
function habNext(c){for(var p=0;p<c.seq.length;p++){var s=c.st[p];if(!s||!habDone(s.e))return p}return -1}
function habComp(c){return habNext(c)<0&&c.ex.every(function(x){return habDone(x.e)})}
function habUnis(){return arr('unidades').filter(function(u){return u.activo!==false}).sort(function(a,b){return (num(a.prior)||9)-(num(b.prior)||9)||String(a.nombre).localeCompare(String(b.nombre))})}
function habMov(u,f,i){return (u.log||[]).filter(function(l){return l.f===f&&l.i===i})}
function habSM(u,f,i){var s=(u.sm||{})[f+'_'+i];return s&&!habMov(u,f,i).length?s:null}
/* saneo de lo que escriben otros miembros: solo códigos válidos, estados de una lista cerrada y textos cortos */
function fixUni(o){
  o.seqP=Array.isArray(o.seqP)?o.seqP.map(habCode).filter(Boolean).slice(0,16):[];
  function st(x){if(!x||typeof x!=='object')return null;var e=HAB_E[x.e]?x.e:null;if(!e)return null;return {e:e,nota:String(x.nota==null?'':x.nota).slice(0,200),f:FRE.test(x.f)?x.f:'',i:num(x.i)}}
  var c=o.cur;if(c&&typeof c==='object'&&!Array.isArray(c)){var seq=(Array.isArray(c.seq)?c.seq:[]).map(habCode).filter(Boolean).slice(0,16),S={};
    if(c.st&&typeof c.st==='object')Object.keys(c.st).forEach(function(k){if(/^\d{1,2}$/.test(k)&&+k<seq.length){var v=st(c.st[k]);if(v)S[k]=v}});
    var ex=(Array.isArray(c.ex)?c.ex:[]).slice(0,20).map(function(x){if(!x||typeof x!=='object')return null;var cc=habCode(x.c);if(!cc)return null;var v=st(x)||{e:'',nota:'',f:'',i:0};v.c=cc;v.tras=Math.max(0,Math.min(seq.length-1,Math.round(num(x.tras))));v.mot=String(x.mot==null?'':x.mot).slice(0,60);return v}).filter(Boolean);
    o.cur=seq.length?{seq:seq,st:S,ex:ex,ini:FRE.test(c.ini)?c.ini:''}:null}else o.cur=null;
  o.log=(Array.isArray(o.log)?o.log:[]).slice(-80).map(function(l){if(!l||typeof l!=='object')return null;var cc=habCode(l.c);return cc&&FRE.test(l.f)?{f:l.f,i:num(l.i),c:cc,e:HAB_E[l.e]?l.e:'',x:l.x?1:0}:null}).filter(Boolean);
  var sm={};if(o.sm&&typeof o.sm==='object')Object.keys(o.sm).slice(-40).forEach(function(k){if(/^\d{4}-\d{2}-\d{2}_\d$/.test(k)){var v=o.sm[k];sm[k]={c:String(v&&v.c||'').slice(0,60),nota:String(v&&v.nota||'').slice(0,200)}}});o.sm=sm}
function fixHabil(o){var u={cur:{seq:o.seq,st:o.st,ex:o.ex,ini:o.ini}};fixUni(u);var c=u.cur||{seq:[],st:{},ex:[],ini:''};o.seq=c.seq;o.st=c.st;o.ex=c.ex;o.ini=c.ini;o.k=num(o.k)}

var habD=null,habU=null;
function habChip(c,s,nx,attrs,extra){var e=s&&s.e||'';return '<button type="button" class="hc '+(e?'e-'+e:'')+(nx?' nx':'')+(extra?' xt':'')+'" '+attrs+' aria-label="'+esc(habN(c)+(extra?' adicional':'')+': '+(e?HAB_E[e][1]:'pendiente')+(s&&s.nota?' · '+s.nota:''))+'" title="'+esc(habN(c)+(s&&s.nota?' · '+s.nota:''))+'">'+(extra?'+':'')+esc(c)+(e&&e!=='ok'?'<i>'+HAB_E[e][0]+'</i>':'')+'</button>'}
function habRow(u,f,i){var c=habCur(u),nx=habNext(c),h='',fut=cmpT(f,i)>0;
  for(var p=0;p<c.seq.length;p++){h+=habChip(c.seq[p],c.st[p],p===nx&&!fut,'data-hb="step" data-u="'+esc(u.id)+'" data-p="'+p+'"'+(fut?' disabled':''));
    c.ex.forEach(function(x,j){if(x.tras===p)h+=habChip(x.c,x,false,'data-hb="step" data-u="'+esc(u.id)+'" data-x="'+j+'"'+(fut?' disabled':''),true)})}
  var mv=habMov(u,f,i),sm=habSM(u,f,i),past=cmpT(f,i)<0,N=num(u.N),n=num(u.n),comp=habComp(c),t=habTipo(u);
  var turno=mv.length?'<span class="hmv">'+mv.map(function(l){return esc(l.c)+(l.e&&l.e!=='ok'?' '+HAB_E[l.e][0]:'')}).join(' · ')+'</span>':sm?'<span class="pill bad" title="'+esc(sm.c+(sm.nota?' · '+sm.nota:''))+'">S/M · '+esc(sm.c)+'</span>':past?'<span class="pill warn">S/M sin registro</span>':fut?'':'<span class="mute">sin registro aún</span>';
  return '<li class="hrow'+(sm||(!mv.length&&past)?' sm':'')+'"><div class="hn"><b>'+esc(u.nombre)+'</b><small>'+esc((t?t[0]:u.tipo||'Unidad')+(u.zona?' · '+u.zona:''))+'</small>'+
    (N?'<span class="hvol" title="Voladuras del plan">Vol. '+n+'/'+N+'<span class="gbar"><i style="width:'+Math.min(100,n/N*100).toFixed(0)+'%"></i></span></span>':(n?'<span class="hvol">Vol. '+n+'</span>':''))+'</div>'+
    '<div class="hseq" role="group" aria-label="Secuencia de '+esc(u.nombre)+'">'+h+'</div>'+
    '<div class="hturno"><span class="lbl">'+esc(sN(i))+'</span>'+turno+(!fut&&canWrite?'<span class="row">'+(mv.length?'':'<button type="button" class="btn ghost sm" data-hb="sm" data-u="'+esc(u.id)+'">'+(sm?'Editar S/M':'S/M')+'</button>')+
      (comp?'<button type="button" class="btn sm" data-hb="cierra" data-u="'+esc(u.id)+'">Cerrar ciclo</button>':'')+'</span>':'')+'</div></li>'}
function renderHab(full){var n=nowShift();if(!ui.pzF)ui.pzF=n.fecha;if(ui.pzI==null||ui.pzI>=nT())ui.pzI=n.idx;var f=ui.pzF,i=ui.pzI,U=habUnis(),H=habCfg();
  var mov=U.filter(function(u){return habMov(u,f,i).length}).length,smN=U.filter(function(u){return habSM(u,f,i)}).length,sinR=U.length-mov-smN,
    usados={};U.forEach(function(u){habCur(u).seq.forEach(function(c){usados[c]=1})});
  var h='<div class="ph"><h3>Habilitación de producción</h3><small>'+esc(fDate(f))+(H.planv?' · plan '+esc(H.planv):'')+'</small></div>'+
    '<div class="row w pzbar"><label class="f">Fecha<input type="date" id="pzF" value="'+esc(f)+'"></label><div class="chips" role="group" aria-label="Turno">'+
    sNames().slice(0,nT()).map(function(nm,k){return '<button type="button" data-pz="turno" data-i="'+k+'" aria-pressed="'+(k===i)+'"'+(k===i?' class="on"':'')+'>'+esc(nm)+'</button>'}).join('')+'</div>'+
    (f!==n.fecha||i!==n.idx?'<button type="button" class="btn ghost sm" data-pz="hoy">Turno actual</button>':'')+'</div>';
  if(!U.length){h+='<p class="empty">Aún no hay unidades de producción. Agrega la primera abajo: elige el tipo (cámara, veta, barrenos largos o los que definas en <a href="#mina">Mina</a>) y su secuencia sale sola, con los acrónimos de tu mina.</p>'}
  else{h+='<div class="row w pzk"><span class="pill ok">'+mov+' con movimiento</span>'+(smN?'<span class="pill bad">'+smN+' S/M</span>':'')+(sinR?'<span class="pill '+(cmpT(f,i)<0?'warn':'')+'">'+sinR+' sin registro</span>':'')+'</div>'+
    '<ul class="hl">'+U.map(function(u){return habRow(u,f,i)}).join('')+'</ul>'+
    '<p class="hleg">'+Object.keys(usados).map(function(c){return '<span><b>'+esc(c)+'</b> '+esc(habN(c))+'</span>'}).join('')+'<span><b>S/M</b> Sin movimiento</span><span class="hc e-ok sm">OK</span><span class="hc e-p sm">½</span><span class="hc e-x sm">X</span><span class="hc e-na sm">NA</span><span class="hc nx sm">sigue</span></p>'+
    '<div class="row w" style="margin-top:12px"><button type="button" class="btn" data-hb="share">Enviar por WhatsApp</button><button type="button" class="btn ghost" data-hb="copy">Copiar texto</button></div>'}
  $('#habRep').innerHTML=h;if(full){habForm();habUniForm()}habUniList()}
/* ---------- edición de un paso ---------- */
function habOpen(uId,p,x){var u=D.unidades[uId];if(!u)return;var c=habCur(u),s=x!=null?c.ex[x]:c.st[p];if(x!=null&&!s)return;
  habD={u:uId,p:x!=null?s.tras:p,x:x,c:x!=null?s.c:c.seq[p],e:s&&s.e||'',nota:s&&s.nota||'',mot:x!=null?s.mot||'':'',rep:false,f:ui.pzF,i:ui.pzI};habForm();
  var fm=$('#habForm');if(fm){fm.scrollIntoView({block:'start',behavior:'smooth'});var hh=fm.querySelector('h3');if(hh){hh.setAttribute('tabindex','-1');hh.focus({preventScroll:true})}}}
function habChips(k,list,sel){return '<div class="chips" role="group">'+list.map(function(x){return '<button type="button" data-hb="'+k+'" data-v="'+esc(x[0])+'" aria-pressed="'+(sel===x[0])+'"'+(sel===x[0]?' class="on"':'')+'>'+esc(x[1])+'</button>'}).join('')+'</div>'}
function habForm(){var fm=$('#habForm');if(!fm)return;if(!habD){fm.hidden=true;fm.innerHTML='';return}var d=habD,u=D.unidades[d.u];if(!u){habD=null;fm.hidden=true;return}
  fm.hidden=false;
  if(d.sm){var s=(u.sm||{})[d.f+'_'+d.i]||{};fm.innerHTML='<div class="ph"><h3>'+esc(u.nombre)+' · S/M</h3><small>Sin movimiento · '+esc(sLabel(d.i))+' · '+esc(fDate(d.f))+'</small></div>'+
    '<div class="fields"><label class="f">Causa<select id="hbCausa">'+opts(CAUSAS,d.causa!=null?d.causa:s.c||'','Elige la causa')+'</select></label><label class="f full">Nota (opcional)<input id="hbNota" maxlength="200" value="'+esc(d.nota!=null?d.nota:s.nota||'')+'" placeholder="Ej.: esperando relleno del tajo vecino"></label></div>'+
    '<div class="row w" style="margin-top:14px"><button class="btn" type="submit">Guardar S/M</button><button class="btn ghost" type="button" data-hb="cancel">Cancelar</button>'+(s.c?'<button class="btn ghost" type="button" data-hb="smDel" style="margin-left:auto">Quitar S/M</button>':'')+'</div>';return}
  var c=habCur(u),tot=c.seq.length;
  fm.innerHTML='<div class="ph"><h3>'+esc(u.nombre)+' · '+esc(d.c)+' '+esc(habN(d.c))+(d.x!=null?' adicional':'')+'</h3><small>'+(d.x!=null?'repetición tras el paso '+(d.p+1):'paso '+(d.p+1)+' de '+tot)+' · '+esc(sLabel(d.i))+' · '+esc(fDate(d.f))+'</small></div>'+
    (d.x!=null&&d.mot?'<p class="note pzplan">Motivo de la repetición: <b>'+esc(d.mot)+'</b></p>':'')+
    '<div class="pzq"><span class="lbl">Estado</span>'+habChips('e',[['ok','OK · hecho'],['p','½ · parcial'],['x','X · no habilitado'],['na','NA · no aplica']],d.e)+'</div>'+
    '<div class="fields" style="margin-top:12px"><label class="f full">Nota<input id="hbNota" maxlength="200" value="'+esc(d.nota)+'" placeholder="'+(d.c==='R'?'Ej.: 60 % rezagado, queda material en la corona':'Ej.: falta aire en el nivel')+'"></label></div>'+
    (d.x==null?'<div class="pzq"><span class="lbl">¿Hay que repetir este paso? (p. ej. rezaga adicional porque la roca cae)</span>'+
      '<div class="row w"><select id="hbMot" aria-label="Motivo de la repetición">'+opts(HAB_MOT,d.mot,'Motivo')+'</select><button type="button" class="btn ghost sm" data-hb="rep">Agregar '+esc(d.c)+' adicional</button></div></div>':'')+
    '<div class="row w" style="margin-top:14px"><button class="btn" type="submit">Guardar</button><button class="btn ghost" type="button" data-hb="cancel">Cancelar</button>'+
    (d.e?'<button class="btn ghost" type="button" data-hb="clr">Dejar pendiente</button>':'')+(d.x!=null?'<button class="btn ghost" type="button" data-hb="exDel" style="margin-left:auto">Quitar repetición</button>':'')+'</div>'}
function habRead(){if(!habD)return;var n=$('#hbNota');if(n)habD.nota=n.value.trim();var m=$('#hbMot');if(m)habD.mot=m.value;var c=$('#hbCausa');if(c)habD.causa=c.value}
function habLog(u,f,i,c,e,x){var L=(u.log||[]).filter(function(l){return !(l.f===f&&l.i===i&&l.c===c&&!!l.x===!!x)});L.push({f:f,i:i,c:c,e:e,x:x?1:0});u.log=L.slice(-80);
  if(u.sm)delete u.sm[f+'_'+i]}
function habSave(clear){habRead();var d=habD;if(!d)return;if(!canWrite){toast('Tu acceso es de solo lectura.');return}var u0=D.unidades[d.u];if(!u0)return;
  var u=clean(u0);u.sm=u.sm||{};
  if(d.sm){if(!d.causa){toast('Elige la causa del S/M');var cs=$('#hbCausa');if(cs)cs.focus();return}u.sm[d.f+'_'+d.i]={c:d.causa,nota:d.nota};put('unidades',u);habD=null;habForm();toast('S/M guardado');schedule();return}
  var e=clear?'':d.e;if(!clear&&!e){toast('Elige el estado del paso');return}
  var c=habCur(u);c=clean(c);if(!c.ini)c.ini=d.f;var prev;
  var rec=e?{e:e,nota:d.nota,f:d.f,i:d.i}:null;
  if(d.x!=null){var x=c.ex[d.x];if(!x)return;prev=x.e;c.ex[d.x]=Object.assign({c:x.c,tras:x.tras,mot:x.mot},rec||{e:'',nota:'',f:'',i:0})}
  else{prev=c.st[d.p]&&c.st[d.p].e;if(rec)c.st[d.p]=rec;else delete c.st[d.p]}
  if(rec)habLog(u,d.f,d.i,d.c,e,d.x!=null);
  if(habEsVol(d.c)&&d.x==null){if(e==='ok'&&prev!=='ok')u.n=num(u.n)+1;else if(e!=='ok'&&prev==='ok')u.n=Math.max(0,num(u.n)-1)}
  u.cur=c;put('unidades',u);habD=null;habForm();
  toast(habComp(c)?'Ciclo completo: ciérralo para empezar el siguiente':'Guardado');schedule()}
function habRep(){habRead();var d=habD;if(!d||d.x!=null)return;if(!d.mot){toast('Elige el motivo de la repetición');var m=$('#hbMot');if(m)m.focus();return}
  var u=clean(D.unidades[d.u]),c=clean(habCur(u));if(!c.ini)c.ini=d.f;if(c.ex.length>=20){toast('Máximo 20 repeticiones por ciclo');return}
  c.ex.push({c:d.c,tras:d.p,mot:d.mot,e:'',nota:'',f:'',i:0});u.cur=c;put('unidades',u);var j=c.ex.length-1;habD=null;toast(d.c+' adicional agregada');setTimeout(function(){habOpen(d.u,null,j)},0);schedule()}
function habCierra(uId){var u=clean(D.unidades[uId]);if(!u)return;var c=habCur(u);if(!habComp(c)){toast('Aún hay pasos pendientes');return}var k=num(u.k)||1,f=ui.pzF;
  put('habil',{id:(u.id+'_'+k).slice(0,64),unidad:u.id,k:k,fecha:f,ini:c.ini||f,seq:c.seq,st:c.st,ex:c.ex});
  u.k=k+1;u.cur={seq:habSeq(u),st:{},ex:[],ini:''};put('unidades',u);
  toast(num(u.N)&&num(u.n)>=num(u.N)?u.nombre+' completó las '+num(u.N)+' voladuras del plan':'Ciclo '+k+' cerrado. Empieza el ciclo '+(k+1));schedule()}
/* ---------- texto para WhatsApp ---------- */
function habTxt(f,i){var U=habUnis(),L=[],sm=[],sin=[],rep=[],us={};
  U.forEach(function(u){var mv=habMov(u,f,i),c=habCur(u),nx=habNext(c),s=habSM(u,f,i),vol=num(u.N)?' · vol '+num(u.n)+'/'+num(u.N):'';
    mv.forEach(function(l){us[l.c]=1});if(nx>=0)us[c.seq[nx]]=1;
    if(mv.length)L.push('• '+u.nombre+vol+': '+mv.map(function(l){return (l.x?'+':'')+l.c+(l.e&&l.e!=='ok'?' '+HAB_E[l.e][0]:'')}).join(', ')+(nx>=0?' → sigue '+c.seq[nx]:habComp(c)?' → ciclo completo':''));
    else if(s)sm.push(u.nombre+' ('+s.c+(s.nota?': '+s.nota:'')+')');else sin.push(u.nombre);
    c.ex.forEach(function(x){if(x.f===f&&x.i===i)rep.push(u.nombre+': '+x.c+' adicional por '+String(x.mot||'').toLowerCase())});
    Object.keys(c.st).forEach(function(p){var z=c.st[p];if(z.e==='x'&&z.nota)rep.push(u.nombre+': '+c.seq[p]+' X · '+z.nota)})});
  var t='*Producción · '+sLabel(i)+' · '+fDate(f)+'*'+(habCfg().planv?' · plan '+habCfg().planv:'')+'\n'+(L.join('\n')||'Sin movimiento registrado.');
  if(sm.length)t+='\n\n*S/M:* '+sm.join('; ');if(sin.length)t+='\n*Sin registro:* '+sin.join(', ');if(rep.length)t+='\n\n*Novedades:*\n'+rep.map(function(x){return '• '+x}).join('\n');
  var k=Object.keys(us);if(k.length)t+='\n\n_'+k.map(function(c){return c+' = '+habN(c)}).join(', ')+', S/M = sin movimiento_';return t}
/* ---------- unidades de producción ---------- */
function habUniList(){var box=$('#habUni');if(!box)return;var all=arr('unidades').sort(function(a,b){return (a.activo===false)-(b.activo===false)||String(a.nombre).localeCompare(String(b.nombre))});
  box.innerHTML='<div class="ph"><h3>Unidades de producción</h3><small>cámaras, vetas, barrenos largos o el tipo que uses</small><span class="r">'+(canWrite?'<button type="button" class="btn sm" data-hb="uNew">Agregar unidad</button>':'')+'</span></div>'+
    (all.length?'<ul class="pzl">'+all.map(function(u){var c=habCur(u),t=habTipo(u);return '<li><button type="button" class="pzrow" data-hb="uEdit" data-u="'+esc(u.id)+'"'+(canWrite?'':' disabled')+'><span class="nm">'+esc(u.nombre)+(u.activo===false?' <span class="pill">inactiva</span>':'')+'<small>'+esc((t?t[0]:u.tipo||'')+' · '+c.seq.join(' → '))+(u.seqP&&u.seqP.length?' (propia)':'')+'</small></span><span class="mute" style="font-size:12.5px;white-space:nowrap">ciclo '+(num(u.k)||1)+'</span></button></li>'}).join('')+'</ul>':'<p class="note">Sin unidades.</p>')}
function habSeqEd(seq){var H=habCfg();return '<div class="hsed" id="hbSeq">'+seq.map(function(c,j){return '<span class="hsc" draggable="true" data-j="'+j+'"><b>'+esc(c)+'</b><small>'+esc(habN(c))+'</small><button type="button" data-hb="sL" data-j="'+j+'" aria-label="Mover '+esc(habN(c))+' antes"'+(j?'':' disabled')+'>◀</button><button type="button" data-hb="sR" data-j="'+j+'" aria-label="Mover '+esc(habN(c))+' después"'+(j<seq.length-1?'':' disabled')+'>▶</button><button type="button" data-hb="sX" data-j="'+j+'" aria-label="Quitar '+esc(habN(c))+'">✕</button></span>'}).join('')+
  '<select id="hbAdd" aria-label="Agregar paso"><option value="">+ paso</option>'+H.cod.map(function(x){return '<option value="'+esc(x[0])+'">'+esc(x[0]+' · '+x[1])+'</option>'}).join('')+'</select></div>'}
function habUniForm(){var fm=$('#habUForm');if(!fm)return;if(!habU){fm.hidden=true;fm.innerHTML='';return}var d=habU,H=habCfg(),nuevo=!D.unidades[d.id];
  fm.hidden=false;fm.innerHTML='<div class="ph"><h3>'+(nuevo?'Nueva unidad de producción':esc(d.nombre))+'</h3></div><div class="fields">'+
    '<label class="f">Nombre<input id="huN" maxlength="60" value="'+esc(d.nombre||'')+'" placeholder="Ej.: Cámara 3 Nv 2" required></label>'+
    '<label class="f">Tipo<select id="huT">'+opts(H.tip.map(function(t){return t[0]}),d.tipo)+'</select></label>'+
    '<label class="f">Zona / nivel<input id="huZ" maxlength="40" value="'+esc(d.zona||'')+'" placeholder="Ej.: Nivel 2, bloque norte"></label>'+
    '<label class="f">Voladuras del plan<input type="number" id="huV" min="0" step="1" value="'+(num(d.N)||'')+'" placeholder="Ej.: 12"></label>'+
    '<label class="f">Prioridad<select id="huP">'+opts([['1','1 · alta'],['2','2 · media'],['3','3 · baja']],String(num(d.prior)||2))+'</select></label>'+
    '<label class="f"><span>Estado</span><select id="huA">'+opts([['1','Activa'],['0','Inactiva']],d.activo===false?'0':'1')+'</select></label></div>'+
    '<div class="pzq"><span class="lbl">Secuencia de esta unidad'+(d.own?'':' (la del tipo; cámbiala si esta unidad trabaja distinto)')+'</span>'+habSeqEd(d.seq)+
    (d.own?'<button type="button" class="btn ghost sm" data-hb="sTipo" style="margin-top:8px">Volver a la secuencia del tipo</button>':'')+'</div>'+
    '<div class="row w" style="margin-top:14px"><button class="btn" type="submit">Guardar</button><button class="btn ghost" type="button" data-hb="uCancel">Cancelar</button>'+
    (!nuevo?(ui.confirm==='hu'?'<span class="confirm" style="margin-left:auto"><button class="btn danger sm" type="button" data-hb="uDel">Sí, borrar</button><button class="btn ghost sm" type="button" data-act="noConfirm">No</button></span>':'<button class="btn ghost" type="button" data-hb="uAskDel" style="margin-left:auto">Borrar</button>'):'')+'</div>'}
function habURead(){if(!habU)return;var g=function(id){var e=$('#'+id);return e?e.value:''};habU.nombre=g('huN').trim().slice(0,60);var t=g('huT');if(t&&t!==habU.tipo){habU.tipo=t;if(!habU.own){var tt=habCfg().tip.filter(function(x){return x[0]===t})[0];if(tt)habU.seq=tt[1].slice()}}
  habU.zona=g('huZ').trim().slice(0,40);habU.N=Math.max(0,Math.round(num(g('huV'))));habU.prior=num(g('huP'))||2;habU.activo=g('huA')!=='0'}
function habUOpen(id){var u=id?D.unidades[id]:null,H=habCfg();habU=u?{id:u.id,nombre:u.nombre,tipo:habTipo(u)?u.tipo:H.tip[0][0],zona:u.zona,N:u.N,prior:u.prior,activo:u.activo,seq:habSeq(u),own:!!(u.seqP&&u.seqP.length)}:{id:uid(),nombre:'',tipo:H.tip[0][0],zona:'',N:0,prior:2,activo:true,seq:H.tip[0][1].slice(),own:false};
  ui.confirm=null;habUniForm();var fm=$('#habUForm');if(fm){fm.scrollIntoView({block:'start',behavior:'smooth'});var n=$('#huN');if(n)n.focus({preventScroll:true})}}
function habUSave(){habURead();var d=habU;if(!d)return;if(!canWrite){toast('Tu acceso es de solo lectura.');return}if(!d.nombre){toast('Ponle nombre a la unidad');var n=$('#huN');if(n)n.focus();return}if(!d.seq.length){toast('La secuencia necesita al menos un paso');return}
  var u=D.unidades[d.id]?clean(D.unidades[d.id]):{id:d.id,k:1,n:0,log:[],sm:{}},tip=habCfg().tip.filter(function(x){return x[0]===d.tipo})[0];
  Object.assign(u,{nombre:d.nombre,tipo:d.tipo,zona:d.zona,N:d.N,prior:d.prior,activo:d.activo,seqP:d.own&&!(tip&&tip[1].join()===d.seq.join())?d.seq.slice():[]});
  var c=habCur(u),msg='Unidad guardada';if(!c.seq||c.seq.join()!==habSeq(u).join()){if(!Object.keys(c.st||{}).length&&!(c.ex||[]).length)u.cur={seq:habSeq(u),st:{},ex:[],ini:''};else msg='Guardada. La nueva secuencia rige desde el próximo ciclo'}
  put('unidades',u);habU=null;ui.confirm=null;habUniForm();toast(msg);schedule()}
function habSeqMv(a,b){if(!habU)return;habURead();var s=habU.seq;if(b<0||b>=s.length||a===b)return;var x=s.splice(a,1)[0];s.splice(b,0,x);habU.own=true;habUniForm()}
document.addEventListener('click',function(e){var b=e.target.closest('[data-hb]');if(!b||b.disabled)return;var a=b.dataset.hb;
  if(a==='step'){if(!canWrite){toast('Tu acceso es de solo lectura.');return}habOpen(b.dataset.u,b.dataset.p!=null?+b.dataset.p:null,b.dataset.x!=null?+b.dataset.x:null);return}
  if(a==='sm'){if(!canWrite)return;habD={u:b.dataset.u,sm:1,f:ui.pzF,i:ui.pzI,causa:null,nota:null};habForm();var fm=$('#habForm');if(fm)fm.scrollIntoView({block:'start',behavior:'smooth'});return}
  if(a==='cierra'){habCierra(b.dataset.u);return}
  if(a==='share'||a==='copy'){var t=habTxt(ui.pzF,ui.pzI);if(a==='copy')copy(t);else pzShare(t,[]);return}
  if(a==='uNew'){habUOpen(null);return}
  if(a==='uEdit'){habUOpen(b.dataset.u);return}
  if(a==='uCancel'){habU=null;ui.confirm=null;habUniForm();return}
  if(a==='uAskDel'){habURead();ui.confirm='hu';habUniForm();return}
  if(a==='uDel'){del('unidades',habU.id);habU=null;ui.confirm=null;habUniForm();toast('Unidad borrada');return}
  if(a==='sL'||a==='sR'){var j=+b.dataset.j;habSeqMv(j,a==='sL'?j-1:j+1);var q=document.querySelector('#hbSeq [data-hb="'+a+'"][data-j="'+(a==='sL'?j-1:j+1)+'"]');if(q&&!q.disabled)q.focus();return}
  if(a==='sX'){habURead();if(habU.seq.length<2){toast('La secuencia necesita al menos un paso');return}habU.seq.splice(+b.dataset.j,1);habU.own=true;habUniForm();return}
  if(a==='sTipo'){habURead();var tt=habCfg().tip.filter(function(x){return x[0]===habU.tipo})[0];if(tt)habU.seq=tt[1].slice();habU.own=false;habUniForm();return}
  if(!habD)return;
  if(a==='e'){habD.e=b.dataset.v;b.parentNode.querySelectorAll('button').forEach(function(x){var on=x.dataset.v===habD.e;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on)});return}
  if(a==='cancel'){habD=null;habForm();return}
  if(a==='clr'){habSave(true);return}
  if(a==='rep'){habRep();return}
  if(a==='smDel'){var u=clean(D.unidades[habD.u]);if(u.sm)delete u.sm[habD.f+'_'+habD.i];put('unidades',u);habD=null;habForm();toast('S/M quitado');return}
  if(a==='exDel'){var u2=clean(D.unidades[habD.u]),c2=clean(habCur(u2));c2.ex.splice(habD.x,1);u2.cur=c2;put('unidades',u2);habD=null;habForm();toast('Repetición quitada');return}});
document.addEventListener('submit',function(e){if(!e.target)return;if(e.target.id==='habForm'){e.preventDefault();habSave(false)}else if(e.target.id==='habUForm'){e.preventDefault();habUSave()}});
document.addEventListener('change',function(e){var el=e.target;if(!el)return;if(el.id==='hbAdd'&&el.value&&habU){habURead();if(habU.seq.length>=16){toast('Máximo 16 pasos');return}habU.seq.push(el.value);habU.own=true;habUniForm();var s=$('#hbAdd');if(s)s.focus();return}
  if(el.id==='huT'&&habU){habURead();habUniForm()}});
/* arrastrar para reordenar (escritorio); en el teléfono se usan ◀ ▶ */
var habDrag=null;
document.addEventListener('dragstart',function(e){var s=e.target.closest&&e.target.closest('.hsc');if(!s)return;habDrag=+s.dataset.j;try{e.dataTransfer.setData('text/plain',String(habDrag));e.dataTransfer.effectAllowed='move'}catch(_){}});
document.addEventListener('dragover',function(e){if(habDrag!=null&&e.target.closest&&e.target.closest('.hsc'))e.preventDefault()});
document.addEventListener('drop',function(e){var s=e.target.closest&&e.target.closest('.hsc');if(habDrag==null||!s)return;e.preventDefault();var to=+s.dataset.j,fr=habDrag;habDrag=null;habSeqMv(fr,to)});
document.addEventListener('dragend',function(){habDrag=null});
/* configuración (Mina): acrónimos y tipos de unidad en texto, una línea por elemento */
function habCfgSave(){var a=$('#mHabCod'),b=$('#mHabTip'),c=$('#mHabPlan'),m=$('#mHabMsg');if(!a||!b)return;var r=habParse(a.value,b.value),msg=[];
  if(r.bad.length)msg.push('No entendí: '+r.bad.slice(0,3).join(' · '));if(r.faltan.length)msg.push('Códigos sin definir en los acrónimos: '+r.faltan.join(', '));
  if(m){m.textContent=msg.join('. ');m.className=msg.length?'bad':'mute'}
  if(!r.cod.length){if(m){m.textContent='Define al menos un acrónimo';m.className='bad'}return}
  putCfg({hab:{cod:r.cod,tip:r.tip,planv:c?c.value.trim().slice(0,40):''}})}
function habCfgTxt(){var H=habCfg();return {cod:H.cod.map(function(x){return x[0]+' = '+x[1]}).join('\n'),tip:H.tip.map(function(t){return t[0]+': '+t[1].join(', ')}).join('\n')}}
function habParse(codTxt,tipTxt){var cod=[],seen={},bad=[];
  String(codTxt||'').split('\n').forEach(function(l){l=l.trim();if(!l)return;var m=l.match(/^([^=:]+?)\s*[=:]\s*(.+)$/);var c=m&&habCode(m[1]);if(!c){bad.push(l.slice(0,20));return}if(!seen[c]){seen[c]=1;cod.push([c,m[2].trim().slice(0,40)])}});
  var tip=[],faltan={};String(tipTxt||'').split('\n').forEach(function(l){l=l.trim();if(!l)return;var ix=l.indexOf(':');if(ix<1){bad.push(l.slice(0,20));return}
    var s=l.slice(ix+1).split(/[,;\s→>-]+/).map(habCode).filter(function(c){if(!c)return false;if(!seen[c]){faltan[c]=1;return false}return true});if(s.length)tip.push([l.slice(0,ix).trim().slice(0,40),s.slice(0,16)])});
  return {cod:cod.slice(0,30),tip:tip.slice(0,12),bad:bad,faltan:Object.keys(faltan)}}

/* ================= arranque ================= */
function startLocal(note){mode='local';window.__noteLocal=note||'';var o=window.__demoSinCuenta?null:loadLocal();
  if(o){D.config=o.config||null;D.pro=o.pro||null;COLL.forEach(function(c){var m={},src=o[c]||{};Object.keys(src).forEach(function(k){var x=norm(c,Object.assign({},src[k]),k);if(x)m[k]=x});D[c]=m})}else{applyLocal(genDemo());saveLocal()}
  ready=true;schedule(true)}
function subscribe(){
  var since=addDays(ymd(new Date()),-60),got={},need=COLL.length+3,timer=setTimeout(function(){if(!ready)ready=true;offline=true;schedule(true)},10000);
  function mark(k,md){got[k]=1;if(!ready&&Object.keys(got).length>=need){ready=true;schedule(true)}if(md&&!md.fromCache&&Object.keys(got).length>=need){clearTimeout(timer);offline=false}schedule()}
  function err(e){if(e&&e.code==='revoked'){toast('Se retiró tu acceso a esta mina.')}offline=true;ready=true;clearTimeout(timer);schedule(true)}
  unsub.push(db.doc('config/mina').onSnapshot(function(s){D.config=s.exists?s.data():null;mark('config',s.metadata)},err));
  unsub.push(db.doc('config/licencia').onSnapshot(function(s){D.lic=s.exists?s.data():null;mark('lic',s.metadata)},err));
  unsub.push(db.doc('config/pro').onSnapshot(function(s){D.pro=s.exists?s.data():null;mark('pro',s.metadata)},err));
  COLL.forEach(function(c){var q=db.collection(c);if(WINDOWED[c])q=q.where('fecha','>=',since);
    unsub.push(q.onSnapshot(function(s){var m={};s.docs.forEach(function(d){var o=norm(c,Object.assign({},d.data()),d.id);if(o)m[d.id]=o});D[c]=m;mark(c,s.metadata)},err))});
}
async function boot(){
  if(!window.claude||typeof window.claude.use!=='function'){startLocal();return}
  render(false);
  var r=[null,null];try{r=await Promise.all([window.claude.use('db'),window.claude.use('user')])}catch(e){}
  db=r[0];U=r[1];
  if(!db&&window.__demoSinCuenta){startLocal();return}
  if(!db){startLocal('Inicia sesión en Claude y abre esta página para compartir los datos con tu equipo. Por ahora se guardan solo en este equipo.');return}
  mode='db';
  if(U){try{me=await U.id();canAdmin=!!(await U.canEdit());var cw=await U.can('data.write');canWrite=cw!==false;meProf=await U.me()}catch(e){}}
  subscribe();schedule(true);
}
function fromHash(){var h=(location.hash||'').replace('#','');setView(h||'control')}
window.addEventListener('hashchange',fromHash);
ui.view=((location.hash||'').replace('#',''))||'control';
render(false);boot();
setInterval(function(){schedule()},60000);
/* ordenador: los módulos con los números, en el orden del menú */
if(window.ESC){var irA=function(i){return function(){if(!$('#auth').hidden)return;var a=document.querySelectorAll('#sNav a')[i];if(a)a.click()}};
  window.ESC.inicia({id:'app',atajos:Array.prototype.slice.call(document.querySelectorAll('#sNav a'),0,9).map(function(a,i){return [String(i+1),a.textContent.trim(),irA(i)]}).concat([['f','Pantalla completa, útil para la pantalla de la sala',function(){window.ESC.completa()}]])});
  $('#bAtajos').addEventListener('click',function(){window.ESC.ayuda()})}
})();
